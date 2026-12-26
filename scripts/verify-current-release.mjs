import fs from 'node:fs';
import assert from 'node:assert/strict';
const origin='https://alio-sage.vercel.app',merchant='https://alio-fieldwork-sample.vercel.app';
const creds=JSON.parse(fs.readFileSync('.alio-stabilization-local.json'));
const {Keypair}=await import('@stellar/stellar-sdk');const buyer=Keypair.fromSecret(creds.secret).publicKey();
const journal=JSON.parse(fs.readFileSync('.alio-hosted-fortune-production.json'));
const checks=[];
const config=await fetch(origin+'/config').then(r=>r.json());assert.equal(config.network,'testnet');assert.equal(config.storage,'postgresql');
if(process.env.ALIO_EXPECT_COMMIT)assert.equal(config.build.commit,process.env.ALIO_EXPECT_COMMIT);
const fortune=config.externalServices.find(s=>s.id==='fortune'),portrait=config.externalServices.find(s=>s.id==='portrait');assert.equal(fortune.state,'AVAILABLE');assert.equal(portrait.state,'UNDER_REVIEW');assert.equal(config.giftCards,false);assert.equal(config.legacyX402,false);checks.push('Actual commit, PostgreSQL, Fortune available, portrait and gift purchases disabled');
const catalogue=await fetch(origin+'/products').then(r=>r.json());assert.equal(catalogue.length,20);
for(const path of ['/smart/server.mjs','/payment/outbox.mjs','/.env','/.git/config','/fieldwork/api/index.mjs',...catalogue.flatMap(p=>['/bundles/'+p.sku+'.zip','/private/catalogue/'+p.sku+'.enc'])]){const r=await fetch(origin+path);assert.equal(r.status,404,path);}checks.push('All 20 plaintext/encrypted product URLs and private modules denied');
const worker=await fetch(origin+'/api/worker');assert.equal(worker.status,401);checks.push('Unauthenticated scheduled worker denied');
let order;
for(let n=0;n<20;n++){
 const r=await fetch(origin+'/api/external',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'orders',id:journal.id,b:buyer,token:creds.token})});const value=await r.json();
 if(r.status===409&&/Another request is being checked/.test(value.error||'')){await new Promise(resolve=>setTimeout(resolve,750));continue;}
 assert.equal(r.status,200,value.error);order=value;break;
}
assert(order,'Read-only recovery remained busy');assert.equal(order.hash,journal.result.hash);assert.equal(order.fulfilment,'FULFILLED');assert.deepEqual(order.data,journal.result.data);checks.push('Existing paid fortune and receipt recovered after deployment without new authorization');
const foreign=await fetch(origin+'/api/external',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'orders',id:journal.id,b:buyer,token:'0'.repeat(64)})});assert.equal(foreign.status,409);checks.push('Foreign external-result session denied');
const page=await fetch(merchant).then(r=>r.text());assert(!page.includes('Public checkout is awaiting acceptance verification.'));assert(!page.includes('<button disabled>'));checks.push('Verified merchant public Testnet checkout enabled');
const output={at:new Date().toISOString(),origin,merchant,build:config.build,checks,fortuneHash:order.hash,status:'pass'};
fs.writeFileSync('evidence/phase-2/completion/deployment/final-public.json',JSON.stringify(output,null,2));console.log(JSON.stringify(output));
