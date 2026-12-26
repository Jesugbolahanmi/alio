import {amount,withSlippage} from '../allocation.mjs';
import {fmt} from '../../smart/planner.mjs';
import {key} from '../assets.mjs';
import {candidate,assertDisjoint,pathEdges} from './paths.mjs';

// Bounded backtracking. Admitted operations never reuse an unordered asset pair.
export async function routeAllocation({settlement,total,rows,approved,preferences={},slippageBps=50,exactSources=[],maxOperations=10,router}){
 const target=amount(total);if(target<=0n)throw Error('Settlement amount must be positive');withSlippage(0n,slippageBps);
 if(!Array.isArray(preferences.excluded||[])||!Array.isArray(preferences.order||[])||!Number.isInteger(maxOperations)||maxOperations<1||maxOperations>10)throw Error('Invalid routing preferences');
 const exact=new Set(exactSources),tolerance=row=>exact.has(row.id)?0:slippageBps;
 const excluded=new Set(preferences.excluded||[]),order=preferences.order||[],seen=new Set(),caps=new Map();
 const sources=rows.filter(r=>{if(seen.has(r.id))throw Error('Duplicate source identity');seen.add(r.id);return r.eligible&&!excluded.has(r.id)});
 sources.sort((a,b)=>{if(a.id===key(settlement))return -1;if(b.id===key(settlement))return 1;const rank=x=>order.includes(x)?order.indexOf(x):order.length;return rank(a.id)-rank(b.id)||a.id.localeCompare(b.id)});
 for(const row of sources){let cap=amount(row.spendable);if(preferences.limits?.[row.id]!==undefined){const limit=amount(preferences.limits[row.id]);if(limit<cap)cap=limit}caps.set(row.id,cap)}
 const started=Date.now(),cache=new Map(),failed=new Set(),diagnostics=[];let requests=0,states=0;
 function budget(){if(requests>=96||states>256||Date.now()-started>45000)throw Error('Route search budget exhausted. Select fewer assets or different limits and requote.')}
 async function request(kind,row,n){const id=kind+':'+row.id+':'+n;if(!cache.has(id)){budget();requests++;cache.set(id,await router[kind](row.asset,settlement,fmt(n)))}return cache.get(id)}
 const note=(asset,reason)=>{if(diagnostics.length<80)diagnostics.push({asset,reason})};
 function usable(records,row,out,legs){return records.flatMap(record=>{try{
  const c=candidate(record,row.asset,settlement,fmt(out),approved);c.max=fmt(withSlippage(amount(c.expected),tolerance(row)));
  if(amount(c.max)>caps.get(row.id))return [];assertDisjoint([...legs,c],settlement,approved);return [c];
 }catch(e){note(row.id,e.message);return []}}).sort((a,b)=>amount(a.max)<amount(b.max)?-1:amount(a.max)>amount(b.max)?1:a.complexity-b.complexity).slice(0,6)}
 async function search(index,remaining,legs){
  if(!remaining)return legs;if(index>=sources.length||legs.length>=maxOperations)return null;
  states++;budget();const edges=legs.flatMap(l=>l.id===key(settlement)?[]:pathEdges(l.asset,l.path||[],settlement,approved)).sort();
  const state=index+':'+remaining+':'+edges.join(',');if(failed.has(state))return null;
  const row=sources[index],cap=caps.get(row.id);if(!cap)return search(index+1,remaining,legs);
  if(row.id===key(settlement)){const out=cap<remaining?cap:remaining;return search(index+1,remaining-out,[...legs,{asset:row.asset,id:row.id,code:row.asset.code,expected:fmt(out),max:fmt(out),out:fmt(out),path:[]}])}
  const full=usable(await request('receive',row,remaining),row,remaining,legs);if(full.length)return [...legs,full[0]];
  const tried=new Set();let spending=cap*10000n/BigInt(10000+tolerance(row));
  for(let probe=0;probe<7&&spending>0n;probe++,spending/=2n){
   const outputs=await request('send',row,spending),amounts=[];
   for(const record of outputs){try{const c=candidate(record,row.asset,settlement,record.destination_amount,approved);if(amount(c.expected)!==spending)continue;const n=amount(c.out);amounts.push(n>remaining?remaining:n)}catch(e){note(row.id,e.message)}}
   for(const out of [...new Set(amounts.filter(n=>n>0n).map(String))].map(BigInt).sort((a,b)=>a>b?-1:1).slice(0,4)){
    for(const option of usable(await request('receive',row,out),row,out,legs)){
     const id=option.out+':'+JSON.stringify(option.path);if(tried.has(id))continue;tried.add(id);
     const solution=await search(index+1,remaining-out,[...legs,option]);if(solution)return solution;
    }
   }
  }
  const solution=await search(index+1,remaining,legs);if(solution)return solution;
  failed.add(state);note(row.id,'No complete allocation through this source within the search bounds');return null;
 }
 const legs=await search(0,target,[]);if(!legs)throw Error('Insufficient executable liquidity for the permitted caps, or routes compete for liquidity. Exclude competing assets or requote.');
 assertDisjoint(legs,settlement,approved);if(legs.reduce((sum,l)=>sum+amount(l.out),0n)!==target)throw Error('Settlement allocation mismatch');
 return {legs,diagnostics,slippageBps,requests,states,strategy:'Settlement first, then preferred source order with bounded alternative-path, partial-budget and source-exclusion backtracking. Pair-disjoint routes only. No global optimum or future execution guarantee.'};
}
