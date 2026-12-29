import {judgeAssets,judgeAssetId,judgePlan,judgeReadiness,judgePreferences,judgeError,judgeOrder,saveJudgeCheckout} from './judge-core.mjs';
import {judgeProofs} from './judge-proofs.mjs';
const $=selector=>document.querySelector(selector);
const el=(tag,text)=>{const node=document.createElement(tag);if(text!==undefined)node.textContent=text;return node};
let wallet,rows=[],caps={},busy=false,ready=false,activityKnown=false;
const mode=()=>$('#judge-mode').value;
function message(text){$('#judge-status').textContent=text}
function buttonState(){$('#judge-start').disabled=busy||!wallet||!ready||!activityKnown||!$('#judge-consent').checked;$('#judge-refresh').disabled=busy;$('#judge-mode').disabled=busy}
async function api(action,body={}){
 if(!wallet)throw Error('Connect a Testnet wallet first');
 const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,b:wallet.b,token:wallet.token,...body}),signal:AbortSignal.timeout(45000)});
 const result=await response.json();if(!response.ok)throw Error(result.error||'Payment service unavailable');return result;
}
async function savedWallet(){return new Promise((resolve,reject)=>{
 const request=indexedDB.open('alio-store-v5',1);request.onupgradeneeded=()=>request.result.createObjectStore('keys');request.onerror=()=>reject(Error('Wallet storage unavailable'));
 request.onsuccess=()=>{const db=request.result,tx=db.transaction('keys','readonly'),read=tx.objectStore('keys').get('active');tx.oncomplete=()=>{const value=read.result;db.close();resolve(value?{b:value.b,token:value.token}:null)};tx.onerror=()=>reject(Error('Wallet storage unavailable'))};
})}
function renderBalances(){
 const box=$('#judge-balances');box.replaceChildren();
 const state=judgeReadiness(rows,mode());ready=state.ready;
 if(mode()==='USDC')box.append(el('p',state.zeroUSDC?'Zero official USDC confirmed in the latest account response.':'This wallet holds USDC. Connect a separate zero-USDC Testnet wallet for this example.'));
 for(const a of judgePlan(mode()).sources){
  const id=judgeAssetId(a),row=rows.find(r=>judgeAssetId(r.asset)===id),item=el('div');item.className='judge-balance';
  item.append(el('b',a.code),el('span',row?row.spendable+' spendable':'No authorized balance found'));
  const label=el('label','Maximum '+a.code+' to spend'),input=el('input');input.type='text';input.inputMode='decimal';input.setAttribute('aria-label','Demo maximum '+a.code);input.value=caps[id]??row?.spendable??'0';caps[id]=input.value;
  input.onchange=()=>{caps[id]=input.value};label.append(input);item.append(label);
  if(!row?.eligible)item.append(el('small',row?.reason||'Fund the pinned asset and refresh.'));box.append(item);
 }
 if(state.missing.length)box.append(el('p','Needed: '+state.missing.map(a=>a.code).join(' + ')+'. Setup and liquidity availability are independent.'));
 buttonState();
}
async function refresh(){
 if(busy)return;message('Checking live balances and existing payments...');busy=true;ready=false;activityKnown=false;buttonState();
 try{
  wallet=await savedWallet();
  if(!wallet){$('#judge-identity').textContent='No wallet connected in this browser. Use the connection link to select Testnet and verify ownership.';$('#judge-balances').replaceChildren();return}
  $('#judge-identity').textContent='Connected session · '+wallet.b;
  $('#judge-friendbot').href='https://friendbot.stellar.org/?addr='+encodeURIComponent(wallet.b);
  const balances=await api('balances');rows=balances.discovered;renderBalances();
  const activity=await api('activity');activityKnown=true;
  const pending=activity.payments.find(p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p.status));
  if(pending){ready=false;const link=el('a','Check existing payment');link.href='/activity/'+pending.id;$('#judge-balances').append(link);message('A payment outcome is uncertain. Recover the existing payment before starting another demo.')}
  else message('Live account response checked at '+new Date().toLocaleTimeString()+'. Routes and prices are checked only when you request your quote.');
 }catch(error){const state=judgeError(error);message(state.title+'. '+state.detail);ready=false}
 finally{busy=false;buttonState()}
}
$('#judge-refresh').onclick=refresh;
$('#judge-mode').onchange=()=>{caps={};$('#judge-consent').checked=false;refresh()};
$('#judge-consent').onchange=buttonState;
$('#judge-start').onclick=async()=>{
 if(busy||!$('#judge-consent').checked)return;busy=true;message('Rechecking balances and opening your existing demo order...');buttonState();
 try{
  // Recheck immediately before creating/recovering the same idempotent order.
  const balances=await api('balances'),preferences=judgePreferences(balances.discovered,mode(),caps);
  const activity=await api('activity');if(activity.payments.some(p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p.status)))throw Error('A payment is pending. Open Activity and check its existing status.');
  const id=judgeOrder(sessionStorage,wallet.b,mode(),()=>crypto.randomUUID()),plan=judgePlan(mode());
  const result=await api('demoCheckout',{id,limit:plan.amount,settlement:mode()});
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
refresh();
