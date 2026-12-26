import {readState,writeState,locked,durable} from './storage.mjs';
import {createHmac,randomBytes,timingSafeEqual} from "node:crypto";
import {existsSync,readFileSync,writeFileSync} from "node:fs";
import {save,load} from "../network.mjs";
import {verify} from "./engine.mjs";
import QRCode from "qrcode";
const sku='qr-studio';
async function secret(dir){
 const name=dir+'/pass-secret.json';let stored=await readState(name);
 if(!stored){stored={hex:!durable&&existsSync(dir+'/pass.key')?readFileSync(dir+'/pass.key').toString('hex'):randomBytes(32).toString('hex')};await writeState(name,stored)}
 return Buffer.from(stored.hex,'hex');
}
async function makeKey(dir,row){
 const part=createHmac("sha256",await secret(dir)).update(JSON.stringify([sku,row.id,row.version])).digest('hex');
 return 'alio_test_'+row.id+'_'+part
}
export function issue(dir,st,rotate=false){return locked(()=>issueInternal(dir,st,rotate))}
async function issueInternal(dir,st,rotate=false){
 const order=st?.orders.find(x=>x.o.sku===sku&&!x.o.card&&x.o.b===st.b);
 if(!order)throw Error('Buy QR Studio first.');
 verify(order.o,order.r);
 const id=order.o.outer,file=dir+'/qr-'+id+'.json';
 const row=await readState(file)||{id,remaining:100,version:1,history:[]};
 if(rotate)row.version++;
 await writeState(file,row);
 return {key:await makeKey(dir,row),remaining:row.remaining,history:row.history||[]}
}
// Serialized across local requests or PostgreSQL sessions, including quota writes.
export function render(dir,auth,text){return locked(()=>renderInternal(dir,auth,text))}
async function renderInternal(dir,auth,text){
 const match=/^Bearer (alio_test_([a-f0-9]{64})_[a-f0-9]{64})$/.exec(auth||'');
 const rejected={status:401,error:"Invalid API key"};
 if(!match)return rejected;
 const file=dir+'/qr-'+match[2]+'.json';
 const row=await readState(file);if(!row)return rejected;
 if(row.id!==match[2]||!timingSafeEqual(Buffer.from(match[1]),Buffer.from(await makeKey(dir,row))))return rejected;
 if(!Number.isInteger(row.remaining)||row.remaining<=0)return {status:429,error:'No credits left'};
 if(typeof text!=='string'||!text.trim()||Buffer.byteLength(text)>500)return {status:400,error:'Supply 1 to 500 bytes of text'};
 const qr=QRCode.create(text,{errorCorrectionLevel:"M"}).modules;
 let path='';
 for(let y=0;y<qr.size;y++)for(let x=0;x<qr.size;x++)if(qr.get(y,x))path+='M'+(x+4)+' '+(y+4)+'h1v1h-1z';
 const svg='<svg xmlns="http://www.w3.org/2000/svg" width="768" height="768" viewBox="0 0 '+(qr.size+8)+' '+(qr.size+8)+'" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'+path+'"/></svg>';
 row.remaining--;row.history=[...(row.history||[]),{at:new Date().toISOString(),bytes:Buffer.byteLength(text)}].slice(-100);await writeState(file,row);return {status:200,svg,remaining:row.remaining}
}
