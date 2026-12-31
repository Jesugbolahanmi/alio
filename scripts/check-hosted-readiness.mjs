import pg from 'pg';
import {createDecipheriv} from 'node:crypto';
import {Keypair} from '@stellar/stellar-sdk';
if(process.env.VERCEL_ENV!=='production'||process.env.ALIO_VERIFY_HOSTED!=='1')throw Error('Readiness check requires an explicit production build opt-in');
const checks={};let client;
try{
 checks.databaseConfigured=Boolean(process.env.ALIO_DATABASE_URL);
 checks.storageKeyConfigured=/^[a-f0-9]{64}$/i.test(process.env.ALIO_STORAGE_KEY||'');
 checks.productKeyConfigured=/^[a-f0-9]{64}$/i.test(process.env.ALIO_PRODUCT_KEY||'');
 checks.origin=process.env.ALIO_ORIGIN==='https://alio-sage.vercel.app';
 checks.noPreviewNamespace=!process.env.ALIO_PREVIEW_NAMESPACE;
 if(!Object.values(checks).every(Boolean))throw Error('Required configuration check failed');
 client=new pg.Client({connectionString:process.env.ALIO_DATABASE_URL,connectionTimeoutMillis:15000});await client.connect();await client.query('BEGIN READ ONLY');
 const name='.alio-market/keys.json';const {rows}=await client.query('SELECT ciphertext FROM alio_private.records WHERE record_key=$1',[name]);
 checks.existingOperator=rows.length===1;if(!checks.existingOperator)throw Error('Existing operator missing');
 const bytes=Buffer.from(rows[0].ciphertext,'base64');const d=createDecipheriv('aes-256-gcm',Buffer.from(process.env.ALIO_STORAGE_KEY,'hex'),bytes.subarray(0,12));d.setAAD(Buffer.from(name));d.setAuthTag(bytes.subarray(12,28));
 const stored=JSON.parse(Buffer.concat([d.update(bytes.subarray(28)),d.final()]).toString());
 const sponsor=Keypair.fromSecret(Array.isArray(stored)?stored[0]:stored.sponsor).publicKey();const merchant=Keypair.fromSecret(Array.isArray(stored)?stored[3]:stored.seller).publicKey();
 await client.query('ROLLBACK');await client.end();client=null;
 const get=async path=>{const r=await fetch('https://horizon-testnet.stellar.org'+path,{signal:AbortSignal.timeout(20000)});if(!r.ok)throw Error('Testnet account check unavailable');return r.json()};
 const [s,m]=await Promise.all([get('/accounts/'+sponsor),get('/accounts/'+merchant)]);
 checks.sponsorActivated=s.account_id===sponsor;checks.sponsorFunded=Number(s.balances.find(l=>l.asset_type==='native')?.balance)>5;
 checks.merchantActivated=m.account_id===merchant;const line=m.balances.find(l=>l.asset_code==='USDC'&&l.asset_issuer==='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');checks.merchantUSDCReady=Boolean(line&&line.is_authorized&&Number(line.limit)-Number(line.balance)>=1);
 const report={scope:'read-only production configuration and public Testnet account readiness; no signing or submission',passed:Object.values(checks).every(Boolean),checks,public:{sponsor,merchant},checkedAt:new Date().toISOString()};
 console.log('ALIO_READINESS '+JSON.stringify(report));if(!report.passed)process.exitCode=1;
}catch(e){console.error('ALIO_READINESS '+JSON.stringify({passed:false,checks,error:'Read-only readiness check failed; private error details suppressed'}));process.exitCode=1;}finally{if(client)await client.end().catch(()=>{})}
