# Checkout context verification

The UI context validator allows only three field-guide amounts (1/5/10), known catalogue SKUs or restricted local return destinations. Query/history context is never financial authority. Backend invoice terms and quote verification remain authoritative; extra financial fields are discarded. Hosted private tokens remain in their original fragment and are not copied into generic wallet URLs.

Verified locally with synthetic API/wallet responses:

- 10-USDC field guide: selection ? connect ? refresh ? Back ? Forward ? ownership connection ? original selection ? server-authorized hosted invoice. No QR Studio/Focus substitution and no purchase on connection.
- 5-USDC field guide: disposable setup resumes exact selection, separate payment approval remains required.
- Focus Store product: connection preserves the exact SKU.
- Generic header wallet: neutral chooser with no default product purchase.
- Hosted invoice: inline setup, reconnect, manual limits and cancel review retain original invoice; empty wallet performs no quote search.
- Rejected signature: zero submits. Approved synthetic signature: exactly one submit. Pending/confirmed refresh: no duplicate payment; status recovery remains available.
- Docs/footer supported-assets links resolve to actual documentation, never wallet/product routes.

Preview/live results use the same fixture checks against deployed frontend assets and are marked synthetic. Existing genuine paid-result recovery is verified separately using an authorized test account, without new payment. Real extension prompts on the new UI remain unverified.

Final live anonymous source d05bea3: genuine HTTP catalogue/config requests, 5 and 10 USDC selection and wallet refresh, documentation anchor and responsive header pass without API stubs. The full connection/rejection/approval sequence remains simulated; real-wallet approval was not repeated in this release. Genuine already-paid recovery passed on the live backend with zero new payment.
