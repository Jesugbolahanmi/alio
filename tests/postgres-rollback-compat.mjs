// Only the fixed disposable CI database; two real revisions, no ledger traffic.
import assert from 'node:assert/strict';
import pg from 'pg';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
import {randomUUID} from 'node:crypto';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.ok(['Checkout disposable PostgreSQL','Public regression tests'].includes(process.env.GITHUB_WORKFLOW));
process.env.ALIO_DATABASE_URL='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
process.env.ALIO_STORAGE_KEY='b'.repeat(64);delete process.env.VERCEL_ENV;
const admin=new pg.Client({connectionString:process.env.ALIO_DATABASE_URL});await admin.connect();
const check=await admin.query('SELECT current_database() AS db, current_user AS usr');
assert.deepEqual(check.rows[0],{db:'alio_ci_disposable',usr:'alio_ci'});
await admin.query('CREATE SCHEMA IF NOT EXISTS alio_private');
await admin.query('CREATE TABLE IF NOT EXISTS alio_private.records (record_key text PRIMARY KEY, ciphertext text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
const baseline=resolve('.alio-baseline'),candidate=process.cwd();
const load=(base,path)=>import(pathToFileURL(resolve(base,path)).href);
const oldStore=await load(baseline,'smart/storage.mjs'),newStore=await load(candidate,'smart/storage.mjs');
const oldApi=await load(baseline,'payment/intents.mjs'),newApi=await load(candidate,'payment/intents.mjs');
const merchant={id:'alio-sandbox',name:'CI rollback',destination:'fixture'};
const request=key=>({amount:'1',orderReference:key,description:'rollback compatibility fixture',idempotencyKey:key});
try{
 for(const [writer,reader,wstore,rstore] of [[oldApi,newApi,oldStore,newStore],[newApi,oldApi,newStore,oldStore]]){
  const id='compat-'+randomUUID(),created=await writer.createIntent(merchant,request(id));
  const retried=await reader.createIntent(merchant,request(id));
  assert.equal(retried.intent.id,created.intent.id);assert.equal(retried.checkoutToken,created.checkoutToken);
  const path='.alio-market/intents/'+created.intent.id+'.json';
  await wstore.locked(async()=>{const i=await wstore.readState(path);i.status='SUBMITTED';i.quote={buyer:'fixture',hash:'fixture-inner',outer:'fixture-outer'};i.signed='fixture-envelope';await wstore.writeState(path,i)});
  const read=await rstore.locked(()=>reader.checkoutIntent(created.intent.id,created.checkoutToken));
  assert.equal(read.status,'SUBMITTED');assert.equal(read.signed,'fixture-envelope');assert.equal(read.quote.outer,'fixture-outer');
  await rstore.locked(async()=>{const i=await rstore.readState(path);i.status='RECOVERY_REQUIRED';await rstore.writeState(path,i)});
  const returned=await wstore.locked(()=>writer.checkoutIntent(created.intent.id,created.checkoutToken));
  assert.equal(returned.status,'RECOVERY_REQUIRED');assert.equal(returned.signed,'fixture-envelope');
 }
 console.log('PASS: baseline-to-candidate and candidate-to-baseline intent, idempotency and signed-journal record compatibility');
}finally{await oldStore.closeStorage();await newStore.closeStorage();await admin.end()}
