import { readState, writeState, locked, durable } from './storage.mjs';
import { issuer as usdIssuer } from "./planner.mjs";
import { existsSync, mkdirSync } from "node:fs";
import {
  Asset,
  Keypair,
  Operation,
  TransactionBuilder,
  Networks,
  Account,
} from "@stellar/stellar-sdk";
import {
  account,
  host,
  network,
  submit,
  save,
  load,
  get,
  txId,
} from "../network.mjs";
import assert from "node:assert/strict";
export const assets = (i) => ({
  USDC: new Asset("USDC", usdIssuer),
  INK: new Asset("INK", i),
  XLM: Asset.native(),
});
export const encode = (a) =>
  a.isNative() ? "native" : a.code + ":" + a.issuer;
export function build(a, ops, fee = 1000000) {
  const tb = new TransactionBuilder(new Account(a.account_id, a.sequence), {
    fee: String(fee),
    networkPassphrase: Networks.TESTNET,
  });
  for (const op of ops) tb.addOperation(op);
  return tb.setTimeout(120).build();
}
export async function lookup(path) {
  const r = await fetch(host + path, { signal: AbortSignal.timeout(12500) });
  if (r.status === 404) return null;
  if (!r.ok) throw Error("Horizon unavailable " + r.status);
  return r.json();
}
export async function market(dir) {

  const file = dir + "/keys.json";
  if (!await readState(file))
    await writeState(
      file,
      Array.from({ length: 4 }, () => Keypair.random().secret()),
    );
  const [sponsor, issuer, maker, seller] = (await readState(file)).map((k) =>
    Keypair.fromSecret(k),
  );
  const [s, i, m, v] = [sponsor, issuer, maker, seller].map((k) =>
    k.publicKey(),
  );
  const a = assets(i),
    pub = { s, i, m, v };
  await network();
  if (!(await lookup("/accounts/" + s))) {
    const r = await fetch("https://friendbot.stellar.org/?addr=" + s, {
      signal: AbortSignal.timeout(65000),
    });
    if (!r.ok && !(await lookup("/accounts/" + s)))
      throw Error("Testnet faucet unavailable. Try again later.");
  }
  if (!(await lookup("/accounts/" + v))) {
    const ops = [i, m, v].map((destination) =>
      Operation.createAccount({ destination, startingBalance: "20" }),
    );
    for (const [source, asset] of [
      [m, a.USDC],
      [m, a.INK],
      [v, a.USDC],
    ])
      ops.push(Operation.changeTrust({ source, asset, limit: "100000" }));

    ops.push(
      fund(a, m, "5", "100"),
      Operation.manageSellOffer({
        source: m,
        selling: a.USDC,
        buying: a.INK,
        amount: "5",
        price: "1",
        offerId: "0",
      }),
    );
    const tx = build(await account(s), ops);
    tx.sign(sponsor, maker, seller);
    await writeState(dir + "/market.json", { ...pub, hash: txId(tx) });
    await submit(tx);
  }
  assert.equal((await readState(dir + "/market.json")).i, i);
  return { sponsor, issuer, maker, pub, dir };
}
export async function welcome(ctx, b) {
  const {
      sponsor,
      issuer,
      pub: { s, i },
    } = ctx,
    a = assets(i);
  assert(!Object.values(ctx.pub).includes(b));

  const ops = [
    Operation.beginSponsoringFutureReserves({ sponsoredId: b }),
    Operation.createAccount({ destination: b, startingBalance: "0" }),
    ...[a.USDC, a.INK].map((asset) =>
      Operation.changeTrust({ source: b, asset, limit: "20" }),
    ),
    Operation.endSponsoringFutureReserves({ source: b }),
    fund(a, b, "0.6", "12"),
    Operation.payment({
      source: i,
      destination: b,
      asset: a.INK,
      amount: "0.4",
    }),
  ];
  const tx = build(await account(s), ops);
  tx.sign(sponsor, issuer);
  return tx;
}
function fund(a, destination, destAmount, sendMax) {
  return Operation.pathPaymentStrictReceive({
    destination,
    sendAsset: a.XLM,
    sendMax,
    destAsset: a.USDC,
    destAmount,
    path: [],
  });
}
export async function books(i) {
  const params = new URLSearchParams({
    selling_asset_type: "credit_alphanum4",
    selling_asset_code: "USDC",
    selling_asset_issuer: usdIssuer,
    buying_asset_type: "credit_alphanum4",
    buying_asset_code: "INK",
    buying_asset_issuer: i,
    limit: "200",
  });
  const asks = (await get(host + "/order_book?" + params)).asks;
  return {
    INK: asks.map(({ amount, price_r }) => ({
      amount,
      n: price_r.n,
      d: price_r.d,
    })),
  };
}

// Explicit once-per-browser test grant. Never debit a buyer for funding.
export async function grant(ctx, b) {
  const tx = build(await account(ctx.pub.s), [
    fund(assets(ctx.pub.i), b, "10", "100"),
  ]);
  tx.sign(ctx.sponsor);
  return tx;
}
