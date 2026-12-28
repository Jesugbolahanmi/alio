// Disposable CI service only. Drops the PostgreSQL COMMIT acknowledgement after
// the server has committed; no wallet, provider or live payment is contacted.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import net from 'node:net';
import pg from 'pg';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_WORKFLOW,'Checkout disposable PostgreSQL');
const service='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
let armed=true,dropped=false;
const proxy=net.createServer(downstream=>{
 const upstream=net.connect(55432,'127.0.0.1');let front=Buffer.alloc(0),back=Buffer.alloc(0),startup=true,awaitingCommit=false;
 downstream.on('error',()=>{});upstream.on('error',()=>downstream.destroy());
 downstream.on('close',()=>upstream.destroy());upstream.on('close',()=>downstream.destroy());
 downstream.on('data',chunk=>{
  front=Buffer.concat([front,chunk]);
  while(front.length>=(startup?4:5)){
   const length=startup?front.readUInt32BE(0):front.readUInt32BE(1)+1;
   if(length>(16*1024*1024)||length<(startup?4:5)){downstream.destroy();return}
   if(front.length<length)return;
   const frame=front.subarray(0,length);front=front.subarray(length);
   if(!startup&&armed&&frame[0]===81&&frame.subarray(5).toString('utf8').replace(/\0$/,'')==='COMMIT')awaitingCommit=true;
   startup=false;upstream.write(frame);
  }
 });
 upstream.on('data',chunk=>{
  back=Buffer.concat([back,chunk]);
  while(back.length>=5){
   const length=back.readUInt32BE(1)+1;if(length>16*1024*1024||length<5){upstream.destroy();return}
   if(back.length<length)return;
   const frame=back.subarray(0,length);back=back.subarray(length);
   if(awaitingCommit&&frame[0]===67&&frame.subarray(5).toString('utf8').replace(/\0$/,'')==='COMMIT'){
    armed=false;dropped=true;downstream.destroy();upstream.destroy();return;
   }
   downstream.write(frame);
  }
 });
});
await new Promise((resolve,reject)=>{proxy.once('error',reject);proxy.listen(0,'127.0.0.1',resolve)});
const port=proxy.address().port;
process.env.ALIO_DATABASE_URL='postgresql://alio_ci:disposable_ci_only@127.0.0.1:'+port+'/alio_ci_disposable';
process.env.ALIO_STORAGE_KEY='b'.repeat(64);
const storage=await import('../smart/storage.mjs');const {createIntent}=await import('../payment/intents.mjs');
const direct=new pg.Client({connectionString:service});await direct.connect();
try{
 const merchant={id:'alio-sandbox',name:'CI fixture',destination:'fixture'};
 const request={amount:'1',orderReference:'commit-loss',description:'fixture',idempotencyKey:'ci-commit-loss-key'};
 const index='.alio-market/intent-keys/'+createHash('sha256').update(merchant.id+':'+request.idempotencyKey).digest('hex')+'.json';
 assert.equal((await direct.query('SELECT count(*)::int AS n FROM alio_private.records WHERE record_key=$1',[index])).rows[0].n,0);
 let timer;
 const attempt=createIntent(merchant,request).then(()=>({success:true}),error=>({error}));
 const outcome=await Promise.race([attempt,new Promise((_,reject)=>{timer=setTimeout(()=>reject(Error('Timed out waiting for lost COMMIT acknowledgement')),15000)})]).finally(()=>clearTimeout(timer));
 assert.ok(outcome.error,'a lost COMMIT response must not report success');assert.equal(dropped,true);
 const indexRow=await storage.locked(()=>storage.readState(index));assert.ok(indexRow?.id,'server committed before the response was dropped');
 const recovered=await createIntent(merchant,request);assert.equal(recovered.intent.id,indexRow.id);
 const repeated=await createIntent(merchant,request);assert.equal(repeated.intent.id,recovered.intent.id);assert.equal(repeated.checkoutToken,recovered.checkoutToken);
 console.log('PASS: committed intent is recovered without duplication after COMMIT acknowledgement is lost');
}finally{
 await storage.closeStorage();await direct.end();await new Promise(resolve=>proxy.close(resolve));
}
