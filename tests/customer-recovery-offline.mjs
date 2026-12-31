import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';

test('customer reconciliation revalidates authorization before returning protected data',async()=>{
 let held=false,allow=true,finishCalls=0,release,entered;
 const gate=new Promise(r=>release=r),started=new Promise(r=>entered=r);
 const id='11111111-1111-4111-8111-111111111111',intent={id,quote:{buyer:'buyer'},status:'SUBMITTED'};
 const locked=async fn=>{assert.equal(held,false);held=true;try{return await fn()}finally{held=false}};
 const deps={
  '../smart/storage.mjs':{readState:async()=>{assert.equal(held,true);return intent},locked},
  './intents.mjs':{publicIntent:i=>i,reconcileIntent:async(_i,validate)=>{assert.equal(held,false);await locked(validate);entered();await gate;await locked(validate)}}
 };
 const context=createContext({});const mod=new SourceTextModule(readFileSync(new URL('../payment/customer.mjs',import.meta.url),'utf8'),{context});
 await mod.link(n=>{const v=deps[n];assert.ok(v);return new SyntheticModule(Object.keys(v),function(){for(const [k,x] of Object.entries(v))this.setExport(k,x)},{context})});await mod.evaluate();
 const pending=mod.namespace.reconcileCustomerPayment(intent,{buyer:'buyer',id,readSession:async()=>({paymentIds:[id]}),authorize:async()=>{assert.equal(held,true);if(!allow)throw Error('revoked')},finish:async()=>{finishCalls++;return 'protected'}});
 await started;allow=false;release();await assert.rejects(pending,/revoked/);assert.equal(finishCalls,0);
});
