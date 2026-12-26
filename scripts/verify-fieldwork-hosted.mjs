// Dedicated Testnet acceptance account only. Private journal prevents blind retries.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {createHash,createHmac,randomUUID} from 'node:crypto';
import {Keypair,TransactionBuilder,Networks} from '@stellar/stellar-sdk';
const alio='https://alio-sage.vercel.app',origin='https://alio-fieldwork-sample.vercel.app';
const cfg=JSON.parse(fs.readFileSync('.alio-fieldwork-config.json'));
const creds=JSON.parse(fs.readFileSync('.alio-stabilization-local.json'));
const buyer=Keypair.fromSecret(creds.secret),file='.alio-fieldwork-acceptance.json';
const out='evidence/phase-2/completion/07-merchant';fs.mkdirSync(out,{recursive:true});
let j=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):null;
const save=()=>fs.writeFileSync(file,JSON.stringify(j),{mode:0o600});
const report={at:new Date().toISOString(),alio,merchant:origin,classification:'Controlled separately hosted merchant; shared database service, distinct private schema and encryption key',signing:'Dedicated automated Testnet signer; not Freighter',checks:[]};
const pass=name=>report.checks.push({name,status:'pass'});
const auth={'X-Alio-Merchant':cfg.merchantId,Authorization:'Bearer '+cfg.merchantToken};
async function request(url,{method='GET',headers={},body,expected=200}={}){const r=await fetch(url,{method,headers:{...headers,...(body?{'Content-Type':'application/json'}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'manual',signal:AbortSignal.timeout(150000)});const text=await r.text();assert.equal(r.status,expected,url+' HTTP '+r.status);return {r,text,json:()=>JSON.parse(text)}}
async function api(body){return (await request(alio+'/api',{method:'POST',headers:{Origin:alio},body:{...body,b:buyer.publicKey(),token:creds.token}})).json()}
async function merchant(path,method='GET',body){return (await request(alio+'/api/v1'+path,{method,headers:auth,body})).json()}
async function mode(paused){return request(origin+'/operator/events-mode',{method:'POST',headers:{Authorization:auth.Authorization},body:{paused}})}
async function recover(){
 let status;
 for(let n=0;n<6;n++){status=await merchant('/payment-intents/'+j.id+'/status');if(status.fulfilment==='FULFILLED')break;await new Promise(r=>setTimeout(r,2000));}
 assert.equal(status.status,'SETTLED');assert.equal(status.fulfilment,'FULFILLED');assert(status.proof?.verified);assert.equal(status.merchant,cfg.destination);assert.equal(status.amount,'0.03');
 const order=await request(origin+'/order',{headers:{Cookie:j.cookie}});assert(order.text.includes('Your field guide is ready.'));
 const download=await request(origin+'/download',{headers:{Cookie:j.cookie}});assert(download.text.includes('INTERVIEW FIELD GUIDE')&&download.text.includes(status.proof.hash));
 pass('Signed notification, independently rechecked exact settlement, actual protected guide delivered');
 pass('Private purchase and download restored without a new payment');
 report.proof=status.proof;report.paymentId=j.id;report.download={sha256:createHash('sha256').update(download.text).digest('hex'),bytes:Buffer.byteLength(download.text)};
 return status;
}
try{
 const config=(await request(alio+'/config')).json();report.build=config.build;assert.equal(config.storage,'postgresql');
 await request(origin+'/health');await request(origin+'/download',{expected:409});pass('Hosted PostgreSQL healthy; anonymous download denied');
 if(['purchase','resume-unsubmitted'].includes(process.argv[2])){
  if(process.argv[2]==='purchase'){
  assert(!j,'Existing attempt must be recovered instead of charged again');
  const buy=await request(origin+'/buy',{method:'POST',headers:{Origin:origin,Authorization:auth.Authorization},expected:303});
  const url=new URL(buy.r.headers.get('location'));assert.equal(url.origin,alio);
  j={id:url.pathname.split('/')[2],checkoutToken:url.hash.slice(1),cookie:buy.r.headers.get('set-cookie').split(';')[0],state:'CREATED'};save();
  }else assert.equal(j?.state,'CREATED','Only a provably unsubmitted attempt can be resumed');
  await request(origin+'/download',{headers:{Cookie:j.cookie},expected:409});pass('Unpaid customer download denied');
  const c=await api({action:'challenge'});await api({action:'connect',id:c.id,signature:Buffer.from(buyer.signMessage(c.message)).toString('base64')});
  const info=await api({action:'checkoutInfo',id:j.id,checkoutToken:j.checkoutToken});j.reference=info.orderReference;save();
  const units=n=>{const [a,b='']=n.split('.');return BigInt(a)*10000000n+BigInt(b.padEnd(7,'0'))};
  const q=await api({action:'checkoutQuote',id:j.id,checkoutToken:j.checkoutToken});
  assert.equal(q.network,'testnet');assert.equal(q.merchant,cfg.destination);assert.equal(units(q.amount),300000n);assert.equal(q.buyer,buyer.publicKey());
  assert(q.legs.every(l=>l.asset.code==='USDC'&&units(l.max)===300000n),'Acceptance must spend exact USDC only');
  const tx=TransactionBuilder.fromXDR(q.xdr,Networks.TESTNET);assert.equal(tx.source,buyer.publicKey());assert.equal(tx.operations.length,1);assert.equal(tx.operations[0].destination,cfg.destination);assert.equal(tx.operations[0].amount,'0.0300000');
  tx.sign(buyer);j.signedXdr=tx.toXDR();j.state='SUBMITTED_DO_NOT_REPEAT';save();
  const paid=await api({action:'checkoutSubmit',id:j.id,checkoutToken:j.checkoutToken,signedXdr:j.signedXdr});j.result=paid;save();
  assert.equal(paid.status,'SETTLED');pass('Merchant button, shared buyer checkout, exact authorized 0.03 Testnet USDC payment');
 }
 assert(j,'No private acceptance order exists');
 if(process.argv[2]==='recover-delivery')await merchant('/payment-intents/'+j.id+'/notify','POST',{});
 await recover();
 if(process.argv[2]==='webhooks'){
  const events=(await merchant('/events')).events.filter(e=>e.paymentId===j.id),settled=events.find(e=>e.type==='payment.settled');assert(settled);
  await mode(true);
  const failed=await merchant('/events/'+settled.id+'/redeliver','POST',{});assert.equal(failed.deliveries[0].status,'pending');
  const queued=(await merchant('/events')).events.find(e=>e.id===settled.id);assert.equal(queued.lastStatus,503);pass('Real merchant outage returns 503 and preserves durable pending event');
  await mode(false);
  // Exercise the authorized scheduled worker after the persisted retry becomes due.
  const delay=Math.max(0,queued.next-Date.now()+100);if(delay)await new Promise(r=>setTimeout(r,delay));
  await request(alio+'/api/worker',{headers:{Authorization:'Bearer '+cfg.cronSecret}});
  const retried=(await merchant('/events')).events.find(e=>e.id===settled.id);assert.equal(retried.status,'delivered');assert(retried.attempts>=2);pass('Persisted failed notification retried by authenticated hosted worker');
  const payload={id:settled.id,version:1,type:'payment.settled',merchantId:cfg.merchantId,paymentId:j.id,orderReference:j.reference};
  async function event(value,age=0,valid=true){const ts=String(Math.floor(Date.now()/1000)-age),body=JSON.stringify(value),sig=valid?createHmac('sha256',cfg.webhookSecret).update(ts+'.'+body).digest('hex'):'0'.repeat(64);return request(origin+'/events',{method:'POST',headers:{'X-Alio-Timestamp':ts,'X-Alio-Signature':sig,'X-Alio-Event':value.id},body:value,expected:valid&&age===0?200:409});}
  await event(payload);pass('Duplicate signed notification is idempotent');
  await event(payload,0,false);await event(payload,601);pass('Forged and stale webhook signatures refused');
  await event({...payload,id:randomUUID(),type:'payment.created'});await event({...payload,id:randomUUID(),type:'payment.submitted'});pass('Out-of-order created/submitted events cannot reverse fulfilment');
  await recover();report.event={id:settled.id,attempts:retried.attempts,status:retried.status};
 }
 j.state='DELIVERED';save();report.status='pass';
}catch(e){report.status='fail';report.error=e.message;process.exitCode=1;}finally{
 fs.writeFileSync(out+'/'+(process.argv[2]||'recover')+'.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
}
