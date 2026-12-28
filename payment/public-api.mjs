import {randomBytes,createHash} from 'node:crypto';
import {Keypair,StrKey} from '@stellar/stellar-sdk';
import {policy,key,discover,receivingCapacity} from './assets.mjs';
import {amount} from './allocation.mjs';
import {fmt} from '../smart/planner.mjs';
import {TESTNET} from './network.mjs';
import {discovery} from './routing/discover.mjs';
import {routeAllocation} from './routing/optimizer.mjs';
import {sharedPoolAllocation} from './routing/shared-pool.mjs';
import {locked,transaction,readState,writeState} from '../smart/storage.mjs';
const hash=s=>createHash('sha256').update(s).digest('hex');
const assert=(ok,msg)=>{if(!ok)throw Error(msg)};
const asset=id=>{const a=policy().find(a=>key(a)===id);assert(a,'Unsupported exact asset identity');return a};
const address=id=>{assert(typeof id==='string'&&StrKey.isValidEd25519PublicKey(id),'Invalid Stellar public address');return id};
function plain(v){return v&&typeof v==='object'&&!Array.isArray(v)}
function exactFields(body,keys){assert(plain(body)&&Object.keys(body).every(k=>keys.includes(k)),'Unknown request field')}
const maxAmount=v=>{assert(typeof v==='string'&&v.length<=20,'Invalid amount');const n=amount(v);assert(n>0n&&n<=amount('100'),'Amount must be between 0 and 100 Testnet units');return fmt(n)};
const digestPath=(prefix,id)=>'.alio-market/'+prefix+'/'+hash(id)+'.json';
export const registrationEnabled=()=>process.env.ALIO_SELF_SERVICE_TESTNET==='1'&&(process.env.VERCEL?process.env.VERCEL_ENV==='preview':process.env.NODE_ENV!=='production');
export function supportedAssets(){return {network:'testnet',assets:policy().map(a=>({id:key(a),...a})),selfService:registrationEnabled(),testAssetsHaveNoCashValue:true}}
async function horizon(path){const r=await fetch(TESTNET.horizon+path,{signal:AbortSignal.timeout(4000),cache:'no-store'});if(!r.ok)throw Error('Stellar Testnet temporarily unavailable');return r.json()}
export async function indicativeQuote(body,{get=horizon,now=Date.now}={}){
 exactFields(body,['buyer','settlement','amount','preferences']);
 const buyer=address(body.buyer),settlement=asset(body.settlement),total=maxAmount(body.amount),approved=policy();
 const preferences=body.preferences??{};
 exactFields(preferences,['excluded','order','limits']);
 for(const f of ['excluded','order'])if(preferences[f]!==undefined){assert(Array.isArray(preferences[f])&&preferences[f].length<=approved.length&&new Set(preferences[f]).size===preferences[f].length,'Invalid asset preferences');preferences[f].forEach(asset)}
 if(preferences.limits!==undefined){assert(plain(preferences.limits)&&Object.keys(preferences.limits).length<=approved.length,'Invalid asset limits');for(const [id,n] of Object.entries(preferences.limits)){asset(id);assert(typeof n==='string'&&n.length<=20,'Invalid limit');amount(n)}}
 const started=now();let requests=0;
 const bounded=async path=>{if(++requests>28||now()-started>15000)throw Error('Public quote budget exhausted; request a smaller or authenticated quote');return get(path)};
 const [net,account,ledgers]=await Promise.all([bounded('/'),bounded('/accounts/'+buyer),bounded('/ledgers?order=desc&limit=1')]);
 assert(net.network_passphrase===TESTNET.passphrase,'Testnet network not verified');
 const ledger=ledgers._embedded.records[0];assert(Math.abs(now()-Date.parse(ledger.closed_at))<45000,'Testnet data is stale');
 const rows=discover(account,ledger.base_reserve_in_stroops,approved).filter(r=>r.eligible).map(r=>({...r,id:key(r.asset)}));
 const options={settlement,total,rows,approved,preferences,slippageBps:50};
 let result;
 try{result=await routeAllocation({...options,router:discovery(bounded)})}catch(e){if(!e.message.includes('Insufficient executable liquidity'))throw e;result=await sharedPoolAllocation({...options,get:bounded})}
 return {network:'testnet',indicative:true,settlement,amount:total,ledger:ledger.sequence,quotedAt:new Date(now()).toISOString(),
 legs:result.legs.map(({asset,expected,max,out,path})=>({asset,expected,max,out,path})),strategy:result.strategy,
 warning:'Estimate only. Create an authenticated payment intent and request a fresh quote to validate recipient capacity, sequence, fee sponsorship and execution. No transaction or payment is created.'}
}
// Registration is explicitly opt-in and preview/local only. It does not accept
// a webhook URL or merchant destination changes. Existing configured merchants stay intact.
function registrationFields(body,extra=[]){exactFields(body,['destination','name','settlement',...extra]);const destination=address(body.destination);assert(typeof body.name==='string'&&body.name===body.name.trim()&&body.name.length>=2&&body.name.length<=80&&!/[\u0000-\u001f\u007f]/.test(body.name),'Invalid merchant name');return {destination,name:body.name,settlement:asset(body.settlement)}}
export async function registrationChallenge(body,origin,{now=Date.now}={}){
 assert(registrationEnabled(),'Self-service Testnet enrollment is disabled');
 const terms=registrationFields(body),id=randomBytes(24).toString('hex'),expires=now()+120000;
 const message=['Alio merchant registration','Origin: '+origin,'Network: '+TESTNET.passphrase,'Account: '+terms.destination,'Merchant: '+terms.name,'Settlement: '+key(terms.settlement),'Nonce: '+id,'Expires: '+expires,'This creates a Testnet merchant API credential. It does not authorize a payment.'].join('\n');
 await locked(async()=>{const budgetKey='.alio-market/self-service-rate.json';let budget=await readState(budgetKey);if(!budget||now()-budget.start>=86400000)budget={start:now(),count:0};assert(budget.count<100,'Daily enrollment limit reached');budget.count++;await writeState(budgetKey,budget);await writeState(digestPath('merchant-reg-challenges',id),{...terms,id,expires,message,used:false})});
 return {id,message,expires};
}
export async function registerMerchant(body,{get=horizon,now=Date.now}={}){
 assert(registrationEnabled(),'Self-service Testnet enrollment is disabled');
 const terms=registrationFields(body,['id','signature']);assert(typeof body.id==='string'&&/^[a-f0-9]{48}$/.test(body.id)&&typeof body.signature==='string'&&/^[A-Za-z0-9+/]{86}==$/.test(body.signature),'Invalid challenge signature');
 const file=digestPath('merchant-reg-challenges',body.id);
 // Verify the challenge before contacting Horizon. No secrets are accepted.
 const validate=row=>{assert(row&&!row.used&&row.id===body.id&&row.expires>=now()&&row.destination===terms.destination&&row.name===terms.name&&key(row.settlement)===key(terms.settlement),'Expired or changed enrollment challenge');assert(Keypair.fromPublicKey(terms.destination).verifyMessage(row.message,Buffer.from(body.signature,'base64')),'Wallet ownership was not verified')};
 await locked(async()=>validate(await readState(file)));
 const [net,wallet]=await Promise.all([get('/'),get('/accounts/'+terms.destination)]);
 assert(net.network_passphrase===TESTNET.passphrase,'Testnet network not verified');
 assert(wallet.account_id===terms.destination,'Destination mismatch');
 const master=wallet.signers?.find(s=>s.key===terms.destination&&s.type==='ed25519_public_key');
 assert(master&&master.weight>0&&master.weight>=wallet.thresholds?.med_threshold,'Destination requires supported single-key ownership');
 const capacity=receivingCapacity(wallet,terms.settlement);assert(capacity===null||capacity>0n,'Create an authorized receiving trustline first');
 return transaction(async()=>{
  const row=await readState(file);validate(row);
  const id='self-'+hash(terms.destination).slice(0,32),merchantFile='.alio-market/registered-merchants/'+id+'.json';
  assert(!(await readState(merchantFile))&&!JSON.parse(process.env.ALIO_MERCHANTS||'[]').some(m=>m.id===id),'Merchant already registered; use the existing credential or contact the operator');
  const merchantToken=randomBytes(32).toString('hex');
  await writeState(merchantFile,{id,...terms,tokenHash:hash(merchantToken),createdAt:new Date(now()).toISOString()});
  await writeState(file,{...row,used:true});
  return {network:'testnet',merchantId:id,merchantToken,settlement:terms.settlement,destination:terms.destination,notificationMode:'polling',warning:'Save your API key securely now. It is shown once. Webhook configuration needs operator review.'};
 });
}
export async function registeredMerchant(id){if(!registrationEnabled()||!/^self-[a-f0-9]{32}$/.test(id||''))return null;return locked(()=>readState('.alio-market/registered-merchants/'+id+'.json'))}
const prefixes=new Set(['/api/v1/assets','/api/v1/quotes','/api/v1/merchants/challenge','/api/v1/merchants/register','/api/v1/openapi.json']);
let windowStart=0,count=0,pending=0;
async function body(req){assert(req.headers['content-type']?.split(';')[0]==='application/json','JSON required');let n=0;const parts=[];for await(const chunk of req){const b=Buffer.from(chunk);n+=b.length;assert(n<=4096,'Request too large');parts.push(b)}return JSON.parse(Buffer.concat(parts).toString('utf8'))}
export async function publicAPI(req,res,origin){
 if(!prefixes.has(req.url))return false;
 const signup=req.url.startsWith('/api/v1/merchants/'),readOnly=req.url==='/api/v1/assets'||req.url==='/api/v1/openapi.json';
 const send=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json','Cache-Control':'no-store',...(!signup?{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'}:{})});res.end(JSON.stringify(data));return true};
 if(req.method==='OPTIONS'&&!signup){res.writeHead(204,{'Access-Control-Allow-Origin':'*','Access-Control-Allow-Methods':'GET, POST, OPTIONS','Access-Control-Allow-Headers':'Content-Type'});res.end();return true}
 if(req.method!==(readOnly?'GET':'POST'))return send(405,{error:'Method not allowed'});
 if(readOnly)return send(200,req.url.endsWith('assets')?supportedAssets():(await import('./openapi.mjs')).openAPI(origin));
 if(signup&&(!registrationEnabled()||req.headers.origin&&req.headers.origin!==origin))return send(403,{error:'Enrollment unavailable'});
 if(Date.now()-windowStart>=60000){windowStart=Date.now();count=0}
 if(count>=30||pending>=3)return send(429,{error:'Public rate limit reached; try again shortly'});
 count++;pending++;
 try{const b=await body(req);const result=req.url.endsWith('/quotes')?await indicativeQuote(b):req.url.endsWith('/challenge')?await registrationChallenge(b,origin):await registerMerchant(b);return send(200,result)}catch(e){return send(422,{error:String(e.message).slice(0,220)})}finally{pending--}
}
