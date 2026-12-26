// Encrypt operator-owned source files for server-only packaging. Never logs keys.
import {mkdirSync,readFileSync,writeFileSync,existsSync} from 'node:fs';
import {randomBytes,createCipheriv,createHash} from 'node:crypto';
const keyFile='.alio-product-key';
if(!existsSync(keyFile))writeFileSync(keyFile,randomBytes(32).toString('hex'),{mode:0o600});
const key=Buffer.from(readFileSync(keyFile,'utf8').trim(),'hex');if(key.length!==32)throw Error('Invalid product encryption key');
const products=JSON.parse(readFileSync('catalog.json','utf8'));mkdirSync('private/catalogue',{recursive:true});
for(const p of products){
 const bytes=readFileSync('private/products/'+p.sku+'.zip');if(createHash('sha256').update(bytes).digest('hex')!==p.digest)throw Error('Product changed '+p.sku);
 const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key,iv);cipher.setAAD(Buffer.from(p.sku+'\0'+p.digest));
 const data=Buffer.concat([cipher.update(bytes),cipher.final()]);writeFileSync('private/catalogue/'+p.sku+'.enc',Buffer.concat([iv,cipher.getAuthTag(),data]));
}
console.log('Encrypted '+products.length+' products. Key remains in ignored operator storage.');
