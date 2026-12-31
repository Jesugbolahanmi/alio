import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function fixture(block='submit'){
 let held=false,enter,release,sends=0,reservations=0;
 const started=new Promise(r=>enter=r),gate=new Promise(r=>release=r),token='a'.repeat(64),file='.alio-market/buyer.json';
 const order={hash:'inner',payment:{},sku:'book'};
 const records=new Map([[file,{owner:token,mode:'external',sessionExpires:Date.now()+60000,status:'ready',pub:{s:'s'},orders:[],active:{hash:'inner',xdr:'buyer-xdr',o:order}}]]);
 const copy=x=>x===undefined?x:JSON.parse(JSON.stringify(x));
 const locked=async fn=>{assert.equal(held,false,'lock already held');held=true;try{return await fn()}finally{held=false}};
 const wait=async name=>{assert.equal(held,false,name+' held lock');if(name===block){enter();await gate}};
 const tx={timeBounds:{maxTime:Math.floor(Date.now()/1000)+120},toXDR:()=> 'signed-xdr'};
 const ctx={preparationPending:p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p?.status),Date,JSON,Object,Math,Promise,Set,Map,console,dir:'.alio-market',vendor:{enabled:false},
  requireThat:(v,m)=>{if(!v)throw Error(m)},StrKey:{isValidEd25519PublicKey:()=>true},hash:x=>x,summary:x=>x,
  readState:async k=>copy(records.get(k)),writeState:async(k,v)=>records.set(k,copy(v)),locked,transaction:locked,
  marketIdentity:async()=>({pub:{s:'s'},sponsor:{}}),verifyMarket:async()=>{},inventory:()=>{},preflight:async()=>wait('preflight'),
  attach:()=>tx,sponsorPayment:()=>tx,txId:()=> 'outer',reserveSponsorship:async()=>{reservations++},
  submit:async()=>{sends++;await wait('submit');throw Error('lost response')},
  reconcile:async()=>{await wait('reconcile')},checkoutIntent:async()=>({id:'i'}),
  quoteIntent:async(_i,_b,_m,_p,validate)=>{await locked(validate);return {ok:true}}
 };
 const source=readFileSync(new URL('../smart/server.mjs',import.meta.url),'utf8');
 const api=runInNewContext('('+source.slice(source.indexOf('async function api('),source.indexOf('\nexport async function handler'))+')',ctx);
 const request=async(action,id='inner')=>{let r=await locked(()=>api({action,b:'buyer',token,id,signature:'sig'},{}));return typeof r==='function'?r():r};
 return {request,started,release,records,file,get sends(){return sends},get reservations(){return reservations}};
}

test('lost Store submission releases lock, journals once and blocks duplicate payment',async()=>{
 const f=fixture(),first=f.request('sign');await f.started;
 assert.equal(f.records.get(f.file).active.signed,'signed-xdr');
 await assert.rejects(f.request('checkoutQuote','i'),/resolve pending/i);
 f.release();await first;assert.equal(f.sends,1);assert.equal(f.reservations,1);
});

test('slow Store preflight allows checkout and rejects changed state before journal',async()=>{
 const f=fixture('preflight'),first=f.request('sign');await f.started;
 assert.equal((await f.request('checkoutQuote','i')).ok,true);
 f.release();await assert.rejects(first,/session changed/i);assert.equal(f.sends,0);assert.equal(f.reservations,0);
});

test('Store status reconciliation does not hold the request lock',async()=>{
 const f=fixture('reconcile'),s=f.records.get(f.file);s.active.signed='signed-xdr';s.status='pending';f.records.set(f.file,s);
 const pending=f.request('status');await f.started;
 const other=await f.request('sign');assert.equal(other.status,'pending');f.release();await pending;
});
