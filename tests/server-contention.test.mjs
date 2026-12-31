import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

function fixture(slowAction){
  let held=false,release,entered;
  const waiting=new Promise(r=>entered=r),gate=new Promise(r=>release=r);
  const token='a'.repeat(64),buyer='buyer',file='.alio-market/buyer.json';
  const state=new Map([[file,{owner:token,mode:'external',sessionExpires:Date.now()+60000,status:'ready',pub:{s:'s'},orders:[]}]]);
  const copy=x=>x===undefined?undefined:JSON.parse(JSON.stringify(x));
  const locked=async fn=>{assert.equal(held,false,'lock already held');held=true;try{return await fn()}finally{held=false}};
  const slow=async()=>{assert.equal(held,false,'network must run outside lock');entered();await gate};
  const context={preparationPending:p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p?.status),Date,JSON,Object,Math,Promise,Set,Map,dir:'.alio-market',offers:[],vendor:{enabled:false},host:'test',
    requireThat:(ok,msg)=>{if(!ok)throw Error(msg)},StrKey:{isValidEd25519PublicKey:()=>true},hash:x=>x,
    readState:async k=>copy(state.get(k)),writeState:async(k,v)=>state.set(k,copy(v)),locked,
    account:async()=>{if(slowAction==='balances')await slow();return {}},get:async()=>({_embedded:{records:[{closed_at:new Date().toISOString(),base_reserve_in_stroops:'1'}]}}),
    discover:()=>[],policy:()=>[],quote:async()=>{if(slowAction==='quote')await slow();return {hash:'h',xdr:'x',expires:Math.floor(Date.now()/1000)+60}},
    checkoutIntent:async()=>({id:'i'}),marketIdentity:async()=>({pub:{s:'s'}}),verifyMarket:async()=>{},
    quoteIntent:async(_i,_b,_identity,_preferences,validate)=>{await locked(validate);return {ok:true}}
  };
  const source=readFileSync(new URL('../smart/server.mjs',import.meta.url),'utf8');
  const start=source.indexOf('async function api('),end=source.indexOf('\nexport async function handler',start);
  const api=runInNewContext('('+source.slice(start,end)+')',context);
  const request=async action=>{let result=await locked(()=>api({action,b:buyer,token,sku:'book',id:'i'},{}));if(typeof result==='function')result=await result();return result};
  return {request,waiting,release,state,file};
}

for(const action of ['balances','quote']){
  test('slow '+action+' does not block checkout and rejects a changed session',async()=>{
    const f=fixture(action),pending=f.request(action);await f.waiting;
    assert.equal((await f.request('checkoutQuote')).ok,true);
    const s=f.state.get(f.file);s.sessionExpires=0;f.state.set(f.file,s);
    f.release();await assert.rejects(pending,/session changed/i);
    assert.equal(f.state.get(f.file).active,undefined);
  });
  test('slow '+action+' succeeds after authorization revalidation',async()=>{
    const f=fixture(action),pending=f.request(action);await f.waiting;f.release();
    const result=await pending;
    if(action==='quote')assert.equal(result.hash,'h');else assert.equal(result.mode,'external');
  });
}
