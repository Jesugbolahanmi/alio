# Wallet controls and extension acceptance

The connected-wallet button now opens a global wallet menu with the public address, Wallet overview and Disconnect wallet. It is available across marketplace pages and supports Escape, outside click, keyboard focus and mobile widths down to 320px. Hosted merchant checkout also has a Disconnect wallet button.

Disconnect clears the active browser wallet and local quote/timer state, attempts to expire an external-wallet server session, and retains saved demo credentials, purchase records and pending transactions for recovery. It does not revoke extension permissions or cancel a submitted transaction. If the server is unreachable, local disconnection still works; no claim of successful remote session revocation is made.

Verification: 99 regression tests passed. Ten isolated browser checks passed, including a synthetic signature rejection with no submission, seven-width menu sizing, Escape focus, retained demo recovery data, disconnected refresh and hosted-checkout disconnection. These fixtures do not replace real extension acceptance. Screenshots at 390px and 1440px were inspected.

Real wallet rejection: the user reported ?Wallet signature cancelled or refused. No payment was submitted by Alio.? Server inspection observed the Focus quote still unsigned, wallet ready, and only the two earlier purchases. The user then approved a fresh payment and reported ?Your purchase is ready.? Independently fetched Horizon receipt `5f685e451dcc592e96755942d95c2fd1990d47594b6eb1afde1672c5ea9ce44d` confirms exactly 1.0000000 USDC at ledger 6459945, with fulfilment ready. The agent did not sign this wallet transaction.

The actual user-approved split spent 0.0000006 Testnet EURC plus 0.5950931 XLM. This is observed Testnet liquidity with no monetary value, not a real-world EURC exchange-rate claim. The separate XLM/INK controlled demo remains documented in the pricing report.

Rollback target recorded before release: `dpl_Ggn6TxTgLotuptUpqkXVQuKzTLSg` (`alio-p8bq0556q-jesugbolahanmis-projects.vercel.app`), commit `0666aef5b7bc0e216ce4e51eab996ca45d9bd1fe`. No persistent purchase records should be deleted during rollback.

## Production release

Published to https://alio-sage.vercel.app at commit `f3a789162d7dba4808152ae39fabd974f02a0412` after preview checks and real-wallet acceptance. The public site independently reports that commit, Testnet and PostgreSQL; all 20 catalogue prices match the authoritative file and the global disconnect control is served. Fortune remains available; portrait and gift suppliers remain gated. See `production-smoke.json`.

The first production page probe during deployment propagation did not yet contain the new header; a fresh HTTP 200 response and repeated build/catalogue checks then passed. No payment was repeated. Post-release browser and historical-recovery reports are stored alongside this report.

Rollback limitation: the archived pre-pricing release predates the new purchase commitment. Its compatibility with newly priced receipts is not verified. A rollback must retain compatible payment verification and persistent state for new orders; do not assume restoring the old UI alone can verify every new receipt.

Final production acceptance passed: 92 responsive/page-price checks with no JavaScript errors, 10 isolated wallet-control UI checks, and original-price receipt verification, protected download and reconnect/re-download recovery for all 20 existing products. No replacement purchases were made. Sources: `production-ui/results.json`, `production-recovery/acceptance.json`, and `../pricing-polish/production-wallet-release/browser.json`. Final evidence follow-up changes only reports and the test harness; deployed application runtime remains `f3a789162d7dba4808152ae39fabd974f02a0412`.
