// Reports paths and issue types only, never matched credential values.
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
import {parseEnv} from 'node:util';
const files=execFileSync('git',['-c','safe.directory='+process.cwd().replaceAll('\\','/'),'ls-files','--cached','--others','--exclude-standard','-z'],{encoding:'utf8'}).split('\0').filter(Boolean);
const secrets=[];
for(const file of ['.alio-fieldwork-config.json','.alio-preview-access.json','.alio-fieldwork-preview-access.json','.alio-stabilization-local.json','.alio-stabilization-preview.json','.alio-stabilization-production.json'])if(fs.existsSync(file)){
 const values=JSON.parse(fs.readFileSync(file));for(const [key,value] of Object.entries(values))if(/secret|token|storageKey|Signer/i.test(key)&&typeof value==='string'&&value.length>=24)secrets.push(value);
}
if(fs.existsSync('.alio-product-key'))secrets.push(fs.readFileSync('.alio-product-key','utf8').trim());
if(fs.existsSync('.alio-production.env'))for(const [key,value] of Object.entries(parseEnv(fs.readFileSync('.alio-production.env','utf8'))))if(/URL|KEY|SECRET|TOKEN/.test(key)&&value.length>=24&&value!=='[SENSITIVE]'&&!key.includes('ORIGIN'))secrets.push(value);
const issues=[];let checked=0;
for(const file of files){if(!fs.statSync(file).isFile())continue;const bytes=fs.readFileSync(file);checked++;
 if(secrets.some(value=>value&&bytes.includes(Buffer.from(value))))issues.push({file,issue:'Known private operator value'});
 if(/(?:^|\/)\.alio-|(?:^|\/)\.env(?!\.example$)|(?:^|\/)private\/products\/|(?:^|\/)bundles\/.*\.zip$/.test(file))issues.push({file,issue:'Prohibited private path'});
 if(/\.(?:mjs|json|md|txt|py|html|yml|yaml|sql)$/.test(file)&&/\bS[A-Z2-7]{55}\b/.test(bytes.toString('utf8')))issues.push({file,issue:'Potential Stellar secret seed'});
}
const report={at:new Date().toISOString(),checked,knownSecretScan:true,privatePathScan:true,stellarSeedScan:true,issues,status:issues.length?'fail':'pass'};
fs.mkdirSync('evidence/phase-2/completion/01-security',{recursive:true});fs.writeFileSync('evidence/phase-2/completion/01-security/source-secret-scan.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));if(issues.length)process.exitCode=1;
