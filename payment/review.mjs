import { raw } from '../smart/planner.mjs';

// Browser and server use the same explicit transaction review. No Node imports.
export function paymentCommitment(q) {
  const prefix=q.funding?['Alio/self-funding/v2',q.funding]:['Alio/checkout/v'+q.version];
  return JSON.stringify([...prefix,q.id,q.buyer,q.merchant,q.settlement,q.amount,q.sequence,q.expires,q.fee,q.sponsor,q.genesis,q.legs,...(q.purchase?[q.purchase]:[])]);
}
export function reviewPayment(q,tx,memo) {
  const check=(v)=>{if(!v)throw Error('Payment transaction differs from approved quote')};
  const matches=(sdk,a)=>a.type==='native'?sdk.isNative():!sdk.isNative()&&sdk.code===a.code&&sdk.issuer===a.issuer;
  check([1,2].includes(q.version)&&q.network==='testnet'&&tx.networkPassphrase==='Test SDF Network ; September 2015');
  check(tx.source===q.buyer&&tx.sequence===(BigInt(q.sequence)+1n).toString());
  check(tx.memo.type==='hash'&&Array.from(tx.memo.value).join()===Array.from(memo).join());
  check(tx.timeBounds.minTime==='0'&&tx.timeBounds.maxTime===String(q.expires));
  check(tx.operations.length===q.legs.length&&q.legs.length>0&&q.legs.length<=10&&BigInt(tx.fee)===BigInt(q.fee)*BigInt(q.legs.length));
  check(q.legs.reduce((sum,l)=>sum+raw(l.out),0n)===raw(q.amount));
  if(q.purchase)check(/^[a-z0-9-]+$/.test(q.purchase.sku)&&/^[a-f0-9]{64}$/.test(q.purchase.digest)&&raw(q.purchase.price)===raw(q.amount));
  if(q.funding){
    check(q.version===2&&q.buyer===q.merchant&&q.sponsor!==q.buyer);
    check(q.settlement.type==='credit_alphanum4'&&q.settlement.code==='USDC'&&
      q.settlement.issuer==='GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
    check(q.funding.orderId&&/^[a-f0-9]{64}$/.test(q.funding.fingerprint));
    check(raw(q.funding.initial)+raw(q.amount)===raw(q.funding.price));
    check(tx.operations.every(op=>op.type==='pathPaymentStrictReceive'));
  }else check(q.merchant!==q.buyer);
  const used=new Set();
  for(const [i,leg] of q.legs.entries()){
    check(!used.has(leg.id));used.add(leg.id);
    check(raw(leg.expected)>0n&&raw(leg.max)>=raw(leg.expected)&&raw(leg.out)>0n);
    if(q.version===2){
      const id=a=>a.type==='native'?'native':a.type+':'+a.code+':'+a.issuer;
      check(leg.id===id(leg.asset)&&!(q.preferences?.excluded||[]).includes(leg.id));
      if(q.preferences?.limits?.[leg.id]!==undefined)check(raw(leg.max)<=raw(q.preferences.limits[leg.id]));
      const path=leg.path||[],chain=[leg.asset,...path,q.settlement];
      check(path.length<=5);
      if(id(leg.asset)!==id(q.settlement))check(new Set(chain.map(id)).size===chain.length);
    }
    const op=tx.operations[i];check(!op.source&&op.destination===q.merchant);
    if(leg.asset.type===q.settlement.type&&leg.asset.code===q.settlement.code&&leg.asset.issuer===q.settlement.issuer)
      check(op.type==='payment'&&matches(op.asset,q.settlement)&&op.amount===leg.out&&leg.max===leg.out);
    else check(op.type==='pathPaymentStrictReceive'&&matches(op.sendAsset,leg.asset)&&matches(op.destAsset,q.settlement)&&op.sendMax===leg.max&&op.destAmount===leg.out&&op.path.length===(leg.path||[]).length&&op.path.every((a,j)=>matches(a,leg.path[j])));
  }
}
