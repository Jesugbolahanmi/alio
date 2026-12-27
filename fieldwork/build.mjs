import {mkdirSync,writeFileSync} from 'node:fs';
const metadata=JSON.stringify({application:'Fieldwork controlled sample',commit:process.env.ALIO_BUILD_COMMIT||process.env.VERCEL_GIT_COMMIT_SHA||'development',recoveryVersion:1});
mkdirSync('public',{recursive:true});writeFileSync('public/build.json',metadata);writeFileSync('build-version.json',metadata);
