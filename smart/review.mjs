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
export function reviewSetup(tx, b, pub) {
  const [begin, create, usd, ink, end, fund, grant] = tx.operations;
  requireThat(new Set([b, pub.s, pub.v, pub.m, pub.i, issuer]).size === 6);
  requireThat(
    tx.operations.length === 7 &&
      tx.source === pub.s &&
      begin.type === "beginSponsoringFutureReserves" &&
      !begin.source &&
      begin.sponsoredId === b,
  );
  requireThat(
    create.type === "createAccount" &&
      create.destination === b &&
      !create.source &&
      raw(create.startingBalance) === 0n,
  );
  for (const [line, c] of [
    [usd, "USDC"],
    [ink, "INK"],
  ])
    requireThat(
      line.source === b &&
        line.type === "changeTrust" &&
        raw(line.limit) === raw("20") &&
        isAsset(line.line, c, pub.i),
    );
  requireThat(end.type === "endSponsoringFutureReserves" && end.source === b);
  requireThat(
    !fund.source &&
      fund.type === "pathPaymentStrictReceive" &&
      fund.sendAsset.isNative() &&
      raw(fund.sendMax) === raw("12") &&
      !fund.path.length &&
      fund.destination === b &&
      isAsset(fund.destAsset, "USDC", pub.i) &&
      raw(fund.destAmount) === raw("0.6"),
  );
  requireThat(
    grant.source === pub.i &&
      grant.type === "payment" &&
      grant.destination === b &&
      isAsset(grant.asset, "INK", pub.i) &&
      raw(grant.amount) === raw("0.4"),
  );
}
