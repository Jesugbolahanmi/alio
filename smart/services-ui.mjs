import {paymentCommitment,reviewPayment} from '../payment/review.mjs';
import {externalRegistry,pinExternal} from './external-policy.mjs';
import {inspect} from './xreview.mjs';
import {deliveryStatus,paymentAvailabilityMessage} from './delivery.mjs';
import {formatUSDC,formatAsset} from './amounts.mjs';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const link=(text,href)=>{const a=el('a',text,'btn light');a.href=href;if(href==='/#wallet')a.dataset.walletReturn=location.pathname;return a};
function save(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=link('Download',url);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
export async function externalCall(wallet,action,body={},signal){
 if(!wallet)throw Error('Connect a wallet first');
 const r=await fetch('/api/external',{signal,method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({b:wallet.b,token:wallet.token,action,...body})});
 const value=await r.json();if(!r.ok)throw Error(value.error||'External request unavailable');return value;
}
let generation=0;
export async function renderServices(root,ctx){
 const generationId=++generation;root.replaceChildren();root.className='platform services-page';
 const header=el('section',undefined,'product-section');root.append(header);
 const message=el('p','','service-status');message.setAttribute('role','status');
 let busy=false;
 const action=(parent,text,fn)=>{const b=el('button',text);b.onclick=async()=>{if(busy)return;busy=true;b.disabled=true;message.textContent='';try{await fn()}catch(e){message.textContent=paymentAvailabilityMessage(e.message)}finally{busy=false;if(b.isConnected)b.disabled=false}};parent.append(b);return b};
 const loading=el('div','Checking service availability...','loading-placeholder');loading.setAttribute('role','status');header.append(loading);let catalogue;
 try{const r=await fetch('/service-catalogue');if(!r.ok)throw Error();catalogue=await r.json()}catch{loading.remove();header.append(el('h1','Services temporarily unavailable'),el('p','No payment has been started. Try again later or browse the Store.'),link('Explore the Store','/store'));return}
 loading.remove();if(generationId!==generation||!root.isConnected)return;
 const id=ctx.serviceId,orderId=ctx.orderId;
 if(orderId){
  header.append(el('span','Private purchase · Stellar Testnet','badge'),el('h1','Your service purchase'),message);
  if(!ctx.wallet){header.append(el('p','Connect the wallet that approved this order.'),link('Connect wallet','/#wallet'));return;}
  const o=await externalCall(ctx.wallet,'orders',{id:orderId});if(generationId!==generation)return;
  const status=deliveryStatus(o);header.append(el('h2',o.name),el('p',o.provider),el('span',status.label,'badge'),el('p',formatUSDC(o.amount)));
  if(o.conversion?.settled)header.append(el('p',formatUSDC(o.conversion.amount)+' converted into your wallet. This conversion is separate from the purchase.'),link('View conversion','https://stellar.expert/explorer/testnet/tx/'+o.conversion.hash));
  if(o.status==='FUNDING_SUBMITTED')header.append(el('p','Checking the conversion. Do not submit another transaction.'),link('View transaction','https://stellar.expert/explorer/testnet/tx/'+o.fundingHash));
  if(['FUNDED','FUNDING_FAILED','FUNDING_UNAVAILABLE','FUNDING_QUOTED','AWAITING_PAYMENT'].includes(o.status)){
    if(o.kind==='portrait')header.append(el('p','Select the same photo again to continue.'));
    header.append(link('Continue order','/services/'+o.kind+'?resume='+o.id));
  }
  if(o.error)header.append(el('p',o.error));
  if(o.data?.fortune){const result=el('article',undefined,'fortune-result');result.append(el('small','For entertainment'),el('h2',o.data.fortune));const numbers=el('div',undefined,'lucky-numbers');for(const n of o.data.luckyNumbers)numbers.append(el('span',String(n)));result.append(numbers);header.append(result);action(result,'Copy fortune',async()=>{await navigator.clipboard.writeText(o.data.fortune+'\nLucky numbers: '+o.data.luckyNumbers.join(', '));message.textContent='Fortune copied';});}
  if(o.data?.svg){const image=el('img');image.alt='Your purchased pet portrait';image.className='portrait-preview';const url=URL.createObjectURL(new Blob([o.data.svg],{type:'image/svg+xml'}));image.onload=()=>URL.revokeObjectURL(url);image.src=url;header.append(image);action(header,'Download SVG',()=>save('alio-pet-portrait.svg',o.data.svg,'image/svg+xml'));}
  if(o.proof){const details=el('details');details.append(el('summary','Verified payment receipt'),el('pre',JSON.stringify({...o,data:undefined},null,2)));header.append(details,link('View on Stellar explorer','https://stellar.expert/explorer/testnet/tx/'+o.hash));action(header,'Download receipt',()=>save('alio-service-receipt-'+o.id+'.json',JSON.stringify({...o,data:undefined},null,2),'application/json'));}
  action(header,'Check existing order',()=>renderServices(root,ctx));header.append(link('View Activity','/activity'));return;
 }
 if(!id){
  header.append(el('span','Digital services · Stellar Testnet','badge'),el('h1','Something useful.\nOne simple payment.'),el('p','Explore independent digital services alongside Alio’s own tools. Each purchase shows its provider, price and delivery status.','lead'));
  const grid=el('div',undefined,'service-grid');header.append(grid);
  for(const service of catalogue.services){const card=el('article',undefined,'panel service-tile');card.append(el('small',service.category),el('h2',service.name),el('p',service.provider),el('p',service.id==='fortune'?'A short fortune and six lucky numbers. For entertainment.':'Turn a pet photo into a downloadable illustration.'),el('b',formatUSDC(service.price,{cents:true}),'service-price'),el('small',formatUSDC(service.price)+' · Testnet only, no monetary value'),el('p',service.state==='AVAILABLE'?'Available on Stellar Testnet':'Not available for public checkout'),link(service.state==='AVAILABLE'?'View service':'View availability','/services/'+service.id));grid.append(card);}
  const firstParty=el('section',undefined,'product-section');firstParty.append(el('h2','Made by Alio'),el('p','QR Studio generates scannable SVG codes with your purchased API access.'),link('Explore QR Studio','/store/products/qr-studio'),link('Browse 20 downloads','/store'),link('Protocol test endpoints','/#api'));root.append(firstParty);return;
 }
 const service=catalogue.services.find(s=>s.id===id),policy=externalRegistry[id];
 if(!service||!policy){header.append(el('h1','Service not found'),link('Explore services','/services'));return;}
 header.append(el('span',service.category+' · Stellar Testnet','badge'),el('h1',service.name),el('p',id==='fortune'?'A little surprise for your day.':'Turn your favourite pet photo into a keepsake.','lead'),el('p','Provided independently by '+service.provider),el('h2',formatUSDC(service.price,{cents:true})),el('p',formatUSDC(service.price)+' · Testnet only, no monetary value'),el('p',service.directAssetOnly?'This service requires Testnet USDC.':'Short on test USDC? Convert eligible assets in your wallet, then approve the service payment separately. An authorized USDC trustline is required. These are two transactions, not one atomic purchase.'),message);
 if(service.state!=='AVAILABLE'){header.append(el('span','Not available for public checkout','badge warning'),el('p',id==='portrait'?'Generation was tested with a synthetic image. Public uploads remain disabled while provider privacy, recovery and hosted delivery checks are completed.':'This provider is still being verified. No payment can be started.'),link('Explore the Store','/store'));return;}
 if(!ctx.wallet){header.append(el('p','Connect a funded Stellar Testnet wallet to continue.'),link('Connect wallet','/#wallet'));return;}
 let input={topic:'luck'},file;
 const resumeId=new URLSearchParams(location.search).get('resume');
 if(resumeId){
  const prior=await externalCall(ctx.wallet,'orders',{id:resumeId});
  if(prior.kind!==id)throw Error('Incorrect service for this order');
  if(prior.topic)input.topic=prior.topic;
 }
 if(id==='fortune'){header.append(el('p','A real response from the external service. For entertainment only.'));const label=el('label','Choose a topic');const select=el('select');select.setAttribute('aria-label','Fortune topic');for(const topic of ['wisdom','luck','love','work','adventure'])select.add(new Option(topic,topic));select.value=input.topic;select.disabled=!!resumeId;select.onchange=()=>{input.topic=select.value};label.append(select);header.append(label);}
 else{const upload=el('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';upload.setAttribute('aria-label','Pet photo');upload.onchange=()=>{file=upload.files[0]};const consent=el('input');consent.type='checkbox';consent.onchange=()=>{input.consent=consent.checked};const label=el('label');label.append(consent,document.createTextNode('I authorize sending this pet image to the independent provider for processing.'));header.append(upload,el('p','JPEG, PNG or WebP, up to 3 MB and 4096 pixels per side. Alio removes image metadata. The provider processes a copy externally.'),label);}
 const purchaseId=resumeId||crypto.randomUUID();
 const preferences={excluded:[],limits:{}};
 if(service.setup&&!resumeId&&ctx.wallet.kind==='freighter'){
   const {setupTx,eurKey}=await import('./fortune-setup.mjs');
   const panel=el('article',undefined,'panel');
   header.append(panel);
   panel.append(el('h2','Test with XLM and EURC'),el('p','Start with zero USDC. Add missing USDC and EURC trustlines and acquire 0.0000010 test EURC in your own account. This is separate from buying a fortune.'));
   const checkSetup=action(panel,'Check wallet setup',async()=>{
    panel.append(message);
    checkSetup.textContent='Checking wallet…';
    try{
    const {error,ready,plan}=await externalCall(ctx.wallet,'setupFortune',{},AbortSignal.timeout(20000));
    if(error){message.textContent=error;return}
    if(ready){panel.replaceChildren(el('h3','Wallet ready'),el('p','XLM and EURC setup complete. Choose Get my fortune below.'));return}
    if(!plan)throw Error('No setup result received. Please try again.');
    const tx=setupTx(StellarSdk,ctx.wallet.b,plan);
    const lines=[plan.addUsd?'USDC':'',plan.addEur?'EURC':''].filter(Boolean);
    panel.replaceChildren(el('h3','Review Testnet setup'),el('p','Your account '+ctx.wallet.b),
      el('p',lines.length?'Add '+lines.join(' and ')+' trustlines, limit 10 each. Additional minimum reserve '+lines.length*0.5+' XLM.':'Trustlines already present.'),
      el('p',(plan.buyEur?'Spend up to 0.015 XLM for 0.0000010 EURC via USDC. ':'')+'Network fee up to '+tx.fee+' stroops. No provider payment.'));
    action(panel,'Approve setup in Freighter',async()=>{
      panel.append(message);
      const hash=Array.from(tx.hash(),n=>n.toString(16).padStart(2,'0')).join('');
      const signature=await ctx.signFunding(tx,hash);
      const result=await externalCall(ctx.wallet,'setupFortune',{plan,signature});
      panel.replaceChildren(el('p',result.error||(result.ready?'Setup complete. Choose Get my fortune below.':'Check the setup transaction before continuing.')));
      if(result.hash)panel.append(link('View setup','https://stellar.expert/explorer/testnet/tx/'+result.hash));
    });
    }catch(e){
     message.textContent=e.name==='TimeoutError'?'Wallet check timed out. Try again.':e.message||'Wallet check failed. Please reconnect.';
    }finally{checkSetup.textContent='Check wallet setup'}
   });
   panel.append(message);
   const both=el('input');both.type='checkbox';both.checked=true;
   const label=el('label');label.append(both,document.createTextNode(' Require both assets, with caps of 0.003 XLM and 0.0000010 EURC.'));header.append(label);
   function configure(){
     preferences.order=both.checked?['native',eurKey]:[];
     preferences.limits=both.checked?{native:'0.003',[eurKey]:'0.0000010'}:{};
     preferences.both=both.checked;
   }
   both.onchange=configure;configure();
 }
 async function prepare(resume){
  if(!message.isConnected)header.append(message);
  message.textContent='Checking the provider and your payment options…';
  const q=await externalCall(ctx.wallet,'prepare',{sku:id,id:purchaseId,input,preferences,resume});
  const receipt='/services/orders/'+purchaseId;
  if(generationId!==generation||!root.isConnected)return;
  if(q.plan){
   const plan=q.plan;
   if(preferences.both&&(plan.legs.length!==2||!preferences.order.every(key=>plan.legs.some(l=>l.id===key))))throw Error('Both assets are required for this test. No conversion was submitted.');
   const tx=StellarSdk.TransactionBuilder.fromXDR(plan.xdr,StellarSdk.Networks.TESTNET);
   const memo=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(paymentCommitment(plan)));
   reviewPayment(plan,tx,new Uint8Array(memo));
   if(plan.buyer!==ctx.wallet.b||plan.funding.orderId!==purchaseId||plan.funding.price!==policy.price)throw Error('Funding details changed');
   const card=el('article',undefined,'panel');
   card.append(el('small','Step 1 of 2 · Convert in your wallet'),el('h2','Add '+formatUSDC(plan.amount)),
    el('p','Available '+formatUSDC(plan.funding.initial)+' · Required '+formatUSDC(policy.price)),
    el('p','Alio covers the conversion network fee. Your USDC stays with you if you cancel the service payment.'));
   for(const leg of plan.legs){
    const row=el('section',undefined,'funding-source');
    row.append(el('h3',leg.code+' contributes '+formatUSDC(leg.out,{approximate:true})),el('p','Estimated '+formatAsset(leg.expected,leg.code)+' · Maximum '+formatAsset(leg.max,leg.code)));
    if(leg.asset.issuer)row.append(el('code',leg.asset.issuer));
    if(leg.path.length)row.append(el('p','Via '+leg.path.map(a=>a.code).join(' → ')));
    const limit=el('input');limit.inputMode='decimal';limit.placeholder='Optional spending cap';
    limit.setAttribute('aria-label','Maximum '+leg.code+' to spend');limit.value=preferences.limits[leg.id]||'';
    row.append(limit);
    action(row,'Apply limit',async()=>{
      const value=limit.value.trim();
      if(!/^\d{1,12}(\.\d{1,7})?$/.test(value))throw Error('Enter a nonnegative amount with up to seven decimal places.');
      preferences.limits[leg.id]=value;await prepare(true);
    });
    action(row,'Exclude '+leg.code,async()=>{preferences.excluded.push(leg.id);await prepare(true)});
    card.append(row);
   }
   card.append(el('p','Review by '+new Date(plan.expires*1000).toLocaleTimeString()));
   action(card,'Approve conversion',async()=>{
    if(Date.now()>=plan.expires*1000)throw Error('Quote expired. Refresh your quote.');
    const signature=await ctx.signFunding(tx,plan.hash);
    message.textContent='Verifying your conversion…';
    let result;
    try{result=await externalCall(ctx.wallet,'fund',{id:purchaseId,quoteId:plan.id,signature})}
    catch{location.href=receipt;return}
    if(result.status==='FUNDED'){
      header.replaceChildren(el('h2','Conversion verified'),el('p','Your test USDC is in your wallet.'),message,link('Check order',receipt));
      return prepare(true);
    }
    location.href=receipt;
   });
   action(card,'Refresh quote',()=>prepare(true));
   card.append(link('Check order',receipt),link('Cancel','/services'));
   header.replaceChildren(card,message);message.textContent='';return;
  }
  if(!q.terms){
    message.textContent='';
    header.replaceChildren(el('p',paymentAvailabilityMessage(q.error||'Check your existing order before continuing.')),message,link('Check order',receipt));
    if(q.status==='FUNDING_UNAVAILABLE')action(header,'Retry with all eligible assets',()=>{preferences.excluded=[];preferences.limits={};return prepare(true)});
    return;
  }
  showPayment(q);
 }
 function showPayment(q){
  if(q.conversion?.settled)message.textContent='Converted '+formatUSDC(q.conversion.amount)+' into your wallet.';
  const a=pinExternal(q.terms,id,q.terms.resource.url);inspect(StellarSdk,q.encoded,ctx.wallet.b,a);if(Date.now()>=q.expires)throw Error('Quote expired before approval. No payment submitted.');
  const review=el('article',undefined,'panel');review.append(el('h2',q.conversion?.settled?'Step 2 of 2 · Approve service payment':'Review your payment'),el('p',formatUSDC(service.price)+' to '+service.provider),el('code',a.payTo),el('p','Network fee sponsored by the provider’s facilitator. Quote expires at '+new Date(q.expires).toLocaleTimeString()+'. Payment and external delivery are separate.'),el('p','If the response is lost after authorization, check this order in Activity. Alio will not automatically pay again.'));header.replaceChildren(review,message);
  action(review,'Approve '+formatUSDC(service.price),async()=>{if(Date.now()>=q.expires)throw Error('Quote expired. No payment submitted.');const signature=await ctx.signAuth(q.encoded,a);message.textContent='Confirming payment and delivery…';await externalCall(ctx.wallet,'pay',{id:q.id,signature});location.href='/services/orders/'+q.id;});
  review.append(link('Cancel approval','/services/orders/'+q.id),link('Check this order','/services/orders/'+q.id));if(!q.conversion?.settled)message.textContent='';
 }
 action(header,id==='fortune'?'Get my fortune':'Review portrait order',async()=>{
  if(id==='portrait'){if(!file||file.size>3000000||!input.consent)throw Error('Choose an eligible image and approve external processing');input.image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});}
  await prepare(!!resumeId);
 });
}
