# Retired-asset removal

INK is no longer eligible as a new payment source, destination or intermediate asset. Legacy issuer arguments and extra-asset configuration cannot re-enable it. Old unsigned quotes using retired assets are refused during preflight. Already-submitted payments are reconciled without retrying charges.

Fresh wallet pages and balances expose only native XLM and pinned official Circle Testnet USDC/EURC identities. The Store credit control, issuer label, test-token starter promise and treasury-funding action have been removed. Disposable setup uses Friendbot XLM and buyer-owned official trustlines. The bootstrap does not create an issuer, maker offer, liquidity pool or invoice-funding transfer. Existing accounts, balances, offers and trustlines have not been removed.

Read-only historical setup and asset decoding preserve genuine old receipts, including their actual INK spending. This is intentionally visible in historical evidence and receipts only.

106 regression tests passed, including retired-source rejection before network calls and strict setup validation. The protected preview passed fresh-page inspection and a genuine capped Testnet purchase. The dedicated account started with zero USDC/EURC, spent XLM and delivered exactly 1 USDC to the merchant; the protected Focus clock ZIP matched its catalogue digest. See preview/testnet.json and preview/ui.json. No real funds were used. This was an automated test signer, not a new extension acceptance check.

The separate unfinished four-asset v3 engine remains outside this release. CETES has not been enabled by this change.
