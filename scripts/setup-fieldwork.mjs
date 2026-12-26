// Operator setup: values stay in ignored files or provider secret managers.
import fs from 'node:fs';
import {parseEnv} from 'node:util';
import {randomBytes,createHash} from 'node:crypto';
import pg from 'pg';
import {Keypair,Asset,Operation} from '@stellar/stellar-sdk';
import {account,submit,host} from '../network.mjs';
import {build} from '../smart/market.mjs';
const file='.alio-fieldwork-config.json';
const config=fs.existsSync(file)?JSON.parse(fs.readFileSync(file)):{merchantId:'fieldwork',merchantToken:randomBytes(32).toString('hex'),webhookSecret:randomBytes(32).toString('hex'),storageKey:randomBytes(32).toString('hex'),cronSecret:randomBytes(32).toString('hex'),merchantSigner:Keypair.random().secret()};
fs.writeFileSync(file,JSON.stringify(config),{mode:0o600});
const k=Keypair.fromSecret(config.merchantSigner),r=await fetch(host+'/accounts/'+k.publicKey());
if(r.status===404){const f=await fetch('https://friendbot.stellar.org/?addr='+k.publicKey(),{signal:AbortSignal.timeout(65000)});if(!f.ok)throw Error('Testnet faucet unavailable');}else if(!r.ok)throw Error('Testnet account lookup unavailable');
const a=await account(k.publicKey()),issuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
if(!a.balances.some(b=>b.asset_code==='USDC'&&b.asset_issuer===issuer)){const tx=build(a,[Operation.changeTrust({asset:new Asset('USDC',issuer),limit:'10000'})],100);tx.sign(k);await submit(tx);}
const env=parseEnv(fs.readFileSync('.alio-production.env','utf8'));if(!env.ALIO_DATABASE_URL||env.ALIO_DATABASE_URL==='[SENSITIVE]')throw Error('An authorized database connection is required');
const client=new pg.Client({connectionString:env.ALIO_DATABASE_URL});await client.connect();try{await client.query(fs.readFileSync('migrations/002_fieldwork.sql','utf8'));}finally{await client.end();}
config.destination=k.publicKey();config.tokenHash=createHash('sha256').update(config.merchantToken).digest('hex');fs.writeFileSync(file,JSON.stringify(config),{mode:0o600});
console.log(JSON.stringify({merchant:config.merchantId,destination:config.destination,network:'stellar:testnet',trustline:true,databaseSchema:'fieldwork_private',credentials:'Saved locally in an ignored operator file; not printed'}));
