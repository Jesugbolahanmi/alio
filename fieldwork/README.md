# Fieldwork merchant recovery

Independent controlled sample merchant; Stellar Testnet only. Deploy this directory to the **alio-fieldwork-sample** Vercel project. It uses the existing Alio merchant API; no settlement engine changes are required.

## Persistent configuration

Use `.env.example` in the Vercel server environment. Retain `FIELDWORK_DATABASE_URL` and the **same** `FIELDWORK_STORAGE_KEY` across releases. The encrypted `fieldwork_private.records` table and its existing record names/format are preserved. Existing paid orders do not need to be recreated. Schema: `migrations/002_fieldwork.sql` in the parent repository.

`FIELDWORK_ORIGIN` must be the production merchant origin. Preview deployments use their own Vercel origin for cookie/CSRF binding; preview cookies are separate from production cookies. Alio must have Fieldwork's HTTPS `/events` URL, merchant destination, bearer credential and matching current webhook secret configured. Never put these credentials in browser code.

Build with `ALIO_BUILD_COMMIT=<full git commit> node build.mjs`; `/health` and `/build.json` expose the same non-secret commit and recovery version. Deploy from this directory with `vercel deploy --yes --build-env ALIO_BUILD_COMMIT=<commit>`; add `--prod` only after verification. Never deploy the parent four-asset development worktree.

## Recovery contract

- `/order` and POST `/order/refresh` retrieve the authorized merchant order and reconcile the same Alio intent. No saved session is a normal HTTP 200 recovery page. An unavailable upstream returns 503 with a useful next action, never a payment retry.
- Reconciliation matches merchant, intent, order reference, exact amount and official Testnet USDC issuer; independently verifies the successful Testnet envelope, recipient and paying wallet; restores missed signed notifications using the merchant-authenticated event redelivery API, including exhausted retries; and repeats the same idempotent fulfilment acknowledgement if needed.
- Delivery requires **all** of ledger verification, a validated signed notification and fulfilment acknowledgement. A browser redirect is not proof. `/download` rechecks settlement before serving the guide.
- Unsubmitted orders resume their original checkout. Pending or uncertain payments cannot start another checkout. Only Alio's definitive failed/expired state permits another quote in the same intent. A cancelled unsubmitted checkout requires an explicit POST to start a new order.
- A saved order exposes a private recovery code inside a collapsed section. POST `/recover` requires both that code and the order reference. Codes stay encrypted in PostgreSQL, are sent only to an authorized browser and never appear in URLs, logs or public reports. Treat them as bearer credentials.
- Legacy purchases without a code can use `/recover/challenge` and `/recover/wallet`: a five-minute, single-use, browser-bound Testnet message signed by the original paying wallet. The server verifies the signature, the actual settled buyer and supplied transaction hash. Public identifiers alone never authorize a session. Freighter/Varial runs client-side; the vendored `freighter.mjs` is the unchanged existing Alio bundle of `@stellar/freighter-api` 6.0.2.
- Anonymous challenges have the same shape for unknown references; proof failures are generic. Recovery requests are rate limited using durable hashed address records. POST actions check Origin; notifications instead require a timely HMAC signature. Sessions are random HttpOnly, Secure, SameSite cookies.
- Pending pages check status at most five times, six seconds apart, stopping when hidden, on a terminal outcome or on network failure. The Refresh status form also works without JavaScript. No recovery path signs or submits a payment.

## Verification

From the repository root: `node --test tests/fieldwork*.test.mjs`, then `npm test`. The handler supports injected storage, merchant transport and ledger verification so failure-state tests do not make payments. `tests/fieldwork.test.mjs` separately validates real SDK envelopes and rejects wrong networks/recipients/buyers. Live verification must use genuine Testnet evidence, keep private browser state outside Git, and distinguish simulated pending/outage tests from live results.

See `evidence/fieldwork-recovery/REPORT.md` for the deployed audit, screenshots, transaction reference and limits. Never run a global notification pause against the production merchant during customer recovery tests.

