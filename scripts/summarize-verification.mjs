import { readFileSync,writeFileSync,existsSync } from 'node:fs';
const matrix=[
 [1,'Direct USDC','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json'],
 [2,'Native XLM conversion','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json'],
 [3,'Independent third-party credit asset','BLOCKED','liquidity/independent-assets.json','EURC acquisition path unavailable'],
 [4,'Two-asset checkout','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json'],
 [5,'Three-asset checkout','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json','INK is controlled liquidity'],
 [6,'Partial balance consumption','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json'],
 [7,'Automatic allocation','HOSTED_PREVIEW_VERIFIED','hosted-checkout/preview/browser.json'],
 [8,'Manual exclusions and caps','LIVE_TESTNET_VERIFIED','stellar-testnet/payment-engine.json','Engine/API preferences verified; full manual UI incomplete'],
 [9,'Sponsored network fees','LIVE_TESTNET_VERIFIED','recovery/live-results.json'],
 [10,'Zero-XLM buyer','LIVE_TESTNET_VERIFIED','recovery/live-results.json'],
 [11,'Insufficient balance','LOCALLY_VERIFIED','regression-log.txt'],
 [12,'Insufficient liquidity','LOCALLY_VERIFIED','regression-log.txt','Live liquidity withdrawal separately tested under atomic failure'],
 [13,'Expired quote','LOCALLY_VERIFIED','regression-log.txt'],
 [14,'Price movement and maxima','LOCALLY_VERIFIED','regression-log.txt','Controlled book-depth/slippage and envelope checks; live price-movement test not run'],
 [15,'Atomic failure','LIVE_TESTNET_VERIFIED','recovery/live-results.json'],
 [16,'Duplicate submission','LIVE_TESTNET_VERIFIED','merchant/http-results.json'],
 [17,'Transaction replay into another intent','LOCALLY_VERIFIED','regression-log.txt','Sponsor rejects reusing the signed transaction with another intent ID; not a separate live replay submission'],
 [18,'Actual wallet rejection','NOT_RUN',null,'Requires supported wallet extension interaction'],
 [19,'Post-submit network interruption','LIVE_SETTLEMENT_WITH_CONTROLLED_FAULT','recovery/fault-results.json','Application response deliberately failed after actual Testnet settlement; reconciled with exactly one submission'],
 [20,'Browser refresh','HOSTED_PREVIEW_VERIFIED','hosted-checkout/preview/browser.json'],
 [21,'Forced fulfilment failure','LIVE_SETTLEMENT_WITH_CONTROLLED_FAULT','recovery/fault-results.json','Existing actual settled receipt reconciled while the local bundle was unavailable; bundle restored and digest checked without another charge'],
 [22,'Protected purchase access','LOCALLY_VERIFIED','marketplace-checkout/public-order.json','Authorized bundle downloaded and unrelated generated account refused'],
 [23,'Independent merchant','PARTIALLY_VERIFIED','merchant/http-results.json','Separate recipient and API verified; external webhook delivery outstanding'],
 [24,'Internal x402','NOT_RUN','x402-live/browser.json'],
 [25,'External x402','NOT_RUN','x402-live/browser.json'],
 [26,'Reloadly sandbox','BLOCKED',null,'Missing private sandbox credentials; supplier sequence also needs refactor'],
 [27,'Concurrent checkout','LIVE_TESTNET_VERIFIED','merchant/http-results.json','Two simultaneous submissions with one buyer sequence produce one settlement and one stale-quote rejection'],
 [28,'Hosted buyer checkout','HOSTED_PREVIEW_VERIFIED','hosted-checkout/preview/browser.json'],
 [29,'Network isolation','LOCALLY_VERIFIED','regression-log.txt','Mainnet transaction configuration rejected without submission'],
 [30,'Hosted new session and restart recovery','PARTIALLY_VERIFIED','hosted-checkout/preview/public-orders.json','New browser session and persisted preview history verified; explicit hosted restart not forced'],
].map(([id,name,status,evidence,note])=>({id,name,status,evidence,note}));
function read(path){return existsSync('evidence/'+path)?JSON.parse(readFileSync('evidence/'+path,'utf8').replace(/^\uFEFF/,'')):null}
const x=read('x402-live/browser.json');
for(const [id,kind] of [[24,'club'],[25,'remote']]){const t=x?.tests?.find(t=>t.name===kind);if(t)matrix[id-1].status=t.status==='pass'?'LIVE_TESTNET_VERIFIED':'FAILED_OR_BLOCKED';}
const production=read('hosted-checkout/production/browser.json');
if(production?.checks?.length===7&&!production.failure){matrix[27].status='HOSTED_PRODUCTION_VERIFIED';matrix[27].evidence='hosted-checkout/production/browser.json'}
const restored=read('hosted-checkout/production/recovery.json');
if(restored?.status==='pass'&&restored.afterRedeployment){matrix[29].status='HOSTED_PRODUCTION_VERIFIED';matrix[29].evidence='hosted-checkout/production/recovery.json';matrix[29].note='New browser session and protected re-download succeeded after a subsequent production deployment, with zero additional payments'}
const counts={};for(const t of matrix)counts[t.status]=(counts[t.status]||0)+1;
const log=readFileSync('evidence/regression-log.txt','utf8').replace(/\0/g,'');
const total=name=>{const m=log.match(new RegExp('\\b'+name+'\\s+(\\d+)'));return m?Number(m[1]):null};
const result={at:new Date().toISOString(),network:'testnet',baseline:{passed:27,failed:0,skipped:0},
 localSoftware:{passed:total('pass'),failed:total('fail'),skipped:total('skipped'),evidence:'regression-log.txt',note:'Fixture/unit/integration assertions; not live payment count'},
 liveEngine:read('stellar-testnet/payment-engine.json')?.tests?.map(t=>({name:t.name,status:t.status,hash:t.proof?.hash})),
 liveRecovery:read('recovery/live-results.json')?.tests,
 controlledFaults:read('recovery/fault-results.json')?.tests,
 merchantHTTP:read('merchant/http-results.json')?.tests,
 previewBrowser:read('hosted-checkout/preview/browser.json'),productionBrowser:production,
 productionRecovery:restored,
 qr:read('qr-live/browser.json'),qrScan:read('qr-live/scan.json'),dependencyAudit:read('dependency-audit.json')?.metadata?.vulnerabilities,
 requiredScenarioCounts:counts,requiredScenarios:matrix,
 note:'Assertions overlap and sometimes share a transaction. Counts must not be represented as unique payments. Missing scenarios are not completion claims.'};
writeFileSync('evidence/verification-results.json',JSON.stringify(result,null,2)+'\n');
console.log(JSON.stringify({localSoftware:result.localSoftware,requiredScenarioCounts:counts},null,2));
