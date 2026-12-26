// Preview-only self-funding fixture. Build the same transaction independently
// in the browser and on the server. No supplied XDR or destination is accepted.
export const eurIssuer='GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO';
export const usdIssuer='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const eurKey='credit_alphanum4:EURC:'+eurIssuer;
export function setupTx(S,b,{sequence,expires,addUsd,addEur,buyEur}){
 if(!Number.isSafeInteger(expires)||expires<=Date.now()/1000||expires>Date.now()/1000+300)throw Error('Refresh the setup quote.');
 const tx=new S.TransactionBuilder(new S.Account(b,sequence),{fee:'100',networkPassphrase:S.Networks.TESTNET,timebounds:{minTime:0,maxTime:expires}});
 const usd=new S.Asset('USDC',usdIssuer),eur=new S.Asset('EURC',eurIssuer);
 if(addUsd)tx.addOperation(S.Operation.changeTrust({asset:usd,limit:'10'}));
 if(addEur)tx.addOperation(S.Operation.changeTrust({asset:eur,limit:'10'}));
 if(buyEur)tx.addOperation(S.Operation.pathPaymentStrictReceive({sendAsset:S.Asset.native(),sendMax:'0.015',destination:b,destAsset:eur,destAmount:'0.0000010',path:[usd]}));
 return tx.build();
}
