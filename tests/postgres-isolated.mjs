// Invoked only by run-postgres-isolated.py against its newly initialized cluster.
import assert from 'node:assert/strict';
import {realpathSync} from 'node:fs';
import pg from 'pg';
const url=new URL(process.env.ALIO_TEST_POSTGRES_URL||'');
assert.equal(url.protocol,'postgresql:');assert.equal(url.hostname,'127.0.0.1');assert.equal(url.username,'alio_test');assert.equal(url.pathname,'/postgres');
assert.match(process.env.ALIO_TEST_CLUSTER||'',/alio-pg-fixtures/);
const client=new pg.Client({connectionString:url.href});await client.connect();
try{
 const {rows}=await client.query('SHOW data_directory');assert.equal(realpathSync(rows[0].data_directory),realpathSync(process.env.ALIO_TEST_CLUSTER));
 await client.query('CREATE SCHEMA alio_private');
 await client.query('CREATE TABLE alio_private.records (record_key text PRIMARY KEY, ciphertext text NOT NULL, updated_at timestamptz NOT NULL DEFAULT now())');
 process.env.ALIO_DATABASE_URL=url.href;process.env.ALIO_STORAGE_KEY='b'.repeat(64);
 const storage=await import('../smart/storage.mjs');const {createIntent}=await import('../payment/intents.mjs');
 const merchant={id:'alio-sandbox',name:'Fixture',destination:'fixture'},request={amount:'1',orderReference:'fixture',description:'fixture',idempotencyKey:'fixture-request-1'};
 const [a,b]=await Promise.all([createIntent(merchant,request),createIntent(merchant,request)]);
 assert.equal(a.intent.id,b.intent.id);assert.equal(a.checkoutToken,b.checkoutToken);
 assert.equal((await createIntent(merchant,request)).intent.id,a.intent.id);
 await client.query("CREATE FUNCTION alio_private.fail_fixture() RETURNS trigger LANGUAGE plpgsql AS $$ BEGIN IF NEW.record_key = 'rollback-b' THEN RAISE EXCEPTION 'injected second-write failure'; END IF; RETURN NEW; END $$");
 await client.query('CREATE TRIGGER fail_fixture BEFORE INSERT OR UPDATE ON alio_private.records FOR EACH ROW EXECUTE FUNCTION alio_private.fail_fixture()');
 await assert.rejects(storage.transaction(async()=>{await storage.writeState('rollback-a',{n:1});await storage.writeState('rollback-b',{n:2})}),/injected second-write failure/);
 assert.equal(await storage.locked(()=>storage.readState('rollback-a')),null);
 await client.query('SELECT pg_advisory_lock(470019,4319)');let entered=false;
 const waiting=storage.locked(async()=>{entered=true});await new Promise(r=>setTimeout(r,250));assert.equal(entered,false);
 await client.query('SELECT pg_advisory_unlock(470019,4319)');await waiting;assert.equal(entered,true);
 await client.query('SELECT pg_advisory_lock(470019,4319)');let executed=false;
 await assert.rejects(storage.locked(async()=>{executed=true}),/Another request is being checked/);assert.equal(executed,false);
 await client.query('SELECT pg_advisory_unlock(470019,4319)');
 await storage.closeStorage();console.log('PASS: real PostgreSQL concurrent creation, retry, rollback and advisory contention');
}finally{await client.end()}
