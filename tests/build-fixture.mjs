// Test-only encrypted products and catalogue; never reads production products or keys.
import {mkdtempSync,mkdirSync,readFileSync,writeFileSync,copyFileSync} from 'node:fs';
import {join,resolve} from 'node:path';
import {createCipheriv,createHash,randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
const root=process.cwd(),base=join(root,'.alio-build-fixtures');mkdirSync(base,{recursive:true});
const fixture=mkdtempSync(join(base,'run-'));
for(const dir of ['smart','scripts','private/catalogue'])mkdirSync(join(fixture,dir),{recursive:true});
for(const file of ['checkout.mjs','network.mjs','smart/products.mjs','scripts/build-release.mjs'])copyFileSync(join(root,file),join(fixture,file));
const catalogue=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8')),key=randomBytes(32);
for(const product of catalogue){
 const data=Buffer.from('Disposable test product: '+product.sku+'\n');
 product.digest=createHash('sha256').update(data).digest('hex');
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(product.sku+'\0'+product.digest));
 const encrypted=Buffer.concat([cipher.update(data),cipher.final()]);
 writeFileSync(join(fixture,'private/catalogue',product.sku+'.enc'),Buffer.concat([iv,cipher.getAuthTag(),encrypted]));
}
writeFileSync(join(fixture,'catalog.json'),JSON.stringify(catalogue));
const commit=process.argv[2];assert.match(commit||'',/^[a-f0-9]{40}$/);
const env={SystemRoot:process.env.SystemRoot||'',ALIO_PRODUCT_KEY:key.toString('hex'),ALIO_BUILD_COMMIT:commit,NODE_DISABLE_COMPILE_CACHE:'1'};
const result=spawnSync(process.execPath,['--permission','--allow-fs-read='+resolve(root,'..'),'--allow-fs-write='+fixture,join(fixture,'scripts/build-release.mjs')],{cwd:fixture,env,encoding:'utf8'});
if(result.status!==0)throw Error('Fixture build failed: '+result.stderr);
const metadata=JSON.parse(readFileSync(join(fixture,'public/build.json'),'utf8'));assert.equal(metadata.commit,commit);
console.log('PASS: disposable encrypted 20-product build fixture; commit '+metadata.commit);
