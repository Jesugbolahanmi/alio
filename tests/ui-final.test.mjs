import test from 'node:test';import assert from 'node:assert/strict';import {walletContext,routeFor,sandboxSelection,sandboxAmounts} from '../smart/routing.mjs';import {formatBalance} from '../smart/amounts.mjs';
const products=[{sku:'focus'},{sku:'deck'}];
test('wallet context preserves only supported presentation selections and strips foreign terms',()=>{assert.deepEqual(walletContext({kind:'demo',amount:'10',price:'0',merchant:'attacker'},products),{kind:'demo',amount:'10'});assert.deepEqual(walletContext({kind:'store',sku:'deck'},products),{kind:'store',sku:'deck'});for(const bad of [{kind:'demo',amount:'100'},{kind:'demo',amount:'0'},{kind:'store',sku:'missing'},{kind:'return',path:'https://evil.example'},{kind:'return',path:'/pay/id#private-token'},null])assert.equal(walletContext(bad,products),null)});
test('documentation fragments never become a wallet or product route',()=>{for(const id of ['supported-assets','integration','api-reference','getting-started'])assert.equal(routeFor('/developers','#'+id),'developers');assert.equal(routeFor('/','#wallet/focus'),'wallet/focus')});
test('spendable display retains exact precision without rounding upward',()=>{assert.equal(formatBalance('0.006','XLM'),'0.006 XLM');assert.equal(formatBalance('9998.8112948','XLM'),'9,998.8112948 XLM');assert.equal(formatBalance('0.0000001','EURC'),'0.0000001 EURC')});

test('merchant and developer pages render a complete linked integration guide with verified settlement scope',async()=>{
 // Lightweight DOM fixture: exercises the real render functions without network calls
 // or wallet activity. Pixel/viewport checks require a browser; not claimed here.
 const {renderPlatform}=await import('../smart/platform.mjs');
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.value='';this.className='';this.classList={add:(...names)=>{this.className=[this.className,...names].filter(Boolean).join(' ')}}}
  append(...nodes){this.children.push(...nodes)}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(name,value){this.attrs[name]=value}
  set textContent(value){this.value=value;this.children=[]}
  get textContent(){return this.value+this.children.map(child=>child.textContent).join(' ')}
 }
 const root=new Element('main');
 const oldDocument=globalThis.document;
 globalThis.document={createElement:tag=>new Element(tag),createTextNode:value=>{const text=new Element('#text');text.textContent=value;return text},querySelector:selector=>selector==='#platform-view'?root:null};
 const flatten=node=>[node,...node.children.flatMap(flatten)];
 try{
  await renderPlatform('developers',{});
  let rendered=flatten(root);
  const section=rendered.find(node=>node.id==='integration');
  assert.ok(section,'developer guide anchor exists');
  const nodes=flatten(section),steps=nodes.find(node=>node.className==='integration-steps');
  assert.equal(steps.tag,'ol');
  assert.deepEqual(steps.children.map(li=>li.children[0].textContent),['Provision your merchant','Create the checkout','Verify and fulfil','Recover the original order']);
  for(const variable of ['ALIO_API_ORIGIN','ALIO_MERCHANT_ID','ALIO_MERCHANT_TOKEN','ALIO_MERCHANT_WEBHOOK_SECRET'])assert.ok(nodes.some(node=>node.tag==='code'&&node.textContent===variable),variable);
  assert.ok(nodes.some(node=>node.href==='https://github.com/Jesugbolahanmi/alio/blob/main/docs/INTEGRATION_GUIDE.md'));
  assert.ok(nodes.some(node=>node.href==='https://github.com/Jesugbolahanmi/alio/blob/main/evidence/live-multiasset/non-usdc-2026-12-28.json'));
  for(const hash of ['868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c','76289f1e9ea0065465b022b8b35b8b13e7255e94a640723265cfaeedb0cbb419','9026fe2f3588af984b0d4a52c654e18ee8a6e5298a430707df0f2fb15eccc7dc'])assert.ok(nodes.some(node=>node.href==='https://horizon-testnet.stellar.org/transactions/'+hash),hash);
  assert.match(section.textContent,/hosted non-USDC merchant provisioning is not verified/);
  assert.ok(rendered.some(node=>node.href==='/developers#integration'&&node.textContent==='Merchant integration guide'));
  await renderPlatform('merchants',{});
  rendered=flatten(root);
  assert.ok(rendered.some(node=>node.href==='/developers#integration'&&node.textContent==='Read the integration guide'));
  assert.match(root.textContent,/Public hosted acceptance is USDC/);
 }finally{globalThis.document=oldDocument}
});

test('sandbox selection permits only fixed receiver-supported assets and exact allowed amounts',()=>{
 assert.deepEqual(sandboxSelection({amount:'1'}),{settlement:'USDC',amount:'1'});
 assert.deepEqual(sandboxSelection({settlement:'XLM',amount:'0.06'}),{settlement:'XLM',amount:'0.06'});
 assert.deepEqual(sandboxSelection({settlement:'XLM',amount:'1.2'}),{settlement:'XLM',amount:'1.2'});
 for(const value of [{settlement:'EURC',amount:'1'},{settlement:'INK',amount:'1'},{settlement:'__proto__',amount:'1'},{settlement:null,amount:'1'},{settlement:{code:'XLM'},amount:'1'},{settlement:'USDC',amount:'0.06'},{settlement:'XLM',amount:1},{settlement:'XLM',amount:'100'}])assert.equal(sandboxSelection(value),null);
 assert.deepEqual(Object.keys(sandboxAmounts),['USDC','XLM']);
 assert.deepEqual(walletContext({kind:'demo',amount:'0.06',settlement:'XLM',merchant:'attacker'},products),{kind:'demo',amount:'0.06',settlement:'XLM'});
 assert.equal(walletContext({kind:'demo',amount:'1',settlement:'EURC'},products),null);
});

test('public sandbox renders asset choice and sends the selected fixed amount to checkout',async()=>{
 const {renderPlatform}=await import('../smart/platform.mjs');
 class E{
  constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this.value='';this._text='';this.className='';this.classList={add:(...v)=>{this.className=v.join(' ')}}}
  append(...v){this.children.push(...v)}
  prepend(...v){this.children.unshift(...v)}
  replaceChildren(...v){this.children=v}
  setAttribute(k,v){this.attrs[k]=v}
  set textContent(v){this._text=v;this.children=[]}
  get textContent(){return this._text+this.children.map(x=>x.textContent).join(' ')}
 }
 const root=new E('main'),old={document:globalThis.document,history:globalThis.history,location:globalThis.location};
 const originals=Object.fromEntries(['localStorage','navigator'].map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 const data=new Map();Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),removeItem:k=>data.delete(k)}});
 Object.defineProperty(globalThis,'navigator',{configurable:true,value:{locks:{request:(_name,fn)=>Promise.resolve().then(fn)}}});
 const flatten=n=>[n,...n.children.flatMap(flatten)];
 globalThis.document={createElement:t=>new E(t),createTextNode:s=>{const n=new E('#text');n.textContent=s;return n},querySelector:s=>s==='#platform-view'?root:null};
 globalThis.history={state:{checkoutSettlement:'XLM',checkoutAmount:'0.06'},replaceState(v){this.state=v}};
 globalThis.location={href:''};
 let calls=[];
 try{
  const checkoutURL='/pay/22222222-2222-4222-8222-222222222222#'+'a'.repeat(64);
  await renderPlatform('checkout-landing',{wallet:{b:'wallet'},call:async(action,payload)=>{calls.push({action,payload});return{checkoutURL}}});
  const nodes=flatten(root),currency=nodes.find(n=>n.attrs['aria-label']==='Sandbox settlement asset'),amount=nodes.find(n=>n.attrs['aria-label']==='Sandbox payment amount');
  assert.deepEqual(currency.children.map(n=>n.value),['USDC','XLM']);assert.equal(currency.value,'XLM');assert.equal(amount.value,'0.06');assert.ok(amount.children.some(n=>n.textContent==='0.06 Testnet XLM'));assert.ok(amount.children.some(n=>n.textContent==='1.2 Testnet XLM'));
  currency.value='USDC';currency.onchange();assert.equal(amount.value,'1');assert.deepEqual(globalThis.history.state,{checkoutSettlement:'USDC',checkoutAmount:'1'});
  currency.value='XLM';currency.onchange();amount.value='0.06';amount.onchange();
  await nodes.find(n=>n.tag==='button'&&n.textContent==='Continue to payment').onclick();
  assert.equal(calls[0].action,'demoCheckout');assert.equal(calls[0].payload.settlement,'XLM');assert.equal(calls[0].payload.limit,'0.06');assert.equal(globalThis.location.href,checkoutURL);
  await renderPlatform('checkout-landing',{wallet:false});
  const link=flatten(root).find(n=>n.tag==='a'&&n.textContent==='Try with a test wallet');link.onclick();
  assert.deepEqual(walletContext({kind:'demo',amount:link.dataset.amount,settlement:link.dataset.settlement},products),{kind:'demo',amount:'0.06',settlement:'XLM'});
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}for(const [k,v] of Object.entries(originals)){if(v)Object.defineProperty(globalThis,k,v);else delete globalThis[k]}}
});

test('upstream failures preserve payment recovery text and do not mislabel other errors',async()=>{
 const {isTestnetUnavailable,paymentAvailabilityMessage}=await import('../smart/delivery.mjs');
 for(const err of ['Horizon unavailable 500','Stellar Testnet request unavailable (503)','GET 502 https://horizon-testnet.stellar.org/accounts/G...']){
  assert.equal(isTestnetUnavailable(err),true);
  assert.match(paymentAvailabilityMessage(err),/Keep this wallet and check the existing order/);
  assert.match(paymentAvailabilityMessage(err),/Do not create a replacement payment/);
 }
 for(const err of ['Horizon unavailable 404','Wallet changed','Insufficient executable liquidity','Payment pending','']){
  assert.equal(isTestnetUnavailable(err),false);assert.equal(paymentAvailabilityMessage(err),err);
 }
});
test('Fortune provider preparation failure clears busy message and preserves same-order recovery',async()=>{
 const {renderServices}=await import('../smart/services-ui.mjs');
 class E{
  constructor(tag,text=''){this.tag=tag;this.children=[];this.attrs={};this.dataset={};this._text=text;this.isConnected=true;this.value='';}
  append(...nodes){this.children.push(...nodes)}
  add(n){this.append(n)}
  remove(){this.isConnected=false}
  replaceChildren(...nodes){this.children=nodes}
  setAttribute(k,v){this.attrs[k]=v}
  set textContent(v){this._text=v;this.children=[]}
  get textContent(){return this._text+this.children.filter(n=>n.isConnected).map(n=>n.textContent).join(' ')}
 }
 const root=new E('main'),old={document:globalThis.document,location:globalThis.location,Option:globalThis.Option,fetch:globalThis.fetch};
 const flatten=n=>[n,...n.children.filter(x=>x.isConnected).flatMap(flatten)];
 globalThis.document={createElement:t=>new E(t),createTextNode:s=>new E('#text',s)};
 globalThis.location={search:'',pathname:'/services/fortune'};
 globalThis.Option=class extends E{constructor(t,v){super('option',t);this.value=v}};
 let requests=[];
 globalThis.fetch=async(url,opts)=>{
  requests.push({url,opts});
  if(url==='/service-catalogue')return {ok:true,json:async()=>({services:[{id:'fortune',name:'Daily Fortune',provider:'Test provider',category:'Entertainment',price:'0.01',state:'AVAILABLE',directAssetOnly:true}]})};
  assert.equal(url,'/api/external');assert.equal(JSON.parse(opts.body).action,'prepare');
  return {ok:true,json:async()=>({status:'FAILED',error:'Provider preparation unavailable. No service payment was sent.'})};
 };
 try{
  await renderServices(root,{serviceId:'fortune',wallet:{b:'test-buyer',token:'test-token'}});
  await flatten(root).find(n=>n.tag==='button'&&n.textContent==='Get my fortune').onclick();
  assert.match(root.textContent,/Provider preparation unavailable. No service payment was sent/);
  assert.doesNotMatch(root.textContent,/Checking the provider and your payment options/);
  const recovery=flatten(root).find(n=>n.tag==='a'&&n.textContent==='Check order');
  assert.equal(recovery.href,'/services/orders/'+JSON.parse(requests[1].opts.body).id);
  assert.equal(requests.length,2,'no payment or retry submitted');
 }finally{for(const [k,v] of Object.entries(old)){if(v===undefined)delete globalThis[k];else globalThis[k]=v}}
});
