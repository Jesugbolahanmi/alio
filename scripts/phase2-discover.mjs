import {mkdirSync,writeFileSync} from 'node:fs';
import {USDC,EURC,NATIVE} from '../payment/assets.mjs';
import {strictReceive} from '../payment/engine.mjs';
import {TESTNET,assertTestnet} from '../payment/network.mjs';
const out='evidence/phase-2/independent-liquidity';mkdirSync(out,{recursive:true});
await assertTestnet();
const hashes=['e606bb34aa217db838d1570ae02f58ef2e77b10ee6a2bf4858049fef7ca9f810','e95d2f45c91bf5133e7de35341f1ae4c64f3211cb0aaef55e3d71c0bb37bc497','0bfb57fa16ed492741cf189a2226a3da8655c888293a06192b0a2d9b84f9e177'];
const historical=await Promise.all(hashes.map(async hash=>{const r=await fetch(TESTNET.horizon+'/transactions/'+hash,{signal:AbortSignal.timeout(20000)});const v=await r.json();return {hash,httpStatus:r.status,successful:v.successful,ledger:v.ledger,createdAt:v.created_at}}));
const routes=[];for(const [source,dest] of [[NATIVE,USDC],[EURC,USDC],[NATIVE,EURC]]){try{routes.push({source,destination:dest,out:'1',records:await strictReceive(source,dest,'1'),provenance:'U: public route does not establish issuer, liquidity or funding independence'})}catch(e){routes.push({source,destination:dest,error:e.message})}}
const pools=await (await fetch(TESTNET.horizon+'/liquidity_pools?reserves='+encodeURIComponent('native,USDC:'+USDC.issuer)+'&limit=100',{signal:AbortSignal.timeout(20000)})).json();
writeFileSync(out+'/discovery.json',JSON.stringify({at:new Date().toISOString(),network:'testnet',historical,routes,pools},null,2));console.log('Historical receipts',historical.map(x=>x.httpStatus).join(','));console.log('Live path counts',routes.map(x=>x.records?.length??'unavailable').join(','));console.log('Matching pools',pools._embedded?.records?.length??'unavailable');
