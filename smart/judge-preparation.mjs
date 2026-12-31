import * as S from '@stellar/stellar-sdk';
import {snapshot,strictReceive,transactionId} from '../payment/engine.mjs';
import {NATIVE,EURC,USDC,policy,key} from '../payment/assets.mjs';
import {candidate} from '../payment/routing/paths.mjs';
import {lookup} from './market.mjs';
import {submit} from '../network.mjs';
import {expiredUnused} from './recovery.mjs';
import {raw,fmt} from './planner.mjs';
import {PREPARATION_AMOUNT,PREPARATION_AMOUNTS,preparationCap,preparationPending,preparationTransaction,reviewPreparation} from './judge-preparation-core.mjs';

const check=(ok,message)=>{if(!ok)throw Error(message)};
const defaults={snapshot:b=>snapshot(b,b,policy()),paths:(amount=PREPARATION_AMOUNT)=>strictReceive(NATIVE,EURC,amount),lookup,submit,expiredUnused,now:()=>Date.now()};
export function preparationEnabled(env=process.env){
 if(env.ALIO_JUDGE_PREPARATION!=='1')return false;
 if(!env.VERCEL&&env.NODE_ENV!=='production')return true;
 // Hosted opt-in is separate: never allow serverless filesystem journals.
 return env.ALIO_JUDGE_PREPARATION_HOSTED==='1'&&Boolean(env.ALIO_DATABASE_URL)&&/^[a-fA-F0-9]{64}$/.test(env.ALIO_STORAGE_KEY||'');
}
export function preparationView(st){const p=st.preparation;return p?{status:p.status,quote:p.quote,...(p.proof?{proof:p.proof}:{}),...(p.failure?{failure:p.failure}:{})}:{status:'NONE'}}
function eligible(st,data,cap,amount=PREPARATION_AMOUNT){
 check(st.status==='ready'&&st.mode!=='external'&&!st.active?.signed&&!st.apiPending,'Use a ready disposable wallet and resolve pending payments first');
 const row=a=>data.rows.find(r=>key(r.asset)===key(a));
 check(raw(row(USDC)?.balance||'0')===0n,'Preparation requires zero official USDC');
 check(row(EURC)?.authorized&&raw(row(EURC).receivingCapacity)>=raw(amount),'An authorized official EURC trustline with capacity is required');
 check(raw(row(EURC).balance)===0n,'This wallet already has EURC. Refresh the demo balances');
 check(row(NATIVE)?.eligible&&raw(row(NATIVE).spendable)>=raw(cap)+100n,'Keep enough spendable XLM for the approved cap and network fee');
 check(Number(data.ledger.base_fee_in_stroops)===100,'Preparation fee policy unavailable; try later');
}
function routes(records,amount=PREPARATION_AMOUNT){return records.flatMap(r=>{try{const c=candidate(r,NATIVE,EURC,amount,policy());return c.path.length<=1&&c.path.every(a=>key(a)===key(USDC))?[c]:[]}catch{return []}})}
export async function quotePreparation(st,cap,save,overrides={}){
 const d={...defaults,...overrides};cap=preparationCap(cap);
 check(!preparationPending(st.preparation),'Check the existing preparation; do not prepare again');
 check(st.preparation?.status!=='SETTLED','This wallet has already completed preparation');
 const data=await d.snapshot(st.b);eligible(st,data,cap,PREPARATION_AMOUNTS.at(-1));
 let route,amount;
 for(const target of PREPARATION_AMOUNTS){
  route=routes(await d.paths(target),target).filter(r=>raw(r.expected)<=raw(cap)).sort((a,b)=>raw(a.expected)<raw(b.expected)?-1:1)[0];
  if(route){amount=target;break}
 }
 check(route,'No approved EURC route within this XLM cap. Nothing submitted');
 eligible(st,data,cap,amount);
 const q={network:'testnet',buyer:st.b,amount,cap,expected:fmt(raw(route.expected)),path:route.path,sequence:data.account.sequence,fee:'100',expires:Math.floor(d.now()/1000)+120,ledger:data.ledger.sequence,anchor:data.ledger.hash};
 const tx=preparationTransaction(S,q,st.b);q.xdr=tx.toXDR();q.id=transactionId(tx);
 if(st.preparation)st.preparationHistory=[...(st.preparationHistory||[]),preparationView(st)].slice(-20);
 st.preparation={status:'QUOTED',quote:q};await save(st);return preparationView(st);
}
export async function submitPreparation(st,id,signedXdr,save,overrides={}){
 const d={...defaults,...overrides},p=st.preparation;
 check(p?.quote.id===id,'Preparation quote changed; review again');
 if(p.signed||p.status==='SETTLED')return reconcilePreparation(st,save,d);
 check(p.status==='QUOTED','Request a fresh preparation quote');
 const q=p.quote,tx=reviewPreparation(S,q,st.b,q.cap,d.now());
 const signed=S.TransactionBuilder.fromXDR(signedXdr,S.Networks.TESTNET);
 check(!signed.innerTransaction&&transactionId(signed)===transactionId(tx),'Signed preparation changed');
 check(signed.signatures.length===1&&S.Keypair.fromPublicKey(st.b).verify(tx.hash(),signed.signatures[0].signature.value),'Missing disposable wallet approval');
 const data=await d.snapshot(st.b);eligible(st,data,q.cap,q.amount);
 check(data.account.sequence===q.sequence,'Wallet sequence changed; request a fresh preparation quote');
 const anchor=await d.lookup('/ledgers/'+q.ledger);check(anchor?.hash===q.anchor,'Testnet reset or preparation ledger changed');
 check(routes(await d.paths(q.amount),q.amount).some(r=>JSON.stringify(r.path)===JSON.stringify(q.path)&&raw(r.expected)<=raw(q.cap)),'Preparation route changed beyond your cap; request a fresh quote');
 check(q.expires>d.now()/1000+3,'Preparation quote expired before submission');
 p.signed=signed.toXDR();p.status='SUBMITTED';await save(st);
 // The exact envelope is durably saved before the sole dispatch attempt.
 try{await d.submit(signed)}catch{p.status='RECOVERY_REQUIRED';await save(st)}
 return reconcilePreparation(st,save,d);
}
export function verifyPreparation(q,r){
 const tx=S.TransactionBuilder.fromXDR(r.envelope_xdr,S.Networks.TESTNET);
 check(!tx.innerTransaction&&r.hash===q.id&&transactionId(tx)===q.id&&transactionId(preparationTransaction(S,q,q.buyer))===q.id,'Preparation receipt mismatch');
 check(typeof r.successful==='boolean','Preparation receipt outcome missing');
 const result=S.xdr.TransactionResult.fromXDR(r.result_xdr,'base64');
 check(result.feeCharged===BigInt(r.fee_charged)&&result.feeCharged<=100n,'Preparation fee mismatch');
 if(!r.successful){check(result.result.type==='txFailed','Invalid failed preparation receipt');return null}
 check(result.result.type==='txSuccess'&&result.result.results.length===1,'Preparation result mismatch');
 const op=result.result.results[0].tr.pathPaymentStrictReceiveResult;
 check(op?.type==='pathPaymentStrictReceiveSuccess','Preparation operation failed');
 const {last,offers}=op.success;
 check(S.StrKey.encodeEd25519PublicKey(last.destination.ed25519.value)===q.buyer&&last.amount===raw(q.amount)&&S.Asset.fromOperation(last.asset).equals(new S.Asset(EURC.code,EURC.issuer)),'Preparation destination or amount mismatch');
 let spent=0n;for(const atom of offers){const trade=atom.orderBook||atom.liquidityPool||atom.v0;check(trade,'Missing preparation trade');if(S.Asset.fromOperation(trade.assetBought).isNative())spent+=trade.amountBought}
 check(spent>0n&&spent<=raw(q.cap),'Preparation debit exceeds approval');
 return {network:'testnet',verified:true,hash:r.hash,ledger:r.ledger,at:r.created_at,buyer:q.buyer,spentXLM:fmt(spent),receivedEURC:q.amount,fee:r.fee_charged};
}
export async function reconcilePreparation(st,save,overrides={}){
 const d={...defaults,...overrides},p=st.preparation;
 if(!preparationPending(p))return preparationView(st);
 const r=await d.lookup('/transactions/'+p.quote.id);
 if(!r){
  p.status=await d.expiredUnused(p.signed)?'EXPIRED':'RECOVERY_REQUIRED';
  if(p.status==='EXPIRED')p.failure='Expired with unused sequence. Review a fresh preparation quote.';
 }else{p.proof=verifyPreparation(p.quote,r);p.status=p.proof?'SETTLED':'FAILED';if(!p.proof)p.failure='Preparation failed on ledger; the wallet may have paid a network fee.'}
 await save(st);return preparationView(st);
}
