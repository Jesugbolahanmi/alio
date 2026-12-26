import { Keypair,Operation } from '@stellar/stellar-sdk';
import { mkdirSync,writeFileSync } from 'node:fs';
import { market,build } from '../smart/market.mjs';
import { account,submit,get,host,txId } from '../network.mjs';
import { USDC,EURC,NATIVE,sdkAsset,policy,key,identity } from '../payment/assets.mjs';
import { createQuote,buildPayment,preflightPayment,sponsorPayment,verifySettlement,strictReceive } from '../payment/engine.mjs';
const result={at:new Date().toISOString(),network:'testnet',issuerSources:['https://developers.circle.com/stablecoins/usdc-contract-addresses','https://developers.circle.com/stablecoins/eurc-contract-addresses'],liquidity:'A: Pre-existing public SDEX liquidity, not provisioned by Alio in this assignment. Ultimate counterparty ownership is not independently established.',tests:[]};
mkdirSync('evidence/liquidity',{recursive:true});
try{
 const ctx=await market('.alio-engine-live'),buyer=Keypair.random(),b=buyer.publicKey();
 const acquisition=await strictReceive(NATIVE,EURC,'0.1');
 if(!acquisition.length){result.tests.push({name:'Independently issued EURC converted to USDC',status:'blocked',reason:'EURC-to-USDC asks exist, but no executable XLM-to-EURC acquisition path for the disposable buyer. Circle faucet funding is required.'},{name:'USDC plus EURC plus XLM atomically',status:'blocked',reason:'Buyer EURC acquisition unavailable'});throw Error('Independent EURC acquisition is unavailable; no replacement token or artificial liquidity was created')}
 const setup=build(await account(ctx.pub.s),[
  Operation.createAccount({destination:b,startingBalance:'5'}),
  ...[USDC,EURC].map(asset=>Operation.changeTrust({source:b,asset:sdkAsset(asset),limit:'100'})),
  ...[[USDC,'0.1'],[EURC,'0.1']].map(([asset,destAmount])=>Operation.pathPaymentStrictReceive({destination:b,sendAsset:sdkAsset(NATIVE),sendMax:'20',destAsset:sdkAsset(asset),destAmount,path:asset===EURC?acquisition[0].path.map(p=>sdkAsset(identity(p))):[]}))]);
 setup.sign(ctx.sponsor,buyer);await submit(setup);
 for(const scenario of [
  {name:'Independently issued EURC converted to USDC',preferences:{excluded:[key(USDC),'native']}},
  {name:'USDC plus EURC plus XLM atomically',preferences:{order:[key(EURC),'native'],limits:{[key(USDC)]:'0.01',[key(EURC)]:'0.009'}}},
 ]){
  const before=await account(b);
  const q=await createQuote({buyer:b,merchant:ctx.pub.v,sponsor:ctx.pub.s,settlement:USDC,total:'0.03',approved:policy(ctx.pub.i),preferences:scenario.preferences});
  await preflightPayment(q,policy(ctx.pub.i));const tx=buildPayment(q);tx.sign(buyer);const outer=sponsorPayment(q,tx.toXDR(),ctx.sponsor);q.outer=txId(outer);await submit(outer);
  const proof=verifySettlement(q,await get(host+'/transactions/'+q.outer));
  result.tests.push({name:scenario.name,status:'pass',proof,legs:q.legs,startingBalances:before.balances,finalBalances:(await account(b)).balances,explorer:'https://stellar.expert/explorer/testnet/tx/'+proof.hash});console.log('PASS',scenario.name,proof.hash);
 }
}catch(e){result.error=e.message;process.exitCode=1;console.error(e.message)}
writeFileSync('evidence/liquidity/independent-assets.json',JSON.stringify(result,null,2)+'\n');
