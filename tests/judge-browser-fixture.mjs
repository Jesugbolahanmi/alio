// Offline, unsigned UI fixtures ONLY. No account creation, secret export, signing
// or submission. The real server would reject these unsigned "approval" results.
import {Keypair,Account,Memo,Operation,TransactionBuilder,Networks,Asset} from '@stellar/stellar-sdk';
import {createHash} from 'node:crypto';
import {raw,fmt} from '../smart/planner.mjs';
import {judgeAssets as a,judgeAssetId as key} from '../smart/judge-core.mjs';
import {paymentCommitment,reviewPayment} from '../payment/review.mjs';
import * as S from '@stellar/stellar-sdk';
import {preparationTransaction} from '../smart/judge-preparation-core.mjs';
const syntheticBuyer=Keypair.random(),buyer=syntheticBuyer.publicKey(),merchant=Keypair.random().publicKey();
const id='00000000-0000-4000-8000-000000000001',token='a'.repeat(64);
const sdk=asset=>asset.type==='native'?Asset.native():new Asset(asset.code,asset.issuer);
function fixture(kind){
 const expires=Math.floor(Date.now()/1000)+(kind==='expired'?1:170);
 const legs=kind==='xlm'?[
  {asset:a.USDC,id:key(a.USDC),expected:'0.9',max:'1',out:'0.6',path:[]},
  {asset:a.EURC,id:key(a.EURC),expected:'0.0004',max:'0.0005',out:'0.6',path:[a.USDC]},
 ]:kind==='single-eurc'?[{asset:a.EURC,id:key(a.EURC),expected:'0.004',max:'0.005',out:'1',path:[]}]:kind==='single'?[{asset:a.XLM,id:'native',expected:'0.8',max:'0.81',out:'1',path:[]}]:[
  {asset:a.EURC,id:key(a.EURC),expected:'0.004',max:'0.005',out:'0.3',path:[]},
  {asset:a.XLM,id:'native',expected:'0.35',max:'0.4',out:'0.7',path:[]},
 ];
 if(kind==='capped'){legs[0].expected='0.0019';legs[0].max='0.002'}
 const q={id,version:2,network:'testnet',buyer,merchant,sponsor:null,settlement:a.USDC,amount:'1.0000000',sequence:'10',expires,fee:'100',ledger:100,genesis:'synthetic-only',legs,preferences:{},liquidityDisclosure:'SYNTHETIC BROWSER FIXTURE. Not a live or executable price quote.'};
 if(kind==='xlm'){q.settlement=a.XLM;q.amount='1.2000000'}
 for(const leg of legs)for(const field of ['expected','max','out'])leg[field]=fmt(raw(leg[field]));
 const memo=createHash('sha256').update(paymentCommitment(q)).digest();
 const builder=new TransactionBuilder(new Account(buyer,'10'),{fee:'100',networkPassphrase:Networks.TESTNET,timebounds:{minTime:'0',maxTime:expires}});
 for(const leg of legs)builder.addOperation(Operation.pathPaymentStrictReceive({destination:merchant,sendAsset:sdk(leg.asset),sendMax:leg.max,destAsset:sdk(q.settlement),destAmount:leg.out,path:leg.path.map(sdk)}));
 const tx=builder.addMemo(Memo.hash(memo)).build();reviewPayment(q,tx,memo);q.xdr=tx.toXDR();q.hash=Buffer.from(tx.hash()).toString('hex');return q;
}
const preparation={network:'testnet',buyer,amount:'0.0010000',cap:'5.0000000',expected:'2.0000000',path:[],sequence:'10',fee:'100',expires:Math.floor(Date.now()/1000)+120};
const preparationTx=preparationTransaction(S,preparation,buyer);preparation.xdr=preparationTx.toXDR();preparation.id=Buffer.from(preparationTx.hash()).toString('hex');
console.log(JSON.stringify({buyer,merchant,id,token,preparation,preparationSignature:Buffer.from(syntheticBuyer.sign(preparationTx.hash())).toString('base64'),split:fixture('split'),capped:fixture('capped'),single:fixture('single'),singleEurc:fixture('single-eurc'),expired:fixture('expired'),xlm:fixture('xlm')}));
