// Controlled Testnet acceptance. Buyer secrets/sessions remain in ignored files.
import assert from 'node:assert/strict';
import {readFileSync,writeFileSync,existsSync,mkdirSync} from 'node:fs';
import {randomBytes,createHash} from 'node:crypto';
import {Keypair,Asset,Operation,TransactionBuilder,Networks} from '@stellar/stellar-sdk';
import {account,submit,get,host,txId} from '../network.mjs';
import {build} from '../smart/market.mjs';
import {USDC} from '../payment/assets.mjs';
import {raw,fmt} from '../smart/planner.mjs';
const origin=process.env.ALIO_TEST_ORIGIN||'http://127.0.0.1:4319';
const label=process.env.ALIO_ACCEPT_LABEL||(origin.startsWith('https:')?'hosted':'local');
assert(/^[a-z0-9-]+$/.test(label));
const directory=process.env.ALIO_ACCEPT_OUTPUT||'evidence/phase-2/stabilization/'+label;mkdirSync(directory,{recursive:true});
const file='.alio-stabilization-'+label+'.json';
let credentials=existsSync(file)?JSON.parse(readFileSync(file,'utf8')):{secret:Keypair.random().secret(),otherSecret:Keypair.random().secret(),token:randomBytes(32).toString('hex'),otherToken:randomBytes(32).toString('hex')};
writeFileSync(file,JSON.stringify(credentials),{mode:0o600});
const buyer=Keypair.fromSecret(credentials.secret),other=Keypair.fromSecret(credentials.otherSecret);
const report={origin,network:'Stellar Testnet',buyer:buyer.publicKey(),checks:[],payments:[],startedAt:new Date().toISOString()};
const save=()=>writeFileSync(directory+'/acceptance.json',JSON.stringify(report,null,2));
function pass(name,detail){report.checks.push({name,status:'pass',...(detail?{detail}:{})});save();console.log('PASS '+name)}
const extra=process.env.ALIO_PREVIEW_ACCESS_FILE?{'x-vercel-protection-bypass':JSON.parse(readFileSync(process.env.ALIO_PREVIEW_ACCESS_FILE,'utf8')).secret}:{};
async function request(path,{body,auth=true,token=credentials.token,b=buyer.publicKey()}={}){
 const r=await fetch(origin+path,{method:body?'POST':'GET',headers:{...extra,...(body?{'Content-Type':'application/json',Origin:origin}:{})},...(body?{body:JSON.stringify({...body,...(auth?{b,token}:{})})}:{}),signal:AbortSignal.timeout(240000),redirect:'manual'});
 const bytes=Buffer.from(await r.arrayBuffer());let json;try{json=JSON.parse(bytes)}catch{}return {status:r.status,bytes,json};
}
async function api(action,body={},opts={}){const r=await request('/api',{body:{action,...body},...opts});if(r.status!==200)throw Error(action+' HTTP '+r.status+': '+(r.json?.error||'unavailable'));return r.json}
async function connect(pair,token){const b=pair.publicKey(),c=await api('challenge',{}, {b,token});return api('connect',{id:c.id,signature:Buffer.from(pair.signMessage(c.message)).toString('base64')},{b,token})}
const denied=r=>assert([400,401,403,404,409,410].includes(r.status),'Expected denied request, got '+r.status);
try{
 const config=await request('/config');assert.equal(config.json.network,'testnet');report.build=config.json.build;pass('Testnet/version diagnostics',config.json.build);
 const catalogue=JSON.parse(readFileSync('catalog.json','utf8'));assert.equal(catalogue.length,20);
 for(const p of catalogue){for(const path of ['/bundles/'+p.sku+'.zip','/private/products/'+p.sku+'.zip','/private/catalogue/'+p.sku+'.enc'])denied(await request(path));pass('Public paths deny '+p.sku)}
 for(const path of ['/smart/server.mjs','/payment/intents.mjs','/smart/storage.mjs','/.env','/.git/config','/evidence/receipt.json','/vercel.json','/catalog.json']){denied(await request(path));pass('Internal file denied '+path)}
 denied(await request('/api',{body:{action:'downloadTicket',sku:'signal'},auth:false}));pass('Unauthenticated download denied');
 const hashfn=b=>createHash('sha256').update(b).digest('hex');
 let a=await fetch(host+'/accounts/'+buyer.publicKey(),{signal:AbortSignal.timeout(15000)});
 if(a.status===404){const f=await fetch('https://friendbot.stellar.org/?addr='+buyer.publicKey(),{signal:AbortSignal.timeout(65000)});assert(f.ok);a=await fetch(host+'/accounts/'+buyer.publicKey())}assert(a.ok);
 let current=await a.json();
 const usd=()=>new Asset(USDC.code,USDC.issuer);
 if(!current.balances.some(l=>l.asset_code===USDC.code&&l.asset_issuer===USDC.issuer)){
  const price=await get(host+'/paths/strict-receive?source_assets=native&destination_asset_type=credit_alphanum4&destination_asset_code=USDC&destination_asset_issuer='+USDC.issuer+'&destination_amount=25');
  const route=price._embedded.records.find(p=>p.path.length===0);assert(route,'No direct XLM/USDC funding route');
  const tx=build(current,[Operation.changeTrust({asset:usd(),limit:'100'}),Operation.pathPaymentStrictReceive({sendAsset:Asset.native(),sendMax:fmt((raw(route.source_amount)*101n+99n)/100n),destAsset:usd(),destAmount:'25',destination:buyer.publicKey(),path:[]})],1000);tx.sign(buyer);await submit(tx);report.fundingHash=txId(tx);
 }
 let otherAccount=await fetch(host+'/accounts/'+other.publicKey());
 if(otherAccount.status===404){const tx=build(await account(buyer.publicKey()),[Operation.createAccount({destination:other.publicKey(),startingBalance:'2'})],1000);tx.sign(buyer);await submit(tx)}else assert(otherAccount.ok);
 await connect(buyer,credentials.token);await connect(other,credentials.otherToken);pass('Two controlled wallet ownership sessions authenticated');
 for(const p of catalogue)denied(await request('/api',{body:{action:'downloadTicket',sku:p.sku},b:other.publicKey(),token:credentials.otherToken}));pass('Authenticated unpaid customer denied all 20 products');
 denied(await request('/api',{body:{action:'quote',sku:'gift-999-US-1',limit:'0'},b:other.publicKey(),token:credentials.otherToken}));pass('Unavailable gift purchase refused');
 if(config.json.x402===false){denied(await request('/api',{body:{action:'xquote',sku:'club'},b:other.publicKey(),token:credentials.otherToken}));pass('Unavailable hosted x402 purchase refused')}
 let expiredTicket;
 for(const p of catalogue){
  let state=await api('status');let order=state.orders.find(o=>o.sku===p.sku);
  if(process.env.ALIO_RECOVERY_ONLY==='1')assert(order,'Recovery-only verification refuses a replacement purchase: '+p.sku);
  if(!order){
   const q=await api('quote',{sku:p.sku,limit:'0',preferences:{excluded:['native']}});
   const tx=TransactionBuilder.fromXDR(q.xdr,Networks.TESTNET);assert.equal(tx.source,buyer.publicKey());assert(tx.operations.every(op=>op.destination===q.pub.v));
   state=await api('sign',{id:q.hash,signature:Buffer.from(buyer.sign(tx.hash())).toString('base64')});
   for(let n=0;n<5&&!state.orders.some(o=>o.sku===p.sku);n++){await new Promise(r=>setTimeout(r,1500));state=await api('status')}
   order=state.orders.find(o=>o.sku===p.sku);assert(order,'Order did not settle: '+p.sku);
   const duplicate=await request('/api',{body:{action:'sign',id:q.hash,signature:Buffer.from(buyer.sign(tx.hash())).toString('base64')}});denied(duplicate);
  }
  assert.equal(order.fulfilment,'ready');
  const receipt=await api('paymentDetails',{id:order.paymentId||order.hash});assert(receipt.proof?.verified&&receipt.proof?.settled);assert.equal(receipt.sku,p.sku);
  if(process.env.ALIO_EXPECT_HISTORICAL_PRICE)assert.equal(raw(receipt.amount),raw(process.env.ALIO_EXPECT_HISTORICAL_PRICE),'Original receipt price changed: '+p.sku);
  const ledger=await get(host+'/transactions/'+order.hash);assert(ledger.successful);assert.equal(ledger.hash,order.hash);
  denied(await request('/api',{body:{action:'paymentDetails',id:order.paymentId||order.hash},b:other.publicKey(),token:credentials.otherToken}));
  if(!expiredTicket)expiredTicket={...(await api('downloadTicket',{sku:p.sku})),sku:p.sku};
  const ticket=await api('downloadTicket',{sku:p.sku});
  denied(await request('/api',{body:{action:'download',sku:p.sku,downloadToken:ticket.token},b:other.publicKey(),token:credentials.otherToken}));
  denied(await request('/api',{body:{action:'download',sku:p.sku,downloadToken:(ticket.token[0]==='a'?'b':'a')+ticket.token.slice(1)}}));
  const bytes=await request('/api',{body:{action:'download',sku:p.sku,downloadToken:ticket.token}});assert.equal(bytes.status,200);assert.equal(hashfn(bytes.bytes),p.digest);
  denied(await request('/api',{body:{action:'download',sku:p.sku,downloadToken:ticket.token}}));
  report.payments.push({sku:p.sku,hash:order.hash,ledger:order.ledger,digest:p.digest,bytes:bytes.bytes.length,verified:true,...(receipt.amount?{originalAmount:receipt.amount}:{})});pass('Paid delivery, ownership, integrity and replay protection '+p.sku);
 }
 if(Date.now()<expiredTicket.expires)await new Promise(r=>setTimeout(r,expiredTicket.expires-Date.now()+20));
 denied(await request('/api',{body:{action:'download',sku:expiredTicket.sku,downloadToken:expiredTicket.token}}));pass('Expired unused download ticket refused');
 const different=await api('downloadTicket',{sku:catalogue[0].sku});denied(await request('/api',{body:{action:'download',sku:catalogue[1].sku,downloadToken:different.token}}));pass('Payment/download authorization cannot be changed to another product');
 const once=await api('downloadTicket',{sku:catalogue[0].sku});
 const concurrent=await Promise.all(Array.from({length:5},()=>request('/api',{body:{action:'download',sku:catalogue[0].sku,downloadToken:once.token}})));
 assert.equal(concurrent.filter(r=>r.status===200).length,1);for(const r of concurrent.filter(r=>r.status!==200))denied(r);
 assert.equal(hashfn(concurrent.find(r=>r.status===200).bytes),catalogue[0].digest);pass('Five concurrent download attempts release the product exactly once');
 await connect(buyer,credentials.token);const recovered=await api('status');assert.equal(recovered.orders.length,20);assert.equal(new Set(recovered.orders.map(o=>o.hash)).size,20);pass('Reconnect restores 20 distinct purchases without duplicate settlement');
 for(const p of catalogue){const t=await api('downloadTicket',{sku:p.sku});const r=await request('/api',{body:{action:'download',sku:p.sku,downloadToken:t.token}});assert.equal(r.status,200);assert.equal(hashfn(r.bytes),p.digest)}pass('All 20 verified products re-download after wallet reconnect');
 for(const path of ['/store/products/not-a-product','/store/products/qr-studio/extra','/store/products/%2F'])assert.equal((await request(path)).status,404);pass('Invalid and malformed product routes return HTTP 404');
 report.status='pass';report.completedAt=new Date().toISOString();save();
}catch(e){report.status='fail';report.error=e.message;save();console.error('FAIL '+e.message);process.exitCode=1}
