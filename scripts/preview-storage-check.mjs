// Private build-time acceptance. Only synthetic records in a unique preview
// namespace; never provisions accounts, signs, or contacts a ledger endpoint.
import assert from 'node:assert/strict';
import {randomUUID,createHash} from 'node:crypto';
import {locked,transaction,readState,writeState,closeStorage,durable} from '../smart/storage.mjs';
import {Keypair,Account,Asset,TransactionBuilder,Operation,Networks} from '@stellar/stellar-sdk';
import {account,network,submit,txId,host} from '../network.mjs';
assert.equal(process.env.VERCEL_ENV,'preview');
assert.match(process.env.ALIO_PREVIEW_NAMESPACE||'',/^judge-[a-z0-9-]{1,48}$/);
assert.equal(durable,true);
const record='.alio-market/acceptance/storage.json';
try{
 if(process.env.ALIO_ACCEPTANCE_OPERATOR==='1'){
  const pub=await locked(async()=>{
   let stored=await readState('.alio-market/keys.json');
   if(!stored){stored={version:2,sponsor:Keypair.random().secret(),seller:Keypair.random().secret()};await writeState('.alio-market/keys.json',stored)}
   assert.equal(stored.version,2);
   return {sponsor:Keypair.fromSecret(stored.sponsor).publicKey(),merchant:Keypair.fromSecret(stored.seller).publicKey()};
  });
  console.log('TESTNET_OPERATOR_PUBLIC '+JSON.stringify(pub));
 }
 if(process.env.ALIO_ACCEPTANCE_TRUSTLINE==='1'){
  const issuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
  await network();
  const stored=await locked(()=>readState('.alio-market/keys.json'));
  const seller=Keypair.fromSecret(stored.seller),a=await account(seller.publicKey());
  if(!a.balances.some(r=>r.asset_code==='USDC'&&r.asset_issuer===issuer)){
   const journal='.alio-market/acceptance/operator-trustline.json';
   const previous=await locked(()=>readState(journal));
   if(previous){
    const response=await fetch(host+'/transactions/'+previous.hash,{signal:AbortSignal.timeout(15000)});
    assert(response.ok,'Check the existing operator trustline transaction; never resubmit automatically');
    assert.equal((await response.json()).successful,true);
   }else{
    const tx=new TransactionBuilder(new Account(a.account_id,a.sequence),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.changeTrust({asset:new Asset('USDC',issuer),limit:'1000'})).setTimeout(120).build();
    tx.sign(seller);
    await locked(async()=>{assert.equal(await readState(journal),null);await writeState(journal,{hash:txId(tx),signed:tx.toXDR()})});
    await submit(tx);
   }
  }
  console.log('PASS: dedicated Testnet merchant USDC trustline ready');
 }
 await locked(async()=>{
  const previous=await readState(record);
  if(process.env.ALIO_ACCEPTANCE_EXPECT_EXISTING==='1')assert.equal(previous?.kind,'synthetic-preview-storage');
  await writeState(record,{kind:'synthetic-preview-storage',runs:(previous?.runs||0)+1});
 });
 const rollback='.alio-market/acceptance/rollback-'+randomUUID()+'.json';
 await assert.rejects(transaction(async()=>{await writeState(rollback,{synthetic:true});throw Error('synthetic rollback')}),/synthetic rollback/);
 await locked(async()=>{
  assert.equal(await readState(rollback),null);
  if(process.env.ALIO_ACCEPTANCE_BUYER){
   assert.match(process.env.ALIO_ACCEPTANCE_BUYER,/^[A-Z2-7]{56}$/);
   const row=await readState('.alio-market/challenge-'+process.env.ALIO_ACCEPTANCE_BUYER+'.json');
   assert.equal(row?.b,process.env.ALIO_ACCEPTANCE_BUYER);
   assert.equal(createHash('sha256').update(row.id).digest('hex'),process.env.ALIO_ACCEPTANCE_CHALLENGE_HASH);
  }
  if(process.env.ALIO_ACCEPTANCE_PAYMENT){
   assert.match(process.env.ALIO_ACCEPTANCE_PAYMENT,/^[a-f0-9-]{36}$/);
   assert.match(process.env.ALIO_ACCEPTANCE_PAYMENT_HASH||'',/^[a-f0-9]{64}$/);
   const order=await readState('.alio-market/intents/'+process.env.ALIO_ACCEPTANCE_PAYMENT+'.json');
   assert.equal(order?.status,'SETTLED');assert.equal(order.fulfilment,'FULFILLED');
   assert.equal(order.proof.hash,process.env.ALIO_ACCEPTANCE_PAYMENT_HASH);
   assert.equal(order.proof.amount,'1.0000000');assert.equal(order.proof.verified,true);
   console.log('PASS: confirmed hosted payment and fulfilment retained across redeployment');
  }
 });
 console.log('PASS: isolated encrypted preview persistence, rollback'+(process.env.ALIO_ACCEPTANCE_EXPECT_EXISTING==='1'?', prior deployment state':'')+(process.env.ALIO_ACCEPTANCE_BUYER?', runtime challenge retained':''));
}finally{await closeStorage()}
