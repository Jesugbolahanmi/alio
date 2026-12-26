# Alio build failure assessment

Assessed 26 December 2026. Scope: marketplace repository, running local application, public deployment at `https://alio-sage.vercel.app`, automated tests, product bundles, payment verification, authentication, persistence and integration code. Parent escrow project excluded.

**Assessment: a functioning Testnet demonstrator with a serious deployed download-protection failure and several incomplete payment-platform capabilities. It is not ready for a public paid marketplace launch.** Successful checkout does not compensate for files being available outside checkout.

Local base commit: `65f663e82f341f2cb239cbaad51db599536d032a`, with uncommitted Phase 2 changes. This assessment added audit scripts and evidence; it did not change payment behavior or deploy fixes.

## Confirmed failures, in repair order

| ID | Priority | Finding | Evidence and consequence |
|---|---|---|---|
| A01 | P0 | Public deployment bypasses product entitlements | An anonymous request for `/bundles/signal.zip` returned HTTP 200, `application/zip`, 493,480 bytes. SHA-256 exactly matches the paid catalogue bundle. No cookie or Authorization header was sent. Local requests are correctly refused. Anyone with this product path can obtain its delivered file without purchasing. At least this bundle is confirmed; all 20 have not been anonymously downloaded. |
| A02 | P1 | Backend source exposed publicly | Anonymous requests for `/smart/server.mjs` and `/payment/intents.mjs` returned actual JavaScript source. No secret value exposure was established. Deployed routing/packaging exposes files outside the local server's public allowlist. |
| A03 | P1 | Local and deployed engines differ | The deployed engine does not contain the new `routeAllocation`; the local engine does. Recent executable-path and cancellation improvements are local only. The original book-first allocation problem therefore remains relevant to the deployed code. No claim is made that the entire production flagship was rerun in this audit. |
| A04 | P1 | Feasible mixed-asset payment can be rejected | A deterministic mocked counterexample makes the greedy allocator select a cheaper INK path through XLM, occupying the XLM/USDC pair and blocking the second source. An available direct INK path plus direct XLM conversion can satisfy the same exact total within both caps. No backtracking considers that alternative. This is a missed feasible route, not an unauthorized debit. |
| A05 | P1 | Delivery-pending orders are misclassified in Activity | A fresh browser with synthetic paid-but-undelivered gift state displayed the gift under **Ready** and hid it under **Needs review**, displaying **Nothing needs review** instead. Both assertions failed. No supplier order was made. `smart/app.mjs`, `renderPurchases`, tests paid order presence rather than fulfilment state. |
| A06 | P2 | Invalid product URLs silently show a different product | `/store/products/not-a-product` displays QR Studio, price and checkout action, both locally and publicly. The route retains/defaults the selected SKU instead of displaying an error. This can mislead users following an outdated or malformed product link. |
| A07 | P2 | Hosted Services page invites an unavailable journey | Production `/config` says `x402:false`, but the disconnected Services page still advertises the two services and wallet onboarding. The frontend does not use this flag to gate the journey. Backend refusal protects payment; the interface does not explain availability early enough. |

Files: `public-file-exposure.json`, `deployment-comparison.json`, `routing-counterexample.json`, `activity.json`, and `local/results.json` / `production/results.json`.

## Implemented partly, unavailable or blocked

| Area | Current state | What fails or remains missing |
|---|---|---|
| Hosted x402 | Disabled explicitly | In-memory preparation map, promise continuations and local resource URL need a serverless-compatible design. Local preparations do not survive restart or transfer to a different process. Connected external wallets are explicitly unsupported by the local x402 UI as well. |
| Gift cards | Disabled without credentials | Both inspected environments displayed the unavailable state. Authenticated Reloadly catalogue, supplier balance, real sandbox order, voucher retrieval and paid supplier-failure recovery have not been verified. The adapter has no provider-balance readiness method. |
| Merchant notifications | Signing/manual dispatch implemented | No scheduled durable worker or cron is present. Notification dispatch is an explicit authenticated `/notify` action, not automatic settlement delivery. Stored retry timing alone does not execute retries. |
| Merchant onboarding | Operator configuration only | No self-registration, authenticated merchant dashboard, credential lifecycle UI or merchant order-list UI. Success/cancel return URLs are absent from intent creation. |
| Fieldwork merchant | Local controlled example | Binds to loopback, stores orders in `.alio-example-merchant/orders.json`, and uses in-memory queue/state. Not a separately deployed merchant with its own durable database and verified external webhook path. |
| Database concurrency | Encrypted PostgreSQL on deployed site | One global advisory lock serializes application state work, including network calls. Competing users can get busy errors while another user waits on Horizon/provider requests. No concurrent hosted load test was performed. Scoped locking and a transaction/constraint migration remain undone. |
| Sponsor abuse protection | Payment-attempt budgets exist | Account creation, reserve sponsorship and once-per-wallet test grants are not covered by an aggregate onboarding budget. New-wallet creation can bypass per-wallet limits. This is a code-established missing control; no depletion/load attack was run. |
| Wallet support | Connected external wallet success/rejection verified | Authentication and settlement require the account's master public key and exactly one buyer transaction signature. Threshold-aware multisignature/signers are not supported. Network/account-switch events, lock/timeout/mobile behavior and multiple simultaneous sessions remain unverified. |
| Wallet naming | Integration works through Freighter API | Chrome identifies installed extension as Varial Wallet, while Alio says Freighter throughout. Do not infer installed branding from the SDK name. |
| Activity/recovery history | Successful orders and current uncertainty represented | Complete failed/cancelled/expired Store history is not retained as a first-class order list; the current `last` result is not returned in the summary. Paid delivery-pending filtering is confirmed broken above. |
| Routing completeness | v2 supports executable paths and pool claim verification | Greedy search is bounded and conservative; it can miss combinations. Live pool settlement is verified for the two wallet purchases. A fresh live multi-hop and corrected three-source flagship are not yet established. Independent third-asset funding/counterparty provenance remains incomplete. |
| Operational diagnostics | Basic errors and status checks | No operator diagnostic interface, hosted request tracing or full supplier/notification queue operations. Reloadly adapter error strings still assert no Stellar debit even when called after payment; the normal fulfilment wrapper masks these with the correct paid/pending message. |

Source anchors: `smart/server.mjs`, `smart/storage.mjs`, `smart/x402.mjs`, `smart/xreview.mjs`, `smart/reloadly.mjs`, `smart/fulfilment.mjs`, `smart/app.mjs`, `payment/engine.mjs`, `payment/intents.mjs`, `payment/routing/optimizer.mjs`, `examples/merchant.mjs`, `vercel.json`.

## What passed

- Fresh regression run: **66 passed, 0 failed, 0 skipped**. This includes archived receipt checks, exact amount/cap/issuer checks, signature enforcement, recovery rules, QR ownership/rotation/quota tests, supplier simulations and routing tests. Passing these tests did not cover the deployed static-file exposure.
- Local browser audit: **137 passed / 1 failed** across 138 checks. Production: **135 passed / 3 failed** across the same 138 checks. The additional Activity checks intentionally reproduce **2 failures** with mocked state. The Services availability mismatch was observed separately from those binary assertions.
- Both environments: ten principal routes rendered; all **90 route/viewport overflow checks** passed at widths 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920. All 20 product detail screens rendered. Search, empty results, category pagination, alphabetical sorting, keyboard skip link and mobile drawer passed. No JavaScript runtime errors were captured in those fresh-context journeys.
- Catalogue/offline product test completed: all 20 bundle hashes/ZIP integrity checks passed; original offline tools and previews passed their scripted interactions. This validates supplied files, not the hosted entitlement boundary.
- Wallet browser bundle compiled successfully. Initial sandbox filesystem denial disappeared when the same build was run with the required filesystem access; it is not classified as an application build defect. Node syntax checks passed for 46 application/example/script modules checked at that stage.
- Current npm production dependency audit: **0 known vulnerabilities**. This is not a general security assurance.
- Invalid QR credentials were refused, cross-origin wallet action was refused, unknown arbitrary route returned 404, and `.env` / operator key paths were refused in the specific public probes. This does not establish that every non-public file is protected; A01/A02 establish the opposite for specific files.
- The two existing connected-wallet purchases revalidated against the v2 result verifier: QR Studio spent 0.5879272 XLM and Signal sounds spent 0.5880455 XLM; both used actual pool claims to settle 1 test USDC. Their live Testnet lookups were verified earlier in this same session. Cancellation was directly exercised in the extension and verified with absent hash, unchanged account sequence/balance and unchanged entitlements. See `../freighter/`.

## Visual inspection

Captured desktop/mobile screenshots for ten routes in each environment. Directly inspected local mobile home, production desktop Store, and production mobile Services. The Store retains its visual identity and the tested pages have no horizontal overflow. Services visibly offers onboarding despite hosted service unavailability. These checks do not establish pixel-level PDF fidelity, physical-device compatibility, screen-reader support or full WCAG compliance.

## Repair sequence

1. Restrict deployed output/routing so paid bundles, backend modules and other internal files can only be reached through the appropriate server handler. Verify anonymous denial on a preview and on the public deployment, while confirming entitled downloads still work. Audit the complete deployment file manifest for additional exposures.
2. Fix invalid-product routing and Activity fulfilment classification; make Services availability match server capability. Preserve the failure fixtures as regressions.
3. Add bounded route backtracking/alternative allocation and live multi-hop/three-source acceptance. Preserve exact caps, issuer policy, pair competition constraints and independent result verification.
4. Add durable webhook dispatch and separately hosted merchant persistence, then complete hosted x402 and merchant onboarding.
5. Add onboarding/sponsor resource budgets; complete authenticated Reloadly acceptance when credentials are configured; improve wallet compatibility and operational diagnostics.
6. Reconcile documentation, commit a reviewable release and verify preview/production against the exact deployed version.

## Assessment limits

No new buyer payment, supplier order, key rotation or deployment was initiated by this audit. Browser audits used fresh contexts. Activity state and the routing counterexample are explicitly mocked. PostgreSQL contents, secret values, multi-user load, live provider credentials, physical mobile devices and all historical Testnet receipts were not exhaustively inspected. No secrets or private keys were found exposed by the probes performed, and no broader absence-of-exposure claim is made.

Reproduction commands, from the marketplace directory: `npm test`, `npm run build:wallet`, `python scripts/audit-build.py`, `python scripts/audit-activity.py`, `node scripts/audit-routing.mjs`. Set `ALIO_AUDIT_ORIGIN` to the public site for the production read-only browser checks. Python browser scripts load the existing `.python` dependencies and installed Chrome. Machine-readable evidence and screenshots are in this report's directory.
