# Merchant integration

Start with the [complete integration guide](INTEGRATION_GUIDE.md) for provisioning, copyable checkout creation, receipt verification, signed webhook handling, recovery and dated USDC/XLM/EURC acceptance evidence.

Configure `ALIO_MERCHANTS` server-side as described in `.env.example`. Use a distinct funded Testnet destination with an authorized trustline for the settlement asset. A merchant API token should be random and kept on the merchant's server; Alio stores its SHA-256 hash in configuration. Each request supplies `X-Alio-Merchant: <id>` and `Authorization: Bearer <token>`. Browser clients never receive this API token.

Create a checkout:

```http
POST /api/v1/payment-intents
Content-Type: application/json
X-Alio-Merchant: example
Authorization: Bearer YOUR_SERVER_TOKEN
Idempotency-Key: merchant-order-1001

{"amount":"1.0000000","orderReference":"1001","description":"Your existing digital resource"}
```

Return `checkoutURL` to the customer. It opens `/pay/:paymentId` with an opaque access capability in the fragment. Legacy `/checkout#id/token` links redirect compatibly. The page supports Varial (formerly Freighter; the UI button still says Freighter) or the existing disposable wallet saved by Alio Store. Creating a disposable wallet uses Friendbot XLM and official USDC/EURC trustlines, not funded token balances. Quotes and signing use the same engine as store purchases. Checkout capabilities grant limited access to that order, so treat the full URL as private.

Endpoints under `/api/v1/payment-intents/:id`:

| Method/path | Purpose |
| --- | --- |
| GET `/status` | Reconcile and retrieve the order |
| POST `/quote` | Body: `buyer`, optional `preferences`; returns unsigned quote/XDR |
| POST `/submit` | Body: buyer-approved `signedXdr`; journals then submits |
| POST `/cancel` | Cancels only an unsubmitted intent |
| GET `/receipt` | Independently verified settlement receipt |
| POST `/notify` | Attempts a due, durable signed notification |
| POST `/fulfil` | Body: `reference`; idempotent acknowledgement after settlement |

Intent reads are merchant-isolated. Repeating create with identical terms and the same idempotency key returns the same intent. Changed terms with that key are rejected. Submitted payments cannot be cancelled or requoted until reconciliation proves their outcome. No redirect callback grants entitlement.

Webhook configuration uses an HTTPS public hostname and server-side secret. The request includes `X-Alio-Event`, `X-Alio-Timestamp`, and `X-Alio-Signature`. The signature is HMAC-SHA256 over `timestamp + '.' + exactBody`. Use `verifyWebhook` from `payment/intents.mjs` or an equivalent established HMAC library; enforce a five-minute timestamp window and persist the event ID with a UNIQUE constraint before unlocking anything. A repeated event must return 2xx without delivering twice. The receiver should additionally retrieve `/receipt` using its merchant token and verify the order reference and amount.

Notification records persist attempt counts, leases, next retry time and delivery status in a transactional outbox. Retries are bounded at six attempts with exponential delay. Buyer submissions attempt delivery immediately; an authenticated `/api/worker` drains due retries, with a daily Vercel Hobby scheduling backstop. Operators can inspect `GET /api/v1/events` and POST `/api/v1/events/:eventId/redeliver`; both are scoped to the authenticated merchant. Redelivery keeps the event ID and never submits another payment. The hosted checkout tracks fulfilment separately from settlement. Generic return-URL registration and merchant self-registration remain outstanding.

Run `node examples/merchant.mjs` with the four server environment variables documented at the top of that file to serve the independent example at `http://127.0.0.1:4320`. It creates Alio checkouts over HTTP and exposes an independent text resource only after verifying a signed event and fetching the corresponding receipt. Expose `/events` through an HTTPS public hostname you control before configuring it as a webhook destination. The sample does not include a Stellar SDK or construct transactions. `node scripts/verify-merchant-api.mjs` separately exercises real Testnet settlement and the merchant HTTP API using isolated automation accounts; it does not claim a delivered external webhook.

The current hosted controlled sample is in `fieldwork/` at https://alio-fieldwork-sample.vercel.app. It retains an HttpOnly order cookie in its own private encrypted database schema. Its signed event receiver independently checks Alio's receipt and the exact Stellar Testnet envelope before delivering its real interview guide at `/order` and `/download`. An actual hosted 0.03 Testnet USDC payment, signed delivery notification, outage/retry, duplicate event and stale-signature rejection were verified; see [merchant evidence](../evidence/phase-2/completion/MERCHANT-VERIFICATION.md). The older `examples/merchant.mjs` is retained as historical local code. Neither sample is an independent commercial partner. See [API reference](API_REFERENCE.md) for server examples and [deployment limits](../evidence/phase-2/completion/DEPLOYMENT.md) for worker scheduling and database boundaries.

See [latest Fieldwork recovery report](../evidence/fieldwork-recovery/REPORT.md) for live Dec 27 recovery, single-use original-wallet ownership proof, private recovery code, and replay-safe delivery.
