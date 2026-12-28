// CI-only application handler acceptance: disposable database and fake Horizon.
// It replaces catalogue ciphertext only in the disposable Actions checkout.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {createCipheriv,createHash,randomBytes,randomUUID} from 'node:crypto';
import {Keypair,Networks,Account,TransactionBuilder,Operation,Asset} from '@stellar/stellar-sdk';
import {USDC} from '../payment/assets.mjs';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.ok(process.env.GITHUB_WORKFLOW==='Checkout disposable PostgreSQL'||(process.env.GITHUB_WORKFLOW==='Public regression tests'&&process.env.GITHUB_EVENT_NAME==='workflow_dispatch'&&process.env.GITHUB_REF==='refs/heads/ci/checkout-lock-recovery'));
process.env.ALIO_DATABASE_URL='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
process.env.ALIO_STORAGE_KEY='b'.repeat(64);
process.env.ALIO_PRODUCT_KEY=randomBytes(32).toString('hex');
process.env.ALIO_BUILD_COMMIT=process.env.GITHUB_SHA;
process.env.VERCEL='1';process.env.VERCEL_ENV='preview';process.env.ALIO_ORIGIN='https://ci.invalid';delete process.env.VERCEL_URL;
const products=JSON.parse(readFileSync('catalog.json','utf8'));assert.equal(products.length,20);
mkdirSync('private/catalogue',{recursive:true});
for(const p of products){
 const data=Buffer.from('Disposable CI product: '+p.sku+'\n');p.digest=createHash('sha256').update(data).digest('hex');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',Buffer.from(process.env.ALIO_PRODUCT_KEY,'hex'),iv);
 cipher.setAAD(Buffer.from(p.sku+'\0'+p.digest));const encrypted=Buffer.concat([cipher.update(data),cipher.final()]);
 writeFileSync('private/catalogue/'+p.sku+'.enc',Buffer.concat([iv,cipher.getAuthTag(),encrypted]));
}
writeFileSync('catalog.json',JSON.stringify(products));
const {buildRelease}=await import('../scripts/build-release.mjs');buildRelease();
const {productData}=await import('../smart/products.mjs');for(const p of products)assert.match(productData(p.sku).toString(),/^Disposable CI product:/);
const storage=await import('../smart/storage.mjs'),{handler}=await import('../smart/server.mjs');
const token=randomBytes(32).toString('hex'),buyerKey=Keypair.random(),buyer=buyerKey.publicKey(),other=Keypair.random().publicKey();
const hash=x=>createHash('sha256').update(x).digest('hex');
await storage.locked(async()=>{for(const b of [buyer,other])await storage.writeState('.alio-market/'+b+'.json',{owner:hash(token),mode:'external',sessionExpires:Date.now()+60000,status:'ready',b,pub:{},orders:[]})});
let outage=false,holdBuyer=false,enter,release,holdReceipt=false,enterReceipt,releaseReceipt,enterSubmit,releaseSubmit,sends=0;
const started=new Promise(r=>enter=r),gate=new Promise(r=>release=r),receiptStarted=new Promise(r=>enterReceipt=r),receiptGate=new Promise(r=>releaseReceipt=r);
const submitStarted=new Promise(r=>enterSubmit=r),submitGate=new Promise(r=>releaseSubmit=r);
const within=async(p,label)=>{let timer;try{return await Promise.race([p,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out waiting for '+label)),10000)})])}finally{clearTimeout(timer)}};
globalThis.fetch=async (url,options={})=>{
 const u=new URL(String(url));assert.equal(u.origin,'https://horizon-testnet.stellar.org','external network forbidden in CI');
 if(u.pathname==='/')return {ok:true,status:200,json:async()=>({network_passphrase:Networks.TESTNET})};
 if(u.pathname.startsWith('/accounts/')){
  if(outage)return {ok:false,status:503};
  if(holdBuyer&&u.pathname==='/accounts/'+buyer){enter();await gate}
  return {ok:true,status:200,json:async()=>({account_id:u.pathname.split('/').at(-1),subentry_count:0,num_sponsoring:0,num_sponsored:0,balances:[]})};
 }
 if(u.pathname==='/ledgers')return {ok:true,status:200,json:async()=>({_embedded:{records:[{closed_at:new Date().toISOString(),base_reserve_in_stroops:5000000}]}})};
 if(u.pathname==='/transactions'&&options.method==='POST'){
  sends++;const envelope=options.body.get('tx');const tx=TransactionBuilder.fromXDR(envelope,Networks.TESTNET);
  enterSubmit();await submitGate;return {ok:true,status:200,json:async()=>({hash:Buffer.from(tx.hash()).toString('hex'),successful:true})};
 }
 if(u.pathname.startsWith('/transactions/')){
  if(holdReceipt){enterReceipt();await receiptGate}
  return outage?{ok:false,status:503}:{ok:false,status:404};
 }
 throw Error('Unexpected network request: '+u.pathname);
};
async function api(body){
 const req={method:'POST',url:'/api',headers:{host:'ci.invalid',origin:'https://ci.invalid','content-type':'application/json'},async *[Symbol.asyncIterator](){yield JSON.stringify(body)}};
 let status,result;const res={writableEnded:false,setHeader(){},writeHead(n){status=n},end(v){this.writableEnded=true;result=JSON.parse(v)}};
 await handler(req,res);return {status,body:result};
}
try{
 holdBuyer=true;const balance=api({action:'balances',b:buyer,token});await within(started,'balance request');
 const id=randomUUID(),create={action:'demoCheckout',b:other,token,id,limit:'1',settlement:'USDC'};
 const [first,second]=await Promise.all([api(create),api(create)]);
 assert.equal(first.status,200);assert.equal(second.status,200);assert.equal(first.body.checkoutURL,second.body.checkoutURL);
 release();assert.equal((await balance).status,200);holdBuyer=false;
 // Discarding a response and retrying must recover the same capability and intent.
 const retry=await api(create);assert.equal(retry.status,200);assert.equal(retry.body.checkoutURL,first.body.checkoutURL);
 const [path,cap]=first.body.checkoutURL.split('#'),intentId=path.split('/').at(-1);
 const info=await api({action:'checkoutInfo',id:intentId,checkoutToken:cap});assert.equal(info.status,200);assert.equal(info.body.status,'CREATED');
 outage=true;const failed=await api({...create,id:randomUUID()});assert.equal(failed.status,409);
 outage=false;const recovered=await api(create);assert.equal(recovered.body.checkoutURL,first.body.checkoutURL);
 // Sign a genuine Testnet setup XDR, but intercept all ledger traffic. The
 // signed envelope must commit before the single simulated POST starts.
 const tx=new TransactionBuilder(new Account(buyer,'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.changeTrust({asset:new Asset('USDC',USDC.issuer),limit:'1000'})).setTimeout(120).build();
 const txHash=Buffer.from(tx.hash()).toString('hex'),signature=Buffer.from(buyerKey.sign(tx.hash())).toString('base64');
 await storage.locked(async()=>{const st=await storage.readState('.alio-market/'+buyer+'.json');st.status='new';st.pub={s:other,v:Keypair.random().publicKey()};st.active={hash:txHash,xdr:tx.toXDR()};await storage.writeState('.alio-market/'+buyer+'.json',st)});
 holdReceipt=true;const sign=api({action:'sign',b:buyer,token,id:txHash,signature});await within(Promise.race([submitStarted,sign.then(r=>{throw Error('Sign ended before submission: '+JSON.stringify(r))})]),'submission');
 const before=await storage.locked(()=>storage.readState('.alio-market/'+buyer+'.json'));assert.ok(before.active.signed);assert.equal(before.status,'pending');
 const duplicate=await api({action:'sign',b:buyer,token,id:txHash,signature});assert.equal(duplicate.body.status,'pending');assert.equal(sends,1);
 releaseSubmit();await within(Promise.race([receiptStarted,sign.then(r=>{throw Error('Sign ended before reconciliation: '+JSON.stringify(r))})]),'receipt lookup');const checking=api({action:'status',b:buyer,token});
 const concurrent=await api({...create,id:randomUUID()});assert.equal(concurrent.status,200);
 holdReceipt=false;releaseReceipt();assert.equal((await sign).body.status,'pending');assert.equal((await checking).body.status,'pending');assert.equal(sends,1);
 outage=true;assert.equal((await api({action:'status',b:buyer,token})).status,409);
 const journal=await storage.locked(()=>storage.readState('.alio-market/'+buyer+'.json'));assert.equal(journal.active.signed,before.active.signed);assert.equal(journal.status,'pending');
 console.log('PASS: full dummy catalogue build and PostgreSQL-backed handler concurrency, lost response, recovery and simulated upstream outage');
}finally{await storage.closeStorage()}
