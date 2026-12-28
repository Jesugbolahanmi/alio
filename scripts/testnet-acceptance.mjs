// Explicitly gated Testnet-only harness. It never targets a configurable ledger.
// --init is offline. --execute sends approved Testnet payments and must not be
// run until the operator has authorized them and verified the isolated preview.
import assert from 'node:assert/strict';
import {mkdirSync,readFileSync,writeFileSync,renameSync,openSync,closeSync,unlinkSync} from 'node:fs';
import {randomBytes,randomUUID,createHash} from 'node:crypto';
import {Keypair,Networks,TransactionBuilder,StrKey} from '@stellar/stellar-sdk';
import {paymentCommitment,reviewPayment} from '../payment/review.mjs';
import {verifySettlement} from '../payment/engine.mjs';
import {USDC,NATIVE} from '../payment/assets.mjs';
import {raw} from '../smart/planner.mjs';

const dir='.alio-testnet-acceptance',file=dir+'/state.json',lock=dir+'/running.lock';
const args=process.argv.slice(2);
if(args.length===1&&args[0]==='--help'){
 console.log('Use --init to generate an offline disposable buyer. After isolated preview and Testnet funding, --execute --approved-testnet-payments sends at most one submission per saved checkout. See ISOLATED-PREVIEW.md.');
 process.exit(0);
}
mkdirSync(dir,{recursive:true,mode:0o700});
const lockfd=openSync(lock,'wx',0o600);
try{
 if(args.length===1&&args[0]==='--init'){
  const buyer=Keypair.random(),state={version:1,secret:buyer.secret(),token:randomBytes(32).toString('hex'),orders:{USDC:{requestId:randomUUID()},XLM:{requestId:randomUUID()}}};
  writeFileSync(file,JSON.stringify(state),{mode:0o600,flag:'wx'});
  console.log('Created offline disposable Testnet buyer '+buyer.publicKey()+'. Fund with official Testnet faucets before authorized execution.');
 }else{
  assert.deepEqual(args,['--execute','--approved-testnet-payments']);
  const origin=process.env.ALIO_TEST_ORIGIN,commit=process.env.ALIO_EXPECT_COMMIT,merchant=process.env.ALIO_EXPECT_MERCHANT;
  const url=new URL(origin);assert.equal(url.origin,origin);
  if(process.env.ALIO_CI_LOOPBACK==='1'){
   assert.equal(process.env.GITHUB_ACTIONS,'true');assert.equal(process.env.GITHUB_EVENT_NAME,'workflow_dispatch');
   assert.equal(process.env.GITHUB_REF,'refs/heads/ci/checkout-lock-recovery');assert.equal(origin,'http://127.0.0.1:4319');
   assert.equal(process.env.GITHUB_WORKFLOW,'Public regression tests');assert.equal(process.env.ALIO_TESTNET_PAYMENTS_APPROVED,'yes');
  }else{assert.equal(process.env.ALIO_DISPOSABLE_PREVIEW_CONFIRMED,'yes');assert.equal(url.protocol,'https:');assert.ok(url.hostname.endsWith('.vercel.app'))}
  assert.match(commit||'',/^[a-f0-9]{40}$/);assert.ok(StrKey.isValidEd25519PublicKey(merchant));
  const state=JSON.parse(readFileSync(file,'utf8'));assert.equal(state.version,1);const buyer=Keypair.fromSecret(state.secret);
  const save=()=>{writeFileSync(file+'.part',JSON.stringify(state),{mode:0o600});renameSync(file+'.part',file)};
  if(!state.target){state.target={origin,commit,merchant};save()}
  assert.deepEqual(state.target,{origin,commit,merchant});
  const req=async(path,body,signal)=>{const r=await fetch(origin+path,{method:body?'POST':'GET',headers:body?{'content-type':'application/json',origin}:{},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:signal||AbortSignal.timeout(30000)});const v=await r.json();if(!r.ok)throw Error('Preview request failed: '+(v.error||r.status));return v};
  const api=(action,body={},signal)=>req('/api',{action,b:buyer.publicKey(),token:state.token,...body},signal);
  const config=await req('/config');assert.equal(config.network,'testnet');assert.equal(config.storage,'postgresql');assert.equal(config.build.commit,commit);
  const challenge=await api('challenge');await api('connect',{id:challenge.id,signature:Buffer.from(buyer.signMessage(challenge.message)).toString('base64')});
  for(const [currency,amount,asset] of [['USDC','1',USDC],['XLM','1',NATIVE]]){
   const order=state.orders[currency];
   if(!order.checkout){
    const result=await api('demoCheckout',{id:order.requestId,limit:amount,settlement:currency});
    const u=new URL(result.checkoutURL,origin);assert.equal(u.origin,origin);assert.match(u.pathname,/^\/pay\/[a-f0-9-]{36}$/);assert.match(u.hash,/^#[a-f0-9]{64}$/);
    order.checkout={id:u.pathname.split('/').at(-1),checkoutToken:u.hash.slice(1)};save();
   }
   const again=await api('demoCheckout',{id:order.requestId,limit:amount,settlement:currency});
   assert.equal(again.checkoutURL,'/pay/'+order.checkout.id+'#'+order.checkout.checkoutToken);
   const terms=order.checkout,info=()=>api('checkoutInfo',terms);
   let current=await info();assert.equal(current.merchant,merchant);assert.equal(raw(current.amount),raw(amount));assert.deepEqual(current.settlement,asset);
   if(current.status!=='SETTLED'&&!order.signed){
    assert.ok(['CREATED','QUOTED','EXPIRED','FAILED'].includes(current.status),'Existing payment requires recovery');
    const q=await api('checkoutQuote',terms);assert.equal(q.network,'testnet');assert.equal(q.buyer,buyer.publicKey());assert.equal(q.merchant,merchant);assert.equal(raw(q.amount),raw(amount));assert.deepEqual(q.settlement,asset);
    assert.equal(q.legs.length,1,'Fund the selected settlement asset directly with official faucet assets');
    assert.deepEqual(q.legs[0].asset,asset);assert.equal(raw(q.legs[0].out),raw(amount));
    const tx=TransactionBuilder.fromXDR(q.xdr,Networks.TESTNET);reviewPayment(q,tx,createHash('sha256').update(paymentCommitment(q)).digest());tx.sign(buyer);
    order.quote=q;order.signed=true;save(); // Save before the one and only submission attempt.
    try{
     const signal=process.env.ALIO_SIMULATE_LOST_RESPONSE==='1'?AbortSignal.timeout(500):undefined;
     await api('checkoutSubmit',{...terms,signedXdr:tx.toXDR()},signal);
    }catch(e){if(['AbortError','TimeoutError'].includes(e.name)){state.interruptedResponse=true;save()}console.log(currency+': response uncertain; checking the existing payment only.');}
   }
   for(let n=0;n<12;n++){current=await info();if(current.status==='SETTLED')break;await new Promise(r=>setTimeout(r,2000))}
   assert.equal(current.status,'SETTLED','Payment remains unresolved; do not submit it again');
   assert.ok(order.quote,'Saved original quote required for independent ledger verification');
   const p=current.proof;assert.equal(p.verified,true);assert.equal(p.settled,true);assert.equal(p.buyer,buyer.publicKey());assert.equal(p.merchant,merchant);assert.equal(raw(p.amount),raw(amount));assert.deepEqual(p.settlement,asset);
   const ledger=await fetch('https://horizon-testnet.stellar.org/transactions/'+p.hash,{signal:AbortSignal.timeout(15000),redirect:'error'});assert.ok(ledger.ok);
   const verified=verifySettlement({...order.quote,outer:p.hash},await ledger.json());assert.equal(verified.hash,p.hash);order.verifiedHash=p.hash;save();
   console.log(currency+' Testnet settlement independently verified: '+p.hash);
  }
  // A fresh buyer has only the two approved payment transactions. Ignore its
  // faucet creation and trustline setup, but reject any extra buyer payments.
  const h=await fetch('https://horizon-testnet.stellar.org/accounts/'+buyer.publicKey()+'/transactions?order=asc&limit=200',{signal:AbortSignal.timeout(15000),redirect:'error'});
  assert.ok(h.ok);const rows=(await h.json())._embedded.records;assert.ok(rows.length<200,'Transaction history exceeds audit bound');
  const payments=[];
  for(const row of rows){if(!row.successful)continue;const envelope=TransactionBuilder.fromXDR(row.envelope_xdr,Networks.TESTNET),inner=envelope.innerTransaction||envelope;
   if(inner.source===buyer.publicKey()&&inner.operations.some(op=>['payment','pathPaymentStrictReceive','pathPaymentStrictSend'].includes(op.type)))payments.push(row.hash);
  }
  assert.deepEqual([...payments].sort(),[state.orders.USDC.verifiedHash,state.orders.XLM.verifiedHash].sort(),'Unexpected or duplicate buyer payment');
  if(process.env.ALIO_SIMULATE_LOST_RESPONSE==='1')assert.equal(state.interruptedResponse,true,'No response was interrupted; recovery acceptance remains incomplete');
  console.log('PASS: exactly two buyer payment transactions; one per checkout');
 }
}finally{closeSync(lockfd);unlinkSync(lock)}
