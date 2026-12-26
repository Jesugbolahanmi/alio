# Alio product vision

Alio is reusable payment infrastructure. Alio Checkout is the flagship product. Alio Store is the first merchant.

**Pay with what you have.** Combine eligible wallet balances into a single payment. You choose what to spend. Merchants receive what they accept.

The current implementation supports Stellar Testnet only. A payment is a server-authorized immutable obligation: buyer, recipient, settlement asset, amount, expiry and maximum source spending are reviewed and bound into one classic Stellar transaction. Settlement verification and digital fulfilment are separate states. Unknown outcomes require reconciliation of the original transaction, never an automatic second charge.

The former solver, bounty and Paystack escrow project remains separate in the parent workspace. It is not part of Checkout.

## Experiences

- `/`: payment infrastructure homepage; clearly labelled interactive illustration, replaced by actual spendable balances for connected wallets.
- `/checkout`: controlled sandbox purchase entry, permitted amounts 1, 5 or 10 Testnet USDC.
- `/pay/:id#capability`: hosted merchant checkout with wallet discovery, automatic or manual source limits, exact review, signing and verified confirmation. Keep the full capability URL private.
- `/store` and `/store/products/:sku`: preserved 20-product marketplace.
- `/services`: preserved x402 services, with hosted availability disclosure.
- `/gift-cards`: Reloadly sandbox, disabled without credentials.
- `/activity`: authenticated Store, merchant, API and gift payment activity.
- `/activity/:id`, `/receipt/:id`: authenticated payment details and downloadable execution receipts.
- `/developers`: implemented merchant API, authentication, idempotency, integration and recovery guidance.
- `/merchants`: controlled merchant configuration and integration entry. A self-service dashboard is not implemented.
- `/help`: payment recovery guidance.

Legacy hash links remain supported. `/checkout#id/token` redirects to the new hosted route. Server routing supports direct refresh. Merchant API creation returns the new hosted checkout URL.

## Honest product boundaries

Supported assets are exact issuer identities, not ticker symbols. Spendable balance does not imply an executable conversion route. Current allocation uses direct SDEX books, prioritizes settlement units and respects exclusions, source caps and preferred order. It does not promise globally cheapest execution, pool-only routes or multi-hop split optimization.

INK is a controlled Alio Testnet asset. The starter disposable wallet is a demonstration, not a representation of a customer's real funds. Its browser-held signer is not recoverable after site data is lost.

Signed merchant notifications exist, but an external receiver and retry worker must be configured. Gift fulfilment now follows verified payment; an authenticated Reloadly sandbox order still needs credentials and live verification. Hosted x402 remains disabled. Actual Freighter extension and physical-device verification remain outstanding.
