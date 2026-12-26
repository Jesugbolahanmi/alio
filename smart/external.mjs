import {fixtureEnabled,fundingEnabled,fundingPlan,submitFunding,reconcileFunding} from './funding.mjs';
import {randomUUID} from 'node:crypto';
import * as S from '@stellar/stellar-sdk';
import {decodePaymentRequiredHeader,encodePaymentSignatureHeader,decodePaymentResponseHeader} from '@x402/core/http';
import {locked,readState,writeState,durable} from './storage.mjs';
import {hash,host} from '../network.mjs';
import {inspect} from './xreview.mjs';
import {proof} from './x402.mjs';
import {serviceFor,externalRegistry,pinExternal,validateFortune,externalCheck as check,externalToken} from './external-policy.mjs';
import {providerRequest} from './provider-http.mjs';
import {portraitInput,safePortraitSVG} from './media.mjs';
const path=id=>{check(/^[a-f0-9-]{36}$/.test(id),'Invalid external order reference');return '.alio-market/external/'+id+'.json'};
const index=b=>'.alio-market/external-buyers/'+b+'.json';
const user=b=>'.alio-market/'+b+'.json';
const options={contractId:externalToken,method:'transfer',networkPassphrase:S.Networks.TESTNET,rpcUrl:'https://soroban-testnet.stellar.org',parseResultXdr:r=>r};
const rpc=new S.rpc.Server(options.rpcUrl);
export function externalCapabilities(){
 const enabled=new Set((process.env.ALIO_EXTERNAL_SERVICES||'').split(','));
 if(fixtureEnabled())enabled.add('fortune');
 return Object.values(externalRegistry).map(s=>({id:s.id,name:s.name,provider:s.provider,price:s.price,asset:'test USDC',category:s.category,
  state:enabled.has(s.id)&&(!process.env.VERCEL||durable)?'AVAILABLE':'UNDER_REVIEW',setup:s.id==='fortune'&&fixtureEnabled(),directAssetOnly:!fundingEnabled(),external:true,
  recovery:'Confirmed results are saved privately. An uncertain provider response requires review; Alio never automatically retries payment.'}));
}
async function authenticate(b,token){
 check(S.StrKey.isValidEd25519PublicKey(b)&&/^[a-f0-9]{64}$/.test(token||''),'Connect your wallet');
 const st=await readState(user(b));check(st&&st.owner===hash(token)&&(st.mode!=='external'||st.sessionExpires>Date.now()),'Wallet session expired or does not own this order');return st;
}
export function externalView(o){return {conversion:o.conversion,topic:o.topic,fundingHash:o.plan?.outer,id:o.id,kind:o.kind,buyer:o.buyer,provider:o.provider,name:serviceFor(o.kind).name,status:o.status,fulfilment:o.fulfilment,createdAt:o.createdAt,updatedAt:o.updatedAt,amount:serviceFor(o.kind).price,settlement:{code:'USDC',issuer:'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'},hash:o.hash,proof:o.proof,error:o.error,data:o.fulfilment==='FULFILLED'?o.data:undefined};}
async function persist(o){o.updatedAt=new Date().toISOString();await writeState(path(o.id),o);return o;}
async function owned(b,token,id){await authenticate(b,token);const o=await readState(path(id));check(o?.buyer===b,'External order not found');return o;}
function requestFor(kind,input){
 const s=serviceFor(kind);if(kind==='fortune'){check(['wisdom','luck','love','work','adventure'].includes(input?.topic||'luck'),'Invalid fortune topic');return {url:s.url+'?topic='+encodeURIComponent(input?.topic||'luck')};}
 return {url:s.url,body:JSON.stringify({image:input.image})};
}
function fundingStore(b,token,id){
 return {save:persist,view:externalView,load:()=>locked(async()=>{
   const o=await owned(b,token,id),st=await authenticate(b,token);
   return {o,st};
 })};
}
export async function fundExternal(body){
 const store=fundingStore(body.b,body.token,body.id);
 const {o}=await store.load();
 check(externalCapabilities().some(s=>s.id===o.kind&&s.state==='AVAILABLE'));
 return submitFunding(body,store);
}
export async function prepareExternal({b,token,sku,id=randomUUID(),input={},preferences={},resume=false}){
 check(externalCapabilities().some(s=>s.id===sku&&s.state==='AVAILABLE'),'This external service is not available for checkout');
 await locked(async()=>{await authenticate(b,token);const name='.alio-market/external-rate/'+b+'.json';let rate=await readState(name);if(!rate||rate.until<Date.now())rate={until:Date.now()+60000,count:0};check(rate.count++<10,'External preparation rate limit reached');await writeState(name,rate);});
 let preparedInput=input;
 if(sku==='portrait'){check(input.consent===true,'Approve external image processing first');const image=await portraitInput(input.image);preparedInput={image:image.dataURL,consent:true};}
 const request=requestFor(sku,preparedInput),fingerprint=hash(JSON.stringify({sku,...request}));
 const reserved=await locked(async()=>{
  const st=await authenticate(b,token);check(st.status==='ready'&&!st.active?.signed&&!st.apiPending,'Resolve existing payments first');
  const prior=await readState(path(id));
  if(prior){
   check(prior.buyer===b&&prior.fingerprint===fingerprint,'Order reference already has different terms');
   if(resume===true&&['FUNDED','FUNDING_QUOTED','FUNDING_FAILED','FUNDING_UNAVAILABLE'].includes(prior.status)){
    prior.status='PREPARING';delete prior.plan;delete prior.error;await persist(prior);return {order:prior};
  }
  return {prior};}
  const ids=(await readState(index(b)))||[];check(ids.length<200,'External order history limit reached');
  for(const oldId of ids.slice(-30)){const old=await readState(path(oldId));check(!old||!['SUBMITTED','RECOVERY_REQUIRED','FUNDING_SUBMITTED'].includes(old.status),'An external payment requires review. Do not pay again.');}
  const o={id,topic:sku==='fortune'?(input.topic||'luck'):undefined,kind:sku,buyer:b,provider:serviceFor(sku).provider,status:'PREPARING',fulfilment:'LOCKED',createdAt:new Date().toISOString(),fingerprint};await persist(o);await writeState(index(b),[...ids,id]);return {order:o};
 });
 if(reserved.prior)return preparedView(reserved.prior);
 const o=reserved.order;
 try{
  const response=await providerRequest(sku,request.url,{...(sku==='portrait'?{body:'{}'}:{})});check(response.status===402,'Provider is not requesting a payment');
  const terms=decodePaymentRequiredHeader(response.headers['payment-required']),a=pinExternal(terms,sku,request.url);
  if(fundingEnabled()||o.conversion){
   const st=await locked(()=>authenticate(b,token));
   let plan;
   try{plan=await fundingPlan(o,st,preferences)}
   catch(e){
    o.status='FUNDING_UNAVAILABLE';
    o.error=/trustline/.test(e.message)?'An authorized Testnet USDC trustline is required.':'No verified route right now. Check balances, liquidity and trustline capacity.';
    await locked(()=>persist(o));return externalView(o);
   }
   if(plan){
    if(o.conversion?.settled){
     o.status='FUNDED';o.error='Conversion confirmed. Check your available USDC before resuming. No service payment sent.';
     await locked(()=>persist(o));return externalView(o);
    }
    check(fundingEnabled());
    o.plan=plan;o.status='FUNDING_QUOTED';
    await locked(async()=>{await authenticate(b,token);await persist(o)});
    return preparedView(o);
   }
  }
  const latest=await rpc.getLatestLedger(),expiration=latest.sequence+Math.max(2,Math.floor(Math.min(a.maxTimeoutSeconds,180)/6));
  const tx=await S.contract.AssembledTransaction.build({...options,args:[S.nativeToScVal(b,{type:'address'}),S.nativeToScVal(a.payTo,{type:'address'}),S.nativeToScVal(a.amount,{type:'i128'})]});
  check(tx.needsNonInvokerSigningBy().length===1&&tx.needsNonInvokerSigningBy()[0]===b,'Unexpected payment signer');
  const assembled=tx.toJson();let encoded;
  try{await tx.signAuthEntries({address:b,expiration,signAuthEntry:async pre=>{inspect(S,pre,b,a);encoded=pre;throw Error('Authorization captured for separate wallet approval');}})}catch(e){if(!encoded)throw e;}
  o.preparation={terms,encoded,assembled,expiration,request,expires:Date.now()+Math.min(90000,a.maxTimeoutSeconds*500)};o.status='AWAITING_PAYMENT';
  await locked(async()=>{await authenticate(b,token);await persist(o)});return preparedView(o);
 }catch{await locked(async()=>{o.status=o.conversion?.settled?'FUNDED':'FAILED';
   o.error='Provider preparation unavailable. No service payment was sent.';delete o.preparation;await persist(o)});
   return externalView(o);}
}
function preparedView(o){return {plan:o.status==='FUNDING_QUOTED'?o.plan:undefined,...externalView(o),...(o.status==='AWAITING_PAYMENT'?{terms:o.preparation.terms,encoded:o.preparation.encoded,expires:o.preparation.expires}:{} )};}
export async function payExternal({b,token,id,signature}){
 const start=await locked(async()=>{
  const o=await owned(b,token,id);if(o.status!=='AWAITING_PAYMENT')return {existing:o};
  const q=o.preparation;check(q&&q.expires>Date.now(),'External quote expired; no payment submitted');const a=pinExternal(q.terms,o.kind,q.request.url);const {digest}=inspect(S,q.encoded,b,a);
  const sig=Buffer.from(signature||'','base64');check(sig.length===64&&S.Keypair.fromPublicKey(b).verify(digest,sig),'External payment signature rejected');
  // Claim this order before async SDK work. A cold start never sends it twice.
  o.status='SUBMITTED';o.fulfilment='DELIVERY_PENDING';await persist(o);return {o,q,a};
 });
 if(start.existing)return externalView(start.existing);
 const {o,q,a}=start;
 try{
  const tx=S.contract.AssembledTransaction.fromJson(options,JSON.parse(q.assembled));
  await tx.signAuthEntries({address:b,expiration:q.expiration,signAuthEntry:async encoded=>{check(encoded===q.encoded,'Authorization changed');return {signedAuthEntry:signature,signerAddress:b}}});
  await tx.simulate();check(tx.needsNonInvokerSigningBy().length===0,'Payment simulation failed');
  const header=encodePaymentSignatureHeader({x402Version:2,payload:{transaction:tx.built.toXdr()},resource:q.terms.resource,accepted:a});
  await locked(async()=>{o.authorizationHash=hash(q.encoded);o.dispatchedAt=new Date().toISOString();await persist(o)});
  const res=await providerRequest(o.kind,q.request.url,{body:q.request.body,signature:header});
  delete o.preparation.request.body;
  const raw=res.headers['payment-response'];check(typeof raw==='string','Provider response lacks settlement evidence');
  const settled=decodePaymentResponseHeader(raw);check(settled.success===true&&settled.network==='stellar:testnet'&&settled.payer===b&&/^[a-f0-9]{64}$/.test(settled.transaction),'Provider settlement evidence is invalid');
  o.hash=settled.transaction;o.responseStatus=res.status;
  // Preserve a result privately before ledger lookup so a temporary Horizon
  // outage cannot discard delivered content. Never publish it before proof.
  o.candidateResponse=res.status===200?res.text:undefined;
  await locked(()=>persist(o));
  return externalView(await reconcileExternalOrder(o));
 }catch{await locked(async()=>{o.status=o.proof?'SETTLED':'RECOVERY_REQUIRED';o.fulfilment='NEEDS_REVIEW';o.error='This request needs review. Do not pay again; Alio will not resend the authorization.';delete o.preparation?.request?.body;await persist(o)});return externalView(o);}
}
async function reconcileExternalOrder(o){
 if(o.fulfilment==='FULFILLED'||!o.hash)return o;
 const q=o.preparation,a=pinExternal(q.terms,o.kind,q.request.url);
 const r=await fetch(host+'/transactions/'+o.hash,{signal:AbortSignal.timeout(15000)});check(r.ok,'Stellar confirmation unavailable');const record=await r.json();proof(record,o.buyer,a,q.encoded);
 o.proof={verified:true,settled:true,network:'testnet',hash:record.hash,ledger:record.ledger,buyer:o.buyer,merchant:a.payTo,amount:serviceFor(o.kind).price,asset:externalToken,fee:record.fee_charged,feePayer:record.fee_account,at:record.created_at,signingMethod:'Customer Soroban authorization'};
 o.status='SETTLED';
 try{
  check(o.responseStatus===200&&typeof o.candidateResponse==='string','Payment confirmed; delivery missing');
  if(o.kind==='fortune')o.data=validateFortune(JSON.parse(o.candidateResponse));
  else{let svg=o.candidateResponse;if(svg.trim().startsWith('{')){const data=JSON.parse(svg);check(data.contentType==='image/svg+xml');svg=data.body;}o.data={svg:safePortraitSVG(svg)};}
  o.fulfilment='FULFILLED';delete o.error;delete o.candidateResponse;
 }catch{o.fulfilment='NEEDS_REVIEW';o.error='Payment confirmed; provider delivery requires review. Do not pay again.';}
 // Uploaded image and reusable authorization preparation are not needed after
 // ledger verification. Retain only proof and the private purchased output.
 delete o.preparation;await locked(async()=>{
  const key='.alio-market/external-transactions/'+o.hash+'.json',prior=await readState(key);
  check(!prior||prior.order===o.id,'Transaction already belongs to another external order');
  await writeState(key,{order:o.id,buyer:o.buyer});await persist(o);
 });return o;
}
export async function externalOrders({b,token,id}){
 const orders=await locked(async()=>{await authenticate(b,token);if(id)return [await owned(b,token,id)];const ids=await readState(index(b))||[];return Promise.all(ids.slice(-100).reverse().map(id=>readState(path(id))));});
 const results=[];for(let o of orders.filter(Boolean)){
  if(o.status==='FUNDING_SUBMITTED'){results.push(await reconcileFunding(fundingStore(b,token,o.id)));continue}
  if(o.status==='PREPARING'&&Date.parse(o.updatedAt)<Date.now()-360000){
    o=await locked(async()=>{
      const current=await owned(b,token,o.id);
      if(current.status==='PREPARING'&&current.updatedAt===o.updatedAt){
        current.status=current.conversion?.settled?'FUNDED':'FAILED';
        current.error='Preparation timed out before service payment.';await persist(current);
      }
      return current;
    });
  }
  if(o.status==='AWAITING_PAYMENT'&&o.preparation?.expires<=Date.now()){
    o=await locked(async()=>{
     const current=await owned(b,token,o.id);
     if(current.status==='AWAITING_PAYMENT'&&current.preparation?.expires<=Date.now()){
      current.status=current.conversion?.settled?'FUNDED':'EXPIRED';delete current.preparation;await persist(current);
     }
     return current;
    });
  }
  if(o.hash&&o.preparation)try{o=await reconcileExternalOrder(o)}catch{}
  results.push(externalView(o));
 }return id?results[0]:results;
}

export async function setupFortune(body){
 check(fixtureEnabled()&&durable);
 const st=await locked(()=>authenticate(body.b,body.token));
 check(st.mode==='external'&&st.status==='ready'&&!st.active?.signed&&!st.apiPending);
 const {fixture}=await import('./fortune-fixture.mjs');
 return fixture(body);
}
