# Alio Checkout — merchant integration guide

**Stellar Testnet · release 2.1 · executable-path-v2**

Alio lets a customer pay with their eligible wallet assets while your business receives an exact configured settlement asset and amount. Host your own storefront and backend; Alio handles the hosted wallet review, signed Stellar transaction, verification and payment events. Your backend owns the order, fulfilment and recovery.

**Try first:** [Alio Checkout](https://alio-sage.vercel.app/checkout) · [Fieldwork sample merchant](https://alio-fieldwork-sample.vercel.app/) · [Developer reference](https://alio-sage.vercel.app/developers). The live release is Testnet only; test tokens have no monetary value. Fieldwork is an Alio-operated separate application, not an independent commercial customer.

## Judge Demo and reproducibility

The submitted public site includes `/demo` and a homepage **Try the live demo** entry point. Open the [live Judge Demo](https://alio-sage.vercel.app/demo) or its [read-only proof gallery](https://alio-sage.vercel.app/demo#proofs). Bounded disposable-wallet EURC preparation is enabled; every conversion and purchase still requires explicit approval. See the [release verification](../evidence/judge-release/REPORT.md).

The primary example checks zero official USDC and eligible XLM/EURC source balances. Its merchant is still the existing, server-pinned **Alio Sandbox Studio**, receiving exactly **1 USDC**. The optional example receives **1.2 XLM** from USDC/EURC. It does not provision another merchant, modify the engine, seed liquidity, or permit new asset issuers. The fixed amount and destination come from the unchanged `demoCheckout` server action.

The browser retains an order UUID in session storage before creation. Retrying identical terms reuses the existing idempotency key. It carries only public identity, selected source caps and presentation mode to the hosted checkout; wallet session credentials are not copied to query strings or stored in that presentation context. Existing wallet ownership, signature, balance, settlement, attribution and delivery checks remain authoritative. A zero-USDC check is a point-in-time account observation, not a guarantee that no concurrent transfer can occur afterward.

A quote must actually contain both selected sources before the Judge Demo offers approval. If it uses one source, the UI can propose a **smaller** cap from that quote's estimated source debit; accepting that cap only requests another quote. It never submits a payment or guarantees another source has liquidity. Changing caps cannot raise the server's spendable balance or bypass signed send maxima.

Pending/uncertain payments offer status recovery with at most three automatic checks and no submission retry. After signature refusal, review another quote for the same order. Only a definitively failed or expired-unused payment may be retried through the existing backend. Delivery remains entitlement-protected; a redirect, gallery receipt or public hash grants no access. If the tab/session is lost, connect the same wallet and use Activity.

The read-only gallery distinguishes historical hosted USDC acceptance from an isolated XLM sandbox test. It links pinned sanitized source evidence, ledger operations and Testnet Stellar Explorer. Delivery SHA-256 and re-download results are application evidence, separate from blockchain settlement. Run `node scripts/verify-judge-proofs.mjs` for read-only public ledger rechecks; historical absolute before/after snapshots are not reconstructed from today's account balance.

See [verification, preview and remaining release gates](../evidence/judge-demo/REPORT.md). Faucet availability, public liquidity and upstream latency can prevent a three-minute live completion; the no-wallet proof path remains available without claiming new success.

## 1. Provision a Testnet merchant

Merchant accounts are provisioned by the Alio operator today; self-service merchant signup is not implemented. Prepare:

- Merchant ID (lowercase letters, digits, hyphens; 1–48 characters).
- Activated Stellar Testnet receiving account (public address, never a private key).
- Settlement asset: defaults to official Circle Testnet USDC. The engine permits only pinned XLM, USDC and EURC identities; other settlement configurations need operator provisioning. XLM and EURC were additionally verified on an isolated instance (see evidence below); hosted merchant configuration remains operator-only. Issued assets require an authorized receiving trustline with sufficient capacity; XLM does not.
- Random merchant API token, shared securely with the operator only as its SHA-256 hash.
- Public HTTPS webhook endpoint and random webhook secret. HTTPS receiver must resolve to a public IPv4 address; redirects are not followed.

Alio's **server-only** `ALIO_MERCHANTS` is a JSON array of merchant records, e.g.:

```json
[
  {
    "id": "your-business",
    "name": "Your business",
    "destination": "<TESTNET_PUBLIC_ADDRESS>",
    "settlement": {
      "type": "credit_alphanum4", "code": "USDC",
      "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
    },
    "tokenHash": "<SHA256_HEX_OF_RANDOM_MERCHANT_TOKEN>",
    "webhookURL": "https://merchant.example/alio-events",
    "webhookSecret": "<RANDOM_WEBHOOK_SECRET>"
  }
]
```

Your merchant server keeps the token, webhook secret, merchant destination and settlement identity in its own secret/config manager. Keep credentials out of client code and Git. A merchant cannot set a different destination or settlement asset by passing it in checkout creation.

Pinned settlement identities: `{"type":"native","code":"XLM"}`, USDC issuer `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5`, EURC issuer `GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO`; both issued assets use `type:"credit_alphanum4"`. XLM and EURC were separately verified on real Testnet using a local instance of the released code. The public hosted merchant sample remains USDC.

## 2. Create an order-specific hosted checkout

From your merchant **backend** (Node.js 18+), use the following helper to call Alio. Authenticate every request with `X-Alio-Merchant` and `Authorization: Bearer`. Persist your unique business order and the immutable amount before calling Alio.

```js
const origin = "https://alio-sage.vercel.app";
const base = origin + "/api/v1";
async function alio(path, { method = "GET", body, idempotencyKey } = {}) {
  const r = await fetch(base + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      "X-Alio-Merchant": process.env.ALIO_MERCHANT_ID,
      Authorization: "Bearer " + process.env.ALIO_MERCHANT_TOKEN,
      ...(idempotencyKey ? { "Idempotency-Key": idempotencyKey } : {})
    },
    ...(body !== undefined ? { body: JSON.stringify(body) } : {})
  });
  const result = await r.json();
  if (!r.ok) throw new Error(result.error || "Alio request failed");
  return result;
}

// Retrieve these values from your trusted order database, not from user input.
const order = { id: "order-1001", amount: "1.0000000" };
const created = await alio("/payment-intents", {
  method: "POST",
  idempotencyKey: order.id,
  body: { amount: order.amount, orderReference: order.id,
          description: "Digital resource" }
});
// Persist created.intent.id with your order (or recover it using the same key).
// Return HTTP 303 Location: created.checkoutURL to your authorized customer.
```

Example shape (placeholder values, not a real receipt):

```json
{
  "intent": {
    "id": "<PAYMENT_INTENT_UUID>",
    "merchantId": "your-business",
    "merchant": "<TESTNET_PUBLIC_ADDRESS>",
    "orderReference": "order-1001",
    "amount": "1.0000000",
    "settlement": {
      "type": "credit_alphanum4", "code": "USDC",
      "issuer": "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5"
    },
    "status": "CREATED", "fulfilment": "LOCKED"
  },
  "checkoutToken": "<PRIVATE_CHECKOUT_CAPABILITY>",
  "checkoutURL": "https://alio-sage.vercel.app/pay/<PAYMENT_INTENT_UUID>#<PRIVATE_CHECKOUT_CAPABILITY>"
}
```

The amount is a positive decimal string, at most seven fractional digits and at most 100 settlement units. Order reference and idempotency key are at most 120 characters (key min. 8), description at most 200. Retries with the same key and identical terms return the original intent; different terms are rejected. Store the intent ID; never log/share checkout URLs or tokens publicly. The hosted page handles the wallet review and signing; the buyer never transmits a private key. One quote binds exact receiving amount and per-source authorizations.

## 3. Verify settlement before delivery

`GET /payment-intents/:id/status` reconciles the original intent. `GET /payment-intents/:id/receipt` returns verified execution details when settled; otherwise it returns `{ "status": "..." }`. The receipt's `paymentId` is the quote ID, not the merchant's intent ID.

```js
const status = await alio("/payment-intents/" + intentId + "/status");
const receipt = await alio("/payment-intents/" + intentId + "/receipt");
const valid = status.id === intentId
  && status.merchantId === process.env.ALIO_MERCHANT_ID
  && status.orderReference === order.id
  && status.merchant === configuredDestination
  && sameDecimal(status.amount, order.amount)
  && sameAsset(status.settlement, configuredSettlement)
  && status.status === "SETTLED"
  && receipt.network === "testnet"
  && receipt.verified === true && receipt.settled === true
  && receipt.paymentId === status.quote?.id
  && receipt.merchant === configuredDestination
  && sameDecimal(receipt.amount, order.amount)
  && sameAsset(receipt.settlement, configuredSettlement)
  && receipt.hash === status.proof?.hash;
if (!valid) throw new Error("Do not fulfil: settlement not matched");

// Compare Stellar assets by type/code/issuer, not display symbol alone.
function sameAsset(a, b) {
  return a?.type === b?.type && a?.code === b?.code &&
         (a?.issuer || "") === (b?.issuer || "");
}
function sameDecimal(a, b) {
  const units = value => {
    if (typeof value !== "string" || !/^\d+(\.\d{1,7})?$/.test(value))
      throw new Error("Invalid amount");
    const [whole, frac = ""] = value.split(".");
    return BigInt(whole) * 10000000n + BigInt(frac.padEnd(7, "0"));
  };
  return units(a) === units(b);
}
```

Receipt includes `network, paymentId, buyer, merchant, settlement, amount, spent[], hash, innerHash, ledger, at, fee, feePayer, verified, settled`. Each spent row includes exact asset identity, actual spend `amount`, approved maximum and `delivered`; routed rows also include path/claims. Link the outer `hash` to `https://horizon-testnet.stellar.org/transactions/<hash>`. For strongest verification, independently decode the successful Testnet envelope and amounts as [Fieldwork does](https://github.com/Jesugbolahanmi/alio/blob/main/fieldwork/settlement.mjs). Browser success/redirect, an asset symbol, a public transaction ID alone or a webhook alone never authorizes a download.

## 4. Handle signed webhook delivery safely

Alio sends POST JSON events to the configured webhook endpoint:

- Headers `X-Alio-Event` (event UUID), `X-Alio-Timestamp` (Unix seconds), `X-Alio-Signature` (lowercase hex HMAC-SHA256).
- Signature input: `timestamp + "." + exact raw body` (do not reserialize JSON).
- Event fields: `id, version, type, merchantId, paymentId` (intent UUID), `orderReference, createdAt, amount, settlement, merchant`; settled/fulfilled events can contain `receipt`.
- Types: `payment.created`, `payment.submitted`, `payment.settled`, `payment.failed`, `payment.expired`, `fulfilment.completed`, `fulfilment.failed`.

```js
import { createHmac, timingSafeEqual } from "node:crypto";
function verifyAlioEvent(rawBody, headers) {
  const t = headers["x-alio-timestamp"];
  const sig = headers["x-alio-signature"];
  if (!/^\d+$/.test(t || "") || Math.abs(Date.now()/1000 - Number(t)) > 300)
    throw new Error("Stale notification");
  const expected = createHmac("sha256", process.env.ALIO_MERCHANT_WEBHOOK_SECRET)
    .update(t + ".").update(rawBody).digest();
  if (!/^[0-9a-f]{64}$/.test(sig || "") ||
      !timingSafeEqual(expected, Buffer.from(sig, "hex")))
    throw new Error("Invalid signature");
  const event = JSON.parse(rawBody.toString("utf8"));
  if (event.id !== headers["x-alio-event"] ||
      event.merchantId !== process.env.ALIO_MERCHANT_ID || event.version !== 1)
    throw new Error("Unexpected event");
  return event;
}
```

Store events using a durable UNIQUE event-ID constraint; repeat delivery must not repeat the business entitlement. Check the event's `paymentId`, order reference and amount against your saved order. On `payment.settled`, call the status and receipt checks in step 3. Grant access **exactly once** in durable storage; save a stable fulfilment reference and call:

```js
await alio("/payment-intents/" + intentId + "/fulfil", {
  method: "POST", body: { reference: "delivery-order-1001" }
});
```

Retry the same fulfilment reference if acknowledgement fails, never a new charge. Only acknowledge 2xx after durably recording the event; make the processing and access grant independently recoverable if the worker or merchant crashes. Do not let late created/submitted events overwrite a settled order. Fieldwork additionally requires verified notification and fulfilment before its protected download.

## 5. Reconciliation and recovery

| Intent status | Your next action |
|---|---|
| CREATED / QUOTED | Resume the original checkout; do not create a duplicate intent. |
| SUBMITTED / RECOVERY_REQUIRED | Reconcile the same intent; payment outcome is uncertain. |
| SETTLED | Verify the receipt. Deliver only when authorized and verified. |
| FAILED / EXPIRED | Alio established terminal failure/expiry; request a new quote on the same intent only if the customer wants to retry. |
| CANCELLED | Unsubmitted intent was cancelled. A new deliberate order is needed. |

Merchant endpoints (bearer authentication required, path prefix `/api/v1`):

| Method | Path | Purpose/body |
|---|---|---|
| POST | /payment-intents | Immutable order; Idempotency-Key header |
| GET | /payment-intents/:id/status | Reconcile, retrieve public intent |
| GET | /payment-intents/:id/receipt | Verified receipt or status |
| POST | /payment-intents/:id/quote | Custom UI only: `{buyer, preferences?}`, returns quote and unsigned `xdr` |
| POST | /payment-intents/:id/submit | Custom UI only: `{signedXdr}`; verify, journal, fee-bump, submit |
| POST | /payment-intents/:id/cancel | `{}`; cancel only a permitted unsubmitted intent |
| POST | /payment-intents/:id/notify | `{}`; attempt due notifications |
| POST | /payment-intents/:id/fulfil | `{reference}`; acknowledge verified delivery |
| GET | /events | `{events: [...]}`, scoped event statuses |
| POST | /events/:eventId/redeliver | Requeue and dispatch the original event; result `{deliveries:[...]}` |

For custom UI, preference keys are exact asset keys (`native` or `type:code:issuer`); supported fields `excluded`, `order` and decimal-string `limits`. Review all source maximums, expiry and actual transaction contents before the customer signs. Most partners should use the hosted checkout instead.

Outbox retries are persisted with exponential delay and a six-attempt budget; signed submission attempts delivery immediately, and the authenticated daily Vercel worker is a backup, not a continuous queue. Use the stored event ID to redeliver even after exhaustion, when the receiver is ready. Never resubmit a payment to fix a webhook. Current validation/auth errors use HTTP 409 and JSON `{error:"..."}`; unknown paths 404 and unsupported methods 405. Merchant intent routes have a 60-request/60-second limit; use bounded polling, not a tight loop.

## 6. Try the implemented sample, then integrate

- Read the existing [merchant API reference](https://github.com/Jesugbolahanmi/alio/blob/main/docs/API_REFERENCE.md), [merchant documentation](MERCHANT_INTEGRATION.md) and the current [Fieldwork implementation](https://github.com/Jesugbolahanmi/alio/tree/main/fieldwork).
- After provisioning, run the repository's local historical example from an installed checkout: `node examples/merchant.mjs`. It listens on `http://127.0.0.1:4320`. Set **`ALIO_API_ORIGIN`**, **`ALIO_MERCHANT_ID`**, **`ALIO_MERCHANT_TOKEN`**, **`ALIO_MERCHANT_WEBHOOK_SECRET`** server-side. Expose an operator-approved public HTTPS `/events` receiver or use the deployed Fieldwork source as the stronger reference. Do not reuse the hosted sample's private credentials.
- Fieldwork's public [order/recovery page](https://alio-fieldwork-sample.vercel.app/order) demonstrates preservation of paid orders. The recorded controlled-hosted sample actually settled **0.03 Testnet USDC** in [ledger 6458105](https://horizon-testnet.stellar.org/transactions/e3dc3bc695b9c13c30f112945ed3e7ed9ecf46031517386253f09f07459c9b34), then verified a signed event and delivered a guide. [Recovery evidence](https://github.com/Jesugbolahanmi/alio/blob/main/evidence/fieldwork-recovery/REPORT.md).
- The separate multi-asset acceptance run settled **1.00 USDC** from zero initial USDC using EURC and XLM in [ledger 6482805](https://horizon-testnet.stellar.org/transactions/868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c). These are distinct controlled Testnet tests.

## 7. Alternative settlement acceptance — Dec 28, 2026

The released commit `c578619b587256e12306f5e27f0194a0b2558086` was run in an isolated local merchant API instance with newly generated disposable Stellar Testnet buyer, recipient and fee sponsor. Two independent merchant IDs configured XLM or the pinned Circle EURC as the settlement asset. No production credentials, real funds, new offers or seeded pools were used. USDC was only an intermediate route asset in the conversions; the buyer began both payments with zero USDC.

| Merchant requested | Sources spent | Exact merchant credit | Verified ledger |
|---|---|---|---|
| XLM | 0.0500000 XLM + 0.0004728 EURC | 0.0600000 XLM | [6484733](https://horizon-testnet.stellar.org/transactions/76289f1e9ea0065465b022b8b35b8b13e7255e94a640723265cfaeedb0cbb419) |
| EURC | 0.0010000 EURC + 0.0531834 XLM | 0.0050000 EURC | [6484736](https://horizon-testnet.stellar.org/transactions/9026fe2f3588af984b0d4a52c654e18ee8a6e5298a430707df0f2fb15eccc7dc) |

Each transaction contained one direct settlement-asset payment and one path-payment strict-receive conversion. Verified exact ledger operations, account balances, merchant API receipt, identical duplicate-submit hash, and separate fulfilment acknowledgement. XLM recipient balance rose from 9999.9999800 to 10000.0599800; EURC recipient balance rose from 0.0000000 to 0.0050000. An initial USDC-to-XLM quote was correctly rejected because returned paths required non-allowlisted intermediate assets; therefore support is route- and liquidity-dependent, not a universal conversion guarantee. These are local merchant API acceptance tests with real Testnet ledger settlement, not a new hosted commercial merchant demo. [Sanitized receipt and operation evidence](../evidence/live-multiasset/non-usdc-2026-12-28.json).

**Production boundary:** no Mainnet settlement claim, no guarantee of routes or prices, no self-service merchant registration, and generic return-URL registration is not implemented. The hosted merchant demonstration proves USDC settlement and recovery, not independent real-money commerce. Non-USDC settlement is independently verified on-chain through the released code running locally; hosted non-USDC merchant provisioning and delivery are not yet deployed or verified. Do not wait for a UI redirect before reconciling an approved payment.


## Judge preparation and recovery

The guided `/demo` uses the same hosted checkout and settlement verifier. Disposable-wallet preparation is a separate, explicitly approved self-conversion, not merchant settlement. It requires an opt-in operator configuration; hosted mode requires encrypted PostgreSQL persistence. See [setup and release gates](TESTNET_SETUP.md#judge-demo-wallet-preparation-isolated-branch). A preparation or payment with an uncertain outcome must be reconciled before another approval. Tabs reuse a shared Judge order reference; browser state alone never authorizes delivery.
