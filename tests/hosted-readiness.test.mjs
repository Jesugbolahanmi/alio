import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createCipheriv,createDecipheriv,randomBytes} from 'node:crypto';
import {Keypair} from '@stellar/stellar-sdk';
import {runInNewContext} from 'node:vm';
const source=readFileSync(new URL('../scripts/check-hosted-readiness.mjs',import.meta.url),'utf8').replace(/^import .*;$/gm,'');
async function fixture(change={}){
 const sponsor=Keypair.random(),merchant=Keypair.random(),key=randomBytes(32),name='.alio-market/keys.json',iv=randomBytes(12),c=createCipheriv('aes-256-gcm',key,iv);c.setAAD(Buffer.from(name));const data=Buffer.concat([c.update(JSON.stringify({sponsor:sponsor.secret(),seller:merchant.secret()})),c.final()]);const ciphertext=Buffer.concat([iv,c.getAuthTag(),data]).toString('base64');
 const queries=[],reports=[];let connected=0,requests=0,closed=0;
 const env={VERCEL_ENV:'production',ALIO_VERIFY_HOSTED:'1',ALIO_DATABASE_URL:'synthetic-db',ALIO_STORAGE_KEY:key.toString('hex'),ALIO_PRODUCT_KEY:'a'.repeat(64),ALIO_ORIGIN:'https://alio-sage.vercel.app',...change.env};
 class Client{async connect(){connected++}async query(q){queries.push(q);if(q==='BEGIN READ ONLY'||q==='ROLLBACK')return {};assert.equal(q,'SELECT ciphertext FROM alio_private.records WHERE record_key=$1');return {rows:change.missingOperator?[]:[{ciphertext}]}}async end(){closed++}}
 const process={env};const context={pg:{Client},createDecipheriv,Keypair,Buffer,process,AbortSignal,console:{log:s=>reports.push(s),error:s=>reports.push(s)},fetch:async url=>{requests++;assert.ok(url.startsWith('https://horizon-testnet.stellar.org/accounts/'));return {ok:true,json:async()=>url.endsWith(sponsor.publicKey())?{account_id:sponsor.publicKey(),balances:[{asset_type:'native',balance:change.unfunded?'0':'100'}]}:{account_id:merchant.publicKey(),balances:change.missingTrust?[]:[{asset_code:'USDC',asset_issuer:'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5',balance:'0',limit:'1000',is_authorized:true}]}}}};
 await runInNewContext('(async()=>{'+source+'})()',context);
 return {queries,reports:reports.map(s=>JSON.parse(s.slice('ALIO_READINESS '.length))),exitCode:process.exitCode,connected,requests,closed};
}
test('hosted readiness uses read-only SQL and public GETs without signing or writes',async()=>{const f=await fixture();assert.equal(f.reports.at(-1).passed,true);assert.equal(f.requests,2);assert.equal(f.queries[0],'BEGIN READ ONLY');assert.equal(f.queries.at(-1),'ROLLBACK');assert.equal(f.closed,1)});
test('hosted readiness fails closed without configured storage key',async()=>{const f=await fixture({env:{ALIO_STORAGE_KEY:''}});assert.equal(f.exitCode,1);assert.equal(f.connected,0);assert.equal(f.requests,0)});
test('hosted readiness never creates a missing operator',async()=>{const f=await fixture({missingOperator:true});assert.equal(f.exitCode,1);assert.equal(f.requests,0);assert.equal(f.closed,1)});
test('hosted readiness refuses an unfunded sponsor',async()=>{const f=await fixture({unfunded:true});assert.equal(f.exitCode,1);assert.equal(f.reports.at(-1).checks.sponsorFunded,false)});
test('hosted readiness refuses a missing official USDC trustline',async()=>{const f=await fixture({missingTrust:true});assert.equal(f.exitCode,1);assert.equal(f.reports.at(-1).checks.merchantUSDCReady,false)});
test('hosted readiness requires an explicit production opt-in',async()=>{await assert.rejects(fixture({env:{VERCEL_ENV:'preview'}}),/production build opt-in/)});
