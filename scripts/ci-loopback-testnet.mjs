// Runs only after explicit workflow approval. Makes Testnet faucet, trustline,
// and payment requests; never call this script in the unapproved CI stage.
import assert from 'node:assert/strict';
import {spawn,spawnSync} from 'node:child_process';
import {readFileSync} from 'node:fs';
import pg from 'pg';
import {Keypair,Account,Asset,Operation,TransactionBuilder,Networks} from '@stellar/stellar-sdk';
import {USDC} from '../payment/assets.mjs';
import {raw} from '../smart/planner.mjs';

assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch');
assert.equal(process.env.GITHUB_REF,'refs/heads/ci/checkout-lock-recovery');assert.equal(process.env.ALIO_TESTNET_PAYMENTS_APPROVED,'yes');
const db='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
process.env.ALIO_DATABASE_URL=db;delete process.env.VERCEL;delete process.env.VERCEL_ENV;delete process.env.VERCEL_URL;delete process.env.NODE_ENV;
assert.match(process.env.ALIO_STORAGE_KEY||'',/^[a-f0-9]{64}$/);assert.match(process.env.ALIO_PRODUCT_KEY||'',/^[a-f0-9]{64}$/);
const admin=new pg.Client({connectionString:db});await admin.connect();
const check=await admin.query('SELECT current_database() AS db,current_user AS usr');assert.deepEqual(check.rows[0],{db:'alio_ci_disposable',usr:'alio_ci'});await admin.end();
const initialized=spawnSync(process.execPath,['scripts/testnet-acceptance.mjs','--init'],{stdio:'inherit',env:process.env});assert.equal(initialized.status,0);
const buyer=Keypair.fromSecret(JSON.parse(readFileSync('.alio-testnet-acceptance/state.json','utf8')).secret),sponsor=Keypair.random(),seller=Keypair.random();
const storage=await import('../smart/storage.mjs');
await storage.locked(async()=>{assert.equal(await storage.readState('.alio-market/keys.json'),null);await storage.writeState('.alio-market/keys.json',{version:2,sponsor:sponsor.secret(),seller:seller.secret()})});
await storage.closeStorage();
const {account,network,submit}=await import('../network.mjs');await network();
for(const pair of [buyer,sponsor,seller]){
 const response=await fetch('https://friendbot.stellar.org/?addr='+encodeURIComponent(pair.publicKey()),{signal:AbortSignal.timeout(65000),redirect:'error'});
 assert.ok(response.ok,'Official Testnet XLM faucet unavailable');
}
for(const pair of [buyer,seller]){
 const a=await account(pair.publicKey());
 const tx=new TransactionBuilder(new Account(a.account_id,a.sequence),{fee:'100',networkPassphrase:Networks.TESTNET})
  .addOperation(Operation.changeTrust({asset:new Asset(USDC.code,USDC.issuer),limit:'1000'})).setTimeout(120).build();
 tx.sign(pair);await submit(tx);
}
console.log('Fund this disposable buyer with official Circle Stellar Testnet USDC: '+buyer.publicKey());
console.log('Official faucet: https://faucet.circle.com ; waiting up to 15 minutes.');
let funded=false;
for(let n=0;n<60;n++){
 const a=await account(buyer.publicKey()),line=a.balances.find(x=>x.asset_code===USDC.code&&x.asset_issuer===USDC.issuer);
 if(line&&raw(line.balance)>=raw('1')){funded=true;break}
 await new Promise(r=>setTimeout(r,15000));
}
assert.ok(funded,'Official USDC faucet did not fund the fresh buyer within the waiting window');
const origin='http://127.0.0.1:4319';
const env={...process.env,ALIO_ORIGIN:origin,PORT:'4319',ALIO_TEST_ORIGIN:origin,ALIO_CI_LOOPBACK:'1',ALIO_EXPECT_COMMIT:process.env.GITHUB_SHA,ALIO_EXPECT_MERCHANT:seller.publicKey(),ALIO_SIMULATE_LOST_RESPONSE:'1'};
const server=spawn(process.execPath,['smart/server.mjs'],{env,stdio:'inherit'});
try{
 let ready=false;for(let n=0;n<60;n++){
  if(server.exitCode!==null)throw Error('Loopback app exited before readiness');
  try{const r=await fetch(origin+'/config',{signal:AbortSignal.timeout(1000)});if(r.ok){const config=await r.json();assert.equal(config.build.commit,process.env.GITHUB_SHA);ready=true;break}}catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 assert.ok(ready,'Loopback application did not become ready');
 const result=spawnSync(process.execPath,['scripts/testnet-acceptance.mjs','--execute','--approved-testnet-payments'],{env,stdio:'inherit',timeout:240000});
 assert.equal(result.status,0,'Testnet acceptance failed or timed out; inspect existing journal before any retry');
}finally{server.kill('SIGTERM')}
