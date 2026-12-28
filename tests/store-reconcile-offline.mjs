import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';

async function fixture(){
 let release,enter,verifications=0,writes=0;
 const gate=new Promise(r=>release=r),started=new Promise(r=>enter=r);
 const state={owner:'allowed',status:'pending',orders:[],active:{hash:'outer',signed:'signed',o:{hash:'inner',outer:'outer'}}};
 let record=structuredClone(state),tail=Promise.resolve();
 const locked=async fn=>{let done;const prev=tail;tail=new Promise(r=>done=r);await prev;try{return await fn()}finally{done()}};
 const deps={
  './storage.mjs':{readState:async()=>structuredClone(record),writeState:async(_f,s)=>{record=structuredClone(s);writes++},locked,durable:true},
  '@stellar/stellar-sdk':{xdr:{TransactionResult:{fromXDR:()=>({result:{type:'txFeeBumpInnerSuccess'},feeCharged:100n})}}},
  './recovery.mjs':{expiredUnused:async()=>false},'./market.mjs':{lookup:async()=>{enter();await gate;return {hash:'outer',envelope_xdr:'signed',successful:true,result_xdr:'result',fee_charged:'100'}}},
  './engine.mjs':{decode:()=>({id:'outer'}),verify:()=>{verifications++},receipt:r=>r,inventory:()=>{}},
  './review.mjs':{requireThat:(v,m)=>{if(!v)throw Error(m)}},'../network.mjs':{save:()=>{},txId:x=>x.id}
 };
 const ctx=createContext({JSON,BigInt});const mod=new SourceTextModule(readFileSync(new URL('../smart/reconcile.mjs',import.meta.url),'utf8'),{context:ctx});
 await mod.link(n=>{const v=deps[n];assert.ok(v,n);return new SyntheticModule(Object.keys(v),function(){for(const [k,x] of Object.entries(v))this.setExport(k,x)},{context:ctx})});await mod.evaluate();
 return {reconcile:mod.namespace.reconcile,state,started,release,get record(){return record},set record(v){record=v},get verifications(){return verifications},get writes(){return writes}};
}
test('concurrent Store receipt lookups settle the journal once',async()=>{
 const f=await fixture(),a=f.reconcile(f.state,'file'),b=f.reconcile(f.state,'file');await f.started;f.release();await Promise.all([a,b]);
 assert.equal(f.record.orders.length,1);assert.equal(f.record.active,null);assert.equal(f.verifications,1);assert.equal(f.writes,1);
});
test('revoked authorization during Store receipt lookup cannot commit',async()=>{
 const f=await fixture(),p=f.reconcile(f.state,'file',async current=>{if(current.owner!=='allowed')throw Error('revoked')});await f.started;
 f.record={...f.record,owner:'revoked'};f.release();await assert.rejects(p,/revoked/);assert.equal(f.record.active.signed,'signed');assert.equal(f.writes,0);
});
