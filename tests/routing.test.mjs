import test from 'node:test';
import assert from 'node:assert/strict';
import {routeAllocation} from '../payment/routing/optimizer.mjs';
import {pathEdges,candidate,assertDisjoint} from '../payment/routing/paths.mjs';
import {verifyClaims} from '../payment/routing/verification.mjs';
import {allocate} from '../payment/allocation.mjs';
import {NATIVE,USDC,EURC,key,sdkAsset} from '../payment/assets.mjs';
import {raw,fmt} from '../smart/planner.mjs';
const ink={type:'credit_alphanum4',code:'INK',issuer:EURC.issuer},approved=[USDC,NATIVE,EURC,ink];
const row=(asset,spendable)=>({asset,id:key(asset),eligible:true,spendable});
const fields=(asset,prefix)=>asset.type==='native'?{[prefix+'_asset_type']:'native'}:{[prefix+'_asset_type']:asset.type,[prefix+'_asset_code']:asset.code,[prefix+'_asset_issuer']:asset.issuer};
const record=(source,destination,out,input,path=[])=>({...fields(source,'source'),...fields(destination,'destination'),source_amount:input,destination_amount:out,path:path.map(a=>a.type==='native'?{asset_type:'native'}:{asset_type:a.type,asset_code:a.code,asset_issuer:a.issuer})});
const router={receive:async(a,d,out)=>[record(a,d,out,a.code==='XLM'?fmt((raw(out)*6n+9n)/10n):out)],send:async(a,d,cap)=>[record(a,d,a.code==='XLM'?fmt(raw(cap)*10n/6n):cap,cap)]};
test('R21 original three-source failure: book-only allocation rejects a cheaper executable path that routing accepts',async()=>{
 const rows=[row(USDC,'3'),row(ink,'3'),row(NATIVE,'2.4')],books={[key(ink)]:[{amount:'100',n:1,d:1}],native:[{amount:'100',n:7,d:1}]};
 assert.throws(()=>allocate({settlement:key(USDC),total:'10',rows,books,slippageBps:0}),/Insufficient/);
 const q=await routeAllocation({settlement:USDC,total:'10',rows,approved,slippageBps:0,router});assert.equal(q.legs.length,3);assert.equal(q.legs.reduce((s,l)=>s+raw(l.out),0n),raw('10'));assert.equal(q.legs.find(l=>l.code==='XLM').max,'2.4000000');
});
test('pool-capable direct quote uses executable pricing rather than order-book estimates',async()=>{const q=await routeAllocation({settlement:USDC,total:'1',rows:[row(NATIVE,'0.6')],approved,slippageBps:0,router});assert.equal(q.legs[0].expected,'0.6000000')});

test('controlled credit exact pricing preserves starter funds while market sources retain bounded tolerance',async()=>{
 const q=await routeAllocation({settlement:USDC,total:'1',rows:[row(NATIVE,'3'),row(ink,'0.4')],approved,slippageBps:50,exactSources:[key(ink)],preferences:{order:['native',key(ink)],limits:{native:'0.37'}},router});
 const native=q.legs.find(l=>l.id==='native'),credit=q.legs.find(l=>l.id===key(ink));
 assert(native&&credit);assert(raw(native.max)>raw(native.expected));assert(raw(native.max)<=raw('0.37'));assert.equal(credit.max,credit.expected);assert(raw(credit.max)<=raw('0.4'));
 const starter=await routeAllocation({settlement:USDC,total:'1',rows:[row(USDC,'0.6'),row(ink,'0.4')],approved,slippageBps:50,exactSources:[key(ink)],router});
 assert.equal(starter.legs.find(l=>l.id===key(ink)).max,'0.4000000');
});

test('strict-receive responses must match the requested output even when extra assets could cover the shortfall',async()=>{
 const malformed={receive:async(a,d,out)=>[record(a,d,fmt(raw(out)/2n),'0.1')],send:async()=>[]};
 await assert.rejects(routeAllocation({settlement:USDC,total:'1',rows:[row(NATIVE,'2'),row(ink,'2')],approved,slippageBps:0,router:malformed}),/Insufficient/);
});
test('full-target multi-hop route retains its approved intermediate sequence',async()=>{const q=await routeAllocation({settlement:USDC,total:'1',rows:[row(ink,'2')],approved,slippageBps:0,router:{...router,receive:async(a,d,out)=>[record(a,d,out,out,[NATIVE])]}});assert.deepEqual(q.legs[0].path,[NATIVE])});

test('A04 backtracks to the alternate route when the cheaper path blocks a necessary source',async()=>{
 const competing={receive:async(a,d,out)=>a.code==='INK'?(raw(out)>raw('0.5')?[]:[record(a,d,out,'0.4',[NATIVE]),record(a,d,out,'0.5')]):[record(a,d,out,fmt((raw(out)*6n+9n)/10n))],send:async(a,d,cap)=>a.code==='INK'?[record(a,d,'0.5',cap)]:[record(a,d,fmt(raw(cap)*10n/6n),cap)]};
 const q=await routeAllocation({settlement:USDC,total:'1',rows:[row(ink,'0.5'),row(NATIVE,'1')],approved,slippageBps:0,router:competing});
 assert.equal(q.legs.length,2);assert.deepEqual(q.legs[0].path,[]);assert.equal(q.legs[0].max,'0.5000000');assert.equal(q.legs[1].out,'0.5000000');assert(q.states>2);
});
test('competing intermediate liquidity is refused, including opposite-direction pair reuse',()=>{
 const a={asset:ink,path:[NATIVE]},b={asset:EURC,path:[NATIVE]};assert.throws(()=>assertDisjoint([a,b],USDC,approved),/share liquidity/);
 assert.throws(()=>assertDisjoint([{asset:ink,path:[EURC,NATIVE]},{asset:NATIVE,path:[EURC]}],USDC,approved),/share liquidity/);
});
test('cycle, unapproved intermediary, endpoint mismatch and long path are refused',()=>{
 assert.throws(()=>pathEdges(ink,[NATIVE,ink],USDC,approved),/Cyclic/);assert.throws(()=>pathEdges(ink,[EURC],USDC,[ink,USDC]),/unapproved/);
 assert.throws(()=>candidate(record(ink,USDC,'1','1'),NATIVE,USDC,'1',approved),/identity/);assert.throws(()=>pathEdges(ink,Array(6).fill(NATIVE),USDC,approved),/length/);
});
test('source caps and exclusions stay binding under executable-path discovery',async()=>{
 await assert.rejects(routeAllocation({settlement:USDC,total:'1',rows:[row(USDC,'2'),row(NATIVE,'20')],approved,preferences:{excluded:['native'],limits:{[key(USDC)]:'0.5'}},slippageBps:0,router}),/Insufficient/);
 const q=await routeAllocation({settlement:USDC,total:'1',rows:[row(USDC,'2'),row(NATIVE,'20')],approved,preferences:{excluded:['native'],limits:{[key(USDC)]:'1'}},slippageBps:0,router});assert.equal(q.legs.length,1);
});
const claim=(source,destination,input,out,pool=false)=>({[pool?'liquidityPool':'orderBook']:{assetBought:sdkAsset(source).toXDRObject(),assetSold:sdkAsset(destination).toXDRObject(),amountBought:raw(input),amountSold:raw(out),...(pool?{liquidityPoolId:Buffer.alloc(32,1)}:{offerId:123n})}});
test('R23/R24 reversed multi-hop pool/order claims reconstruct source debit once and conserve intermediary turnover',()=>{
 const leg={asset:ink,path:[NATIVE],out:'1',max:'3'};
 const v=verifyClaims(leg,USDC,[claim(NATIVE,USDC,'5','1',true),claim(ink,NATIVE,'1','2'),claim(ink,NATIVE,'1.5','3')]);assert.equal(v.debit,raw('2.5'));assert.equal(v.claims.length,3);assert.equal(v.claims[0].venue,'pool');
});
test('unrelated edges, missing intermediary flow, excessive source debit and wrong terminal amount block fulfilment',()=>{
 const leg={asset:ink,path:[NATIVE],out:'1',max:'3'};
 assert.throws(()=>verifyClaims(leg,USDC,[claim(ink,NATIVE,'2','4'),claim(NATIVE,USDC,'5','1')]),/conserved/);
 assert.throws(()=>verifyClaims(leg,USDC,[claim(EURC,NATIVE,'2','5'),claim(NATIVE,USDC,'5','1')]),/inconsistent/);
 assert.throws(()=>verifyClaims(leg,USDC,[claim(ink,NATIVE,'4','5'),claim(NATIVE,USDC,'5','1')]),/authorization/);
 assert.throws(()=>verifyClaims(leg,USDC,[claim(ink,NATIVE,'2','5'),claim(NATIVE,USDC,'5','0.9')]),/incorrect/);
});
test('integer rounding and exact settlement hold for 120 bounded executable-path allocations',async()=>{
 for(let n=1;n<=120;n++){const total=fmt(BigInt(n)*111111n);const q=await routeAllocation({settlement:USDC,total,rows:[row(USDC,fmt(raw(total)/3n)),row(NATIVE,'10')],approved,slippageBps:50,router});assert.equal(q.legs.reduce((s,l)=>s+raw(l.out),0n),raw(total));for(const l of q.legs)assert(raw(l.max)>=raw(l.expected))}
});

import {assertBundle,parsePool,exactOut,sharedCosts,sharedPoolAllocation,revalidateShared} from '../payment/routing/shared-pool.mjs';
const terminalPool={id:'a'.repeat(64),type:'constant_product',fee_bp:30,reserves:[{asset:USDC.code+':'+USDC.issuer,amount:'1000000'},{asset:'native',amount:'620000'}]};
const bridgePool={id:'b'.repeat(64),type:'constant_product',fee_bp:30,reserves:[{asset:EURC.code+':'+EURC.issuer,amount:'1000'},{asset:USDC.code+':'+USDC.issuer,amount:'1500000'}]};
const testPools=async path=>{
 if(path==='/liquidity_pools/'+terminalPool.id)return terminalPool;
 if(path==='/liquidity_pools/'+bridgePool.id)return bridgePool;
 const reserves=new URLSearchParams(path.split('?')[1]).get('reserves');
 return {_embedded:{records:reserves.includes('native')?[terminalPool]:[bridgePool]}};
};
test('shared pool aggregate exact-output quote respects both balances and rejects unbound overlap',async()=>{
 const q=await sharedPoolAllocation({settlement:NATIVE,total:'1.20',rows:[row(USDC,'1'),row(EURC,'0.0007')],approved:[NATIVE,USDC,EURC],preferences:{order:[key(USDC),key(EURC)]},get:testPools});
 assert.equal(q.legs.length,2);assert.equal(q.legs.reduce((s,l)=>s+raw(l.out),0n),raw('1.20'));assert.deepEqual(q.legs[1].path,[USDC]);
 assert(raw(q.legs[0].max)<=raw('1'));assert(raw(q.legs[1].max)<=raw('0.0007'));
 assert.throws(()=>assertDisjoint(q.legs,NATIVE),/share liquidity/);
 assert(assertBundle(q.legs,NATIVE,[NATIVE,USDC,EURC]));
 assert(await revalidateShared(q.legs,NATIVE,[NATIVE,USDC,EURC],testPools));
 const changed=async path=>path.endsWith(terminalPool.id)?{...terminalPool,reserves:[{...terminalPool.reserves[0],amount:'2000000'},terminalPool.reserves[1]]}:testPools(path);
 await assert.rejects(revalidateShared(q.legs,NATIVE,[NATIVE,USDC,EURC],changed),/exceeds approved maximum/);
 const tampered=structuredClone(q.legs);tampered[1].path=[EURC];assert.throws(()=>assertBundle(tampered,NATIVE),/direction/);
});
test('shared pools refuse unsupported assets, insufficient combined caps and malformed endpoints',async()=>{
 const opts={settlement:NATIVE,total:'1.2',rows:[row(USDC,'1'),row(EURC,'0.0007')],approved:[NATIVE,USDC,EURC],get:testPools};
 await assert.rejects(sharedPoolAllocation({...opts,preferences:{limits:{[key(USDC)]:'0.05',[key(EURC)]:'0.00001'}}}),/No safe shared-pool/);
 await assert.rejects(sharedPoolAllocation({...opts,approved:[NATIVE,USDC]}),/two eligible/);
 assert.throws(()=>parsePool(terminalPool,EURC,NATIVE),/endpoints/);
 const terminal=parsePool(terminalPool,USDC,NATIVE),bridge=parsePool(bridgePool,EURC,USDC);
 const [a,b]=sharedCosts(terminal,bridge,raw('0.6'),raw('0.6'));
 assert(a>=exactOut(terminal,raw('0.6')));assert(b>=exactOut(bridge,exactOut(terminal,raw('0.6'))));
});
