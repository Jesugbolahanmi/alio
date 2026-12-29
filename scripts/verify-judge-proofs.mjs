// Read-only GETs to public Stellar Testnet. No wallet, credential, signing,
// funding, offer creation, transaction construction or submission entry point.
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {judgeProofs} from '../smart/judge-proofs.mjs';
import {judgeAssetId,judgeAssets} from '../smart/judge-core.mjs';
import {raw,fmt} from '../smart/planner.mjs';
const origin='https://horizon-testnet.stellar.org';
const get=async path=>{
 const response=await fetch(origin+path,{redirect:'error',signal:AbortSignal.timeout(25000)});
 if(!response.ok)throw Error('Horizon '+response.status+' for '+path+'; historical data may be unavailable after a Testnet reset.');
 return response.json();
};
const identity=record=>record.asset_type==='native'?judgeAssets.XLM:{type:record.asset_type,code:record.asset_code,issuer:record.asset_issuer};
const root=await get('/');assert.equal(root.network_passphrase,'Test SDF Network ; September 2015');
const results=[];
for(const proof of judgeProofs){
 const [tx,operations,effects,merchant]=await Promise.all([
  get('/transactions/'+proof.hash),get('/transactions/'+proof.hash+'/operations?limit=200'),
  get('/transactions/'+proof.hash+'/effects?limit=200'),get('/accounts/'+proof.merchant),
 ]);
 assert.equal(tx.hash,proof.hash);assert.equal(tx.successful,true);assert.equal(tx.ledger,proof.ledger);if(proof.at)assert.equal(tx.created_at,proof.at);
 const ops=operations._embedded.records;assert.equal(tx.operation_count,proof.operationCount);assert.equal(ops.length,proof.operationCount);
 let delivered=0n;
 for(const op of ops){
  assert.equal(op.transaction_successful,true);assert(['payment','path_payment_strict_receive'].includes(op.type));assert.equal(op.transaction_hash,proof.hash);
  assert.equal(op.from,proof.buyer);assert.equal(op.to,proof.merchant);
  assert.equal(judgeAssetId(identity(op)),judgeAssetId(proof.settlement));delivered+=raw(op.amount);
 }
 assert.equal(delivered,raw(proof.amount));
 const sourceOf=op=>op.type==='payment'?identity(op):op.source_asset_type==='native'?judgeAssets.XLM:{type:op.source_asset_type,code:op.source_asset_code,issuer:op.source_asset_issuer};
 const sources=ops.map(op=>({asset:sourceOf(op),amount:op.type==='payment'?op.amount:op.source_amount,out:op.amount}));
 assert.deepEqual(sources.map(s=>s.asset.code).sort(),proof.sources.match(/USDC|EURC|XLM/g).sort());
 for(const source of sources){assert.equal(judgeAssetId(source.asset),judgeAssetId(judgeAssets[source.asset.code]));assert(raw(source.amount)>0n);const recorded=proof.spent.find(s=>judgeAssetId(s.asset)===judgeAssetId(source.asset));if(recorded){assert.equal(raw(recorded.amount),raw(source.amount));assert(raw(source.amount)<=raw(recorded.maximum));}}
 if(proof.settlement.code==='USDC'){const eurc=sources.find(s=>s.asset.code==='EURC'),xlm=sources.find(s=>s.asset.code==='XLM');assert(eurc&&xlm);assert(raw(eurc.out)>0n&&raw(eurc.out)<raw(proof.amount));assert.equal(raw(xlm.out),raw(proof.amount)-raw(eurc.out));}
 if(proof.feeStroops)assert.equal(tx.fee_charged,proof.feeStroops);
 if(proof.feePayer)assert.equal(tx.fee_account||tx.source_account,proof.feePayer);
 const credits=effects._embedded.records.filter(e=>e.type==='account_credited'&&e.account===proof.merchant&&judgeAssetId(identity(e))===judgeAssetId(proof.settlement));
 assert.equal(credits.reduce((n,e)=>n+raw(e.amount),0n),raw(proof.amount));
 assert.equal(raw(proof.after)-raw(proof.before),raw(proof.amount));
 const current=merchant.balances.find(b=>judgeAssetId(identity(b))===judgeAssetId(proof.settlement));assert(current);
 if(proof.settlement.code==='USDC'){
  // Fresh buyer history must be complete before claiming a zero-USDC start.
  const history=(await get('/accounts/'+proof.buyer+'/effects?order=asc&limit=200'))._embedded.records;
  assert(history.length<200&&history[0]?.type==='account_created');
  const before=history.filter(e=>BigInt(e.paging_token.split('-')[0])<BigInt(ops[0].id));
  assert(before.some(e=>e.type==='trustline_created'&&e.asset_code==='USDC'&&e.asset_issuer===judgeAssets.USDC.issuer));
  assert(!before.some(e=>e.type==='account_credited'&&e.asset_code==='USDC'&&e.asset_issuer===judgeAssets.USDC.issuer));
 }
 // Hashing receipt evidence is not transaction hashing or signature work.
 results.push({hash:proof.hash,ledger:tx.ledger,closedAt:tx.created_at,feeStroops:tx.fee_charged,feePayer:tx.fee_account||tx.source_account,operationTypes:ops.map(op=>op.type),sources,successful:true,atomicOperations:ops.length,verifiedMerchantCredit:fmt(delivered),asset:proof.settlement.code,merchantBalanceNow:current.balance,recordedBefore:proof.before,recordedAfter:proof.after,recordedDeltaMatches:true,deliveryDigest:proof.delivery.digest,deliveryVerification:proof.delivery.digest?'Recorded application re-download evidence only; not independently recoverable without buyer authorization.':'Recorded merchant fulfilment acknowledgement only; file download not established.',receiptDigest:createHash('sha256').update(JSON.stringify({tx,ops,credits})).digest('hex')});
}
console.log(JSON.stringify({checkedAt:new Date().toISOString(),network:'testnet',method:'Read-only Horizon transaction, operations, effects and current merchant account; historical absolute before/after snapshots are not independently reconstructed.',results},null,2));
