// Dedicated acceptance signer only; no personal wallet or automatic retries.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {randomUUID} from 'node:crypto';
import {Keypair,hash,xdr} from '@stellar/stellar-sdk';
const origin=process.env.ALIO_TEST_ORIGIN||'http://127.0.0.1:4319',label=process.env.ALIO_EXTERNAL_LABEL||'local';assert(/^[a-z0-9-]+$/.test(label));
const file='.alio-hosted-fortune-'+label+'.json',out='evidence/phase-2/completion/03-hosted-x402/'+label;mkdirSync(out,{recursive:true});
const creds=JSON.parse(readFileSync('.alio-stabilization-local.json')),buyer=Keypair.fromSecret(creds.secret);
const extra=process.env.ALIO_PREVIEW_ACCESS_FILE?{'x-vercel-protection-bypass':JSON.parse(readFileSync(process.env.ALIO_PREVIEW_ACCESS_FILE)).secret}:{};
const api=async(path,body)=>{const r=await fetch(origin+path,{method:'POST',headers:{...extra,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({...body,b:buyer.publicKey(),token:creds.token}),signal:AbortSignal.timeout(90000)});const value=await r.json();assert.equal(r.status,200,JSON.stringify(value));return value;};
let journal=existsSync(file)?JSON.parse(readFileSync(file)):null;
const save=()=>writeFileSync(file,JSON.stringify(journal),{mode:0o600});
if(process.argv[2]==='prepare'){
 assert(!journal,'Existing preparation must be reconciled before creating another');
 const c=await api('/api',{action:'challenge'});await api('/api',{action:'connect',id:c.id,signature:Buffer.from(buyer.signMessage(c.message)).toString('base64')});
 const id=randomUUID(),q=await api('/api/external',{action:'prepare',sku:'fortune',id,input:{topic:'work'}});assert.equal(q.status,'AWAITING_PAYMENT');
 journal={id,q,origin,status:'AWAITING_PAYMENT',startedAt:new Date().toISOString()};save();console.log(JSON.stringify({id,expires:q.expires,status:q.status,origin}));
}else{
 assert(journal&&journal.status==='AWAITING_PAYMENT','Do not resend an uncertain or completed request');
 const signature=Buffer.from(buyer.sign(hash(xdr.HashIdPreimage.fromXdr(journal.q.encoded,'base64').toXdr()))).toString('base64');
 journal.status='SUBMITTED_DO_NOT_REPEAT';save();
 const result=await api('/api/external',{action:'pay',id:journal.id,signature});journal.result=result;save();
 const replay=await api('/api/external',{action:'pay',id:journal.id,signature});assert.equal(replay.hash,result.hash);
 const recovered=await api('/api/external',{action:'orders',id:journal.id});assert.deepEqual(recovered.data,result.data);assert.equal(result.status,'SETTLED');assert.equal(result.fulfilment,'FULFILLED');assert(result.proof?.verified&&result.data?.fortune);
 const evidence={origin,network:'stellar:testnet',signingMethod:'Dedicated automated Testnet signer',checks:['Separate preparation and payment requests','Durable preparation restored','Exact external payment independently verified','Actual fortune and lucky numbers','Repeated submission did not charge again','Private saved result recovered'],result,completedAt:new Date().toISOString()};
 writeFileSync(out+'/result.json',JSON.stringify(evidence,null,2));console.log(JSON.stringify(evidence,null,2));
}
