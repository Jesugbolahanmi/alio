import {raw,fmt} from './planner.mjs';

// Presentation constraints only. Existing server validation remains authoritative.
export const judgeAssets=Object.freeze({
 XLM:Object.freeze({type:'native',code:'XLM'}),
 USDC:Object.freeze({type:'credit_alphanum4',code:'USDC',issuer:'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'}),
 EURC:Object.freeze({type:'credit_alphanum4',code:'EURC',issuer:'GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO'}),
});
export const judgeAssetId=a=>a.type==='native'?'native':`${a.type}:${a.code}:${a.issuer}`;
const check=(ok,message)=>{if(!ok)throw Error(message)};
export function judgePlan(mode){
 check(['USDC','XLM'].includes(mode),'Unsupported Judge Demo');
 return {mode,amount:mode==='USDC'?'1':'1.2',settlement:judgeAssets[mode],sources:(mode==='USDC'?['EURC','XLM']:['USDC','EURC']).map(code=>judgeAssets[code])};
}
export function judgeReadiness(rows,mode){
 const plan=judgePlan(mode);check(Array.isArray(rows),'Live balances unavailable');
 const ids=rows.map(r=>judgeAssetId(r.asset));check(new Set(ids).size===ids.length,'Ambiguous asset balances');
 const usdc=rows.find(r=>judgeAssetId(r.asset)===judgeAssetId(judgeAssets.USDC));
 const zeroUSDC=!usdc||raw(usdc.balance)===0n;
 const missing=plan.sources.filter(a=>!rows.some(r=>judgeAssetId(r.asset)===judgeAssetId(a)&&r.eligible&&raw(r.spendable)>0n));
 return {zeroUSDC,missing,ready:(mode!=='USDC'||zeroUSDC)&&missing.length===0};
}
export function judgePreferences(rows,mode,caps={}){
 const plan=judgePlan(mode),ready=judgeReadiness(rows,mode);
 check(mode!=='USDC'||ready.zeroUSDC,'This example requires zero official USDC. Use a separate Testnet wallet; do not move or spend funds just to fit the demo.');
 check(!ready.missing.length,'Fund or select eligible '+ready.missing.map(a=>a.code).join(' and ')+' balances, then refresh.');
 const limits={};
 for(const a of plan.sources){
  const id=judgeAssetId(a),row=rows.find(r=>judgeAssetId(r.asset)===id),value=caps[id]??row.spendable;
  check(raw(value)>0n&&raw(value)<=raw(row.spendable),'Set a positive '+a.code+' maximum within its current spendable balance.');limits[id]=value;
 }
 return {limits,excluded:[judgeAssetId(plan.settlement)],order:plan.sources.map(judgeAssetId)};
}
export function checkJudgeQuote(q,mode,buyer,limits){
 const plan=judgePlan(mode),allowed=plan.sources.map(judgeAssetId);
 check(q.network==='testnet'&&q.buyer===buyer&&judgeAssetId(q.settlement)===judgeAssetId(plan.settlement)&&raw(q.amount)===raw(plan.amount),'Judge checkout terms changed');
 check(Array.isArray(q.legs)&&q.legs.length>0&&q.legs.length<=2,'Unexpected demo split');
 const ids=q.legs.map(l=>judgeAssetId(l.asset));check(new Set(ids).size===ids.length,'Repeated payment source');
 for(const leg of q.legs)check(allowed.includes(judgeAssetId(leg.asset))&&raw(leg.out)>0n&&raw(leg.max)<=raw(limits[judgeAssetId(leg.asset)]),'Payment differs from selected demo sources or caps');
 check(q.legs.reduce((sum,l)=>sum+raw(l.out),0n)===raw(plan.amount),'Merchant settlement differs from the demo');
 if(q.legs.length===2){
  // This demonstration deliberately bounds EURC below the USDC invoice.
  // Compare destination units, never EURC units with a USDC amount.
  if(mode==='USDC'){
   const eurc=q.legs.find(l=>judgeAssetId(l.asset)===judgeAssetId(judgeAssets.EURC));
   check(raw(eurc.out)<raw(plan.amount),'EURC must leave a positive invoice remainder for XLM');
  }
  return {split:true};
 }
 const leg=q.legs[0],cap=raw(leg.expected)/2n;
 return {split:false,...(cap>0n?{suggestion:{id:judgeAssetId(leg.asset),code:leg.asset.code,cap:fmt(cap)}}:{})};
}
export function judgeError(error,submitted=false){
 if(submitted)return {title:'Checking your existing payment',detail:'The outcome is uncertain. Check this payment or Activity; do not approve another payment.'};
 const message=String(error?.message||error);
 if(/liquidity|route.*unavailable|No approved executable|No safe shared|No affordable|Insufficient executable|split needs/i.test(message))return {title:'No executable split available',detail:'No payment was submitted. Adjust your source caps or retry the same checkout later. Public liquidity is not guaranteed.'};
 if(/fetch|network|timed out|timeout|HTTP|GET 5\d\d|unavailable|stale|Another request/i.test(message))return {title:'Upstream service unavailable',detail:'Balances or payment status could not be checked. Refresh the same order; an outage is not proof of payment failure.'};
 if(/cancelled|refused|rejected.*signature/i.test(message))return {title:'Approval cancelled',detail:'Alio did not submit this payment. You can review a fresh quote for the same order.'};
 if(/Ledger rejected|payment failed|transaction failed/i.test(message))return {title:'Payment failed on ledger',detail:'The original payment must be definitively reconciled as failed before retrying. Review a fresh quote for the same order; network fees may still apply.'};
 return {title:'Review needed',detail:message};
}
export function checkJudgeReceipt(proof,intent,mode,buyer){
 const plan=judgePlan(mode),expected=plan.sources.map(judgeAssetId);
 check(proof?.verified===true&&proof.settled===true&&proof.network==='testnet','Settlement verification is incomplete');
 check(proof.buyer===buyer&&proof.merchant===intent.merchant&&proof.paymentId===intent.quote?.id,'Receipt order or ownership association changed');
 check(/^[a-f0-9]{64}$/.test(proof.hash)&&Number.isSafeInteger(proof.ledger)&&proof.ledger>0,'Confirmed transaction reference is missing');
 check(judgeAssetId(proof.settlement)===judgeAssetId(plan.settlement)&&judgeAssetId(intent.settlement)===judgeAssetId(plan.settlement)&&raw(proof.amount)===raw(plan.amount)&&raw(intent.amount)===raw(plan.amount),'Receipt settlement differs from this demo');
 check(Array.isArray(proof.spent)&&proof.spent.length===2,'Two source contributions were not verified');
 const ids=proof.spent.map(s=>judgeAssetId(s.asset));
 check(new Set(ids).size===2&&expected.every(id=>ids.includes(id)),'Verified sources differ from the demo');
 for(const source of proof.spent)check(raw(source.amount)>0n&&raw(source.amount)<=raw(source.maximum)&&raw(source.delivered)>0n,'Invalid verified source contribution');
 check(proof.spent.reduce((sum,s)=>sum+raw(s.delivered),0n)===raw(plan.amount),'Verified contributions do not equal the invoice');
 return proof.spent;
}
const uuid=/^[a-f0-9-]{36}$/;
// Called under the browser's shared demo lock. Preserve older per-tab orders;
// conflicting histories require recovery rather than silently creating an order.
export function sharedJudgeOrder(shared,session,buyer,mode,makeId){
 const key='alio.judge.order.'+buyer+'.'+mode,legacy=session.getItem(key),current=shared.getItem(key);
 if(legacy&&current&&legacy!==current)throw Error('Another demo order exists in this browser. Use Activity to recover it.');
 const id=judgeOrder(shared,buyer,mode,()=>legacy||makeId());
 session.setItem(key,id);return id;
}
export function judgeOrder(storage,buyer,mode,makeId){
 judgePlan(mode);check(/^[A-Z2-7]{56}$/.test(buyer),'Invalid Testnet account');
 const key='alio.judge.order.'+buyer+'.'+mode;let id=storage.getItem(key);
 if(id!==null)check(uuid.test(id),'Saved order is invalid. Use Activity to recover it.');
 else{id=makeId();check(uuid.test(id),'Invalid demo order');storage.setItem(key,id)}
 return id;
}
export function saveJudgeCheckout(storage,url,buyer,mode,preferences){
 const match=/^\/pay\/([a-f0-9-]{36})#([a-f0-9]{64})$/.exec(url);check(match,'Unexpected checkout address');
 storage.setItem('alio.judge.intent.'+match[1],JSON.stringify({buyer,mode,preferences}));
 return '/pay/'+match[1]+'?judge='+mode+'#'+match[2];
}
export function loadJudgePreferences(storage,id,buyer,mode){
 const value=JSON.parse(storage.getItem('alio.judge.intent.'+id)||'null');
 check(value&&value.buyer===buyer&&value.mode===mode,'Return to Judge Demo to confirm balances and caps in this browser.');
 return validatedJudgePreferences(value.preferences,mode);
}
function validatedJudgePreferences(preferences,mode){
 const plan=judgePlan(mode),limits=preferences?.limits;
 check(limits&&Object.keys(limits).length===2&&plan.sources.every(a=>Object.hasOwn(limits,judgeAssetId(a))&&raw(limits[judgeAssetId(a)])>0n),'Saved demo caps are invalid');
 const sources=plan.sources.map(judgeAssetId),settlement=judgeAssetId(plan.settlement);
 const excluded=preferences.excluded,order=preferences.order;
 check(Array.isArray(excluded)&&excluded.includes(settlement)&&excluded.every(id=>[settlement,...sources].includes(id)),'Invalid demo exclusions');
 check(Array.isArray(order)&&order.length===sources.length&&new Set(order).size===sources.length&&order.every(id=>sources.includes(id)),'Invalid demo source order');
 return {limits:{...limits},excluded:[...excluded],order:[...order]};
}
export function releaseCancelledJudgeOrder(storage,intent,buyer,mode){
 judgePlan(mode);check(intent.status==='CANCELLED'&&intent.merchantId==='alio-sandbox','Recover the existing payment instead of replacing it.');
 const key='alio.judge.order.'+buyer+'.'+mode,prior=storage.getItem(key);
 check(prior&&intent.orderReference==='sandbox-'+prior,'Saved order association changed. Use Activity.');
 storage.removeItem(key);
}

export function persistJudgePreferences(storage,id,buyer,mode,preferences){
 // Refuse to overwrite a checkout belonging to another wallet or mode.
 loadJudgePreferences(storage,id,buyer,mode);
 const validated=validatedJudgePreferences(preferences,mode);
 storage.setItem('alio.judge.intent.'+id,JSON.stringify({buyer,mode,preferences:validated}));
 return validated;
}
