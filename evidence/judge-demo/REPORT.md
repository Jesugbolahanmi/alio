# Judge Demo candidate — 29 December 2026

This is an isolated, **not deployed and not fully live-accepted** candidate. Production still reports `9474691b234ff32c4bd32d1e778959c75cbf6499`, matching the fetched `origin/main` used to create `feat/judge-demo`. The public `/config` was rechecked during this review; see [baseline evidence](deployed-baseline.json). No push, merge, deployment, production configuration/database change, wallet funding or new transaction submission was performed.

## Implemented and independently verified

- `/demo` with four explained stages, two existing wallet options, consent, actual account discovery, source caps, exact invoice, optional XLM settlement and a read-only gallery. `/judge` remains a compatibility alias. The homepage retains **Try Alio Checkout** as primary and adds **Try the live demo** as secondary.
- Zero total official USDC is required for the primary flow. A funded trustline alone is insufficient. EURC and XLM both need positive authorized spendable balances. The server's balance, issuer, signature and settlement checks remain authoritative.
- A one-source quote cannot expose demo payment approval. A live EURC-only quote can suggest a smaller EURC maximum (half its quoted estimated source debit, rounded down to seven decimals). The user explicitly accepts that maximum and requests a new quote. The new quote must contain positive EURC and XLM contributions, with EURC's **USDC output below the invoice** and XLM's output equal to the exact remainder. There is no comparison of EURC units with USDC units, fixed rate or invented conversion. The UI explains that these preferences deliberately exercise a split; it does not claim each individual balance was insufficient.
- The receipt summary also checks the verified proof flags, network, buyer, merchant, quote/payment association, confirmed hash/ledger, exact settlement identity/amount, two distinct positive sources, positive destination contributions and source maxima. A receipt missing this evidence is marked for review without requesting another payment. The browser fixture now exercises that summary and distinguishes settled-but-undelivered from fulfilled.
- The existing hosted checkout decodes and reviews the actual unsigned envelope and commitment before approval. Merchant destination/asset/amount binding remains intact. The purchase uses the existing engine, not a new settlement mechanism.
- Stable demo-order UUID saved before creation; retry after a lost response reuses it. Pending payments reconcile the original intent, with at most three automatic status refreshes and no automatic resubmission. A new UUID is allowed only after explicit action on a matching definitively cancelled demo order. Settlement and delivery states remain separate; delivery failure does not invite another payment.
- 110 public regressions passed, including 14 new Judge Demo tests. 36 Chromium scenarios passed using **synthetic API and inert wallet fixtures**, including all nine requested widths. No real signing occurs in these browser tests; the returned unsigned fixture would be rejected by a real backend.
- Five historical receipts were independently rechecked with public Horizon GETs: transaction success/network, operation identity and same transaction hash, source issuers/positive amounts, exact same merchant settlement, credit effects, fee/payer, current merchant balances and recorded balance-delta arithmetic. Recorded source limits are checked where available. Fresh primary/repeat buyer history establishes no prior official-USDC credit. These were existing transactions, not new execution by this branch.

### Historical ledger results

| Example | Ledger | Sources / exact merchant credit | Scope / delivery evidence |
|---|---:|---|---|
| Zero USDC | 6482805 | 0.0050000 EURC + 0.4424188 XLM → 1.0000000 USDC; two operations | Hosted automated API test; recorded byte-identical field-guide retrieval |
| Repeat zero USDC | 6486164 | 0.0050000 EURC + 0.0776282 XLM → 1.0000000 USDC; two operations | Hosted automated API test; recorded byte-identical retrieval |
| Alternate XLM | 6486671 | 0.9654590 USDC + 0.0006495 EURC → 1.2000000 XLM; two operations | Isolated local sandbox API test; recorded byte-identical retrieval |
| EURC settlement | 6484736 | 0.0010000 EURC + 0.0531834 XLM → 0.0050000 EURC; two operations | Local merchant API; fulfilment acknowledgement only, no independent file-download evidence |
| Sponsored zero-native example | 6486345 | 0.0000405 EURC → 0.0600000 XLM; **one source/operation** | Controlled local candidate; recorded starting zero XLM and byte-identical retrieval; not a two-source example |

The exact hashes, per-operation outputs, fee/payer and recheck time are in [historical-verification.json](historical-verification.json). The gallery includes pinned source evidence and Explorer/Horizon links for every example. Existing public liquidity was used; ultimate liquidity-provider ownership is not established. Testnet rates are not commercial prices. Current merchant balances do not reconstruct historical absolute before/after snapshots. Product delivery digests and starting-balance snapshots are recorded application evidence unless explicitly independently checked above. The EURC example's delivery acknowledgement is not a file download. No gallery entry grants an entitlement.

A plain HTTP client received 403 from Stellar Expert. A fresh Chromium navigation returned HTTP 200 and the exact transaction/network title: [Explorer check](explorer-check.json). Horizon independently returned the full ledger records; the Explorer application's initial shell is not substituted for that verification.

## Tests and exact commands

Commands below ran from this worktree. Node/npm child environments excluded application credentials and `.env` was not loaded. Public regressions retained Windows `SystemRoot`, `PATH`, `TEMP`, `TMP`, disabled the Node compile cache and npm update/audit/funding notices. The first over-sanitized public run omitted `TEMP`/`TMP` and failed on `C:\WINDOWS\temp` permissions; restoring permitted temporary-directory variables produced the passing run. No validation was relaxed.

```text
node --test tests/judge-demo.test.mjs
# 14 / 14 passed
npm run test:public
# 110 / 110 passed; 0 skipped; about 8.98 seconds
npm run verify:proof
# PASS: original zero-USDC proof; public read-only Horizon requests
node scripts/verify-judge-proofs.mjs
# PASS: five historical payments; public read-only Horizon requests
python -B -I -S tests/judge-browser.py
# 36 scenarios passed; real Chromium UI, mocked API/extension, 0 real transactions
git diff --check
# passed
git diff --exit-code 9474691 -- payment smart/engine.mjs smart/review.mjs smart/funding.mjs smart/reconcile.mjs smart/storage.mjs evidence/live-multiasset
# empty diff, exit 0
```

See [public regression output](public-regressions.txt), [original proof output](public-proof-verification.txt), [expanded verification](historical-verification.json) and [browser results](synthetic-browser-results.json).

`npm ci` was inspected but not run in this worktree: `node_modules` is an ignored junction to an existing installed dependency directory. Running it here could replace another worktree's dependencies. The package lock and dependencies are unchanged. A clean dependency installation remains a separate verification step; do not treat this as a fresh-install run. On an independent clean checkout with no junction, `npm ci` remains the documented installation command.

Browser coverage includes fresh no-wallet, nonzero-USDC/missing EURC, account-service outage, existing-wallet return route, user rejection with zero submissions, review/approval/download/refresh, lost creation response with same UUID, lost submission response recovering the same payment, delivery outage, one-source refusal and lower-cap requote (including EURC specifically), liquidity/provider errors, expiry, bounded pending checks, explicit cancelled-order restart, definite failure and optional XLM. Public tests also exercise incorrect merchant destination/issuer/amount, caps and signed-review rejection. These browser tests mock settlement and do **not** establish live atomic execution for the new UI.

Widths checked for no overflow and completed synthetic journey: **320, 375, 390, 430, 768, 1024, 1280, 1440, 1920**. This is desktop Chromium emulation, not physical iPhone/Safari or full screen-reader acceptance. Reduced-motion mode was enabled. Controls have labels, status live regions and focus styling; exhaustive assistive-technology testing remains outstanding.

### Screenshots and visual review

- [Before homepage](home-before.png) / [after homepage](home-after.png): actual local browser rendering; “before” serves the deployed-baseline homepage module with synthetic data. These are not production screenshots.
- [Desktop EURC-cap review](synthetic-review-single-eurc-1280.png): visible positive contributions, source maxima, exact USDC settlement and explicit approval.
- [320px payment review](synthetic-review-happy-320.png) / [390px confirmation](synthetic-happy-390.png).
- [No-wallet demo](synthetic-no-wallet-1280.png), [pending recovery](synthetic-pending-1280.png), [delivery outage](synthetic-delivery-outage-1280.png).

The desktop homepage/review and narrow payment screenshots were visually inspected. Testnet stays visible; source amounts and long identifiers wrap; no horizontal overflow was found. Every synthetic capture is visibly labelled and must not be used as live transaction evidence. `/demo` did not exist on the baseline, so there is no before screenshot of that route.

## Implemented but unverified

- Fresh physical Freighter/Varial ownership/approval acceptance through this candidate and real field-guide delivery/recovery following that approval.
- New disposable wallet preparation, interrupted Friendbot/setup recovery and expired-session/disconnect behavior through this new entry point. These reuse existing implementations; browser mocks did not execute key generation, funding or setup signatures.
- Fresh live two-source quote/execution for this UI, current public liquidity and the optional alternate live payment. Historical settlement does not verify today's executable routes.
- A complete empty-profile real-user duration. Synthetic happy scenarios took **1.333–2.444 seconds**, excluding real onboarding/provider/wallet delays, and cannot support the three-minute claim. Three minutes is a target, not a measured live result.
- Fresh clean installation and production/serverless persistent-state behavior for this branch. The full configured `npm test` suite was not run; `test:public` is the named safe suite.

## Blocked by an external dependency / approval

- The user needs wallet/funding setup. No new funding or payment approval was assumed. Actual EURC faucet availability and public conversion routes are external dependencies.
- Existing wallet setup supplies free XLM and official trustlines, **not EURC**. The current setup API has no general consented XLM→EURC acquisition entry point. If Circle does not offer EURC on Stellar Testnet, the guided alternative is blocked; the historical proof gallery remains available. No USDC was transferred into a buyer wallet to manufacture a zero-USDC demonstration.
- The user must personally review any new wallet transaction and authorize funding/submission. Until then, live acceptance and measured fresh-user completion remain open release gates.

## Deferred

Automatic EURC acquisition, liquidity creation, CETES/four-asset work, payment-engine changes, production fixes from the separate checkout-lock patch, a demo video, full assistive-technology/physical-device testing, publication and deployment. No unrelated escrow/Paystack prototype or dirty worktree was modified by this work.

## Change summary

- `smart/judge.html`, `judge.css`, `judge-app.mjs`: guided route, actual balance/cap consent UI, setup limitations, recovery and read-only proof rendering.
- `smart/judge-core.mjs`: pure source/readiness/cap/retry/context guards; no transaction construction or submission.
- `smart/judge-proofs.mjs`: curated historical public evidence; unused by live quote/settlement authorization.
- `smart/checkout-app.mjs`, `checkout.html`: Judge-only presentation gates, cap integration, receipt/delivery copy and bounded status refresh; existing review/sign/submit validation preserved.
- `smart/platform.mjs`, `app.mjs`, `routing.mjs`: homepage entry and fixed local wallet-return paths. No arbitrary return URLs or settlement routing changes.
- `smart/server.mjs`: six static allowlist entries only. No API/action change.
- `tests/judge-demo.test.mjs`, `judge-browser.py`, `judge-browser-fixture.mjs`, `tests/checkout-ux.test.mjs`, `package.json`: isolated tests/unsigned fixtures; existing public regressions retained.
- `scripts/verify-judge-proofs.mjs`: credential-free read-only ledger verification.
- `README.md`, integration/setup/limitations docs and evidence index/report/screenshots: reproducibility, scope and limitations. Original historical evidence is unchanged.

## Local preview and manual acceptance

The current preview is **http://127.0.0.1:4347/demo**. The preview process was started without production credentials or `.env`. Opening the page alone performs no payment. Existing wallet setup/purchase actions can use Testnet only when the user explicitly chooses them.

To restart in this worktree using the same isolated environment (PowerShell):

```powershell
$env:PORT='4347'
$env:ALIO_ORIGIN='http://127.0.0.1:4347'
# Use a shell with no production credentials or populated .env.
node smart/server.mjs
```

1. Open `/demo` in the Chrome profile containing Freighter/Varial, on Stellar Testnet. Use a separate zero-USDC wallet. Do not share keys.
2. Choose a free disposable wallet or connect the existing wallet. Read the setup consent before the existing **Create a test wallet** action. Return to `/demo` after setup.
3. Obtain authorized EURC only if the official faucet offers Stellar Testnet, retaining spendable XLM after reserves. Otherwise stop the live path and use **Explore verified payments**. No purchase payment is needed to diagnose setup.
4. Refresh balances and confirm the displayed actual zero USDC. Set maxima and consent. If EURC alone covers the invoice, accept its quote-derived lower cap and requote. Require positive EURC/XLM outputs summing to exactly 1 USDC.
5. Check the product, actual merchant destination and issuer in settlement details, both source maxima, fee/sponsorship and expiry. Reject one review if testing rejection; then request a fresh quote for the same order. Approve only once.
6. If uncertain, **Check existing payment** rather than pay again. After confirmation, download the file, check its bytes and re-download after refresh. Independently inspect both operation records under the same confirmed transaction hash and exact merchant credit. Record the public hash/reference and real elapsed time. A confirmed payment with unavailable delivery stays delivery-pending.

## Proposed release / rollback and risk

Do not push this branch until the Vercel Git integration's branch/preview behavior has been reviewed: a branch push may trigger a deployment. Keep the local branch reviewable, perform the manual gate above, verify the clean install, and obtain approval before creating any hosted preview, merge or promotion. No production configuration/DB migration is required by this UI change. On approved release, deploy the reviewed commit to the correct Alio project and recheck `/config`, `/demo`, existing checkout and recovery. Preserve persistent order state.

Rollback, if separately approved, should promote the known prior deployment `9474691...` without deleting purchase data, then reconcile any existing payments. Do not reset wallets or erase intents. This branch does not change the payment engine or historical evidence, but changes browser integration and user guidance; live onboarding remains the main release risk. Existing global storage/advisory-lock behavior is inherited, not solved here. **Do not call this fully verified, production-ready, or a proven sub-three-minute live journey.**

## Follow-up audit fixes

- Persist validated Judge Demo preferences before requesting quotes. Reload restores reduced caps, source order and explicit exclusions; wallet/mode mismatches fail closed.
- Refresh untouched balance-derived defaults after funding while retaining explicitly edited caps. Wallet changes clear the previous wallet's defaults.
- Replace the disconnected-wallet checking message with connection guidance.
- Reset the checkout wallet marker on disconnect/reconnect so the same wallet reloads its saved preferences.
- Added synthetic browser regression cases for funding refresh, explicit-cap retention, same-wallet reconnect and reduced-cap reload, plus a pure persistence/ownership regression.
- `npm run test:public`: 111 passed, 0 failed. Targeted browser checks passed. No real signing, funding, transaction submission or deployment was performed. Live-wallet verification remains outstanding.

Full browser rerun: 38 synthetic cases passed, including nine viewport widths (320 through 1920px). The initial full run stopped on a reused synthetic quote expiring; the harness now generates fresh unsigned fixtures per scenario without changing application expiry enforcement. `git diff --check` passed; no payment engine or server files changed.
