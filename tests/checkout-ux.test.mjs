import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,Networks} from '@stellar/stellar-sdk';
import {createQuote} from '../payment/engine.mjs';
import {USDC,policy} from '../payment/assets.mjs';

test('empty spendable wallet is rejected before route discovery, including reserved native balance',async t=>{
 const [buyer,merchant,sponsor]=Array.from({length:3},()=>Keypair.random().publicKey());let routes=0;
 const ledger={hash:'a'.repeat(64),sequence:100,closed_at:new Date().toISOString(),base_reserve_in_stroops:5000000,base_fee_in_stroops:100};
 t.mock.method(globalThis,'fetch',async url=>{
  const u=new URL(url);assert.equal(u.origin,'https://horizon-testnet.stellar.org');
  if(u.pathname==='/')return Response.json({network_passphrase:Networks.TESTNET});
  if(u.pathname==='/ledgers')return Response.json({_embedded:{records:[ledger]}});
  if(u.pathname==='/accounts/'+buyer)return Response.json({account_id:buyer,sequence:'1',subentry_count:0,num_sponsoring:0,num_sponsored:0,balances:[{asset_type:'native',balance:'1'}]});
  if(u.pathname==='/accounts/'+merchant)return Response.json({account_id:merchant,sequence:'1',balances:[{asset_type:USDC.type,asset_code:USDC.code,asset_issuer:USDC.issuer,balance:'0',limit:'100',is_authorized:true}]});
  routes++;throw Error('Empty wallet must not request liquidity');
 });
 await assert.rejects(createQuote({buyer,merchant,sponsor,settlement:USDC,total:'1',approved:policy()}),/Your wallet has no spendable assets/);assert.equal(routes,0);
});

test('hosted checkout submits untouched displayed caps and preserves edits and exclusions',async t=>{
 // Exercise the actual UI module and its event handlers. Only browser/transport
 // dependencies are synthetic; quotes stop before any SDK or wallet operation.
 const {readFile}=await import('node:fs/promises');
 const {setImmediate:nextTurn}=await import('node:timers/promises');
 const dataModule=source=>'data:text/javascript;base64,'+Buffer.from(source).toString('base64');
 const pure=async file=>dataModule(await readFile(new URL(file,import.meta.url),'utf8'));
 const imports={
  '/judge-core.mjs':dataModule((await readFile(new URL('../smart/judge-core.mjs',import.meta.url),'utf8')).replace("'./planner.mjs'",JSON.stringify(await pure('../smart/planner.mjs')))),
  '/review.mjs':dataModule('export function reviewSetup(){throw Error("Unexpected setup")}'),
  '/ambient.mjs':dataModule('export function mountAmbient(){return {setView(){}}}'),
  '/freighter.mjs':dataModule('export function requestAccess(){throw Error("Wallet access forbidden")}'),
  '/payment/review.mjs':dataModule('export function paymentCommitment(){throw Error("Unexpected quote review")} export function reviewPayment(){throw Error("Unexpected transaction review")}'),
  '/planner.mjs':await pure('../smart/planner.mjs'),
  '/amounts.mjs':await pure('../smart/amounts.mjs'),
  '/demo-recovery.mjs':await pure('../smart/demo-recovery.mjs'),
  '/delivery.mjs':await pure('../smart/delivery.mjs'),
 };
 const source=(await readFile(new URL('../smart/checkout-app.mjs',import.meta.url),'utf8'))
  .replace(/from\s*(['"])(\/[^'"]+)\1/g,(_,quote,path)=>{assert.ok(Object.hasOwn(imports,path),'Unexpected UI import: '+path);return 'from '+JSON.stringify(imports[path])});
 class Element{
  constructor(tag){this.tag=tag;this.children=[];this.dataset={};this.style={};this.value='';this.checked=false;this.textContent=''}
  append(...children){this.children.push(...children)}
  replaceChildren(...children){this.children=children}
  setAttribute(name,value){this[name]=value}
 }
 const nodes=new Map(['checkout-disconnect','checkout-details','checkout-actions','checkout-status','stage','merchant'].map(id=>['#'+id,new Element('div')]));
 const flatten=node=>[node,...node.children.flatMap(flatten)];
 const button=name=>{const value=flatten(nodes.get('#checkout-actions')).find(n=>n.tag==='button'&&n.textContent===name);assert.ok(value,'Missing button: '+name);return value};
 const controls=()=>flatten(nodes.get('#checkout-details'));
 const input=name=>{const value=controls().find(n=>n['aria-label']===name);assert.ok(value,'Missing input: '+name);return value};
 const eurc={type:'credit_alphanum4',code:'EURC',issuer:'SYNTHETIC-EURC-ISSUER'},eurcId=eurc.type+':'+eurc.code+':'+eurc.issuer;
 const discovered=[
  {asset:{type:'native',code:'XLM'},eligible:true,balance:'5.1234567',spendable:'0.1234567'},
  {asset:eurc,eligible:true,balance:'0.5',spendable:'0.5000000'},
  {asset:{type:'credit_alphanum4',code:'USDC',issuer:'SYNTHETIC-USDC-ISSUER'},eligible:false,balance:'0',spendable:'0'},
 ];
 const captures=[];let quoteError='Synthetic quote capture; no transaction constructed';
 const replacements={
  document:{querySelector:selector=>selector==='#checkout-actions button'?flatten(nodes.get('#checkout-actions')).find(n=>n.tag==='button'):nodes.get(selector),createElement:tag=>new Element(tag),createTextNode:value=>({textContent:value,children:[]})},
  window:{addEventListener(){}},location:{pathname:'/pay/synthetic-checkout',hash:'#synthetic-token'},
  StellarSdk:{}, // Any attempt to construct/decode/sign a transaction fails.
  indexedDB:{open(){
   const db={close(){},transaction(){
    const tx={objectStore(){return {get(){const request={result:{kind:'synthetic',b:'SYNTHETIC-BUYER',token:'synthetic-only'}};queueMicrotask(()=>tx.oncomplete());return request}}}};
    return tx;
   }};
   const request={result:db};queueMicrotask(()=>request.onsuccess());return request;
  }},
  fetch:async(url,options)=>{
   assert.equal(url,'/api');const body=JSON.parse(options.body);
   if(body.action==='checkoutInfo')return {ok:true,json:async()=>({id:'synthetic-checkout',merchantName:'Fixture merchant',merchant:'SYNTHETIC-SELLER',description:'Synthetic purchase',amount:'1',settlement:discovered[2].asset,orderReference:'fixture',status:'CREATED'})};
   if(body.action==='balances')return {ok:true,json:async()=>({discovered})};
   if(body.action==='checkoutQuote'){captures.push(body.preferences);return {ok:false,json:async()=>({error:quoteError})}}
   assert.fail('Unexpected wallet/payment action: '+body.action);
  },
 };
 const previous=new Map(Object.keys(replacements).map(name=>[name,Object.getOwnPropertyDescriptor(globalThis,name)]));
 t.after(()=>{for(const [name,descriptor]of previous){if(descriptor)Object.defineProperty(globalThis,name,descriptor);else delete globalThis[name]}});
 for(const [name,value]of Object.entries(replacements))Object.defineProperty(globalThis,name,{value,writable:true,configurable:true});
 await import(dataModule(source));
 await button('Change payment assets').onclick();
 const toggle=controls().find(n=>n.tag==='label'&&n.children.some(child=>child.textContent?.includes('Choose assets and limits myself'))).children.find(n=>n.tag==='input');
 toggle.checked=true;toggle.onchange();
 for(let i=0;i<10&&!controls().some(n=>n['aria-label']==='Maximum XLM to spend');i++)await nextTurn();
 assert.equal(input('Maximum XLM to spend').value,'0.1234567');
 await button('Review payment').onclick();
 assert.deepEqual(captures.at(-1).limits,{native:'0.1234567',[eurcId]:'0.5000000'});
 assert.equal(captures.at(-1).diagnostic,undefined);
 const cap=input('Maximum XLM to spend');cap.value='0';cap.onchange();
 const eurcBox=controls().find(n=>n.className==='asset-editor'&&flatten(n).some(child=>child['aria-label']==='Maximum EURC to spend'));
 const selection=flatten(eurcBox).find(n=>n.tag==='input'&&n.type==='checkbox');selection.checked=false;selection.onchange();
 await button('Review payment').onclick();
 assert.deepEqual(captures.at(-1).limits,{native:'0',[eurcId]:'0.5000000'});
 assert.deepEqual(captures.at(-1).excluded,[eurcId]);
 assert.equal(captures.at(-1).diagnostic,undefined);
 const priorCaptures=captures.length;quoteError='Stellar Testnet request unavailable (500)';
 await button('Review payment').onclick();
 assert.match(nodes.get('#checkout-status').textContent,/Stellar Testnet is temporarily unavailable/);
 assert.match(nodes.get('#checkout-status').textContent,/check the existing order/);
 assert.equal(captures.length,priorCaptures+1);
});
