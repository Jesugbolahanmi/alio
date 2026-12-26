import {key,sdkAsset,identity} from '../assets.mjs';
import {amount} from '../allocation.mjs';
export const pairKey=(a,b)=>[key(a),key(b)].sort().join('|');
export function pathEdges(source,path,destination,approved){
 const chain=[source,...path,destination];
 if(!Array.isArray(path)||path.length>5)throw Error('Unsupported payment path length');
 const seen=new Set(),allowed=approved&&new Set(approved.map(key));
 for(const a of chain){sdkAsset(a);const id=key(a);if(seen.has(id))throw Error('Cyclic payment path');seen.add(id);if(allowed&&!allowed.has(id))throw Error('Path contains an unapproved issuer')}
 return chain.slice(1).map((a,i)=>pairKey(chain[i],a));
}
export function candidate(record,source,destination,out,approved){
 if(key(identity({asset_type:record.source_asset_type,asset_code:record.source_asset_code,asset_issuer:record.source_asset_issuer}))!==key(source)||key(identity({asset_type:record.destination_asset_type,asset_code:record.destination_asset_code,asset_issuer:record.destination_asset_issuer}))!==key(destination))throw Error('Path endpoint identity mismatch');
 if(amount(record.destination_amount)!==amount(out)||amount(record.source_amount)<=0n)throw Error('Path amount mismatch');
 const path=record.path.map(identity),edges=pathEdges(source,path,destination,approved);
 return {asset:source,id:key(source),code:source.code,expected:record.source_amount,out,path,edges,liquidity:'Horizon executable path; order book and/or pool selected by protocol',provenance:'U',rate:{sourceUnits:record.source_amount,settlementUnits:out},complexity:path.length+1};
}
export function assertDisjoint(legs,settlement,approved){
 const used=new Set();
 for(const leg of legs){if(key(leg.asset)===key(settlement))continue;for(const edge of pathEdges(leg.asset,leg.path||[],settlement,approved)){if(used.has(edge))throw Error('Routes share liquidity. Exclude a competing asset or request an alternative quote.');used.add(edge)}}
}
