# Alio restructuring and Checkout verification

Date: 26 December 2026. Testnet only. This report supplements the previous payment-engine report rather than replacing its historical evidence.

## 01. Executive summary

Alio now leads with reusable payments. Visitors can understand the product, open standalone Checkout, connect a Testnet wallet, review live asset options, approve one atomic payment and retrieve a real resource, verified receipt and persistent Activity. Alio Store remains available with its original 20 products.

## 02. Website restructuring

First-class routes: `/`, `/checkout`, `/store`, `/store/products/:sku`, `/services`, `/gift-cards`, `/developers`, `/merchants`, `/activity`, `/activity/:id`, `/receipt/:id`, `/pay/:id` and `/help`. Browser history, direct refresh, old product hashes and old hosted-checkout links are supported. Mobile navigation has a drawer. The homepage example explicitly moves no funds; connected wallets see actual spendable balances instead.

## 03. Preserved functionality

The original catalogue, bundle files, artwork, search, category filters, sorting, product access, QR Studio, wallet signer, payment checks, recovery, x402 and supplier adapters remain. No catalogue expansion occurred. The separate parent Stellar/Paystack escrow implementation was not edited. Sandbox field-guide delivery is a controlled Checkout scenario, not a new Store catalogue listing.

## 04. Payment engine

Exact-issuer discovery accounts for reserves, authorization and liabilities. The shared engine uses live direct SDEX books and strict-receive path confirmation, integer arithmetic, source caps/exclusions/order, exact settlement and a single classic transaction. It does not provide global cost optimization, pool-only routes or multi-hop split optimization. Sponsor inspection, independent result-XDR verification and reconciliation remain enforced. New persistent fee-sponsorship budgets reserve at most 500 payment attempts per sponsor and 20 per buyer per rolling day, idempotently by inner transaction hash. Account/reserve setup abuse budgets still need work.

## 05. Live multi-asset demonstration

The local flagship paid exactly 10 USDC using 3 USDC plus 7 Alio INK from a genuinely zero-XLM sponsored account. Neither balance could cover the amount alone. Transaction [e606bb34...](https://stellar.expert/explorer/testnet/tx/e606bb34aa217db838d1570ae02f58ef2e77b10ee6a2bf4858049fef7ca9f810), ledger 6450126, sponsor fee 300 stroops (0.0000300 XLM). The merchant received 3 USDC directly and 7 USDC through the controlled INK book. See `local-flagship/journey.json` and `flagship-funding.json` for full accounts, issuers, amounts and limits.

Latest preview flagship: 9.6 USDC plus 0.4 INK settled exactly 10 USDC, [e95d2f45...](https://stellar.expert/explorer/testnet/tx/e95d2f45c91bf5133e7de35341f1ae4c64f3211cb0aaef55e3d71c0bb37bc497), ledger 6450191, fee 300 stroops. The wallet received the explicitly authorized demo grant, then bought and downloaded the original Pride and Prejudice bundle before paying this split. Neither remaining balance individually covered 10 USDC.

An initial three-source preparation did not produce a valid quote: Horizon's best path required less XLM than this engine's conservative direct-book allocation. The app refused the quote without payment. The successful flagship uses two sources and does not relabel that failed three-source attempt as success. Earlier real three-asset evidence remains in `../stellar-testnet/payment-engine.json`.

Public production flagship also passed all 11 journey checks at https://alio-sage.vercel.app/: 9.6 USDC + 0.4 controlled INK settled exactly 10 USDC, [0bfb57fa...](https://stellar.expert/explorer/testnet/tx/0bfb57fa16ed492741cf189a2226a3da8655c888293a06192b0a2d9b84f9e177), ledger 6450351, sponsor fee 300 stroops. `production-flagship/journey.json` records actual starting/spendable and final wallet balances, issuer identities, exact spent/max amounts and the verified proof. The original book bundle was downloaded and its SHA-256 checked before this flagship purchase. Neither remaining balance covered the total alone.

## 06. Independent merchant demonstration

Fieldwork is a separate controlled Node application with a distinct visual identity and settlement address. Its Pay with Alio form creates a merchant intent and redirects to the same hosted Checkout. A dedicated authorized automation signer paid it through the merchant HTTP API. Fieldwork independently fetched the receipt and delivered its actual interview guide, then acknowledged fulfilment. Transaction [13b9f567...](https://stellar.expert/explorer/testnet/tx/13b9f567687f2d44fcb6501d94fe6100b51316f115f04de323b28ba22d5fcca0), exact settlement 0.03 USDC. Five assertions passed; see `independent-merchant/results.json` and screenshots. This is not a commercial partnership or a separately hosted merchant deployment. Actual external webhook delivery remains unverified.

A separate fresh merchant HTTP suite passed six checks, including repeated creation/submission, receipt isolation, delivery acknowledgement and concurrent same-sequence submissions: `merchant/http-results.json`.

## 07. Liquidity classification

USDC is independently issued. INK and its maker offers are controlled by Alio: Level C, explicitly disclosed. XLM/USDC public-book evidence is retained, without asserting ultimate counterparty ownership. Independently funded EURC conversion remains blocked by asset acquisition. Local supplier simulations remain local tests and are not counted as real supplier fulfilment.

## 08. Feature verification matrix

See `verification-results.json`. Implemented interfaces are not classified as live-verified merely because they render. Testnet evidence from earlier work is explicitly historical. Freighter extension acceptance and mobile physical-device behavior remain unverified. Merchant self-service dashboard, automatic webhook scheduling, advanced routing and hosted x402 remain incomplete.

## 09. Test results

- Regression: 56 passed, 0 failed, 0 skipped, including 150 deterministic financial cases inside one test. Baseline was 52 passed.
- Responsive UI: 90 route/viewport combinations passed, plus six navigation/search/category/keyboard checks; zero JavaScript errors. This checks overflow and selected interactions, not full WCAG compliance.
- Local standalone Checkout: nine journey checks passed. Local 10-USDC flagship: ten checks passed.
- Hosted preview 1-USDC Checkout: nine checks passed.
- Hosted preview 10-USDC flagship: real Store delivery, split payment, resource and receipt passed; the first final refresh step hit a 30-second navigation timeout. A separate new-session recovery run then passed all five checks with zero new payments. The original timeout is retained in its journey report.
- Public production recovery: five checks passed again after the final production redeployment in a new browser session, zero new payment requests; same resource and original Store receipt restored.
- Public production flagship: 11 passed, 0 failed; complete Store delivery and multi-asset Checkout through Activity, zero browser JavaScript errors.
- Fresh independent merchant: five checks passed. Merchant API/concurrency: six checks passed.
- Manual selection: two live-quote browser checks passed with zero submissions.
- Wallet browser bundle build passed. Production dependency audit: zero vulnerabilities.
- No dedicated TypeScript or lint task exists in this native JavaScript project. Node syntax checks and the existing test/build commands were used.

## 10. Visual evidence

`responsive/` contains desktop/mobile captures for ten principal screens. `local/`, `local-flagship/`, `preview/`, `preview-flagship/` contain actual transaction-dependent reviews and receipts. `independent-merchant/` contains the separate merchant design. Homepage, mobile, Store and receipt captures were visually inspected. Store was compared against PDF page 02: original imagery, palette, card geometry and hierarchy are retained; new navigation/footer intentionally follow the restructuring brief. No pixel-perfect or full physical-device claim is made.

## 11. Deployment

Payment-verified preview: https://alio-6dtszpx9c-jesugbolahanmis-projects.vercel.app (Vercel protection retained; temporary authenticated automation used). Production is live and payment-verified at https://alio-sage.vercel.app, latest deployment https://alio-5acm5f7sf-jesugbolahanmis-projects.vercel.app, repository commit `fef7cfe` (runtime application code from `e2e8a3b`; subsequent changes are documentation/evidence). Latest heading/startup preview smoke passed all four routes at https://alio-jewrutyf9-jesugbolahanmis-projects.vercel.app. See `deployment.json`. Temporary preview automation access was revoked and local access files removed; deployment authentication remained enabled. PostgreSQL remains authoritative on Vercel; browser storage contains the disposable signer/session, not authoritative orders.

## 12. Outstanding limitations

No actual Freighter extension/device run; no multisignature acceptance; direct-book allocation only; no cheapest-route guarantee; missing independent EURC funds; no self-service merchant dashboard; no external deployed webhook receiver or worker; no success/cancel return URL configuration; Reloadly credentials absent and authenticated fulfilment unverified; hosted x402 disabled; account setup abuse budgets incomplete; global database lock limits throughput. The gift-card sequencing change is locally protected, but a complete paid-supplier-failure browser journey still needs authenticated supplier verification. The existing encrypted record-table migration remains sufficient; no normalized ledger/RLS schema is claimed.

## 13. Required user actions

Provide Reloadly Test Mode credentials through the hosting secret manager if supplier fulfilment is required. A merchant needs its own funded Testnet destination and public HTTPS webhook receiver for external notification verification. Actual Freighter approval/rejection and physical-device checks require a compatible wallet environment. No seed phrase or private key is requested.

## 14. Next engineering priorities

Complete dedicated wallet-provider acceptance testing; deploy a merchant receiver and reliable notification worker; add setup/sponsor abuse budgets; obtain an independent third asset; add safe pool/multi-hop routing with result verification; build authenticated merchant self-service; verify the payment-first Reloadly flow; migrate hosted x402 from the persistent local facilitator model. Testnet success does not establish production readiness.
