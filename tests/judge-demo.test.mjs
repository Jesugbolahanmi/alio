import test from 'node:test';
import {sharedJudgeOrder} from '../smart/judge-core.mjs';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {judgeAssets as assets,judgeAssetId as key,judgePlan,judgeReadiness,judgePreferences,checkJudgeQuote,checkJudgeReceipt,judgeError,judgeOrder,saveJudgeCheckout,loadJudgePreferences,persistJudgePreferences,releaseCancelledJudgeOrder} from '../smart/judge-core.mjs';
import {judgeProofs} from '../smart/judge-proofs.mjs';
import {policy} from '../payment/assets.mjs';
import {walletContext} from '../smart/routing.mjs';
const buyer='G'+'A'.repeat(55),id='00000000-0000-4000-8000-000000000001';
const memory=()=>{const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),removeItem:k=>map.delete(k)}};
const rows=()=>[{asset:assets.USDC,balance:'0',spendable:'0',eligible:false},{asset:assets.EURC,balance:'0.0050000',spendable:'0.0050000',eligible:true},{asset:assets.XLM,balance:'5',spendable:'3',eligible:true}];
const quote=()=>({network:'testnet',buyer,settlement:assets.USDC,amount:'1',legs:[{asset:assets.EURC,expected:'0.004',max:'0.005',out:'0.3'},{asset:assets.XLM,expected:'0.4',max:'0.5',out:'0.7'}]});
test('Judge Demo asset identities exactly match the unchanged engine allowlist',()=>{
 assert.deepEqual(Object.values(assets).map(key).sort(),policy().map(key).sort());
 assert.equal(judgePlan('XLM').amount,'1.2');assert.throws(()=>judgePlan('CETES'));
});
test('zero-USDC gate checks total official balance and both authorized spendable sources',()=>{
 assert.equal(judgeReadiness(rows(),'USDC').ready,true);
 const changed=rows();changed[0].balance='0.0000001';assert.equal(judgeReadiness(changed,'USDC').ready,false);
 for(const field of ['eligible','spendable']){const changed=rows();changed[1][field]=field==='eligible'?false:'0';assert.equal(judgeReadiness(changed,'USDC').ready,false)}
 const wrong=rows();wrong[1].asset={...assets.EURC,issuer:'wrong'};assert.equal(judgeReadiness(wrong,'USDC').ready,false);
 assert.equal(judgeReadiness(rows().slice(1),'USDC').zeroUSDC,true);
});
test('live displayed caps, explicit smaller caps and settlement exclusion are bound',()=>{
 const prefs=judgePreferences(rows(),'USDC',{native:'0.1234567'});
 assert.equal(prefs.limits.native,'0.1234567');assert.equal(prefs.limits[key(assets.EURC)],'0.0050000');assert.deepEqual(prefs.excluded,[key(assets.USDC)]);
 for(const cap of ['0','-1','1e2','0.00000001','4'])assert.throws(()=>judgePreferences(rows(),'USDC',{native:cap}));
});
test('one-source quote cannot expose payment approval; suggestion is smaller and quote-derived',()=>{
 const q=quote(),caps=judgePreferences(rows(),'USDC').limits;
 assert.equal(checkJudgeQuote(q,'USDC',buyer,caps).split,true);
 q.legs=[{asset:assets.XLM,expected:'0.8',max:'0.81',out:'1'}];
 const result=checkJudgeQuote(q,'USDC',buyer,caps);assert.equal(result.split,false);assert.equal(result.suggestion.cap,'0.4000000');
 q.legs[0].max='4';assert.throws(()=>checkJudgeQuote(q,'USDC',buyer,caps));
});
test('different buyer, issuer, settlement, amount or source blocks Judge Demo review',()=>{
 const caps=judgePreferences(rows(),'USDC').limits;
 for(const change of [{buyer:'wrong'},{settlement:assets.XLM},{amount:'2'},{network:'pubnet'},{legs:[{asset:assets.USDC,max:'1',out:'1'}]}])assert.throws(()=>checkJudgeQuote({...quote(),...change},'USDC',buyer,caps));
});
test('retry retains the same order ID after a lost response; saved context contains no wallet credential',()=>{
 const storage=memory();let calls=0;const makeId=()=>{calls++;return id};
 assert.equal(judgeOrder(storage,buyer,'USDC',makeId),id);assert.equal(judgeOrder(storage,buyer,'USDC',makeId),id);assert.equal(calls,1);
 const prefs=judgePreferences(rows(),'USDC'),url='/pay/'+id+'#'+'a'.repeat(64);
 assert.equal(saveJudgeCheckout(storage,url,buyer,'USDC',prefs),'/pay/'+id+'?judge=USDC#'+'a'.repeat(64));
 assert.deepEqual(loadJudgePreferences(storage,id,buyer,'USDC'),prefs);
 assert.throws(()=>loadJudgePreferences(storage,id,'OTHER','USDC'));assert.throws(()=>saveJudgeCheckout(storage,'https://evil.example/pay/'+id,buyer,'USDC',prefs));
 const denied={getItem(){throw Error('Storage blocked')}};assert.throws(()=>judgeOrder(denied,buyer,'USDC',makeId),/Storage blocked/);
});
test('liquidity, upstream outage, rejected approval and uncertain payment remain distinct',()=>{
 assert.equal(judgeError(Error('Insufficient executable liquidity')).title,'No executable split available');
 assert.equal(judgeError(TypeError('Failed to fetch')).title,'Upstream service unavailable');
 assert.equal(judgeError(Error('Wallet signature cancelled')).title,'Approval cancelled');
 assert.equal(judgeError(Error('HTTP 500'),true).title,'Checking your existing payment');
 assert.equal(judgeError(Error('Ledger rejected the payment')).title,'Payment failed on ledger');
});
test('only a definitively cancelled matching demo may release its saved order for an explicit restart',()=>{
 const storage=memory();judgeOrder(storage,buyer,'USDC',()=>id);
 const intent={status:'CANCELLED',merchantId:'alio-sandbox',orderReference:'sandbox-'+id};
 for(const status of ['SUBMITTED','RECOVERY_REQUIRED','SETTLED','FAILED'])assert.throws(()=>releaseCancelledJudgeOrder(storage,{...intent,status},buyer,'USDC'));
 assert.throws(()=>releaseCancelledJudgeOrder(storage,{...intent,orderReference:'other'},buyer,'USDC'));
 assert.equal(judgeOrder(storage,buyer,'USDC',()=>{throw Error('Must reuse')}),id);
 releaseCancelledJudgeOrder(storage,intent,buyer,'USDC');const next=id.replace(/1$/,'2');assert.equal(judgeOrder(storage,buyer,'USDC',()=>next),next);
});
test('optional XLM demo excludes native spending and requires the other two real sources',()=>{
 const r=rows();r[0]={...r[0],balance:'1',spendable:'1',eligible:true};r[2]={...r[2],balance:'0',spendable:'0',eligible:false};
 const prefs=judgePreferences(r,'XLM');assert.deepEqual(prefs.excluded,['native']);assert(!Object.hasOwn(prefs.limits,'native'));
});
test('historical gallery matches pinned source evidence, delivery records and recorded merchant deltas',async()=>{
 for(const p of judgeProofs){
  const source=JSON.parse(await readFile(new URL('../evidence/live-multiasset/'+p.file,import.meta.url),'utf8'));
  const original=source.tests?source.tests.find(t=>t.hash===p.hash):source;
  assert.equal(p.hash,original.hash);assert.equal(p.ledger,original.ledger);
  if(original.delivery){assert.equal(p.delivery.digest,original.delivery.digest||original.delivery.sha256);assert.equal(original.delivery.reDownloadMatches,true)}else{assert.equal(original.fulfilment,'FULFILLED');assert.equal(p.delivery.digest,null)}
  assert.match(p.hash,/^[a-f0-9]{64}$/);assert.match(p.evidence,/9474691b234ff32c4bd32d1e778959c75cbf6499/);
  assert.equal(p.chain.operationTypes.length,p.operationCount);
 }
});
test('wallet setup returns only to the fixed Judge Demo path',()=>{
 assert.deepEqual(walletContext({kind:'return',path:'/demo'}),{kind:'return',path:'/demo'});assert.deepEqual(walletContext({kind:'return',path:'/judge'}),{kind:'return',path:'/judge'});
 assert.equal(walletContext({kind:'return',path:'https://evil.example/judge'}),null);
});
test('gallery boot is independent of catalogue and live availability, and static routes are allowlisted',async()=>{
 const app=await readFile(new URL('../smart/judge-app.mjs',import.meta.url),'utf8'),server=await readFile(new URL('../smart/server.mjs',import.meta.url),'utf8');
 assert(!app.includes("fetch('/products'"));assert(!app.includes('signTransaction'));assert(app.indexOf('for(const proof of judgeProofs)')<app.lastIndexOf('refresh();'));
 for(const path of ['/demo','/judge','/judge.css','/judge-app.mjs','/judge-core.mjs','/judge-proofs.mjs'])assert(server.includes("['"+path+"'"));
});

test('a zero-USDC wallet and a EURC-only quote cannot pass as multi-asset; cap is derived from the actual quote',()=>{
 const q=quote(),caps=judgePreferences(rows(),'USDC').limits;
 q.legs=[{asset:assets.EURC,expected:'0.004',max:'0.005',out:'1'}];
 const first=checkJudgeQuote(q,'USDC',buyer,caps);assert.equal(first.split,false);assert.equal(first.suggestion.code,'EURC');assert.equal(first.suggestion.cap,'0.0020000');
 const limited={...caps,[key(assets.EURC)]:first.suggestion.cap};
 assert.throws(()=>checkJudgeQuote(q,'USDC',buyer,limited));
 q.legs=[{asset:assets.EURC,expected:'0.0019',max:'0.002',out:'0.45'},{asset:assets.XLM,expected:'0.3',max:'0.31',out:'0.55'}];
 assert.equal(checkJudgeQuote(q,'USDC',buyer,limited).split,true);
 q.legs[1].out='0';assert.throws(()=>checkJudgeQuote(q,'USDC',buyer,limited));
});

test('receipt summary requires two verified sources bound to one order and exact merchant settlement',()=>{
 const q=quote(),intent={merchant:'merchant',quote:{id},amount:'1',settlement:assets.USDC};
 const proof={network:'testnet',verified:true,settled:true,buyer,merchant:'merchant',paymentId:id,hash:'b'.repeat(64),ledger:123,amount:'1',settlement:assets.USDC,spent:q.legs.map(l=>({asset:l.asset,amount:l.expected,maximum:l.max,delivered:l.out}))};
 assert.equal(checkJudgeReceipt(proof,intent,'USDC',buyer).length,2);
 for(const change of [{buyer:'other'},{merchant:'other'},{paymentId:'other'},{verified:false},{network:'pubnet'},{hash:''},{ledger:0},{amount:'2'},{settlement:assets.EURC},{spent:[proof.spent[0]]},{spent:[proof.spent[0],proof.spent[0]]}])assert.throws(()=>checkJudgeReceipt({...proof,...change},intent,'USDC',buyer));
 for(const change of [{amount:'0'},{amount:'1'},{delivered:'0'},{delivered:'2'}])assert.throws(()=>checkJudgeReceipt({...proof,spent:[{...proof.spent[0],...change},proof.spent[1]]},intent,'USDC',buyer));
});

test('Judge cap updates survive reload with exclusions and order, and reject mismatched ownership',()=>{
 const storage=memory(),prefs=judgePreferences(rows(),'USDC');
 saveJudgeCheckout(storage,'/pay/'+id+'#'+'a'.repeat(64),buyer,'USDC',prefs);
 prefs.limits[key(assets.EURC)]='0.0020000';
 prefs.excluded.push('native');prefs.order.reverse();
 persistJudgePreferences(storage,id,buyer,'USDC',prefs);
 assert.deepEqual(loadJudgePreferences(storage,id,buyer,'USDC'),prefs);
 const before=storage.getItem('alio.judge.intent.'+id);
 assert.throws(()=>persistJudgePreferences(storage,id,'OTHER','USDC',prefs));
 assert.throws(()=>persistJudgePreferences(storage,id,buyer,'USDC',{...prefs,limits:{native:'0'}}));
 assert.equal(storage.getItem('alio.judge.intent.'+id),before);
});


test('Judge tabs share an id and preserve legacy lost-response orders without guessing',()=>{
 const store=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
 const shared=store(),first=store(),second=store(),buyer='G'.repeat(56),id='00000000-0000-4000-8000-000000000001';
 first.setItem('alio.judge.order.'+buyer+'.USDC',id);
 assert.equal(sharedJudgeOrder(shared,first,buyer,'USDC',()=>{throw Error('must reuse')}),id);
 assert.equal(sharedJudgeOrder(shared,second,buyer,'USDC',()=>{throw Error('must reuse')}),id);
 second.setItem('alio.judge.order.'+buyer+'.USDC','00000000-0000-4000-8000-000000000002');
 assert.throws(()=>sharedJudgeOrder(shared,second,buyer,'USDC',()=>id),/Another demo order/);
});
