import fs from 'node:fs';
import {spawnSync} from 'node:child_process';
const vc='C:/Users/DELL/AppData/Roaming/npm/node_modules/vercel/dist/vc.js';
const checks=[];
for(const [project,file,url] of [['prj_WmzjX86ywRF9EgFQgbpKkdHr24I4','.alio-preview-access.json','https://alio-7d9jlybcg-jesugbolahanmis-projects.vercel.app'],['prj_zz7R6lnRKo9mA8qNnNpqF2pOup6n','.alio-fieldwork-preview-access.json','https://alio-fieldwork-sample-ar7ancw1x-jesugbolahanmis-projects.vercel.app']]){
 const secret=JSON.parse(fs.readFileSync(file)).secret;
 const r=spawnSync(process.execPath,[vc,'project','protection','disable',project,'--protection-bypass','--protection-bypass-secret',secret,'--yes','--json'],{encoding:'utf8',stdio:['ignore','pipe','pipe']});
 if(r.status!==0)throw Error('Could not revoke this release automation bypass for '+project);
 const response=await fetch(url,{redirect:'manual'});if(![302,401,403].includes(response.status))throw Error('Preview protection check failed');
 const old=await fetch(url,{headers:{'x-vercel-protection-bypass':secret},redirect:'manual'});if(![302,401,403].includes(old.status))throw Error('Revoked bypass remains active');
 checks.push({project,automationBypassRevoked:true,previewProtectionPreserved:true,unauthenticatedStatus:response.status,revokedBypassStatus:old.status});
}
const result={at:new Date().toISOString(),checks,status:'pass'};fs.writeFileSync('evidence/phase-2/completion/01-security/preview-access-cleanup.json',JSON.stringify(result,null,2));console.log(JSON.stringify(result));
