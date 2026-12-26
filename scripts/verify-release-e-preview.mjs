import assert from 'node:assert/strict';
import fs from 'node:fs';
import {execFileSync} from 'node:child_process';
const alio=process.env.ALIO_TEST_ORIGIN||'https://alio-o8v9o6z5m-jesugbolahanmis-projects.vercel.app';
const merchant=process.env.FIELDWORK_TEST_ORIGIN||'https://alio-fieldwork-sample-imjnuz7vo-jesugbolahanmis-projects.vercel.app';
const cfg=JSON.parse(fs.readFileSync('.alio-fieldwork-config.json'));
const head=process.env.ALIO_EXPECT_COMMIT||execFileSync('git',['-c','safe.directory='+process.cwd().replaceAll('\\','/'),'rev-parse','HEAD'],{encoding:'utf8'}).trim();
const checks=[];
for(const [origin,file,paths] of [[alio,'.alio-preview-access.json',['/config','/smart/server.mjs','/.env','/fieldwork/api/index.mjs','/api/worker']],[merchant,'.alio-fieldwork-preview-access.json',['/health','/api/index.mjs','/.env','/download']]]){
 const headers={'x-vercel-protection-bypass':JSON.parse(fs.readFileSync(file)).secret};
 for(const path of paths){const r=await fetch(origin+path,{headers,redirect:'manual'});const text=await r.text();
  const expected=path==='/config'||path==='/health'?200:path==='/api/worker'?401:path==='/download'?409:404;
  assert.equal(r.status,expected,path);if(path==='/config'){const c=JSON.parse(text);assert.equal(c.build.commit,head);}
  checks.push({origin,path,status:r.status});
 }
 if(origin===alio){const r=await fetch(origin+'/api/worker',{headers:{...headers,Authorization:'Bearer '+cfg.cronSecret}});assert.equal(r.status,200);checks.push({origin,path:'/api/worker',authorized:true,status:r.status});}
 else{const r=await fetch(origin+'/buy',{method:'POST',headers:{...headers,Origin:origin},redirect:'manual'});assert.equal(r.status,409);checks.push({origin,path:'/buy',publicCheckoutDisabled:true,status:r.status});}
}
fs.mkdirSync('evidence/phase-2/completion/deployment',{recursive:true});
const report={at:new Date().toISOString(),commit:head,checks,status:'pass'};
fs.writeFileSync('evidence/phase-2/completion/deployment/release-e-preview.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report));
