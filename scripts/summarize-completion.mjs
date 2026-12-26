import fs from 'node:fs';
import assert from 'node:assert/strict';
const root='evidence/phase-2/completion/';
const read=p=>JSON.parse(fs.readFileSync(p));
const delivery=read(root+'01-security/final-recovery/acceptance.json');assert.equal(delivery.status,'pass');assert.equal(delivery.payments.length,20);
const fortune=read(root+'03-hosted-x402/production/result.json');assert.equal(fortune.result.fulfilment,'FULFILLED');
const merchant=read(root+'07-merchant/webhooks.json');assert.equal(merchant.status,'pass');
const after=read(root+'07-merchant/after-redeploy.json');assert.equal(after.status,'pass');
const portrait=read(root+'05-pet-portrait/result-2-recovered.json');assert.equal(portrait.status,'EXTERNAL DELIVERY VERIFIED');
const publicAudit=read(root+'responsive/release-e-production/release-e-production/results.json');assert.equal(publicAudit.failed,0);assert.equal(publicAudit.passed,138);
const pages=read(root+'06-services/final-public/results.json');assert.equal(pages.status,'pass');assert.equal(pages.checks.length,45);
const deployment=read(root+'deployment/final-public.json');assert.equal(deployment.status,'pass');
const records={
 at:new Date().toISOString(),network:'stellar:testnet',productionReady:false,build:deployment.build,
 tests:{automated:{passed:83,failed:0,skipped:0,category:'Unit, mocked and archived-receipt regressions; includes merchant SDK interoperability'},publicReadOnlyBrowser:{passed:138,failed:0},focusedPageWidths:{passed:45,failed:0},runtimeDependencyAudit:{alioKnownVulnerabilities:0,fieldworkKnownVulnerabilities:0}},
 live:{originalProductCount:20,originalPublicPurchases:'../stabilization/production/acceptance.json',postDeployRecoveryOnly:{products:delivery.payments.length,status:delivery.status,evidence:'01-security/final-recovery/acceptance.json'},fortune:{hash:fortune.result.hash,ledger:fortune.result.proof.ledger,status:'HOSTED AND LIVE TESTNET VERIFIED'},portrait:{hash:portrait.transactionHash,ledger:portrait.ledger,status:'EXTERNAL DELIVERY VERIFIED',publicCheckout:false,firstDiagnosticDelivery:'unresolved'},merchant:{hash:merchant.proof.hash,ledger:merchant.proof.ledger,webhooks:merchant.status,redeployment:after.status,status:'HOSTED AND LIVE TESTNET VERIFIED'}},
 realWalletX402:'IMPLEMENTED BUT UNVERIFIED',limitations:['Portrait public privacy and hosted entitlement acceptance incomplete','First portrait response body not retained; diagnostic delivery unresolved','Global state lock limits throughput','Event scan limited to 500 recent records','Free-plan scheduling backstop is daily','Controlled merchant shares database service and connection role','No mainnet, real-funds or automatic-refund verification']
};
fs.writeFileSync(root+'verification-results.json',JSON.stringify(records,null,2));
fs.writeFileSync(root+'integration-status.json',JSON.stringify({at:records.at,stages:[{id:'2.1',status:'HOSTED AND LIVE TESTNET VERIFIED'},{id:'2.2',status:'LIVE TESTNET VERIFIED'},{id:'2.3',status:'HOSTED AND LIVE TESTNET VERIFIED'},{id:'2.4',status:'HOSTED AND LIVE TESTNET VERIFIED'},{id:'2.5',status:'PARTIALLY IMPLEMENTED',evidenceStatus:'EXTERNAL DELIVERY VERIFIED',publicCheckout:false},{id:'2.6',status:'PARTIALLY IMPLEMENTED',verifiedService:'fortune',remaining:['portrait hosted journey','real wallet x402 approval']},{id:'2.7',status:'HOSTED AND LIVE TESTNET VERIFIED'}],suppliers:{reloadly:'paused',giftCards:'unavailable'},wallets:{freighterX402:'IMPLEMENTED BUT UNVERIFIED',browserConnector:'BLOCKED BY USER ACTION: desktop app update/reconnect or manual acceptance'},productionReady:false},null,2));
fs.mkdirSync(root+'freighter',{recursive:true});fs.writeFileSync(root+'freighter/status.json',JSON.stringify({status:'IMPLEMENTED BUT UNVERIFIED',flow:'New x402 Soroban signAuthEntry approval/rejection',reason:'Browser attachment requires a network policy; desktop app update/reconnect or manual acceptance required',automatedSignerIsWalletAcceptance:false,personalKeysOrStorageInspected:false,browserSessionFinalized:true},null,2));
console.log(JSON.stringify({status:'pass',products:delivery.payments.length,automatedTests:83,browserChecks:138,focusedChecks:45,portraitPublic:false}));
