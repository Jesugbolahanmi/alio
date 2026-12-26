import assert from "node:assert/strict";
import test from "node:test";
import { load } from "../network.mjs";
import { reloadly, api, item, validCard } from "../smart/reloadly.mjs";
import { pin } from "../smart/xreview.mjs";
import { proof } from "../smart/x402.mjs";
import { plan } from "../smart/planner.mjs";
const { services, b, pub } = load("evidence/services.json");
const fixture = {
  country: { isoName: "US" },
  productName: "Example",
  productId: 888,
  recipientCurrencyCode: "USD",
  denominationType: "FIXED",
  fixedRecipientDenominations: [10, 5, 20],
};
const c = item(fixture, "US");
function provider(mode) {
  let row,
    posts = 0;
  const client = reloadly(
    { RELOADLY_TEST_CLIENT_ID: "id", RELOADLY_TEST_CLIENT_SECRET: "test-only" },
    async (url, opts) => {
      const u = new URL(url);
      assert.equal(opts.redirect, "error");
      if (url == "https://auth.reloadly.com/oauth/token") {
        assert.equal(JSON.parse(opts.body).audience, api);
        return Response.json({ access_token: "test-token" });
      }
      assert.equal(u.origin, api);
      assert.equal(opts.headers.Authorization, "Bearer test-token");
      if (u.pathname === "/products")
        return Response.json({ content: [fixture], last: true });
      if (u.pathname === "/products/888")
        return Response.json({
          ...fixture,
          productName: mode === "stale" ? "Changed" : fixture.productName,
        });
      if (u.pathname === "/orders") {
        const body = JSON.parse(opts.body);
        assert.equal(body.recipientEmail, undefined);
        posts++;
        row = {
          customIdentifier: body.customIdentifier,
          transactionId: 12,
          status: "SUCCESSFUL",
          product: {
            productId: 888,
            quantity: 1,
            unitPrice: 5,
            currencyCode: "USD",
            countryCode: "US",
          },
        };
        if (mode === "lost" || mode === "unknown")
          throw Error("Dropped after acceptance");
        if (mode === "mismatch") row.product.unitPrice = 6;
        if (mode === "pending") row.status = "PENDING";
        return Response.json(row);
      }
      if (u.pathname === "/reports/transactions")
        return Response.json({ content: mode === "unknown" ? [] : [row] });
      if (u.pathname === "/orders/transactions/12/cards")
        return mode === "empty"
          ? Response.json([])
          : new Response(
              '[{"cardNumber":12345678901234567890,"pinCode":"0033"}]',
            );
      throw Error("Unknown URL");
    },
  );
  return { client, posts: () => posts };
}
test("Missing credentials cannot make any vendor request", async () => {
  const client = reloadly({}, () => assert.fail());
  assert(!client.enabled);
  assert.deepEqual(await client.list(), []);
  await assert.rejects(client.reserve(c, {}, () => {}));
});
test("Only matching USD cards within the demo range", () => {
  assert.equal(c.unit, 5);
  assert(validCard(c));
  assert(!validCard({ ...c, unit: 6 }));
  for (const patch of [
    { recipientCurrencyCode: "EUR" },
    { status: "INACTIVE" },
    { fixedRecipientDenominations: [50] },
    { country: { isoName: "GB" } },
  ])
    assert(!item({ ...fixture, ...patch }, "US"));
  assert.equal(
    item(
      {
        ...fixture,
        denominationType: "RANGE",
        minRecipientDenomination: 2.5,
        maxRecipientDenomination: 10,
      },
      "US",
    ).unit,
    3,
  );
});
test("Variable prices still honor credit caps", () => {
  const params = {
    unit: 5,
    fee: 100,
    balances: { USDC: "4.6", INK: "0.4" },
    asks: { INK: [{ amount: "1", n: 1, d: 1 }] },
    limit: "0.4",
  };
  assert.equal(plan(params).legs[1].out, "0.4000000");
  assert.throws(() => plan({ ...params, limit: "0.39" }));
});
test("Sandbox order and long card numbers survive recovery", async () => {
  const { client, posts } = provider("lost"),
    log = {};
  assert.deepEqual(await client.list(), [c]);
  await assert.rejects(client.reserve(c, log, () => {}));
  assert.equal(log[c.sku].status, "checking");
  const j = await client.reserve(c, log, () => {});
  assert.equal(j.number, "12345678901234567890");
  assert.equal(j.pin, "0033");
  await client.reserve(c, log, () => {});
  assert.equal(posts(), 1);
});
for (const mode of ["unknown", "pending", "mismatch", "stale", "empty"]) {
  test("No release for vendor result " + mode, async () => {
    const { client, posts } = provider(mode),
      log = {};
    await assert.rejects(client.reserve(c, log, () => {}));
    if (mode === "unknown")
      await assert.rejects(client.reserve(c, log, () => {}));
    assert.notEqual(log[c.sku]?.status, "ready");
    assert.equal(posts(), mode === "stale" ? 0 : 1);
  });
}
test("x402 rejects changed price, network, sponsorship, recipient or resource", () => {
  const { terms, kind } = services[1];
  for (const patch of [
    { amount: "500001" },
    { network: "stellar:pubnet" },
    { payTo: pub.s },
    { asset: pub.i },
    { extra: { areFeesSponsored: false } },
  ]) {
    assert.throws(() =>
      pin(
        { ...terms, accepts: [{ ...terms.accepts[0], ...patch }] },
        kind,
        pub,
      ),
    );
  }
  assert.throws(() =>
    pin({ ...terms, resource: { url: "https://example.invalid" } }, kind, pub),
  );
});
test("x402 rejects a receipt for another payer, amount or authorization", () => {
  const [a, x] = services,
    t = pin(x.terms, x.kind, pub);
  assert.throws(() => proof(x.r, pub.m, t, x.encoded));
  assert.throws(() => proof(x.r, b, { ...t, amount: "1" }, x.encoded));
  assert.throws(() => proof(x.r, b, t, a.encoded));
  assert.throws(() => proof({ ...x.r, successful: false }, b, t, x.encoded));
});
