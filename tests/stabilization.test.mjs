import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,writeFileSync,rmSync,mkdirSync,readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {randomBytes,createCipheriv} from 'node:crypto';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {hash,load} from '../network.mjs';
import {issueDownload,consumeDownload} from '../smart/downloads.mjs';
import {locked} from '../smart/storage.mjs';
import {deliveryStatus} from '../smart/delivery.mjs';
import {settledFulfilment} from '../smart/entitlements.mjs';
import {checkPublicOutput} from '../scripts/build-release.mjs';
import {routeFor} from '../smart/routing.mjs';
import {reloadly} from '../smart/reloadly.mjs';
const purchase=load('evidence/receipt.json'),session='c'.repeat(64);
const customer=()=>({b:purchase.o.b,owner:hash(session),mode:'external',sessionExpires:1000000,orders:[structuredClone(purchase)]});
test('unpaid, unauthenticated, expired session and foreign customer cannot request downloads',async()=>locked(async()=>{
 for(const [state,token] of [[null,session],[customer(),'wrong'],[{...customer(),orders:[]},session],[{...customer(),sessionExpires:0},session],[{...customer(),b:purchase.o.pub.v},session]])await assert.rejects(issueDownload(state,token,purchase.o.sku,1000),/refused/);
}));
test('existing verified purchase remains downloadable with a one-use session-bound authorization',async()=>locked(async()=>{
 const state=customer(),ticket=await issueDownload(state,session,purchase.o.sku,1000);
 const data=await consumeDownload(structuredClone(state),session,purchase.o.sku,ticket.token,2000);assert.equal(hash(data),purchase.o.digest);
 await assert.rejects(consumeDownload(state,session,purchase.o.sku,ticket.token,2001),/refused/);
}));
test('another product, copied ticket, modified ticket and expired ticket never release bytes',async()=>locked(async()=>{
 const state=customer(),ticket=await issueDownload(state,session,purchase.o.sku,1000);
 await assert.rejects(consumeDownload(state,session,'signal',ticket.token,1001),/refused/);
 await assert.rejects(consumeDownload({...state,owner:hash('d'.repeat(64))},'d'.repeat(64),purchase.o.sku,ticket.token,1001),/refused/);
 await assert.rejects(consumeDownload(state,session,purchase.o.sku,(ticket.token[0]==='a'?'b':'a')+ticket.token.slice(1),1001),/refused/);
 await assert.rejects(consumeDownload(state,session,purchase.o.sku,ticket.token,ticket.expires),/refused/);
}));
test('altered order association cannot reuse a valid entitlement',async()=>locked(async()=>{
 const state=customer();state.orders[0].o.sku='signal';await assert.rejects(issueDownload(state,session,'signal',1000));
}));

test('concurrent download requests consume a ticket exactly once',async()=>{
 const state=customer(),ticket=await locked(()=>issueDownload(state,session,purchase.o.sku,1000));
 const results=await Promise.allSettled(Array.from({length:8},()=>consumeDownload(state,session,purchase.o.sku,ticket.token,2000)));
 assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 assert.equal(results.filter(r=>r.status==='rejected').length,7);
 assert.equal(hash(results.find(r=>r.status==='fulfilled').value),purchase.o.digest);
 const next=await locked(()=>issueDownload(state,session,purchase.o.sku,3000));
 assert.equal(hash(await consumeDownload(state,session,purchase.o.sku,next.token,4000)),purchase.o.digest);
});
test('static output fails closed on product files, backend modules and private directories',t=>{
 const directory=mkdtempSync(join(tmpdir(),'alio-public-'));t.after(()=>rmSync(directory,{recursive:true,force:true}));
 writeFileSync(join(directory,'build.json'),JSON.stringify({commit:'a'.repeat(40),builtAt:new Date().toISOString(),engine:'executable-path-v2',release:'2.1'}));checkPublicOutput(directory);
 for(const file of ['paid.zip','server.mjs','.env']){writeFileSync(join(directory,file),'forbidden');assert.throws(()=>checkPublicOutput(directory),/prohibited/);rmSync(join(directory,file))}
});

test('hosted product storage refuses missing keys and corrupted authenticated content',t=>{
 const directory=mkdtempSync(join(tmpdir(),'alio-products-'));t.after(()=>rmSync(directory,{recursive:true,force:true}));
 const p=load('catalog.json')[0],data=readFileSync('private/products/'+p.sku+'.zip');
 writeFileSync(join(directory,'catalog.json'),readFileSync('catalog.json'));mkdirSync(join(directory,'private/catalogue'),{recursive:true});
 const key=randomBytes(32),iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(p.sku+'\0'+p.digest));const ciphertext=Buffer.concat([cipher.update(data),cipher.final()]);
 const sealed=Buffer.concat([iv,cipher.getAuthTag(),ciphertext]);writeFileSync(join(directory,'private/catalogue',p.sku+'.enc'),sealed);
 const code=`import {productData} from ${JSON.stringify(new URL('../smart/products.mjs',import.meta.url).href)};productData(${JSON.stringify(p.sku)});`;
 const run=secret=>spawnSync(process.execPath,['--input-type=module','-e',code],{cwd:directory,env:{...process.env,VERCEL:'1',ALIO_PRODUCT_KEY:secret},encoding:'utf8'});
 assert.equal(run(key.toString('hex')).status,0);
 assert.notEqual(run('').status,0);assert.notEqual(run(randomBytes(32).toString('hex')).status,0);
 sealed[sealed.length-1]^=1;writeFileSync(join(directory,'private/catalogue',p.sku+'.enc'),sealed);assert.notEqual(run(key.toString('hex')).status,0);
 rmSync(join(directory,'private/catalogue',p.sku+'.enc'));assert.notEqual(run(key.toString('hex')).status,0);
});
test('payment settlement alone never marks pending or failed delivery ready',()=>{
 assert.deepEqual(deliveryStatus({status:'SUBMITTED'}),{label:'Confirming',ready:false,review:true});
 assert.equal(deliveryStatus({status:'AWAITING_PAYMENT'}).label,'Pending payment');
 assert.equal(deliveryStatus({status:'FAILED'}).label,'Failed');
 assert.equal(deliveryStatus({status:'CANCELLED'}).label,'Cancelled');
 for(const fulfilment of ['delivery_pending','AWAITING_MERCHANT',undefined])assert.deepEqual(deliveryStatus({status:'SETTLED',fulfilment}),{label:'Processing delivery',ready:false,review:true});
 assert.equal(deliveryStatus({status:'SETTLED',fulfilment:'delivery_failed'}).label,'Needs review');
 assert.equal(deliveryStatus({status:'RECOVERY_REQUIRED',fulfilment:'ready'}).ready,false);
 assert.equal(deliveryStatus({status:'SETTLED',fulfilment:'ready'}).ready,true);
 assert.equal(deliveryStatus({status:'SETTLED',fulfilment:'FULFILLED'}).ready,true);
 assert.equal(settledFulfilment(purchase),'ready');
 assert.equal(settledFulfilment({...purchase,o:{...purchase.o,digest:'0'.repeat(64)}}),'review_required');
});
test('all valid product paths retain identity while malformed routes cannot select another product',()=>{
 for(const p of load('catalog.json'))assert.equal(routeFor('/store/products/'+p.sku),'product/'+p.sku);
 for(const path of ['/store/products/','/store/products/qr-studio/extra','/store/products/%2F','/store/products/../'])assert.equal(routeFor(path),'not-found');
});
test('hosted supplier credentials do not enable purchasing before sandbox acceptance',()=>{
 const env={VERCEL:'1',RELOADLY_TEST_CLIENT_ID:'test',RELOADLY_TEST_CLIENT_SECRET:'test'};
 assert.equal(reloadly(env).enabled,false);assert.equal(reloadly({...env,ALIO_RELOADLY_VERIFIED:'true'}).enabled,true);
});
