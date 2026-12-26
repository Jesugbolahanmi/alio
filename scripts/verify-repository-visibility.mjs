import fs from 'node:fs';
import assert from 'node:assert/strict';
import {spawnSync} from 'node:child_process';
const result=spawnSync('git',['credential','fill'],{input:'protocol=https\nhost=github.com\n\n',encoding:'utf8',env:{...process.env,GIT_TERMINAL_PROMPT:'0',GCM_INTERACTIVE:'Never'},stdio:['pipe','pipe','pipe']});
assert.equal(result.status,0,'Existing GitHub credential unavailable');
const credentials=Object.fromEntries(result.stdout.trim().split(/\r?\n/).map(s=>{const n=s.indexOf('=');return [s.slice(0,n),s.slice(n+1)]}));assert(credentials.password,'Existing GitHub token unavailable');
const repos=[];
for(const [name,privateValue] of [['alio',false],['alio-private-history',true]]){
 const r=await fetch('https://api.github.com/repos/Jesugbolahanmi/'+name,{headers:{Authorization:'Bearer '+credentials.password,Accept:'application/vnd.github+json','User-Agent':'Alio-release-verification'}});assert.equal(r.status,200);const v=await r.json();assert.equal(v.private,privateValue);repos.push({id:v.id,name:v.full_name,private:v.private,defaultBranch:v.default_branch});
}
const report={at:new Date().toISOString(),repos,status:'pass'};fs.writeFileSync('evidence/phase-2/completion/01-security/repository-visibility.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
