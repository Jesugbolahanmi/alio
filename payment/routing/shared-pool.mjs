import {key,sdkAsset} from '../assets.mjs';
import {amount,withSlippage} from '../allocation.mjs';
import {fmt} from '../../smart/planner.mjs';
import {assertDisjoint,pathEdges} from './paths.mjs';

const check=(ok,msg)=>{if(!ok)throw Error(msg)};
const ceiling=(n,d)=>(n+d-1n)/d;
const poolAsset=a=>a.type==='native'?'native':a.code+':'+a.issuer;
const MODE='shared-pool-v1';
const poolId=/^[a-f0-9]{64}$/;

// Only admit the two-leg same-direction shared terminal edge, backed by
// publicly discoverable constant-product pools. All other overlap is refused.
export function assertBundle(legs,settlement,approved){
 const bound=legs.some(l=>l.poolBound);
 if(!bound){assertDisjoint(legs,settlement,approved);return null}
 check(legs.length===2,'Shared pool requires exactly two sources');
 const [direct,via]=legs;const info=direct.poolBound;
 check(info?.mode===MODE&&JSON.stringify(info)===JSON.stringify(via.poolBound),'Invalid shared pool binding');
 check(poolId.test(info.terminal)&&poolId.test(info.bridge)&&info.terminal!==info.bridge,'Invalid shared pool IDs');
 check(direct.id===key(direct.asset)&&via.id===key(via.asset)&&direct.id!==via.id&&direct.id!==key(settlement)&&via.id!==key(settlement),'Invalid shared pool source identity');
 check(direct.path?.length===0&&via.path?.length===1&&key(via.path[0])===direct.id,'Unsupported shared pool direction');
 for(const leg of legs){pathEdges(leg.asset,leg.path,settlement,approved);check(amount(leg.out)>0n&&amount(leg.expected)>0n&&amount(leg.expected)<=amount(leg.max),'Invalid shared pool amount')}
 return info;
}
export function parsePool(record,from,to){
 check(record&&poolId.test(record.id)&&record.type==='constant_product'&&record.fee_bp===30,'Unsupported pool');
 check(record.reserves?.length===2&&record.reserves[0].asset!==record.reserves[1].asset,'Malformed pool reserves');
 const source=record.reserves.find(r=>r.asset===poolAsset(from)),destination=record.reserves.find(r=>r.asset===poolAsset(to));
 check(source&&destination,'Pool endpoints changed');
 const x=amount(source.amount),y=amount(destination.amount);check(x>0n&&y>0n,'Empty liquidity pool');
 return {id:record.id,x,y,fee:BigInt(record.fee_bp)};
}
export function exactOut(pool,out){
 check(out>0n&&out<pool.y,'Insufficient pool reserves');
 return ceiling(pool.x*out*10000n,(pool.y-out)*(10000n-pool.fee));
}
// Compute worst marginal costs from a pool state that has already supplied
// the entire invoice. More conservative than two unrelated per-leg quotes.
export function sharedCosts(terminal,bridge,first,second){
 check(first>0n&&second>0n,'Both sources must contribute');
 const total=first+second;
 const aggregate=exactOut(terminal,total);
 const worst={...terminal,x:terminal.x+aggregate,y:terminal.y-total};
 const a=exactOut(worst,first),intermediate=exactOut(worst,second);
 const b=exactOut(bridge,intermediate);
 return [a,b];
}
async function findPool(get,from,to){
 const params=new URLSearchParams({reserves:poolAsset(from)+','+poolAsset(to),limit:'10'});
 const records=(await get('/liquidity_pools?'+params))._embedded.records;
 const available=records.flatMap(r=>{try{return [parsePool(r,from,to)]}catch{return []}});
 // Asset pair/version identifies one constant-product pool. Refuse ambiguous
 // or missing snapshots instead of estimating from an unidentified venue.
 check(available.length===1,'No unique verified constant-product pool for the shared route');
 return available[0];
}
const cap=(row,prefs)=>{const balance=amount(row.spendable);const limit=prefs.limits?.[row.id];return limit===undefined?balance:(amount(limit)<balance?amount(limit):balance)};
export async function sharedPoolAllocation({settlement,total,rows,approved,preferences={},slippageBps=50,exactSources=[],get}){
 const target=amount(total),allowed=new Set(approved.map(key)),excluded=new Set(preferences.excluded||[]),exact=new Set(exactSources);
 check(target>=2n,'Shared pool invoice too small');
 const eligible=rows.filter(r=>r.eligible&&r.id===key(r.asset)&&allowed.has(r.id)&&!excluded.has(r.id)&&cap(r,preferences)>0n);
 check(eligible.length===2&&eligible.every(r=>r.id!==key(settlement)),'Shared routing requires two eligible non-settlement assets');
 check(allowed.has(key(settlement)),'Settlement excluded from policy');
 // A preferred source is tried as the direct leg first, but each direction
 // is considered. Caps are respected even in an alternative allocation.
 const order=preferences.order||[];eligible.sort((a,b)=>(order.includes(a.id)?order.indexOf(a.id):order.length)-(order.includes(b.id)?order.indexOf(b.id):order.length)||a.id.localeCompare(b.id));
 const tolerance=r=>exact.has(r.id)?0:slippageBps;
 for(const direct of eligible){
  const via=eligible.find(r=>r!==direct);
  try{
   const [terminal,bridge]=await Promise.all([findPool(get,direct.asset,settlement),findPool(get,via.asset,direct.asset)]);
   check(terminal.id!==bridge.id,'Pools must differ');
   // Bound the aggregate output to <1% of current pool reserves. This is
   // deliberately narrow and avoids illiquid/large shared-pair candidates.
   check(target*100n<terminal.y,'Shared pool invoice exceeds safe depth');
   const worst={...terminal,x:terminal.x+exactOut(terminal,target),y:terminal.y-target};
   const f=(n)=>withSlippage(exactOut(worst,n),tolerance(direct));
   let lo=1n,hi=target-1n,best=0n;
   while(lo<=hi){const mid=(lo+hi)/2n;if(f(mid)<=cap(direct,preferences)){best=mid;lo=mid+1n}else hi=mid-1n}
   if(!best)continue;
   // Prefer a balanced split when both sources can cover it. If not, use
   // the direct leg's highest affordable allocation to reduce the via cost.
   for(const first of [...new Set([target/2n,best].filter(n=>n>0n&&n<=best&&n<target))]){
    const second=target-first;
    const [a,b]=sharedCosts(terminal,bridge,first,second);
    const inter=exactOut(worst,second);if(inter*100n>=bridge.y)continue;
    const maxA=withSlippage(a,tolerance(direct)),maxB=withSlippage(b,tolerance(via));
    if(maxA>cap(direct,preferences)||maxB>cap(via,preferences))continue;
    const info={mode:MODE,terminal:terminal.id,bridge:bridge.id};
    const leg=(r,out,expected,max,path)=>({asset:r.asset,id:r.id,code:r.asset.code,expected:fmt(expected),out:fmt(out),max:fmt(max),path,poolBound:info,liquidity:'Conservative shared-pool bound; actual execution may use order-book offers or pool liquidity',provenance:'U'});
    const legs=[leg(direct,first,a,maxA,[]),leg(via,second,b,maxB,[direct.asset])];
    assertBundle(legs,settlement,approved);
    return {legs,strategy:'Bounded two-source shared terminal pool; aggregate depth and caps verified; strict-receive operations remain atomic.',diagnostics:[]};
   }
  }catch(e){if(e.name==='AbortError')throw e}
 }
 throw Error('No safe shared-pool allocation within the permitted source caps');
}
export async function revalidateShared(legs,settlement,approved,get){
 const info=assertBundle(legs,settlement,approved);if(!info)return false;
 const [direct,via]=legs;
 const [terminal,bridge]=await Promise.all([get('/liquidity_pools/'+info.terminal).then(p=>parsePool(p,direct.asset,settlement)),get('/liquidity_pools/'+info.bridge).then(p=>parsePool(p,via.asset,direct.asset))]);
 check(terminal.id===info.terminal&&bridge.id===info.bridge,'Pool identity mismatch');
 const total=amount(direct.out)+amount(via.out);
 check(total*100n<terminal.y,'Shared pool depth changed. Requote.');
 const worst={...terminal,x:terminal.x+exactOut(terminal,total),y:terminal.y-total};
 check(exactOut(worst,amount(via.out))*100n<bridge.y,'Bridge pool depth changed. Requote.');
 const costs=sharedCosts(terminal,bridge,amount(direct.out),amount(via.out));
 check(costs.every((n,i)=>n<=amount(legs[i].max)),'Aggregate route exceeds approved maximum. Requote.');
 return true;
}
