// Real Testnet execution. Controlled liquidity is explicitly Class C.
import assert from 'node:assert/strict';
import {mkdirSync,writeFileSync} from 'node:fs';
import {Keypair,Asset,Operation} from '@stellar/stellar-sdk';
import {market,build,assets} from '../smart/market.mjs';
import {account,get,host,submit,txId} from '../network.mjs';
import {createQuote,buildPayment,preflightPayment,sponsorPayment,verifySettlement} from '../payment/engine.mjs';
import {policy,USDC,NATIVE,key} from '../payment/assets.mjs';
import {raw,fmt} from '../smart/planner.mjs';
import {readState} from '../smart/storage.mjs';
const output='evidence/phase-2/stabilization/live-routing';mkdirSync(output,{recursive:true});
const report={network:'Stellar Testnet',at:new Date().toISOString(),checks:[],classification:'HOP and INK are controlled Alio-issued assets (Class C). Public XLM/USDC pool counterparty ownership remains unknown (Class U).'};
const save=()=>writeFileSync(output+'/results.json',JSON.stringify(report,null,2));
function pass(name,detail){report.checks.push({name,status:'pass',...detail});save();console.log('PASS '+name)}
try{
 const ctx=await market('.alio-engine-live'),a=assets(ctx.pub.i),buyer=Keypair.random(),b=buyer.publicKey(),hop=new Asset('HOP',ctx.pub.i);
 writeFileSync('.alio-stabilization-route-buyer.json',JSON.stringify({secret:buyer.secret()}),{mode:0o600});
 const HOP={type:'credit_alphanum4',code:'HOP',issuer:ctx.pub.i},INK={type:'credit_alphanum4',code:'INK',issuer:ctx.pub.i},approved=[...policy(ctx.pub.i),HOP];
 const maker=await account(ctx.pub.m),ops=[Operation.createAccount({destination:b,startingBalance:'5'}),...[a.USDC,a.INK,hop].map(asset=>Operation.changeTrust({source:b,asset,limit:'10'})),Operation.pathPaymentStrictReceive({destination:b,sendAsset:Asset.native(),sendMax:'5',destAsset:a.USDC,destAmount:'0.5',path:[]}),Operation.payment({source:ctx.pub.i,destination:b,asset:a.INK,amount:'0.5'}),Operation.payment({source:ctx.pub.i,destination:b,asset:hop,amount:'0.2'})];
 if(!maker.balances.some(x=>x.asset_code==='HOP'&&x.asset_issuer===ctx.pub.i))ops.push(Operation.changeTrust({source:ctx.pub.m,asset:hop,limit:'10'}));
 ops.push(Operation.payment({source:ctx.pub.i,destination:ctx.pub.m,asset:a.INK,amount:'1'}));
 ops.push(Operation.manageSellOffer({source:ctx.pub.m,selling:a.INK,buying:hop,amount:'0.2',price:'1',offerId:'0'}));
 const makerKey=Keypair.fromSecret((await readState('.alio-engine-live/keys.json'))[2]);
 const setup=build(await account(ctx.pub.s),ops);setup.sign(ctx.sponsor,ctx.issuer,makerKey,buyer);
 report.buyer=b;report.setupHash=txId(setup);save();await submit(setup);
 const cases=[
  {name:'direct USDC',preferences:{excluded:['native',key(INK),key(HOP)]}},
  {name:'native pool conversion',preferences:{excluded:[key(USDC),key(INK),key(HOP)]}},
  {name:'three-source exact settlement',preferences:{excluded:[key(HOP)],order:[key(INK),'native'],limits:{[key(USDC)]:'0.01',[key(INK)]:'0.01'}}},
  {name:'multi-hop HOP through INK',preferences:{excluded:[key(USDC),key(INK),'native']}}
 ];
 for(const c of cases){
  const before=await account(ctx.pub.v),q=await createQuote({buyer:b,merchant:ctx.pub.v,sponsor:ctx.pub.s,settlement:USDC,total:'0.03',approved,preferences:c.preferences,slippageBps:0});
  if(c.name.includes('three-source'))assert.equal(q.legs.length,3);
  if(c.name.includes('multi-hop'))assert(q.legs.some(l=>l.path.length>0));
  await preflightPayment(q,approved);const tx=buildPayment(q);tx.sign(buyer);const outer=sponsorPayment(q,tx.toXDR(),ctx.sponsor);q.outer=txId(outer);await submit(outer);
  const proof=verifySettlement(q,await get(host+'/transactions/'+q.outer)),after=await account(ctx.pub.v);
  const balance=account=>raw(account.balances.find(l=>l.asset_code==='USDC'&&l.asset_issuer===USDC.issuer).balance);
  assert.equal(balance(after)-balance(before),raw('0.03'));pass(c.name,{hash:proof.hash,proof});
 }
 const q=await createQuote({buyer:b,merchant:ctx.pub.v,sponsor:ctx.pub.s,settlement:USDC,total:'0.01',approved,preferences:{excluded:[key(USDC),key(INK),'native']},slippageBps:0});
 const offers=(await get(host+'/accounts/'+ctx.pub.m+'/offers?limit=200'))._embedded.records.filter(o=>o.selling.asset_code==='INK'&&o.selling.asset_issuer===ctx.pub.i&&o.buying.asset_code==='HOP'&&o.buying.asset_issuer===ctx.pub.i);assert(offers.length);
 const cancel=build(await account(ctx.pub.m),offers.map(o=>Operation.manageSellOffer({selling:a.INK,buying:hop,amount:'0',price:'1',offerId:o.id})));cancel.sign(makerKey);await submit(cancel);
 await assert.rejects(preflightPayment(q,approved),/unavailable|maximum|Requote/);pass('Changed market route refused before submission',{unsignedHash:q.hash,liquidityRemoval:txId(cancel),submitted:false});
 report.status='pass';save();
}catch(e){report.status='fail';report.error=e.message;save();console.error('FAIL '+e.message);process.exitCode=1}
