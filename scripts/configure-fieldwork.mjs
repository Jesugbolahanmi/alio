import fs from 'node:fs';
import {parseEnv} from 'node:util';
import {spawnSync} from 'node:child_process';
const config=JSON.parse(fs.readFileSync('.alio-fieldwork-config.json'));
const production=parseEnv(fs.readFileSync('.alio-production.env','utf8'));
const values={FIELDWORK_DATABASE_URL:production.ALIO_DATABASE_URL,FIELDWORK_STORAGE_KEY:config.storageKey,ALIO_MERCHANT_ID:config.merchantId,ALIO_MERCHANT_TOKEN:config.merchantToken,ALIO_MERCHANT_WEBHOOK_SECRET:config.webhookSecret,FIELDWORK_DESTINATION:config.destination,ALIO_API_ORIGIN:'https://alio-sage.vercel.app'};
const vc='C:/Users/DELL/AppData/Roaming/npm/node_modules/vercel/dist/vc.js';
for(const environment of ['preview','production'])for(const [name,value] of Object.entries(values)){
 if(!value||value==='[SENSITIVE]')throw Error('Missing secure configuration '+name);
 const r=spawnSync(process.execPath,[vc,'env','add',name,environment,'--yes','--sensitive'],{cwd:'fieldwork',input:value,encoding:'utf8',stdio:['pipe','pipe','pipe']});
 if(r.status!==0)throw Error('Could not configure '+name+' for '+environment);console.log('Configured '+name+' ('+environment+')');
}
