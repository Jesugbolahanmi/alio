import { raw, fmt, cost } from '../smart/planner.mjs';

export const MAX_AMOUNT = 9223372036854775807n;
export function amount(s) { const n=raw(s); if(n>MAX_AMOUNT)throw Error('Stellar amount exceeds int64'); return n; }
export function withSlippage(n,bps) {
  if(!Number.isSafeInteger(bps)||bps<0||bps>100)throw Error('Slippage must be between 0 and 100 basis points');
  return (n*BigInt(10000+bps)+9999n)/10000n;
}
// A split uses only direct source/destination books. Distinct source assets
// therefore cannot consume the same offers or pools. Multi-hop splits are refused.
export function allocate({settlement, rows, books, total, preferences={}, slippageBps=50, maxOperations=10}) {
  const target=amount(total); if(target<=0n)throw Error('Settlement amount must be positive');
  if(!Number.isSafeInteger(maxOperations)||maxOperations<1||maxOperations>100)throw Error('Invalid operation limit');
  withSlippage(0n,slippageBps);
  const seen=new Set();for(const row of rows){if(seen.has(row.id))throw Error('Duplicate asset identity');seen.add(row.id)}
  const excluded=new Set(preferences.excluded||[]), order=preferences.order||[];
  if(!Array.isArray(preferences.excluded||[])||!Array.isArray(order))throw Error('Invalid asset preferences');
  const sorted=rows.filter(r=>r.eligible&&!excluded.has(r.id)).sort((a,b)=>{
    if(a.id===settlement)return -1;if(b.id===settlement)return 1;
    const rank=x=>order.includes(x)?order.indexOf(x):order.length;
    return rank(a.id)-rank(b.id)||a.id.localeCompare(b.id);
  });
  let remaining=target;const legs=[];
  for(const row of sorted){
    if(!remaining)break;
    let cap=amount(row.spendable);
    if(preferences.limits?.[row.id]!==undefined){const userCap=amount(preferences.limits[row.id]);if(userCap<cap)cap=userCap}
    if(!cap)continue;
    if(row.id===settlement){const out=cap<remaining?cap:remaining;legs.push({asset:row.asset,id:row.id,code:row.asset.code,expected:fmt(out),max:fmt(out),out:fmt(out),path:[]});remaining-=out;continue}
    const book=books[row.id];if(!book?.length)continue;
    const fits=out=>{const debit=cost(book,out);return debit!==null&&withSlippage(debit,slippageBps)<=cap};
    let lo=0n,hi=remaining;
    while(lo<hi){const mid=(lo+hi+1n)/2n;if(fits(mid))lo=mid;else hi=mid-1n}
    if(!lo)continue;
    const expected=cost(book,lo),max=withSlippage(expected,slippageBps);
    legs.push({asset:row.asset,id:row.id,code:row.asset.code,expected:fmt(expected),max:fmt(max),out:fmt(lo),path:[],liquidity:'SDEX direct book'});
    remaining-=lo;
  }
  if(remaining)throw Error('Insufficient spendable balance or executable liquidity for the selected assets');
  if(legs.length>maxOperations)throw Error('Payment exceeds the operation limit');
  return {legs,settlementAmount:fmt(target),slippageBps,strategy:'Settlement asset first; explicit asset order, then deterministic asset identity. Direct books only for splits.'};
}
