import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync,rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join,resolve } from 'node:path';
import { routeFor,pathFor } from '../smart/routing.mjs';
import { reserveSponsorship } from '../payment/sponsorship.mjs';
import { customerPayments,customerPayment } from '../payment/customer.mjs';
import { writeState,locked } from '../smart/storage.mjs';
import { fulfilGift } from '../smart/fulfilment.mjs';
const previous=process.cwd(),root=resolve(mkdtempSync(join(tmpdir(),'alio-platform-')));process.chdir(root);
after(()=>{process.chdir(previous);if(root.startsWith(resolve(tmpdir())+'\\')||root.startsWith(resolve(tmpdir())+'/'))rmSync(root,{recursive:true,force:true})});
test('direct routes and legacy links resolve to the same product views',()=>{
 assert.equal(routeFor('/'),'home');assert.equal(routeFor('/checkout'),'checkout-landing');
 assert.equal(routeFor('/store/products/qr-studio'),'product/qr-studio');
 assert.equal(routeFor('/','#product/qr-studio'),'product/qr-studio');
 assert.equal(routeFor('/activity'),'purchases');assert.equal(pathFor('purchases'),'/activity');
 assert.equal(routeFor('/developers','#integration'),'developers');
 assert.equal(routeFor('/receipt/abc'),'receipt/abc');
});
test('private activity ignores another buyer even if a stale index contains its payment',async()=>{
 const id='11111111-1111-1111-1111-111111111111';
 await writeState('.alio-market/intents/'+id+'.json',{id,quote:{buyer:'buyer-a'},status:'CREATED',merchantName:'Merchant'});
 await locked(async()=>{
  assert.equal((await customerPayments({paymentIds:[id]},'buyer-a')).length,1);
  assert.deepEqual(await customerPayments({paymentIds:[id]},'buyer-b'),[]);
  await assert.rejects(customerPayment({paymentIds:[id]},'buyer-b',id),/not found/);
  await assert.rejects(customerPayment({paymentIds:[]},'buyer-a',id),/not found/);
 });
});
test('sponsorship budgets are persistent, idempotent, per buyer and global',async()=>{
 await locked(async()=>{
 const opts={now:100000,globalLimit:3,buyerLimit:2};
 await reserveSponsorship('sponsor','a','hash-1',opts);await reserveSponsorship('sponsor','a','hash-1',opts);
 await reserveSponsorship('sponsor','a','hash-2',opts);
 await assert.rejects(reserveSponsorship('sponsor','a','hash-3',opts),/wallet reached/);
 await reserveSponsorship('sponsor','b','hash-3',opts);
 await assert.rejects(reserveSponsorship('sponsor','c','hash-4',opts),/Daily/);
 await assert.rejects(reserveSponsorship('sponsor','b','hash-1',opts),/mismatch/);
 await reserveSponsorship('sponsor','a','hash-5',{...opts,now:100000+86400000});
 });
});
test('gift supplier is never contacted without a verified matching paid order',async()=>{
 let calls=0;const vendor={reserve:async()=>{calls++;return {status:'ready'}}};
 await assert.rejects(fulfilGift({orders:[]},'state.json','gift-test',vendor),/verified/);
 await assert.rejects(fulfilGift({orders:[{o:{sku:'gift-test',card:{}},r:{}}]},'state.json','gift-test',vendor));
 assert.equal(calls,0);
});
