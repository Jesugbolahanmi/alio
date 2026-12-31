import test from 'node:test';
import assert from 'node:assert/strict';
import {preparationSession} from '../smart/preparation-session.mjs';

function fixture(){
 let state={owner:'synthetic',status:'ready',preparation:{status:'QUOTED',quote:{id:'fixture'}}},held=false,tail=Promise.resolve(),checkoutPending=false;
 const locked=async fn=>{let release;const prior=tail;tail=new Promise(r=>release=r);await prior;held=true;try{return await fn()}finally{held=false;release()}};
 const deps={locked,read:async()=>structuredClone(state),write:async v=>{assert.ok(held);state=structuredClone(v)},validate:async(_current,next)=>{if(checkoutPending&&next.preparation.status==='SUBMITTED')throw Error('Checkout pending')}};
 return {get state(){return structuredClone(state)},set state(v){state=v},get held(){return held},set checkoutPending(v){checkoutPending=v},run:(snapshot,fn)=>preparationSession(snapshot,deps,fn)};
}
const gate=()=>{let release;return {wait:new Promise(r=>release=r),release:()=>release()}};
test('preparation releases lock during work; stale approval cannot dispatch twice',async()=>{
 const f=fixture(),snapshot=f.state,g=gate();let sends=0;
 const run=()=>f.run(snapshot,async(s,save)=>{assert.equal(f.held,false);await g.wait;s.preparation.status='SUBMITTED';s.preparation.signed='synthetic';await save(s);assert.equal(f.state.preparation.signed,'synthetic');sends++;return s});
 const a=run(),b=run();g.release();const results=await Promise.allSettled([a,b]);
 assert.equal(sends,1);assert.equal(results.filter(r=>r.status==='rejected').length,1);assert.equal(f.state.preparation.status,'SUBMITTED');
});
test('a checkout becoming pending during preflight prevents preparation dispatch',async()=>{
 const f=fixture();let sends=0;
 await assert.rejects(f.run(f.state,async(s,save)=>{f.checkoutPending=true;s.preparation.status='SUBMITTED';await save(s);sends++}),/Checkout pending/);
 assert.equal(sends,0);assert.equal(f.state.preparation.status,'QUOTED');
});
test('stale recovery never replaces a newer confirmed preparation',async()=>{
 const f=fixture();f.state={...f.state,preparation:{status:'SUBMITTED',signed:'synthetic'}};
 await assert.rejects(f.run(f.state,async(s,save)=>{f.state={...s,preparation:{status:'SETTLED',proof:{verified:true}}};s.preparation.status='RECOVERY_REQUIRED';await save(s)}),/changed/);
 assert.equal(f.state.preparation.status,'SETTLED');
});
test('session changes abort commit and preserve unrelated fields',async()=>{
 const f=fixture();await assert.rejects(f.run(f.state,async(s,save)=>{f.state={...f.state,orders:['new-order']};s.preparation.status='CANCELLED';await save(s)}),/changed/);
 assert.deepEqual(f.state.orders,['new-order']);assert.equal(f.state.preparation.status,'QUOTED');
});
test('journal persists before dispatch and a lost response stays recoverable',async()=>{
 const f=fixture();await f.run(f.state,async(s,save)=>{s.preparation.status='SUBMITTED';s.preparation.signed='synthetic';await save(s);assert.equal(f.state.preparation.status,'SUBMITTED');s.preparation.status='RECOVERY_REQUIRED';await save(s)});
 assert.equal(f.state.preparation.status,'RECOVERY_REQUIRED');assert.equal(f.state.preparation.signed,'synthetic');
});
