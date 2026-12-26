# Phase 2 progress

Baseline: 26 December 2026, `main` at `65f663e`, clean working tree. Existing regression: **56 passed, 0 failed, 0 skipped**. The parent escrow project is outside the change scope. Current application versions: Stellar SDK 17.5.0, Freighter API 6.0.2, x402 2.35.0, pg 8.23.1.

## Implementation checklist

- [x] Read the Phase 2 directive, audit shared engine, persistence, wallet, supplier and service architecture.
- [x] Run the unchanged 56-test baseline.
- [x] Preserve a deterministic reproduction of book-only versus executable-path pricing.
- [x] Implement bounded path discovery, exact caps and edge competition checks.
- [ ] Extend preflight, browser review and multi-hop/pool claim verification coherently.
- [ ] Verify real Testnet paths and classify issuer/funding/liquidity independence separately.
- [ ] Prepare actual Freighter acceptance and assist wallet-only actions.
- [ ] Strengthen onboarding budgets and supplier readiness/recovery.
- [ ] Implement hosted x402 without in-memory signing continuations.
- [ ] Deploy separately hosted Fieldwork, safe returns and durable signed notifications.
- [ ] Implement merchant onboarding and scoped persistence where safe.
- [ ] Run new regression, live, browser and hosted tests; record exact limitations.

## Initial findings

The allocation stage calculates affordability solely from SDEX asks **before** asking Horizon for paths. A cheaper pool or multi-hop path can therefore never rescue the rejected allocation. Preflight repeats book-only pricing, while result verification accepts only source-to-terminal claims. All three layers must change together. Existing historical fixtures remain on the legacy validation path.

Classic path operations cannot pin a particular venue. The new routing layer will conservatively prohibit shared unordered asset-pair edges between admitted operations, rather than claiming independently quoted overlapping routes are jointly executable. Unknown route/counterparty provenance will remain Class U. No classic transaction simulation claim is made.

External steps are independent blockers, not reasons to stop engineering: real wallet approval, provider login/secret entry, independently sourced third-asset funding and provable counterparty independence.

## Wallet acceptance update

The connected external wallet completed two independently verified Testnet purchases. Native Chrome/extension control subsequently became available and was used to reject an Outline icons signature request. The rejected hash was absent from Horizon, buyer sequence/balance were unchanged, and no additional purchase entitlement appeared. Corrected misleading pre-approval confirmation wording and returned explicit signature refusal to the wallet screen; repeated and visually inspected that flow. See `FREIGHTER_ACCEPTANCE.md` for exact scope and remaining cases. Regression suite: **66 passed, 0 failed, 0 skipped**, including a new strict-receive output-integrity case. These local changes have not been deployed.
