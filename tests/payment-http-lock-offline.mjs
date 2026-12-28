import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';

test('merchant quote, submit and reconciliation leave the outer lock before external work',async()=>{
 let held=false;const calls=[],records=new Map();
 const locked=async fn=>{assert.equal(held,false);held=true;try{return await fn()}finally{held=false}};
 const intent={id:'11111111-1111-4111-8111-111111111111',merchantId:'merchant',status:'CREATED'};
 const outside=kind=>{assert.equal(held,false,kind+' must run outside the outer lock');calls.push(kind)};
 const deps={
  './intents.mjs':{authenticateMerchant:()=>({id:'merchant'}),createIntent:()=>{},loadIntent:async()=>{assert.equal(held,true);return intent},
   quoteIntent:async(_i,_b,_c,_p,validate)=>{outside('quote');await locked(validate);return {quote:true}},
   submitIntent:async(_i,_s,_c,_t,validate)=>{outside('submit');await locked(validate);return intent},
   reconcileIntent:async()=>{outside('reconcile');return intent},cancelIntent:()=>{},publicIntent:i=>i,notifyMerchant:()=>{},acknowledgeFulfilment:()=>{}},
  '../smart/market.mjs':{marketIdentity:async()=>{assert.equal(held,true);return {pub:{s:'sponsor'}}},verifyMarket:async()=>{outside('market')}},
  '../smart/storage.mjs':{locked,readState:async k=>records.get(k),writeState:async(k,v)=>records.set(k,v)},
  './outbox.mjs':{dispatchOutbox:async()=>{},merchantEvents:()=>{},redeliverEvent:()=>{}}
 };
 const context=createContext({Buffer,Date,JSON});const mod=new SourceTextModule(readFileSync(new URL('../payment/http.mjs',import.meta.url),'utf8'),{context});
 await mod.link(name=>{const values=deps[name];assert.ok(values,name);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context})});await mod.evaluate();
 for(const [method,action] of [['POST','quote'],['POST','submit'],['POST','status'],['GET','receipt']]){
  const req={method,url:'/api/v1/payment-intents/'+intent.id+'/'+action,headers:{'content-type':'application/json'},async *[Symbol.asyncIterator](){yield '{}'}};
  let status,body;const res={writeHead:s=>{status=s},end:s=>{body=JSON.parse(s)}};
  await mod.namespace.merchantHTTP(req,res,'http://fixture');assert.equal(status,200,JSON.stringify(body));
 }
 assert.deepEqual(calls,['market','quote','market','submit','reconcile','reconcile']);
});
