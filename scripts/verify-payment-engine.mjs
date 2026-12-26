// Live network automation is isolated from request handlers. All accounts are
// disposable Testnet accounts; private keys remain in ignored local state.
import { Keypair, Operation, TransactionBuilder } from '@stellar/stellar-sdk';
import { mkdirSync, writeFileSync } from 'node:fs';
import { market, build, assets } from '../smart/market.mjs';
import { account, submit, get, host, txId } from '../network.mjs';
import { policy, USDC, NATIVE, key } from '../payment/assets.mjs';
import { createQuote, buildPayment, preflightPayment, sponsorPayment, verifySettlement } from '../payment/engine.mjs';
import { raw, fmt } from '../smart/planner.mjs';
import { execFileSync } from 'node:child_process';

const output='evidence/stellar-testnet';mkdirSync(output,{recursive:true});
const evidence={at:new Date().toISOString(),network:'testnet',version:execFileSync('git',['-c','safe.directory=C:/Users/DELL/Desktop/alio/marketplace','rev-parse','HEAD'],{encoding:'utf8'}).trim(),workingTree:'Payment engine implementation under test',tests:[]};
function save(){writeFileSync(output+'/payment-engine.json',JSON.stringify(evidence,null,2)+'\n')}
try {
  const ctx=await market('.alio-engine-live');
  const buyer=Keypair.random(),b=buyer.publicKey(),a=assets(ctx.pub.i);
  const setup=build(await account(ctx.pub.s),[
    Operation.createAccount({destination:b,startingBalance:'5'}),
    Operation.changeTrust({source:b,asset:a.USDC,limit:'100'}),
    Operation.changeTrust({source:b,asset:a.INK,limit:'100'}),
    Operation.pathPaymentStrictReceive({destination:b,sendAsset:a.XLM,sendMax:'100',destAsset:a.USDC,destAmount:'0.5',path:[]}),
    Operation.payment({source:ctx.pub.i,destination:b,asset:a.INK,amount:'0.5'}),
  ]);setup.sign(ctx.sponsor,ctx.issuer,buyer);await submit(setup);
  evidence.buyer=b;evidence.merchant=ctx.pub.v;evidence.sponsor=ctx.pub.s;evidence.setupHash=txId(setup);
  const ink={type:'credit_alphanum4',code:'INK',issuer:ctx.pub.i};
  const cases=[
    {name:'direct USDC',preferences:{excluded:['native',key(ink)]}},
    {name:'native XLM conversion',preferences:{excluded:[key(USDC),key(ink)]}},
    {name:'two assets atomically',preferences:{excluded:['native'],limits:{[key(USDC)]:'0.01'}}},
    {name:'three assets atomically',preferences:{order:[key(ink),'native'],limits:{[key(USDC)]:'0.01',[key(ink)]:'0.01'}}},
  ];
  for(const c of cases){
    try{
      const before=await account(b),sellerBefore=await account(ctx.pub.v);
      const q=await createQuote({buyer:b,merchant:ctx.pub.v,sponsor:ctx.pub.s,settlement:USDC,total:'0.03',approved:policy(ctx.pub.i),preferences:c.preferences,slippageBps:0});
      await preflightPayment(q,policy(ctx.pub.i));const tx=buildPayment(q);tx.sign(buyer);
      const outer=sponsorPayment(q,tx.toXDR(),ctx.sponsor);q.outer=txId(outer);
      await submit(outer);const receipt=await get(host+'/transactions/'+q.outer);
      const proof=verifySettlement(q,receipt);const after=await account(b),sellerAfter=await account(ctx.pub.v);
      const usd=x=>x.balances.find(l=>l.asset_code==='USDC'&&l.asset_issuer===USDC.issuer).balance;
      if(raw(usd(sellerAfter))-raw(usd(sellerBefore))!==raw(q.amount))throw Error('Merchant balance difference mismatch');
      const row={name:c.name,status:'pass',buyer:b,merchant:ctx.pub.v,sponsor:ctx.pub.s,quote:q,proof,startingBalances:before.balances,finalBalances:after.balances,merchantReceived:fmt(raw(usd(sellerAfter))-raw(usd(sellerBefore))),explorer:'https://stellar.expert/explorer/testnet/tx/'+q.outer,
        liquidity:q.legs.some(l=>l.asset.code==='INK')?'C: Alio demo INK, controlled liquidity; USDC independently issued':'USDC independently issued; public SDEX liquidity, counterparty independence not established'};
      // Unsigned quote XDR is not needed in public evidence.
      delete row.quote.xdr; evidence.tests.push(row);save();console.log('PASS',c.name,q.outer);
    }catch(e){evidence.tests.push({name:c.name,status:'fail',error:e.message});save();console.log('FAIL',c.name,e.message)}
  }
}catch(e){evidence.blocker=e.message;console.error('Verification blocked:',e.message)}
save();if(evidence.blocker||evidence.tests.some(t=>t.status==='fail'))process.exitCode=1;
