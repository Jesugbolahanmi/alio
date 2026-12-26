// Independent example merchant server. Uses Alio APIs, not Stellar internals.
// Set ALIO_API_ORIGIN, ALIO_MERCHANT_ID, ALIO_MERCHANT_TOKEN,
// and ALIO_MERCHANT_WEBHOOK_SECRET on this server only.
import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { readFileSync,writeFileSync,existsSync,mkdirSync } from 'node:fs';
import { verifyWebhook } from '../payment/intents.mjs';
const origin=process.env.ALIO_API_ORIGIN||'http://127.0.0.1:4319';
const directory='.alio-example-merchant';mkdirSync(directory,{recursive:true});
const file=directory+'/orders.json';
const orders=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{};
const save=()=>writeFileSync(file,JSON.stringify(orders),{mode:0o600});
async function alio(path,method='GET',body,idem){
 const r=await fetch(origin+'/api/v1/payment-intents'+path,{method,headers:{'Content-Type':'application/json','X-Alio-Merchant':process.env.ALIO_MERCHANT_ID,Authorization:'Bearer '+process.env.ALIO_MERCHANT_TOKEN,...(idem?{'Idempotency-Key':idem}:{})},...(body?{body:JSON.stringify(body)}:{})});
 const result=await r.json();if(!r.ok)throw Error(result.error);return result;
}
let queue=Promise.resolve();
createServer((req,res)=>{queue=queue.then(async()=>{
 const reply=(status,body,type='application/json')=>{res.writeHead(status,{'Content-Type':type,'Cache-Control':'no-store'});res.end(type==='application/json'?JSON.stringify(body):body)};
 try{
  if(req.method==='GET'&&req.url==='/')return reply(200,'<!doctype html><html lang="en"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Fieldwork · Controlled merchant example</title><style>body{font:17px/1.6 Georgia,serif;background:#f5f0e5;color:#253e36;max-width:700px;padding:12vh 24px;margin:auto}h1{font-size:60px;line-height:1.05;font-weight:400}button{padding:16px 28px;background:#253e36;color:#fff;border:0;font:inherit;cursor:pointer}small{display:block;margin-top:24px}</style><p>FIELDWORK / DIGITAL EDITIONS</p><h1>Make room for<br>a better question.</h1><p>A short research field guide for your next product interview. A genuine downloadable text resource from this separate sample application.</p><p>0.03 Testnet USDC</p><form method="post" action="/buy"><button>Pay with Alio →</button></form><small>Controlled integration demonstration. No commercial partnership or real funds. This merchant uses Alio over HTTP and has its own settlement account.</small></html>','text/html; charset=utf-8');
  if(req.method==='POST'&&req.url==='/buy'){
   const order=randomUUID(),created=await alio('','POST',{amount:'0.03',orderReference:order,description:'Example merchant research resource'},order);
   orders[order]={intent:created.intent.id,events:[],ready:false};save();res.setHeader('Set-Cookie','fieldwork_order='+order+'; HttpOnly; SameSite=Lax; Path=/');res.writeHead(303,{Location:created.checkoutURL,'Cache-Control':'no-store'});res.end();return;
  }
  if(req.method==='POST'&&req.url==='/events'){
   let body='';for await(const part of req){body+=part;if(Buffer.byteLength(body)>20000)throw Error('Event too large')}
   const event=verifyWebhook(body,req.headers,process.env.ALIO_MERCHANT_WEBHOOK_SECRET);
   const order=orders[event.orderReference];if(!order||event.paymentId!==order.intent)throw Error('Unknown merchant order');
   if(order.events.includes(event.id))return reply(200,{received:true});
   const receipt=await alio('/'+order.intent+'/receipt');
   if(!receipt.verified||receipt.amount!=='0.0300000')throw Error('Receipt does not match the merchant order');
   order.events.push(event.id);order.ready=true;save();
   await alio('/'+order.intent+'/fulfil','POST',{reference:'research-resource-v1'});return reply(200,{received:true});
  }
  if(req.method==='GET'&&req.url.startsWith('/resource/')){
   const order=orders[req.url.slice('/resource/'.length)];
   if(!order?.ready)return reply(403,{error:'Verified merchant fulfilment is required'});
   return reply(200,'This resource was unlocked by the independent merchant after verifying an Alio settlement event.','text/plain; charset=utf-8');
  }
  if(req.method==='GET'&&req.url==='/my-order'){
   const id=req.headers.cookie?.match(/(?:^|;\s*)fieldwork_order=([a-f0-9-]{36})/)?.[1],order=orders[id];
   if(!order)return reply(404,{error:'No order in this browser'});
   const receipt=await alio('/'+order.intent+'/receipt');
   if(!receipt.verified||!receipt.settled||receipt.amount!=='0.0300000')return reply(409,{error:'Payment not independently verified yet; do not pay again'});
   order.ready=true;save();await alio('/'+order.intent+'/fulfil','POST',{reference:'research-resource-v1'});
   res.setHeader('Content-Disposition','attachment; filename="fieldwork-interview-guide.txt"');
   return reply(200,'FIELDWORK / PRODUCT INTERVIEW GUIDE\n\n1. Ask about a recent real experience.\n2. Follow the sequence of actions rather than opinions.\n3. Ask what the participant tried before.\n4. Separate observed evidence from your assumptions.\n5. Summarize the finding and the next question.\n\nControlled digital resource delivered after independently checking the Alio merchant receipt.\nTransaction: '+receipt.hash,'text/plain; charset=utf-8');
  }
  reply(404,{});
 }catch(e){reply(409,{error:e.message})}
 }).catch(()=>{if(!res.writableEnded){res.writeHead(500);res.end()}})
}).listen(4320,'127.0.0.1',()=>console.log('Independent merchant example: http://127.0.0.1:4320'));
