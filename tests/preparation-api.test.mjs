import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {preparationSession} from '../smart/preparation-session.mjs';
const pending=p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p?.status);
function fixture(){
 let held=false,enabled=true,enter,release;
 const started=new Promise(r=>enter=r),gate=new Promise(r=>release=r),token='a'.repeat(64),file='fixture/buyer.json';
 const records=new Map([[file,{owner:token,b:'buyer',status:'ready',orders:[]}]]);
 const read=async k=>structuredClone(records.get(k)||null),write=async(k,v)=>records.set(k,structuredClone(v));
 const locked=async fn=>{assert.equal(held,false);held=true;try{return await fn()}finally{held=false}};
 const quote=async(s,_cap,save)=>{assert.equal(held,false);enter();await gate;s.preparation={status:'QUOTED',quote:{id:'synthetic'}};await save(s);return s.preparation};
 const ctx={Date,JSON,Object,Set,structuredClone,dir:'fixture',StrKey:{isValidEd25519PublicKey:()=>true},hash:x=>x,requireThat:(v,m)=>{if(!v)throw Error(m)},readState:read,writeState:write,locked,preparationPending:pending,preparationSession,
  preparationEnabled:()=>enabled,quotePreparation:quote,customerPayments:async s=>s.payments||[],
  reconcilePreparation:async(s,save)=>{assert.equal(held,false);s.preparation.status='SETTLED';s.preparation.proof={verified:true};await save(s);return s.preparation},
  checkoutIntent:async()=>({id:'i'}),marketIdentity:async()=>({pub:{s:'s'}}),verifyMarket:async()=>{},
  quoteIntent:async(_i,_b,_m,_p,validate)=>{await locked(validate);return {ok:true}}
 };
 const source=readFileSync(new URL('../smart/server.mjs',import.meta.url),'utf8');
 const api=runInNewContext('('+source.slice(source.indexOf('async function api('),source.indexOf('\nexport async function handler'))+')',ctx);
 const request=async(action,extra={})=>{const r=await locked(()=>api({action,b:'buyer',token,...extra},{}));return typeof r==='function'?r():r};
 return {request,started,release,records,file,set enabled(v){enabled=v},async deferred(action){return locked(()=>api({action,b:'buyer',token,id:'i'},{}))}};
}
test('actual preparation API leaves the lock and refuses a stale quote after another payment',async()=>{
 const f=fixture(),p=f.request('judgePreparationQuote',{cap:'5'});await f.started;
 const s=f.records.get(f.file);s.payments=[{status:'SUBMITTED'}];f.release();await assert.rejects(p,/changed/);assert.equal(s.preparation,undefined);
});
test('actual deferred checkout validation catches a newly pending preparation',async()=>{
 const f=fixture(),run=await f.deferred('checkoutQuote');f.records.get(f.file).preparation={status:'SUBMITTED'};
 await assert.rejects(run(),/pending payment/);
});
test('disabling new preparation preserves authorized status reconciliation',async()=>{
 const f=fixture();f.records.get(f.file).preparation={status:'SUBMITTED',signed:'synthetic',quote:{id:'synthetic'}};f.enabled=false;
 const result=await f.request('judgePreparationStatus');assert.equal(result.enabled,false);assert.equal(result.status,'SETTLED');assert.equal(f.records.get(f.file).preparation.status,'SETTLED');
 await assert.rejects(f.request('judgePreparationQuote',{cap:'5'}),/not enabled/);
});
test('unauthorized preparation status cannot reveal another session',async()=>{
 const f=fixture();await assert.rejects(f.request('judgePreparationStatus',{token:'b'.repeat(64)}),/does not own/);
});

test('disabling preparation allows cancellation of an unsigned saved quote only',async()=>{
 const f=fixture();f.enabled=false;f.records.get(f.file).preparation={status:'QUOTED',quote:{id:'synthetic'}};
 const result=await f.request('judgePreparationCancel',{id:'synthetic'});assert.equal(result.status,'CANCELLED');assert.equal(result.enabled,false);
 f.records.get(f.file).preparation={status:'SUBMITTED',signed:'synthetic',quote:{id:'synthetic'}};
 await assert.rejects(f.request('judgePreparationCancel',{id:'synthetic'}),/before cancelling/);
});
