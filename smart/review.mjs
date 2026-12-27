import { plan, price, raw, issuer } from "./planner.mjs";
import { paymentCommitment, reviewPayment } from '../payment/review.mjs';
import {validatePurchaseSnapshot} from './pricing.mjs';
export function requireThat(test, reason = "Unexpected payment details") {
  if (!test) throw Error(reason);
}
function isAsset(a, c, i) {
  return (
    a.code === c &&
    (c === "XLM" ? a.isNative() : a.issuer === (c === "USDC" ? issuer : i))
  );
}
export function commitment(o) {
  if(o.payment)return paymentCommitment(o.payment);
  return JSON.stringify([
    "Alio/sponsored/v3",
    issuer,
    o.pub.s,
    o.id,
    o.b,
    o.pub.v,
    o.pub.i,
    o.sku,
    o.digest,
    o.seq,
    o.expires,
    o.input.limit,
    o.route.legs,
    o.route.feeMax,
  ]);
}
export function review(o, tx, memo) {
  if(o.payment){
    validatePurchaseSnapshot(o);
    requireThat(o.b===o.payment.buyer&&o.pub.v===o.payment.merchant&&o.pub.s===o.payment.sponsor&&o.hash===o.payment.hash&&o.expires===o.payment.expires&&JSON.stringify(o.route.legs)===JSON.stringify(o.payment.legs),'Payment quote binding changed');
    return reviewPayment(o.payment,tx,memo);
  }
  requireThat(
    new Set([o.b, o.pub.s, o.pub.i, o.pub.v, o.pub.m, issuer]).size === 6,
  );
  requireThat((o.input.unit ?? 1) === (o.card?.unit ?? 1));
  if (o.card) requireThat(o.sku === o.card.sku && o.digest === o.card.digest);
  const q = plan(o.input),
    i = o.pub.i;
  requireThat(JSON.stringify(o.route) === JSON.stringify(q), "Quote changed");
  requireThat(
    tx.source === o.b && tx.sequence === (BigInt(o.seq) + 1n).toString(),
  );
  requireThat(
    tx.memo.type === "hash" &&
      Array.from(tx.memo.value).join() === Array.from(memo).join(),
    "Order mismatch",
  );
  requireThat(
    tx.timeBounds.maxTime === String(o.expires) &&
      tx.timeBounds.minTime === "0",
  );
  requireThat(
    BigInt(tx.fee) === raw(q.feeMax) && tx.operations.length === q.legs.length,
  );
  for (const [idx, op] of tx.operations.entries()) {
    const l = q.legs[idx];
    requireThat(
      op.destination === o.pub.v && !op.source,
      "Wrong destination or source",
    );
    if (l.code === "USDC") {
      requireThat(
        op.type === "payment" &&
          isAsset(op.asset, "USDC", i) &&
          op.amount === l.out,
      );
    } else {
      requireThat(
        op.type === "pathPaymentStrictReceive" &&
          isAsset(op.destAsset, "USDC", i) &&
          isAsset(op.sendAsset, l.code, i),
      );
      requireThat(
        op.sendMax === l.max && op.destAmount === l.out && op.path.length === 0,
      );
    }
  }
  requireThat(
    q.legs.reduce((acc, l) => acc + raw(l.out), 0n) ===
      raw(String(o.card?.unit ?? price)),
  );
}
export function reviewSetup(tx,b,pub){
 requireThat(tx.source===b&&b!==pub.s&&b!==pub.v&&tx.operations.length>=1&&tx.operations.length<=2,'Unexpected trustline setup');
 const allowed={USDC:issuer,EURC:'GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO'},seen=new Set();
 for(const op of tx.operations){requireThat(op.type==='changeTrust'&&!op.source&&allowed[op.line.code]===op.line.issuer&&op.limit==='1000.0000000'&&!seen.has(op.line.code),'Unexpected trustline setup');seen.add(op.line.code)}
 requireThat(BigInt(tx.fee)===100n*BigInt(tx.operations.length)&&Number(tx.timeBounds.maxTime)<=Date.now()/1000+125,'Unexpected setup fee or expiry');
}
