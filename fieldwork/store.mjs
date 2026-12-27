import pg from 'pg';
import {randomBytes,createCipheriv,createDecipheriv} from 'node:crypto';

// Keep the original encrypted record format and namespace: deployed orders remain readable.
export function postgresStore(env=process.env){
 const pool=new pg.Pool({connectionString:env.FIELDWORK_DATABASE_URL,max:3,connectionTimeoutMillis:10000,idleTimeoutMillis:10000});
 function key(){if(!/^[a-f0-9]{64}$/i.test(env.FIELDWORK_STORAGE_KEY||''))throw Error('Storage unavailable');return Buffer.from(env.FIELDWORK_STORAGE_KEY,'hex')}
 function seal(value,name){const iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key(),iv);c.setAAD(Buffer.from(name));return Buffer.concat([iv,...(()=>{const data=Buffer.concat([c.update(JSON.stringify(value),'utf8'),c.final()]);return [c.getAuthTag(),data]})()]).toString('base64')}
 function unseal(value,name){const b=Buffer.from(value,'base64'),c=createDecipheriv('aes-256-gcm',key(),b.subarray(0,12));c.setAAD(Buffer.from(name));c.setAuthTag(b.subarray(12,28));return JSON.parse(Buffer.concat([c.update(b.subarray(28)),c.final()]).toString('utf8'))}
 async function state(name,fn){const c=await pool.connect();try{await c.query('BEGIN');await c.query('SET LOCAL statement_timeout = 10000');await c.query('SELECT pg_advisory_xact_lock(470019,4320)');const {rows}=await c.query('SELECT ciphertext FROM fieldwork_private.records WHERE record_key=$1',[name]);const result=fn(rows[0]?unseal(rows[0].ciphertext,name):null);if(result?.then)throw Error('Network work must stay outside storage transactions');if(result?.write!==undefined)await c.query('INSERT INTO fieldwork_private.records(record_key,ciphertext) VALUES($1,$2) ON CONFLICT(record_key) DO UPDATE SET ciphertext=excluded.ciphertext',[name,seal(result.write,name)]);await c.query('COMMIT');return result?.value;}catch(e){await c.query('ROLLBACK');throw e}finally{c.release()}}
 return {state,load:name=>state(name,row=>({value:row})),health:async()=>{key();await pool.query('SELECT 1 FROM fieldwork_private.records LIMIT 1')},close:()=>pool.end()};
}
