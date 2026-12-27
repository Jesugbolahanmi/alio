// Read-only historical setup verification. Never authorizes a new setup.
import {raw,issuer} from '../../smart/planner.mjs';
const requireThat=(v,m='Invalid historical setup')=>{if(!v)throw Error(m)};
const isAsset=(a,c,i)=>a.code===c&&(c==='XLM'?a.isNative():a.issuer===(c==='USDC'?issuer:i));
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
