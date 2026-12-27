import {readFileSync} from 'node:fs';
import {postgresStore} from '../store.mjs';
import {createApplication} from '../application.mjs';
import {verifyMerchantEnvelope} from '../settlement.mjs';
const env=process.env;
const alio=env.ALIO_API_ORIGIN||'https://alio-sage.vercel.app';
const origin=env.VERCEL_ENV==='preview'&&env.VERCEL_URL?'https://'+env.VERCEL_URL:env.FIELDWORK_ORIGIN||(env.VERCEL_URL?'https://'+env.VERCEL_URL:'');
let build={};try{build=JSON.parse(readFileSync(new URL('../build-version.json',import.meta.url),'utf8'))}catch{}
const config={origin,alio,merchantId:env.ALIO_MERCHANT_ID,destination:env.FIELDWORK_DESTINATION,merchantToken:env.ALIO_MERCHANT_TOKEN,webhookSecrets:[env.ALIO_MERCHANT_WEBHOOK_SECRET,env.ALIO_MERCHANT_PREVIOUS_WEBHOOK_SECRET].filter(Boolean),checkoutEnabled:env.FIELDWORK_CHECKOUT_ENABLED==='true',commit:build.commit||env.ALIO_BUILD_COMMIT||env.VERCEL_GIT_COMMIT_SHA||'development'};
async function api(path,method='GET',body,idem){
 const r=await fetch(alio+'/api/v1'+path,{method,headers:{'Content-Type':'application/json','X-Alio-Merchant':config.merchantId,Authorization:'Bearer '+config.merchantToken,...(idem?{'Idempotency-Key':idem}:{})},...(body?{body:JSON.stringify(body)}:{}),redirect:'error',signal:AbortSignal.timeout(8000)});
 if(!r.ok)throw Error('Alio temporarily unavailable');return r.json();
}
async function verify(order,intent){
 const r=await fetch('https://horizon-testnet.stellar.org/transactions/'+intent.proof.hash,{signal:AbortSignal.timeout(6000)});
 if(!r.ok)throw Error('Testnet confirmation unavailable');verifyMerchantEnvelope(await r.json(),intent.proof,config.destination);
}
// Literal paths let Vercel's file tracer include both browser modules in the function.
const assets={'/recovery-client.mjs':readFileSync(new URL('../recovery-client.mjs',import.meta.url),'utf8'),'/freighter.mjs':readFileSync(new URL('../freighter.mjs',import.meta.url),'utf8')};
export default createApplication({store:postgresStore(),api,verify,config,assets});
