import {mkdirSync,readFileSync,readdirSync,writeFileSync} from 'node:fs';
import {resolve,join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {fileURLToPath} from 'node:url';
import {productData} from '../smart/products.mjs';

// Vercel may publish ONLY this generated directory. All application files,
// including product bytes, are private function inputs, never static assets.
export function checkPublicOutput(directory){
 const entries=readdirSync(directory,{withFileTypes:true});
 if(entries.some(e=>!e.isFile()||e.name!=='build.json'))throw Error('Release blocked: prohibited file in public output');
 const v=JSON.parse(readFileSync(join(directory,'build.json'),'utf8'));
 if(Object.keys(v).some(k=>!['commit','builtAt','engine','release'].includes(k)))throw Error('Release blocked: unexpected public metadata');
 if(!/^[a-f0-9]{40}$/.test(v.commit||'')||!Number.isFinite(Date.parse(v.builtAt))||v.engine!=='executable-path-v2'||v.release!=='2.1')throw Error('Release blocked: invalid public metadata');
}
export function buildRelease(root=process.cwd()){
 const catalogue=JSON.parse(readFileSync(join(root,'catalog.json'),'utf8'));
 if(catalogue.length!==20)throw Error('Release blocked: expected all 20 products');
 for(const p of catalogue){
  if(!/^[a-z0-9-]+$/.test(p.sku))throw Error('Invalid product identity');
  const data=productData(p.sku);
  if(createHash('sha256').update(data).digest('hex')!==p.digest)throw Error('Release blocked: product digest mismatch '+p.sku);
 }
 let commit=process.env.ALIO_BUILD_COMMIT||process.env.VERCEL_GIT_COMMIT_SHA;
 if(!commit)try{commit=execFileSync('git',['-c','safe.directory='+root.replaceAll('\\','/'),'rev-parse','HEAD'],{cwd:root,encoding:'utf8',stdio:['ignore','pipe','ignore']}).trim()}catch{}
 if(!/^[a-f0-9]{40}$/.test(commit||''))throw Error('Release blocked: build commit unavailable');
 const metadata={commit,builtAt:new Date().toISOString(),engine:'executable-path-v2',release:'2.1'};
 const output=join(root,'public');mkdirSync(output,{recursive:true});
 writeFileSync(join(output,'build.json'),JSON.stringify(metadata)+'\n');
 checkPublicOutput(output);
 writeFileSync(join(root,'smart/build-version.json'),JSON.stringify(metadata)+'\n');
 return metadata;
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){console.log(JSON.stringify(buildRelease()));if(process.env.ALIO_VERIFY_HOSTED==='1')await import('./check-hosted-readiness.mjs');}
