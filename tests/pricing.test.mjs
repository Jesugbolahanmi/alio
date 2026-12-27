import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {Keypair,Networks} from '@stellar/stellar-sdk';
import {exactAmount,formatUSDC,formatAsset,formatBalance} from '../smart/amounts.mjs';
import {productPrice,validatePurchaseSnapshot,settledStorePrice} from '../smart/pricing.mjs';
import {catalogue} from '../checkout.mjs';
import {quote,verify} from '../smart/engine.mjs';
import {buildPayment,verifySettlement,sponsorPayment} from '../payment/engine.mjs';
import {USDC} from '../payment/assets.mjs';
import {paymentCommitment} from '../payment/review.mjs';

test('USDC whole, fractional and integer-cent displays preserve exact values',()=>{
 for(const [input,output] of [['10.0000000','10 test USDC'],['5.0000000','5 test USDC'],['1.0000000','1 test USDC'],['2.5000000','2.50 test USDC'],['0.2500000','0.25 test USDC'],['0.0100000','0.01 test USDC'],['0.0000001','0.0000001 test USDC']])assert.equal(formatUSDC(input),output);
 assert.equal(formatUSDC('0.25',{cents:true}),'25¢');assert.equal(formatUSDC('0.01',{cents:true}),'1¢');assert.equal(formatUSDC('0.0000001',{cents:true}),'0.0000001 test USDC');
 assert.equal(formatUSDC('0.6001234',{approximate:true}),'≈ 0.60 test USDC');
});
test('seven-decimal exact quantities and tiny nonzero balance summaries never show zero',()=>{
 assert.equal(formatBalance('9998.8112948','XLM'),'9,998.8112948 XLM');assert.equal(formatAsset('9998.8112948','XLM'),'9,998.8112948 XLM');
 assert.equal(formatBalance('0.0000001','EURC'),'0.0000001 EURC');assert.equal(formatAsset('0.0000001','EURC'),'0.0000001 EURC');assert.equal(formatBalance('0','XLM'),'0 XLM');
 assert.equal(exactAmount('0002.5000000'),'2.5');for(const v of ['-1','1e-7','0.00000001',1,NaN])assert.throws(()=>formatUSDC(v));
});
test('all 20 catalogue prices are validated strings and preserve inexpensive products',()=>{
 assert.equal(catalogue.length,20);for(const p of catalogue)assert.equal(productPrice(p),p.price);
 assert.deepEqual([...new Set(catalogue.map(p=>p.price))].sort(),['1','2','3','5']);assert(catalogue.filter(p=>p.price==='1').length>=5);
 for(const p of [{price:1},{price:'0'},{price:'-1'},{price:'1.5'},{price:'16'},{}])assert.throws(()=>productPrice(p));
});
test('historical order prices stay independent of current catalogue price',()=>{
 assert.equal(settledStorePrice({payment:{amount:'1.0000000'}}),'1.0000000');assert.equal(settledStorePrice({input:{unit:3}}),'3');assert.equal(settledStorePrice({}),'1');
 const old=JSON.parse(fs.readFileSync('evidence/qr-receipt.json','utf8'));
 verify(old.o,old.r);assert.equal(settledStorePrice(old.o),'1');assert.equal(productPrice(catalogue.find(p=>p.sku==='qr-studio')),'5');
});
test('product snapshot binds SKU, digest and exact authoritative price into signed commitment',()=>{
 const snapshot={sku:'focus',digest:'a'.repeat(64),price:'1'},o={sku:'focus',digest:snapshot.digest,price:'1',payment:{amount:'1.0000000',purchase:snapshot}};
 validatePurchaseSnapshot(o);for(const altered of [{...o,sku:'qr-studio'},{...o,price:'5'},{...o,digest:'b'.repeat(64)}])assert.throws(()=>validatePurchaseSnapshot(altered));
 const commitment=paymentCommitment(o.payment);assert.notEqual(paymentCommitment({...o.payment,purchase:{...snapshot,price:'5'}}),commitment);
 assert.throws(()=>validatePurchaseSnapshot({...o,payment:{...o.payment,amount:'0.5'}}));
});
test('server quotes each product at its catalogue price and all supported tiers settle exactly (mocked)',async t=>{
 const buyer=Keypair.random(),sponsor=Keypair.random(),merchant=Keypair.random(),issuer=Keypair.random(),maker=Keypair.random();
 const pub={s:sponsor.publicKey(),v:merchant.publicKey(),i:issuer.publicKey(),m:maker.publicKey()};
 const ledger={hash:'f'.repeat(64),sequence:100,closed_at:new Date().toISOString(),base_reserve_in_stroops:5000000,base_fee_in_stroops:100};
 const account=id=>({account_id:id,sequence:'10',num_sponsored:0,num_sponsoring:0,subentry_count:1,balances:[{asset_type:'native',balance:'100',selling_liabilities:'0',buying_liabilities:'0'},{asset_type:USDC.type,asset_code:USDC.code,asset_issuer:USDC.issuer,balance:'100',limit:'1000',selling_liabilities:'0',buying_liabilities:'0',is_authorized:true}]});
 t.mock.method(globalThis,'fetch',async url=>{const u=new URL(url);if(u.pathname==='/')return Response.json({network_passphrase:Networks.TESTNET});if(u.pathname.startsWith('/accounts/'))return Response.json(account(u.pathname.split('/').at(-1)));if(u.pathname==='/ledgers')return Response.json({_embedded:{records:[ledger]}});throw Error('Unexpected mocked request '+u.pathname)});
 for(const p of catalogue){const o=await quote(pub,buyer.publicKey(),p.sku,'0',undefined,{},'external');assert.equal(o.payment.amount,p.price+'.0000000');assert.equal(o.payment.purchase.sku,p.sku);assert.equal(buildPayment(o.payment).operations[0].amount,p.price+'.0000000');validatePurchaseSnapshot(o);}
 for(const price of ['1','2','3','5','10','15']){
  const p=catalogue.find(p=>p.price===price)||{...catalogue[0],price};
  // The generic engine already supports these exact totals; no network submission.
  const {createQuote}=await import('../payment/engine.mjs');const q=await createQuote({buyer:buyer.publicKey(),merchant:pub.v,settlement:USDC,total:price,sponsor:pub.s,approved:[USDC]});
  const tx=buildPayment(q);tx.sign(buyer);const outer=sponsorPayment(q,tx.toXDR(),sponsor);q.outer=Buffer.from(outer.hash()).toString('hex');
  const int=n=>{const b=Buffer.alloc(4);b.writeInt32BE(n);return b},long=n=>{const b=Buffer.alloc(8);b.writeBigInt64BE(BigInt(n));return b};
  const result_xdr=Buffer.concat([long(200),int(1),Buffer.from(q.hash,'hex'),long(0),int(0),int(1),int(0),int(1),int(0),int(0),int(0)]).toString('base64');
  const receipt={hash:q.outer,successful:true,envelope_xdr:outer.toXDR(),result_xdr,operation_count:1,fee_charged:'200',ledger:100,created_at:new Date().toISOString()};
  assert.equal(verifySettlement(q,receipt).amount,price+'.0000000');assert.throws(()=>verifySettlement({...q,amount:'0.5'},receipt));
 }
});
