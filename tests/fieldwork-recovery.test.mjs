import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {randomUUID,randomBytes,createHash,createHmac} from 'node:crypto';
import {Keypair} from '@stellar/stellar-sdk';
import {createApplication} from '../fieldwork/application.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const issuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
function setup(){
 const records=new Map(),calls=[],buyer=Keypair.random(),reference=randomUUID(),id=randomUUID(),token=randomBytes(32).toString('hex');
 const config={origin:'https://fieldwork.test',alio:'https://alio.test',merchantId:'fieldwork',destination:Keypair.random().publicKey(),merchantToken:'test-operator',webhookSecrets:['test-signing-secret'],checkoutEnabled:true};
 const store={async state(name,fn){const result=fn(structuredClone(records.get(name)||null));if(result?.write!==undefined)records.set(name,structuredClone(result.write));return structuredClone(result?.value)},async load(name){return structuredClone(records.get(name)||null)},async health(){}};
 const intent={id,merchantId:config.merchantId,merchant:config.destination,orderReference:reference,amount:'0.03',settlement:{code:'USDC',issuer},status:'CREATED',fulfilment:'LOCKED'};
 records.set('session/'+hash(token),{reference});records.set('order/'+reference,{reference,intent:id,checkoutURL:config.alio+'/pay/private-existing-token',events:[],ready:false});
 let handler,clock=Date.now(),eventId=randomUUID(),verified=0,creates=0,failAPI=false;
 async function api(path,method='GET',body,idem){
  calls.push({path,method,body,idem});if(failAPI)throw Error('Offline');
  if(path==='/events')return {events:[{id:eventId,type:'payment.settled',paymentId:id,status:'failed'}]};
  if(path.startsWith('/events/')&&path.endsWith('/redeliver')){const r=await invoke('/events',{method:'POST',event:{version:1,id:eventId,type:'payment.settled',merchantId:'fieldwork',paymentId:id,orderReference:reference}});assert.equal(r.status,200);return {deliveries:[{status:'delivered'}]}}
  if(path.endsWith('/fulfil')){intent.fulfilment='FULFILLED';return structuredClone(intent)}
  if(path==='/payment-intents'&&method==='POST'){creates++;return {intent:{id},checkoutURL:config.alio+'/pay/private-existing-token'}}
  return structuredClone(intent);
 }
 const make=()=>createApplication({store,api,verify:async()=>{verified++},config,now:()=>clock});handler=make();
 async function invoke(path,{method='GET',owned=false,cookie,body,event,origin=config.origin}={}){
  let raw=body?JSON.stringify(body):'';const headers={host:'fieldwork.test',origin,'content-type':'application/json',...(owned?{cookie:'fieldwork_session='+token}:{}),...(cookie?{cookie}:{})};
  if(event){raw=JSON.stringify(event);const ts=String(Math.floor(clock/1000));Object.assign(headers,{'x-alio-timestamp':ts,'x-alio-event':event.id,'x-alio-signature':createHmac('sha256',config.webhookSecrets[0]).update(ts+'.'+raw).digest('hex')})}
  const req=Readable.from(raw?[Buffer.from(raw)]:[]);Object.assign(req,{url:path,method,headers,socket:{remoteAddress:'127.0.0.1'}});
  const response={headers:{},setHeader(k,v){this.headers[k.toLowerCase()]=v},writeHead(status,h){this.status=status;for(const [k,v]of Object.entries(h||{}))this.setHeader(k,v)},end(value){this.body=value||''}};
  await handler(req,response);return response;
 }
 return {records,calls,buyer,reference,id,token,intent,invoke,config,settle(){Object.assign(intent,{status:'SETTLED',fulfilment:'AWAITING_MERCHANT',proof:{verified:true,hash:'a'.repeat(64),innerHash:'b'.repeat(64),buyer:buyer.publicKey(),ledger:1}})},redeploy(){handler=make()},advance(ms){clock+=ms},offline(){failAPI=true},get verified(){return verified},get creates(){return creates}};
}

test('anonymous order and refresh have useful 200 recovery state; protected download is denied',async()=>{
 const f=setup();for(const [path,method]of [['/order','GET'],['/order/refresh','POST']]){const r=await f.invoke(path,{method});assert.equal(r.status,200);assert.match(r.body,/No saved order found/);assert.match(r.body,/action="\/recover"/);assert.doesNotMatch(r.body,/We need to check that/)}
 assert.equal((await f.invoke('/download')).status,403);assert.equal(f.calls.length,0);
});
test('unpaid refresh/back and buy reuse one checkout and never create another intent',async()=>{
 const f=setup();for(let n=0;n<3;n++)assert.match((await f.invoke('/order',{owned:true})).body,/Continue existing checkout/);
 const r=await f.invoke('/buy',{owned:true,method:'POST'});assert.equal(r.status,303);assert.equal(r.headers.location,f.config.alio+'/pay/private-existing-token');assert.equal(f.creates,0);
});
test('pending and uncertain states reconcile without offering any payment attempt',async()=>{
 for(const status of ['SUBMITTED','RECOVERY_REQUIRED']){const f=setup();f.intent.status=status;const r=await f.invoke('/order',{owned:true});assert.match(r.body,/Checking your payment/);assert.match(r.body,/data-poll-order/);assert.doesNotMatch(r.body,/Continue existing checkout/);assert.equal((await f.invoke('/buy',{owned:true,method:'POST'})).headers.location,'/order');assert.equal(f.creates,0)}
});
test('settled purchase repairs failed/missing signed notification, acknowledges once and restores download',async()=>{
 const f=setup();f.settle();const r=await f.invoke('/order',{owned:true});assert.equal(r.status,200);assert.match(r.body,/Payment successful/);assert.match(r.body,/Download ready/);assert.match(r.body,/0.03 test USDC/);assert.match(r.body,new RegExp(f.intent.proof.hash));assert(f.calls.some(c=>c.path.endsWith('/redeliver')));assert(f.verified>=2);
 const before=f.calls.filter(c=>c.path.endsWith('/fulfil')).length;const download=await f.invoke('/download',{owned:true});assert.equal(download.status,200);assert.match(download.body,/INTERVIEW FIELD GUIDE/);assert.equal(f.calls.filter(c=>c.path.endsWith('/fulfil')).length,before);assert.equal(f.creates,0);
 f.redeploy();assert.match((await f.invoke('/order',{owned:true})).body,/Payment successful/);assert.equal(f.creates,0);
});
test('signed duplicate events are safe; unsigned redirect or forged notification cannot authorize delivery',async()=>{
 const f=setup();f.settle();assert.equal((await f.invoke('/events',{method:'POST',body:{type:'payment.settled'}})).status,403);
 assert.equal(f.records.get('order/'+f.reference).notificationVerified,undefined);
 const e={version:1,id:randomUUID(),type:'payment.settled',merchantId:'fieldwork',paymentId:f.id,orderReference:f.reference};
 for(let n=0;n<2;n++)assert.equal((await f.invoke('/events',{method:'POST',event:e})).status,200);
 const saved=f.records.get('order/'+f.reference);assert.equal(saved.events.length,1);assert.equal(saved.fulfilmentAcknowledged,true);assert.equal(f.calls.filter(c=>c.path.endsWith('/fulfil')).length,1);
});
test('safe final failures allow the same checkout; cancelled checkout requires explicit retry',async()=>{
 for(const status of ['FAILED','EXPIRED']){const f=setup();f.intent.status=status;const r=await f.invoke('/order',{owned:true});assert.match(r.body,/Payment failed/);assert.match(r.body,/Continue existing checkout/);assert.equal(f.creates,0)}
 const f=setup();f.intent.status='CANCELLED';assert.match((await f.invoke('/order',{owned:true})).body,/Checkout cancelled/);assert.equal(f.creates,0);
 f.intent.status='RECOVERY_REQUIRED';assert.equal((await f.invoke('/order/retry',{owned:true,method:'POST'})).status,503);assert.equal(f.creates,0);
});
test('private token restores authorized access in another browser; public identifiers and wrong tokens fail',async()=>{
 const f=setup();f.settle();await f.invoke('/order',{owned:true});const saved=f.records.get('order/'+f.reference);
 for(const token of [undefined,'0'.repeat(64),f.intent.proof.hash])assert.equal((await f.invoke('/recover',{method:'POST',body:{reference:f.reference,token}})).status,403);
 const recovered=await f.invoke('/recover',{method:'POST',body:{reference:f.reference,token:saved.recoveryToken}});assert.equal(recovered.status,303);assert.match(recovered.headers['set-cookie'],/HttpOnly; Secure; SameSite=Lax/);
 f.redeploy();const r=await f.invoke('/download',{cookie:recovered.headers['set-cookie'].split(';')[0]});assert.equal(r.status,200);assert.equal(f.creates,0);
});
test('original paying wallet recovers legacy purchase, challenge is bound, expiring and single use',async()=>{
 const f=setup();f.settle();const challenge=await f.invoke('/recover/challenge',{method:'POST',body:{reference:f.reference,transactionHash:f.intent.proof.hash,wallet:f.buyer.publicKey()}});
 const c=JSON.parse(challenge.body),cookie=challenge.headers['set-cookie'].split(';')[0],signature=Buffer.from(f.buyer.signMessage(c.message)).toString('base64');
 assert.equal((await f.invoke('/recover/wallet',{method:'POST',body:{id:c.id,signature}})).status,403);
 const recovered=await f.invoke('/recover/wallet',{method:'POST',cookie,body:{id:c.id,signature}});assert.equal(recovered.status,200);assert.equal(JSON.parse(recovered.body).location,'/order');
 assert.equal((await f.invoke('/recover/wallet',{method:'POST',cookie,body:{id:c.id,signature}})).status,403);
 assert.equal((await f.invoke('/download',{cookie:recovered.headers['set-cookie'].split(';')[0]})).status,200);assert.equal(f.creates,0);
});
test('wallet with a public transaction but no paying-wallet ownership is refused; expired challenges fail',async()=>{
 for(const expired of [false,true]){const f=setup();f.settle();const attacker=Keypair.random();const r=await f.invoke('/recover/challenge',{method:'POST',body:{reference:f.reference,transactionHash:f.intent.proof.hash,wallet:attacker.publicKey()}}),c=JSON.parse(r.body);if(expired)f.advance(300001);
 const refused=await f.invoke('/recover/wallet',{method:'POST',cookie:r.headers['set-cookie'].split(';')[0],body:{id:c.id,signature:Buffer.from(attacker.signMessage(c.message)).toString('base64')}});assert.equal(refused.status,403);assert.equal(refused.headers['set-cookie'],undefined)}
});
test('status outage cannot reveal a download or permit repayment, CSRF is refused',async()=>{
 const f=setup();f.offline();const r=await f.invoke('/order',{owned:true});assert.equal(r.status,503);assert.match(r.body,/do not make another payment/);assert.doesNotMatch(r.body,/Continue existing checkout/);assert.equal((await f.invoke('/buy',{owned:true,method:'POST'})).status,503);
 assert.equal((await f.invoke('/recover',{method:'POST',origin:'https://attacker.test',body:{}})).status,403);assert.equal(f.creates,0);
});
test('wrong merchant, amount, asset or association cannot authorize a paid download',async()=>{
 for(const change of [{merchant:'wrong'},{amount:'0.04'},{orderReference:randomUUID()},{settlement:{code:'USDC',issuer:'wrong'}}]){const f=setup();f.settle();Object.assign(f.intent,change);assert.equal((await f.invoke('/download',{owned:true})).status,503);assert.equal(f.verified,0)}
});
test('a previously ready record cannot bypass a current non-settled payment status',async()=>{
 const f=setup();f.settle();await f.invoke('/order',{owned:true});f.intent.status='RECOVERY_REQUIRED';
 const r=await f.invoke('/download',{owned:true});assert.equal(r.status,409);assert.doesNotMatch(r.body,/Download field guide/);assert.match(r.body,/Checking your payment/);
});


test('Fieldwork home presents one priced guide and preserves saved orders without contacting Alio',async()=>{
 const f=setup();
 const fresh=await f.invoke('/');
 assert.match(fresh.body,/Digital download · TXT/);
 assert.match(fresh.body,/0.03 test USDC/);
 assert.match(fresh.body,/Check existing order/);
 assert.match(fresh.body,/action="\/buy"/);
 assert.doesNotMatch(fresh.body,/<script/);
 const returning=await f.invoke('/',{owned:true});
 assert.match(returning.body,/View my order/);
 assert.doesNotMatch(returning.body,/action="\/buy"|private-existing-token/);
 assert(!returning.body.includes(f.reference));
 f.config.checkoutEnabled=false;
 assert.doesNotMatch((await f.invoke('/')).body,/action="\/buy"/);
 assert.equal(f.calls.length,0);
});
test('recovery keeps private-code and wallet forms, with no payment requested',async()=>{
 const f=setup();
 const {body}=await f.invoke('/order');
 assert.match(body,/name="token" type="password"/);
 assert.match(body,/id="wallet-recovery" method="post"/);
 assert.match(body,/name="transactionHash"/);
 assert.match(body,/src="\/recovery-client.mjs"/);
 assert.doesNotMatch(body,/action="\/buy"|href="\/download"/);
 assert.equal(f.calls.length,0);
});
test('an unfamiliar provider state offers status refresh instead of checkout or download',async()=>{
 const f=setup();
 f.intent.status='PROVIDER_PENDING';
 const {body}=await f.invoke('/order',{owned:true});
 assert.match(body,/Refresh status/);
 assert.doesNotMatch(body,/private-existing-token|href="\/download"|action="\/buy"/);
});
