import test from 'node:test';import assert from 'node:assert/strict';import {walletContext,routeFor} from '../smart/routing.mjs';import {formatBalance} from '../smart/amounts.mjs';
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
