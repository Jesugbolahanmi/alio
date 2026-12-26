import {Asset} from '@stellar/stellar-sdk';
import {key} from '../assets.mjs';
import {raw,fmt} from '../../smart/planner.mjs';
import {pathEdges} from './paths.mjs';
const check=(v,m)=>{if(!v)throw Error(m)};
const asset=a=>{const s=Asset.fromOperation(a);return s.isNative()?{type:'native',code:'XLM'}:{type:s.code.length<=4?'credit_alphanum4':'credit_alphanum12',code:s.code,issuer:s.issuer}};
// Claim order may be reverse route order for strict-receive execution. Validate
// the directed asset-flow graph and per-edge conservation, not array positions.
export function verifyClaims(leg,settlement,offers){
 pathEdges(leg.asset,leg.path||[],settlement);
 const chain=[leg.asset,...(leg.path||[]),settlement],edges=chain.slice(1).map((a,i)=>({from:key(chain[i]),to:key(a),bought:0n,sold:0n})),claims=[];
 check(offers.length>0&&offers.length<=1000,'Missing or excessive exchange claims');
 for(const atom of offers){
  const t=atom.orderBook||atom.liquidityPool||atom.v0;check(t,'Unknown exchange claim');
  const from=asset(t.assetBought),to=asset(t.assetSold),edge=edges.find(e=>e.from===key(from)&&e.to===key(to));
  check(edge&&t.amountBought>0n&&t.amountSold>0n,'Exchange claim is inconsistent with the approved path');
  edge.bought+=t.amountBought;edge.sold+=t.amountSold;
  const pool=t.liquidityPoolId?.value||t.liquidityPoolId;
  claims.push({venue:atom.liquidityPool?'pool':'order_book',source:from,destination:to,sourceAmount:fmt(t.amountBought),destinationAmount:fmt(t.amountSold),...(pool?{poolId:Buffer.from(pool).toString('hex')}:{}),...(t.offerId!==undefined?{offerId:String(t.offerId)}:{})});
 }
 for(const [i,edge] of edges.entries()){check(edge.bought>0n&&edge.sold>0n,'Missing path edge execution');if(i)check(edges[i-1].sold===edge.bought,'Intermediate asset flow is not conserved')}
 const debit=edges[0].bought;check(edges.at(-1).sold===raw(leg.out)&&debit<=raw(leg.max),'Execution exceeded authorization or delivered an incorrect amount');
 return {debit,claims};
}
