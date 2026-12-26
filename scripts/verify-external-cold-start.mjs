import {spawn} from 'node:child_process';
import {once} from 'node:events';
import assert from 'node:assert/strict';
const env={...process.env,ALIO_ORIGIN:'http://127.0.0.1:4319',ALIO_EXTERNAL_SERVICES:'fortune',ALIO_EXTERNAL_LABEL:'cold-start'};delete env.VERCEL;delete env.VERCEL_ENV;
let server;
async function start(){
 server=spawn(process.execPath,['smart/server.mjs'],{env,stdio:['ignore','ignore','pipe']});server.stderr.on('data',()=>{});
 for(let i=0;i<50;i++){try{const r=await fetch(env.ALIO_ORIGIN+'/config');if(r.ok)return;}catch{}await new Promise(r=>setTimeout(r,100));}
 throw Error('Local server did not start');
}
async function stop(){if(server&&server.exitCode===null){const ended=once(server,'exit');server.kill();await ended;}}
async function run(mode){const child=spawn(process.execPath,['scripts/verify-hosted-external.mjs',mode],{env,stdio:'inherit'});const [code]=await once(child,'exit');assert.equal(code,0);}
try{await start();await run('prepare');await stop();await start();await run('pay');}finally{await stop();}
