// Starts the actual app on loopback without making faucet or ledger requests.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch');
assert.equal(process.env.GITHUB_REF,'refs/heads/ci/checkout-lock-recovery');
const origin='http://127.0.0.1:4319';
const env={...process.env,ALIO_DATABASE_URL:'postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable',ALIO_ORIGIN:origin,PORT:'4319'};
delete env.VERCEL;delete env.VERCEL_ENV;delete env.VERCEL_URL;delete env.NODE_ENV;
const app=spawn(process.execPath,['smart/server.mjs'],{env,stdio:'inherit'});
try{
 let config;
 for(let n=0;n<60;n++){
  if(app.exitCode!==null)throw Error('Loopback app exited before readiness');
  try{const r=await fetch(origin+'/config',{signal:AbortSignal.timeout(1000)});if(r.ok){config=await r.json();break}}catch{}
  await new Promise(r=>setTimeout(r,500));
 }
 assert.ok(config,'Loopback app did not start');assert.equal(config.network,'testnet');assert.equal(config.storage,'postgresql');assert.equal(config.build.commit,process.env.GITHUB_SHA);
 const products=await fetch(origin+'/products');assert.equal(products.status,200);assert.equal((await products.json()).length,20);
 assert.equal((await fetch(origin+'/private/catalogue/signal.enc')).status,404);
 console.log('PASS: loopback-only application starts with disposable PostgreSQL and dummy catalogue');
}finally{if(app.exitCode===null){const stopped=once(app,'exit');app.kill('SIGTERM');await stopped}}
