// Dedicated ephemeral Testnet signer. No wallet secret is requested, stored or logged.
import fs from 'node:fs';import assert from 'node:assert/strict';
import {randomBytes,createHash} from 'node:crypto';
import {Keypair,Asset,Operation,TransactionBuilder,Networks} from '@stellar/stellar-sdk';
import {market,build} from '../smart/market.mjs';
import {account,submit,txId,host} from '../network.mjs';
import {raw} from '../smart/planner.mjs';
const origin=process.env.ALIO_TEST_ORIGIN||'http://127.0.0.1:4319',label=process.env.ALIO_PRICING_LABEL||'local';
assert(/^[a-z0-9-]+$/.test(label));const privateFile='.alio-pricing-test-'+label+'.json';assert(!fs.existsSync(privateFile),'Existing attempt must be reviewed; never blindly repeat a payment');
const buyer=Keypair.random(),token=randomBytes(32).toString('hex'),b=buyer.publicKey();
const extra=process.env.ALIO_PREVIEW_ACCESS_FILE?{'x-vercel-protection-bypass':JSON.parse(fs.readFileSync(process.env.ALIO_PREVIEW_ACCESS_FILE)).secret}:{};
const out='evidence/phase-2/pricing-polish/'+label;fs.mkdirSync(out,{recursive:true});
const report={origin,at:new Date().toISOString(),network:'stellar:testnet',signer:'Dedicated ephemeral automated signer; no private key stored; not a Freighter acceptance',checks:[],payments:[],liquidity:'INK is Alio-issued controlled demo credit at the existing controlled 1:1 offer. XLM route operators/funding unknown (Class U). No external liquidity modified.'};
const journal={buyer:b,token,status:'SETUP'};const save=()=>fs.writeFileSync(privateFile,JSON.stringify(journal),{mode:0o600});save();
async function request(body){const r=await fetch(origin+'/api',{method:'POST',headers:{...extra,Origin:origin,'Content-Type':'application/json'},body:JSON.stringify({...body,b,token}),signal:AbortSignal.timeout(150000)});const bytes=Buffer.from(await r.arrayBuffer());let value;try{value=JSON.parse(bytes)}catch{}return {status:r.status,value,bytes}}
async function api(action,body={}){const r=await request({action,...body});assert.equal(r.status,200,r.value?.error||action);return r.value}
const pass=name=>{report.checks.push({name,status:'pass'});console.log('PASS '+name)};
async function purchase(sku,preferences={},limit='0'){
 const q=await api('quote',{sku,limit,preferences});assert.equal(q.payment.purchase.sku,sku);
 if(sku==='focus'){assert.equal(q.payment.amount,'1.0000000');assert.equal(q.payment.legs.length,2);assert.deepEqual(q.payment.legs.map(l=>l.asset.code).sort(),['INK','XLM']);assert(q.payment.legs.every(l=>raw(l.max)<=raw(l.asset.code==='INK'?'0.4':'0.37')));report.zeroQuote={amount:q.payment.amount,legs:q.payment.legs,liquidityDisclosure:q.payment.liquidityDisclosure};}
 const tx=TransactionBuilder.fromXDR(q.xdr,Networks.TESTNET);journal.status='SUBMITTED_DO_NOT_REPEAT';journal.sku=sku;journal.innerHash=q.hash;save();
 let state=await api('sign',{id:q.hash,signature:Buffer.from(buyer.sign(tx.hash())).toString('base64')});
 for(let n=0;n<8&&!state.orders.some(o=>o.sku===sku);n++){await new Promise(r=>setTimeout(r,1500));state=await api('status');}
 const order=state.orders.find(o=>o.sku===sku);assert(order,'Payment requires reconciliation; never repeat');assert.equal(raw(order.amount),raw(q.payment.amount));
 const receipt=await api('paymentDetails',{id:order.paymentId});assert(receipt.proof.verified&&receipt.proof.settled);assert.equal(raw(receipt.amount),raw(q.payment.amount));
 const horizon=await fetch(host+'/transactions/'+order.hash).then(r=>r.json());assert.equal(horizon.successful,true);assert.equal(horizon.hash,receipt.proof.hash);
 const ticket=await api('downloadTicket',{sku});const downloaded=await request({action:'download',sku,downloadToken:ticket.token});assert.equal(downloaded.status,200);assert.equal(createHash('sha256').update(downloaded.bytes).digest('hex'),q.digest);
 const replay=await request({action:'sign',id:q.hash,signature:Buffer.from(buyer.sign(tx.hash())).toString('base64')});assert.equal(replay.status,409);
 const denied=await request({action:'download',sku,downloadToken:ticket.token});assert.equal(denied.status,409);
 journal.status='DELIVERED';journal.hash=order.hash;save();report.payments.push({sku,amount:order.amount,hash:order.hash,ledger:order.ledger,proof:receipt.proof,digest:q.digest});pass('Actual '+order.amount+' USDC settlement, protected delivery and replay refusal: '+sku);
}
try{
 const ctx=await market('.alio-market');
 const setup=await api('setup'),tx=TransactionBuilder.fromXDR(setup.xdr,Networks.TESTNET);let state=await api('sign',{id:setup.id,signature:Buffer.from(buyer.sign(tx.hash())).toString('base64')});assert.equal(state.status,'ready');
 const usd=new Asset('USDC','GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
 // Remove only this ephemeral account's starter USDC, and fund its XLM. Both
 // operations are explicit test setup, distinct from the subsequent purchase.
 const setupZero=build(await account(ctx.pub.s),[Operation.payment({destination:b,asset:Asset.native(),amount:'3'}),Operation.payment({source:b,destination:ctx.pub.v,asset:usd,amount:'0.6'})],100);setupZero.sign(ctx.sponsor,buyer);await submit(setupZero);report.zeroSetupHash=txId(setupZero);
 const balances=await api('balances');report.startingBalances=balances.discovered;const ink=balances.discovered.find(r=>r.asset.code==='INK');assert(ink);assert.equal(raw(balances.discovered.find(r=>r.asset.code==='USDC').balance),0n);assert.equal(raw(ink.balance),raw('0.4'));
 const preferences={excluded:['credit_alphanum4:USDC:'+usd.issuer],limits:{native:'0.37'},order:['native','credit_alphanum4:INK:'+ink.asset.issuer]};
 for(const only of ['native','credit_alphanum4:INK:'+ink.asset.issuer]){
  const r=await request({action:'quote',sku:'focus',limit:'0.4',preferences:{...preferences,excluded:[...preferences.excluded,...(only==='native'?['credit_alphanum4:INK:'+ink.asset.issuer]:['native'])]}});assert.equal(r.status,409);
 }pass('Zero USDC; neither capped non-USDC source can fund the product alone');
 for(const field of ['price','amount','total','unit']){const r=await request({action:'quote',sku:'qr-studio',limit:'0',[field]:'1'});assert.equal(r.status,409);}pass('Client-supplied Store price fields refused');
 await purchase('focus',preferences,'0.4');
 if(process.env.ALIO_PRICING_ALL_TIERS==='1'){
  const funding=build(await account(ctx.pub.s),[Operation.pathPaymentStrictReceive({destination:b,sendAsset:Asset.native(),sendMax:'20',destAsset:usd,destAmount:'12',path:[]})],100);funding.sign(ctx.sponsor);await submit(funding);report.tierFundingHash=txId(funding);
  for(const sku of ['signal','invoice','qr-studio'])await purchase(sku,{excluded:['native','credit_alphanum4:INK:'+ink.asset.issuer]});
 }
 const restored=await api('status');assert.equal(restored.orders.length,report.payments.length);pass('Fresh status request restores unique orders and original paid amounts');report.status='pass';
}catch(e){report.status='fail';report.error=e.message;process.exitCode=1;}finally{report.completedAt=new Date().toISOString();fs.writeFileSync(out+'/live.json',JSON.stringify(report,null,2));console.log(JSON.stringify({status:report.status,payments:report.payments.map(p=>({sku:p.sku,amount:p.amount,hash:p.hash})),error:report.error}));}
