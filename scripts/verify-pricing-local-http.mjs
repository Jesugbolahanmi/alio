// Read-only local checks and rejected requests only. Never signs or pays.
import fs from 'node:fs';import assert from 'node:assert/strict';
const origin='http://127.0.0.1:4319',checks=[];
const products=await fetch(origin+'/products').then(r=>r.json());assert.deepEqual(products,JSON.parse(fs.readFileSync('catalog.json','utf8')));assert.equal(products.length,20);checks.push('All 20 HTTP catalogue prices and original product metadata match the authoritative source');
for(const field of ['price','amount','total','unit']){
 const r=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'quote',sku:'qr-studio',[field]:'1'})});const v=await r.json();assert.equal(r.status,409);assert.equal(v.error,'Store price is determined by the product SKU');checks.push('Client price manipulation refused: '+field);
}
for(const path of ['/smart/server.mjs','/.env','/.git/config','/private/products/qr-studio.zip','/bundles/qr-studio.zip','/private/catalogue/qr-studio.enc']){const r=await fetch(origin+path);assert.equal(r.status,404);checks.push('Private HTTP path denied: '+path);}
const denied=await fetch(origin+'/api',{method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({action:'download',sku:'qr-studio'})});assert.equal(denied.status,409);checks.push('Unauthenticated product download refused');
const result={at:new Date().toISOString(),origin,status:'pass',checks,newPayments:0};fs.writeFileSync('evidence/phase-2/pricing-polish/local-http.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
