import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '@stellar/stellar-sdk';
import {preparationUI} from '../smart/judge-preparation-ui.mjs';
import {preparationTransaction} from '../smart/judge-preparation-core.mjs';

class Element{
 constructor(tag,text=''){this.tag=tag;this.textContent=text;this.children=[];this.checked=false;this.disabled=false}
 append(...children){this.children.push(...children)}
 replaceChildren(...children){this.children=children}
 setAttribute(k,v){this[k]=v}
 querySelectorAll(selector){return this.children.flatMap(c=>[...(selector.split(',').includes(c.tag)?[c]:[]),...(c.querySelectorAll?.(selector)||[])])}
}
function harness(t,{lost=false}={}){
 const previous=globalThis.document,previousSDK=globalThis.StellarSdk;
 globalThis.document={createElement:tag=>new Element(tag),createTextNode:text=>new Element('text',text)};globalThis.StellarSdk=S;
 t.after(()=>{if(previous===undefined)delete globalThis.document;else globalThis.document=previous;if(previousSDK===undefined)delete globalThis.StellarSdk;else globalThis.StellarSdk=previousSDK});
 const buyer=S.Keypair.random(),root=new Element('root'),calls=[];let signs=0,pending=false;
 const q={network:'testnet',buyer:buyer.publicKey(),amount:'0.0010000',cap:'5.0000000',expected:'2.0000000',path:[],sequence:'1',fee:'100',expires:Math.floor(Date.now()/1000)+120};
 const tx=preparationTransaction(S,q,q.buyer);q.xdr=tx.toXDR();q.id=Buffer.from(tx.hash()).toString('hex');
 t.mock.method(crypto.subtle,'sign',async(algorithm,key,hash)=>{signs++;return buyer.sign(hash)});
 let state={enabled:true,status:'NONE'};
 const api=async(action,body)=>{calls.push({action,body});if(action==='judgePreparationQuote')state={enabled:true,status:'QUOTED',quote:q};if(action==='judgePreparationSubmit'){state={enabled:true,status:'RECOVERY_REQUIRED',quote:q};if(lost)throw Error('Synthetic lost response')}return state};
 const ui=preparationUI({root,wallet:()=>({b:q.buyer,key:{}}),api,changed(){},pending:value=>pending=value});
 return {ui,root,calls,q,set state(value){state=value},get signs(){return signs},get pending(){return pending},button:label=>root.querySelectorAll('button').find(b=>b.textContent===label),consent:()=>root.querySelectorAll('input').find(i=>i.type==='checkbox')};
}
test('opening and quoting preparation never sign; displayed cap needs explicit checkbox and approval',async t=>{
 const h=harness(t);await h.ui.refresh();await h.button('Get EURC preparation quote').onclick();
 assert.equal(h.signs,0);assert(h.button('Approve EURC preparation').disabled);
 h.consent().checked=true;h.consent().onchange();assert(!h.button('Approve EURC preparation').disabled);assert.equal(h.signs,0);
 await h.button('Approve EURC preparation').onclick();assert.equal(h.signs,1);assert(h.pending);assert.equal(h.calls.filter(c=>c.action==='judgePreparationSubmit').length,1);
 assert(!h.calls.some(c=>c.action.includes('checkout')));assert(h.button('Check preparation status'));assert(!h.button('Approve EURC preparation'));
});
test('discarded review never signs, expired review never signs, and lost response exposes recovery only',async t=>{
 const h=harness(t,{lost:true});await h.ui.refresh();await h.button('Get EURC preparation quote').onclick();await h.button('Cancel preparation review').onclick();assert.equal(h.signs,0);
 await h.button('Get EURC preparation quote').onclick();h.q.expires=1;h.consent().checked=true;await h.button('Approve EURC preparation').onclick();assert.equal(h.signs,0);
 h.q.expires=Math.floor(Date.now()/1000)+120;const tx=preparationTransaction(S,h.q,h.q.buyer);h.q.xdr=tx.toXDR();h.q.id=Buffer.from(tx.hash()).toString('hex');
 h.consent().checked=true;await h.button('Approve EURC preparation').onclick();assert.equal(h.signs,1);assert(h.pending);assert(!h.button('Get EURC preparation quote'));await h.button('Check preparation status').onclick();assert.equal(h.signs,1);
});

test('disabled new preparation still offers recovery and displays a confirmed receipt',async t=>{
 const h=harness(t);h.state={enabled:false,status:'RECOVERY_REQUIRED',quote:h.q};await h.ui.refresh();
 assert(h.button('Check preparation status'));assert(!h.button('Get EURC preparation quote'));assert(h.pending);
 h.state={enabled:false,status:'SETTLED',quote:h.q,proof:{receivedEURC:'0.0010000',spentXLM:'2.0000000',ledger:123,hash:h.q.id}};
 await h.button('Check preparation status').onclick();assert.equal(h.signs,0);assert.equal(h.pending,false);
 assert(h.root.querySelectorAll('a').some(a=>a.textContent==='View preparation on Stellar'));
});
