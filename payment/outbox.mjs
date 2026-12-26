import {randomUUID,createHmac} from 'node:crypto';
import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {locked,readState,writeState,stateNames} from '../smart/storage.mjs';
const path=id=>'.alio-market/outbox/'+id+'.json';
const states={CREATED:'payment.created',SUBMITTED:'payment.submitted',SETTLED:'payment.settled',FAILED:'payment.failed',EXPIRED:'payment.expired'};
export async function queueEvents(intent,now=Date.now()){
 const types=[states[intent.status],intent.fulfilment==='FULFILLED'?'fulfilment.completed':intent.fulfilment==='FAILED'?'fulfilment.failed':null].filter(Boolean);
 intent.eventKeys??={};
 for(const type of types){
  const key=type+':'+(type==='payment.created'?'':intent.quote?.hash||'');if(intent.eventKeys[key])continue;
  const id=randomUUID();intent.eventKeys[key]=id;
  const event={id,version:1,type,merchantId:intent.merchantId,paymentId:intent.id,orderReference:intent.orderReference,createdAt:new Date(now).toISOString(),amount:intent.amount,settlement:intent.settlement,merchant:intent.merchant,...(intent.proof?{receipt:intent.proof}:{})};
  await writeState(path(id),{event,status:'pending',attempts:0,next:now});
  if(type==='payment.settled')intent.webhook={id,status:'pending',attempts:0};
 }
}
export async function sendEvent(urlString,event,secret){
 const url=new URL(urlString);if(url.protocol!=='https:'||url.username||url.password)throw Error('Webhook requires HTTPS');
 const addresses=await lookup(url.hostname,{all:true,family:4});
 if(!addresses.length||!addresses.every(a=>{const [x,y]=a.address.split('.').map(Number);return x>0&&x<224&&![10,127].includes(x)&&!(x===169&&y===254)&&!(x===172&&y>=16&&y<=31)&&!(x===192&&[0,168].includes(y))&&!(x===100&&y>=64&&y<=127)&&!(x===198&&[18,19].includes(y))}))throw Error('Webhook host is not public');
 const timestamp=String(Math.floor(Date.now()/1000)),body=JSON.stringify(event),signature=createHmac('sha256',secret).update(timestamp+'.'+body).digest('hex');
 return new Promise((resolve,reject)=>{const req=request(url,{method:'POST',signal:AbortSignal.timeout(10000),lookup:(_h,o,cb)=>o.all?cb(null,addresses):cb(null,addresses[0].address,4),headers:{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body),'X-Alio-Timestamp':timestamp,'X-Alio-Signature':signature,'X-Alio-Event':event.id}},res=>{resolve(res.statusCode);res.destroy()});req.on('error',reject);req.end(body)});
}
export async function dispatchOutbox({merchantId,paymentId,eventId,limit=5,transport=sendEvent,now=()=>Date.now()}={}){
 const results=[];
 for(let n=0;n<limit;n++){
  const claim=await locked(async()=>{
   const names=await stateNames('.alio-market/outbox/');
   for(const name of names){const row=await readState(name);
    if(!row||['delivered','failed'].includes(row.status)||row.next>now()||row.leaseUntil>now()||(merchantId&&row.event.merchantId!==merchantId)||(paymentId&&row.event.paymentId!==paymentId)||(eventId&&row.event.id!==eventId))continue;
    if(row.attempts>=6){row.status='failed';await writeState(name,row);continue;}
    const merchant=JSON.parse(process.env.ALIO_MERCHANTS||'[]').find(m=>m.id===row.event.merchantId);
    if(!merchant?.webhookURL||!merchant.webhookSecret){row.status='configuration_required';row.next=now()+3600000;await writeState(name,row);continue;}
    const intent=await readState('.alio-market/intents/'+row.event.paymentId+'.json');
    if(!intent||row.event.type==='payment.settled'&&(!intent.proof?.verified||intent.status!=='SETTLED'))continue;
    row.status='delivering';row.lease=randomUUID();row.leaseUntil=now()+30000;row.attempts++;await writeState(name,row);return {name,row,merchant};
   }return null;
  });
  if(!claim)break;
  let status;try{status=await transport(claim.merchant.webhookURL,claim.row.event,claim.merchant.webhookSecret)}catch{status=0;}
  const result=await locked(async()=>{const row=await readState(claim.name);if(row.lease!==claim.row.lease)return {id:row.event.id,status:'lease_changed'};
   row.status=status>=200&&status<300?'delivered':row.attempts>=6?'failed':'pending';row.lastStatus=status;row.lastAttempt=new Date(now()).toISOString();row.next=now()+Math.min(3600000,5000*2**row.attempts);delete row.lease;delete row.leaseUntil;await writeState(claim.name,row);
   const key='.alio-market/intents/'+row.event.paymentId+'.json',intent=await readState(key);if(intent&&row.event.type==='payment.settled'){intent.webhook={id:row.event.id,status:row.status,attempts:row.attempts};await writeState(key,intent)}
   return {id:row.event.id,status:row.status,attempts:row.attempts};
  });results.push(result);
 }
 return results;
}
export async function redeliverEvent(merchantId,eventId){return locked(async()=>{if(!/^[a-f0-9-]{36}$/.test(eventId))throw Error('Invalid event');const row=await readState(path(eventId));if(row?.event.merchantId!==merchantId)throw Error('Event not found');if(row.leaseUntil>Date.now())throw Error('Event is currently being delivered');row.status='pending';row.attempts=0;row.next=0;await writeState(path(eventId),row);return {id:eventId,status:row.status}})}
export async function merchantEvents(merchantId){return locked(async()=>{const rows=[];for(const name of await stateNames('.alio-market/outbox/')){const row=await readState(name);if(row?.event.merchantId===merchantId)rows.push({id:row.event.id,type:row.event.type,paymentId:row.event.paymentId,status:row.status,attempts:row.attempts,next:row.next,lastStatus:row.lastStatus});}return rows;})}
