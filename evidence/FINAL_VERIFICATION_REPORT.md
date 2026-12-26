# Alio payment-engine verification — 25 December 2026

## Executive summary

Alio Store now consumes a reusable classic Stellar Testnet payment engine. Actual network evidence demonstrates direct USDC, XLM conversion, two-asset settlement and a single three-operation USDC/INK/XLM transaction. The merchant receives the exact requested USDC; actual customer debits are verified from execution results. A real marketplace buyer with zero XLM completed a sponsored 0.60 USDC + 0.40 INK purchase, downloaded the correct original book bundle, and recovered the purchase after refresh and a local server restart.

Both the protected Vercel preview and the public production site completed the real wallet, quote, payment, protected download and purchase-history journey using PostgreSQL. The reusable merchant API also settled a real payment to a separate Testnet merchant account. That merchant is automation-controlled; a third-party business and live external webhook delivery are not claimed. The whole requested scope is not complete, and this is not a production-readiness declaration.

## Implementation

The new `payment/` package separates asset policy, reserve/liability calculations, route discovery, exact allocation, shared transaction review, sponsorship, execution verification, intents and merchant APIs from the product catalog. The store adapter retains old receipt verification, all 20 bundles, sponsored onboarding, QR Studio, x402 and the existing supplier adapter. The unrelated escrow project was not edited.

New quotes use full issuer identities, live SDEX depth and strict-receive confirmation. Conversions in a split are limited to distinct direct books, preventing competing intermediate liquidity. This is a feasible allocator with deterministic preferences, not global price optimization. The buyer approves one atomic classic transaction; the sponsor adds a capped fee-bump envelope after validating it. Preview database records use an isolated prefix. Existing PostgreSQL persistence and its private records migration remain in use.

Settlement and fulfilment are represented independently. A missing bundle no longer prevents a confirmed payment from being recorded. External wallet sessions expire after 12 hours and disconnect revokes them. Wallet account/network are checked around signing. The wallet dependency's semver vulnerability was patched; the saved production dependency audit reports zero vulnerabilities.

## Feature verification

| Feature | Status | Evidence / limitation |
| --- | --- | --- |
| Actual balance discovery, issuer identity, reserves and liabilities | IMPLEMENTED AND LIVE TESTNET VERIFIED | Real quotes plus balance snapshots; unauthorized/unknown assets are visible and rejected |
| Direct USDC / XLM conversion | IMPLEMENTED AND LIVE TESTNET VERIFIED | `stellar-testnet/payment-engine.json` |
| Two-asset and three-asset atomic settlement | IMPLEMENTED AND LIVE TESTNET VERIFIED | Same file; INK controlled liquidity is disclosed |
| Exact merchant settlement and actual debits | IMPLEMENTED AND LIVE TESTNET VERIFIED | Signed envelope and execution-result checks; separate merchant balance check |
| Sponsored transaction fees and zero-XLM reserves | IMPLEMENTED AND LIVE TESTNET VERIFIED | `recovery/live-results.json`; buyer balance remains exactly zero XLM |
| Atomic failure after liquidity withdrawal | IMPLEMENTED AND LIVE TESTNET VERIFIED | No merchant or buyer payment-asset movement; sponsor fee and sequence effects recorded |
| Persistent intent, duplicate submission and recovery | IMPLEMENTED AND LIVE TESTNET VERIFIED | Repeated submission returns the original receipt; persisted state reload checked |
| Store purchase, protected delivery and history | IMPLEMENTED AND HOSTED VERIFIED | Protected preview browser journey with actual Testnet funds and verified ZIP digest |
| Local server restart / unauthorized download | IMPLEMENTED AND LOCALLY VERIFIED | Real paid order restored; unrelated generated account receives 409 |
| QR purchase, generation and key rotation | IMPLEMENTED AND HOSTED VERIFIED | `qr-live/browser.json`; scannability in `qr-live/scan.json` |
| Independent merchant HTTP API | IMPLEMENTED AND LIVE TESTNET VERIFIED | `merchant/http-results.json`; actual distinct recipient, duplicate prevention, isolation and fulfilment acknowledgement |
| Merchant hosted checkout screen | IMPLEMENTED AND LOCALLY VERIFIED | Actual settled merchant intent rendered at nine widths; extension signing through that screen still unverified |
| Signed webhooks | IMPLEMENTED AND LOCALLY VERIFIED | Signature, timestamp and event binding tests; real external delivery and scheduling outstanding |
| Freighter | IMPLEMENTED BUT UNVERIFIED | Existing adapter preserved; extension/mobile/account-switch acceptance tests outstanding |
| EURC conversion | BLOCKED BY EXTERNAL DEPENDENCY | Official issuer verified and public asks observed; buyer acquisition path unavailable |
| Multi-hop/pool-only routes, global optimization | NOT IMPLEMENTED | Current safe subset is direct-book splits |
| x402 | IMPLEMENTED AND LIVE TESTNET VERIFIED | Both local internal and independent external resources returned real paid responses; hosted remains disabled |
| Reloadly | BLOCKED BY EXTERNAL DEPENDENCY | No credentials. Legacy supplier-before-submission sequence also needs engineering correction |

## Real transaction evidence

| Scenario | Testnet transaction |
| --- | --- |
| Direct USDC | [edbb3dfa…aaeb3af](https://stellar.expert/explorer/testnet/tx/edbb3dfa5811c006b4d414c9e72c3111c4ac785f08138deaa4482f204aaeb3af) |
| XLM conversion | [29d5e080…0542863](https://stellar.expert/explorer/testnet/tx/29d5e0809b2b86b1fc18017291bcba743c5f0ebcbea64bb528998983c0542863) |
| Atomic two-asset | [7dfb8583…de8212f](https://stellar.expert/explorer/testnet/tx/7dfb8583ec1c15e5c974d0c0bbb032496e3027b532716834537b5e7f0de8212f) |
| Atomic three-asset | [a1f7b6df…a95f10](https://stellar.expert/explorer/testnet/tx/a1f7b6df1d6ba2ef8c445c7808a1f22589deee2e1022f199898322e2e0a95f10) |
| Separate merchant with zero-XLM buyer | [3a021237…b54eb5](https://stellar.expert/explorer/testnet/tx/3a021237c46bcf56c98ef03e2889f61dc2e0eb160fac8c2b1519aecfceb54eb5) |
| Controlled atomic failure | [c988b36d…0aa9](https://stellar.expert/explorer/testnet/tx/c988b36df9209da037b49fad2dbb079bc5e0e49ed66755973594e3db596c0aa9) |
| Actual book purchase and verified delivery | [3fec5e77…c896b](https://stellar.expert/explorer/testnet/tx/3fec5e775819e96168cbbc9ccc774ecbe198467840e2ae778a9603c9170c896b) |
| Merchant HTTP checkout | [b1eef7e6…5699a](https://stellar.expert/explorer/testnet/tx/b1eef7e63956d59d86c44933317c23d2195e7201506253648cc1baa602c5699a) |
| Public production purchase | [cc8a1501…ddf7d](https://stellar.expert/explorer/testnet/tx/cc8a150126146ae99c90383a610139a64afedacdc51420f07aac18b4dfaddf7d) |
| Internal x402 resource | [c656f188…fc385](https://stellar.expert/explorer/testnet/tx/c656f188ab69ee5581a516abc22d2299e151d226e5bd8b73f82f3a2f378fc385) |
| Independent external x402 resource | [ff1f37cb…7da98e](https://stellar.expert/explorer/testnet/tx/ff1f37cb0e5c0d7f3a94e2ce409918eaefdc44fd27996119160b37117b7da98e) |

These links are Testnet evidence and can stop resolving after a network reset. Public JSON files preserve the verification observations; they are not a claim that a reset transaction still exists on the current ledger.

## Detailed multi-asset example

For a generic 0.0300000 USDC merchant obligation, the buyer approved three operations in one transaction:

| Source | Expected | Authorized maximum | Actual debit | Merchant receives |
| --- | --- | --- | --- | --- |
| Circle Testnet USDC | 0.0100000 | 0.0100000 | 0.0100000 | 0.0100000 USDC |
| Alio INK | 0.0100000 | 0.0100000 | 0.0100000 | 0.0100000 USDC |
| XLM | 0.0715692 | 0.0715692 | 0.0057612 | 0.0100000 USDC |

The actual XLM execution improved on the quote; the receipt reports the actual debit rather than the maximum. Total settlement was exactly 0.0300000 USDC. The sponsor paid 400 stroops (0.0000400 XLM). The transaction is `a1f7b6df1d6ba2ef8c445c7808a1f22589deee2e1022f199898322e2e0a95f10`, ledger 6442488. Full asset issuers, public accounts, starting/spendable/final balances and leg details are in `stellar-testnet/payment-engine.json`.

The separate 1-USDC store purchase used starting balances of 0.60 USDC, 0.40 INK and 0 XLM, spent exactly those two credit balances, and paid 1 USDC to the store. Alio paid the 300-stroop network fee. `marketplace-checkout/public-order.json` links it to the real product; `marketplace-checkout/browser.json` contains the successful delivery check and bundle digest. The generic 0.03-USDC test does not itself claim product delivery.

## Liquidity disclosure

- **A — independently issued assets / pre-existing public liquidity:** Circle Testnet USDC and native XLM conversions use existing public books. Alio did not provision that pair during this assignment; ultimate counterparty ownership is not established.
- **B — independent asset / Alio-provided liquidity:** No successful scenario is claimed in this category.
- **C — demo asset / controlled liquidity:** INK is Alio-issued and its USDC offers are Alio-provisioned. All successful scenarios containing INK belong in this category.
- EURC public sell-side liquidity was discovered, but Testnet acquisition failed. That attempted verification is recorded as blocked rather than successful.

## Tests and visual verification

The baseline was 27 passing local regression tests. The expanded suite has **52 passed, 0 failed, 0 skipped**. It includes deterministic financial properties across 150 allocation cases; those cases are within one test, not 150 live transactions. The original test logs include historical fixture hashes and are not fresh network evidence.

The engine script has four passing live financial scenarios. Recovery has four passing live assertions (some share the same payment) and two controlled application-fault checks backed by real Testnet settlement. Merchant HTTP has six passing assertions, including concurrent submissions: one settles and the other safely rejects the stale buyer sequence. Each complete marketplace browser run has seven passing journey checks. Hosted QR has five passing checks plus one successful image-decoding check. Both local x402 resource journeys passed. These categories overlap and must not be added together as unique payments. Independent EURC tests are blocked. The complete requested 30-scenario matrix is in `verification-results.json`; tests lacking evidence remain outstanding.

Genuine desktop/mobile quote and confirmation captures are in `marketplace-checkout/` and `hosted-checkout/preview/`. They were inspected against PDF pages 06, 07 and the mobile flow. The confirmation header now changes only after verified settlement. Real merchant confirmation rendered without horizontal overflow at all nine requested widths. Differences remain: the website includes wallet identity, technical details and separate delivery controls beyond the compact PDF concept; full pixel equivalence is not claimed.

## Hosted application

The existing public URL is https://alio-sage.vercel.app/. The verified preview is https://alio-hb55sawg7-jesugbolahanmis-projects.vercel.app/ and is protected by Vercel authentication. An authorized automation cookie was used for testing; it is excluded from source and evidence. A preview build alone was not counted as payment verification: the actual hosted buyer journey completed.

The payment-engine implementation was published as commit `2763d28`. The public URL was independently checked for the new engine, then a fresh production buyer completed all seven journey checks. The original protected ZIP was verified by digest and purchase history restored after refresh. Production captures, receipts and recovery observations are under `hosted-checkout/production/`; preview observations remain separate. Preview records use a database namespace separate from production. No paid infrastructure was added. The temporary preview automation bypass was revoked after its tests.

After the subsequent `ea62e79` deployment became ready, a new browser session recovered that same production purchase and downloaded the correct bundle again with **zero additional payments**. The exact tested deployment URL is recorded in `hosted-checkout/production/recovery.json`. Real confirmation screens passed overflow checks at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels. A keyboard skip-control defect found during screenshot review was corrected and locally verified to focus the main content without changing the purchase route.

## Outstanding work and user-dependent actions

The remaining engineering work includes global optimization, multi-hop shared-liquidity support, complete manual asset controls, webhook scheduling/real receiver delivery, return URLs, broader fulfilment-worker and concurrency coverage, hosted x402 support, and the supplier ordering refactor. These are not all external blockers. See `docs/KNOWN_LIMITATIONS.md` for precise scope.

User involvement is only needed for private Reloadly sandbox credentials, a funded independent EURC Testnet account if that demonstration is required now, an HTTPS merchant receiver under the merchant's control for webhook verification, and a personal Freighter approval session for actual extension acceptance tests. None is required to preserve the already verified classic Testnet checkout.

The next priorities are a durable notification/fulfilment worker and real merchant webhook receiver, actual Freighter acceptance tests, the Reloadly sequencing correction and credential-dependent verification, then broader route/optimization support.
