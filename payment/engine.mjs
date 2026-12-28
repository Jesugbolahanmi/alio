import {policy as activePolicy} from './assets.mjs';
import { Account, Memo, TransactionBuilder, Keypair, xdr, StrKey, Asset } from '@stellar/stellar-sdk';
import { randomUUID, createHash } from 'node:crypto';
import { TESTNET, assertTestnet, assertTransactionNetwork } from './network.mjs';
import { USDC, key, sdkAsset, horizonParams, discover, receivingCapacity } from './assets.mjs';
import { allocate, amount } from './allocation.mjs';
import { paymentCommitment, reviewPayment } from './review.mjs';
import { raw, fmt } from '../smart/planner.mjs';
import { discovery } from './routing/discover.mjs';
import { routeAllocation } from './routing/optimizer.mjs';
import { candidate } from './routing/paths.mjs';
import { assertBundle, sharedPoolAllocation, revalidateShared } from './routing/shared-pool.mjs';
import { verifyClaims } from './routing/verification.mjs';

const hash=data=>createHash('sha256').update(data).digest();
const check=(ok,reason)=>{if(!ok)throw Error(reason)};
export const transactionId=tx=>Buffer.from(tx.hash()).toString('hex');
export async function json(path) {
  const r=await fetch(TESTNET.horizon+path,{signal:AbortSignal.timeout(15000),cache:'no-store'});
  if(!r.ok)throw Error('Stellar Testnet request unavailable ('+r.status+')');return r.json();
}
export async function snapshot(buyer,merchant,approved) {
  await assertTestnet();
  const [account,seller,ls]=await Promise.all([json('/accounts/'+buyer),json('/accounts/'+merchant),json('/ledgers?order=desc&limit=1')]);
  const ledger=ls._embedded.records[0];
  check(Math.abs(Date.now()-Date.parse(ledger.closed_at))<45000,'Stellar Testnet data is stale');
  const rows=discover(account,ledger.base_reserve_in_stroops,approved).map((r,index)=>({...r,id:r.asset.code?key(r.asset):r.asset.type+':'+index}));
  return {account,seller,ledger,rows};
}
export async function orderBooks(rows,settlement) {
  const entries=await Promise.all(rows.filter(r=>r.eligible&&r.id!==key(settlement)).map(async row=>{
    const params=new URLSearchParams({...horizonParams(settlement,'selling'),...horizonParams(row.asset,'buying'),limit:'200'});
    const book=await json('/order_book?'+params);
    return [row.id,book.asks.map(({amount,price_r})=>({amount,n:price_r.n,d:price_r.d}))];
  }));
  return Object.fromEntries(entries);
}
export async function strictReceive(source,settlement,out) {
  const params=new URLSearchParams({source_assets:source.type==='native'?'native':source.code+':'+source.issuer,...horizonParams(settlement,'destination'),destination_amount:out});
  return (await json('/paths/strict-receive?'+params))._embedded.records;
}
export function buildPayment(q) {
  check(q.network==='testnet','Only Testnet payments are supported');
  if(q.version===2)assertBundle(q.legs,q.settlement);
  const builder=new TransactionBuilder(new Account(q.buyer,q.sequence),{fee:q.fee,networkPassphrase:TESTNET.passphrase,timebounds:{minTime:0,maxTime:q.expires}});
  // SDK operations are imported here to keep browser review independent.
  for(const leg of q.legs){
    builder.addOperation(leg.id===key(q.settlement)
      ?Operation.payment({destination:q.merchant,asset:sdkAsset(q.settlement),amount:leg.out})
      :Operation.pathPaymentStrictReceive({destination:q.merchant,sendAsset:sdkAsset(leg.asset),sendMax:leg.max,destAsset:sdkAsset(q.settlement),destAmount:leg.out,path:leg.path.map(sdkAsset)}));
  }
  builder.addMemo(Memo.hash(hash(paymentCommitment(q))));
  const tx=builder.build();reviewPayment(q,tx,hash(paymentCommitment(q)));return tx;
}
import { Operation } from '@stellar/stellar-sdk';
export function createQuote(options) {
  return quote(options);
}

// Only this entry point can authorize a self-directed conversion. Neither
// destination nor settlement asset can be supplied by the browser.
export async function quoteFunding({buyer,sponsor,approved,price,orderId,fingerprint,preferences={}}) {
  const data=await snapshot(buyer,buyer,approved);
  const balance=data.rows.find(r=>r.id===key(USDC));
  check(balance?.authorized,'An authorized Testnet USDC trustline is required');
  const available=amount(balance.spendable);
  const required=amount(price);
  check(required>0n,'Invalid funding target');
  if(available>=required)return null;
  const total=fmt(required-available);
  const funding={orderId,fingerprint,price,initial:fmt(available)};
  return quote({buyer,merchant:buyer,settlement:USDC,total,sponsor,approved,
    preferences:{...preferences,excluded:[...new Set([...(preferences.excluded||[]),key(USDC)])]}},funding,data);
}

async function quote({buyer,merchant,settlement,total,sponsor,approved,preferences={},slippageBps=50,exactSources=[],ttl=90,purchase},funding,snapshotData) {
  [buyer,merchant,sponsor].forEach(a=>check(StrKey.isValidEd25519PublicKey(a),'Invalid checkout account'));
  check((funding?buyer===merchant:buyer!==merchant)&&buyer!==sponsor,'Buyer must differ from merchant and sponsor');
  sdkAsset(settlement);amount(total);
  check(Number.isSafeInteger(ttl)&&ttl>=15&&ttl<=180,'Invalid quote lifetime');
  approved=approved.filter(a=>activePolicy().some(p=>key(p)===key(a)));
  check(approved.some(a=>key(a)===key(settlement)),'Settlement asset is not supported for new payments');
  const data=snapshotData??await snapshot(buyer,merchant,approved);
  check(data.rows.some(row=>row.eligible&&amount(row.spendable)>0n),'Your wallet has no spendable assets. Fund your Testnet wallet or reconnect a funded wallet.');
  const fee=String(data.ledger.base_fee_in_stroops);
  check(/^\d+$/.test(fee)&&BigInt(fee)>=100n&&BigInt(fee)<=1000n,'Network minimum fee exceeds sponsorship policy');
  const capacity=receivingCapacity(data.seller,settlement);
  check(capacity===null||capacity>=amount(total),'Merchant cannot receive the settlement amount');
  let allocation;
  const routing={settlement,total,rows:data.rows,approved,preferences,slippageBps,exactSources};
  try{allocation=await routeAllocation({...routing,router:discovery(json)})}
  catch(e){
    if(funding||!e.message.includes('Insufficient executable liquidity'))throw e;
    allocation=await sharedPoolAllocation({...routing,get:json});
  }
  const q={...(funding?{funding}:{}),...(purchase?{purchase}:{}),version:2,id:randomUUID(),network:'testnet',buyer,merchant,settlement,amount:fmt(amount(total)),sponsor,
    sequence:data.account.sequence,createdAt:new Date().toISOString(),expires:Math.floor(Date.now()/1000)+ttl,
    ledger:data.ledger.sequence,genesis:data.ledger.hash,fee,preferences,slippageBps,
    legs:allocation.legs,assets:data.rows.filter(r=>approved.some(a=>key(a)===key(r.asset))),diagnostics:allocation.diagnostics,strategy:allocation.strategy,
    liquidityDisclosure:allocation.legs.some(l=>l.poolBound)?'Conservative aggregate bound from current public Horizon pool reserves. Strict receive pins the merchant amount and each source maximum. Execution may use SDEX offers or pools; it is atomic, not guaranteed. Liquidity counterparty and funding independence are unknown (Class U).':'Live Horizon path quotes; execution may use SDEX offers and liquidity pools. Liquidity counterparty and funding independence are unknown unless separately evidenced (Class U/C).'};
  q.xdr=buildPayment(q).toXDR();q.hash=transactionId(buildPayment(q));
  return q;
}
export async function preflightPayment(q,approved) {
  check(q.expires>Math.floor(Date.now()/1000)+3,'Quote expired. Review a new quote.');
  approved=activePolicy();
  check([q.settlement,...q.legs.flatMap(l=>[l.asset,...(l.path||[])])].every(a=>approved.some(p=>key(p)===key(a))),'This quote contains a retired or unsupported asset. Review a new payment quote.');
  check(buildPayment(q).toXDR()===q.xdr,'Quote encoding changed');
  const data=await snapshot(q.buyer,q.merchant,approved);
  if(q.funding){
    const usd=data.rows.find(r=>r.id===key(USDC));
    check(usd?.authorized&&usd.spendable===q.funding.initial,'USDC balance changed. Review funding again.');
  }
  const sponsor=await json('/accounts/'+q.sponsor);
  const sponsorFunds=discover(sponsor,data.ledger.base_reserve_in_stroops,approved).find(r=>r.asset.type==='native');
  check(sponsorFunds&&raw(sponsorFunds.spendable)>=110000n,'Fee sponsor resources are unavailable');
  check(data.account.sequence===q.sequence,'Account sequence changed. Requote.');
  const anchor=await json('/ledgers/'+q.ledger);
  check(anchor.hash===q.genesis,'Testnet reset or quote ledger changed');
  const capacity=receivingCapacity(data.seller,q.settlement);
  check(capacity===null||capacity>=amount(q.amount),'Merchant receiving capacity changed');
  // Recheck each exact allocation, never silently optimize another configuration.
  const books=q.version===2?null:await orderBooks(data.rows,q.settlement);
  const shared=q.version===2&&assertBundle(q.legs,q.settlement,approved);
  if(shared)await revalidateShared(q.legs,q.settlement,approved,json);
  for(const leg of q.legs){
    const row=data.rows.find(r=>r.id===leg.id);
    check(row?.eligible&&raw(row.spendable)>=raw(leg.max),'Selected asset balance or authorization changed');
    if(leg.id!==key(q.settlement)){
      if(q.version===2){
        if(shared)continue; // aggregate pool cost and every individual cap were revalidated above
        const paths=await strictReceive(leg.asset,q.settlement,leg.out);
        check(paths.some(p=>{try{const c=candidate(p,leg.asset,q.settlement,leg.out,approved);return JSON.stringify(c.path)===JSON.stringify(leg.path)&&raw(c.expected)<=raw(leg.max)}catch{return false}}),'Approved route is unavailable or exceeds your maximum. Requote.');
        continue;
      }
      const {cost}=await import('../smart/planner.mjs');
      const current=cost(books[leg.id],raw(leg.out));
      check(current!==null&&current<=raw(leg.max),'Liquidity changed beyond the approved maximum. Requote.');
    }
  }
  return data;
}
export function sponsorPayment(q,signed,sponsor,{baseFee='1000',maxFee='110000'}={}) {
  const tx=TransactionBuilder.fromXDR(signed,TESTNET.passphrase);assertTransactionNetwork(tx);
  check(!tx.innerTransaction&&transactionId(tx)===q.hash,'Unexpected signed transaction');
  reviewPayment(q,tx,hash(paymentCommitment(q)));
  check(tx.signatures.length===1&&Keypair.fromPublicKey(q.buyer).verify(tx.hash(),tx.signatures[0].signature.value),'Buyer signature invalid');
  check(sponsor.publicKey()===q.sponsor,'Wrong fee sponsor');
  const outer=TransactionBuilder.buildFeeBumpTransaction(q.sponsor,baseFee,tx,TESTNET.passphrase);
  check(BigInt(outer.fee)<=BigInt(maxFee),'Sponsorship fee cap exceeded');
  outer.sign(sponsor);return outer;
}
export function executedAmounts(q,r) {
  const res=xdr.TransactionResult.fromXDR(r.result_xdr,'base64');
  check(res.result.type==='txFeeBumpInnerSuccess'&&res.feeCharged===BigInt(r.fee_charged),'Unexpected execution result');
  const pair=res.result.innerResultPair;
  check(Buffer.from(pair.transactionHash.value).toString('hex')===q.hash&&pair.result.result.type==='txSuccess'&&pair.result.feeCharged===0n,'Inner result mismatch');
  const results=pair.result.result.results;check(results.length===q.legs.length,'Operation result count mismatch');
  const spent=[];
  for(const [i,leg] of q.legs.entries()){
    const tr=results[i].tr;let debit,claims;
    if(leg.id===key(q.settlement)){check(tr.paymentResult?.type==='paymentSuccess','Direct payment did not succeed');debit=raw(leg.out)}
    else {
      const result=tr.pathPaymentStrictReceiveResult;
      check(result?.type==='pathPaymentStrictReceiveSuccess','Path payment did not succeed');
      const {last,offers}=result.success;
      check(StrKey.encodeEd25519PublicKey(last.destination.ed25519.value)===q.merchant&&last.amount===raw(leg.out)&&Asset.fromOperation(last.asset).equals(sdkAsset(q.settlement)),'Incorrect delivered amount');
      if(q.version===2){({debit,claims}=verifyClaims(leg,q.settlement,offers))}
      else{
        debit=0n;let delivered=0n;
        for(const atom of offers){const t=atom.orderBook||atom.liquidityPool||atom.v0;check(t&&Asset.fromOperation(t.assetBought).equals(sdkAsset(leg.asset))&&Asset.fromOperation(t.assetSold).equals(sdkAsset(q.settlement)),'Unexpected conversion edge');debit+=t.amountBought;delivered+=t.amountSold}
        check(delivered===raw(leg.out)&&debit>0n&&debit<=raw(leg.max),'Execution exceeded approved spending');
      }
    }
    spent.push({asset:leg.asset,amount:fmt(debit),maximum:leg.max,delivered:leg.out,...(claims?{claims,path:leg.path}:{})});
  }
  return spent;
}
export function verifySettlement(q,r,{maxFee='110000',successful=true}={}) {
  const outer=TransactionBuilder.fromXDR(r.envelope_xdr,TESTNET.passphrase),tx=outer.innerTransaction;
  assertTransactionNetwork(outer);
  check(tx&&r.successful===successful&&outer.feeSource===q.sponsor&&r.hash===q.outer&&transactionId(outer)===q.outer&&transactionId(tx)===q.hash,'Settlement identity mismatch');
  check(buildPayment(q).toXDR()===q.xdr,'Stored quote was altered');
  reviewPayment(q,tx,hash(paymentCommitment(q)));
  check(outer.signatures.length===1&&Keypair.fromPublicKey(q.sponsor).verify(outer.hash(),outer.signatures[0].signature.value),'Sponsor signature invalid');
  check(tx.signatures.length===1&&Keypair.fromPublicKey(q.buyer).verify(tx.hash(),tx.signatures[0].signature.value),'Buyer signature invalid');
  check(BigInt(outer.fee)<=BigInt(maxFee)&&BigInt(r.fee_charged)>0n&&BigInt(r.fee_charged)<=BigInt(outer.fee)&&r.operation_count===q.legs.length,'Fee or operation count mismatch');
  check(Number.isSafeInteger(r.ledger)&&r.ledger>=q.ledger&&Date.parse(r.created_at)>=Date.parse(q.createdAt)-60000&&Date.parse(r.created_at)<=q.expires*1000,'Settlement ledger/time mismatch');
  if(!successful){
    const result=xdr.TransactionResult.fromXDR(r.result_xdr,'base64');
    check(result.result.type==='txFeeBumpInnerFailed'&&result.feeCharged===BigInt(r.fee_charged)&&Buffer.from(result.result.innerResultPair.transactionHash.value).toString('hex')===q.hash,'Failed result mismatch');
    return {network:'testnet',hash:r.hash,verified:true,settled:false};
  }
  return {network:'testnet',paymentId:q.id,buyer:q.buyer,merchant:q.merchant,settlement:q.settlement,amount:q.amount,spent:executedAmounts(q,r),hash:r.hash,innerHash:q.hash,ledger:r.ledger,at:r.created_at,fee:r.fee_charged,feePayer:q.sponsor,verified:true,settled:true};
}
