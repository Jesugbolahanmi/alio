# Alio Stage 2.15 — pricing and payment clarity

Implementation is committed and pushed on `codex/pricing-polish` (tested runtime `a09e817f81ef8646020487232470bca270acebcb`), based on the inspected `codex/fortune-wallet-test` revision `c39482d`. The inherited two-step x402 funding implementation is preserved. Its tiny-EURC setup fixture stays restricted to its original preview branch; automatic funding remains opt-in. Production was not changed by this stage. The separate Stellar/Paystack escrow prototype was not modified.

## Previous and new prices

All prices below are Testnet USDC with no monetary value. The new values are verified on the protected Vercel preview; production has not been repriced. The full content inspection and authority audit was written before implementation in [PRICING-AUDIT.md](PRICING-AUDIT.md). `prices.json` verifies that price is the only changed catalogue field; all original descriptions, authors, artwork metadata and file digests are preserved.

| Product | Previous | New | Reason |
|---|---:|---:|---|
| QR Studio API | 1 | 5 | 100-code API quota and JS/Python clients |
| Signal sounds | 1 | 2 | 12-WAV creative resource pack |
| Outline icons | 1 | 2 | 24 editable SVG icons |
| Wave backgrounds | 1 | 2 | 12 SVG backgrounds plus CSS |
| Invoice desk | 1 | 3 | Offline invoice productivity tool |
| Focus clock | 1 | 1 | Small timer; recommended inexpensive demo |
| Recall cards | 1 | 1 | Small study resource |
| JSON workbench | 1 | 3 | Small offline developer utility |
| Studio portfolio | 1 | 3 | Editable HTML/CSS template |
| Launch page | 1 | 3 | Editable HTML/CSS template |
| Pride and Prejudice | 1 | 1 | EPUB and original reading guide |
| Frankenstein | 1 | 1 | EPUB and original reading guide |
| The Picture of Dorian Gray | 1 | 1 | EPUB and original reading guide |
| The Adventures of Sherlock Holmes | 1 | 1 | EPUB and original reading guide |
| Dracula | 1 | 1 | EPUB and original reading guide |
| Treasure Island | 1 | 1 | EPUB and original reading guide |
| Jane Eyre | 1 | 1 | EPUB and original reading guide |
| Emma | 1 | 1 | EPUB and original reading guide |
| A Christmas Carol | 1 | 1 | EPUB and original reading guide |
| Moby Dick | 1 | 1 | EPUB and original reading guide |

No current product was raised to 10 or 15 merely for variation. Those exact totals are covered by engine tests, but no such tier is advertised in this catalogue. The existing 0.60 USDC + 0.40 INK starter is preserved and clearly described as enough for a 1-USDC item, not every product. Larger purchases require actual additional eligible funds.

## Price authority and exactness

Alio controls Store/QR prices in `catalog.json`. Merchant checkout uses authenticated merchant terms; Fieldwork's separately hosted 0.03 price is unchanged. External providers control Fortune and portrait amounts. Live paths determine asset conversions; the network and sponsor policy determine fees/reserves. Landing-page sliders remain explicitly illustrative and cannot construct payments.

Unpaid provider 402 challenges were verified directly: Fortune still requests 100,000 base units (0.01 USDC), and portraits 2,500,000 (0.25 USDC), with the pinned Testnet token and recipient. See `provider-challenges.json`. No external service payment was initiated in this stage. Fortune displays **1¢** and portraits **25¢**, each with its exact Testnet USDC amount and a no-monetary-value statement. Provider prices, settlement amounts and public portrait gating are unchanged.

The shared display utility uses integer units. Whole prices lose redundant zeros; fractional currency keeps useful decimal precision. Balances can show `≈ 9,998.81 XLM`, while exact details retain `9,998.8112948`. Tiny nonzero balances show `<0.01` with the exact value available, never zero. Contributions may be marked approximate in their short display, with exact quantities in payment details. Exact total, signed source maximums, transaction construction and receipt verification never use rounded display strings.

New Store quotes resolve price by SKU server-side, bind SKU/digest/price into the payment commitment and validate the snapshot before entitlement verification. Browser-supplied `price`, `amount`, `total` and `unit` fields are refused. Historical receipt commitments are unchanged. Purchased-product views and history show the original paid amount rather than today's price. An archived 1-USDC QR Studio purchase still verifies after the current catalogue price changes to 5.

Payment review shows the total, each source's USDC contribution, actual source quantities, exact signed maximums, merchant receipt and sponsored network fee. Wallet controls support optional source-unit caps and exclusions. External funding retains its explicit conversion-then-service boundary; it is not presented as an atomic transaction. Saved recovery and uncertain-status safeguards remain in place.

## Verification and classification

| Result | Classification | Evidence |
|---|---|---|
| Original production baseline | Implemented and verified | 83 tests passed before branch changes |
| Wallet branch baseline | Implemented and verified | 92 tests passed before pricing work |
| Final automated suite | Implemented and verified | 99 passed, no failures/skips; `automated-tests.txt` |
| All 20 product prices and original metadata | Implemented and verified | `prices.json`, local HTTP catalogue, unit quote tests |
| Exact 1, 2, 3, 5, 10 and 15 settlement totals | Implemented and verified in mocked tests | Signed synthetic envelopes/results; not live transactions |
| Price manipulation and protected HTTP paths | Implemented and verified locally | `local-http.json`; no payments |
| Before-production browser checks | Implemented and verified | `before-production/browser.json`, 92 checks |
| Local browser checks | Implemented and verified | `after-local/browser.json`, 92 checks, desktop/mobile screenshots |
| Final local browser pass | Implemented and verified | `after-local-final/browser.json`, 92 checks |
| Price history, source caps, review, cancellation and refresh UI | Implemented and verified with synthetic fixtures | `mocked-ui/results.json`, six checks; no real wallet acceptance |
| External current requirements | Implemented and verified | Actual unpaid 402 responses; no purchases |
| Liquidity investigation | Implemented and verified as a read-only snapshot | `liquidity-audit.json`, [findings](LIQUIDITY.md) |
| New zero-USDC live purchase | Implemented and verified locally on Testnet | `local-live-tolerance/live.json`; actual combined XLM/INK settlement and protected delivery |
| Hosted variable-price purchases | Implemented and verified | Actual 1/2/3/5-USDC settlements, protected delivery and replay refusal in `preview-live/live.json` |
| Historical purchase recovery | Implemented and verified | Original 1-USDC receipts for all 20 products; `historical-preview/acceptance.json` |
| Personal Freighter/Varial acceptance | Implemented and verified | User rejected and approved real wallet prompts; approved receipt independently verified in `../wallet-controls/manual-acceptance.json` |
| Vercel preview | Implemented and verified | Exact tested runtime commit, PostgreSQL and protection checks in `preview-security.json` |
| Production promotion | Implemented and verified | Published after real-wallet acceptance; production commit `f3a789162d7dba4808152ae39fabd974f02a0412` |
| Broader market/liquidity work | Deferred until after the hackathon | No new integration, liquidity manipulation or infrastructure |

The all-product unit test resolves every actual SKU through the Store adapter. Separate synthetic receipt tests cover every supported tier and reject changed totals. Existing regressions cover expired quotes, duplicate prevention, issuer checks, caps, recovery and protected delivery. Mocked browser rejection/refresh tests, if present under `mocked-ui/`, are explicitly synthetic and do not prove real wallet acceptance. No old Testnet transaction hash is relabelled as a new pricing-stage payment.

The synthetic browser test also found a pre-existing checkout-refresh issue: product selection could fall back to QR Studio. Product-specific wallet links now retain the SKU, so refreshing Focus clock checkout restores that product without a new connection or payment. Cancelling a quote and rejecting the synthetic wallet approval both resulted in zero submission requests.

## Visual evidence

Actual browser screenshots before/after are saved under `before-production/`, `after-local/` and the final local run. Fortune's cents presentation and QR Studio's new price were visually inspected. The original visual identity and layout remain; no full redesign was performed. The Store's obsolete “every product costs 1” statement was corrected. Local service availability reflects local environment flags; it is not proof that production provider availability changed.

## Recommended demonstration

Use **Focus clock, 1 Testnet USDC**. The automated local rehearsal passed with actual Testnet settlement; hosted acceptance also passed; personal-wallet acceptance remains a separate check.

1. Use a dedicated Testnet wallet with an authorized USDC receiving trustline, **zero USDC**, spendable XLM and Alio-issued INK. Verify full asset issuers. INK and its existing exchange offer must be labelled controlled demo credit.
2. Refresh balances and open Focus clock. Keep the INK limit at 0.40 and, for the captured market, try an XLM cap of 0.37. Caps are source units. Exclude any other sources. A fresh quote must demonstrate that neither capped source alone can cover the item and both contribute to the combined payment. The market can change; never silently relax caps.
3. Review the exact 1-USDC total, source quantities, contribution breakdown, merchant and sponsored fee. Both contributions must be positive. An unavailable quote is a failure to route, not permission to invent a rate.
4. For the user's Freighter/Varial wallet, let the user personally reject one approval, check that no payment was submitted, then review a fresh quote and personally approve it.
5. Confirm actual ledger settlement independently before downloading Focus clock. Refresh, reopen Activity and the receipt, and re-download through the protected flow without paying again.

`scripts/verify-pricing-live.mjs` prepares a dedicated ephemeral automated Testnet account without requesting, storing or logging a private key. Its explicit setup removes only that test account's starter USDC and adds Testnet XLM; its INK uses the existing Alio-controlled offer. It then checks the zero-USDC purchase. `ALIO_PRICING_ALL_TIERS=1` additionally tests the 2/3/5 tiers. The rejected invocation was not executed and created no new payment. Do not run this automatically against the user's wallet or repeat an uncertain attempt.

## Deployment status and remaining work

**Final preview:** https://alio-bhws04813-jesugbolahanmis-projects.vercel.app

**Production:** https://alio-sage.vercel.app ? unchanged. The pricing branch is public at https://github.com/Jesugbolahanmi/alio/tree/codex/pricing-polish . Tested runtime commit: `a09e817f81ef8646020487232470bca270acebcb`.

Git created the initial preview at https://alio-hgyx70rtp-jesugbolahanmis-projects.vercel.app . Actual tier purchases and historical recovery ran there. The final preview uses the same runtime commit and adds the existing `ALIO_EXTERNAL_SERVICES=fortune` flag; the initial Git preview had services disabled. Portrait remains unavailable, the tiny-EURC fixture remains branch-restricted, and automatic x402 funding stays opt-in. No external service was repurchased for these checks.

The final preview independently verifies its exact build commit, Testnet network, PostgreSQL storage, Fortune availability, portrait gate, private-file denial, client-price rejection and unauthorized-download denial. Both previews retain Vercel authentication. Temporary automation access was revoked after checks; both anonymous access and the revoked secret now redirect to authentication. See `preview-access-cleanup.json`. Users may need to sign in to Vercel to open the preview.

At the preview checkpoint, personal Freighter/Varial acceptance was **implemented but unverified**; the subsequent real-wallet acceptance and production release below resolve this gate. Browser discovery works, but attachment returns a requirement to update the Codex desktop app's network policy. The user must personally reject one approval, then authorize a fresh reviewed Testnet purchase and verify delivery. Automated disposable-account signing is not evidence of personal extension acceptance. Production is withheld until this acceptance is completed; no fake success or automatic promotion.

Rollback: production remains on its prior release, so this preview needs no production rollback. If later promoted and a defect is found, restore the previously verified production deployment through Vercel; preserve persistent orders and credentials, and reconcile uncertain hashes rather than repeat payments. Do not revert an existing paid receipt to today's catalogue price.

The earlier credit-related approval failures were resolved when workspace access returned. Rejected commands did not execute; existing journals were reviewed before any new test.

## Resumed verification

The first resumed attempt stopped during setup because the old local server lacked network access. The dedicated account remained absent from Horizon (404), with no submitted purchase. After restarting the server with network access, a combined payment reached Stellar but failed atomically with `op_over_source_max`; neither purchase leg debited the buyer. The sponsor paid the 300-stroop network fee. Independent failed-transaction evidence is in `local-live-network/failed-settlement.json`. No uncertain transaction was replayed.

Investigation found that disposable-wallet mode disabled slippage for all sources. The correction retains exact pricing only for controlled INK credit and applies the existing 50-basis-point tolerance to market conversions, always within signed source caps. A new regression proves both bounded XLM tolerance and the unchanged 0.60-USDC/0.40-INK starter. All 99 tests pass after this correction.

The corrected local zero-USDC test passed: Focus clock settled for exactly 1.0000000 USDC using two capped non-USDC sources. Transaction `66c7e9efa93c6e16962f9c50552f8242a36ba29ae37d21b5ba280ba3d8229f6a` was independently verified on Horizon; protected product bytes matched the catalogue digest, download-ticket replay and repeated submission were refused, and a fresh status restored the unique order. See `local-live-tolerance/live.json`. This uses a dedicated automated Testnet signer and does not claim personal Freighter acceptance.

## Hosted transaction evidence

These are **new pricing-stage Testnet purchases**, independently confirmed on Horizon. No real money was used. Each product was delivered through the protected flow with its SHA-256 matching the original catalogue.

| Product | Exact received USDC | Transaction hash |
|---|---:|---|
| focus | 1.0000000 | `43b81b6db5b90874cdd0595d460376e092519f7e1b5b3c17d68507b951c663a1` |
| signal | 2.0000000 | `4dbc5e3ed221a3b0ddb7894f299be05453e04d59175be272db1cf961128db61c` |
| invoice | 3.0000000 | `a147d83b7a858c1aac86eb00fc710492a40d3e30468c91a0f38e391e02825706` |
| qr-studio | 5.0000000 | `95ce02ab81fd523eea3d31d36bc92951f27fe58b89956937a4db23c5f098e3d6` |

The zero-USDC Focus buyer spent **0.3681593 XLM** (signed maximum 0.3700000), delivering 0.6132369 USDC through an observed pool, plus **0.3867631 INK**, delivering 0.3867631 USDC through the existing controlled offer. The seller received exactly 1.0000000 USDC. Neither capped source alone could fund the purchase. INK is controlled demo credit; XLM pool funding/operator independence is unverified. The sponsor covers the fee. Current liquidity can change and these numbers are evidence, not a guaranteed future rate.

Implemented and verified: catalogue tiers, exact display formatting, server price authority and quote binding, historical receipts, protected delivery, regression suite, zero-USDC two-source Testnet purchase, all advertised live tiers, and responsive layouts. Personal extension acceptance subsequently passed with the user and independent ledger verification. Blocked by external dependencies: browser attachment requires the desktop-app network-policy update; supplier credentials remain unavailable and gift cards stay gated. Deferred until after the hackathon: broader liquidity/supplier expansion ; production promotion subsequently occurred after acceptance. This is not a production-readiness claim.

Historical preview recovery completed: all 20 original receipts retain 1.0000000 USDC, all products re-download after reconnect, and invalid product routes return 404. The final browser harness additionally waits for image decoding before screenshots so delayed artwork is not mistaken for missing product art. One final-preview navigation initially timed out; the harness now waits for DOM readiness and verifies images explicitly. A read-only receipt comparison initially treated `1.0000000` and `1` as different strings; it now compares exact integer units. Neither retry initiated payments.

Final preview verification completed: **92 browser checks passed**, all 20 catalogue/detail prices match, nine viewport widths have no horizontal overflow, and no JavaScript errors were observed. Desktop/mobile screenshots are in `preview-final/`; decoded-background artwork captures are in `preview-artwork/`. Visually inspected Fortune at 390px (1 cent plus exact 0.01 Testnet USDC) and QR Studio at 1440px (5 Testnet USDC plus original related-product artwork). Final-preview read-only recovery verified all 24 receipts with no new payments. Public production `/config` still reports `0666aef5b7bc0e216ce4e51eab996ca45d9bd1fe`, Testnet and PostgreSQL.

Artwork capture passed 13 additional read-only checks. Temporary pricing automation access was revoked, preserving Vercel authentication; no personal wallet or private credentials were included in public evidence. Evidence-only follow-up changes do not alter the tested runtime commit. The production release remains withheld pending personal extension acceptance.

## Subsequent wallet acceptance and release

The earlier personal-wallet gate is now satisfied. The user rejected one real extension prompt, then approved a fresh Focus clock payment. Independent Horizon verification confirms transaction `5f685e451dcc592e96755942d95c2fd1990d47594b6eb1afde1672c5ea9ce44d`, exact 1.0000000 USDC and fulfilment ready. The accessible global Disconnect wallet menu and hosted-checkout button passed regression, browser and preview checks. See [wallet-controls report](../wallet-controls/REPORT.md) for current release status; earlier unchanged-production statements above describe the pricing-preview checkpoint.

Production was subsequently published at `f3a789162d7dba4808152ae39fabd974f02a0412` after the wallet acceptance gate passed. The latest release evidence is in [wallet controls](../wallet-controls/REPORT.md); the earlier preview checkpoint statements above are historical.
