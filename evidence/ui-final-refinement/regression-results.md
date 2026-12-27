# Regression results

Baseline: 106 tests passed. Final Node regression suite: **109 passed, 0 failed, 0 skipped** (regression-final.txt). Three new pure UI tests cover validated context, documentation routing and exact spendable display. Existing timing/display expectations were updated for the requested autoplay cycle and exact precision; security assertions remain intact.

Local browser acceptance: local/journeys.json contains 19 grouped checks, including all fifteen requested journeys; 154 route/viewport cases, all twenty products, keyboard/reduced-motion checks and no unexpected page errors or failed requests. The previous nine-journey checkout verifier was updated for new intentional autoplay/funding-link behavior and also passed. All extension signatures, test-wallet setup and financial responses in these browser tests are **synthetic**. They submit no real network transactions.

Build validates all twenty deliverable products and their catalogue digests. Scope verification pins financial source hashes and confirms unfinished four-asset worktree status and tracked diff remain identical. Only smart/server.mjs change is a static stylesheet mapping. No financial calculations, routes or verification modules changed.

Actual hosted read-only checks and existing paid re-download recovery are recorded separately. No new chain/supplier purchase is needed for this UI release. A fresh physical Freighter/Varial rejection/approval is unverified in this release; earlier user acceptance is historical evidence only.

Preview: all nineteen groups, 154 cases and twenty products pass against actual deployed frontend files. Final run has zero page errors/failed requests/retries; initial network timeout findings are documented in preview/verification-notes.md. Latest local harness confirmation also passes nineteen groups and 44 cases.

Startup follow-up: full suite repeats **109 passed, zero failed/skipped** (regression-loading.txt); final presentation subset **12 passed**; final preload UI run repeats nineteen groups/44 responsive cases, no page errors. First live full synthetic browser run: nineteen groups/44 cases, twenty products, zero page errors and failed requests. Final loading-source live verification uses actual anonymous requests and canonical source checks; payment fixtures are not misrepresented as real signing.
