// Add only Testnet funds to the automation wallet selected by the browser test.
import {Operation} from '@stellar/stellar-sdk';
import {market,build,assets} from '../smart/market.mjs';
import {account,submit,txId} from '../network.mjs';
import {strictReceive} from '../payment/engine.mjs';
import {NATIVE,USDC} from '../payment/assets.mjs';
import {raw,fmt} from '../smart/planner.mjs';
import {writeFileSync,mkdirSync} from 'node:fs';
const buyer=process.argv[2];if(!/^G[A-Z2-7]{55}$/.test(buyer))throw Error('Valid automation public account required');
const ctx=await market('.alio-market'),a=assets(ctx.pub.i),before=await account(buyer);
const usd=before.balances.find(x=>x.asset_code==='USDC'&&x.asset_issuer===a.USDC.issuer),ink=before.balances.find(x=>x.asset_code==='INK'&&x.asset_issuer===ctx.pub.i);
const native=before.balances.find(x=>x.asset_type==='native');
const ops=[];
if(raw(usd.balance)<raw('3'))ops.push(Operation.pathPaymentStrictReceive({source:ctx.pub.s,destination:buyer,sendAsset:a.XLM,sendMax:'1000',destAsset:a.USDC,destAmount:fmt(raw('3')-raw(usd.balance)),path:[]}));
if(raw(ink.balance)<raw('7'))ops.push(Operation.payment({source:ctx.pub.i,destination:buyer,asset:a.INK,amount:fmt(raw('7')-raw(ink.balance))}));
// Replenish only our own controlled INK market, and record the setup separately.
const maker=await account(ctx.pub.m);const liquid=maker.balances.find(x=>x.asset_code==='USDC'&&x.asset_issuer===a.USDC.issuer);
const offers=await (await fetch('https://horizon-testnet.stellar.org/accounts/'+ctx.pub.m+'/offers?limit=200')).json();
const offer=offers._embedded.records.find(o=>o.selling.asset_code==='USDC'&&o.buying.asset_code==='INK'&&o.buying.asset_issuer===ctx.pub.i);
if(raw(liquid.balance)<raw('10'))ops.push(Operation.pathPaymentStrictReceive({destination:ctx.pub.m,sendAsset:a.XLM,sendMax:'1000',destAsset:a.USDC,destAmount:fmt(raw('10')-raw(liquid.balance)),path:[]}));
ops.push(Operation.manageSellOffer({source:ctx.pub.m,selling:a.USDC,buying:a.INK,amount:'10',price:'1',offerId:offer?.id||'0'}));
if(ops.length){const tx=build(await account(ctx.pub.s),ops);tx.sign(ctx.sponsor,ctx.issuer,ctx.maker);await submit(tx);console.log('Testnet setup',txId(tx))}
const after=await account(buyer);mkdirSync('evidence/restructuring',{recursive:true});writeFileSync('evidence/restructuring/flagship-funding.json',JSON.stringify({at:new Date().toISOString(),network:'testnet',buyer,merchant:ctx.pub.v,sponsor:ctx.pub.s,before:before.balances,after:after.balances,scenario:'3 USDC + 7 Alio INK; zero XLM. Neither balance covers 10 USDC alone.',liquidity:'USDC independently issued; INK Alio issued with controlled liquidity; XLM public SDEX offers, ownership not established'},null,2));
