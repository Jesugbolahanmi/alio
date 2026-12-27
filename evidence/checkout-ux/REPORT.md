# Focused checkout UX release

Base: deployed commit `712a56c`. Implemented in the separate `codex/checkout-ux` worktree. Unfinished four-asset settlement changes in `marketplace` are preserved and excluded from this release.

## Changes

- Landing hero explains multiple source assets becoming one USDC merchant payment, explicitly labelled illustrative. Actual wallet balances appear in checkout. The separate twelve-second demonstration waits for Play.
- Navigation prioritizes Checkout, Store and For merchants. Disabled Gift cards is absent from primary navigation and the landing ecosystem; available API services remain discoverable through the footer.
- Hosted checkout reads real balances, then requests an unsigned recommendation. Buyer sees source spending limits and exact merchant settlement before the Pay action. Source selection, ordering and caps remain available under Change payment assets.
- Empty spendable wallets bypass liquidity search and show funding/reconnect actions. Backend also rejects an empty spendable snapshot before requesting paths. An unfunded account's Horizon 404 is translated into this same empty-wallet state.
- Mobile checkout condenses order metadata, retains the Testnet badge and keeps payment actions sticky. Screens captured at 320, 390, 430 and 1440 CSS pixels. These are Chromium responsive checks, not physical iPhone testing.
- Quote commitment, wallet ownership, explicit signing, atomic operations, sponsor verification, exact settlement verification, receipts and recovery are preserved. A failed or uncertain submission cannot display another Pay action. Expiry disables the quote.

## Verification

- Full baseline regression plus one new backend guard test: see regression.txt.
- Browser integration: results.json. Synthetic merchant, balances, unsigned quote and extension responses. Simulated rejection causes zero submissions; approval submits once; confirmed refresh does not resubmit; pending recovery has no Pay action; empty wallet requests no quote; expiry disables Pay.
- Browser screenshots are synthetic test evidence, not new on-chain transaction evidence. Original public receipt material and existing payment architecture remain unchanged.
- No new live payment or real extension acceptance is claimed for this UX-only release.
- Encrypted catalogue build validates all twenty product digests. Plaintext product archives remain excluded from deployment and Git.

## Release

Deployment verification will be recorded separately after preview and production checks. The four-asset engine remains a separate unfinished phase and is not presented as released by this UX change.
