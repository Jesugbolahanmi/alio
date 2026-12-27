// Read-only hosted release checks. Never creates an order or submits a payment.
import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';
const origin=process.env.ALIO_TEST_ORIGIN,expected=process.env.ALIO_EXPECT_COMMIT,label=process.env.ALIO_TEST_LABEL;
assert(origin&&/^[a-f0-9]{40}$/.test(expected||'')&&/^[a-z-]+$/.test(label||''),'Explicit origin, full commit and evidence label required');
const headers=process.env.ALIO_PREVIEW_ACCESS_FILE?{'x-vercel-protection-bypass':JSON.parse(fs.readFileSync(process.env.ALIO_PREVIEW_ACCESS_FILE)).secret}:{};
const get=async path=>{for(let i=0;i<3;i++)try{return await fetch(origin+path,{headers,signal:AbortSignal.timeout(30000)})}catch{if(i===2)throw Error('Read-only request failed: '+path)}};
const config=await (await get('/config')).json();assert.equal(config.network,'testnet');assert.equal(config.storage,'postgresql');assert.equal(config.build.commit,expected);
const products=await (await get('/products')).json();assert.equal(products.length,20);
const checks=['Exact deployed commit, Testnet, PostgreSQL and twenty-product catalogue'];
const fast=process.env.ALIO_RELEASE_FAST==='1';
if(!fast){
for(const path of ['/smart/server.mjs','/.env','/.git/config',...products.flatMap(p=>['/bundles/'+p.sku+'.zip','/private/catalogue/'+p.sku+'.enc'])]){const response=await get(path);await response.arrayBuffer();assert.equal(response.status,404,path)}
const worker=await get('/api/worker');await worker.arrayBuffer();assert.equal(worker.status,401);checks.push('All public product ZIP/encrypted paths, private paths and unauthenticated worker denied');
}
const digests={},servedDigests={};for(const file of ['app.mjs','platform.mjs','routing.mjs','ui.css','checkout-app.mjs','checkout-demo.mjs','services-ui.mjs','ambient.mjs','amounts.mjs','styles.css','index.html','checkout.html']){
 const path=file==='index.html'?'/':file==='checkout.html'?'/pay/00000000-0000-4000-8000-000000000001':'/'+file;
 const response=await get(path);assert.equal(response.status,200);const digest=b=>createHash('sha256').update(b).digest('hex'),canonical=b=>Buffer.from(b.toString('utf8').replace(/\r\n/g,'\n')),local=digest(canonical(fs.readFileSync('smart/'+file)));let bytes=Buffer.from(await response.arrayBuffer());servedDigests[file]=digest(bytes);
 // Vercel appends its own opt-in preview feedback script after the HTML document.
 // Ignore only that exact provider suffix, never arbitrary application markup.
 if(file.endsWith('.html'))bytes=Buffer.from(bytes.toString('utf8').replace(/<script async data-explicit-opt-in="true" data-deployment-id="dpl_[A-Za-z0-9]+" src="https:\/\/vercel\.live\/_next-live\/feedback\/feedback\.js"><\/script>$/,''));
 const remote=digest(canonical(bytes));assert.equal(remote,local,file+' differs from reviewed source');digests[file]=remote;
}checks.push('Twelve frontend/HTML/stylesheet digests match after CRLF-to-LF normalization; only the exact Vercel feedback suffix is excluded from HTML');
const artworkDigests={};if(!fast){for(const file of ['qr-studio.png','signal.png','outline.png','wave.png','pride-and-prejudice.png','frankenstein.png','moby-dick.png']){const response=await get('/assets/'+file);assert.equal(response.status,200,file);const digest=b=>createHash('sha256').update(b).digest('hex'),local=digest(fs.readFileSync('smart/assets/'+file)),remote=digest(Buffer.from(await response.arrayBuffer()));assert.equal(remote,local,file+' artwork differs');artworkDigests[file]=remote}checks.push('Seven original product-art PNGs return exact source bytes')}
const result={at:new Date().toISOString(),origin,mode:fast?'commit-and-frontend-only':'full',build:config.build,checks,frontendCanonicalDigests:digests,servedRawDigests:servedDigests,artworkDigests,status:'pass',newPayments:0},out='evidence/ui-final-refinement/'+label;fs.mkdirSync(out,{recursive:true});fs.writeFileSync(out+'/release.json',JSON.stringify(result,null,2));console.log(JSON.stringify({status:'pass',origin,commit:config.build.commit,mode:result.mode,checks:checks.length,newPayments:0}));
