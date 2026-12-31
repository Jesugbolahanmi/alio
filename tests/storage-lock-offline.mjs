import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createContext,SourceTextModule,SyntheticModule} from 'node:vm';
import {AsyncLocalStorage} from 'node:async_hooks';
import {EventEmitter} from 'node:events';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';
import {acquireRequestLock} from '../smart/lock-acquire.mjs';
async function fixture(env={}){
 let owner=null,next=0,records=new Map(),failKey=null;const releases=[],logs=[],clients=[];
 class Pool{on(){} async connect(){const id=++next;let staged;const events=new EventEmitter();clients.push(events);return {on:(...a)=>events.on(...a),removeListener:(...a)=>events.removeListener(...a),query:async (sql,args)=>{
  if(sql.includes('pg_try_advisory_lock')){if(owner===null){owner=id;return {rows:[{acquired:true}]}}return {rows:[{acquired:false}]}}
  if(sql.includes('pg_advisory_unlock')){const released=owner===id;if(released)owner=null;return {rows:[{released}]}}
  if(sql==='BEGIN'){staged=new Map(records);return {rows:[]}}
  if(sql==='COMMIT'){records=staged;staged=null;return {rows:[]}}
  if(sql==='ROLLBACK'){staged=null;return {rows:[]}}
  if(sql.startsWith('INSERT INTO')){if(args[0]===failKey)throw Error('injected write failure');(staged||records).set(args[0],args[1]);return {rows:[]}}
  if(sql.startsWith('SELECT record_key'))return {rows:[...(staged||records).keys()].filter(k=>k.startsWith(args[0].slice(0,-1))).slice(0,args[1]).map(record_key=>({record_key}))};
  if(sql.startsWith('SELECT ciphertext')){const value=(staged||records).get(args[0]);return {rows:value?[{ciphertext:value}]:[]}}
  throw Error('unexpected query');
 },release:discard=>releases.push({id,discard})}}}
 const ctx=createContext({Buffer,process:{env:{ALIO_DATABASE_URL:'synthetic',ALIO_STORAGE_KEY:'a'.repeat(64),...env}},console:{info:v=>logs.push(JSON.parse(v))},Date});
 const module=new SourceTextModule(readFileSync(new URL('../smart/storage.mjs',import.meta.url),'utf8'),{context:ctx});
 const deps={
  'node:async_hooks':{AsyncLocalStorage},'node:crypto':{randomBytes,createCipheriv,createDecipheriv},
  'node:fs':{existsSync:()=>false,mkdirSync:()=>{},readdirSync:()=>[]},'node:path':{dirname:()=>''},
  '../network.mjs':{load:()=>{},save:()=>{}},pg:{default:{Pool}},
  './lock-acquire.mjs':{acquireRequestLock:client=>acquireRequestLock(client,{timeoutMs:100,intervalMs:5})}
 };
 await module.link(name=>{const values=deps[name];assert(values,name);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context:ctx})});
 await module.evaluate();return {storage:module.namespace,releases,logs,getOwner:()=>owner,fail:key=>{failKey=key},getRecords:()=>records,emitClientError:()=>clients.at(-1).emit('error',Error('connection lost'))};
}
test('storage contention waits, executes once and logs correlated acquisition and release',async()=>{
 const f=await fixture();let unlock,entered;const held=new Promise(r=>entered=r),gate=new Promise(r=>unlock=r);
 const first=f.storage.locked(async()=>{entered();await gate},{requestId:'one',action:'balances'});await held;
 let calls=0;const second=f.storage.locked(async()=>{calls++},{requestId:'two',action:'demoCheckout'});
 await new Promise(r=>setTimeout(r,20));assert.equal(calls,0);unlock();await Promise.all([first,second]);
 assert.equal(calls,1);assert.equal(f.getOwner(),null);assert.equal(f.releases.length,2);
 assert(f.logs.some(x=>x.event==='request_lock_acquired'&&x.requestId==='two'));
 assert(f.logs.some(x=>x.event==='request_lock'&&x.requestId==='two'&&x.outcome==='ok'&&x.waitMs>=0));
});
test('storage unlocks and releases after protected operation fails',async()=>{
 const f=await fixture();await assert.rejects(f.storage.locked(async()=>{throw Error('failure')},{requestId:'three',action:'demoCheckout'}),/failure/);
 assert.equal(f.getOwner(),null);assert.equal(f.releases.length,1);assert(f.logs.some(x=>x.requestId==='three'&&x.outcome==='error'));
});
test('transaction rolls back all writes when the second record fails',async()=>{
 const f=await fixture();f.fail('index');
 await assert.rejects(f.storage.transaction(async()=>{await f.storage.writeState('intent',{id:'one'});await f.storage.writeState('index',{id:'one'})}),/injected write failure/);
 assert.equal(f.getRecords().size,0);assert.equal(f.getOwner(),null);
 f.fail(null);await f.storage.transaction(async()=>{await f.storage.writeState('intent',{id:'one'});await f.storage.writeState('index',{id:'one'})});
 assert.equal(f.getRecords().size,2);
});
test('checked-out client errors are observed and the connection is discarded',async()=>{
 const f=await fixture();await f.storage.locked(async()=>{f.emitClientError()});
 assert.equal(f.releases.at(-1).discard,true);
});

test('isolated preview prefix cannot read or enumerate another preview or production record',async()=>{
 const f=await fixture({VERCEL_ENV:'preview',ALIO_PREVIEW_NAMESPACE:'judge-acceptance'});
 await f.storage.locked(async()=>{
  await f.storage.writeState('.alio-market/outbox/fixture.json',{scope:'isolated'});
  f.getRecords().set('preview/.alio-market/outbox/foreign.json','foreign');
  f.getRecords().set('.alio-market/outbox/production.json','production');
  assert.equal((await f.storage.readState('.alio-market/outbox/fixture.json')).scope,'isolated');
  assert.equal(await f.storage.readState('.alio-market/outbox/foreign.json'),null);
  assert.deepEqual(Array.from(await f.storage.stateNames('.alio-market/outbox/')),['.alio-market/outbox/fixture.json']);
 });
 assert(f.getRecords().has('preview/judge-acceptance/.alio-market/outbox/fixture.json'));
});
test('preview namespace fails closed outside preview and with ambiguous paths',async()=>{
 for(const env of [{ALIO_PREVIEW_NAMESPACE:'judge-test'},{VERCEL_ENV:'production',ALIO_PREVIEW_NAMESPACE:'judge-test'},{VERCEL_ENV:'preview',ALIO_PREVIEW_NAMESPACE:'../production'},{VERCEL_ENV:'preview',ALIO_PREVIEW_NAMESPACE:'judge-a_'}])await assert.rejects(fixture(env),/Invalid isolated preview namespace/);
});
