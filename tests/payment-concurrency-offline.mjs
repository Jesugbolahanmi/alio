import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';
import {AsyncLocalStorage} from 'node:async_hooks';
import * as crypto from 'node:crypto';

function gate(){let release,enter;return {wait:new Promise(r=>release=r),entered:new Promise(r=>enter=r),release:()=>release(),enter:()=>enter()}}
async function fixture(){
 let records=new Map(),tail=Promise.resolve(),quoteGate=null,fetchGate=null,sendCount=0;const scope=new AsyncLocalStorage();
 const transaction=async fn=>{if(scope.getStore())return fn();let done;const prior=tail;tail=new Promise(r=>done=r);await prior;const before=new Map(records);try{return await scope.run(true,fn)}catch(e){records=before;throw e}finally{done()}};
 const readState=async k=>structuredClone(records.get(k)||null),writeState=async(k,v)=>records.set(k,structuredClone(v));
 const deps={
  'node:crypto':crypto,'node:dns/promises':{lookup:()=>{}},'node:net':{isIP:()=>0},'node:https':{request:()=>{}},
  '../smart/storage.mjs':{readState,writeState,locked:transaction,transaction},
  './outbox.mjs':{queueEvents:async()=>{},dispatchOutbox:()=>{}},
  './engine.mjs':{createQuote:async({buyer})=>{if(quoteGate){quoteGate.enter();await quoteGate.wait}return {buyer,hash:'quote-hash',expires:Math.floor(Date.now()/1000)+120}},preflightPayment:async()=>{},sponsorPayment:()=>({toXDR:()=> 'signed-envelope'}),verifySettlement:()=>{},json:()=>{}},
  './network.mjs':{TESTNET:{horizon:'https://offline.invalid'}},'./assets.mjs':{USDC:{code:'USDC'},policy:()=>[]},
  '../smart/recovery.mjs':{expiredUnused:async()=>false},'../network.mjs':{submit:()=>{},txId:()=> 'outer-hash'},
  './allocation.mjs':{amount:()=>1n},'./sponsorship.mjs':{reserveSponsorship:async()=>{}}
 };
 const context=createContext({Buffer,Date,JSON,AbortSignal,fetch:async()=>{if(fetchGate){fetchGate.enter();await fetchGate.wait}return {status:404}}});
 const mod=new SourceTextModule(readFileSync(new URL('../payment/intents.mjs',import.meta.url),'utf8'),{context});
 await mod.link(name=>{const values=deps[name];assert.ok(values,name);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context})});await mod.evaluate();
 const api=mod.namespace,merchant={id:'alio-sandbox',name:'Fixture',destination:'merchant'},ctx={pub:{s:'sponsor'},sponsor:{}};
 const created=await api.createIntent(merchant,{amount:'1',orderReference:'order',description:'test',idempotencyKey:'request-123'});
 const get=()=>transaction(()=>readState('.alio-market/intents/'+created.intent.id+'.json'));
 return {api,ctx,get,transaction,readState,writeState,setGate:g=>{quoteGate=g},setFetchGate:g=>{fetchGate=g},transport:async()=>{sendCount++;throw Error('lost reply')},sendCount:()=>sendCount};
}
test('quote network wait does not hold the lock and a changed intent rejects the stale quote',async()=>{
 const f=await fixture(),i=await f.get(),g=gate();f.setGate(g);const pending=f.api.quoteIntent(i,'buyer',f.ctx,{});await g.entered;
 await f.transaction(async()=>{const row=await f.get();row.status='CANCELLED';await f.writeState('.alio-market/intents/'+row.id+'.json',row)});
 g.release();await assert.rejects(pending,/Checkout changed/);assert.equal((await f.get()).status,'CANCELLED');
});
test('reconciliation releases the lock and never overwrites a newer settlement',async()=>{
 const f=await fixture();await f.api.quoteIntent(await f.get(),'buyer',f.ctx,{});
 await f.transaction(async()=>{const row=await f.get();row.signed='signed-envelope';row.quote.outer='outer-hash';row.status='SUBMITTED';await f.writeState('.alio-market/intents/'+row.id+'.json',row)});
 const g=gate();f.setFetchGate(g);const pending=f.api.reconcileIntent(await f.get());await g.entered;
 await f.transaction(async()=>{const row=await f.get();row.status='SETTLED';row.proof={verified:true};await f.writeState('.alio-market/intents/'+row.id+'.json',row)});
 g.release();assert.equal((await pending).status,'SETTLED');assert.equal((await f.get()).proof.verified,true);
});
test('revoked authorization prevents reconciliation from committing after network wait',async()=>{
 const f=await fixture();await f.api.quoteIntent(await f.get(),'buyer',f.ctx,{});
 await f.transaction(async()=>{const row=await f.get();row.signed='signed-envelope';row.quote.outer='outer-hash';row.status='SUBMITTED';await f.writeState('.alio-market/intents/'+row.id+'.json',row)});
 let authorized=true;const validate=async()=>{if(!authorized)throw Error('session revoked')};
 const g=gate();f.setFetchGate(g);const pending=f.api.reconcileIntent(await f.get(),validate);await g.entered;
 authorized=false;g.release();await assert.rejects(pending,/session revoked/);assert.equal((await f.get()).status,'SUBMITTED');
});
test('ambiguous submission releases the lock and concurrent retries send one journaled envelope',async()=>{
 const f=await fixture();await f.api.quoteIntent(await f.get(),'buyer',f.ctx,{});const snapshot=await f.get();
 const g=gate();let sends=0;const transport=async()=>{sends++;g.enter();await g.wait;throw Error('lost reply')};
 const first=f.api.submitIntent(snapshot,'signed',f.ctx,transport);await g.entered;
 assert.equal((await f.get()).signed,'signed-envelope');
 await f.transaction(()=>f.writeState('unrelated',{ok:true}));
 const b=await f.api.submitIntent(snapshot,'signed',f.ctx,transport);g.release();const a=await first;
 assert.equal(sends,1);assert.equal(a.status,'RECOVERY_REQUIRED');assert.equal(b.status,'RECOVERY_REQUIRED');
 const journal=await f.get();assert.equal(journal.signed,'signed-envelope');assert.equal(journal.quote.outer,'outer-hash');
 await f.api.submitIntent(journal,'signed',f.ctx,transport);assert.equal(sends,1);
});
