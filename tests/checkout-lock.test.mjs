import test from 'node:test';
import assert from 'node:assert/strict';
import {acquireRequestLock} from '../smart/lock-acquire.mjs';
import {pendingDemo,recordDemoCheckout,completeDemoRecovery,withDemoLock,startAnotherDemo} from '../smart/demo-recovery.mjs';
const id='11111111-1111-4111-8111-111111111111',checkout='22222222-2222-4222-8222-222222222222';
function store(){const m=new Map();return {get length(){return m.size},key:i=>[...m.keys()][i],getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)}}
test('contended advisory acquisition waits without executing protected work and succeeds after release',async()=>{
 let time=0,attempts=0,executions=0;
 const client={query:async()=>({rows:[{acquired:++attempts===3}]})};
 if(await acquireRequestLock(client,{timeoutMs:300,intervalMs:100,now:()=>time,sleep:async ms=>{time+=ms}}))executions++;
 assert.equal(attempts,3);assert.equal(time,200);assert.equal(executions,1);
});
test('advisory contention times out before protected work; query failures propagate',async()=>{
 let time=0,executions=0;const options={timeoutMs:250,intervalMs:100,now:()=>time,sleep:async ms=>{time+=ms}};
 if(await acquireRequestLock({query:async()=>({rows:[{acquired:false}]})},options))executions++;
 assert.equal(time,250);assert.equal(executions,0);
 await assert.rejects(acquireRequestLock({query:async()=>{throw Error('db unavailable')}},options),/db unavailable/);
});
test('uncertain demo creation reuses request ID until the matching checkout is loaded',()=>{
 const s=store(),uuid=()=>id;
 assert.equal(pendingDemo(s,'wallet','1','USDC',uuid),id);
 assert.equal(pendingDemo(s,'wallet','1','USDC',()=>{throw Error('must reuse')}),id);
 assert.throws(()=>recordDemoCheckout(s,'wallet','1','USDC',id,'https://evil.example'),/Invalid/);
 recordDemoCheckout(s,'wallet','1','USDC',id,'/pay/'+checkout+'#'+'a'.repeat(64));
 completeDemoRecovery(s,'33333333-3333-4333-8333-333333333333');assert.equal(s.length,1);
 completeDemoRecovery(s,checkout);assert.equal(s.length,1);
 startAnotherDemo(s,'wallet','1','USDC');assert.equal(s.length,0);
 assert.equal(pendingDemo(s,'wallet','1','USDC',()=>checkout),checkout);
});
test('storage failure prevents the creation request from being issued',()=>{
 assert.throws(()=>pendingDemo({getItem:()=>null,setItem:()=>{throw Error('storage denied')}},'wallet','1','USDC',()=>id),/storage denied/);
});
test('different settlement terms retain separate recovery IDs',()=>{
 const s=store();
 assert.equal(pendingDemo(s,'wallet','1','USDC',()=>id),id);
 assert.equal(pendingDemo(s,'wallet','1','XLM',()=>checkout),checkout);
 assert.equal(pendingDemo(s,'wallet','1','USDC',()=>{throw Error('must reuse')}),id);
});
test('two tabs and lost responses reuse one request until a settled checkout is explicitly replaced',async()=>{
 const s=store();let tail=Promise.resolve(),created=0;
 const locks={request:(_name,fn)=>{const next=tail.then(fn);tail=next.catch(()=>{});return next}};
 const begin=()=>withDemoLock(locks,()=>pendingDemo(s,'wallet','1','USDC',()=>{created++;return id}));
 assert.deepEqual(await Promise.all([begin(),begin()]),[id,id]);
 assert.equal(await begin(),id);assert.equal(created,1);
 assert.throws(()=>startAnotherDemo(s,'wallet','1','USDC'),/Check the existing checkout/);
 recordDemoCheckout(s,'wallet','1','USDC',id,'/pay/'+checkout+'#'+'a'.repeat(64));
 completeDemoRecovery(s,checkout);
 await withDemoLock(locks,()=>startAnotherDemo(s,'wallet','1','USDC'));
 assert.equal(await withDemoLock(locks,()=>pendingDemo(s,'wallet','1','USDC',()=>checkout)),checkout);
 assert.throws(()=>withDemoLock(null,()=>{}),/cannot safely coordinate/);
});
