import fs from 'node:fs';
import {parseEnv} from 'node:util';
import {spawnSync} from 'node:child_process';
const config=JSON.parse(fs.readFileSync('.alio-fieldwork-config.json'));
const previous=parseEnv(fs.readFileSync('.alio-production.env','utf8'));
if(previous.ALIO_MERCHANTS==='[SENSITIVE]')throw Error('Preserve the existing managed merchant configuration; operator merge required');
const merchants=JSON.parse(previous.ALIO_MERCHANTS||'[]');if(merchants.some(m=>m.id===config.merchantId))throw Error('Existing merchant must be merged without replacing its identity');
merchants.push({id:config.merchantId,name:'Fieldwork (controlled sample)',destination:config.destination,tokenHash:config.tokenHash,webhookURL:'https://alio-fieldwork-sample.vercel.app/events',webhookSecret:config.webhookSecret});
const vc='C:/Users/DELL/AppData/Roaming/npm/node_modules/vercel/dist/vc.js';
for(const environment of ['preview','production'])for(const [name,value] of Object.entries({ALIO_MERCHANTS:JSON.stringify(merchants),CRON_SECRET:config.cronSecret})){
 const r=spawnSync(process.execPath,[vc,'env','add',name,environment,'--yes','--sensitive'],{input:value,encoding:'utf8',stdio:['pipe','pipe','pipe']});if(r.status!==0)throw Error('Could not add '+name+' for '+environment);console.log('Configured '+name+' ('+environment+')');
}
