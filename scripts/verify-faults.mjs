// Actual Testnet settlement with explicitly injected application faults.
// No fabricated receipts, balances or provider results are used.
import { readFileSync,writeFileSync,renameSync,mkdirSync } from 'node:fs';
import { Keypair,Operation } from '@stellar/stellar-sdk';
import { market,build,assets } from '../smart/market.mjs';
import { account,submit,txId,hash } from '../network.mjs';
import { createIntent,quoteIntent,submitIntent } from '../payment/intents.mjs';
import { buildPayment } from '../payment/engine.mjs';
import { locked,readState } from '../smart/storage.mjs';
import { reconcile } from '../smart/reconcile.mjs';
import { verify } from '../smart/engine.mjs';

const out='evidence/recovery';mkdirSync(out,{recursive:true});const result={at:new Date().toISOString(),network:'testnet',tests:[]};
try{
 const ctx=await market('.alio-engine-live'),buyer=Keypair.random(),b=buyer.publicKey(),a=assets(ctx.pub.i);
 const setup=build(await account(ctx.pub.s),[Operation.createAccount({destination:b,startingBalance:'3'}),Operation.changeTrust({source:b,asset:a.USDC,limit:'100'}),Operation.pathPaymentStrictReceive({destination:b,sendAsset:a.XLM,sendMax:'20',destAsset:a.USDC,destAmount:'0.1',path:[]})]);setup.sign(ctx.sponsor,buyer);await submit(setup);
 await locked(async()=>{
  const created=await createIntent({id:'fault-example',name:'Fault example',destination:ctx.pub.v},{amount:'0.03',orderReference:'lost-response-'+Date.now(),description:'Transport fault verification',idempotencyKey:'lost-response-'+Date.now()});
  const i=await readState('.alio-market/intents/'+created.intent.id+'.json');const q=await quoteIntent(i,b,ctx),tx=buildPayment(q);tx.sign(buyer);
  let sends=0;
  const recovered=await submitIntent(i,tx.toXDR(),ctx,async outer=>{sends++;await submit(outer);throw Error('Injected loss of application submission response after actual ledger settlement')});
  if(recovered.status!=='SETTLED'||sends!==1)throw Error('Lost-response reconciliation failed');
  result.tests.push({name:'Lost submission response',status:'pass',classification:'Real Testnet payment; application transport response deliberately failed after network success',submissions:sends,proof:recovered.proof});
 });
 const publicOrder=JSON.parse(readFileSync('evidence/marketplace-checkout/public-order.json','utf8'));
 const original=await readState('.alio-market/'+publicOrder.b+'.json');const order=original.orders.find(x=>x.o.sku==='pride-and-prejudice');
 if(!order)throw Error('Actual paid store order is required');
 const bundle='private/products/pride-and-prejudice.zip',backup='.alio-fault-bundle.zip';
 renameSync(bundle,backup);
 let recovered;
 try{
  const st={pub:original.pub,b:original.b,status:'pending',orders:[],active:{hash:order.o.outer,signed:order.r.envelope_xdr,o:order.o}};
  await reconcile(st,'.alio-fault-order.json');
  if(st.orders.length!==1||st.orders[0].fulfilment!=='delivery_pending')throw Error('Paid order was not retained during delivery failure');
  recovered=st.orders[0];
 }finally{renameSync(backup,bundle)}
 const bytes=verify(recovered.o,recovered.r);
 if(hash(bytes)!==recovered.o.digest)throw Error('Recovered product digest did not match');
 result.tests.push({name:'Paid product unavailable then restored',status:'pass',classification:'Existing actual settled Testnet receipt; local original bundle temporarily removed and restored in finally',hash:order.o.outer,paidStatusRetained:true,deliveryPendingRecorded:true,redownloadDigest:hash(bytes),newPaymentSubmissions:0});
}catch(e){result.error=e.message;console.error(e.message);process.exitCode=1}
writeFileSync(out+'/fault-results.json',JSON.stringify(result,null,2)+'\n');for(const t of result.tests)console.log('PASS',t.name);
