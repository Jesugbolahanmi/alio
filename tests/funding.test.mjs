import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,Networks,TransactionBuilder} from '@stellar/stellar-sdk';
import {USDC,EURC,policy,key} from '../payment/assets.mjs';
import {createQuote,buildPayment,preflightPayment,sponsorPayment} from '../payment/engine.mjs';
import {fundingPlan,submitFunding,reconcileFunding} from '../smart/funding.mjs';
import {raw} from '../smart/planner.mjs';
import {deliveryStatus} from '../smart/delivery.mjs';

const payer=Keypair.random(), sponsor=Keypair.random(), b=payer.publicKey();
const st={pub:{s:sponsor.publicKey()},status:'ready'};
const order={buyer:b,id:crypto.randomUUID(),fingerprint:'a'.repeat(64),kind:'fortune'};
const fields=(a,p='')=>({[p+'asset_type']:a.type,[p+'asset_code']:a.code,[p+'asset_issuer']:a.issuer});
const line=(a,balance)=>({...fields(a),balance,limit:'1',is_authorized:true});
function horizon(t,{usdc='0',xlm='2.006',eur='0.006',authorized=true}={}){
 const wallet={sequence:'10',account_id:b,num_sponsored:0,num_sponsoring:0,subentry_count:2,
 balances:[{asset_type:'native',balance:xlm},line(EURC,eur),{...line(USDC,usdc),is_authorized:authorized}]};
 const ledger={hash:'f'.repeat(64),sequence:100,closed_at:new Date().toISOString(),base_reserve_in_stroops:5000000,base_fee_in_stroops:100};
 const records=(...records)=>({_embedded:{records}});
 t.mock.method(globalThis,'fetch',async url=>{
  const u=new URL(url),p=u.searchParams;
  assert.equal(u.origin,'https://horizon-testnet.stellar.org');
  if(u.pathname==='/')return Response.json({network_passphrase:Networks.TESTNET});
  if(u.pathname==='/accounts/'+b)return Response.json(wallet);
  if(u.pathname==='/accounts/'+st.pub.s)return Response.json({...wallet,balances:[{asset_type:'native',balance:'50'}]});
  if(u.pathname==='/ledgers')return Response.json(records(ledger));
  if(u.pathname==='/ledgers/100')return Response.json(ledger);
  if(u.pathname.startsWith('/paths/')){
   const n=p.get('source_amount')||p.get('destination_amount');
   const native=p.get('source_asset_type')==='native'||p.get('source_assets')==='native';
   return Response.json(records({...(native?{source_asset_type:'native'}:fields(EURC,'source_')),
    ...fields(USDC,'destination_'),source_amount:n,destination_amount:n,path:[]}));
  }
  throw Error('Unexpected network call '+u.pathname);
 });
 return wallet;
}
test('sufficient balance skips all conversion',async t=>{
 horizon(t,{usdc:'0.01'});assert.equal(await fundingPlan(order,st),null);
});
test('partial funding subtracts spendable balance, excluding liabilities',async t=>{
 const wallet=horizon(t,{usdc:'0.007'});wallet.balances[2].selling_liabilities='0.001';
 const q=await fundingPlan(order,st);assert.equal(q.amount,'0.0040000');assert.equal(q.legs.length,1);
 assert.equal(q.funding.initial,'0.0060000');
});
test('zero USDC: two insufficient assets produce one signed self-conversion and bounded fee bump',async t=>{
 horizon(t);const q=await fundingPlan(order,st);
 assert.equal(q.legs.length,2);assert.equal(q.funding.initial,'0.0000000');
 assert.equal(q.legs.reduce((n,l)=>n+raw(l.out),0n),100000n);
 assert.ok(q.legs.every(l=>raw(l.max)<=60000n));
 await preflightPayment(q,policy());
 const tx=buildPayment(q);assert.ok(tx.operations.every(o=>o.destination===b&&o.type==='pathPaymentStrictReceive'));
 tx.addSignature(b,Buffer.from(payer.sign(tx.hash())).toString('base64'));
 const outer=sponsorPayment(q,tx.toXDR(),sponsor);
 assert.equal(outer.innerTransaction.source,b);
 assert.equal(outer.feeSource,st.pub.s);
 assert.throws(()=>buildPayment({...q,merchant:Keypair.random().publicKey()}));
 assert.throws(()=>buildPayment({...q,funding:undefined}));
 assert.throws(()=>buildPayment({...q,funding:{...q.funding,price:'0.02'}}));
 assert.throws(()=>sponsorPayment({...q,funding:{...q.funding,orderId:'different'}},tx.toXDR(),sponsor));
 await assert.rejects(createQuote({...q,total:q.amount,approved:policy()}),/differ/);
});
test('exclusions and caps cannot be silently relaxed',async t=>{
 horizon(t);
 await assert.rejects(fundingPlan(order,st,{excluded:['native']}),/liquidity/);
 await assert.rejects(fundingPlan(order,st,{limits:{[key(EURC)]:'0.001'}}),/liquidity/);
});
test('portrait target uses exact registry amount with zero initial USDC',async t=>{
 horizon(t,{xlm:'3',eur:'0'});
 const q=await fundingPlan({...order,kind:'portrait'},st);
 assert.equal(q.amount,'0.2500000');assert.equal(q.legs[0].id,'native');
});
test('missing authorization and insufficient capacity prevent funding',async t=>{
 const w=horizon(t,{authorized:false});
 await assert.rejects(fundingPlan(order,st),/trustline/);
 w.balances[2].is_authorized=true;w.balances[2].limit='0.001';
 await assert.rejects(fundingPlan(order,st),/cannot receive/);
 w.balances.pop();await assert.rejects(fundingPlan(order,st),/trustline/);
});
test('balance change invalidates funding before dispatch',async t=>{
 const w=horizon(t),q=await fundingPlan(order,st);
 w.balances[2].balance='0.01';
 await assert.rejects(preflightPayment(q,policy()),/balance changed/);
});
test('unknown conversion is checked by hash without a second POST or product unlock',async t=>{
 const o={...order,status:'FUNDING_SUBMITTED',plan:{outer:'a'.repeat(64)}};
 const store={load:async()=>({o,st}),view:v=>v};
 const requests=t.mock.method(globalThis,'fetch',async()=>new Response('',{status:404}));
 assert.equal(await reconcileFunding(store),o);
 assert.equal(requests.mock.calls[0].arguments[1].method,undefined);
 assert.equal(deliveryStatus(o).ready,false);
 assert.equal(deliveryStatus({status:'FUNDED'}).ready,false);
});

import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {writeState} from '../smart/storage.mjs';
import {sdkAsset} from '../payment/assets.mjs';

// A local, synthetic XDR result for two direct pool claims. Exercise the
// full production decoder without accepting a client-provided success flag.
function resultXdr(q){
 const int=n=>{const v=Buffer.alloc(4);v.writeInt32BE(n);return v};
 const long=n=>{const v=Buffer.alloc(8);v.writeBigInt64BE(BigInt(n));return v};
 const usd=sdkAsset(USDC).toXDRObject().toXdr();
 const results=q.legs.flatMap(l=>[
  int(0),int(2),int(0),int(1),int(2),Buffer.alloc(32),
  usd,long(raw(l.out)),sdkAsset(l.asset).toXDRObject().toXdr(),long(raw(l.expected)),
  int(0),payer.rawPublicKey(),usd,long(raw(l.out))
 ]);
 return Buffer.concat([long(300),int(1),Buffer.from(q.hash,'hex'),long(0),int(0),int(q.legs.length),...results,int(0),int(0)]).toString('base64');
}

test('conversion is journaled before POST, checked after lost reply and never sent twice',{skip:process.env.ALIO_DATABASE_URL?'Requires isolated local storage':false},async t=>{
 const old=process.cwd(),temp=mkdtempSync(join(tmpdir(),'alio-funding-'));
 const flag=process.env.ALIO_X402_FUNDING;
 t.after(()=>{process.chdir(old);rmSync(temp,{recursive:true,force:true});if(flag===undefined)delete process.env.ALIO_X402_FUNDING;else process.env.ALIO_X402_FUNDING=flag});
 process.chdir(temp);process.env.ALIO_X402_FUNDING='1';
 await writeState('.alio-market/keys.json',[sponsor.secret()]);
 horizon(t);
 const plan=await fundingPlan(order,st),tx=buildPayment(plan);
 const args={b,id:order.id,quoteId:plan.id,signature:Buffer.from(payer.sign(tx.hash())).toString('base64')};
 let state={...order,status:'FUNDING_QUOTED',plan},posts=0,record;
 const store={load:async()=>({o:structuredClone(state),st}),save:async o=>{state=structuredClone(o)},view:v=>v};
 const get=globalThis.fetch;
 t.mock.method(globalThis,'fetch',async(url,opt)=>{
  if(opt?.method==='POST'){
   posts++;
   const envelope_xdr=opt.body.get('tx');
   assert.equal(state.status,'FUNDING_SUBMITTED');
   const hash=Buffer.from(TransactionBuilder.fromXDR(envelope_xdr,Networks.TESTNET).hash()).toString('hex');
   assert.equal(state.plan.outer,hash);
   record={hash,envelope_xdr,result_xdr:resultXdr(plan),successful:true,ledger:101,
    fee_charged:'300',operation_count:2,created_at:new Date().toISOString()};
   throw Error('Lost submission response');
  }
  if(record&&url.endsWith('/transactions/'+record.hash))return Response.json(record);
  return get(url,opt);
 });
 const funded=await submitFunding(args,store);
 assert.equal(funded.status,'FUNDED');
 assert.equal(funded.conversion.spent.length,2);
 assert.equal(funded.conversion.amount,'0.0100000');
 assert.equal(funded.conversion.merchant,b);
 assert.equal((await submitFunding(args,store)).status,'FUNDED');
 assert.equal(posts,1);
});
