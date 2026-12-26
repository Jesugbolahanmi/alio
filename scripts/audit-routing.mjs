// Deterministic audit fixture. No network calls, accounts or payments.
import {writeFileSync} from 'node:fs';
import {routeAllocation} from '../payment/routing/optimizer.mjs';
import {assertDisjoint} from '../payment/routing/paths.mjs';
import {USDC,NATIVE,EURC,key} from '../payment/assets.mjs';
import {raw,fmt} from '../smart/planner.mjs';
const ink={type:'credit_alphanum4',code:'INK',issuer:EURC.issuer},approved=[USDC,NATIVE,ink];
const fields=(a,p)=>a.type==='native'?{[p+'_asset_type']:'native'}:{[p+'_asset_type']:a.type,[p+'_asset_code']:a.code,[p+'_asset_issuer']:a.issuer};
const record=(s,out,input,path=[])=>({...fields(s,'source'),...fields(USDC,'destination'),destination_amount:out,source_amount:input,path:path.map(a=>({asset_type:a.type,...(a.type==='native'?{}:{asset_code:a.code,asset_issuer:a.issuer})}))});
const router={
 receive:async(s,d,out)=>s.code==='INK'?(raw(out)>raw('0.5')?[]:[record(s,out,'0.4',[NATIVE]),record(s,out,'0.5')]):[record(s,out,fmt((raw(out)*6n+9n)/10n))],
 send:async(s,d,cap)=>s.code==='INK'?[record(s,'0.5',cap)]:[record(s,fmt(raw(cap)*10n/6n),cap)]
};
let actual;
try{await routeAllocation({settlement:USDC,total:'1',rows:[{asset:ink,id:key(ink),eligible:true,spendable:'0.5'},{asset:NATIVE,id:key(NATIVE),eligible:true,spendable:'1'}],approved,slippageBps:0,router});actual='quoted'}catch(e){actual=e.message}
if(!actual.startsWith('Insufficient executable liquidity'))throw Error('Audit fixture did not reproduce expected failure: '+actual);
const feasible=[{asset:ink,id:key(ink),expected:'0.5',max:'0.5',out:'0.5',path:[]},{asset:NATIVE,id:key(NATIVE),expected:'0.3',max:'0.3',out:'0.5',path:[]}];
assertDisjoint(feasible,USDC,approved);
const evidence={case:'Feasible alternate disjoint route is missed by greedy selection',classification:'Deterministic mocked routing counterexample, not a live market observation',total:'1',actual,feasibleAlternative:feasible,explanation:'The cheaper INK route consumes the XLM/USDC pair, blocking the second source. Selecting the available direct INK route instead would allow exact settlement within both source caps.'};
writeFileSync('evidence/phase-2/build-audit/routing-counterexample.json',JSON.stringify(evidence,null,2));
console.log(JSON.stringify(evidence));
