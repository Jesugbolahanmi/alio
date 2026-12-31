import {judgeAssets,judgeAssetId,judgePlan,judgeReadiness,judgePreferences,judgeError,sharedJudgeOrder,saveJudgeCheckout} from './judge-core.mjs';
import {withDemoLock} from './demo-recovery.mjs';
import {judgeProofs} from './judge-proofs.mjs';
import {preparationUI} from './judge-preparation-ui.mjs';
const $=selector=>document.querySelector(selector);
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
let wallet,capBuyer,editedCaps=new Set(),rows=[],caps={},busy=false,ready=false,activityKnown=false,preparing=false;
const mode=()=>$('#judge-mode').value;
function message(text){$('#judge-status').textContent=text}
function journey(){
 $('#judge-create').hidden=Boolean(wallet);
 $('#judge-preparation-section').hidden=!wallet||mode()!=='USDC';
 $('#judge-checkout-step').hidden=!wallet||!ready||preparing;
 $('#judge-refresh').hidden=!wallet;
 const step=!wallet?0:(!ready||preparing)?1:2;
 $('#live-title').textContent=['1. Create your free test wallet','2. Prepare your test balances','3. Review your payment'][step];
 $('#judge-next').textContent=['A disposable wallet keeps this demo separate from your own funds.','Your wallet exists. EURC preparation needs its own review and approval.','No purchase has been made. Review both contributions before you pay.'][step];
 document.querySelectorAll('.judge-steps li').forEach((li,i)=>{if(i===step)li.setAttribute('aria-current','step');else li.removeAttribute('aria-current')});
}
function buttonState(){$('#judge-start').disabled=busy||preparing||!wallet||!ready||!activityKnown||!$('#judge-consent').checked;$('#judge-refresh').disabled=busy;$('#judge-mode').disabled=busy}
async function api(action,body={}){
 if(!wallet)throw Error('Connect a Testnet wallet first');
 const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,b:wallet.b,token:wallet.token,...body}),signal:AbortSignal.timeout(45000)});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Payment service unavailable');return result;
}
async function savedWallet(){return new Promise((resolve,reject)=>{
 const request=indexedDB.open('alio-store-v5',1);request.onupgradeneeded=()=>request.result.createObjectStore('keys');request.onerror=()=>reject(Error('Wallet storage unavailable'));
 request.onsuccess=()=>{const db=request.result,tx=db.transaction('keys','readonly'),read=tx.objectStore('keys').get('active');tx.oncomplete=()=>{const value=read.result;db.close();resolve(value?{b:value.b,token:value.token,kind:value.kind,key:value.key}:null)};tx.onerror=()=>reject(Error('Wallet storage unavailable'))};
})}
function renderBalances(){
 const box=$('#judge-balances');box.replaceChildren();
 const state=judgeReadiness(rows,mode());ready=state.ready;
 box.append(el('h3','Your starting balances'));
 if(mode()==='USDC')box.append(el('p',state.zeroUSDC?'USDC: 0 — ready for the zero-USDC example.':'This wallet holds USDC. Connect a separate zero-USDC Testnet wallet for this example.'));
 const limits=el('details');limits.className='judge-limits';limits.append(el('summary','Optional spending limits'));
 for(const a of judgePlan(mode()).sources){
  const id=judgeAssetId(a),row=rows.find(r=>judgeAssetId(r.asset)===id),item=el('div');item.className='judge-balance';
  item.append(el('b',a.code),el('span',row?row.spendable+' spendable':'No authorized balance found'));
  const label=el('label','Maximum '+a.code+' to spend'),input=el('input');input.type='text';input.inputMode='decimal';input.setAttribute('aria-label','Demo maximum '+a.code);input.value=editedCaps.has(id)?caps[id]:(row?.spendable??'0');caps[id]=input.value;
  input.onchange=()=>{caps[id]=input.value;editedCaps.add(id)};label.append(input);limits.append(label);
  if(!row?.eligible)item.append(el('small',a.code==='EURC'&&state.zeroUSDC?'Prepare EURC.':row?.reason||'Add test assets, then refresh.'));box.append(item);
 }
 box.append(limits);journey();buttonState();
}
async function refresh(){
 if(busy)return;message('Checking live balances and existing payments...');busy=true;ready=false;activityKnown=false;buttonState();
 try{
  wallet=await savedWallet();
  if(capBuyer!==wallet?.b){caps={};rows=[];editedCaps.clear();capBuyer=wallet?.b;preparation.reset()}
  if(!wallet){$('#judge-identity').textContent='No wallet connected in this browser.';$('#judge-balances').replaceChildren();message('Create a free test wallet to begin.');journey();return}
  $('#judge-identity').textContent='Connected session · '+wallet.b;
  $('#judge-friendbot').href='https://friendbot.stellar.org/?addr='+encodeURIComponent(wallet.b);
  const balances=await api('balances');rows=balances.discovered;renderBalances();
  await preparation.refresh();
  const activity=await api('activity');activityKnown=true;
  const pending=activity.payments.find(p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p.status));
  if(pending){ready=false;const link=el('a','Check existing payment');link.href='/activity/'+pending.id;$('#judge-balances').append(link);message('A payment outcome is uncertain. Recover the existing payment before starting another demo.')}
  else message(preparing?'Check the preparation panel below before continuing.':ready?'Balances checked. You can now request your payment quote.':!judgeReadiness(rows,mode()).zeroUSDC&&mode()==='USDC'?'This example needs a separate wallet with zero USDC.':rows.some(r=>r.asset.type==='native'&&!r.eligible)?'This wallet needs spendable test XLM. Open funding help below, then refresh.':'Wallet setup is complete. Prepare EURC to continue.');
 }catch(error){const state=judgeError(error);message(state.title+'. '+state.detail);ready=false}
 finally{busy=false;journey();buttonState()}
}
$('#judge-refresh').onclick=refresh;
$('#judge-mode').onchange=()=>{caps={};editedCaps.clear();$('#judge-consent').checked=false;refresh()};
$('#judge-consent').onchange=buttonState;
$('#judge-start').onclick=async()=>{
 if(busy||preparing||!$('#judge-consent').checked)return;busy=true;message('Rechecking balances and opening your existing demo order...');buttonState();
 try{
  // Recheck immediately before creating/recovering the same idempotent order.
  const balances=await api('balances'),preferences=judgePreferences(balances.discovered,mode(),caps);
  const activity=await api('activity');if(activity.payments.some(p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p.status)))throw Error('A payment is pending. Open Activity and check its existing status.');
  const result=await withDemoLock(navigator.locks,async()=>{
   const id=sharedJudgeOrder(localStorage,sessionStorage,wallet.b,mode(),()=>crypto.randomUUID()),plan=judgePlan(mode());
   return api('demoCheckout',{id,limit:plan.amount,settlement:mode()});
  });
  location.assign(saveJudgeCheckout(sessionStorage,result.checkoutURL,wallet.b,mode(),preferences));
 }catch(error){const state=judgeError(error);message(state.title+'. '+state.detail+' No payment was submitted by this page.');}
 finally{busy=false;buttonState()}
};
$('#judge-issuer').textContent='Official Testnet EURC issuer: '+judgeAssets.EURC.issuer;
for(const proof of judgeProofs){
 const card=el('article');card.className='judge-proof';card.append(el('span','HISTORICAL · '+proof.scope),el('h3',proof.title),el('p',proof.sources+' → '+proof.amount+' '+proof.settlement.code));
 const list=el('dl');for(const [key,value]of [['Network','Stellar Testnet'],['Operations',String(proof.operationCount)],['Ledger',String(proof.ledger)],['Closed (UTC)',proof.at||proof.chain?.closedAt||'See ledger record'],['Sources spent',proof.chain?.sources.map(s=>s.amount+' '+s.asset.code).join(' + ')||'See recorded evidence'],['Fee', (proof.chain?.feeStroops||proof.feeStroops||'See receipt')+' stroops'],['Fee payer',proof.chain?.feePayer||proof.feePayer||'See receipt'],['Recorded merchant before',proof.before],['Recorded merchant after',proof.after],['Delivery record',proof.delivery.filename+' · FULFILLED']])list.append(el('dt',key),el('dd',value));card.append(list,el('code',proof.hash));
 for(const [label,href]of [['Stellar Explorer receipt','https://stellar.expert/explorer/testnet/tx/'+proof.hash],['Horizon operations','https://horizon-testnet.stellar.org/transactions/'+proof.hash+'/operations'],['Sanitized source evidence',proof.evidence]]){const link=el('a',label);link.href=href;link.target='_blank';link.rel='noopener noreferrer';card.append(link)}
 const details=el('details');details.append(el('summary','Delivery evidence and limits'),el('p',(proof.delivery.digest?'Recorded re-download matched SHA-256 '+proof.delivery.digest+'. ':'Only a merchant fulfilment acknowledgement was recorded; a file download was not established. ')+'This application record is not proved by the blockchain. Historical balance snapshots are recorded evidence; the ledger credit can be independently checked. A historical receipt grants no product entitlement.'),el('code','Buyer: '+proof.buyer),el('code','Merchant: '+proof.merchant));details.append(el('p','Recorded starting balances: '+JSON.stringify(proof.starting)),el('p',proof.liquidity),el('p','Read-only rechecked: '+(proof.chain?.checkedAt||'See verification report')+'. If Testnet history resets, the recorded evidence remains readable but may no longer be independently queryable.'));card.append(details);$('#judge-gallery').append(card);
}
const preparation=preparationUI({root:$('#judge-preparation'),wallet:()=>wallet,api,changed:()=>setTimeout(refresh,0),pending:value=>{preparing=value;journey();buttonState()}});
refresh();
