import {Keypair, Networks, TransactionBuilder} from '@stellar/stellar-sdk';
import {policy, USDC, sdkAsset} from '../payment/assets.mjs';
import {quoteFunding, preflightPayment, sponsorPayment, transactionId, verifySettlement, json} from '../payment/engine.mjs';
import {reserveSponsorship} from '../payment/sponsorship.mjs';
import {externalCheck as check, externalToken, serviceFor} from './external-policy.mjs';
import {readState, transaction} from './storage.mjs';
import {submit} from '../network.mjs';

export const fixtureEnabled=()=>process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='codex/fortune-wallet-test'&&process.env.ALIO_X402_FUNDING!=='0';
export const fundingEnabled=()=>process.env.ALIO_X402_FUNDING==='1'||fixtureEnabled();

export async function fundingPlan(o,st,preferences={}) {
  check(sdkAsset(USDC).contractId(Networks.TESTNET)===externalToken,'Incorrect settlement asset');
  const {excluded=[],limits={},order=[]}=preferences;
  check([excluded,order].every(list=>Array.isArray(list)&&list.length<=32&&list.every(x=>typeof x==='string'&&x.length<100)));
  check(limits&&Object.keys(limits).length<=32&&Object.values(limits).every(x=>typeof x==='string'&&x.length<=24));
  return quoteFunding({buyer:o.buyer,sponsor:st.pub.s,approved:policy(st.pub.i),
    price:serviceFor(o.kind).price,orderId:o.id,fingerprint:o.fingerprint,preferences:{excluded,limits,order}});
}

// Persist the exact outer hash BEFORE dispatch. Reopening an order only
// performs a ledger lookup, never a second submission.
export async function submitFunding({b,id,signature,quoteId},store){
  check(fundingEnabled());
  const {o,st}=await store.load();
  if(o.status!=='FUNDING_QUOTED')return store.view(o);
  const q=o.plan;
  check(q.id===quoteId&&q.buyer===b&&q.funding.orderId===id&&
    q.funding.fingerprint===o.fingerprint&&q.funding.price===serviceFor(o.kind).price);
  check(typeof signature==='string'&&signature.length===88);
  const tx=TransactionBuilder.fromXDR(q.xdr,Networks.TESTNET);
  tx.addSignature(b,signature);
  await preflightPayment(q,policy(st.pub.i));
  const outer=await transaction(async()=>{
    const {o:current,st:account}=await store.load();
    check(current.status==='FUNDING_QUOTED'&&current.plan.hash===q.hash&&account.pub.s===q.sponsor);
    check(q.expires>Date.now()/1000+3&&account.status==='ready'&&!account.active?.signed&&!account.apiPending);
    const keys=await readState('.alio-market/keys.json');
    const signed=sponsorPayment(q,tx.toXDR(),Keypair.fromSecret(keys[0]));
    await reserveSponsorship(q.sponsor,b,q.hash);
    current.plan.outer=transactionId(signed);
    current.status='FUNDING_SUBMITTED';
    await store.save(current);
    return signed;
  });
  try{await submit(outer)}catch{/* Resolve even an ambiguous POST by hash only. */}
  return reconcileFunding(store);
}

export async function reconcileFunding(store){
  const {o}=await store.load();
  if(o.status!=='FUNDING_SUBMITTED')return store.view(o);
  const q=o.plan;
  let proof;
  try{
    const r=await json('/transactions/'+q.outer);
    check(typeof r.successful==='boolean');
    proof=verifySettlement(q,r,{successful:r.successful});
  }catch{return store.view(o)}
  return transaction(async()=>{
    const {o:current}=await store.load();
    if(current.status==='FUNDING_SUBMITTED'&&current.plan.outer===q.outer){
      current.status=proof.settled?'FUNDED':'FUNDING_FAILED';
      current.conversion={...proof,purpose:'SELF_FUNDING',initial:q.funding.initial};
      delete current.plan;
      await store.save(current);
    }
    return store.view(current);
  });
}
