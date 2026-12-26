import {lookup} from 'node:dns/promises';
import {request} from 'node:https';
import {serviceFor,externalCheck as check} from './external-policy.mjs';
function publicIPv4(address){
 const [a,b]=address.split('.').map(Number);
 return a>0&&a<224&&![10,127].includes(a)&&!(a===169&&b===254)&&!(a===172&&b>=16&&b<=31)&&!(a===192&&[0,168].includes(b))&&!(a===100&&b>=64&&b<=127)&&!(a===198&&[18,19].includes(b));
}
// Only registry-owned origins and paths. DNS results are pinned for this TLS
// request; redirects are returned to the caller and never followed.
export async function providerRequest(id,url,{body,signature}={}){
 const s=serviceFor(id),u=new URL(url),approved=new URL(s.url);
 check(u.origin===approved.origin&&u.pathname===approved.pathname&&!u.username&&!u.password&&!u.hash,'External destination refused');
 const addresses=await lookup(u.hostname,{all:true,family:4});check(addresses.length&&addresses.every(a=>publicIPv4(a.address)),'Provider hostname is not public');
 check(body===undefined||Buffer.byteLength(body)<=4200000,'Provider request too large');
 return new Promise((resolve,reject)=>{
  const req=request(u,{method:s.method,signal:AbortSignal.timeout(s.timeout),maxHeaderSize:32768,
   lookup:(_host,options,cb)=>options.all?cb(null,addresses):cb(null,addresses[0].address,4),
   headers:{Accept:s.mime+', application/json','Cache-Control':'no-store',...(body!==undefined?{'Content-Type':'application/json','Content-Length':Buffer.byteLength(body)}:{}),...(signature?{'PAYMENT-SIGNATURE':signature}:{})}},res=>{
    let size=0;const chunks=[];res.on('data',chunk=>{size+=chunk.length;if(size>s.maxBytes)res.destroy(Error('Provider response too large'));else chunks.push(chunk)});
    res.on('error',reject);res.on('end',()=>resolve({status:res.statusCode,headers:res.headers,text:Buffer.concat(chunks).toString('utf8')}));
   });req.on('error',reject);req.end(body);
 });
}
