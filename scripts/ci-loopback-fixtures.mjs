// Only in the disposable Actions checkout. No production keys or content.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,appendFileSync,mkdirSync} from 'node:fs';
import {randomBytes,createHash,createCipheriv} from 'node:crypto';
assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch');
assert.equal(process.env.GITHUB_REF,'refs/heads/ci/checkout-lock-recovery');
assert.ok(process.env.GITHUB_ENV&&process.env.RUNNER_TEMP);
const key=randomBytes(32),storage=randomBytes(32),catalogue=JSON.parse(readFileSync('catalog.json','utf8'));
assert.equal(catalogue.length,20);mkdirSync('private/catalogue',{recursive:true});
for(const p of catalogue){
 assert.match(p.sku,/^[a-z0-9-]+$/);const bytes=Buffer.from('Disposable CI product: '+p.sku+'\n');
 p.digest=createHash('sha256').update(bytes).digest('hex');const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);
 cipher.setAAD(Buffer.from(p.sku+'\0'+p.digest));const sealed=Buffer.concat([cipher.update(bytes),cipher.final()]);
 writeFileSync('private/catalogue/'+p.sku+'.enc',Buffer.concat([iv,cipher.getAuthTag(),sealed]));
}
writeFileSync('catalog.json',JSON.stringify(catalogue));
appendFileSync(process.env.GITHUB_ENV,'ALIO_PRODUCT_KEY='+key.toString('hex')+'\nALIO_STORAGE_KEY='+storage.toString('hex')+'\n');
console.log('Prepared 20 encrypted dummy products with fresh test-only keys.');
