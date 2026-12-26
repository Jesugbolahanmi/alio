import { Keypair, Operation } from '@stellar/stellar-sdk';
import { mkdirSync, writeFileSync } from 'node:fs';
import { market, welcome, build, assets } from '../smart/market.mjs';
import { account, submit, txId, get, host } from '../network.mjs';
import { createQuote, buildPayment, sponsorPayment, verifySettlement } from '../payment/engine.mjs';
import { USDC, policy, key } from '../payment/assets.mjs';
import { createIntent, quoteIntent, submitIntent, reconcileIntent, acknowledgeFulfilment } from '../payment/intents.mjs';
import { locked, readState } from '../smart/storage.mjs';
import { raw, fmt } from '../smart/planner.mjs';

const out='evidence/recovery';mkdirSync(out,{recursive:true});
const evidence={at:new Date().toISOString(),network:'testnet',tests:[]};
function save(){writeFileSync(out+'/live-results.json',JSON.stringify(evidence,null,2)+'\n')}
try{
 const ctx=await market('.alio-engine-live'),buyer=Keypair.random(),merchant=Keypair.random(),b=buyer.publicKey(),m=merchant.publicKey();
 const setup=await welcome(ctx,b);setup.sign(buyer);await submit(setup);
 const a=assets(ctx.pub.i),createMerchant=build(await account(ctx.pub.s),[
  Operation.createAccount({destination:m,startingBalance:'2'}),Operation.changeTrust({source:m,asset:a.USDC,limit:'100'})]);
 createMerchant.sign(ctx.sponsor,merchant);await submit(createMerchant);
 const before=await account(b);if(before.balances.find(l=>l.asset_type==='native').balance!=='0.0000000')throw Error('Automation wallet was not zero XLM');
 evidence.buyer=b;evidence.merchant=m;evidence.sponsor=ctx.pub.s;
 await locked(async()=>{
  const config={id:'independent-example',name:'Independent integration example',destination:m,settlement:USDC};
  const input={amount:'0.03',orderReference:'resource-'+Date.now(),description:'Independent sample text resource',idempotencyKey:'verify-'+Date.now()};
  const created=await createIntent(config,input),repeat=await createIntent(config,input);
  if(created.intent.id!==repeat.intent.id)throw Error('Idempotent create mismatch');
  const i=await readState('.alio-market/intents/'+created.intent.id+'.json');
  const q=await quoteIntent(i,b,ctx),tx=buildPayment(q);tx.sign(buyer);
  const result=await submitIntent(i,tx.toXDR(),ctx);
  if(result.status!=='SETTLED')throw Error('Independent payment did not settle');
  const duplicate=await submitIntent(result,tx.toXDR(),ctx);
  const loaded=await readState('.alio-market/intents/'+i.id+'.json');await reconcileIntent(loaded);
  await acknowledgeFulfilment(loaded,'sample-resource-sha256-verified');
  evidence.tests.push({name:'Independent merchant exact settlement',status:'pass',proof:result.proof,merchantSource:'Separate automation-controlled merchant account; not a third-party business',webhook:'not configured; not claimed verified'});
  evidence.tests.push({name:'Duplicate submission and durable recovery',status:duplicate.proof.hash===result.proof.hash?'pass':'fail',hash:result.proof.hash,intent:i.id});
  const after=await account(b);
  evidence.tests.push({name:'Zero-XLM checkout and sponsored reserves',status:after.balances.find(l=>l.asset_type==='native').balance==='0.0000000'?'pass':'fail',startingXLM:'0.0000000',finalXLM:after.balances.find(l=>l.asset_type==='native').balance,numSponsored:after.num_sponsored,feePayer:result.proof.feePayer,fee:result.proof.fee});save();
 });
 const ink={type:'credit_alphanum4',code:'INK',issuer:ctx.pub.i};
 const q=await createQuote({buyer:b,merchant:m,sponsor:ctx.pub.s,settlement:USDC,total:'0.02',approved:policy(ctx.pub.i),slippageBps:0,preferences:{excluded:['native'],limits:{[key(USDC)]:'0.01'}}});
 const offers=(await get(host+'/accounts/'+ctx.pub.m+'/offers'))._embedded.records;
 const offer=offers.find(o=>o.selling.asset_code==='USDC'&&o.buying.asset_code==='INK'&&o.buying.asset_issuer===ctx.pub.i);
 if(!offer)throw Error('Controlled liquidity offer not found');
 const withdraw=build(await account(ctx.pub.m),[Operation.manageSellOffer({selling:a.USDC,buying:a.INK,amount:'0',price:'1',offerId:offer.id})]);withdraw.sign(ctx.maker);await submit(withdraw);
 try{
  const sellerBefore=await account(m),buyerBefore=await account(b);
  const tx=buildPayment(q);tx.sign(buyer);const outer=sponsorPayment(q,tx.toXDR(),ctx.sponsor);q.outer=txId(outer);
  try{await submit(outer)}catch{}
  const r=await get(host+'/transactions/'+q.outer);verifySettlement(q,r,{successful:false});
  const sellerAfter=await account(m),buyerAfter=await account(b);
  const balance=(account,asset)=>account.balances.find(l=>l.asset_code===asset.code&&l.asset_issuer===asset.issuer).balance;
  if(balance(sellerBefore,USDC)!==balance(sellerAfter,USDC)||balance(buyerBefore,USDC)!==balance(buyerAfter,USDC)||balance(buyerBefore,ink)!==balance(buyerAfter,ink))throw Error('Atomic failure moved payment assets');
  evidence.tests.push({name:'Atomic failure after controlled liquidity withdrawal',status:'pass',hash:r.hash,ledger:r.ledger,merchantReceived:'0.0000000',customerAssetDebit:'0.0000000',fee:r.fee_charged,feePayer:ctx.pub.s,buyerSequenceBefore:buyerBefore.sequence,buyerSequenceAfter:buyerAfter.sequence,explorer:'https://stellar.expert/explorer/testnet/tx/'+r.hash,liquidity:'C: Alio-controlled INK offer deliberately withdrawn'});save();
 }finally{
  const restore=build(await account(ctx.pub.m),[Operation.manageSellOffer({selling:a.USDC,buying:a.INK,amount:'4',price:'1',offerId:'0'})]);restore.sign(ctx.maker);await submit(restore);
 }
}catch(e){evidence.error=e.message;console.error(e.message);process.exitCode=1}
save();for(const t of evidence.tests)console.log(t.status.toUpperCase(),t.name,t.hash||t.proof?.hash||'');
