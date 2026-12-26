import test from "node:test";
import assert from "node:assert/strict";
import { plan, raw, available } from "./planner.mjs";
import { verify, inventory, decode, attach } from "./engine.mjs";
import { canClear } from "./recovery.mjs";
import { load } from "../network.mjs";
import { catalogue } from "../checkout.mjs";
const { o, r } = load("evidence/receipt.json");
const input = o.input;
test("All twenty bundle digests and sizes match", () => {
  assert.equal(new Set(catalogue.map((x) => x.sku)).size, 20);
  for (const item of catalogue)
    assert.equal(inventory(item).byteLength, item.bytes);
});
test("Signed setup, purchase result, seller and file", async () => {
  await import("./audit.mjs");
});
test("Buyer needs zero XLM", () => {
  assert.equal(raw(input.balances.XLM), 0n);
  assert.deepEqual(plan(input).legs, o.route.legs);
});
test("Limit below the remaining cost stops checkout", () => {
  assert.throws(() => plan({ ...input, limit: "0.3999999" }), /No affordable/);
});
test("Missing or inadequate exchange offer stops checkout", () => {
  for (const INK of [
    [],
    [{ amount: "0.3999999", n: 1, d: 1 }],
    [{ amount: "1", n: 1001, d: 1000 }],
  ]) {
    assert.throws(() => plan({ ...input, asks: { INK } }), /No affordable/);
  }
});
test("USDC alone requires no conversion", () => {
  const { legs } = plan({
    ...input,
    balances: { USDC: "1", INK: "0" },
    limit: "0",
    asks: {},
  });
  assert.deepEqual(legs, [
    { code: "USDC", max: "1.0000000", out: "1.0000000" },
  ]);
});
test("Same asset code with different issuer does not count", () => {
  const a = {
    subentry_count: 1,
    num_sponsored: 3,
    num_sponsoring: 0,
    balances: [
      {
        asset_code: "USDC",
        asset_issuer: o.pub.i,
        balance: "1",
        is_authorized: true,
        selling_liabilities: "0",
      },
    ],
  };
  assert.equal(raw(available(a, o.pub.i, 5000000).balances.USDC), 0n);
});
test("No download for altered order, seller, sponsor, or bundle", () => {
  for (const patch of [
    { sku: "emma" },
    { digest: "0".repeat(64) },
    { id: "wrong" },
    { pub: { ...o.pub, v: o.pub.m } },
    { pub: { ...o.pub, s: o.pub.v } },
    { outer: o.hash },
  ]) {
    assert.throws(() => verify({ ...o, ...patch }, r));
  }
});
test("Failure, changed fee, operation count or missing proof blocks delivery", () => {
  for (const patch of [
    { successful: false },
    { operation_count: 1 },
    { hash: o.hash },
    { fee_charged: "301" },
    { result_xdr: "" },
    { envelope_xdr: o.xdr },
  ])
    assert.throws(() => verify(o, { ...r, ...patch }));
});
test("Invalid buyer signature rejected", () => {
  assert.throws(() => attach(o.xdr, o.b, Buffer.alloc(64).toString("base64")));
});
test("Expiry alone cannot free a pending order for retry", () => {
  const tx = decode(r.envelope_xdr).innerTransaction;
  const ledger = {
    closed_at: new Date((o.expires + 10) * 1000).toISOString(),
    sequence: 10,
  };
  const account = { account_id: o.b, sequence: o.seq };
  assert(!canClear(tx, ledger, account, 9));
  assert(!canClear(tx, ledger, { ...account, sequence: tx.sequence }, 11));
  assert(canClear(tx, ledger, account, 10));
});
