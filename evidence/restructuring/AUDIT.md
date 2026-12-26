# Restructuring implementation audit

Date: 2026-12-26. Repository: `marketplace`. Parent escrow code was not edited.

## Baseline

Clean repository at `5eeee35`; Node ESM application using npm, Stellar SDK 17.5.0, Freighter API 6.0.2, encrypted PostgreSQL records and Vercel Node functions. Baseline regression: 52 passed, 0 failed, 0 skipped. Existing receipts and evidence remain historical artifacts. Previously rendered 18-page PDF references remain in `evidence/reference`.

Working foundation: integer arithmetic, direct-book multi-asset allocation, strict-receive route confirmation, one atomic transaction, sponsor inspection, server verification, persistent merchant intents, private product delivery, QR credentials and classic catalogue. Existing x402 works in a persistent local Node service and is disabled on Vercel. Reloadly lacks credentials. Full merchant self-service, external webhook deployment, advanced split routing and actual extension verification were incomplete.

## Changes

Checkout now leads the homepage and navigation. The Store remains intact under a first-class route. New browser history routing preserves legacy links. Hosted checkout uses the shared payment engine with manual exclusions, caps and order. Controlled sandbox orders deliver a genuine text resource after verified settlement. Merchant payments join authenticated Activity with private details and receipts. Store receipts use the existing verified order data. Supplier ordering moved after verified payment and retains its original durable reference on recovery.

A discovered navigation race was fixed: an in-flight balance read previously caused the process-wide busy gate to refuse wallet restoration. The persistence lock now governs requests; read requests may retry lock contention. Signed submissions are never automatically retried. Fee sponsorship has persistent daily caps, globally per sponsor and per buyer, idempotent by transaction hash.

## Preservation

Catalogue and bundle files were not changed. Search, categories, sorting, product details, QR Studio, protected downloads, original artwork, existing order checks, recovery, x402 adapters and supplier adapter were preserved. The new header/footer intentionally follow the restructuring brief; marketplace cards retain the original reference design.

## Reference consultation

Implementation follows the official Stellar [path payment guide](https://developers.stellar.org/docs/build/guides/transactions/path-payments) and [fee-bump guide](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions). Existing direct-book limits remain explicit; native protocol capabilities are not automatically advertised as implemented routes.
