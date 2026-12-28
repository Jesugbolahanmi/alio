import { randomUUID, randomBytes, createHash, timingSafeEqual, createHmac } from 'node:crypto';
import { lookup as dnsLookup } from 'node:dns/promises';
import { isIP } from 'node:net';
import { request as httpsRequest } from 'node:https';
import { readState, writeState, locked, transaction } from '../smart/storage.mjs';
import {queueEvents,dispatchOutbox} from './outbox.mjs';
import { createQuote, preflightPayment, sponsorPayment, verifySettlement, json } from './engine.mjs';
import { TESTNET } from './network.mjs';
import { USDC, policy } from './assets.mjs';
import { expiredUnused } from '../smart/recovery.mjs';
import { submit, txId } from '../network.mjs';
import { amount } from './allocation.mjs';
import { reserveSponsorship } from './sponsorship.mjs';

const digest=s=>createHash('sha256').update(s).digest('hex');
const check=(v,m)=>{if(!v)throw Error(m)};
const name=id=>{check(/^[a-f0-9-]{36}$/.test(id),'Invalid payment ID');return '.alio-market/intents/'+id+'.json'};
const exact=(a,b)=>typeof a==='string'&&typeof b==='string'&&a.length===b.length&&timingSafeEqual(Buffer.from(a),Buffer.from(b));
export function merchants(){
  const all=JSON.parse(process.env.ALIO_MERCHANTS||'[]');
  check(Array.isArray(all),'Invalid merchant configuration');
  return all;
}
export function authenticateMerchant(id,token){
  const m=merchants().find(m=>m.id===id);
  check(m&&/^[a-z0-9-]{1,48}$/.test(id)&&exact(m.tokenHash,digest(token||'')),'Merchant authentication failed');
  return m;
}
export function publicIntent(i){
  const {id,merchantId,merchantName,merchant,orderReference,description,amount,settlement,status,fulfilment,createdAt,updatedAt,quote,proof,failure,webhook}=i;
  return {id,merchantId,merchantName,merchant,orderReference,description,amount,settlement,status,fulfilment,createdAt,updatedAt,
    quote:quote&&{id:quote.id,expires:quote.expires,hash:quote.hash},proof,failure,webhook:webhook&&{id:webhook.id,status:webhook.status,attempts:webhook.attempts}};
}
async function persist(i){return transaction(async()=>{i.updatedAt=new Date().toISOString();if(i.merchantId!=='alio-sandbox')await queueEvents(i);await writeState(name(i.id),i);return i})}
export async function createIntent(m,{amount:total,orderReference,description,idempotencyKey}){
  return transaction(async()=>{
    check(amount(total)>0n&&amount(total)<=amount('100'),'Invalid Testnet order amount');
    check(typeof orderReference==='string'&&orderReference.length>0&&orderReference.length<=120&&typeof description==='string'&&description.length<=200,'Invalid merchant order');
    check(typeof idempotencyKey==='string'&&idempotencyKey.length>=8&&idempotencyKey.length<=120,'Supply an idempotency key');
    const request={total,orderReference,description};const index='.alio-market/intent-keys/'+digest(m.id+':'+idempotencyKey)+'.json';
    const prior=await readState(index);
    if(prior){check(prior.request===digest(JSON.stringify(request)),'Idempotency key was already used for different terms');const existing=await readState(name(prior.id));return {intent:publicIntent(existing),checkoutToken:existing.checkoutToken}}
    const i={id:randomUUID(),merchantId:m.id,merchantName:m.name,merchant:m.destination,settlement:m.settlement||USDC,amount:total,orderReference,description,
      status:'CREATED',fulfilment:'LOCKED',createdAt:new Date().toISOString(),checkoutToken:randomBytes(32).toString('hex')};
    await persist(i);await writeState(index,{id:i.id,request:digest(JSON.stringify(request))});return {intent:publicIntent(i),checkoutToken:i.checkoutToken};
  });
}
export async function loadIntent(id,m){const i=await readState(name(id));check(i&&i.merchantId===m.id,'Payment intent not found');return i}
export async function checkoutIntent(id,token){const i=await readState(name(id));check(i&&exact(i.checkoutToken,token),'Checkout access refused');return i}
// External reads occur outside the persistence lock. Commit only the snapshot that
// was reviewed; a concurrent quote, cancellation or submission invalidates it.
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const currentIntent=async id=>{const i=await readState(name(id));check(i,'Payment intent not found');return i};
export async function quoteIntent(i,buyer,ctx,preferences={},validate=async()=>{}) {
  check(['CREATED','QUOTED','EXPIRED','FAILED'].includes(i.status),'Check the existing payment before requesting another quote');
  const q=await createQuote({buyer,merchant:i.merchant,settlement:i.settlement,total:i.amount,sponsor:ctx.pub.s,approved:policy(ctx.pub.i),preferences,slippageBps:i.merchantId==='alio-sandbox'?0:50});
  return transaction(async()=>{
    const current=await currentIntent(i.id);check(same(current,i),'Checkout changed while preparing the quote. Reload.');
    check(q.expires>Math.floor(Date.now()/1000)+3,'Quote expired. Review a new quote.');
    await validate();current.quote=q;current.status='QUOTED';await persist(current);return q;
  });
}
export async function submitIntent(i,signed,ctx,transport=submit,validate=async()=>{}){
  if(i.signed)return reconcileIntent(i);
  check(i.status==='QUOTED'&&i.quote,'Request a payment quote first');
  await preflightPayment(i.quote,policy(ctx.pub.i));
  const tx=sponsorPayment(i.quote,signed,ctx.sponsor),outer=txId(tx),envelope=tx.toXDR();
  const claim=await transaction(async()=>{
    const current=await currentIntent(i.id);
    if(current.signed){check(current.quote?.hash===i.quote.hash,'Checkout changed. Check the existing payment.');return {intent:current,send:false}}
    check(same(current,i),'Checkout changed while checking payment. Reload.');
    check(current.quote.expires>Math.floor(Date.now()/1000)+3,'Quote expired. Review a new quote.');
    await validate();await reserveSponsorship(ctx.pub.s,current.quote.buyer,current.quote.hash);
    current.quote.outer=outer;current.signed=envelope;current.status='SUBMITTED';
    await persist(current);return {intent:current,send:true};
  });
  if(!claim.send)return reconcileIntent(claim.intent);
  try{await transport(tx)}catch{
    await transaction(async()=>{const current=await currentIntent(i.id);if(current.signed===envelope&&current.status!=='SETTLED'){current.status='RECOVERY_REQUIRED';await persist(current)}});
  }
  return reconcileIntent(claim.intent);
}
export async function reconcileIntent(snapshot,validate=async()=>{}){
  const i=await locked(async()=>{await validate();return currentIntent(snapshot.id)});
  if(!i.signed||i.status==='SETTLED')return i;
  const r=await fetch(TESTNET.horizon+'/transactions/'+i.quote.outer,{signal:AbortSignal.timeout(15000)});
  let receipt,unused=false;
  if(r.status===404)unused=await expiredUnused(i.signed);
  else {check(r.ok,'Testnet verification temporarily unavailable');receipt=await r.json()}
  return transaction(async()=>{
    await validate();
    const current=await currentIntent(i.id);
    if(current.status==='SETTLED'||current.signed!==i.signed||!same(current.quote,i.quote))return current;
    if(!receipt){
      if(unused){current.status='EXPIRED';current.signed=null;current.failure='Expired with unused buyer sequence. A new quote is permitted.'}
      else current.status='RECOVERY_REQUIRED';
      return persist(current);
    }
    if(!receipt.successful){verifySettlement(current.quote,receipt,{successful:false});current.status='FAILED';current.signed=null;current.failure='Ledger rejected the payment; network fee may have been charged to sponsor';return persist(current)}
    const proof=verifySettlement(current.quote,receipt);
    const txKey='.alio-market/attribution/'+proof.innerHash+'.json',prior=await readState(txKey);
    check(!prior||prior.intent===current.id,'Transaction already belongs to another payment intent');
    await writeState(txKey,{intent:current.id,hash:proof.hash});
    current.proof=proof;current.receipt=receipt;current.status='SETTLED';current.fulfilment='AWAITING_MERCHANT';
    current.webhook??={id:randomUUID(),status:'pending',attempts:0,next:0};return persist(current);
  });
}
export async function cancelIntent(i){check(!i.signed&&['CREATED','QUOTED','EXPIRED'].includes(i.status),'A submitted payment must be reconciled');i.status='CANCELLED';return persist(i)}
export async function acknowledgeFulfilment(i,reference){check(i.status==='SETTLED','Payment is not settled');check(typeof reference==='string'&&reference.length>0&&reference.length<=200,'Invalid fulfilment reference');if(i.fulfilmentReference)check(i.fulfilmentReference===reference,'Fulfilment already recorded with another reference');i.fulfilmentReference=reference;i.fulfilment='FULFILLED';return persist(i)}
// Endpoints are privileged merchant configuration, never client supplied.
// DNS is checked and automatic redirects are refused to constrain SSRF.
export async function notifyMerchant(i,m){
 await dispatchOutbox({merchantId:m.id,paymentId:i.id,limit:5});return locked(async()=>await readState(name(i.id))||i);
}
export function verifyWebhook(body,headers,secret,now=Date.now()){
  const timestamp=headers['x-alio-timestamp'];
  check(/^\d+$/.test(timestamp||'')&&Math.abs(now/1000-Number(timestamp))<=300,'Stale webhook');
  const secrets=Array.isArray(secret)?secret:[secret];
  check(secrets.some(key=>typeof key==='string'&&key.length>0&&exact(createHmac('sha256',key).update(timestamp+'.'+body).digest('hex'),headers['x-alio-signature'])),'Invalid webhook signature');
  const event=JSON.parse(body);check(event.id===headers['x-alio-event'],'Webhook event mismatch');return event;
}
