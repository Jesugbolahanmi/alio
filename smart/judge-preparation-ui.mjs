import {PREPARATION_AMOUNT,preparationCap,preparationPending,reviewPreparation} from './judge-preparation-core.mjs';
let sdkPromise;
async function sdk(){
 if(globalThis.StellarSdk)return globalThis.StellarSdk;
 sdkPromise??=new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='/sdk.js';s.onload=()=>resolve(globalThis.StellarSdk);s.onerror=()=>{sdkPromise=null;reject(Error('Wallet library unavailable'))};document.head.append(s)});
 return sdkPromise;
}
const add=(root,tag,text)=>{const n=document.createElement(tag);n.textContent=text;root.append(n);return n};
export function preparationUI({root,wallet,api,changed,pending}){
 let state={status:'NONE'},working=false,cap='5',clock,errorText='';
 const note=add(root,'p',''),error=add(root,'p',''),controls=add(root,'div','');
 note.setAttribute('role','status');error.setAttribute('role','alert');
 const blocked=()=>working||preparationPending(state)||state.status==='QUOTED'||state.status==='UNKNOWN';
 function action(label,fn,loading='Checking preparation...'){
  const b=add(controls,'button',label);b.type='button';b.onclick=async()=>{
   if(working)return;working=true;errorText='';error.textContent='';pending(true);root.setAttribute('aria-busy','true');note.textContent=loading;
   for(const n of controls.querySelectorAll('button,input'))n.disabled=true;
   try{await fn()}catch(e){errorText=preparationPending(state)?'The outcome is not confirmed. Check the existing preparation below; do not approve another.':String(e.message);}
   finally{working=false;root.setAttribute('aria-busy','false');render();controls.querySelectorAll('button')[0]?.focus?.()}
  };return b;
 }
 function render(){
  clearInterval(clock);controls.replaceChildren();error.textContent=errorText;error.hidden=!errorText;pending(blocked());
  if(state.status==='UNKNOWN'){
   note.textContent='Preparation status could not be checked. Keep this wallet and check again before continuing.';
   action('Check preparation status',refresh);return;
  }
  if(preparationPending(state)){
   note.textContent='EURC preparation is awaiting confirmation. No purchase was submitted.';
   action('Check preparation status',async()=>{await refresh();if(state.status==='SETTLED')changed()});
   const details=add(controls,'details','');add(details,'summary','Preparation reference');add(details,'code',state.quote.id);return;
  }
  if(state.status==='SETTLED'){
   note.textContent='EURC is ready. Your purchase still needs separate approval.';
   add(controls,'p',state.proof.receivedEURC+' EURC received using '+state.proof.spentXLM+' XLM.');
   const details=add(controls,'details','');add(details,'summary','Confirmed preparation receipt');add(details,'p','Ledger '+state.proof.ledger+'; fee 0.0000100 XLM');
   const link=add(details,'a','View preparation on Stellar');link.href='https://horizon-testnet.stellar.org/transactions/'+state.proof.hash;link.target='_blank';link.rel='noopener noreferrer';return;
  }
  if(!state.enabled){note.textContent=state.failure||'EURC preparation is unavailable on this instance. Use a funded Testnet wallet or explore the historical proof below.';if(state.status==='QUOTED')action('Cancel preparation review',async()=>{state=await api('judgePreparationCancel',{id:state.quote.id})});return}
  const w=wallet();
  if(!w?.key||w.kind==='freighter'){note.textContent='Use a disposable browser wallet to prepare EURC here.';return}
  if(state.status==='QUOTED'){
   const q=state.quote;note.textContent='Review this asset preparation. It does not buy the field guide.';
   add(controls,'p','You receive '+q.amount+' official EURC in your wallet.');
   add(controls,'p','Estimated cost: '+q.expected+' XLM. Maximum: '+q.cap+' XLM, plus a 0.0000100 XLM network fee.');
   const expiry=add(controls,'p',''),label=add(controls,'label',''),consent=document.createElement('input');consent.type='checkbox';
   label.append(consent,document.createTextNode(' I approve this quote and a maximum '+q.cap+' XLM debit.'));
   const approve=action('Approve EURC preparation',async()=>{
    if(!consent.checked)throw Error('Approve the displayed preparation quote first');
    const S=await sdk(),current=wallet(),tx=reviewPreparation(S,q,current.b,cap);
    const bytes=await crypto.subtle.sign('Ed25519',current.key,tx.hash());tx.addSignature(current.b,btoa(String.fromCharCode(...new Uint8Array(bytes))));
    state={...state,status:'RECOVERY_REQUIRED'};pending(true);note.textContent='Sending approved EURC preparation. Waiting for confirmation; no purchase is being made.';
    state=await api('judgePreparationSubmit',{id:q.id,signedXdr:tx.toXDR()});
    if(state.status==='SETTLED')changed();
   },'Checking your preparation approval...');
   approve.disabled=true;
   const fresh=action('Get a fresh preparation quote',async()=>{state=await api('judgePreparationQuote',{cap});cap=state.quote.cap},'Finding a fresh EURC route...');fresh.hidden=true;
   const tick=()=>{const left=Math.max(0,Math.floor(q.expires-Date.now()/1000-3));expiry.textContent=left?'Quote valid for '+left+' seconds.':'This quote expired. Nothing was submitted. Request a fresh quote.';approve.disabled=working||!consent.checked||!left;fresh.hidden=!!left};
   consent.onchange=tick;tick();clock=setInterval(tick,1000);clock.unref?.();
   action('Cancel preparation review',async()=>{state=await api('judgePreparationCancel',{id:q.id});state={...state,enabled:true,status:'CANCELLED'}},'Cancelling this review...');
   const details=add(controls,'details','');add(details,'summary','Asset and wallet details');add(details,'p','XLM to '+(q.path.length?'official USDC to ':'')+'official EURC. The intermediary USDC is not deposited into your wallet.');add(details,'code','Recipient: '+q.buyer);return;
  }
  note.textContent=state.status==='CANCELLED'?'Preparation review cancelled. Nothing was submitted.':state.failure||'Find a small official EURC amount, up to '+PREPARATION_AMOUNT+', within your XLM maximum. Review the live quantity and quote before anything is sent.';
  add(controls,'p','Your maximum is '+cap+' XLM, plus the network fee.');
  action('Get EURC preparation quote',async()=>{cap=preparationCap(cap);state=await api('judgePreparationQuote',{cap});cap=state.quote.cap},'Finding an EURC route within your maximum...');
  const details=add(controls,'details','');add(details,'summary','Change the XLM maximum');const label=add(details,'label','Maximum XLM (up to 25)'),input=document.createElement('input');input.type='text';input.inputMode='decimal';input.value=cap;input.setAttribute('aria-label','Maximum XLM for preparation');input.onchange=()=>{cap=input.value};label.append(input);
 }
 async function refresh(){
  if(!wallet())return;
  try{state=await api('judgePreparationStatus');if(state.quote)cap=state.quote.cap;errorText='';render()}
  catch(e){state={status:'UNKNOWN'};errorText='Refresh to check your existing preparation. No new transaction will be sent.';render();throw e}
 }
 return {refresh,reset(){clearInterval(clock);state={status:'NONE'};errorText='';render()}};
}
