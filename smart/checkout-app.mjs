import { completeDemoRecovery, withDemoLock } from '/demo-recovery.mjs';
import {reviewSetup} from '/review.mjs';
import {judgePlan,judgeAssetId,judgeReadiness,loadJudgePreferences,persistJudgePreferences,checkJudgeQuote,checkJudgeReceipt,judgeError,releaseCancelledJudgeOrder} from '/judge-core.mjs';
import {paymentAvailabilityMessage} from '/delivery.mjs';
import {mountAmbient} from '/ambient.mjs';
mountAmbient().setView('checkout');
import * as Freighter from '/freighter.mjs';
import { paymentCommitment, reviewPayment } from '/payment/review.mjs';
import { raw,fmt } from '/planner.mjs';
import {formatUSDC,formatAsset,formatBalance} from '/amounts.mjs';
const $=s=>document.querySelector(s),S=StellarSdk;
const id=location.pathname.startsWith('/pay/')?location.pathname.split('/')[2]:location.hash.slice(1).split('/')[0];
const checkoutToken=location.pathname.startsWith('/pay/')?location.hash.slice(1):location.hash.slice(1).split('/')[1];
const judgeMode=new URLSearchParams(location.search||'').get('judge');
let judgeBuyer,recoveryChecks=0,recoveryTimer;
let wallet,quote,intent,busy=false,clock,preferences={excluded:[],limits:{},order:[]},manual=false,editing=false;
function text(root,value,tag='p',cls){const n=document.createElement(tag);n.textContent=value;if(cls)n.className=cls;root.append(n);return n}
function paymentFacts(parent,rows){const list=text(parent,undefined,'dl','payment-facts');for(const [label,value] of rows){if(value===undefined||value===null)continue;text(list,label,'dt');text(list,value,'dd')}return list}
function status(message){$('#checkout-status').textContent=paymentAvailabilityMessage(message)}
function stage(message){$('#stage').textContent=message;$('#stage').setAttribute?.('aria-live','polite');status('')}
async function storage(key,value){return new Promise((resolve,reject)=>{const open=indexedDB.open('alio-store-v5',1);open.onupgradeneeded=()=>open.result.createObjectStore('keys');open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('keys',value?'readwrite':'readonly'),s=tx.objectStore('keys'),r=value?s.put(value,key):s.get(key);tx.oncomplete=()=>{db.close();resolve(r.result)};tx.onerror=()=>reject(tx.error)}})}
async function disconnect(){
 if(wallet?.kind==='freighter')await api('disconnect').catch(()=>null);
 await new Promise((resolve,reject)=>{const open=indexedDB.open('alio-store-v5',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').delete('active');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}});
 wallet=null;judgeBuyer=undefined;quote=null;editing=false;preferences={excluded:[],limits:{},order:[]};await load();status('Wallet disconnected. Purchases and pending payments are saved. Reconnect the same wallet to access them.');
}
async function api(action,body={},attempt=0){const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,id,checkoutToken,...(wallet?{b:wallet.b,token:wallet.token}:{}),...body})});const v=await r.json();if(!r.ok){if(['checkoutInfo','balances','paymentDetails'].includes(action)&&/Another request is being checked/.test(v.error||'')&&attempt<20){await new Promise(r=>setTimeout(r,750));return api(action,body,attempt+1)}throw Error(v.error||'Checkout request refused')}return v}
function paymentBusy(value){for(const control of document.querySelectorAll?.('#checkout-actions button, #checkout-disconnect')||[])control.disabled=value||Boolean(control.dataset.expired)}
function button(label,fn,light=false){const b=text($('#checkout-actions'),label,'button');b.className=light?'light':'';b.onclick=async()=>{if(busy)return;busy=true;paymentBusy(true);b.disabled=true;try{await fn()}catch(e){status(judgeMode?judgeError(e).title+'. '+judgeError(e).detail:e.message);if(!$('#checkout-actions button'))button('Check existing payment',load,true)}finally{busy=false;paymentBusy(false);b.disabled=!!b.dataset.expired}};return b}
async function approval(promise){let timeout;try{return await Promise.race([promise,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Wallet approval timed out. Check this payment before trying again.')),120000)})])}finally{clearTimeout(timeout)}}
async function network(){const n=await Freighter.getNetworkDetails();if(n.error||n.networkPassphrase!==S.Networks.TESTNET)throw Error('Select Stellar Testnet in Freighter');const a=await Freighter.getAddress();if(wallet&&a.address!==wallet.b)throw Error('Wallet account changed. Reconnect and review again.')}
async function connect(){
 const previous=wallet;try{const a=await approval(Freighter.requestAccess());if(a.error||!a.address)throw Error('Wallet connection cancelled');wallet={kind:'freighter',b:a.address,token:Array.from(crypto.getRandomValues(new Uint8Array(32)),n=>n.toString(16).padStart(2,'0')).join('')};await network();const c=await api('challenge');const r=await approval(Freighter.signMessage(c.message,{networkPassphrase:S.Networks.TESTNET,address:wallet.b}));if(r.error||r.signerAddress!==wallet.b)throw Error('Wallet ownership was not confirmed');const signature=typeof r.signedMessage==='string'?r.signedMessage:btoa(String.fromCharCode(...r.signedMessage));await api('connect',{id:c.id,signature});await storage('active',wallet);judgeBuyer=undefined;preferences={excluded:[],limits:{},order:[]};await load()}catch(e){wallet=previous;throw e}
}
async function createTestWallet(){
 stage('Creating your Testnet wallet');
 if(!wallet||wallet.kind==='freighter'){const keys=await crypto.subtle.generateKey({name:'Ed25519'},false,['sign','verify']);wallet={kind:'demo',key:keys.privateKey,b:S.StrKey.encodeEd25519PublicKey(new Uint8Array(await crypto.subtle.exportKey('raw',keys.publicKey))),token:BufferlessHex(crypto.getRandomValues(new Uint8Array(32)))};await storage('active',wallet);await storage('demo',wallet)}
 const setup=await api('setup'),tx=S.TransactionBuilder.fromXDR(setup.xdr,S.Networks.TESTNET);reviewSetup(tx,wallet.b,setup.pub);const signature=await crypto.subtle.sign('Ed25519',wallet.key,tx.hash());
 const result=await api('sign',{id:setup.id,signature:btoa(String.fromCharCode(...new Uint8Array(signature)))});
 if(result.status!=='ready'){clear();stage('Wallet setup needs a status check');button('Check wallet setup',async()=>{const state=await api('status');if(state.status==='ready')await load();else status('Setup is still being checked. No purchase payment has been submitted.')});return}
 await load();status('Test wallet ready. Review your payment; setup did not approve a purchase.');
}
function anchor(parent,label,href,cls){const a=text(parent,label,'a',cls);a.href=href;return a}
function clear(){clearInterval(clock);clearTimeout(recoveryTimer);$('#checkout-details').replaceChildren();$('#checkout-actions').replaceChildren()}
function emptyWallet(){
 stage('Your wallet has no spendable assets');
 text($('#checkout-details'),'Fund your Testnet account, or reconnect a wallet with spendable assets. Reserved XLM and unsupported tokens cannot be used.');
 button('Reconnect wallet',connect);const funding=anchor($('#checkout-details'),'Open the official Testnet faucet','https://friendbot.stellar.org/?addr='+encodeURIComponent(wallet.b),'text-link');funding.target='_blank';funding.rel='noopener noreferrer';text($('#checkout-details'),'The faucet provides free Testnet XLM only. Return here and refresh balances; your invoice stays unchanged.');button('Refresh balances',load,true);
}
async function load(){
 $('#checkout-disconnect').hidden=!wallet;
 clear();quote=null;stage('Loading your checkout');
 const i=intent=await api('checkoutInfo');if(i.merchantId==='alio-sandbox'&&i.status==='SETTLED')try{await withDemoLock(navigator.locks,()=>completeDemoRecovery(localStorage,i.id))}catch{}$('#merchant').replaceChildren();text($('#merchant'),'MERCHANT','small','eyebrow');text($('#merchant'),i.merchantName,'h2');if(i.description)text($('#merchant'),i.description,'p','checkout-product');text($('#merchant'),(i.settlement.code==='USDC'?formatUSDC(i.amount):formatAsset(i.amount,i.settlement.code)),'h2');const detail=text($('#merchant'),undefined,'details');text(detail,'Order and settlement details','summary');text(detail,'Order '+i.orderReference);text(detail,i.merchant,'code');if(i.settlement.issuer)text(detail,'Issuer: '+i.settlement.issuer,'code');
 if(judgeMode){const plan=judgePlan(judgeMode);if(i.merchantId!=='alio-sandbox'||judgeAssetId(i.settlement)!==judgeAssetId(plan.settlement)||raw(i.amount)!==raw(plan.amount))throw Error('This is not the selected Judge Demo order');const note=text($('#merchant'),undefined,'div','judge-checkout-note');text(note,'JUDGE DEMO / Wallet ready / EURC prepared / Review payment / Get your guide');anchor(note,'Demo / funding help','/demo');anchor(note,'Historical proof','/demo#proofs');}
 if(i.status==='SETTLED'){
  stage(judgeMode?(i.fulfilment==='FULFILLED'?'Payment confirmed. Guide downloaded.':'Payment confirmed. Download your guide.'):'Payment independently confirmed');text($('#checkout-details'),'\u2713','div','confirmation-mark');text($('#checkout-details'),`The merchant received exactly ${i.settlement.code==='USDC'?formatUSDC(i.proof.amount):formatAsset(i.proof.amount,i.settlement.code)}.`);
  if(judgeMode){try{const spent=checkJudgeReceipt(i.proof,i,judgeMode,wallet?.b);text($('#checkout-details'),'Verified sources: '+spent.map(s=>s.amount+' '+s.asset.code).join(' + ')+'. One confirmed payment transaction.')}catch{ text($('#checkout-details'),'Payment is recorded as confirmed; the two-source demonstration evidence needs review. Do not pay again.');}}
  text($('#checkout-details'),judgeMode?(i.fulfilment==='FULFILLED'?'Your guide is available to download again.':'Your payment is confirmed. Download the field guide below.'):(i.fulfilment==='FULFILLED'?'Your purchase is ready.':i.fulfilment==='FAILED'?'Payment received. Delivery needs assistance; do not pay again.':'Payment received. The merchant is preparing your purchase; do not pay again.'));const execution=text($('#checkout-details'),undefined,'details');text(execution,'Actual payment details','summary');paymentFacts(execution,[['Network','Stellar Testnet'],['Merchant received',formatAsset(i.proof.amount,i.settlement.code)],...(i.proof.spent||[]).map(s=>['Paid with',formatAsset(s.amount,s.asset.code)]),['Transaction reference',i.proof.hash],['Ledger',i.proof.ledger],['Confirmed at',i.proof.at]]);
  anchor($('#checkout-details'),'View verified transaction','https://stellar.expert/explorer/testnet/tx/'+i.proof.hash,'text-link');
  if(i.merchantId==='alio-sandbox'&&wallet)button('Download field guide',async()=>{const r=await api('checkoutResource');const u=URL.createObjectURL(new Blob([r.content],{type:'text/plain'})),a=document.createElement('a');a.href=u;a.download=r.filename;a.click();setTimeout(()=>URL.revokeObjectURL(u),1000);await load()});
  if(i.merchantId==='fieldwork')anchor($('#checkout-actions'),'Open purchase at Fieldwork','https://alio-fieldwork-sample.vercel.app/order','btn');
  anchor($('#checkout-actions'),'View receipt','/receipt/'+i.id,'btn light');anchor($('#checkout-actions'),'Activity','/activity','btn light');return;
 }
 if(['SUBMITTED','RECOVERY_REQUIRED'].includes(i.status)){stage('Checking your existing payment');text($('#checkout-details'),'Do not pay again while the payment status is uncertain.');button('Check payment',load);if(judgeMode&&recoveryChecks<3)recoveryTimer=setTimeout(()=>{recoveryChecks++;load().catch(e=>status(judgeError(e,true).detail))},4000);return}
 if(i.status==='CANCELLED'){stage('Checkout cancelled');if(judgeMode){text($('#checkout-details'),'This order was definitively cancelled without a submitted payment.');if(wallet)button('Start a new demo after cancellation',async()=>{await withDemoLock(navigator.locks,()=>{if(localStorage.getItem('alio.judge.order.'+wallet.b+'.'+judgeMode)!==null)releaseCancelledJudgeOrder(localStorage,i,wallet.b,judgeMode);releaseCancelledJudgeOrder(sessionStorage,i,wallet.b,judgeMode)});location.assign('/demo')});else button('Connect wallet to recover',connect);anchor($('#checkout-actions'),'Demo and recovery help','/demo','btn light')}return}
 if(judgeMode&&i.status==='FAILED')text($('#merchant'),'Previous payment failed on ledger. A new quote still needs your approval. '+(i.failure||''));
 stage('Your payment');
 text($('#checkout-details'),wallet?'Connected: '+wallet.b.slice(0,6)+'...'+wallet.b.slice(-6):'Connect a funded Testnet wallet to review real balances and payment options.');if(!wallet)button('Connect my wallet',connect);
 if(!wallet){const details=text($('#checkout-details'),undefined,'details');text(details,'About a disposable test wallet','summary');text(details,'Free Testnet XLM comes from Friendbot. Your disposable key stays in this browser; clearing site data can remove access. Setup adds official token trustlines, not funded token balances. Payment needs separate approval.');button('Create a test wallet',createTestWallet,true);}
 if(!wallet)return;
 let data;try{data=await api('balances')}catch(e){if(/GET 404 .*horizon-testnet\.stellar\.org\/accounts\//.test(e.message)){emptyWallet();return}throw e}
 if(!data.discovered.some(row=>row.eligible&&raw(row.spendable||'0')>0n)){emptyWallet();return}
 if(judgeMode){const ready=judgeReadiness(data.discovered,judgeMode);if(!ready.ready){stage('Demo wallet needs attention');text($('#checkout-details'),!ready.zeroUSDC&&judgeMode==='USDC'?'This example requires zero official USDC.':'Both named source assets need eligible spendable balances.');anchor($('#checkout-actions'),'Return to funding and balances','/demo','btn');return}if(judgeBuyer!==wallet.b){preferences=loadJudgePreferences(sessionStorage,id,wallet.b,judgeMode);judgeBuyer=wallet.b}manual=true;}
 if(!editing){try{await prepare();return}catch(e){stage(judgeMode?judgeError(e).title:'No payment option available');status('No payment was submitted. '+(judgeMode?judgeError(e).detail:e.message));button('Try a fresh quote',load);button('Change payment assets',async()=>{editing=true;await load()},true);return}}
 button('Review payment',prepare);
 const editor=text($('#checkout-details'),undefined,'details','payment-asset-settings');editor.open=true;text(editor,'Change payment assets','summary');
 const mode=text(editor,undefined,'label');const toggle=document.createElement('input');toggle.type='checkbox';toggle.checked=manual;toggle.disabled=Boolean(judgeMode);toggle.onchange=()=>{manual=toggle.checked;preferences={excluded:[],limits:{},order:[]};load().catch(e=>status(e.message))};mode.append(toggle,document.createTextNode(' Choose assets and limits myself'));text(editor,manual?'Limits are source asset units, not USDC equivalents. A quote calculates the executable result.':'Let Alio choose: settlement asset first, then eligible assets with verified direct or multi-hop routes.');
 for(const row of data.discovered){
  const a=row.asset,key=a.type==='native'?'native':a.type+':'+a.code+':'+a.issuer;
  const box=text(editor,undefined,'div','asset-editor');const label=text(box,undefined,'label');const check=document.createElement('input');check.type='checkbox';check.checked=row.eligible&&!preferences.excluded.includes(key);check.disabled=!row.eligible||!manual||Boolean(judgeMode&&!judgePlan(judgeMode).sources.some(a=>judgeAssetId(a)===key));check.onchange=()=>{preferences.excluded=preferences.excluded.filter(x=>x!==key);if(!check.checked)preferences.excluded.push(key)};label.append(check,document.createTextNode(a.code||a.type));text(box,formatBalance(row.spendable||'0',a.code||a.type)+' spendable','b');text(box,row.reason||'Route and exact spending checked in your quote','small');
  if(manual&&row.eligible&&(!judgeMode||judgePlan(judgeMode).sources.some(a=>judgeAssetId(a)===key))){const controls=text(box,undefined,'div','asset-controls');const limitLabel=text(controls,'Maximum '+a.code+' to spend','label');limitLabel.style.display='block';const cap=document.createElement('input');cap.type='text';cap.inputMode='decimal';cap.value=preferences.limits[key]??row.spendable;preferences.limits[key]=cap.value;cap.setAttribute('aria-label','Maximum '+a.code+' to spend');cap.onchange=()=>{preferences.limits[key]=cap.value};limitLabel.append(cap);const rankLabel=text(controls,'Preferred spending order','label');rankLabel.style.display='block';const rank=document.createElement('select');rank.setAttribute('aria-label',a.code+' spending order');for(let n=0;n<data.discovered.length;n++){const o=document.createElement('option');o.value=key;o.textContent=String(n+1);rank.append(o)}rank.selectedIndex=preferences.order.includes(key)?preferences.order.indexOf(key):data.discovered.indexOf(row);rank.onchange=()=>{const order=preferences.order.length?[...preferences.order]:data.discovered.filter(x=>x.eligible).map(x=>x.asset.type==='native'?'native':x.asset.type+':'+x.asset.code+':'+x.asset.issuer);const before=order.indexOf(key);if(before>=0)order.splice(before,1);order.splice(rank.selectedIndex,0,key);preferences.order=order};rankLabel.append(rank);text(box,'Uncheck to exclude. Set a cap to use a partial balance. Direct settlement retains priority.','small')}
  const details=text(box,undefined,'details');text(details,'Asset details','summary');text(details,'Total balance: '+formatAsset(row.balance,a.code||a.type));if(a.issuer)text(details,'Issuer: '+a.issuer,'code');if(row.reserve)text(details,'Reserved: '+formatAsset(row.reserve,'XLM'));text(details,'Sponsorship affects account and trustline reserves separately from transaction fees.');
 }
}
async function prepare(){
 if(wallet.kind==='freighter')await network();
 if(judgeMode){const current=await api('balances');if(!judgeReadiness(current.discovered,judgeMode).ready)throw Error('Demo source balances changed. Return to Judge Demo and refresh.')}
 stage('Finding executable payment routes');
 if(judgeMode)preferences=persistJudgePreferences(sessionStorage,id,wallet.b,judgeMode,preferences);
 const q=await api('checkoutQuote',{preferences});quote=q;const tx=S.TransactionBuilder.fromXDR(q.xdr,S.Networks.TESTNET);
 if(q.buyer!==wallet.b||q.merchant!==intent.merchant||JSON.stringify(q.settlement)!==JSON.stringify(intent.settlement)||raw(q.amount)!==raw(intent.amount))throw Error('Merchant checkout terms changed');
 const memo=new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(paymentCommitment(q))));reviewPayment(q,tx,memo);
 if(judgeMode){const result=checkJudgeQuote(q,judgeMode,wallet.b,preferences.limits);if(!result.split){clear();stage('The current quote uses one source');text($('#checkout-details'),'Nothing has been paid. EURC or XLM could cover this quote alone. To see both contribute, accept the suggested smaller limit and review a new quote.');if(result.suggestion){const s=result.suggestion;button('Cap '+s.code+' at '+s.cap+' and requote',async()=>{preferences.limits[s.id]=s.cap;editing=false;await load()})}button('Edit source caps',async()=>{editing=true;await load()},true);anchor($('#checkout-actions'),'View historical proof','/demo#proofs','btn light');return}}
 clear();stage('Review your payment');
 const guidance=text($('#checkout-details'),q.legs.length>1?'Pay with a combination of assets from your wallet. Alio converts them together to pay the merchant.':'Use the asset below to pay the merchant.','p','checkout-guidance');
 text($('#checkout-details'),'From your wallet','h3');
 const technical=text($('#checkout-details'),undefined,'details','payment-technical');text(technical,'Exchange and asset details','summary');
 for(const leg of q.legs){
  const row=text($('#checkout-details'),undefined,'div','quote-leg');const heading=text(row,undefined,'div','payment-source-heading');text(heading,leg.asset.code,'span');text(heading,formatAsset(leg.expected,leg.asset.code),'b');
  text(row,'Maximum you approve: '+formatAsset(leg.max,leg.asset.code),'small');
  const d=text(technical,undefined,'div','payment-technical-leg');text(d,leg.asset.code,'h3');paymentFacts(d,[['Expected spend',formatAsset(leg.expected,leg.asset.code)],['Maximum you authorize',formatAsset(leg.max,leg.asset.code)],['Pays toward the order',formatAsset(leg.out,q.settlement.code)],['Payment route',leg.asset.code===q.settlement.code&&leg.asset.issuer===q.settlement.issuer&&!leg.path.length?'Direct '+q.settlement.code+' payment':[leg.asset.code,...leg.path.map(a=>a.code||'XLM'),q.settlement.code].join(' \u2192 ')],['Source issuer',leg.asset.issuer]]);
 }
 const settlement=text($('#checkout-details'),undefined,'div','payment-settlement');text(settlement,'Merchant receives exactly','span');text(settlement,formatAsset(q.amount,q.settlement.code),'strong');
 text($('#checkout-details'),'Network fee: 0 XLM. Alio covers it.','p','checkout-fee');
 if(judgeMode){text(technical,'Both displayed assets contribute to this order in the same transaction. The source limits deliberately demonstrate a split payment.');}
 if(q.liquidityDisclosure)text(technical,q.liquidityDisclosure,'small');
 // Keep the optional technical explanation after the compact payment summary.
 $('#checkout-details').append(technical);
 const consent=text($('#checkout-details'),wallet.kind==='freighter'?'Next, your wallet will ask you to approve this payment. Check the amounts before confirming.':'Approve once to pay with this disposable test wallet. No real money is used.','p','checkout-consent');
 const expires=text($('#checkout-details'),'','p','quote-clock');
 const approve=button('Approve payment',async()=>{
  if(Date.now()/1000>=q.expires-3)throw Error('Quote expired. Edit and request a fresh quote.');reviewPayment(q,tx,memo);stage(wallet.kind==='freighter'?'Approve in your wallet':'Approving your test payment');guidance.textContent=wallet.kind==='freighter'?'Open the Freighter / Varial extension to confirm or reject. Nothing has been sent by Alio yet.':'Keep this page open while Alio prepares your approved payment.';consent.textContent='Do not start another payment while this approval is open.';
  let signed;try{
  if(wallet.kind==='freighter'){await network();const r=await approval(Freighter.signTransaction(q.xdr,{networkPassphrase:S.Networks.TESTNET,address:wallet.b}));if(r.error||r.signerAddress!==wallet.b)throw Error('Wallet signature cancelled or account changed. No payment was submitted.');signed=r.signedTxXdr;await network()}
  else{const sig=await crypto.subtle.sign('Ed25519',wallet.key,tx.hash());tx.addSignature(wallet.b,btoa(String.fromCharCode(...new Uint8Array(sig))));signed=tx.toXDR()}
  const signedTx=S.TransactionBuilder.fromXDR(signed,S.Networks.TESTNET);if(BufferlessHex(signedTx.hash())!==q.hash)throw Error('Wallet changed the quoted transaction');
  }catch(e){stage('Payment not sent');guidance.textContent='No payment was submitted by Alio. Review the message below before trying again.';consent.textContent='You can change your payment assets or request a fresh quote.';throw e}
  clear();stage('Submitting and verifying settlement');button('Check existing payment',load,true);
  try{await api('checkoutSubmit',{signedXdr:signed});await load()}catch(e){stage('Payment needs a status check');text($('#checkout-details'),paymentAvailabilityMessage(e.message)+' Check this existing payment before approving anything else.');}
 });
 button('Change payment assets',async()=>{editing=true;await load()},true);button('Cancel review',async()=>{clear();quote=null;editing=false;stage('Payment review cancelled');text($('#checkout-details'),'No payment was submitted. Your order remains available.');button('Review again',load);anchor($('#checkout-actions'),'View Activity','/activity','btn light')},true);const refresh=button('Refresh quote',async()=>{editing=false;await load()},true);refresh.hidden=true;const tick=()=>{const left=Math.max(0,Math.floor(q.expires-Date.now()/1000-3));expires.textContent=left?'These amounts are valid for '+left+' seconds.':'These amounts have expired. Nothing was submitted. Refresh to see current amounts.';approve.dataset.expired=left?'':'true';approve.disabled=busy||!left;refresh.hidden=!!left};tick();clock=setInterval(tick,1000);
}
const BufferlessHex=b=>Array.from(b,n=>n.toString(16).padStart(2,'0')).join('');
$('#checkout-disconnect').onclick=async()=>{if(busy)return;busy=true;$('#checkout-disconnect').disabled=true;try{await disconnect()}catch(e){status(e.message)}finally{busy=false;$('#checkout-disconnect').disabled=false}};
window.addEventListener('offline',()=>status('Connection lost. Check this existing payment when you reconnect.'));
window.addEventListener('focus',()=>{if(!busy&&wallet?.kind==='freighter')network().catch(e=>{quote=null;clear();status(e.message);button('Reconnect wallet',connect)})});
try{wallet=await storage('active');await load()}catch(e){status(e.message);button('Check existing payment',load,true)}
