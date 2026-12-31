import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';
import {AsyncLocalStorage} from 'node:async_hooks';
import * as crypto from 'node:crypto';

async function fixture(){
 let records=new Map(),failIndex=false,tail=Promise.resolve();const scope=new AsyncLocalStorage();
 const writeState=async(k,v)=>{if(failIndex&&k.startsWith('.alio-market/intent-keys/'))throw Error('injected index failure');records.set(k,structuredClone(v))};
 const transaction=async fn=>{
  if(scope.getStore())return fn();
  let done;const prior=tail;tail=new Promise(r=>done=r);await prior;const snapshot=new Map(records);
  try{return await scope.run(true,fn)}catch(e){records=snapshot;throw e}finally{done()}
 };
 const deps={
  'node:crypto':crypto,'node:dns/promises':{lookup:()=>{}},'node:net':{isIP:()=>0},'node:https':{request:()=>{}},
  '../smart/storage.mjs':{readState:async k=>records.get(k)||null,writeState,locked:transaction,transaction},
  './outbox.mjs':{queueEvents:async i=>writeState('event/'+i.id,{id:i.id}),dispatchOutbox:()=>{}},
  './engine.mjs':{createQuote:()=>{},preflightPayment:()=>{},sponsorPayment:()=>{},verifySettlement:()=>{},json:()=>{}},
  './network.mjs':{TESTNET:{}},'./assets.mjs':{USDC:{code:'USDC'},policy:()=>{}},
  '../smart/recovery.mjs':{expiredUnused:()=>{}},'../network.mjs':{submit:()=>{},txId:()=>{}},
  './allocation.mjs':{amount:()=>1n},'./sponsorship.mjs':{reserveSponsorship:()=>{}}
 };
 const context=createContext({Buffer,Date,JSON,structuredClone});
 const mod=new SourceTextModule(readFileSync(new URL('../payment/intents.mjs',import.meta.url),'utf8'),{context});
 await mod.link(name=>{const values=deps[name];assert.ok(values,name);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context})});
 await mod.evaluate();return {create:mod.namespace.createIntent,records:()=>records,fail:v=>{failIndex=v}};
}
const merchant={id:'fixture',name:'Fixture',destination:'fixture'},request={amount:'1',orderReference:'order',description:'test',idempotencyKey:'request-123'};
test('failure writing the index rolls back the intent and event',async()=>{
 const f=await fixture();f.fail(true);await assert.rejects(f.create(merchant,request),/injected index failure/);assert.equal(f.records().size,0);
 f.fail(false);const created=await f.create(merchant,request);assert.ok(created.intent.id);assert.equal(f.records().size,3);
});
test('concurrent retries and a lost response use the same intent and capability',async()=>{
 const f=await fixture();const [a,b]=await Promise.all([f.create(merchant,request),f.create(merchant,request)]);
 const recovered=await f.create(merchant,request);assert.equal(a.intent.id,b.intent.id);assert.equal(a.intent.id,recovered.intent.id);assert.equal(a.checkoutToken,recovered.checkoutToken);assert.equal(f.records().size,3);
});
