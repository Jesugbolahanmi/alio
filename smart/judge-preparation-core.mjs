import {raw,fmt} from './planner.mjs';

export const PREPARATION_AMOUNT='0.0010000';
export const PREPARATION_AMOUNTS=[PREPARATION_AMOUNT,'0.0001000','0.0000100','0.0000010','0.0000001'];
export const PREPARATION_MAX='25.0000000';
export const EURC_ISSUER='GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO';
export const USDC_ISSUER='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
const check=(ok,message)=>{if(!ok)throw Error(message)};
export const preparationPending=p=>['SUBMITTED','RECOVERY_REQUIRED'].includes(p?.status);
export function preparationCap(value){
 check(typeof value==='string'&&/^\d{1,3}(\.\d{1,7})?$/.test(value),'Enter an XLM maximum as a decimal, with up to 7 decimal places');
 const n=raw(value);check(n>0n&&n<=raw(PREPARATION_MAX),'Preparation maximum must be positive and at most 25 XLM');return fmt(n);
}
// Independently build the only permitted preparation operation in each runtime.
// No browser-supplied destination, issuer, arbitrary XDR or purchase is accepted.
export function preparationTransaction(S,q,b,approvedCap=q.cap){
 check(q.network==='testnet'&&q.buyer===b&&S.StrKey.isValidEd25519PublicKey(b),'Preparation wallet or network changed');
 check(PREPARATION_AMOUNTS.includes(q.amount)&&q.cap===preparationCap(approvedCap),'Preparation amount or approved cap changed');
 check(raw(q.expected)>0n&&raw(q.expected)<=raw(q.cap),'Preparation exceeds the approved cap');
 check(/^\d+$/.test(q.sequence)&&q.fee==='100','Unexpected preparation sequence or fee');
 check(Number.isSafeInteger(q.expires)&&q.expires>0,'Unexpected preparation expiry');
 check(Array.isArray(q.path)&&q.path.length<=1&&q.path.every(a=>a.type==='credit_alphanum4'&&a.code==='USDC'&&a.issuer===USDC_ISSUER),'Unapproved preparation path');
 const tx=new S.TransactionBuilder(new S.Account(b,q.sequence),{fee:q.fee,networkPassphrase:S.Networks.TESTNET,timebounds:{minTime:0,maxTime:q.expires}});
 tx.addOperation(S.Operation.pathPaymentStrictReceive({sendAsset:S.Asset.native(),sendMax:q.cap,destination:b,destAsset:new S.Asset('EURC',EURC_ISSUER),destAmount:q.amount,path:q.path.map(a=>new S.Asset(a.code,a.issuer))}));
 return tx.build();
}
export function reviewPreparation(S,q,b,cap,now=Date.now()){
 check(q.expires>now/1000+3&&q.expires<=now/1000+125,'Preparation quote expired; request a fresh quote');
 const tx=preparationTransaction(S,q,b,cap);
 check(tx.toXDR()===q.xdr,'Preparation transaction differs from the reviewed quote');
 check(Array.from(tx.hash(),x=>x.toString(16).padStart(2,'0')).join('')===q.id,'Preparation hash changed');
 return tx;
}
