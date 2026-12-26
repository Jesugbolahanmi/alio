// Test process only. Intercept both vendor origins. Never send fixtures upstream.
import assert from "node:assert/strict";
const products = [
  {
    productId: 977,
    productName: "Fixture voucher",
    country: { isoName: "US" },
    recipientCurrencyCode: "USD",
    denominationType: "FIXED",
    fixedRecipientDenominations: [5],
  },
];
const orig = globalThis.fetch;
let order;
process.env.RELOADLY_TEST_CLIENT_ID = "fake-id";
process.env.RELOADLY_TEST_CLIENT_SECRET = "fake-secret";
process.env.RELOADLY_COUNTRY = "US";
globalThis.fetch = async (url, opts) => {
  const u = new URL(url.url || url);
  if (!u.hostname.endsWith("reloadly.com")) return orig(url, opts);
  if (u.hostname === "auth.reloadly.com")
    return Response.json({ access_token: "fixture-token" });
  assert.equal(u.hostname, "giftcards-sandbox.reloadly.com");
  assert.equal(opts.headers.Authorization, "Bearer fixture-token");
  if (u.pathname === "/products")
    return Response.json({ content: products, last: true });
  if (u.pathname === "/products/977") return Response.json(products[0]);
  if (u.pathname === "/orders") {
    assert(!order);
    const data = JSON.parse(opts.body);
    assert.equal(data.unitPrice, 5);
    assert.equal(data.productId, 977);
    assert.equal(data.quantity, 1);
    assert(!data.recipientEmail);
    order = {
      transactionId: 777,
      customIdentifier: data.customIdentifier,
      status: "SUCCESSFUL",
      product: {
        productId: 977,
        countryCode: "US",
        quantity: 1,
        unitPrice: 5,
        currencyCode: "USD",
      },
    };
    console.log(
      "SIMULATION. Vendor accepted the order, then the connection dropped.",
    );
    throw Error("Simulated timeout");
  }
  if (
    u.pathname === "/reports/transactions" &&
    u.searchParams.get("customIdentifier") === order.customIdentifier
  )
    return Response.json({ content: [order] });
  if (u.pathname === "/orders/transactions/777/cards")
    return Response.json([{ cardNumber: "SIMULATED-ONLY", pinCode: "0987" }]);
  throw Error("Unexpected request");
};
