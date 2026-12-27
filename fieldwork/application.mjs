import {randomBytes,randomUUID,createHash,createHmac,timingSafeEqual} from 'node:crypto';
import {Keypair,Networks} from '@stellar/stellar-sdk';
import {html,button,refresh,recoveryForm,orderView} from './views.mjs';

const hash=s=>createHash('sha256').update(s).digest('hex');
const equal=(a,b)=>typeof a==='string'&&typeof b==='string'&&timingSafeEqual(Buffer.from(hash(a)),Buffer.from(hash(b)));
const uuid=s=>/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(s||'');
const hex=s=>/^[a-f0-9]{64}$/.test(s||'');
const check=(v,message='Request refused')=>{if(!v)throw Error(message)};
const cookie=(req,name)=>req.headers.cookie?.split(';').map(s=>s.trim()).find(s=>s.startsWith(name+'='))?.slice(name.length+1);
const guide=proof=>`FIELDWORK — INTERVIEW FIELD GUIDE

A practical worksheet for your next customer conversation.

BEFORE
Write one decision this interview should inform. Recruit someone who recently experienced the problem. Ask permission before taking notes.

DURING
1. Tell me about the last time this happened.
2. What did you try first?
3. Where did the process become difficult?
4. What did you do instead?
5. What would have made the biggest difference?

AFTER
Separate observations from interpretations. Record one surprising fact, one unresolved question and one next experiment. Remove identifying details before sharing notes.

Your verified Stellar Testnet purchase
Transaction: ${proof.hash}
Ledger: ${proof.ledger}
`;

export function createApplication({store,api,verify,config,now=Date.now,assets={}}){
 const {state,load}=store;
 const write=(name,fn)=>state(name,row=>{const updated=fn(row);return {write:updated,value:updated}});
 const orderKey=reference=>'order/'+reference;
 async function rate(req,scope,limit=12){
  const address=req.headers['x-vercel-forwarded-for']||req.socket?.remoteAddress||'unknown';
  const ok=await state('rate/'+hash(scope+':'+address),row=>{const current=row&&row.until>now()?row:{count:0,until:now()+60000};current.count++;return {write:current,value:current.count<=limit}});
  check(ok,'Too many recovery attempts');
 }
 function terms(order,i){check(i.id===order.intent&&i.merchantId===config.merchantId&&i.merchant===config.destination&&i.orderReference===order.reference&&/^0\.030{0,5}$/.test(i.amount)&&i.settlement?.code==='USDC'&&i.settlement?.issuer==='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5','Order verification unavailable')}
 async function verified(order,intent){const i=intent||await api('/payment-intents/'+order.intent+'/status');terms(order,i);check(i.status==='SETTLED'&&i.proof?.verified,'Payment not confirmed');await verify(order,i);return i.proof}
 async function addRecovery(order){if(order.recoveryToken)return order;return write(orderKey(order.reference),current=>({...current,recoveryToken:current.recoveryToken||randomBytes(32).toString('hex')}))}
 async function ensureIntent(order){
  if(order.intent)return order;
  const created=await api('/payment-intents','POST',{amount:'0.03',orderReference:order.reference,description:'Fieldwork interview field guide'},order.reference);
  check(uuid(created.intent?.id)&&new URL(created.checkoutURL).origin===config.alio,'Checkout unavailable');
  // Merge after the network call: never overwrite concurrently verified events or delivery.
  return write(orderKey(order.reference),current=>({...current,intent:current.intent||created.intent.id,checkoutURL:current.checkoutURL||created.checkoutURL}));
 }
 async function acknowledge(order){
  if(order.notificationVerified&&!order.fulfilmentAcknowledged){
   const i=await api('/payment-intents/'+order.intent+'/fulfil','POST',{reference:'fieldwork-interview-guide-v1'});terms(order,i);check(i.status==='SETTLED'&&i.fulfilment==='FULFILLED','Delivery acknowledgement pending');
   order=await write(orderKey(order.reference),current=>({...current,fulfilmentAcknowledged:true,ready:true}));
  }return order;
 }
 async function reconcile(initial){
  let order=await addRecovery(await ensureIntent(initial));
  const i=await api('/payment-intents/'+order.intent+'/status');terms(order,i);
  order=await write(orderKey(order.reference),current=>({...current,paymentStatus:i.status,checkedAt:now()}));
  if(i.status==='SETTLED'){
   const proof=await verified(order,i);
   order=await write(orderKey(order.reference),current=>({...current,proof}));
   if(!order.notificationVerified){
    // A lease prevents refreshes from flooding the outbox. No database lock is held
    // while Alio calls our webhook; that callback must be able to commit independently.
    const claim=await state(orderKey(order.reference),current=>current.notificationRetryAt>now()-30000?{value:false}:{write:{...current,notificationRetryAt:now()},value:true});
    if(claim){try{
     const {events}=await api('/events');const event=events.find(e=>e.paymentId===order.intent&&e.type==='payment.settled');
     if(event)await api('/events/'+event.id+'/redeliver','POST',{});
     else await api('/payment-intents/'+order.intent+'/notify','POST',{});
    }catch{/* Payment remains confirmed; delivery stays pending until signed verification. */}}
    order=await load(orderKey(order.reference));
   }
   try{order=await acknowledge(order)}catch{/* The next status check safely repeats this idempotent acknowledgement. */}
  }
  return {order,intent:i};
 }
 async function currentOrder(req){const value=cookie(req,'fieldwork_session');if(!hex(value))return null;const session=await load('session/'+hash(value));return session&&uuid(session.reference)?load(orderKey(session.reference)):null}
 async function authorize(res,reference){const token=randomBytes(32).toString('hex');await write('session/'+hash(token),()=>({reference}));res.setHeader('Set-Cookie','fieldwork_session='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000')}
 async function body(req){let raw='';for await(const chunk of req){raw+=chunk;check(Buffer.byteLength(raw)<=64000,'Request too large')}return raw}
 async function input(req){const raw=await body(req);return req.headers['content-type']?.includes('application/json')?JSON.parse(raw):Object.fromEntries(new URLSearchParams(raw))}
 function event(raw,headers){const ts=headers['x-alio-timestamp'],signature=headers['x-alio-signature'];check(/^\d+$/.test(ts||'')&&Math.abs(now()/1000-Number(ts))<=300,'Stale event');check(config.webhookSecrets.some(secret=>equal(signature,createHmac('sha256',secret).update(ts+'.'+raw).digest('hex'))),'Invalid event signature');const e=JSON.parse(raw);check(e.version===1&&uuid(e.id)&&e.id===headers['x-alio-event']&&e.merchantId===config.merchantId&&uuid(e.orderReference),'Wrong merchant event');return e}
 return async function handler(req,res){
  const send=(status,value,type='text/html; charset=utf-8')=>{res.writeHead(status,{'Content-Type':type});res.end(value)};
  const json=(status,value)=>send(status,JSON.stringify(value),'application/json');
  const redirect=path=>{res.writeHead(303,{Location:path});res.end()};
  res.setHeader('Cache-Control','private, no-store, max-age=0');res.setHeader('X-Content-Type-Options','nosniff');
  // no-referrer makes Chromium form POST navigations send Origin: null, breaking
  // our own CSRF check before a cookie/order can be created. Never weaken the check.
  res.setHeader('Referrer-Policy','strict-origin-when-cross-origin');
  res.setHeader('Content-Security-Policy',`default-src 'none'; style-src 'unsafe-inline'; script-src 'self'; connect-src 'self'; form-action 'self' ${config.alio}; frame-ancestors 'none'; base-uri 'none'`);
  let path='',order;
  try{
   check(req.headers.host===new URL(config.origin).host,'Origin refused');path=new URL(req.url,config.origin).pathname;
   if(req.method==='GET'&&assets[path])return send(200,assets[path],'text/javascript; charset=utf-8');
   if(path==='/health'&&req.method==='GET'){await store.health();return json(200,{application:'Fieldwork controlled sample',network:'stellar:testnet',storage:'postgresql',commit:config.commit,recoveryVersion:1})}
   if(path==='/events'&&req.method==='POST'){
    const e=event(await body(req),req.headers),name=orderKey(e.orderReference),saved=await load(name);check(saved?.intent===e.paymentId,'Unknown merchant order');
    if((await load('operator/events-mode'))?.paused)return json(503,{});
    if(['payment.settled','fulfilment.completed'].includes(e.type)){
     // A duplicate is independently checked too; delivery is represented by one durable record.
     const proof=await verified(saved);
     const updated=await write(name,current=>({...current,proof,paymentStatus:'SETTLED',notificationVerified:true,events:[...new Set([...(current.events||[]),e.id])]}));
     await acknowledge(updated);
    }else await write(name,current=>({...current,events:[...new Set([...(current.events||[]),e.id])]}));
    return json(200,{});
   }
   if(path==='/operator/events-mode'&&req.method==='POST'){
    check(equal(req.headers.authorization,'Bearer '+config.merchantToken),'Authorization refused');const v=await input(req);check(typeof v.paused==='boolean');await write('operator/events-mode',()=>({paused:v.paused}));return json(200,{paused:v.paused});
   }
   if(req.method==='POST')check(req.headers.origin===config.origin,'Origin refused');
   if(path==='/recover'&&req.method==='GET')return send(200,recoveryForm('Additional verification required.'));
   if(path==='/recover'&&req.method==='POST'){
    await rate(req,'token');const data=await input(req);const saved=uuid(data.reference)?await load(orderKey(data.reference)):null;
    if(!hex(data.token)||!saved?.recoveryToken||!equal(saved.recoveryToken,data.token))return send(403,recoveryForm('Additional verification required.','We could not verify those recovery details. Use your private recovery code, the original paying wallet, or your original browser.'));
    await authorize(res,saved.reference);return redirect('/order');
   }
   if(path==='/recover/challenge'&&req.method==='POST'){
    await rate(req,'wallet');const d=await input(req);check(uuid(d.reference)&&hex(d.transactionHash),'Recovery details invalid');Keypair.fromPublicKey(d.wallet);
    const id=randomUUID(),binding=randomBytes(32).toString('hex'),expires=now()+300000;
    const message=['Fieldwork purchase recovery','Origin: '+config.origin,'Network: '+Networks.TESTNET,'Order: '+d.reference,'Transaction: '+d.transactionHash,'Wallet: '+d.wallet,'Nonce: '+id,'Expires: '+new Date(expires).toISOString(),'This verifies purchase ownership only. It does not authorize a payment.'].join('\n');
    await write('challenge/'+id,()=>({...d,id,binding:hash(binding),expires,message}));
    res.setHeader('Set-Cookie','fieldwork_recovery='+binding+'; HttpOnly; Secure; SameSite=Strict; Path=/recover; Max-Age=300');
    return json(200,{id,message,expires});
   }
   if(path==='/recover/wallet'&&req.method==='POST'){
    await rate(req,'proof');const d=await input(req),binding=cookie(req,'fieldwork_recovery');check(uuid(d.id)&&hex(binding),'Ownership verification required');
    // Consume atomically, including a refused signature: no challenge reuse or races.
    const challenge=await state('challenge/'+d.id,row=>{check(row&&!row.used&&row.expires>now()&&equal(row.binding,hash(binding)),'Recovery request expired');return {write:{...row,used:true},value:row}});
    const sig=Buffer.from(typeof d.signature==='string'?d.signature:'','base64');check(sig.length===64&&Keypair.fromPublicKey(challenge.wallet).verifyMessage(challenge.message,sig),'Wallet ownership not verified');
    const saved=await load(orderKey(challenge.reference));check(saved?.intent,'Purchase ownership not verified');
    const i=await api('/payment-intents/'+saved.intent+'/status'),proof=await verified(saved,i);
    check(proof.buyer===challenge.wallet&&[proof.hash,proof.innerHash].includes(challenge.transactionHash),'Purchase ownership not verified');
    await authorize(res,saved.reference);return json(200,{location:'/order'});
   }
   if(path==='/buy'&&req.method==='POST'){
    check(config.checkoutEnabled||equal(req.headers.authorization,'Bearer '+config.merchantToken),'Checkout unavailable');await rate(req,'buy',20);
    order=await currentOrder(req);
    if(!order){
     let token=cookie(req,'fieldwork_session');if(!hex(token)){token=randomBytes(32).toString('hex');res.setHeader('Set-Cookie','fieldwork_session='+token+'; HttpOnly; Secure; SameSite=Lax; Path=/; Max-Age=2592000')}
     const session=await write('session/'+hash(token),row=>row||{reference:randomUUID()});
     order=await write(orderKey(session.reference),row=>row||{reference:session.reference,events:[],ready:false,recoveryToken:randomBytes(32).toString('hex')});
    }
    const result=await reconcile(order);return redirect(['CREATED','QUOTED','FAILED','EXPIRED'].includes(result.intent.status)?result.order.checkoutURL:'/order');
   }
   if(path==='/order/retry'&&req.method==='POST'){
    order=await currentOrder(req);check(order,'Order required');const r=await reconcile(order);check(r.intent.status==='CANCELLED'&&!r.intent.proof,'Original outcome is not final');
    const reference=randomUUID();await write(orderKey(reference),()=>({reference,events:[],ready:false,recoveryToken:randomBytes(32).toString('hex')}));await authorize(res,reference);return redirect('/order');
   }
   if((path==='/order'||path==='/download'||path==='/order/status')&&req.method==='GET'||path==='/order/refresh'&&req.method==='POST'){
    order=await currentOrder(req);
    if(!order)return path==='/order/status'?json(401,{state:'no_saved_order'}):send(path==='/download'?403:200,recoveryForm());
    // Status calls are bounded in the browser and limited per session on the server.
    if(path==='/order/status')await rate(req,'status:'+order.reference,12);
    const r=await reconcile(order);order=r.order;
    const ready=!!(r.intent.status==='SETTLED'&&order.ready&&order.proof?.verified&&order.notificationVerified&&order.fulfilmentAcknowledged);
    if(path==='/download'){
     if(!ready)return send(409,orderView(order,r.intent));
     res.setHeader('Content-Disposition','attachment; filename="fieldwork-interview-guide.txt"');return send(200,guide(order.proof),'text/plain; charset=utf-8');
    }
    if(path==='/order/status')return json(200,{state:ready?'ready':r.intent.status,terminal:ready||['FAILED','EXPIRED','CANCELLED','CREATED','QUOTED'].includes(r.intent.status)});
    return send(200,orderView(order,r.intent));
   }
   if(path==='/'&&req.method==='GET')return send(200,html('Interview field guide',`<h1>Better questions.<br>Useful conversations.</h1><p>A practical interview worksheet for product teams, researchers and curious builders.</p><article><small>FIELD GUIDE / TEXT DOWNLOAD</small><h2>Make your next conversation count.</h2><p>Five interview prompts, a preparation checklist and a synthesis worksheet. Re-download it after your payment is verified.</p><p><b>0.03 test USDC</b></p><form method="post" action="/buy"><button${config.checkoutEnabled?'':' disabled'}>Pay with Alio</button></form><a href="/order">Check existing order</a>${config.checkoutEnabled?'':'<p>Public checkout is awaiting acceptance verification.</p>'}</article>`));
   return send(404,html('Not found','<h1>Page not found.</h1>'+button('Return to Fieldwork','/')));
  }catch(e){
   // Never log customer references, request bodies, signatures, recovery codes or credentials.
   if(path==='/events')return json(403,{error:'Notification verification incomplete; retry safely'});
   if(path.startsWith('/recover/')||path==='/order/status')return json(path==='/order/status'?503:403,{error:'Additional verification required. Check your details or try again shortly.'});
   if(path==='/recover')return send(403,recoveryForm('Additional verification required.','Recovery is temporarily unavailable or the details could not be verified. Keep your original purchase details and try again.'));
   if(order)return send(503,orderView(order,null,{unavailable:true}));
   return send(503,html('Order check unavailable','<h1>Order check temporarily unavailable.</h1><p>Your purchase has not been charged again. Keep your original browser and payment reference, then try checking the saved order shortly.</p><div class="actions">'+refresh+button('Recover a purchase','/recover')+button('Return to Fieldwork','/')+'</div>'));
  }
 };
}
