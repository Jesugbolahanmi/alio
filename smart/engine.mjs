import { validCard } from "./reloadly.mjs";
import {
  Account,
  Memo,
  Networks,
  Operation,
  TransactionBuilder,
  Keypair,
  xdr,
  StrKey,
  Asset,
} from "@stellar/stellar-sdk";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import { host, get, account, hash, txId } from "../network.mjs";
import { catalogue } from "../checkout.mjs";
import { available, capacity, price, plan, raw, fmt } from "./planner.mjs";
import { assets, books } from "./market.mjs";
import { commitment, review, requireThat } from "./review.mjs";
import { createQuote, buildPayment, preflightPayment, verifySettlement } from '../payment/engine.mjs';
import { policy, USDC, key } from '../payment/assets.mjs';
import {productData} from './products.mjs';
import {productPrice,validatePurchaseSnapshot} from './pricing.mjs';
const now = () => Math.floor(Date.now() / 1000);
export function inventory(o) {
  if (o.card) {
    requireThat(
      validCard(o.card) && o.card.sku === o.sku && o.card.digest === o.digest,
      "Card mismatch",
    );
    return null;
  }
  const p = catalogue.find((x) => x.sku === o.sku);
  requireThat(p && o.digest === p.digest, "Wrong bundle");
  const data = productData(p.sku);
  requireThat(hash(data) === p.digest, "Bundle not available");
  return data;
}
export function assembleQuote(o) {
  if(o.payment)return buildPayment(o.payment);
  const t = new TransactionBuilder(new Account(o.b, o.seq), {
    fee: String(o.input.fee),
    networkPassphrase: Networks.TESTNET,
    timebounds: { minTime: 0, maxTime: o.expires },
  });
  const a = assets(o.pub.i);
  for (const l of o.route.legs) {
    const dest = o.pub.v;
    t.addOperation(
      l.code === "USDC"
        ? Operation.payment({ asset: a.USDC, amount: l.out, destination: dest })
        : Operation.pathPaymentStrictReceive({
            sendAsset: a[l.code],
            sendMax: l.max,
            destination: dest,
            destAsset: a.USDC,
            destAmount: l.out,
            path: [],
          }),
    );
  }
  t.addMemo(Memo.hash(Buffer.from(hash(commitment(o)), "hex")));
  return t.build();
}
export async function quote(pub, b, sku, limit, card, preferences = {}, mode = 'demo') {
  const p = card || catalogue.find((x) => x.sku === sku);
  requireThat(p, "Unknown product");
  if (card) inventory({ card, sku, digest: card.digest });
  else inventory(p);
  if(!card){
    const ink={type:'credit_alphanum4',code:'INK',issuer:pub.i};
    const price=productPrice(p),purchase={sku:p.sku,digest:p.digest,price};
    const payment=await createQuote({buyer:b,merchant:pub.v,settlement:USDC,total:price,purchase,sponsor:pub.s,approved:policy(pub.i),
      // Only controlled INK retains exact pricing in demo mode. Live-market
      // assets need the normal bounded tolerance even in a disposable wallet.
      preferences:{...preferences,limits:{...preferences.limits,[key(ink)]:limit}},slippageBps:50,exactSources:mode==='demo'?[key(ink)]:[]});
    return {id:payment.id,pub,b,sku,price,digest:p.digest,seq:payment.sequence,expires:payment.expires,ledger:payment.ledger,
      input:{limit,balances:Object.fromEntries(payment.assets.filter(a=>a.asset.code).map(a=>[a.asset.code,a.spendable||'0'])),preferences},
      route:{legs:payment.legs,feeMax:fmt(BigInt(payment.fee)*BigInt(payment.legs.length))},payment,hash:payment.hash,xdr:payment.xdr};
  }
  const [a, seller, asks, ledgers] = await Promise.all([
    account(b),
    account(pub.v),
    books(pub.i),
    get(host + "/ledgers?order=desc&limit=1"),
  ]);
  const ledger = ledgers._embedded.records[0];
  requireThat(
    Math.abs(Date.parse(ledger.closed_at) - Date.now()) < 45000,
    "Testnet data too old. Try again.",
  );
  requireThat(
    a.account_id === b &&
      seller.account_id === pub.v &&
      !Object.values(pub).includes(b),
  );
  requireThat(
    capacity(seller, pub.i) >= raw(String(card?.unit ?? price)),
    "Seller cannot receive the full amount",
  );
  const fee = 100;
  const input = {
    unit: card?.unit ?? 1,
    ...available(a, pub.i, ledger.base_reserve_in_stroops),
    asks,
    fee,
    limit,
  };
  const o = {
    id: randomUUID(),
    ...(card ? { card } : {}),
    pub,
    b,
    sku,
    digest: p.digest,
    seq: a.sequence,
    expires: now() + 90,
    ledger: ledger.sequence,
    input,
    route: plan(input),
  };
  const tx = assembleQuote(o);
  o.hash = txId(tx);
  o.xdr = tx.toXDR();
  review(
    o,
    TransactionBuilder.fromXDR(o.xdr, Networks.TESTNET),
    Buffer.from(hash(commitment(o)), "hex"),
  );
  return o;
}
export function decode(xdr) {
  return TransactionBuilder.fromXDR(xdr, Networks.TESTNET);
}
export function verify(o, r, success = true, checkInventory = true) {
  if(o.payment){validatePurchaseSnapshot(o);verifySettlement({...o.payment,outer:o.outer},r,{successful:success});return checkInventory?inventory(o):null}
  const outer = decode(r.envelope_xdr),
    tx = outer.innerTransaction;
  requireThat(
    tx &&
      outer.feeSource === o.pub.s &&
      outer.signatures.length === 1 &&
      Keypair.fromPublicKey(o.pub.s).verify(
        outer.hash(),
        outer.signatures[0].signature.value,
      ),
    "Invalid sponsor",
  );
  requireThat(
    BigInt(outer.fee) === BigInt(o.route.legs.length + 1) * 1000000n &&
      BigInt(r.fee_charged) >= 0n,
    "Invalid fee bid",
  );
  requireThat(o.xdr === assembleQuote(o).toXDR(), "Quote encoding mismatch");
  requireThat(
    r.successful === success &&
      o.outer === r.hash &&
      txId(outer) === o.outer &&
      o.hash === txId(tx) &&
      txId(assembleQuote(o)) === o.hash,
    "Receipt mismatch",
  );
  requireThat(
    r.operation_count === o.route.legs.length &&
      BigInt(r.fee_charged) <= BigInt(outer.fee),
    "Fee or operation mismatch",
  );
  requireThat(
    tx.signatures.length === 1 &&
      Keypair.fromPublicKey(o.b).verify(
        tx.hash(),
        tx.signatures[0].signature.value,
      ),
    "Buyer did not sign",
  );
  review(o, tx, Buffer.from(hash(commitment(o)), "hex"));
  if (success) amounts(o, r);
  return checkInventory?inventory(o):null;
}
export function attach(xdr, b, signature) {
  const tx = decode(xdr);
  const sig = Buffer.from(signature, "base64");
  requireThat(
    sig.length === 64 && Keypair.fromPublicKey(b).verify(tx.hash(), sig),
    "Invalid signature",
  );
  tx.addSignature(b, signature);
  return tx;
}
export const receipt = ({
  hash,
  successful,
  ledger,
  created_at,
  fee_charged,
  envelope_xdr,
  operation_count,
  result_xdr,
}) => ({
  hash,
  successful,
  ledger,
  created_at,
  fee_charged,
  envelope_xdr,
  operation_count,
  result_xdr,
});

// Re-read the book before sending a signed purchase. Never recompute a
// new debit silently. Stellar still enforces each cap after this check.
export async function preflight(o) {
  if(o.payment)return preflightPayment(o.payment,policy(o.pub.i));
  const { pub, b, input } = o;
  const [a, seller, asks, ledgers] = await Promise.all([
    account(b),
    account(pub.v),
    books(pub.i),
    get(host + "/ledgers?order=desc&limit=1"),
  ]);
  const l = ledgers._embedded.records[0];
  requireThat(
    Math.abs(Date.now() - Date.parse(l.closed_at)) < 45000 &&
      o.expires > now() + 3,
    "Quote expired or network behind. Request a fresh quote.",
  );
  requireThat(
    a.sequence === o.seq &&
      capacity(seller, pub.i) >= raw(String(o.card?.unit ?? price)),
    "Account changed. Request a fresh quote.",
  );
  const funds = available(a, pub.i, l.base_reserve_in_stroops);
  const next = plan({ ...input, ...funds, asks });
  requireThat(
    JSON.stringify(next.legs) === JSON.stringify(o.route.legs),
    "Offers changed. Nothing submitted. Review a new split.",
  );
  return { ...funds, asks };
}

export function amounts(o, r) {
  if(o.payment){const proof=verifySettlement({...o.payment,outer:o.outer},r);return Object.fromEntries(proof.spent.map(s=>[proof.spent.filter(x=>x.asset.code===s.asset.code).length>1?s.asset.code+':'+s.asset.issuer:s.asset.code,s.amount]))}
  const res = xdr.TransactionResult.fromXDR(r.result_xdr, "base64");
  requireThat(
    res.result.type === "txFeeBumpInnerSuccess" &&
      res.feeCharged === BigInt(r.fee_charged),
    "Result mismatch",
  );
  const pair = res.result.innerResultPair;
  requireThat(
    Buffer.from(pair.transactionHash.value).toString("hex") === o.hash &&
      pair.result.result.type === "txSuccess" &&
      pair.result.feeCharged === 0n,
    "Inner payment mismatch",
  );
  const rows = pair.result.result.results;
  requireThat(rows.length === o.route.legs.length);
  const spent = {};
  for (const [idx, l] of o.route.legs.entries()) {
    const result = rows[idx].tr;
    if (l.code === "USDC") {
      requireThat(result.paymentResult.type === "paymentSuccess");
      spent.USDC = l.out;
      continue;
    }
    const { last, offers } = result.pathPaymentStrictReceiveResult.success;
    const dest = StrKey.encodeEd25519PublicKey(last.destination.ed25519.value);
    requireThat(
      dest === o.pub.v &&
        last.amount === raw(l.out) &&
        Asset.fromOperation(last.asset).equals(assets(o.pub.i).USDC),
    );
    let total = 0n,
      sold = 0n;
    for (const atom of offers) {
      const trade = atom.orderBook || atom.liquidityPool || atom.v0;
      requireThat(
        trade &&
          Asset.fromOperation(trade.assetBought).equals(
            assets(o.pub.i)[l.code],
          ),
      );
      requireThat(
        Asset.fromOperation(trade.assetSold).equals(assets(o.pub.i).USDC),
      );
      sold += trade.amountSold;
      total += trade.amountBought;
    }
    requireThat(
      sold === raw(l.out) && total > 0n && total <= raw(l.max),
      "Actual spend exceeded approved cap",
    );
    spent[l.code] = fmt(total);
  }
  return spent;
}
