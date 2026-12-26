import * as S from '@stellar/stellar-sdk';
import {setupTx} from './fortune-setup.mjs';
import {json,strictReceive,transactionId} from '../payment/engine.mjs';
import {USDC,EURC,NATIVE,key,identity,discover,policy} from '../payment/assets.mjs';
import {raw} from './planner.mjs';
import {submit} from '../network.mjs';
import {assertTestnet} from '../payment/network.mjs';
export async function fixture({b,plan,signature}){
 await assertTestnet();
 const a=await json('/accounts/'+b);
 const rows=discover(a,5000000,policy());
 const find=asset=>rows.find(r=>key(r.asset)===key(asset));
 const usd=find(USDC),eur=find(EURC);
 if(usd&&raw(usd.balance)>0n)return {error:'This test needs zero USDC. No changes made.'};
 if((usd&&!usd.authorized)||(eur&&!eur.authorized))return {error:'Trustline authorization required.'};
 const quote={sequence:a.sequence,expires:Math.floor(Date.now()/1000)+240,addUsd:!usd,addEur:!eur,buyEur:!eur||raw(eur.spendable)<10n};
 if(!quote.addUsd&&!quote.addEur&&!quote.buyEur)return {ready:true};
 if(quote.buyEur){
  const paths=await strictReceive(NATIVE,EURC,'0.0000010');
  if(!paths.some(p=>p.path.length===1&&key(identity(p.path[0]))===key(USDC)&&raw(p.source_amount)<=150000n))
    return {error:'No eligible EURC route within the 0.015 XLM limit.'};
 }
 if(!plan)return {plan:quote};
 if(plan.sequence!==quote.sequence||plan.addUsd!==quote.addUsd||plan.addEur!==quote.addEur||plan.buyEur!==quote.buyEur)throw Error('Refresh setup');
 const tx=setupTx(S,b,plan);tx.addSignature(b,signature);
 try{await submit(tx)}catch{return {hash:transactionId(tx),pending:true}}
 return {hash:transactionId(tx),ready:true};
}
