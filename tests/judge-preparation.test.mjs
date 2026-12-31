import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '@stellar/stellar-sdk';
import {quotePreparation,submitPreparation,reconcilePreparation,verifyPreparation,preparationEnabled} from '../smart/judge-preparation.mjs';
import {preparationTransaction,reviewPreparation,preparationCap} from '../smart/judge-preparation-core.mjs';
import {NATIVE,EURC,USDC,sdkAsset} from '../payment/assets.mjs';
import {raw} from '../smart/planner.mjs';

function fixture(){
 const buyer=S.Keypair.random(),b=buyer.publicKey(),st={b,status:'ready',orders:[]};let saved,posts=0,record=null;
 const data={account:{sequence:'10'},ledger:{sequence:100,hash:'a'.repeat(64),base_fee_in_stroops:100},rows:[
  {asset:NATIVE,balance:'100',spendable:'98',eligible:true},
  {asset:USDC,balance:'0'},
  {asset:EURC,balance:'0',authorized:true,receivingCapacity:'1000'}]};
 const path={source_asset_type:'native',source_amount:'2',destination_asset_type:EURC.type,destination_asset_code:EURC.code,destination_asset_issuer:EURC.issuer,destination_amount:'0.001',path:[{asset_type:USDC.type,asset_code:USDC.code,asset_issuer:USDC.issuer}]};
 const save=async s=>{saved=structuredClone(s)};
 const d={snapshot:async()=>data,paths:async()=>[path],lookup:async p=>p.startsWith('/ledgers/')?{hash:data.ledger.hash}:record,expiredUnused:async()=>false,submit:async tx=>{posts++;assert.equal(saved.preparation.status,'SUBMITTED');assert.equal(saved.preparation.signed,tx.toXDR())}};
 return {buyer,st,data,path,save,d,get saved(){return saved},get posts(){return posts},set record(r){record=r},async quote(){return (await quotePreparation(st,'5',save,d)).quote},signed(q){const tx=preparationTransaction(S,q,b);tx.sign(buyer);return tx.toXDR()}};
}
function receipt(f,q,success=true){
 const int=n=>{const b=Buffer.alloc(4);b.writeInt32BE(n);return b},long=n=>{const b=Buffer.alloc(8);b.writeBigInt64BE(BigInt(n));return b};
 const eur=sdkAsset(EURC).toXDRObject().toXdr(),native=sdkAsset(NATIVE).toXDRObject().toXdr();
 const result=success?[long(100),int(0),int(1),int(0),int(2),int(0),int(1),int(2),Buffer.alloc(32),eur,long(raw(q.amount)),native,long(raw('2')),int(0),f.buyer.rawPublicKey(),eur,long(raw(q.amount)),int(0)]:[long(100),int(-1),int(1),int(0),int(2),int(-10),int(0)];
 return {hash:q.id,envelope_xdr:f.signed(q),result_xdr:Buffer.concat(result).toString('base64'),fee_charged:'100',successful:success,ledger:101,created_at:new Date().toISOString()};
}
test.beforeEach(t=>{t.mock.method(globalThis,'fetch',()=>{throw Error('Unexpected real network request in offline preparation tests')})});
test('bounded quote is self-directed official EURC and does not submit or create checkout',async()=>{
 const f=fixture(),q=await f.quote(),tx=reviewPreparation(S,q,f.st.b,'5');
 assert.equal(f.posts,0);assert.equal(tx.operations.length,1);assert.equal(tx.operations[0].destination,f.st.b);assert.equal(tx.operations[0].destAsset.issuer,EURC.issuer);assert.equal(tx.operations[0].sendMax,'5.0000000');assert.deepEqual(f.st.orders,[]);
 for(const cap of ['0','-1','26','1e2','0.00000001'])assert.throws(()=>preparationCap(cap));
});
test('browser review binds cap, buyer, exact operation, network, expiry and path',async()=>{
 const f=fixture(),q=await f.quote();
 for(const patch of [{cap:'6.0000000'},{amount:'1'},{buyer:S.Keypair.random().publicKey()},{network:'public'},{fee:'1000'},{expires:1},{path:[{...USDC,issuer:f.st.b}]}])assert.throws(()=>reviewPreparation(S,{...q,...patch},f.st.b,'5'));
});
test('nonzero USDC, no capacity, unauthorized EURC, reserves and external wallets block preparation',async()=>{
 for(const mutate of [f=>f.data.rows[1].balance='0.0000001',f=>f.data.rows[2].authorized=false,f=>f.data.rows[2].receivingCapacity='0',f=>f.data.rows[2].balance='0.001',f=>f.data.rows[0].spendable='5',f=>f.st.mode='external',f=>f.st.active={signed:'pending'},f=>f.data.ledger.base_fee_in_stroops=200]){const f=fixture();mutate(f);await assert.rejects(f.quote());assert.equal(f.posts,0)}
});
test('no path, wrong issuer, and over-cap path never produce an approvable quote',async()=>{
 for(const mutate of [f=>f.d.paths=async()=>[],f=>f.path.source_amount='6',f=>f.path.path[0].asset_issuer=f.st.b,f=>f.path.destination_asset_issuer=f.st.b]){const f=fixture();mutate(f);await assert.rejects(f.quote(),/route/);assert.equal(f.posts,0)}
});
test('changed balances, sequence, route and expiry are checked again before dispatch',async()=>{
 for(const mutate of [f=>f.data.rows[1].balance='1',f=>f.data.account.sequence='11',f=>f.path.source_amount='6',f=>f.d.lookup=async()=>({hash:'changed'}),f=>f.d.now=()=>Date.now()+130000]){const f=fixture(),q=await f.quote();mutate(f);await assert.rejects(submitPreparation(f.st,q.id,f.signed(q),f.save,f.d));assert.equal(f.posts,0)}
});
test('unsigned or changed signed preparation is refused',async()=>{
 const f=fixture(),q=await f.quote();await assert.rejects(submitPreparation(f.st,q.id,q.xdr,f.save,f.d),/approval/);
 const changed={...q,cap:'6.0000000'};await assert.rejects(submitPreparation(f.st,q.id,f.signed(changed),f.save,f.d),/changed/);assert.equal(f.posts,0);
});
test('lost response and restart reconcile one saved hash without a second dispatch',async()=>{
 const f=fixture(),q=await f.quote();const send=f.d.submit;f.d.submit=async tx=>{await send(tx);throw Error('lost response')};
 assert.equal((await submitPreparation(f.st,q.id,f.signed(q),f.save,f.d)).status,'RECOVERY_REQUIRED');assert.equal(f.posts,1);
 const restarted=structuredClone(f.saved);
 assert.equal((await submitPreparation(restarted,q.id,f.signed(q),f.save,f.d)).status,'RECOVERY_REQUIRED');assert.equal(f.posts,1);
 await assert.rejects(quotePreparation(restarted,'5',f.save,f.d),/existing preparation/);
 f.record=receipt(f,q);const settled=await reconcilePreparation(restarted,f.save,f.d);assert.equal(settled.status,'SETTLED');assert.equal(settled.proof.spentXLM,'2.0000000');assert.equal(settled.proof.receivedEURC,'0.0010000');
 assert.equal((await submitPreparation(restarted,q.id,f.signed(q),f.save,f.d)).status,'SETTLED');assert.equal(f.posts,1);assert.deepEqual(restarted.orders,[]);
});
test('failed and expired-unused preparations allow explicit fresh quotes; bare 404 does not',async()=>{
 for(const outcome of ['FAILED','EXPIRED']){const f=fixture(),q=await f.quote();await submitPreparation(f.st,q.id,f.signed(q),f.save,f.d);if(outcome==='FAILED')f.record=receipt(f,q,false);else f.d.expiredUnused=async()=>true;assert.equal((await reconcilePreparation(f.st,f.save,f.d)).status,outcome);assert.equal((await quotePreparation(f.st,'4',f.save,f.d)).status,'QUOTED');assert.equal(f.posts,1)}
});
test('receipt mismatch does not mark preparation settled',async()=>{
 const f=fixture(),q=await f.quote(),r=receipt(f,q);
 for(const patch of [{hash:'b'.repeat(64)},{fee_charged:'101'},{successful:false},{result_xdr:'bad'}])assert.throws(()=>verifyPreparation(q,{...r,...patch}));
});
test('hosted preparation requires separate opt-in and encrypted durable storage configuration',()=>{
 assert.equal(preparationEnabled({}),false);
 assert.equal(preparationEnabled({ALIO_JUDGE_PREPARATION:'1'}),true);
 assert.equal(preparationEnabled({ALIO_JUDGE_PREPARATION:'1',VERCEL:'1'}),false);
 assert.equal(preparationEnabled({ALIO_JUDGE_PREPARATION:'1',NODE_ENV:'production'}),false);
 const hosted={ALIO_JUDGE_PREPARATION:'1',VERCEL:'1',ALIO_JUDGE_PREPARATION_HOSTED:'1',ALIO_DATABASE_URL:'synthetic',ALIO_STORAGE_KEY:'a'.repeat(64)};
 assert.equal(preparationEnabled(hosted),true);
 for(const name of ['ALIO_JUDGE_PREPARATION','ALIO_JUDGE_PREPARATION_HOSTED','ALIO_DATABASE_URL','ALIO_STORAGE_KEY'])assert.equal(preparationEnabled({...hosted,[name]:''}),false);
 assert.equal(preparationEnabled({...hosted,ALIO_STORAGE_KEY:'invalid'}),false);
});

test('changing Testnet prices select a smaller verified quantity without raising the cap',async()=>{
 const f=fixture(),requested=[];
 f.d.paths=async amount=>{requested.push(amount);return [{...f.path,destination_amount:amount,source_amount:amount==='0.0000100'?'2.3':'245'}]};
 const q=await f.quote();assert.equal(q.amount,'0.0000100');assert.equal(q.cap,'5.0000000');assert.equal(q.expected,'2.3000000');assert.deepEqual(requested,['0.0010000','0.0001000','0.0000100']);
 const tx=reviewPreparation(S,q,f.st.b,'5');assert.equal(tx.operations[0].destAmount,'0.0000100');assert.equal(f.posts,0);
 await submitPreparation(f.st,q.id,f.signed(q),f.save,f.d);assert.equal(f.posts,1);assert.equal(requested.at(-1),q.amount);
});
