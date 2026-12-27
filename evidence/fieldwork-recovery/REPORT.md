# Fieldwork order recovery â€” release verification

27 December 2026. **The live Check existing order flow is fixed and verified** at https://alio-fieldwork-sample.vercel.app/order. An authorized existing order restores its verified download; an anonymous visitor receives HTTP 200, â€œNo saved order found,â€ secure recovery options and a Return to Fieldwork action.

## Confirmed causes

1. The old `/order` handler only loaded a local merchant record. It never retrieved or reconciled the corresponding Alio intent, and could not recover a missed or exhausted notification. Its pending action reloaded that same static record.
2. Missing cookies, missing records, failed merchant authentication, upstream outages and other exceptions all became the same HTTP 409 â€œWe need to check thatâ€ page with a self-link. A missing order session was incorrectly treated as a transaction conflict.
3. **A separate browser-level defect blocked order creation:** the merchant's `Referrer-Policy: no-referrer` caused an actual Chromium form POST to send `Origin: null`. `/buy` required the merchant origin, rejected the POST, and did not create a session or order. See [captured Origin evidence](before/origin.json). The policy is now `strict-origin-when-cross-origin`; Origin validation remains mandatory. The CSP also explicitly permits the configured Alio checkout origin for form redirects.
4. There was no lost-session authorization flow. A transaction hash or reference could identify a purchase but could not establish entitlement in another browser. New private recovery codes and original-wallet ownership verification cover this gap, including legacy paid orders.
5. Order creation wrote a stale whole-record snapshot after awaiting the Alio API. A concurrent notification could have been overwritten. Updates now merge with the latest durable record inside short database transactions.

**Persistence was not lost in the investigated paid order.** Its original session and order were present, decryptable with the configured key, and linked to a SETTLED/FULFILLED Alio intent. The backend bearer credential and existing return-to-merchant destination worked. PostgreSQL and the existing AES-GCM record format were retained, with no schema migration or payment recreation. See [before diagnostics](before/diagnostics.json).

## Changed files

| File | Change |
| --- | --- |
| `fieldwork/api/index.mjs` | Production configuration, authenticated Alio transport, independent Horizon verification, packaged browser assets |
| `fieldwork/application.mjs` | Session lookup, intent reconciliation, signed notification verification/retry, protected downloads, safe checkout reuse, recovery endpoints, CSRF/rate checks |
| `fieldwork/store.mjs` | Existing encrypted PostgreSQL format preserved; bounded connections/statements and atomic updates; network work excluded from storage locks |
| `fieldwork/views.mjs` | Clear recovery/payment/delivery states, meaningful actions, amount/reference/receipt, responsive Fieldwork identity |
| `fieldwork/recovery-client.mjs` | Five bounded status checks; optional Freighter/Varial recovery-message signing |
| `fieldwork/freighter.mjs` | Unchanged existing Alio Freighter 6.0.2 bundle, packaged for the independent merchant deployment |
| `fieldwork/build.mjs`, `vercel.json`, `.gitignore` | Commit evidence and explicit serverless asset inclusion |
| `fieldwork/README.md` | Configuration, recovery/security contract and deployment instructions |
| `tests/fieldwork-recovery.test.mjs` | Recovery, authorization, retry, notification, failure and persistence regression tests |

Alio's `payment/`, `smart/` and migrations are unchanged from `f4affb86feff18c393712324bab50a999be052c9`. The existing merchant status/event redelivery/fulfilment APIs already provide the necessary capabilities. The separate unfinished four-asset worktree's status and tracked diff were verified unchanged: [isolation evidence](isolation.json).

## Resulting behavior and authorization

- Authorized checks retrieve the same stored order and Alio intent, match merchant/order/asset/issuer/amount, and independently inspect the successful Testnet envelope. A redirect alone cannot unlock delivery.
- A confirmed payment with a missing notification is shown as delivery pending; reconciliation requests authenticated redelivery, including an event whose retry budget was exhausted. The incoming signature, merchant and order are validated, and settlement is independently checked. An idempotent fulfilment acknowledgement completes delivery. A lease limits notification retry storms.
- Ready downloads require current SETTLED status, verified ledger proof, verified signed notification and fulfilment acknowledgement. The backend rechecks payment on each download.
- Pending/uncertain payments show Checking your payment, bounded polling and a manual Refresh status action. No recovery path signs or submits a payment, and no new checkout is offered while the outcome is uncertain.
- Failed/expired payments permit a fresh quote only in the original intent after Alio establishes the definitive outcome. A cancelled unsubmitted checkout requires an explicit action before a new order is created.
- Private-code recovery requires both the order reference and its unguessable recovery code. The code is encrypted at rest, visible only within an authorized page, hidden by default and never placed in a URL or evidence report.
- Legacy wallet recovery requires a single-use, five-minute, browser-bound signed Testnet message, the original paying wallet, the matching transaction and independently verified settlement. Unknown-order challenges have the same public shape. A public reference/hash alone, an unrelated wallet, an expired challenge or a replay cannot establish a session.
- New sessions use random HttpOnly/Secure/SameSite cookies. POST actions retain Origin checks, while webhooks require timestamped HMAC authorization. No seed phrase, private key or wallet password is requested.

## Verification results

**Implemented and verified**

- **121/121 full regression tests passed**, including **13/13 targeted Fieldwork tests**: [full results](unit-regression.txt), [targeted results](targeted-tests.txt). The settlement-envelope test uses actual SDK transactions and rejects wrong network, buyer, recipient and hash. Recovery failure tests use injected storage/transport and are not live payments.
- Actual Chrome preview and production: anonymous recovery HTTP 200; existing paid order; protected download; Check existing order; refresh; browser Back/Forward; private-code recovery in a separate context; wrong-code rejection; purchase form reaches hosted Alio checkout; unpaid order resumes the same checkout. [Production browser results](production/browser-results.json), [preview results](preview/browser-results.json).
- Actual live wallet ownership recovery using the **dedicated automated Testnet buyer**, signing only a recovery message: original wallet accepted, unrelated wallet with the real public hash rejected, replay rejected, download restored. [Wallet evidence](production/wallet-recovery.json).
- Actual signed-notification recovery: on **only the dedicated already-paid acceptance order**, temporarily cleared merchant notification/acknowledgement flags while preserving the genuine settled payment, proof and event history. `/order` restored the signed notification and acknowledgement, then returned the download. An explicit replay of the same Alio-signed notification was harmless; an unsigned forged notification returned 403. No global notification pause was used. [Notification evidence](production/notification-recovery.json).
- Existing paid orders survived the move from the old production implementation. A newly recovered session was then tested across an additional **forced fresh production deployment**, with the same protected download restored. [Redeployment results](production/redeployment.json).
- A newly created **unpaid** test intent was definitively cancelled through the authenticated merchant API. The live merchant showed Checkout cancelled; explicit retry created another **unpaid** checkout without signing anything. [Cancellation evidence](production/cancelled.json), [browser evidence](production/redeployment.json).
- Actual responsive Chrome screenshots at **320/390/430px**, no horizontal overflow. Nine additional simulated states rendered at 390px. The pending browser client made exactly five checks and stopped: [simulated browser results](simulated/browser-results.json).
- Live Alio Testnet/PostgreSQL configuration, 20-product catalogue and frontend digests checked unchanged: [Alio release evidence](alio-release.json). This was the commit/frontend-only release check; protected-route broad regression coverage comes from the existing suite, not an additional full live audit here.

**Genuine Testnet evidence; no duplicate payment**

- Existing merchant order: `eafa757c-94fb-4504-8b50-4a4756936133`.
- Settled amount: **0.03 official Testnet USDC**.
- Transaction: [`e3dc3bc695b9c13c30f112945ed3e7ed9ecf46031517386253f09f07459c9b34`](https://stellar.expert/explorer/testnet/tx/e3dc3bc695b9c13c30f112945ed3e7ed9ecf46031517386253f09f07459c9b34).
- Final state: **SETTLED / FULFILLED**, protected download HTTP 200.
- **Zero payment submissions and zero new charges during this repair.** Existing signed payment data was not resubmitted. Ownership signatures were messages only. New checkout fixtures remained unpaid; the original paid transaction hash stayed unchanged through recovery, notification replay and redeployment.

**Implemented but not exercised as fresh live payment failures**

- Pending, uncertain, rejected/expired payment, network outage, wrong association, exhausted notification retry were tested with controlled unit/browser fixtures. The live test restored an actual signed notification but did not deliberately force a new ledger failure or exhaust six live attempts.
- The Freighter/Varial client uses the same existing wallet API and message-signing format as Alio. The new recovery server was verified with a real SDK ownership signature; an interactive extension popup was not operated for this repair.
- Mobile screenshots are actual desktop Chrome responsive viewports, not physical iPhone/Safari tests.

**Known operational limits**

Provider downtime can still leave a correctly paid order in delivery pending. The UI preserves the order and offers another status check; it does not promise a refund or ask for another payment. Retain the database and encryption key across deployments. A lost browser, lost recovery code and unavailable original wallet require manual support verification; public chain data alone intentionally cannot unlock a product. Expired challenge/rate records remain encrypted in the existing table; routine retention cleanup is a future operational task.

## Screenshots

| Before | After, live production |
| --- | --- |
| [Anonymous looping 409](before/no-session.png) | [No saved order and secure recovery](production/no-session-desktop.png) |
| [Existing authorized order](before/owned.png) | [Verified payment and restored download](production/confirmed-desktop.png) |
| â€” | [320px](production/confirmed-320.png), [390px](production/confirmed-390.png), [430px](production/confirmed-430.png) |
| â€” | [Unpaid order](production/unpaid.png), [cancelled order](production/cancelled.png), [after redeployment](production/after-redeployment.png) |

The cream/green Fieldwork identity and Georgia headline typography are preserved. Recovery codes are collapsed in screenshots; no cookies, credentials, signatures or private keys are included.

## Deployment

- Implementation: `5e1f922`.
- Verified deployed source: **`df1acd7170e9052d5b1e4d1dbde9574b0c0d1b80`** (explicit asset packaging and current-status guard).
- Fieldwork project: `alio-fieldwork-sample`, `prj_zz7R6lnRKo9mA8qNnNpqF2pOup6n`.
- Verified preview: https://alio-fieldwork-sample-l2c14x35x-jesugbolahanmis-projects.vercel.app (temporary preview automation access revoked after checks).
- First production deployment: `dpl_JAgb3mm5V168nK7LH8SRNPRqo3PP`.
- Fresh redeployment: **`dpl_FnRNoQS7t2zFRERSsSmhZQNTxEUy`**, https://alio-fieldwork-sample-frdjjfm9l-jesugbolahanmis-projects.vercel.app.
- Live alias: **https://alio-fieldwork-sample.vercel.app/**.
- Alio: https://alio-sage.vercel.app/; no payment-engine change or new payment deployment was necessary. See final release evidence for the checked commit.

The initial private preview had a missing browser asset in its serverless bundle; that was corrected with literal file paths and explicit `includeFiles`, then reverified before production. No broken preview was promoted.

