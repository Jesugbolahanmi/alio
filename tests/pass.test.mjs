import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {issue,render} from '../smart/access.mjs';
import {kit} from '../smart/x402.mjs';
import {load} from '../network.mjs';
const order=load('evidence/qr-receipt.json'),st={b:order.o.b,orders:[order]};
function sandbox(t){const d=mkdtempSync(join(tmpdir(),'pass-test-'));t.after(()=>rmSync(d,{recursive:true,force:true}));return d}
test('The paid club API only contains books',()=>{
 const list=kit().books;assert.equal(list.length,10);
 assert(list.every(x=>x.activity&&x.freeBook.startsWith("https://standardebooks.org/")));
});
test('Only a verified QR order for this wallet grants a key',async t=>{
 const d=sandbox(t);
 for(const s of [{b:order.o.b,orders:[]},{...st,b:order.o.pub.v},{...st,orders:[load("evidence/receipt.json")]},{...st,orders:[{...order,r:{...order.r,successful:false}}]}])await assert.rejects(()=>issue(d,s));
 assert.equal((await render(d,'Bearer example','test')).status,401)
});
test('Rotation invalidates the previous key and keeps usage',async t=>{
 const d=sandbox(t),key=(await issue(d,st)).key;
 const req=(k,text)=>render(d,"Bearer "+k,text);
 assert.equal((await req(key,"")).status,400);assert.equal((await req(key,"a".repeat(501))).status,400);
 const qr=await req(key,"<div>");assert.equal(qr.remaining,99);assert(!qr.svg.includes("<div>"));
 const history=(await issue(d,st)).history;
 assert.equal(history.length,1);assert.equal(history[0].bytes,5);
 assert(!JSON.stringify(history).includes('<div>'));
 assert.equal((await issue(d,st)).key,key);
 const newKey=await issue(d,st,true);assert.notEqual(key,newKey.key);assert.equal(newKey.remaining,99);
 assert.equal((await req(key,"hello")).status,401);assert.equal((await req(newKey.key,"hello")).remaining,98)
});
test('Exactly 100 requests, including after repeat retrieval',async t=>{
 const d=sandbox(t),auth="Bearer "+(await issue(d,st)).key;
 for(let i=0;i<100;i++)assert.equal((await render(d,auth,'QR '+i)).remaining,99-i);
 assert.equal((await issue(d,st)).remaining,0);assert.equal((await render(d,auth,'more')).status,429);
});
