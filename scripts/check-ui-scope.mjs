import fs from 'node:fs';import assert from 'node:assert/strict';import {createHash} from 'node:crypto';import {execFileSync} from 'node:child_process';
const digest=b=>createHash('sha256').update(b).digest('hex'),baseline=JSON.parse(fs.readFileSync('evidence/ui-final-refinement/baseline.json'));
const checked=[];
for(const [file,hash] of Object.entries(baseline.financialFiles)){
 if(file==='smart/server.mjs'){
  const diff=execFileSync('git',['diff',baseline.commit,'--',file],{encoding:'utf8'});
  const changes=diff.split('\n').filter(l=>/^[+-]/.test(l)&&!/^---|^\+\+\+/.test(l));
  assert.equal(changes.length,1);assert(changes[0].includes("['/ui.css','smart/ui.css']"));
 }else assert.equal(digest(fs.readFileSync(file)),hash,file+' changed');checked.push(file);
}
const cwd='C:/Users/DELL/Desktop/alio/marketplace',git=args=>execFileSync('git',['-c','safe.directory='+cwd,...args],{cwd});
assert.equal(git(['status','--porcelain']).toString().replaceAll('\r\n','\n'),baseline.unfinishedWorkStatus);
assert.equal(digest(git(['diff','--binary'])),baseline.unfinishedDiffSHA256);
const report={status:'pass',financialFilesUnchanged:checked.filter(f=>f!=='smart/server.mjs'),serverException:'One static /ui.css route only',unfinishedFourAssetStatusAndTrackedDiffUnchanged:true,baseline:baseline.commit};
fs.writeFileSync('evidence/ui-final-refinement/scope-verification.json',JSON.stringify(report,null,2));console.log('PASS financial scope and unfinished four-asset isolation');
