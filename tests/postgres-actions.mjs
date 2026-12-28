// Runs only against the fixed, disposable GitHub Actions service in checkout-postgres.yml.
import assert from 'node:assert/strict';
import pg from 'pg';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_WORKFLOW,'Checkout disposable PostgreSQL');
const url='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
const client=new pg.Client({connectionString:url});await client.connect();
let storage;
try{
 const check=await client.query("SELECT current_database() AS db, current_user AS usr, inet_server_addr()::text AS host, to_regnamespace('alio_private') AS existing_schema");
 assert.equal(check.rows[0].db,'alio_ci_disposable');assert.equal(check.rows[0].usr,'alio_ci');assert.equal(check.rows[0].existing_schema,null);
 await client.query('CREATE SCHEMA alio_private');await client.query('CREATE TABLE alio_private.records (record_key text PRIMARY KEY, ciphertext text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
 process.env.ALIO_DATABASE_URL=url;process.env.ALIO_STORAGE_KEY='b'.repeat(64);
 storage=await import('../smart/storage.mjs');const {createIntent}=await import('../payment/intents.mjs');
 const merchant={id:'alio-sandbox',name:'Fixture',destination:'fixture'},request={amount:'1',orderReference:'fixture',description:'fixture',idempotencyKey:'ci-request-1'};
 const [a,b]=await Promise.all([createIntent(merchant,request),createIntent(merchant,request)]);
 assert.equal(a.intent.id,b.intent.id);assert.equal(a.checkoutToken,b.checkoutToken);assert.equal((await createIntent(merchant,request)).intent.id,a.intent.id);
 const {customerPayment,reconcileCustomerPayment}=await import('../payment/customer.mjs');
 const key='.alio-market/intents/'+a.intent.id+'.json';
 await storage.transaction(async()=>{const i=await storage.readState(key);i.quote={buyer:'buyer',outer:'fixture-hash'};i.signed='fixture-envelope';i.status='SUBMITTED';await storage.writeState(key,i);await storage.writeState('ci-wallet',{owner:'allowed',paymentIds:[i.id]})});
 const snapshot=await storage.locked(async()=>customerPayment(await storage.readState('ci-wallet'),'buyer',a.intent.id));
 let enter,release,finished=false;const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r),previousFetch=globalThis.fetch;
 globalThis.fetch=async()=>{enter();await gate;return {ok:true,status:200,json:async()=>({successful:true})}};
 try{
  const pending=reconcileCustomerPayment(snapshot,{buyer:'buyer',id:a.intent.id,readSession:()=>storage.readState('ci-wallet'),authorize:async state=>{if(state.owner!=='allowed')throw Error('revoked')},finish:async()=>{finished=true}});
  await entered;
  await storage.locked(async()=>{const state=await storage.readState('ci-wallet');state.owner='revoked';await storage.writeState('ci-wallet',state)});
  release();await assert.rejects(pending,/revoked/);assert.equal(finished,false);
  assert.equal((await storage.locked(()=>storage.readState(key))).status,'SUBMITTED');
 }finally{globalThis.fetch=previousFetch}
 await client.query("CREATE FUNCTION alio_private.fail_fixture() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.record_key = 'rollback-b' THEN RAISE EXCEPTION 'injected second-write failure'; END IF; RETURN NEW; END $$");
 await client.query('CREATE TRIGGER fail_fixture BEFORE INSERT OR UPDATE ON alio_private.records FOR EACH ROW EXECUTE FUNCTION alio_private.fail_fixture()');
 await assert.rejects(storage.transaction(async()=>{await storage.writeState('rollback-a',{n:1});await storage.writeState('rollback-b',{n:2})}),/injected second-write failure/);
 assert.equal(await storage.locked(()=>storage.readState('rollback-a')),null);
 await client.query('SELECT pg_advisory_lock(470019,4319)');let lockEntered=false;
 const waiting=storage.locked(async()=>{lockEntered=true});await new Promise(r=>setTimeout(r,250));assert.equal(lockEntered,false);
 await client.query('SELECT pg_advisory_unlock(470019,4319)');await waiting;assert.equal(lockEntered,true);
 await client.query('SELECT pg_advisory_lock(470019,4319)');let executed=false;
 await assert.rejects(storage.locked(async()=>{executed=true}),/Another request is being checked/);assert.equal(executed,false);await client.query('SELECT pg_advisory_unlock(470019,4319)');
 console.log('PASS: disposable PostgreSQL concurrent creation, retry, authorization revalidation, atomic rollback and advisory contention');
}finally{await storage?.closeStorage();await client.end()}
