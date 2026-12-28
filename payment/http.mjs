import { authenticateMerchant, createIntent, loadIntent, quoteIntent, submitIntent, reconcileIntent, cancelIntent, publicIntent, notifyMerchant, acknowledgeFulfilment } from './intents.mjs';
import { marketIdentity, verifyMarket } from '../smart/market.mjs';
import { readState, writeState, locked } from '../smart/storage.mjs';
import {dispatchOutbox,merchantEvents,redeliverEvent} from './outbox.mjs';

// Server-to-server merchant API. Merchant secrets never enter the store bundle.
export async function merchantHTTP(req,res,origin){
  if(!req.url.startsWith('/api/v1/'))return false;
  const send=(status,data)=>{res.writeHead(status,{'Content-Type':'application/json'});res.end(JSON.stringify(data))};
  try{
    if(req.headers.origin&&req.headers.origin!==origin)throw Error('Origin refused');
    const m=authenticateMerchant(req.headers['x-alio-merchant'],req.headers.authorization?.replace(/^Bearer /,''));
    if(req.url==='/api/v1/events'&&req.method==='GET'){send(200,{events:await merchantEvents(m.id)});return true;}
    const replay=req.url.match(/^\/api\/v1\/events\/([a-f0-9-]{36})\/redeliver$/);
    if(replay&&req.method==='POST'){await redeliverEvent(m.id,replay[1]);send(200,{deliveries:await dispatchOutbox({merchantId:m.id,eventId:replay[1],limit:1})});return true;}
    const match=req.url.match(/^\/api\/v1\/payment-intents(?:\/([a-f0-9-]{36}))?(?:\/(quote|submit|status|cancel|receipt|notify|fulfil))?$/);
    if(!match)return send(404,{error:'Unknown payment endpoint'}),true;
    const [,id,action]=match;
    if(!['GET','POST'].includes(req.method))return send(405,{}),true;
    let body={};
    if(req.method==='POST'){
      if(req.headers['content-type']?.split(';')[0]!=='application/json')throw Error('JSON required');
      let text='';for await(const part of req){text+=part;if(Buffer.byteLength(text)>20000)throw Error('Request too large')}
      body=JSON.parse(text);
    }
    let result=await locked(async()=>{
      const rateKey='.alio-market/merchant-rate/'+m.id+'.json';let rate=await readState(rateKey);
      if(!rate||Date.now()-rate.start>60000)rate={start:Date.now(),count:0};
      if(rate.count++>=60)throw Error('Merchant rate limit exceeded');await writeState(rateKey,rate);
      if(!id&&req.method==='POST'){const created=await createIntent(m,{...body,idempotencyKey:req.headers['idempotency-key']});return {...created,checkoutURL:origin+'/pay/'+created.intent.id+'#'+created.checkoutToken}}
      let i=await loadIntent(id,m);
      if(req.method==='GET'){
        return async()=>{const latest=await reconcileIntent(i);return action==='receipt'?latest.proof||{status:latest.status}:publicIntent(latest)};
      }
      if(action==='quote'||action==='submit'){
        const identity=await marketIdentity('.alio-market');
        const validate=async()=>{const latest=await marketIdentity('.alio-market');if(JSON.stringify(identity.pub)!==JSON.stringify(latest.pub))throw Error('Merchant configuration changed. Retry checkout.');await loadIntent(id,m)};
        return async()=>{await verifyMarket(identity);if(action==='quote')return quoteIntent(i,body.buyer,identity,body.preferences,validate);return publicIntent(await submitIntent(i,body.signedXdr,identity,undefined,validate))};
      }
      if(action==='cancel')i=await cancelIntent(i);
      else if(action==='status'||action==='notify')return async()=>publicIntent(await reconcileIntent(i));
      else if(action==='fulfil')i=await acknowledgeFulfilment(i,body.reference);
      else throw Error('Unknown payment action');
      return publicIntent(i);
    });
    if(typeof result==='function')result=await result();
    if(['notify','submit'].includes(action))try{await dispatchOutbox({merchantId:m.id,paymentId:id,limit:5})}catch{console.warn('Webhook delivery deferred');}
    send(200,result);
  }catch(e){send(409,{error:e.message.slice(0,220)})}
  return true;
}
