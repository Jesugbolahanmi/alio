// One authorized external Testnet purchase. Never replay an uncertain request.
import assert from 'node:assert/strict';
import {existsSync,readFileSync,writeFileSync,mkdirSync} from 'node:fs';
import {execFileSync} from 'node:child_process';
import {Keypair} from '@stellar/stellar-sdk';
import {ExactStellarScheme} from '@x402/stellar/exact/client';
import {createEd25519Signer} from '@x402/stellar';
import {decodePaymentRequiredHeader,encodePaymentSignatureHeader,decodePaymentResponseHeader} from '@x402/core/http';
import {proof} from '../smart/x402.mjs';
import {token} from '../smart/xreview.mjs';
import {host} from '../network.mjs';
import {portraitInput,safePortraitSVG} from '../smart/media.mjs';
const portrait=process.argv[2]==='portrait';
const attempt=process.env.ALIO_EXTERNAL_ATTEMPT||'';assert(/^(?:|-[2-9])$/.test(attempt));
const url=portrait?'https://try-cli-1.onrender.com/sketch':'https://try-cli-jukj.onrender.com/fortune?topic=work';
const recipient='GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B';
const journalFile=(portrait?'.alio-external-portrait':'.alio-external-fortune')+attempt+'.json',out='evidence/phase-2/completion/'+(portrait?'05-pet-portrait':'04-fortune');
mkdirSync(out,{recursive:true});
assert(!existsSync(journalFile),'A prior external purchase exists. Reconcile it; never blindly repeat it.');
const buyer=Keypair.fromSecret(JSON.parse(readFileSync('.alio-stabilization-local.json')).secret);
const result={test:'external-'+(portrait?'portrait':'fortune')+'-dedicated-signer'+attempt,startedAt:new Date().toISOString(),network:'stellar:testnet',origin:'local acceptance harness',provider:url,buyer:buyer.publicKey(),signingMethod:'Dedicated automated Testnet signer',commit:execFileSync('git',['-c','safe.directory='+process.cwd().replaceAll('\\','/'),'rev-parse','HEAD'],{encoding:'utf8'}).trim(),checks:[]};
const save=()=>writeFileSync(out+'/result'+attempt+'.json',JSON.stringify(result,null,2));
const req=()=>({redirect:'error',signal:AbortSignal.timeout(portrait?180000:55000)});
try{
 const input=portrait?await portraitInput('data:image/png;base64,'+readFileSync(out+'/synthetic-cat-input.png').toString('base64')):null;
 if(input)result.image={synthetic:true,bytes:input.bytes,width:input.width,height:input.height};
 const challenge=await fetch(url,{...req(),...(portrait?{method:'POST',headers:{'Content-Type':'application/json'},body:'{}'}:{})});assert.equal(challenge.status,402);
 const terms=decodePaymentRequiredHeader(challenge.headers.get('payment-required'));assert.equal(terms.x402Version,2);assert.equal(terms.accepts.length,1);
 const a=terms.accepts[0],resource=new URL(terms.resource.url);
 assert.equal(resource.origin,new URL(url).origin);assert.equal(resource.pathname,portrait?'/sketch':'/fortune');
 assert.equal(a.network,'stellar:testnet');assert.equal(a.scheme,'exact');assert.equal(a.asset,token);assert.equal(a.payTo,recipient);assert.equal(a.amount,portrait?'2500000':'100000');assert.equal(a.extra?.areFeesSponsored,true);assert(a.maxTimeoutSeconds>0&&a.maxTimeoutSeconds<=300);
 result.terms={resource:terms.resource,amount:a.amount,asset:a.asset,payTo:a.payTo,timeout:a.maxTimeoutSeconds};result.checks.push('Exact provider, resource, network, asset, recipient and '+(portrait?'0.25':'0.01')+' test USDC challenge verified');save();
 const built=await new ExactStellarScheme(createEd25519Signer(buyer.secret(),'stellar:testnet')).createPaymentPayload(2,a);
 const payload={...built,resource:terms.resource,accepted:a};
 writeFileSync(journalFile,JSON.stringify({status:'AUTHORIZED_NOT_REPLAYABLE',buyer:buyer.publicKey(),url,terms,payload,startedAt:result.startedAt}),{mode:0o600});
 result.checks.push('Dedicated signer authorized the exact Testnet transfer');save();
 const response=await fetch(url,{...req(),...(portrait?{method:'POST',body:JSON.stringify({image:input.dataURL})}:{}),headers:{'PAYMENT-SIGNATURE':encodePaymentSignatureHeader(payload),...(portrait?{'Content-Type':'application/json'}:{})}});
 result.httpStatus=response.status;
 const raw=await response.text();assert(Buffer.byteLength(raw)<(portrait?2000000:65536));
 writeFileSync(journalFile+'.response',raw,{mode:0o600});
 const encoded=response.headers.get('payment-response');
 if(encoded){const settlement=decodePaymentResponseHeader(encoded);result.settlement=settlement;save();assert.equal(settlement.success,true);assert.equal(settlement.network,'stellar:testnet');assert.equal(settlement.payer,buyer.publicKey());assert(/^[a-f0-9]{64}$/.test(settlement.transaction));
  const r=await fetch(host+'/transactions/'+settlement.transaction,req());assert(r.ok);const record=await r.json();proof(record,buyer.publicKey(),a);result.transactionHash=record.hash;result.ledger=record.ledger;result.fee=record.fee_charged;result.feePayer=record.fee_account;result.explorer='https://stellar.expert/explorer/testnet/tx/'+record.hash;result.checks.push('Independent Horizon transaction and signed exact transfer verified');save();
 }
 assert.equal(response.status,200);assert(result.transactionHash,'Missing independently verified payment');
 let data;
 if(portrait){let svg=raw;if(response.headers.get('content-type')?.includes('application/json')){const parsed=JSON.parse(raw);assert.equal(parsed.contentType,'image/svg+xml');svg=parsed.body;}const safe=safePortraitSVG(svg);writeFileSync(out+'/provider-portrait'+attempt+'.svg',safe);result.svgBytes=Buffer.byteLength(safe);data={filename:'provider-portrait'+attempt+'.svg'};result.checks.push('Actual provider SVG parsed and strict passive-content policy verified; visual review still required');}
 else{data=JSON.parse(raw);assert.equal(typeof data.fortune,'string');assert(data.fortune.trim().length>=10&&data.fortune.length<=4000);assert(Array.isArray(data.luckyNumbers)&&data.luckyNumbers.length===6&&data.luckyNumbers.every(n=>Number.isInteger(n)&&n>=1&&n<=99));result.checks.push('Actual provider fortune and six lucky numbers validated');}
 result.data=data;result.status=portrait?'SVG DELIVERY VERIFIED; VISUAL REVIEW REQUIRED':'EXTERNAL DELIVERY VERIFIED';
 writeFileSync(journalFile,JSON.stringify({status:'DELIVERED',hash:result.transactionHash,data}),{mode:0o600});
}catch(e){result.status=result.transactionHash?'PAYMENT VERIFIED; DELIVERY NEEDS REVIEW':'FAILED VERIFICATION; DO NOT RESEND AUTHORIZATION';result.error=e.message;process.exitCode=1;}
result.completedAt=new Date().toISOString();save();console.log(JSON.stringify(result,null,2));
