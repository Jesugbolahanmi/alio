import {externalRegistry,pinExternal} from './external-policy.mjs';
import {inspect} from './xreview.mjs';
import {deliveryStatus} from './delivery.mjs';
const el=(tag,text,cls)=>{const e=document.createElement(tag);if(text!==undefined)e.textContent=text;if(cls)e.className=cls;return e};
const link=(text,href)=>{const a=el('a',text,'btn light');a.href=href;return a};
function save(name,data,type){const url=URL.createObjectURL(new Blob([data],{type}));const a=link('Download',url);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),10000);}
export async function externalCall(wallet,action,body={}){
 if(!wallet)throw Error('Connect a wallet first');
 const r=await fetch('/api/external',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({b:wallet.b,token:wallet.token,action,...body})});
 const value=await r.json();if(!r.ok)throw Error(value.error||'External request unavailable');return value;
}
let generation=0;
export async function renderServices(root,ctx){
 const generationId=++generation;root.replaceChildren();root.className='platform services-page';
 const header=el('section',undefined,'product-section');root.append(header);
 const message=el('p','','service-status');message.setAttribute('role','status');
 const action=(parent,text,fn)=>{const b=el('button',text);b.onclick=async()=>{b.disabled=true;message.textContent='';try{await fn()}catch(e){message.textContent=e.message}finally{if(b.isConnected)b.disabled=false}};parent.append(b);return b};
 const catalogue=await fetch('/service-catalogue').then(r=>r.ok?r.json():{services:[]});if(generationId!==generation||!root.isConnected)return;
 const id=ctx.serviceId,orderId=ctx.orderId;
 if(orderId){
  header.append(el('span','Private purchase · Stellar Testnet','badge'),el('h1','Your service purchase'),message);
  if(!ctx.wallet){header.append(el('p','Connect the wallet that approved this order.'),link('Connect wallet','/#wallet'));return;}
  const o=await externalCall(ctx.wallet,'orders',{id:orderId});if(generationId!==generation)return;
  const status=deliveryStatus(o);header.append(el('h2',o.name),el('p',o.provider),el('span',status.label,'badge'),el('p',o.amount+' test USDC'));
  if(o.error)header.append(el('p',o.error));
  if(o.data?.fortune){const result=el('article',undefined,'fortune-result');result.append(el('small','For entertainment'),el('h2',o.data.fortune));const numbers=el('div',undefined,'lucky-numbers');for(const n of o.data.luckyNumbers)numbers.append(el('span',String(n)));result.append(numbers);header.append(result);action(result,'Copy fortune',async()=>{await navigator.clipboard.writeText(o.data.fortune+'\nLucky numbers: '+o.data.luckyNumbers.join(', '));message.textContent='Fortune copied';});}
  if(o.data?.svg){const image=el('img');image.alt='Your purchased pet portrait';image.className='portrait-preview';const url=URL.createObjectURL(new Blob([o.data.svg],{type:'image/svg+xml'}));image.onload=()=>URL.revokeObjectURL(url);image.src=url;header.append(image);action(header,'Download SVG',()=>save('alio-pet-portrait.svg',o.data.svg,'image/svg+xml'));}
  if(o.proof){const details=el('details');details.append(el('summary','Verified payment receipt'),el('pre',JSON.stringify({...o,data:undefined},null,2)));header.append(details,link('View on Stellar explorer','https://stellar.expert/explorer/testnet/tx/'+o.hash));action(header,'Download receipt',()=>save('alio-service-receipt-'+o.id+'.json',JSON.stringify({...o,data:undefined},null,2),'application/json'));}
  action(header,'Check existing order',()=>renderServices(root,ctx));header.append(link('View Activity','/activity'));return;
 }
 if(!id){
  header.append(el('span','Digital services · Stellar Testnet','badge'),el('h1','Something useful.\nOne simple payment.'),el('p','Explore independent digital services alongside Alio’s own tools. Each purchase shows its provider, price and delivery status.','lead'));
  const grid=el('div',undefined,'steps-grid');header.append(grid);
  for(const service of catalogue.services){const card=el('article',undefined,'panel');card.append(el('small',service.category),el('h2',service.name),el('p',service.provider),el('p',service.id==='fortune'?'A short fortune and six lucky numbers. For entertainment.':'Turn a pet photo into a downloadable illustration.'),el('b',service.price+' test USDC'),el('p',service.state==='AVAILABLE'?'Available on Stellar Testnet':'Not available for public checkout'),link('View service','/services/'+service.id));grid.append(card);}
  const firstParty=el('section',undefined,'product-section');firstParty.append(el('h2','Made by Alio'),el('p','QR Studio generates scannable SVG codes with your purchased API access.'),link('Explore QR Studio','/store/products/qr-studio'),link('Browse 20 downloads','/store'),link('Protocol test endpoints','/#api'));root.append(firstParty);return;
 }
 const service=catalogue.services.find(s=>s.id===id),policy=externalRegistry[id];
 if(!service||!policy){header.append(el('h1','Service not found'),link('Explore services','/services'));return;}
 header.append(el('span',service.category+' · Stellar Testnet','badge'),el('h1',service.name),el('p',id==='fortune'?'A little surprise for your day.':'Turn your favourite pet photo into a keepsake.','lead'),el('p','Provided independently by '+service.provider),el('h2',service.price+' test USDC'),el('p','Exact-asset payment only. This service requires Testnet USDC; it does not use Alio’s multi-asset Store checkout. The provider’s facilitator sponsors the network fee.'),message);
 if(service.state!=='AVAILABLE'){header.append(el('p',id==='portrait'?'Generation was tested with a synthetic image. Public uploads remain disabled while provider privacy, recovery and hosted delivery checks are completed.':'This provider is still being verified. No payment can be started.'),link('Explore the Store','/store'));return;}
 if(!ctx.wallet){header.append(el('p','Connect a funded Stellar Testnet wallet to continue.'),link('Connect wallet','/#wallet'));return;}
 let input={topic:'luck'},file;
 if(id==='fortune'){header.append(el('p','A real response from the external service. For entertainment only.'));const label=el('label','Choose a topic');const select=el('select');select.setAttribute('aria-label','Fortune topic');for(const topic of ['wisdom','luck','love','work','adventure'])select.add(new Option(topic,topic));select.value='luck';select.onchange=()=>{input.topic=select.value};label.append(select);header.append(label);}
 else{const upload=el('input');upload.type='file';upload.accept='image/png,image/jpeg,image/webp';upload.setAttribute('aria-label','Pet photo');upload.onchange=()=>{file=upload.files[0]};const consent=el('input');consent.type='checkbox';consent.onchange=()=>{input.consent=consent.checked};const label=el('label');label.append(consent,document.createTextNode('I authorize sending this pet image to the independent provider for processing.'));header.append(upload,el('p','JPEG, PNG or WebP, up to 3 MB and 4096 pixels per side. Alio removes image metadata. The provider processes a copy externally.'),label);}
 action(header,id==='fortune'?'Get my fortune':'Review portrait order',async()=>{
  if(id==='portrait'){if(!file||file.size>3000000||!input.consent)throw Error('Choose an eligible image and approve external processing');input.image=await new Promise((resolve,reject)=>{const reader=new FileReader();reader.onload=()=>resolve(reader.result);reader.onerror=reject;reader.readAsDataURL(file)});}
  message.textContent='Checking the provider and preparing your payment…';const q=await externalCall(ctx.wallet,'prepare',{sku:id,id:crypto.randomUUID(),input});
  const a=pinExternal(q.terms,id,q.terms.resource.url);inspect(StellarSdk,q.encoded,ctx.wallet.b,a);if(Date.now()>=q.expires)throw Error('Quote expired before approval. No payment submitted.');
  const review=el('article',undefined,'panel');review.append(el('h2','Review your payment'),el('p',service.price+' test USDC to '+service.provider),el('code',a.payTo),el('p','Network fee sponsored by the provider’s facilitator. Quote expires at '+new Date(q.expires).toLocaleTimeString()+'. Payment and external delivery are separate.'),el('p','If the response is lost after authorization, check this order in Activity. Alio will not automatically pay again.'));header.replaceChildren(review,message);
  action(review,'Approve '+service.price+' test USDC',async()=>{if(Date.now()>=q.expires)throw Error('Quote expired. No payment submitted.');const signature=await ctx.signAuth(q.encoded,a);message.textContent='Confirming payment and delivery…';await externalCall(ctx.wallet,'pay',{id:q.id,signature});location.href='/services/orders/'+q.id;});
  review.append(link('Cancel approval','/services/'+id),link('Check this order','/services/orders/'+q.id));message.textContent='';
 });
}
