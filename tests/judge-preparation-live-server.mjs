// Explicitly opt-in, disposable Testnet infrastructure for local browser acceptance.
// Never reads existing application state, .env files or operator credentials.
import {mkdtempSync,mkdirSync,cpSync,symlinkSync,writeFileSync,readFileSync,openSync,closeSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {spawn} from 'node:child_process';
import * as S from '@stellar/stellar-sdk';
import {network,account,submit} from '../network.mjs';
import {USDC} from '../payment/assets.mjs';
if(!['--live-testnet','--resume'].includes(process.argv[2]))throw Error('Use --live-testnet to provision disposable accounts or --resume to reuse the isolated server state');
if(process.env.ALIO_DATABASE_URL||process.env.VERCEL)throw Error('Use an isolated environment without hosted configuration');
const root=resolve('.'),started=Date.now();
const output=join(root,'evidence/judge-preparation');mkdirSync(output,{recursive:true});
let metadata;
if(process.argv[2]==='--resume'){
 metadata=JSON.parse(readFileSync(join(output,'local-server.json'),'utf8'));
 if(!resolve(metadata.sandbox).startsWith(join(root,'.alio-judge-live-'))||metadata.origin!=='http://127.0.0.1:4358')throw Error('Unexpected isolated server location');
 try{const r=await fetch(metadata.origin+'/config',{signal:AbortSignal.timeout(2000)});if(r.ok){console.log('Existing isolated server is healthy; no accounts or transactions were repeated.');process.exit(0)}}catch{}
 for(const name of ['smart','payment','network.mjs','checkout.mjs','catalog.json'])cpSync(join(root,name),join(metadata.sandbox,name),{recursive:true});
}else{
 await network();
const sandbox=mkdtempSync(join(root,'.alio-judge-live-'));
for(const name of ['smart','payment','network.mjs','checkout.mjs','catalog.json'])cpSync(join(root,name),join(sandbox,name),{recursive:true});
symlinkSync(join(root,'node_modules'),join(sandbox,'node_modules'),'junction');
mkdirSync(join(sandbox,'.alio-market'));
const sponsor=S.Keypair.random(),seller=S.Keypair.random();
writeFileSync(join(sandbox,'.alio-market/keys.json'),JSON.stringify({version:2,sponsor:sponsor.secret(),seller:seller.secret()}),{mode:0o600});
for(const key of [sponsor,seller]){
 const r=await fetch('https://friendbot.stellar.org/?addr='+key.publicKey(),{signal:AbortSignal.timeout(65000)});if(!r.ok)throw Error('Friendbot operator setup failed: '+r.status);
 await account(key.publicKey());
}
const a=await account(seller.publicKey()),tx=new S.TransactionBuilder(new S.Account(a.account_id,a.sequence),{fee:'100',networkPassphrase:S.Networks.TESTNET}).addOperation(S.Operation.changeTrust({asset:new S.Asset(USDC.code,USDC.issuer),limit:'1000'})).setTimeout(120).build();tx.sign(seller);await submit(tx);
metadata={scope:'isolated local disposable Testnet operator accounts',sandbox,origin:'http://127.0.0.1:4358',sponsor:sponsor.publicKey(),merchant:seller.publicKey(),operatorSetupSeconds:(Date.now()-started)/1000};
}

const env={PATH:process.env.PATH,SystemRoot:process.env.SystemRoot,LOCALAPPDATA:process.env.LOCALAPPDATA,PORT:'4358',ALIO_ORIGIN:metadata.origin,ALIO_JUDGE_PREPARATION:'1',NODE_ENV:'development'};
const stdout=openSync(join(metadata.sandbox,'server.stdout.log'),'a'),stderr=openSync(join(metadata.sandbox,'server.stderr.log'),'a');
const child=spawn(process.execPath,['smart/server.mjs'],{cwd:metadata.sandbox,env,stdio:['ignore',stdout,stderr],detached:true,windowsHide:true});
child.unref();closeSync(stdout);closeSync(stderr);metadata.pid=child.pid;
writeFileSync(join(output,'local-server.json'),JSON.stringify(metadata,null,2)+'\n');
let ready=false;
for(let attempt=0;attempt<20;attempt++){
 try{const r=await fetch(metadata.origin+'/config',{signal:AbortSignal.timeout(2000)});const c=await r.json();if(r.ok&&c.network==='testnet'&&c.storage==='local'){ready=true;break}}catch{}
 await new Promise(r=>setTimeout(r,500));
}
if(!ready)throw Error('Isolated server did not become ready within the bounded readiness window. Inspect its private server logs; do not re-provision accounts.');
console.log(JSON.stringify({...metadata,ready:true}));
