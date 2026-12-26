import {TransactionBuilder,Networks} from '@stellar/stellar-sdk';
const check=(v,m)=>{if(!v)throw Error(m)};
const units=n=>{check(/^\d+(?:\.\d{1,7})?$/.test(n),'Invalid settlement amount');const [a,b='']=n.split('.');return BigInt(a)*10000000n+BigInt(b.padEnd(7,'0'))};
export function verifyMerchantEnvelope(record,proof,destination){
 check(record.successful&&record.hash===proof.hash,'Testnet settlement unsuccessful');
 const outer=TransactionBuilder.fromXDR(record.envelope_xdr,Networks.TESTNET),tx=outer.innerTransaction||outer;
 check(Buffer.from(outer.hash()).toString('hex')===record.hash&&tx.source===proof.buyer,'Transaction identity mismatch');
 let received=0n;
 for(const op of tx.operations){
  if(op.destination!==destination)continue;
  const asset=op.type==='payment'?op.asset:op.type==='pathPaymentStrictReceive'?op.destAsset:null;
  if(asset?.code==='USDC'&&asset?.issuer==='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5')received+=units(op.amount||op.destAmount);
 }
 check(received===units('0.03'),'Merchant did not receive the exact agreed Testnet USDC');
 return true;
}
