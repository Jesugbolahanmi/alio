// Explicit, isolated, disposable Stellar TESTNET acceptance. No real funds.
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import { Keypair,Operation,TransactionBuilder,Networks } from '@stellar/stellar-sdk';
import {mkdirSync,writeFileSync} from 'node:fs';
import assert from 'node:assert/strict';
import {build} from '../smart/market.mjs';
import {account,network,submit,pause,get,host} from '../network.mjs';
import {EURC,USDC,NATIVE,sdkAsset,key,identity} from '../payment/assets.mjs';
import {strictReceive} from '../payment/engine.mjs';
import {raw,fmt} from '../smart/planner.mjs';
const origin='http://127.0.0.1:4329',out=process.env.ALIO_TEST_OUTPUT||'/tmp/alio-open-api-live.json';
const report={at:new Date().toISOString(),network:'testnet',scope:'Isolated local full HTTP entry point; disposable accounts; no production changes',tests:[]};
let server;
try{
 await network();
 const sponsor=Keypair.random(),seller=Keypair.random(),buyer=Keypair.random(),merchant=Keypair.random();
 const f=await fetch('https://friendbot.stellar.org/?addr='+sponsor.publicKey(),{signal:AbortSignal.timeout(65000)});if(!f.ok)throw Error('Friendbot unavailable');
 await account(sponsor.publicKey());
 const setup=build(await account(sponsor.publicKey()),[...[[seller,'3'],[buyer,'100'],[merchant,'3']].map(([k,startingBalance])=>Operation.createAccount({destination:k.publicKey(),startingBalance})),...[buyer,merchant].map(k=>Operation.changeTrust({source:k.publicKey(),asset:sdkAsset(USDC),limit:'100'})),Operation.changeTrust({source:buyer.publicKey(),asset:sdkAsset(EURC),limit:'100'})]);
 setup.sign(sponsor,buyer,merchant);await submit(setup);
 // Fund the buyer's EURC from existing public liquidity, never seed a route.
 const acquisition=await strictReceive(NATIVE,EURC,'0.005');
 assert(acquisition.length,'EURC liquidity unavailable');
 const p=acquisition.find(p=>p.path.every(a=>[key(NATIVE),key(USDC),key(EURC)].includes(key(identity(a)))));
 assert(p,'No approved EURC acquisition route');
 const t=build(await account(buyer.publicKey()),[Operation.pathPaymentStrictReceive({destination:buyer.publicKey(),sendAsset:sdkAsset(NATIVE),sendMax:fmt(raw(p.source_amount)*102n/100n+1n),destAsset:sdkAsset(EURC),destAmount:'0.005',path:p.path.map(a=>sdkAsset(identity(a)))})],100);t.sign(buyer);await submit(t);
 mkdirSync('.alio-market',{mode:0o700,recursive:true});writeFileSync('.alio-market/keys.json',JSON.stringify({version:2,sponsor:sponsor.secret(),seller:seller.secret()}),{mode:0o600});
 server=spawn(process.execPath,['smart/server.mjs'],{env:{...process.env,PORT:'4329',ALIO_ORIGIN:origin,ALIO_SELF_SERVICE_TESTNET:'1',ALIO_MERCHANTS:'[]',ALIO_DATABASE_URL:'',ALIO_STORAGE_KEY:'',NODE_ENV:'test'},stdio:'ignore'});
 for(let n=0;n<60;n++){try{if((await fetch(origin+'/config')).ok)break}catch{}await pause(200)}
 const assets=await (await fetch(origin+'/api/v1/assets')).json();assert.equal(assets.selfService,true);assert.equal(assets.assets.length,3);
 const spec=await (await fetch(origin+'/api/v1/openapi.json')).json();assert.equal(spec.openapi,'3.1.0');
 async function api(path,method='GET',body,creds,idem){
  const r=await fetch(origin+'/api/v1'+path,{method,headers:{...(body?{'Content-Type':'application/json'}:{}),...(creds?{'X-Alio-Merchant':creds.merchantId,Authorization:'Bearer '+creds.merchantToken}:{}),...(idem?{'Idempotency-Key':idem}:{})},...(body?{body:JSON.stringify(body)}:{})});const data=await r.json();if(!r.ok)throw Error(path+' '+r.status+': '+data.error);return data;
 }
 const capFor=async a=>{const routes=await strictReceive(a,USDC,'0.65');const r=routes.find(x=>x.path.length===0);assert(r,'Direct acquisition route missing');return fmt(raw(r.source_amount)*102n/100n+1n)};
 const preferences={order:[key(EURC),'native'],limits:{[key(EURC)]:await capFor(EURC),native:await capFor(NATIVE)}};
 const prior=await account(buyer.publicKey());assert.equal(prior.balances.find(l=>l.asset_code==='USDC').balance,'0.0000000');
 const publicQuote=await api('/quotes','POST',{buyer:buyer.publicKey(),settlement:key(USDC),amount:'1',preferences});assert.equal(publicQuote.indicative,true);assert.equal(publicQuote.legs.length,2);assert(!publicQuote.xdr);report.tests.push('Public zero-USDC two-asset quote; no executable envelope');
 const terms={destination:merchant.publicKey(),name:'Disposable acceptance merchant',settlement:key(USDC)};
 const challenge=await api('/merchants/challenge','POST',terms);
 const creds=await api('/merchants/register','POST',{...terms,id:challenge.id,signature:Buffer.from(merchant.signMessage(challenge.message)).toString('base64')});assert.equal(creds.destination,merchant.publicKey());report.tests.push('Signed merchant wallet enrollment and private API token');
 const ref=randomUUID(),body={amount:'1',orderReference:ref,description:'Open API test'};
 const created=await api('/payment-intents','POST',body,creds,ref);
 const repeat=await api('/payment-intents','POST',body,creds,ref);assert.equal(repeat.intent.id,created.intent.id);
 const route='/payment-intents/'+created.intent.id;
 const quoted=await api(route+'/quote','POST',{buyer:buyer.publicKey(),preferences},creds);assert.equal(quoted.legs.length,2);
 const tx=TransactionBuilder.fromXDR(quoted.xdr,Networks.TESTNET);tx.sign(buyer);
 const paid=await api(route+'/submit','POST',{signedXdr:tx.toXDR()},creds);assert.equal(paid.status,'SETTLED');
 const proof=await api(route+'/receipt','GET',undefined,creds);assert(proof.verified&&proof.settled);assert.equal(proof.amount,'1.0000000');
 const duplicate=await api(route+'/submit','POST',{signedXdr:tx.toXDR()},creds);assert.equal(duplicate.proof.hash,proof.hash);
 const final=await account(merchant.publicKey());assert.equal(final.balances.find(a=>a.asset_code==='USDC').balance,'1.0000000');
 const publicTx=await get(host+'/transactions/'+proof.hash);assert(publicTx.successful);assert.equal(publicTx.operation_count,2);
 const fulfil=await api(route+'/fulfil','POST',{reference:'verified-demo-delivery'},creds);assert.equal(fulfil.fulfilment,'FULFILLED');
 report.proof=proof;report.publicQuote=publicQuote;report.tests.push('Authenticated checkout, atomic ledger settlement, independent balance and ledger verification, idempotent retry, separate fulfillment acknowledgement');
 console.log('PASS public quote, enrollment, merchant HTTP settlement, receipt and fulfilment',proof.hash);
}catch(e){report.error=e.message;console.error(e.message);process.exitCode=1}
finally{server?.kill();writeFileSync(out,JSON.stringify(report,null,2)+'\n')}
