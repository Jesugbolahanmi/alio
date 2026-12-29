# Alio evidence index

Start with current, dated evidence rather than browsing the entire archive. Each report distinguishes live Testnet results, synthetic fixture tests, historical receipts and limitations.

| Evidence | Scope |
|---|---|
| [Dec 28 zero-USDC multi-asset live proof](live-multiasset/zero-usdc-2026-12-28.json) | Current engine, fresh disposable buyer, two actual pool-backed path payments, exact 1 USDC settlement, fulfilment/re-download; automated signer |
| [Dec 28 non-USDC settlement proof](live-multiasset/non-usdc-2026-12-28.json) | Isolated local merchant API using released source, real Testnet XLM and EURC credits, two operations per payment, verified receipt and fulfilment acknowledgement; not hosted non-USDC onboarding |
| [Dec 27 INK retirement](retired-asset/REPORT.md) | New payment allowlist and Friendbot setup; earlier single-source XLM→USDC acceptance |
| [Dec 27 Fieldwork recovery](fieldwork-recovery/REPORT.md) | Separately hosted controlled merchant: secure recovery, signed event redelivery, prior paid download recovery; no new payment |
| [Dec 27 UI refinement](ui-final-refinement/REPORT.md) | Context preservation, responsive checks and reported live performance; synthetic wallet-response tests distinguished from real physical extension |
| [Configured Fieldwork regression logs](fieldwork-recovery/unit-regression.txt) | 121/121 reported in configured operator workspace |
| [Earlier phase-2 engineering report](phase-2/completion/FINAL-REPORT.md) | Historical implementation and acceptance; older routes/assets may no longer be eligible |
| [Merchant API verification](phase-2/completion/MERCHANT-VERIFICATION.md) | Historical sample merchant settlement, notification and retry evidence |

The new acceptance proof has no private key, session token, checkout capability or real-funds movement. The earlier INK transactions preserve their genuine original asset identities and are historical only. Do not imply that INK is currently supported, that a successful historical receipt proves current liquidity, or that the separate unfinished four-asset engine is deployed. The screenshots and logs are retained for provenance, not required downloads for judging.

## Judge Demo candidate (not deployed)

See [Judge Demo report](judge-demo/REPORT.md) for the isolated baseline, 110 public regressions, synthetic browser journeys and their limitations, and the [read-only five-payment ledger recheck](judge-demo/historical-verification.json). The gallery uses the original `live-multiasset` records without changing them. Live wallet approval and empty-profile completion timing remain gated on authorized funding and personal approval.
