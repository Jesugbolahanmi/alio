// Real disposable PostgreSQL; synthetic ledger and wallet; never submits a payment.
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {spawnSync} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import {SourceTextModule,SyntheticModule,createContext} from 'node:vm';
import * as crypto from 'node:crypto';

assert.equal(process.env.GITHUB_ACTIONS,'true');
assert.equal(process.env.GITHUB_WORKFLOW,'Checkout disposable PostgreSQL');
process.env.ALIO_DATABASE_URL='postgresql://alio_ci:disposable_ci_only@127.0.0.1:55432/alio_ci_disposable';
process.env.ALIO_STORAGE_KEY='b'.repeat(64);
const storage=await import('../smart/storage.mjs');
const {reserveSponsorship}=await import('../payment/sponsorship.mjs');
const deps={
 'node:crypto':crypto,'node:dns/promises':{lookup:()=>{}},'node:net':{isIP:()=>0},'node:https':{request:()=>{}},
 '../smart/storage.mjs':storage,
 './outbox.mjs':{queueEvents:async()=>{},dispatchOutbox:async()=>{}},
 './engine.mjs':{createQuote:async({buyer})=>({buyer,hash:'fixture-quote-hash',expires:Math.floor(Date.now()/1000)+120}),preflightPayment:async()=>{},sponsorPayment:()=>({toXDR:()=> 'fixture-signed-envelope'}),verifySettlement:()=>{throw Error('Unexpected settlement verification')},json:()=>{}},
 './network.mjs':{TESTNET:{horizon:'https://offline.invalid'}},'./assets.mjs':{USDC:{code:'USDC'},policy:()=>[]},
 '../smart/recovery.mjs':{expiredUnused:async()=>false},'../network.mjs':{submit:()=>{throw Error('Unexpected real submission')},txId:()=> 'fixture-outer-hash'},
 './allocation.mjs':{amount:()=>1n},'./sponsorship.mjs':{reserveSponsorship}
};
const context=createContext({Buffer,Date,JSON,AbortSignal,fetch:async()=>({status:404})});
const mod=new SourceTextModule(readFileSync(new URL('../payment/intents.mjs',import.meta.url),'utf8'),{context});
await mod.link(name=>{const values=deps[name];assert.ok(values,name);return new SyntheticModule(Object.keys(values),function(){for(const [k,v] of Object.entries(values))this.setExport(k,v)},{context})});
await mod.evaluate();const api=mod.namespace,ctx={pub:{s:'ci-sponsor'},sponsor:{}};
const read=id=>storage.locked(()=>storage.readState('.alio-market/intents/'+id+'.json'));
if(process.argv[2]==='recover'){
 const id=process.argv[3],journal=await read(id);assert.equal(journal.signed,'fixture-signed-envelope');assert.equal(journal.quote.outer,'fixture-outer-hash');
 let sent=0;const result=await api.submitIntent(journal,'ignored',ctx,async()=>{sent++;throw Error('Duplicate submission')});
 assert.equal(sent,0);assert.equal(result.status,'RECOVERY_REQUIRED');assert.equal((await read(id)).signed,'fixture-signed-envelope');
 await storage.closeStorage();console.log('PASS: fresh process recovered journal without submitting again');
}else{
 const created=await api.createIntent({id:'alio-sandbox',name:'CI fixture',destination:'fixture'}, {amount:'1',orderReference:'journal-fixture',description:'fixture',idempotencyKey:'journal-fixture-key'});
 await api.quoteIntent(await read(created.intent.id),'fixture-buyer',ctx,{});const snapshot=await read(created.intent.id);
 let enter,release,sends=0;const entered=new Promise(r=>enter=r),gate=new Promise(r=>release=r);
 const transport=async()=>{sends++;enter();await gate;throw Error('Simulated lost response')};
 const first=api.submitIntent(snapshot,'synthetic-wallet-signature',ctx,transport);await entered;
 assert.equal((await read(created.intent.id)).signed,'fixture-signed-envelope');
 const second=await api.submitIntent(snapshot,'synthetic-wallet-signature',ctx,transport);
 release();const result=await first;assert.equal(sends,1);assert.equal(second.status,'RECOVERY_REQUIRED');assert.equal(result.status,'RECOVERY_REQUIRED');
 await storage.closeStorage();
 const env={GITHUB_ACTIONS:'true',GITHUB_WORKFLOW:'Checkout disposable PostgreSQL',PATH:process.env.PATH||'',SystemRoot:process.env.SystemRoot||''};
 const child=spawnSync(process.execPath,['--experimental-vm-modules',fileURLToPath(import.meta.url),'recover',created.intent.id],{env,encoding:'utf8',timeout:30000});
 if(child.status!==0)throw Error('Fresh process recovery failed: '+child.stderr+' '+child.stdout);
 console.log(child.stdout.trim());console.log('PASS: real PostgreSQL concurrent retries submitted one synthetic envelope');
}
