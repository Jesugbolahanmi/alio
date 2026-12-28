> Current release: new payments exclude INK. Historical USDC/INK receipts remain verifiable. New disposable accounts use official Friendbot XLM and buyer-owned USDC/EURC trustlines; no issuer, maker offer or treasury invoice grant is created.

# Alio payment engine

Alio Store now consumes a catalog-independent payment engine in `payment/`. Existing USDC/INK receipts, x402, wallet authentication, sponsored onboarding, delivery bundles, and the separate escrow project remain supported.

## Boundaries

- `network.mjs`: fixed Testnet configuration and network assertions.
- `assets.mjs`: full asset identities, explicit issuer policy, spendable balances, liabilities, trustline authorization, receiving capacity, sponsored reserves.
- `allocation.mjs`: exact integer allocation, exclusions, spending order, spending caps, slippage and operation budget.
- `engine.mjs`: public SDEX depth, strict-receive discovery, quotes, transaction construction, preflight, sponsorship, independent execution verification, actual debits and receipts.
- `review.mjs`: shared browser/server transaction review and memo commitment.
- `intents.mjs`: durable merchant intents, idempotency, settlement attribution, recovery, separate fulfilment, signed notifications.
- `http.mjs`: authenticated merchant API and per-merchant rate limits.

`smart/engine.mjs` is the store adapter. It supplies the product's server-authoritative price and bundle digest, then invokes the reusable engine. The core engine imports no product catalog or delivery code. Historical quote/receipt validation stays available for existing purchases. Gift-card checkout retains its legacy adapter pending a separate settlement-before-supplier refactor.

## Allocation and limits

All authoritative arithmetic uses BigInt units of 10^-7. Values must fit signed Stellar int64 amounts. Quotes settle exactly the requested amount directly to the merchant. Direct settlement is preferred; remaining assets follow explicit customer preference, then deterministic identity order. The v2 allocator tries exact strict-receive routes, bounded strict-send cap probes and alternative allocations within each source balance and customer limit, including slippage.

This is a conservative feasible-allocation strategy, **not a global minimum-cost optimizer**. Costs in unrelated asset units are not comparable without an independently defined valuation model. The UI and API expose supported-asset exclusions, per-asset caps and preferred order. Retired assets cannot be re-enabled by a browser preference or legacy issuer argument.

The v2 engine accepts executable direct and multi-hop Horizon paths through approved assets; actual execution may use SDEX offers or liquidity pools. Pair-disjoint Horizon route allocation remains the first choice. When that search cannot allocate an ordinary merchant payment, a constrained fallback permits exactly two approved non-settlement sources sharing a same-direction terminal pair: a direct leg and a single bridge hop. It reads two identified public constant-product pools, prices both outputs against a conservative post-aggregate reserve state, applies the per-source limits and maximum 1% depth rule, and refreshes aggregate bounds during preflight. Other overlap, unapproved issuers, ambiguous/missing pools, and unsafe depth are refused. Self-funding retains the pair-disjoint policy. Horizon top-five paths can omit approved direct paths; this fallback is a calculated bound, not a venue commitment or transaction simulation. A preflight refresh checks balances, receiving capacity, sequence, quote-ledger hash and current depth; Stellar atomically enforces all send maxima even if liquidity changes after preflight. A quote is not an execution guarantee.

Native XLM subtracts reserve `(2 + subentries + sponsoring - sponsored) * baseReserve` and selling liabilities. The fee sponsor pays transaction fees separately. Credit assets subtract selling liabilities and require full trustline authorization. Unknown issuers remain visible but ineligible; new asset support requires a reviewed change to the pinned server policy.

## Authorization, settlement and recovery

One classic transaction contains direct payments and strict-receive conversions. The buyer signs once. Its hash memo binds quote ID, buyer, merchant, asset identity, exact settlement, source sequence, expiry, sponsor, quote-ledger hash and allocation. Browser and server inspect every operation. The sponsor accepts only the exact quoted transaction and a valid buyer signature, then adds a capped fee-bump envelope. Submission rejects non-Testnet transaction objects and rechecks the remote passphrase.

Settlement verification checks signed inner/outer identities, buyer, sponsor, recipient, operation count, amounts, asset issuers, memo, time bounds, ledger and execution XDR. Path-payment send maxima are never reported as actual debits: actual offer and pool claims are verified from the result. Receipts include both hashes, ledger, fee, payer and actual amounts.

The signed envelope is journaled before submission. A timeout enters recovery and never initiates a replacement payment. Reconciliation rechecks the exact hash. A missing hash can only be cleared after expiry with an unused buyer sequence in a sufficiently recent account/ledger snapshot. Unresolved sequence consumption stays reviewable. Merchant transaction-attribution records are unique by inner hash under the existing database request lock. Store reconciliation now records settled orders even when a bundle is unavailable; delivery remains separately pending and can retry without payment.

## Persistence and deployment

The existing PostgreSQL adapter encrypts private records using AES-256-GCM and a server-side key. Primary keys plus a session advisory lock serialize writes across workers. The local file adapter is development-only; hosted startup refuses to run without PostgreSQL and the encryption key. This is a global lock with limited throughput, not a high-volume architecture. No schema migration is required: new intents and attribution records use the existing private records table.

Run `npm run test:public` for the credential-free suite, or the original `npm test` with the authorized catalogue configured. `npm run verify:proof` verifies the Dec 28 live proof through public read-only Horizon requests. Older live scripts and receipts that rely on INK are historical; do not use them to re-enable INK or generate new controlled liquidity. None of these scripts is imported by the application.

## Sources consulted

- [Stellar path payments](https://developers.stellar.org/docs/build/guides/transactions/path-payments)
- [Strict-receive path API](https://developers.stellar.org/docs/data/apis/horizon/api-reference/list-strict-receive-payment-paths)
- [Fee-bump transactions](https://developers.stellar.org/docs/build/guides/transactions/fee-bump-transactions)
- [Stellar operation requirements](https://developers.stellar.org/docs/learn/fundamentals/transactions/list-of-operations)
- [Official Stellar USDC Testnet configuration](https://developers.stellar.org/docs/platforms/stellar-disbursement-platform/api-reference/retrieve-stellar-info-file)
- [Circle USDC issuer list](https://developers.circle.com/stablecoins/usdc-contract-addresses)
- [Circle EURC issuer list](https://developers.circle.com/stablecoins/eurc-contract-addresses)
- [Stellar x402 quickstart](https://developers.stellar.org/docs/build/agentic-payments/x402/quickstart-guide)
