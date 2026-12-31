# Alio Checkout

**Pay with what you have.** Alio combines supported Stellar assets in one checkout while the merchant receives the exact amount in their chosen supported settlement asset. Native Stellar path payments handle conversion and settlement atomically; the buyer approves one payment transaction.

Built for Stellar Hacks: Full Orbit. **Stellar Testnet only** — test tokens have no monetary value.

[Try Alio Checkout](https://alio-sage.vercel.app/checkout) · [Live Store](https://alio-sage.vercel.app/store) · [Integration guide](https://alio-sage.vercel.app/developers#integration) · [Source quickstart](docs/INTEGRATION_GUIDE.md) · [Fieldwork merchant demo](https://alio-fieldwork-sample.vercel.app/)

## Judges - guided multi-asset demo

**[Try the live demo](https://alio-sage.vercel.app/demo)** | **[Read-only proof gallery](https://alio-sage.vercel.app/demo#proofs)**

The guided demo and updated checkout are live on the submitted public site. Start with a disposable Testnet wallet; wallet setup, EURC preparation and purchase approval are separate steps. See the [published release checks](evidence/judge-release/REPORT.md).

- Start with a Testnet wallet holding **zero official USDC** and eligible **EURC + XLM**. The demo reads actual balances, including reserves/authorization, and checks zero total USDC again before quoting.
- Set source maximums, consent, and review the actual executable split for **exactly 1 USDC**. If a single source covers it, an optional smaller cap is derived from that live quote; accept it explicitly and request another quote. No split, rate, liquidity or success is manufactured.
- Approve once in the existing hosted checkout; one transaction contains the two strict-receive operations. Follow the verified Stellar Explorer receipt and download the field guide. Recovery reuses the original order; do not approve again while its status is uncertain.
- Optional: use **USDC + EURC to 1.2 XLM**, if current routes and balances allow. Public Testnet prices have no real-world FX guarantee.
- No prepared wallet? Create a disposable Testnet wallet, then explicitly review and approve EURC preparation on an enabled instance. Setup adds XLM and trustlines; preparation separately converts a capped amount of XLM into official EURC. A fresh-wallet run under three minutes is a target, not yet verified for this combined release. Do not request USDC for the zero-USDC example or send real money. The historical gallery needs no wallet and remains readable when live payment APIs fail.

The released application has also passed a bounded local Testnet purchase using EURC + XLM, with independently checked merchant credit and matching re-download. A protected hosted Preview also completed one real two-source payment, matching downloads and recovery across redeployment without repayment. That isolated acceptance deployment remains separate from the submitted public site. The public demo now has bounded EURC preparation enabled with durable storage and the existing funded Testnet operator. Uninterrupted three-minute completion remains unverified. See the report for exact evidence.

Current integration results and remaining release gates: [stabilization report](evidence/judge-stabilization/REPORT.md). Earlier results remain in the [historical Judge Demo report](evidence/judge-demo/REPORT.md).

### What we built during Stellar Hacks: Full Orbit

The public repository history available here starts on **26 December 2026** with release packaging/security commit `786602a`; it is not evidence of when every underlying prototype feature was originally authored. The existing product catalogue, wallet primitives and Stellar payment foundation are reused work; the supplied prototype's pre-repository development dates are not independently established.

The recorded hackathon iteration includes durable hosted merchant checkout and signed events (`f22c61a`), Fieldwork purchase recovery (`5e1f922`), documented zero-USDC settlement and merchant integration (`f26e18c`), alternate XLM settlement (`a544c80`), and persisted displayed spending caps (`9474691`). This isolated branch adds judge guidance, stricter two-source presentation, offline browser coverage and a public evidence gallery. See `git log --reverse --oneline` and the pinned evidence; no claim is made that Alio invented Stellar path payments. No demo video was supplied for this branch.

## Judge start here

1. Open [Alio Checkout](https://alio-sage.vercel.app/checkout), select **USDC** and **1 Testnet USDC** for the Alio Sandbox Studio field guide, or choose **XLM** and an allowed native XLM amount to exercise alternate settlement. EURC is verified separately but requires a merchant receiving trustline and is not available in the public sandbox.
2. Pick **Create a test wallet** for free Testnet XLM from Friendbot, or **Connect Freighter** (the wallet extension is now named Varial) with an existing funded Testnet wallet. New disposable wallets get official USDC/EURC trustlines, **not USDC or EURC balances**. Keep disposable keys in the original browser; no real funds or seed phrase are required.
3. Choose **Continue to payment**. Review the exact merchant amount, available routes, source limits and fee; approve only if the quote is executable. To test multiple sources, use a funded Testnet wallet with XLM and official EURC, set the preferred source order or limits, and start with zero USDC. For XLM settlement, choose 0.06 XLM, cap the XLM source at 0.05 XLM, and include eligible EURC if a live route exists. To exercise shared liquidity, choose 1.2 XLM, exclude XLM as a payment source, cap USDC at 1 and EURC at the current live 1-USDC-equivalent amount; the exact EURC conversion and route availability can change. Keep XLM reserves separately if the account is not sponsored. Never assume Testnet prices are real-world prices.
4. Confirm settlement and download the field guide. Reopen the same payment via Activity rather than creating a replacement if interrupted. If Testnet liquidity changes or Friendbot is unavailable, use the dated on-chain proof below; a quote alone is not a payment.

### Verified live: zero USDC, two assets, one payment

**28 December 2026, 06:01:26 UTC**, live release 2.1, commit [`c578619`](https://github.com/Jesugbolahanmi/alio/commit/c578619b587256e12306f5e27f0194a0b2558086). A fresh disposable buyer acquired official Circle Testnet EURC via existing public liquidity and had **0 USDC** before and after payment.

| Asset spent | Merchant receives |
|---|---:|
| 0.0050000 EURC | 0.2885925 USDC |
| 0.4424188 XLM | 0.7114075 USDC |
| **Exact total** | **1.0000000 USDC** |

Both strict-receive operations settled atomically in ledger 6482805; the merchant's observed USDC balance increased from 48 to 49. The sponsor paid 300 stroops. Alio delivered the field guide, and a repeat retrieval returned identical content and the same fulfilled receipt without another payment.

- [Official Stellar Testnet transaction](https://horizon-testnet.stellar.org/transactions/868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c)
- [Two on-chain operations](https://horizon-testnet.stellar.org/transactions/868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c/operations)
- [Machine-readable verification and limitations](evidence/live-multiasset/zero-usdc-2026-12-28.json)
- After `npm ci`, run `npm run verify:proof` to verify the public Horizon transaction, operations and fresh buyer's pre-payment USDC history without secrets or submitting transactions.

This was real Testnet execution through the live sandbox checkout API with an automated disposable signer, not a physical wallet-extension run or an independent commercial merchant. Both routes used existing public liquidity pools, with no new liquidity seeded for this test; ultimate pool-provider ownership is not established. Testnet prices are not commercial valuations. No mainnet claim.

**Repeat validation:** [a second hosted zero-USDC payment](evidence/live-multiasset/repeat-usdc-2026-12-28.json) independently settled exactly 1 USDC in ledger 6486164; the buyer remained at zero USDC and delivery was recovered byte-identically. The XLM demo selector also passed a [local candidate acceptance test](evidence/live-multiasset/xlm-demo-candidate-2026-12-28.json), ledger 6486286; that test is not a hosted production result. A separately sponsored buyer with **literal zero XLM and zero USDC** paid 0.0000405 EURC to settle exactly 0.06 XLM, with verified delivery in [ledger 6486345](evidence/live-multiasset/zero-native-xlm-candidate-2026-12-28.json). Reserve sponsorship for that account is part of the controlled test setup, not automatic public wallet onboarding.

### Verified separately: XLM and EURC merchant settlement

The same released source was exercised through an **isolated local merchant API configuration** against real Stellar Testnet on Dec 28. The two merchant IDs selected different settlement assets; both had zero buyer USDC and each settled through a direct payment plus an atomic path-payment operation.

| Merchant requested | Buyer spent | Exact merchant credit / ledger |
|---|---|---|
| XLM | 0.0500000 XLM + 0.0004728 EURC | [0.0600000 XLM / 6484733](https://horizon-testnet.stellar.org/transactions/76289f1e9ea0065465b022b8b35b8b13e7255e94a640723265cfaeedb0cbb419) |
| EURC | 0.0010000 EURC + 0.0531834 XLM | [0.0050000 EURC / 6484736](https://horizon-testnet.stellar.org/transactions/9026fe2f3588af984b0d4a52c654e18ee8a6e5298a430707df0f2fb15eccc7dc) |

[Sanitized verification and receipts](evidence/live-multiasset/non-usdc-2026-12-28.json). Actual ledger credits, receipt amounts, duplicate-submit hashes and separate fulfilment acknowledgements were checked. These transactions used existing public liquidity and disposable automated Testnet accounts; they do **not** establish hosted non-USDC merchant onboarding, independent commerce, commercial prices or Mainnet readiness.

### Verified candidate: USDC + EURC into XLM, with zero buyer XLM

A fresh sponsored disposable Testnet account had zero native XLM, 1 USDC and 0.0006763 EURC (quoted at 1 USDC at test time). The upgraded Alio merchant API combined 0.9655243 USDC and 0.0006497 EURC, delivering **exactly 1.2000000 XLM** via two strict-receive operations in one atomic transaction. Both source maxima were respected, duplicate submission returned the same verified receipt, and fulfilment was acknowledged. [Ledger 6486638](https://horizon-testnet.stellar.org/transactions/b68360de18ce907fd26faf15c9a8d03037436729fec5711d5c64cb40ecebc150) · [Evidence](evidence/live-multiasset/shared-pool-xlm-api-2026-12-28.json).

The isolated judge checkout then repeated the exact **1.2 XLM** invoice with two non-XLM sources in [ledger 6486671](https://horizon-testnet.stellar.org/transactions/045bf91bc47dd28e856084077abef00e840316b1132276afd3bc1b398274f451); the field guide was delivered, identical on redownload, without a second payment. [Sandbox proof](evidence/live-multiasset/shared-pool-xlm-sandbox-2026-12-28.json).

The shared-pool fallback admits only two approved sources in the same direction, direct plus one bridge hop. It computes and rechecks a conservative bound from aggregate pool depth and refuses other overlaps. Exact receiving amounts and source maxima are enforced atomically by Stellar. This is an isolated candidate test, not a hosted production result, Mainnet pricing or a commercial pilot.

## What Alio does

- **One checkout, fragmented balances:** use native XLM and pinned official Circle Testnet EURC/USDC. Current eligibility is conservative; unsupported issuers and retired INK are refused; only a narrowly bounded two-source shared-pool exception is allowed for overlapping routes.
- **Merchant settlement:** exact configured settlement amount in one classic Stellar transaction (hosted USDC; separately verified local XLM and EURC), bounded source amounts, explicit wallet approval, and fee sponsorship. The merchant need not accept every source asset.
- **Trust and recovery:** revalidate quotes, bind payment terms to the signed transaction, verify the actual Stellar result, record payment and fulfilment separately, recover interrupted delivery without charging twice.
- **Merchant integration:** server API for creating intents, hosted checkout, idempotent settlement, signed webhooks, status and fulfilment. Fieldwork is a separately hosted controlled merchant sample, not a claim of commercial adoption.
- **Store and services:** twenty real downloadable Testnet products at 1–5 test USDC, with QR Studio API entitlements; Daily Fortune uses separate exact-USDC x402. Pet Portrait and Reloadly gift-card checkout remain unavailable.

## Source and architecture

```
Browser wallet / disposable Testnet account
  -> hosted checkout: review quote and sign once
  -> payment/ : asset identity, live routes, allocation, preflight
  -> Stellar Testnet : atomic path payments + fee bump
  -> verified receipt -> persistent intent -> fulfilment / signed webhook
```

| Path | Purpose |
|---|---|
| [payment/](payment/) | Routing, quote construction, authorization, settlement verification, intent recovery and notifications |
| [smart/](smart/) | UI, Store adapter, wallet/session and protected product delivery |
| [fieldwork/](fieldwork/) | Separate example merchant and secure order reconciliation |
| [migrations/](migrations/) | PostgreSQL persistence |
| [tests/](tests/) | Routing, payments, auth, recovery, integration and UI regression tests |
| [docs/](docs/) | Architecture, merchant integration, setup and limits |
| [evidence/](evidence/README.md) | Dated tests, receipts, reports and historical artifacts |

## Run and verify

Node.js 22.14+ recommended. This credential-free suite uses no paid catalogue secrets and submits no new transactions:

```sh
npm ci
npm run test:public
npm run verify:proof   # optional read-only online verification; Testnet history may reset
```

`npm run test:public` runs public regressions including Judge preparation, checkout locking and synthetic concurrency checks. `npm run test:recovery` exercises isolated storage, intent and recovery fixtures. Current counts and browser results are recorded in the [stabilization report](evidence/judge-stabilization/REPORT.md). These do not establish live settlement or configured paid-catalogue acceptance. The existing dependency junction was reused; no dependency installation was performed. See [operator setup](docs/OPERATOR_SETUP.md) for protected catalogue requirements.

## Evidence and integrations

- [Evidence index](evidence/README.md) — current multi-asset proof, release evidence, coverage, and explicitly historical INK receipts.
- [Payment architecture](docs/PAYMENT_ENGINE.md) · [Merchant quickstart](docs/INTEGRATION_GUIDE.md) · [Merchant integration](docs/MERCHANT_INTEGRATION.md) · [API reference](docs/API_REFERENCE.md) · [Testnet setup](docs/TESTNET_SETUP.md) · [Known limitations](docs/KNOWN_LIMITATIONS.md).
- [Fieldwork merchant recovery report](evidence/fieldwork-recovery/REPORT.md) — durable recovery, authenticated redelivery, and duplicate protection using a previously paid order.
- [Current UI verification](evidence/ui-final-refinement/REPORT.md) — responsive and context-safe checkout, with measured loading and physical-device limitations.

No mainnet, cross-chain or real-funds flow is enabled. Testnet liquidity and receipts may change after resets; payment proof and fulfilment proof are distinct. The unfinished four-asset development branch is not part of the released engine.
