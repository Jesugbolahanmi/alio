import {readFileSync,existsSync} from 'node:fs';
import {createDecipheriv,createHash} from 'node:crypto';
import {catalogue} from '../checkout.mjs';
export function productData(sku){
 const p=catalogue.find(p=>p.sku===sku);if(!p||!/^[a-z0-9-]+$/.test(sku))throw Error('Product not found');
 let data;
 if(!process.env.VERCEL&&existsSync('private/products'))data=readFileSync('private/products/'+sku+'.zip');
 else{
  const key=process.env.ALIO_PRODUCT_KEY;if(!/^[a-f0-9]{64}$/i.test(key||''))throw Error('Protected product storage is unavailable');
  const sealed=readFileSync('private/catalogue/'+sku+'.enc');
  const cipher=createDecipheriv('aes-256-gcm',Buffer.from(key,'hex'),sealed.subarray(0,12));
  cipher.setAAD(Buffer.from(sku+'\0'+p.digest));cipher.setAuthTag(sealed.subarray(12,28));
  data=Buffer.concat([cipher.update(sealed.subarray(28)),cipher.final()]);
 }
 if(createHash('sha256').update(data).digest('hex')!==p.digest)throw Error('Product integrity check failed');
 return data;
}
