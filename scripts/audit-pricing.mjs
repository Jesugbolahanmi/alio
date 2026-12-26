// Read-only provider challenges and public Testnet liquidity. Never pays.
import fs from 'node:fs';
import {decodePaymentRequiredHeader} from '@x402/core/http';
import {providerRequest} from '../smart/provider-http.mjs';
import {externalRegistry,pinExternal} from '../smart/external-policy.mjs';
import {NATIVE,USDC,EURC,horizonParams} from '../payment/assets.mjs';
const out='evidence/phase-2/pricing-polish';fs.mkdirSync(out,{recursive:true});
const providers=[];
for(const s of Object.values(externalRegistry))try{
 const r=await providerRequest(s.id,s.url,{...(s.id==='portrait'?{body:'{}'}:{})});
 const terms=decodePaymentRequiredHeader(r.headers['payment-required']);const a=pinExternal(terms,s.id,s.url);
 providers.push({id:s.id,url:s.url,http:r.status,amount:a.amount,asset:a.asset,payTo:a.payTo,network:a.network,policyMatches:true,paid:false});
}catch(e){providers.push({id:s.id,status:'unavailable or policy mismatch',error:e.message,paid:false});}
fs.writeFileSync(out+'/provider-challenges.json',JSON.stringify({at:new Date().toISOString(),providers},null,2));
const base='https://horizon-testnet.stellar.org',results=[];
for(const [sell,buy] of [[NATIVE,USDC],[EURC,USDC],[NATIVE,EURC]]){
 const params=new URLSearchParams({...horizonParams(sell,'selling'),...horizonParams(buy,'buying'),limit:'20'});
 const r=await fetch(base+'/order_book?'+params,{signal:AbortSignal.timeout(20000)});
 results.push({kind:'order_book',selling:sell,buying:buy,http:r.status,...(r.ok?await r.json():{}),depthLimit:20,provenance:'Unknown operators/funding; public visibility is not independent liquidity evidence'});
}
for(const source of [NATIVE,EURC])for(const amount of ['0.01','1','2','3','5']){
 const p=new URLSearchParams({source_assets:source.type==='native'?'native':source.code+':'+source.issuer,...horizonParams(USDC,'destination'),destination_amount:amount});
 const r=await fetch(base+'/paths/strict-receive?'+p,{signal:AbortSignal.timeout(20000)});
 results.push({kind:'strict_receive',source,destination:USDC,amount,http:r.status,paths:r.ok?(await r.json())._embedded.records.slice(0,5):[],provenance:'Class U: live executable quotes, operator independence unknown'});
}
fs.writeFileSync(out+'/liquidity-audit.json',JSON.stringify({at:new Date().toISOString(),network:'stellar:testnet',readOnly:true,results},null,2));
console.log(JSON.stringify({providers,liquiditySnapshots:results.length,noPayments:true}));
