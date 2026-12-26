// Public archived identities and unsigned synthetic quote; no keys or network.
import fs from 'node:fs';import {randomUUID} from 'node:crypto';
import {buildPayment,transactionId} from '../payment/engine.mjs';
import {USDC,NATIVE,key} from '../payment/assets.mjs';
const original=JSON.parse(fs.readFileSync('evidence/qr-receipt.json','utf8'));
const products=JSON.parse(fs.readFileSync('catalog.json','utf8')),p=products.find(p=>p.sku==='focus');
const {b,pub}=original.o,ink={type:'credit_alphanum4',code:'INK',issuer:pub.i};
const legs=[{asset:NATIVE,id:'native',code:'XLM',expected:'0.3600000',max:'0.3600000',out:'0.6000000',path:[]},{asset:ink,id:key(ink),code:'INK',expected:'0.4000000',max:'0.4000000',out:'0.4000000',path:[]}];
const q={version:2,id:randomUUID(),network:'testnet',buyer:b,merchant:pub.v,sponsor:pub.s,settlement:USDC,amount:'1.0000000',sequence:'123',fee:'100',genesis:'a'.repeat(64),expires:Math.floor(Date.now()/1000)+180,legs,purchase:{sku:p.sku,digest:p.digest,price:p.price}};
const tx=buildPayment(q);q.xdr=tx.toXDR();q.hash=transactionId(tx);
const quote={id:q.id,pub,b,sku:p.sku,digest:p.digest,price:p.price,expires:q.expires,hash:q.hash,xdr:q.xdr,payment:q,route:{legs,feeMax:'0.0000200'},input:{limit:'0.40',balances:{USDC:'0',INK:'0.4',XLM:'9998.8112948'}}};
const balances={mode:'external',discovered:[{asset:NATIVE,eligible:true,balance:'9999.8112948',spendable:'9998.8112948'},{asset:ink,eligible:true,balance:'0.4',spendable:'0.4'},{asset:USDC,eligible:false,balance:'0',spendable:'0',reason:'No spendable balance'}]};
const state={pub,b,status:'ready',mode:'external',orders:[{sku:'qr-studio',hash:original.r.hash,amount:'1.0000000',fee:original.r.fee_charged,spent:{USDC:'0.6',INK:'0.4'},status:'SETTLED',fulfilment:'ready'}]};
fs.writeFileSync('.alio-pricing-ui-fixture.json',JSON.stringify({b,pub,quote,state,balances}));console.log('Prepared synthetic browser fixture; not a live quote or payment');
