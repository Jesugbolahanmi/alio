import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair, Networks, TransactionBuilder } from '@stellar/stellar-sdk';
import { discover, key, NATIVE, USDC, policy, sdkAsset } from '../payment/assets.mjs';
import { allocate, amount, MAX_AMOUNT } from '../payment/allocation.mjs';
import { buildPayment, sponsorPayment, transactionId, preflightPayment } from '../payment/engine.mjs';
import { assertTransactionNetwork } from '../payment/network.mjs';
import { fmt, raw } from '../smart/planner.mjs';

const [buyer,merchant,sponsor,issuer]=Array.from({length:4},()=>Keypair.random());
const ink={type:'credit_alphanum4',code:'INK',issuer:issuer.publicKey()};
const row=(asset,spendable)=>({asset,id:key(asset),spendable,eligible:true});
const book=[{amount:'100',n:1,d:1}];
function allocation(extra={}) {return allocate({settlement:key(USDC),total:'1',rows:[row(USDC,'0.3'),row(NATIVE,'0.4'),row(ink,'0.4')],books:{native:book,[key(ink)]:book},slippageBps:0,...extra})}
function quote() {return {version:1,id:'test-intent',network:'testnet',buyer:buyer.publicKey(),merchant:merchant.publicKey(),sponsor:sponsor.publicKey(),settlement:USDC,amount:'1.0000000',sequence:'123',fee:'100',genesis:'test-ledger',expires:Math.floor(Date.now()/1000)+90,...allocation()}}
test('allocation combines three assets into exact settlement',()=>{const p=allocation();assert.equal(p.legs.length,3);assert.equal(p.legs.reduce((n,l)=>n+raw(l.out),0n),raw('1'));for(const l of p.legs)assert(raw(l.expected)<=raw(l.max))});
test('direct asset takes priority over conversion',()=>{const p=allocation({rows:[row(USDC,'2'),row(NATIVE,'20')]});assert.equal(p.legs.length,1);assert.equal(p.legs[0].out,'1.0000000')});
test('manual exclusions are never spent',()=>{assert.throws(()=>allocation({preferences:{excluded:['native',key(ink)]}}),/Insufficient/)});
test('manual caps are enforced at base-unit precision',()=>{const p=allocation({rows:[row(USDC,'0.3'),row(NATIVE,'0.4'),row(ink,'1')],preferences:{order:['native',key(ink)],limits:{native:'0.1'}}});assert.equal(p.legs.find(l=>l.id==='native').max,'0.1000000')});
test('missing executable depth rejects theoretical buying power',()=>assert.throws(()=>allocation({books:{}}),/liquidity/));
test('slippage is included in the spendable cap',()=>{assert.throws(()=>allocation({rows:[row(NATIVE,'1')],slippageBps:50}),/Insufficient/);const p=allocation({rows:[row(NATIVE,'2')],slippageBps:50});assert.equal(p.legs[0].max,'1.0050000')});
test('duplicate asset identities are rejected before allocation',()=>assert.throws(()=>allocation({rows:[row(NATIVE,'1'),row(NATIVE,'1')]}),/Duplicate/));
test('asset identity distinguishes two USDC issuers',()=>assert.notEqual(key(USDC),key({...USDC,issuer:issuer.publicKey()})));
test('Stellar precision and int64 amount bounds are enforced',()=>{assert.throws(()=>amount('1.00000001'));assert.equal(amount(fmt(MAX_AMOUNT)),MAX_AMOUNT);assert.throws(()=>amount(fmt(MAX_AMOUNT+1n)),/int64/)});
test('zero price and excessive slippage are refused',()=>{assert.throws(()=>allocation({total:'0'}));assert.throws(()=>allocation({slippageBps:101}))});
test('asset type must match its code and issuer',()=>assert.throws(()=>sdkAsset({...USDC,type:'credit_alphanum12'})));
test('operation budget is enforced',()=>assert.throws(()=>allocation({maxOperations:2}),/operation/));
test('reserve discovery subtracts liabilities and sponsorship',()=>{const a={subentry_count:2,num_sponsoring:1,num_sponsored:2,balances:[{asset_type:'native',balance:'5',selling_liabilities:'1'}]};const d=discover(a,5000000,policy());assert.equal(d[0].reserve,'1.5000000');assert.equal(d[0].spendable,'2.5000000')});
test('unknown and unauthorized assets remain visible but ineligible',()=>{const a={subentry_count:1,num_sponsoring:0,num_sponsored:0,balances:[{asset_type:'credit_alphanum4',asset_code:'INK',asset_issuer:issuer.publicKey(),balance:'10',selling_liabilities:'0',buying_liabilities:'0',limit:'20',is_authorized:false}]};const d=discover(a,5000000,policy(issuer.publicKey()));assert.equal(d[0].eligible,false);assert.equal(d[0].spendable,'0.0000000');assert.match(d[0].reason,/authorization/)});
test('buyer signs one classic transaction with three settlement operations',()=>{const q=quote(),tx=buildPayment(q);assert.equal(tx.operations.length,3);assert(tx.operations.every(o=>o.destination===merchant.publicKey()));assert.equal(tx.operations[0].type,'payment');assert.equal(tx.operations[1].type,'pathPaymentStrictReceive')});
test('sponsor accepts only the exact quoted buyer transaction',()=>{const q=quote(),tx=buildPayment(q);q.hash=transactionId(tx);q.xdr=tx.toXDR();tx.sign(buyer);const outer=sponsorPayment(q,tx.toXDR(),sponsor);assert.equal(outer.feeSource,sponsor.publicKey());assert.equal(transactionId(outer.innerTransaction),q.hash);assert.throws(()=>sponsorPayment({...q,merchant:issuer.publicKey()},tx.toXDR(),sponsor));assert.throws(()=>sponsorPayment({...q,id:'another-intent'},tx.toXDR(),sponsor));assert.throws(()=>sponsorPayment(q,tx.toXDR(),issuer))});
test('sponsor rejects unsigned transactions and excessive fee bids',()=>{const q=quote(),tx=buildPayment(q);q.hash=transactionId(tx);assert.throws(()=>sponsorPayment(q,tx.toXDR(),sponsor));tx.sign(buyer);assert.throws(()=>sponsorPayment(q,tx.toXDR(),sponsor,{baseFee:'1000000'}),/cap/)});
test('Mainnet transaction configuration is rejected without submission',()=>{const tx=TransactionBuilder.fromXDR(buildPayment(quote()).toXDR(),Networks.PUBLIC);assert.throws(()=>assertTransactionNetwork(tx),/Testnet/)});
test('an expired quote is rejected before any account or liquidity request',async()=>{await assert.rejects(preflightPayment({...quote(),expires:Math.floor(Date.now()/1000)-1},policy()),/expired/)});
test('allocation preserves precision across 150 deterministic cases',()=>{for(let n=1n;n<=150n;n++){const total=n*100003n;const direct=total/3n;const p=allocate({settlement:key(USDC),total:fmt(total),rows:[row(USDC,fmt(direct)),row(NATIVE,fmt(total))],books:{native:book},slippageBps:0});assert.equal(p.legs.reduce((sum,l)=>sum+raw(l.out),0n),total);assert(p.legs.every(l=>raw(l.max)>0n))}});
