# External service funding on Stellar Testnet

The default remains exact USDC. Set ALIO_X402_FUNDING=1 in an isolated Testnet preview with ALIO_EXTERNAL_SERVICES=fortune to exercise automatic conversion. Keep portrait checkout disabled pending separate privacy, provider and delivery acceptance. The deployment requires existing protected storage, sponsor and product configuration. No new secret or schema migration is needed.

## Payment boundaries

1. Authenticate the wallet. Check the current provider challenge against the curated service policy. The server derives the target from that policy and checks the USDC contract identity.
2. Subtract spendable USDC after liabilities. An authorized receiving trustline and enough capacity are required. Sufficient USDC skips conversion. Missing trustlines require separate setup.
3. Route only the shortfall through eligible non-USDC sources. The existing bounded router excludes overlapping edges. Each leg uses strict receive with a capped debit. All outputs return to the buyer. Review each asset, issuer and maximum before signing. The funding memo binds the order, request fingerprint and amount. Ordinary checkout still rejects self-payments.
4. Recheck sequence, balance and approved routes. Apply existing sponsor budgets, record the fee-bump hash before sending, and verify the envelope, signatures and actual exchange claims on Testnet. Unknown outcomes remain pending. Checking Activity reads the ledger without resubmitting.
5. Recheck the provider challenge and balance before preparing the separate service authorization. If cancelled, the conversion remains in the customer's wallet. Only verified external settlement and validated delivery unlock the product. The receipt includes both proofs. Do not count the acquired USDC twice.

## Preview acceptance

Use an existing Freighter Testnet account with an authorized USDC trustline, zero USDC and two eligible balances. Capture starting spendable balances before setup or funding. Verify neither individual balance can cover the order. Check the provider and source caps, approve conversion and reject service authorization. Reopen the same Activity order and confirm the USDC is still there. Resume without another conversion, approve the service and check both transaction hashes, actual debits, destination, delivered fortune and recovered receipt. Repeat with sufficient USDC and a partial balance. Record signer type, fee payers and liquidity provenance separately. Do not infer independent liquidity from Horizon visibility.

Run node --test tests/funding.test.mjs in a disposable local environment without a hosted database. Fixtures use synthetic balances and ledger results, local ephemeral keys and no provider payment. Run npm test in the provisioned catalogue environment before release. Do not commit product keys or plaintext bundles.

Turning the flag off blocks new conversions. Pending hash reconciliation remains available. If an outcome cannot be established, keep it under review. Never replace an uncertain payment automatically.
