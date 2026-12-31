import { AsyncLocalStorage } from 'node:async_hooks';
import { randomBytes, createCipheriv, createDecipheriv } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync } from 'node:fs';
import { dirname } from 'node:path';
import { load, save } from '../network.mjs';
import pg from 'pg';
import { acquireRequestLock } from './lock-acquire.mjs';
const url=process.env.ALIO_DATABASE_URL;
export const durable=Boolean(url);
const scope=new AsyncLocalStorage();
const previewNamespace=process.env.ALIO_PREVIEW_NAMESPACE||'';
if(previewNamespace&&(process.env.VERCEL_ENV!=='preview'||!/^judge-[a-z0-9-]{1,48}$/.test(previewNamespace)))throw Error('Invalid isolated preview namespace');
const databasePrefix=process.env.VERCEL_ENV==='preview'?'preview/'+(previewNamespace?previewNamespace+'/':''):'';
const databaseName=name=>databasePrefix+name;
let queue=Promise.resolve();
const pool=url?new pg.Pool({connectionString:url,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:10000}):null;
// Idle pooled connections can fail independently of a request.
if(pool)pool.on('error',()=>console.warn('Storage connection error'));
function key(){const v=process.env.ALIO_STORAGE_KEY;if(!/^[a-fA-F0-9]{64}$/.test(v||''))throw Error('Set ALIO_STORAGE_KEY to 32 random bytes encoded as hex');return Buffer.from(v,'hex')}
export function seal(value,name){const iv=randomBytes(12),cipher=createCipheriv('aes-256-gcm',key(),iv);cipher.setAAD(Buffer.from(name));const data=Buffer.concat([cipher.update(JSON.stringify(value),'utf8'),cipher.final()]);return Buffer.concat([iv,cipher.getAuthTag(),data]).toString('base64')}
export function unseal(value,name){const data=Buffer.from(value,'base64');if(data.length<29)throw Error('Invalid stored record');const cipher=createDecipheriv('aes-256-gcm',key(),data.subarray(0,12));cipher.setAAD(Buffer.from(name));cipher.setAuthTag(data.subarray(12,28));return JSON.parse(Buffer.concat([cipher.update(data.subarray(28)),cipher.final()]).toString('utf8'))}
export async function locked(fn, meta){
 if(scope.getStore())return fn();
 const started=Date.now();let acquiredAt, outcome='error';
 try{
  if(pool){
   key();const client=await pool.connect();let held=false,discard=false;
   // A checked-out pg client can emit an error independently of a query. Keep
   // it observed until release, and never return a failed session to the pool.
   const onClientError=()=>{discard=true};client.on('error',onClientError);
   try{
    try{held=await acquireRequestLock(client)}catch(e){discard=true;throw e}
    if(!held){outcome='conflict';throw Error('Another request is being checked. Try its status shortly.')}
    acquiredAt=Date.now();
    if(meta)console.info(JSON.stringify({event:'request_lock_acquired',requestId:meta.requestId,action:meta.action,waitMs:acquiredAt-started}));
    try{const value=await scope.run({client},fn);outcome='ok';return value}finally{
     try{const {rows}=await client.query('SELECT pg_advisory_unlock(470019, 4319) AS released');if(!rows[0]?.released)discard=true}catch{discard=true}
    }
   }finally{client.release(discard);if(!discard)client.removeListener('error',onClientError)}
  }
  const prior=queue;let done;queue=new Promise(r=>done=r);await prior;acquiredAt=Date.now();
  try{const value=await scope.run({local:true},fn);outcome='ok';return value}finally{done()}
 }finally{
  if(meta)console.info(JSON.stringify({event:'request_lock',requestId:meta.requestId,action:meta.action,outcome,waitMs:(acquiredAt??Date.now())-started,...(acquiredAt?{holdMs:Date.now()-acquiredAt}:{})}));
 }
}
export async function readState(name){
 if(!pool)return existsSync(name)?load(name):null;
 name=databaseName(name);
 const client=scope.getStore()?.client;if(!client)throw Error('Persistent reads require the request lock');
 const {rows}=await client.query('SELECT ciphertext FROM alio_private.records WHERE record_key=$1',[name]);return rows.length?unseal(rows[0].ciphertext,name):null;
}
export async function writeState(name,value){
 if(!pool){mkdirSync(dirname(name),{recursive:true,mode:0o700});save(name,value);return}
 name=databaseName(name);
 const client=scope.getStore()?.client;if(!client)throw Error('Persistent writes require the request lock');
 await client.query('INSERT INTO alio_private.records(record_key,ciphertext) VALUES ($1,$2) ON CONFLICT(record_key) DO UPDATE SET ciphertext=excluded.ciphertext, updated_at=now()',[name,seal(value,name)]);
}
export async function checkStorage(){if(pool)await locked(async()=>{await scope.getStore().client.query('SELECT 1 FROM alio_private.records LIMIT 1')})}
// Small atomic state transitions only. Never hold this SQL transaction across
// ledger submission or external HTTP calls: submission journals must commit first.
export async function transaction(fn){return locked(async()=>{
 const context=scope.getStore();if(!pool||context.transaction)return fn();
 await context.client.query('BEGIN');context.transaction=true;
 try{const result=await fn();await context.client.query('COMMIT');return result}catch(e){await context.client.query('ROLLBACK');throw e}finally{context.transaction=false}
})}
export async function stateNames(prefix,limit=500){
 if(!/^\.alio-market\/(?:outbox|external)\/$/.test(prefix)||!Number.isInteger(limit)||limit<1||limit>1000)throw Error('Invalid state enumeration');
 if(!pool)return existsSync(prefix)?readdirSync(prefix).filter(n=>/^[a-f0-9-]{36}\.json$/.test(n)).sort().slice(0,limit).map(n=>prefix+n):[];
 const client=scope.getStore()?.client;if(!client)throw Error('Persistent reads require the request lock');
 const scoped=databaseName(prefix);const {rows}=await client.query('SELECT record_key FROM alio_private.records WHERE record_key LIKE $1 ORDER BY updated_at DESC LIMIT $2',[scoped+'%',limit]);
 return rows.map(r=>r.record_key.slice(databasePrefix.length));
}
export async function closeStorage(){await pool?.end()}
