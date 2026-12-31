# Judge Demo stabilization — 31 December 2026

## Scope and preservation

Candidate: `feat/judge-demo`, HEAD `0da562a1fa48b3ea077f25a0cd2bc4e52fdaef79`, with uncommitted candidate changes. This is a working-tree verification, not verification of a published commit. No merge into main, push, production deployment or production configuration change was performed. The follow-up below includes explicitly authorized bounded Testnet execution and protected Preview deployments.

The checkout locking/recovery changes from release `0806349` were integrated against common baseline `9474691`, preserving the existing Judge work. Original affected files were backed up before integration in `../.local/judge-before-integration-20261231-190648`. The payment engine, routing implementation, separate escrow project and unfinished four-asset work were not modified. Prior evidence was preserved; current synthetic output uses a separate ignored directory.

## Implemented and verified locally

- Integrated short request locks, transactional intent creation, journal-before-dispatch and recovery authorization checks from the release candidate. Network waits no longer hold the shared request lock for the integrated flows.
- EURC preparation now performs network work outside that lock. Each journal update compares the complete original session under the lock and checks competing pending payments before committing. Concurrent approval attempts cannot both dispatch; stale recovery cannot replace a newer confirmed record. The signed envelope is committed before dispatch.
- Deferred checkout validation rejects a preparation that became pending after the request began. Session changes and unrelated newly saved orders are preserved through rejection of stale work.
- Disabling new preparation preserves authorized status reconciliation and receipt display, and permits explicit cancellation of an unsigned quote. Public references do not authorize access; session ownership remains mandatory.
- Judge tabs share a stable order reference using Web Locks and local storage. Legacy per-tab references are retained; conflicting histories fail closed and point to Activity. Explicit cancellation clears only a matching definitively cancelled order.
- Hosted EURC preparation has a separate default-off opt-in and requires database configuration plus a valid encryption key. Server startup retains its hosted HTTPS/storage checks. No hosted flag was enabled. Configured credentials alone do not establish database connectivity; acceptance below remains required.
- Updated README, setup and integration guide to describe the separate preparation approval, current controls and timing limitations accurately.

## Commands and results

All Node verification used an environment limited to `SystemRoot`, `PATH`, `TEMP`, `TMP`, and `NODE_DISABLE_COMPILE_CACHE=1`; no environment files were loaded. Synthetic transaction construction/signatures in fixtures were local-only. No test broadcast a transaction.

| Command | Result |
|---|---|
| `npm run test:public` | 151 passed, 0 failed; `test-public.txt`. |
| `npm run test:recovery` | 16 passed, 0 failed; `test-recovery.txt`. VM-module warning is expected. |
| `python -B -I -S tests/judge-browser.py` | 45 passed; `judge-browser-results.json`. Actual Chromium UI, intercepted static files and API responses, fresh synthetic contexts; no external requests or wallet profile. |
| `python -B -I -S tests/browser-recovery.py` | Passed Chromium cross-tab coordination, refresh, lost response and explicit replacement. |
| `python -B -I -S tests/run-browser-acceptance.py` | 9 passed, 0 errors; existing checkout recommendation, mobile, rejection, uncertain submission, empty balance and expiry checks. |
| `node tests/build-fixture.mjs 0da562a1fa48b3ea077f25a0cd2bc4e52fdaef79` | Passed isolated encrypted 20-product packaging fixture. The supplied hash labels fixture metadata; it does not claim the dirty candidate is that committed source. Real paid inventory was not used. |
| `git diff --check` | Passed; Git reports ordinary LF/CRLF normalization warnings. |

Browser coverage includes preparation success/cancel/upstream outage/lost response, wallet return, cap refresh and explicit cap edits, quote rejection, one-source rejection, deliberately capped two-source review, pending/failed/cancelled payment states, lost create/submit replies, delivery outage, re-download, and optional XLM settlement. Responsive checks cover 320/375/390/430/768/1024/1280/1440/1920 widths. Preparation specifically covers 320/390/430/1280. These prove UI behavior under fixtures, not executable liquidity or live settlement. Desktop preparation/confirmation screenshots were visually inspected; the full mobile capture was also inspected, with overflow assertions across the stated widths. Selected captures are stored beside this report.

## Preview

- `http://127.0.0.1:4347/demo`: current local source; preparation flag off. Started with a clean environment and no credentials loaded.
- `http://127.0.0.1:4358/demo`: resumed existing isolated Testnet sandbox after copying current source, retaining existing private state and operator accounts. No account was created or funded and no transaction was submitted by resuming it. Manual approval buttons can initiate Testnet actions; only approve after reviewing the actual quote.

Both `/demo` routes returned HTTP 200 during this verification. Background process lifetime depends on the local machine. A browser still needs live service availability and funded, valid Testnet operator accounts for the full flow.

## Historical live evidence and remaining gates

The recorded Dec 29 receipt `efc95125acaae13ad08888558ccd60225c5c2fc952044c9bb8175c1e9b360d28`, ledger 6511368, reports EURC and XLM contributions in one confirmed payment delivering exactly 1 USDC. The recorded browser result includes a field-guide download and matching re-download. This was an earlier candidate and reused an already prepared wallet for its successful timed run. It does not verify fresh setup, current code or hosted behavior.

The initial public Horizon recheck was blocked by an approval-service usage limit. After service access returned, the historical receipt was independently rechecked successfully; see `historical-recheck.json`. Configuration JSON access was separately rejected because it could retrieve readable values; a permitted metadata-only listing was used instead. No secret values were printed.

Original gates (see follow-up status below):

1. Read-only independent recheck of historical receipts and both source operations after access is restored; Testnet history can reset.
2. Fresh disposable-wallet acceptance of the combined code, from setup through EURC preparation, rejection/cancellation, one purchase approval, exact on-chain merchant credit and actual download. Record full timing; do not reuse the earlier prepared wallet to claim three minutes.
3. Hosted preview with isolated encrypted PostgreSQL: recovery after restart/redeployment, concurrent requests, durable signed journal, fee sponsorship and current merchant trustlines. Then verify the actual hosted route and delivery journey. Local configuration tests do not establish this.
4. Configured real protected catalogue acceptance and deployment review. Synthetic packaging does not prove availability of all paid files in a deployment.

The original offline-only report is superseded by the follow-up below. The candidate is not approved for production promotion. Do not alter caps, auto-resubmit uncertain envelopes, enable unfinished assets, or grant delivery from redirects to bypass these gates.


## Authorized follow-up: real Testnet and hosted persistence

The user explicitly approved one preparation capped at 5 XLM and one purchase of 1 test USDC capped at 5 XLM plus 0.001 EURC. Setup failure and an unavailable route submitted neither operation. Current Testnet liquidity required approximately 245 XLM for the old fixed 0.001-EURC target. Preparation now checks a fixed bounded list of smaller output quantities using actual strict-receive routes, chooses a quantity within the unchanged user cap, and displays it for separate approval. Submission revalidates that exact quantity, route, signature and maximum. An offline regression covers changing prices without raising the cap. No payment-engine/routing rewrite or liquidity seeding was introduced.

The fresh disposable wallet completed setup, approved one preparation, then was resumed after correcting a test-harness cap that exceeded its smaller actual EURC balance. Alio correctly refused that excessive cap. The resumed test did not repeat preparation and submitted exactly one purchase. This is functional fresh-wallet evidence with an interruption; uninterrupted three-minute completion remains unverified.

- Buyer began and ended with zero official USDC.
- Preparation: **2.3301608 XLM ? 0.0000100 EURC**, transaction `b4c3ef0af9697e381def63e943f5216d48af021f078d884753b571ee009b806b`, ledger 6543841.
- Purchase: **0.0000017 EURC ? 0.5135092 USDC**, plus **0.3731968 XLM ? 0.4864908 USDC** in the same confirmed transaction `0cfca71ade692325fb0cd7d0ca64db1158df7febee443e22e222283341fdef5c`, ledger 6543859.
- Merchant's independently observed USDC balance increased from **1 to 2**. Public account operations show only one merchant payment transaction containing the two contributions.
- Delivery: **531 bytes**, SHA-256 `a7037996410525f23fe1d1d360afc34dd49d8bfaf0a0bc0a1d2e5c6c31deddad`; repeated download matched. The actual confirmation/mobile screenshots were inspected.
- `live-current-verification.json` records the independent public ledger checks, limits and evidence boundary. No extension or mainnet acceptance is claimed.

Protected hosted Preview: **https://alio-3772i5cjn-jesugbolahanmis-projects.vercel.app/demo**, snapshot **47e1a68de47918e4eaab969770d46cee0921eea9**, in an ignored separate snapshot repository. The user's candidate working tree was preserved. Production remains at the observed public commit `9474691b234ff32c4bd32d1e778959c75cbf6499`; no production deployment command was executed.

The Preview uses the unique namespace `preview/judge-20261231-8bc9d0/`. New namespacing is optional and rejected outside Preview or for invalid paths; the existing production/default preview prefixes are unchanged. Offline tests prove it cannot read or enumerate production or another preview's records. The private build acceptance script proved encrypted writes/reads and rollback, then a second deployment found both the prior synthetic build marker and a challenge created through the first deployment's runtime API. The latest snapshot repeated those checks. Secret, source and private catalogue paths returned 404; the unauthenticated worker returned 401. All 20 actual encrypted product packages passed the hosted build's integrity check. Deployment protection remains enabled. Hosted preparation and external merchants are disabled.

This proves hosted database persistence and runtime/build continuity, not a hosted paid checkout. Remaining release gates are a separately approved hosted payment/delivery/recovery acceptance with isolated funded operator configuration, and an uninterrupted timed fresh-wallet journey if the three-minute claim is retained. Do not promote this protected storage-acceptance Preview directly to production: it intentionally has isolated records and preparation disabled.


## Hosted acceptance setup authorized separately

The user approved a further hosted preparation (at most 5 XLM) and one hosted 1-USDC purchase (at most 5 XLM plus 0.001 EURC). Automatic approval review rejected exporting the existing local test-operator keys. That command was not executed. Instead, the private Preview build generated a fresh operator directly in encrypted Preview PostgreSQL; no private operator keys were exported or printed.

Dedicated public accounts:

- Sponsor: `GD7UTC74LLBEWU6WPNRH4ZDY6ZVBLWPDYYXIRK7YQV2UCIQZK7OY4I4F`.
- Merchant: `GAMTKB6THRKUKEKAFUEM4K6YHPESFCW5HOQ2E52VWW4G2U3CZ2GE3SOC`.

Both were activated with free official Friendbot funds. Python funding requests returned 403; the application's native Node client succeeded, and activated-account checks prevented repeat funding. The merchant's sole USDC trustline transaction was journaled before dispatch and confirmed during the private build. No liquidity or invoice balance was seeded.

Hosted acceptance snapshot: `2eef8a1725671948df0d18a5e9d39d294c3b70ca`, protected origin `https://alio-iju2cy8ig-jesugbolahanmis-projects.vercel.app`. Only this isolated Preview has hosted preparation enabled. The project-wide and production configurations were not changed.

The browser harness forwards actual hosted requests through authenticated Vercel CLI transport. It does not mock the API, balances or quotes and does not expose authentication credentials to the browser. Transport body/header files and browser-held disposable keys are ignored private test artifacts. Initial protected-asset loading attempts timed out before any signature; serialized requests and bounded subprocess timeouts were then added. These transport timings are not a public three-minute benchmark. Final payment outcome is recorded separately when available; setup alone is not payment acceptance.


## Hosted payment, delivery and redeployment outcome

The approved hosted purchase settled on Stellar Testnet. Independent public Horizon checks verified:

- **One hosted preparation** acquired 0.0000100 official EURC within the approved 5-XLM maximum. See `hosted-live-verification.json` for the actual debit and receipt.
- **One hosted purchase** spent **0.0000017 EURC + 0.3634212 XLM** and credited the dedicated merchant **exactly 1.0000000 USDC** in the same confirmed transaction: `3755702eb3174b60e9a6b9556293d751007d65ad540d329a4d7f350792410846`.
- The fresh buyer began and ended at zero official USDC. Its public operation history shows exactly two merchant-bound operations belonging to that one transaction; there was no duplicate purchase.
- The real 531-byte field guide downloaded and re-downloaded with SHA-256 **6535ad52f2a7d2de4e97bd7f1756ddc634f1fa3ed68d05d34637f428350870e2**.
- The dispatch journal contains exactly one setup signature, one EURC preparation submission and one checkout submission.

The all-in-one hosted browser test recorded a generic resource-load console error at its final assertion, so its raw report correctly remains failed. Its saved result nevertheless contains both byte-identical downloads and the confirmed payment. A separate **read-only** browser recovery then reopened the paid checkout, displayed confirmation and downloaded identical content: **passed, zero failed requests, zero page errors, zero signed dispatches** (`hosted-readonly-result.json`). No new quote or payment was allowed by that recovery transport. The confirmation/mobile capture was inspected.

A further isolated deployment required the original order to remain `SETTLED` and `FULFILLED` with the exact same transaction hash; that build check passed. Its runtime API then restored the same download using the original authorized test session, with matching SHA-256 and no payment request.

Final protected acceptance Preview: **https://alio-frsxpu2po-jesugbolahanmis-projects.vercel.app/demo**, snapshot **406e54ce41af29baed598fcb6f273bc112f376cf**. Hosted preparation is disabled on this final recovery Preview. The earlier protected acceptance version is retained as deployment history. Database test records and receipts were preserved. No production command, main merge or push was performed, and no private operator key left encrypted cloud storage.

The hosted settlement/delivery/persistent recovery gates now have real evidence. Remaining limitations: uninterrupted three-minute performance was not established (authenticated CLI transport adds substantial overhead), the first combined browser run's resource error remains documented, and physical extension acceptance is not part of this disposable-wallet test. The acceptance snapshot includes a Preview-only build checker and isolated database namespace; **do not promote it directly to production**. Release preparation must use the normal application build/configuration and require explicit production approval.


## Normal release packaging follow-up

Prepared a separate ignored 118-file normal-build package and removed the acceptance-checker packaging exception. Public regressions (151), recovery regressions (16), synthetic encrypted-product build, module syntax and relative-import/package-integrity checks passed. No new payment or deployment occurred. See `NORMAL-RELEASE.md` for exact commands, source identity, configuration boundaries and remaining release work. The dirty source still requires an intentional reviewed commit and normal-config Preview before production approval.
