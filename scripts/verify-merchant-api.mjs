import { spawn } from 'node:child_process';
import { randomBytes,createHash,randomUUID } from 'node:crypto';
import { Keypair,Operation,TransactionBuilder,Networks } from '@stellar/stellar-sdk';
import { mkdirSync,writeFileSync } from 'node:fs';
import { market,build,assets } from '../smart/market.mjs';
import { account,submit,pause } from '../network.mjs';
import { raw,fmt } from '../smart/planner.mjs';
const output=process.env.ALIO_TEST_OUTPUT||'evidence/merchant';mkdirSync(output,{recursive:true});
const report={at:new Date().toISOString(),origin:'http://127.0.0.1:4319',network:'testnet',tests:[]};
let server;
try{
 const ctx=await market('.alio-engine-live'),buyer=Keypair.random(),merchant=Keypair.random(),a=assets(ctx.pub.i);
 const setup=build(await account(ctx.pub.s),[
  ...[buyer,merchant].map(k=>Operation.createAccount({destination:k.publicKey(),startingBalance:'3'})),
  ...[buyer,merchant].map(k=>Operation.changeTrust({source:k.publicKey(),asset:a.USDC,limit:'100'})),
  Operation.pathPaymentStrictReceive({destination:buyer.publicKey(),sendAsset:a.XLM,sendMax:'20',destAsset:a.USDC,destAmount:'0.1',path:[]})]);
 setup.sign(ctx.sponsor,buyer,merchant);await submit(setup);
 const token=randomBytes(32).toString('hex'),tokenHash=createHash('sha256').update(token).digest('hex');
 server=spawn(process.execPath,['smart/server.mjs'],{env:{...process.env,ALIO_MERCHANTS:JSON.stringify([{id:'api-example',name:'API example merchant',destination:merchant.publicKey(),tokenHash},{id:'other-merchant',name:'Another merchant',destination:merchant.publicKey(),tokenHash}])},stdio:'ignore'});
 for(let n=0;n<50;n++){try{if((await fetch(report.origin+'/config')).ok)break}catch{}await pause(200)}
 async function api(path,method='GET',body,merchantId='api-example',idem){
  const r=await fetch(report.origin+'/api/v1/payment-intents'+path,{method,headers:{'Content-Type':'application/json','X-Alio-Merchant':merchantId,Authorization:'Bearer '+token,...(idem?{'Idempotency-Key':idem}:{})},...(body?{body:JSON.stringify(body)}:{})});
  const value=await r.json();return {code:r.status,value};
 }
 const reference=randomUUID(),request={amount:'0.03',orderReference:reference,description:'Independent merchant resource'};
 const created=await api('','POST',request,'api-example',reference);if(created.code!==200)throw Error(created.value.error);
 const repeated=await api('','POST',request,'api-example',reference);if(repeated.value.intent.id!==created.value.intent.id)throw Error('Idempotent API failed');
 const id=created.value.intent.id;
 writeFileSync('.alio-merchant-link.json',JSON.stringify({url:created.value.checkoutURL}),{mode:0o600});
 const quoted=await api('/'+id+'/quote','POST',{buyer:buyer.publicKey()});if(quoted.code!==200)throw Error(quoted.value.error);
 const tx=TransactionBuilder.fromXDR(quoted.value.xdr,Networks.TESTNET);tx.sign(buyer);
 const paid=await api('/'+id+'/submit','POST',{signedXdr:tx.toXDR()});if(paid.value.status!=='SETTLED')throw Error(paid.value.error||'API payment not settled');
 const receipt=await api('/'+id+'/receipt');if(!receipt.value.verified)throw Error('Receipt not verified');
 const outsider=await api('/'+id+'/status','GET',undefined,'other-merchant');if(outsider.code!==409)throw Error('Merchant isolation failed');
 const duplicate=await api('/'+id+'/submit','POST',{signedXdr:tx.toXDR()});if(duplicate.value.proof.hash!==receipt.value.hash)throw Error('Duplicate API submission mismatch');
 const fulfilled=await api('/'+id+'/fulfil','POST',{reference:'example-resource-v1'});if(fulfilled.value.fulfilment!=='FULFILLED')throw Error('Fulfilment acknowledgement failed');
 report.proof=receipt.value;report.tests=[{name:'Merchant API idempotent create',status:'pass'},{name:'Live quote, signing, submission and exact merchant settlement through HTTP',status:'pass'},{name:'Merchant receipt access isolation',status:'pass'},{name:'Duplicate HTTP submit returns original settlement',status:'pass'},{name:'Separate merchant fulfilment acknowledgement',status:'pass'}];
  const parallel=[];
  for(let n=0;n<2;n++){
   const ref=randomUUID(),created=await api('','POST',{...request,orderReference:ref},'api-example',ref);
   const q=await api('/'+created.value.intent.id+'/quote','POST',{buyer:buyer.publicKey()});
   if(q.code!==200)throw Error(q.value.error);
   const tx=TransactionBuilder.fromXDR(q.value.xdr,Networks.TESTNET);tx.sign(buyer);
   parallel.push({id:created.value.intent.id,signed:tx.toXDR()});
  }
  const before=await account(merchant.publicKey());
  const attempted=await Promise.all(parallel.map(p=>api('/'+p.id+'/submit','POST',{signedXdr:p.signed})));
  const after=await account(merchant.publicKey());
  const balance=x=>x.balances.find(l=>l.asset_code==='USDC'&&l.asset_issuer===a.USDC.issuer).balance;
  if(attempted.filter(r=>r.code===200&&r.value.status==='SETTLED').length!==1||attempted.filter(r=>r.code===409).length!==1||raw(balance(after))-raw(balance(before))!==raw('0.03'))throw Error('Concurrent checkout sequence safety failed');
  report.tests.push({name:'Concurrent checkouts using one buyer sequence',status:'pass',settled:1,rejected:1,merchantReceived:fmt(raw(balance(after))-raw(balance(before))),hash:attempted.find(r=>r.code===200).value.proof.hash});
 console.log('PASS merchant HTTP journey',receipt.value.hash);
 // Keep the server alive briefly for a subsequent screenshot capture.
 await pause(20000);
}catch(e){report.error=e.message;console.error(e.message);process.exitCode=1}
finally{server?.kill();writeFileSync(output+'/http-results.json',JSON.stringify(report,null,2)+'\n')}
