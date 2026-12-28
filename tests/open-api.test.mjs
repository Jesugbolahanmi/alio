import test,{after} from 'node:test';
import assert from 'node:assert/strict';
import {mkdtempSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {Keypair} from '@stellar/stellar-sdk';
import {createHash} from 'node:crypto';
import {createServer} from 'node:http';
import {indicativeQuote,registrationChallenge, registerMerchant,registeredMerchant,publicAPI,supportedAssets} from '../payment/public-api.mjs';
import {openAPI} from '../payment/openapi.mjs';
import {TESTNET} from '../payment/network.mjs';
import {USDC,key} from '../payment/assets.mjs';
import {merchantHTTP} from '../payment/http.mjs';
import {alioClient} from '../examples/alio-client.mjs';
const cwd=process.cwd(),root=mkdtempSync(join(tmpdir(),'alio-api-test-'));process.chdir(root);after(()=>{process.chdir(cwd);rmSync(root,{recursive:true,force:true});delete process.env.ALIO_SELF_SERVICE_TESTNET});
const wallet=Keypair.random(),other=Keypair.random(),now=Date.now(),clock=()=>now;
const account={account_id:wallet.publicKey(),thresholds:{med_threshold:1},signers:[{key:wallet.publicKey(),type:'ed25519_public_key',weight:1}],subentry_count:0,num_sponsoring:0,num_sponsored:0,balances:[{asset_type:'native',balance:'100.0000000',selling_liabilities:'0'}]};
const get=async p=>{if(p==='/')return {network_passphrase:TESTNET.passphrase};if(p.startsWith('/accounts/'))return account;if(p.startsWith('/ledgers'))return {_embedded:{records:[{sequence:7,base_reserve_in_stroops:5000000,closed_at:new Date(now).toISOString()}]}};throw Error('Unexpected path '+p)};
const terms={destination:wallet.publicKey(),name:'Example preview',settlement:'native'};
test('public asset identities and read-only indicative quote, no executable envelope',async()=>{
 assert.equal(supportedAssets().assets.length,3);
 const q=await indicativeQuote({buyer:wallet.publicKey(),settlement:'native',amount:'2'},{get,now:clock});assert.equal(q.amount,'2.0000000');assert.equal(q.legs[0].out,'2.0000000');assert.equal(q.indicative,true);assert.equal(q.xdr,undefined);assert.equal(q.checkoutToken,undefined);
 await assert.rejects(indicativeQuote({buyer:wallet.publicKey(),settlement:'fake:USDC',amount:'2'},{get,now:clock}),/Unsupported/);
 await assert.rejects(indicativeQuote({buyer:wallet.publicKey(),settlement:'native',amount:'2',merchant:other.publicKey()},{get,now:clock}),/Unknown/);
 await assert.rejects(indicativeQuote({buyer:wallet.publicKey(),settlement:'native',amount:'2',preferences:{limits:{native:'1'}}},{get,now:clock}),/Insufficient|Unexpected path|Shared routing/);
});
test('public API refuses unsupported issuer, stale snapshot and mainnet',async()=>{
 await assert.rejects(indicativeQuote({buyer:wallet.publicKey(),settlement:'native',amount:'2'},{get:async p=>p==='/'?{network_passphrase:'mainnet'}:get(p),now:clock}),/network not verified/);
 await assert.rejects(indicativeQuote({buyer:wallet.publicKey(),settlement:'native',amount:'2'},{get,now:()=>now+60000}),/stale/);
});
test('OpenAPI public routes have no auth; protected methods require BOTH headers',()=>{
 const spec=openAPI('https://preview.example');assert.deepEqual(spec.paths['/api/v1/quotes'].post.security,[]);assert.deepEqual(spec.paths['/api/v1/payment-intents'].post.security,[{MerchantId:[],MerchantToken:[]}]);assert.equal(spec.paths['/api/v1/payment-intents'].post.requestBody.content['application/json'].schema.properties.amount.type,'string');
});
test('registration flag blocks enrollment; signed challenge binds terms, one-time credential, valid receiving account',async()=>{
 delete process.env.ALIO_SELF_SERVICE_TESTNET;
 await assert.rejects(registrationChallenge(terms,'http://127.0.0.1',{now:clock}),/disabled/);
 process.env.ALIO_SELF_SERVICE_TESTNET='1';
 const c=await registrationChallenge(terms,'http://127.0.0.1',{now:clock});
 const req={...terms,id:c.id,signature:Buffer.from(wallet.signMessage(c.message)).toString('base64')};
 await assert.rejects(registerMerchant({...req,name:'Changed'},{get,now:clock}),/changed/);
 await assert.rejects(registerMerchant({...req,signature:Buffer.from(other.signMessage(c.message)).toString('base64')},{get,now:clock}),/ownership/);
 await assert.rejects(registerMerchant(req,{get,now:()=>now+180000}),/Expired/);
 await assert.rejects(registerMerchant(req,{get:async p=>p.startsWith('/accounts/')?{...account,signers:[{...account.signers[0],weight:0}]}:get(p),now:clock}),/single-key/);
 const r=await registerMerchant(req,{get,now:clock});
 const stored=await registeredMerchant(r.merchantId);assert.equal(stored.tokenHash,createHash('sha256').update(r.merchantToken).digest('hex'));assert.equal(stored.merchantToken,undefined);assert.equal(stored.destination,terms.destination);assert.equal(r.notificationMode,'polling');
 await assert.rejects(registerMerchant(req,{get,now:clock}),/changed/);
 const server=createServer(async(req,res)=>{if(await publicAPI(req,res,'http://127.0.0.1'))return;if(await merchantHTTP(req,res,'http://127.0.0.1'))return;res.writeHead(404);res.end()});
 await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
 try{
  const origin='http://127.0.0.1:'+server.address().port;
  const client=alioClient({origin,merchantId:r.merchantId,token:r.merchantToken});
  const input={amount:'1',orderReference:'local-order',description:'Preview checkout'};
  const result=await client.createCheckout(input,'local-order-123');assert.equal(result.intent.merchant,wallet.publicKey());
  const duplicate=await client.createCheckout(input,'local-order-123');assert.equal(duplicate.intent.id,result.intent.id);
  assert.equal((await client.status(result.intent.id)).status,'CREATED');assert.equal((await client.receipt(result.intent.id)).status,'CREATED');
  await assert.rejects(client.fulfil(result.intent.id,'x'),/HTTP 409/);
  await assert.rejects(alioClient({origin,merchantId:r.merchantId,token:'wrong'}).status(result.intent.id),/HTTP 409/);
  const noAuth=await fetch(origin+'/api/v1/payment-intents/'+result.intent.id+'/status');assert.equal(noAuth.status,409);
  assert.equal((await fetch(origin+'/api/v1/assets')).status,200);
  assert.equal((await fetch(origin+'/api/v1/openapi.json')).status,200);
 }finally{await new Promise(resolve=>server.close(resolve))}
});
test('missing receiver trustline rejects enrollment',async()=>{
 const t={...terms,settlement:key(USDC)},c=await registrationChallenge(t,'http://127.0.0.1',{now:clock});
 await assert.rejects(registerMerchant({...t,id:c.id,signature:Buffer.from(wallet.signMessage(c.message)).toString('base64')},{get,now:clock}),/receiving trustline/);
});
test('production Vercel cannot enable signup accidentally',async()=>{
 process.env.VERCEL='1';process.env.VERCEL_ENV='production';
 try{await assert.rejects(registrationChallenge(terms,'https://production.example',{now:clock}),/disabled/)}
 finally{delete process.env.VERCEL;delete process.env.VERCEL_ENV}
});
