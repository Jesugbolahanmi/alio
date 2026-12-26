# Security verification

## Implemented and verified

- Public static output is allowlisted to build metadata. Backend modules, environment files, repository metadata, receipts, plaintext ZIPs and encrypted packages are not public HTTP resources.
- All 20 original products retain their identities and actual bytes. Hosted packages are authenticated AES-256-GCM ciphertext bound to product/digest. Missing/wrong keys, corrupted content and missing packages fail closed.
- Product access requires server-verified payment entitlement and current wallet ownership. Download tickets expire after 60 seconds, are bound to the customer/order/product/digest, are sent in POST bodies and are consumed under the persistent lock. Five simultaneous hosted requests released the product once; four were denied.
- All 20 real public Testnet purchases passed verified delivery, checksum, unauthorized/foreign-customer refusal, modified/expired/replayed ticket refusal, refreshed history and re-download checks. See `../stabilization/production/acceptance.json`. The same suite passed locally and in protected preview; those are separate evidence categories.
- Hosted external service preparation, submission and result recovery use encrypted PostgreSQL rather than process memory. Provider origin/path/price/network/token/destination are curated. Independent ledger verification precedes access. Uncertain requests are never automatically charged again.
- Merchant intent transitions and outbox event creation commit atomically. Claims persist before network dispatch. Signed webhooks have bounded retries and leases; merchant status and redelivery endpoints enforce merchant credentials. Fieldwork verifies exact ledger settlement and refuses forged/stale notifications.
- Paid package plaintexts, operator keys, private journals, credentials and authorization data remain ignored. The public source tree passed an exact known-secret scan, private-path scan and Stellar secret-seed scan. This is a targeted release check, not a comprehensive penetration test.

## Repository exposure remediation

The original GitHub repository contained publicly accessible paid ZIP history. It is preserved in a private archive. A fresh public `Jesugbolahanmi/alio` source repository serves judges without that history or plaintext packages. Vercel is linked to the new repository ID. Earlier public downloads/clones cannot be erased or guaranteed confidential retrospectively. Future protected delivery does not revoke those copies.

## Remaining risks and boundaries

This remains a Testnet hackathon demonstration. A global advisory lock conservatively rejects contention, limiting throughput. Outbox selection scans up to 500 recent encrypted records; it needs indexed queue selection before scale. The daily Hobby scheduler cannot provide prompt retry guarantees. There is no verified automated refund mechanism, and no such promise appears in recovery flows.

Portrait checkout remains disabled. An authorized synthetic-image request produced a safe verified SVG, but its first paid response remains unresolved; provider privacy/retention and hosted upload/recovery acceptance are incomplete. Expired preparation cleanup runs on access, not a verified global retention sweep.

The controlled merchant shares a database role with Alio despite separate encryption keys/schemas. This is not a hardened independent-tenant database boundary. Managed role restrictions required permission assertions instead of GRANT/REVOKE. Keep credentials server-only and provision separate least-privilege roles before real merchant operations.

Real Freighter approval/rejection of the new x402 Soroban authorization is unverified. The user's browser connector failed with a desktop-app network-policy requirement. Separate isolated Playwright checks and automated test-account signatures do not replace that acceptance. No personal browser keys or storage were extracted.

Stellar Testnet resets, external provider downtime, facilitator/RPC availability and database/Vercel limits can interrupt a demonstration. Durable uncertain status and operator review are intentional; do not manufacture delivery or repeat an uncertain debit. No mainnet, real funds, cross-chain flow, paid infrastructure or supplier purchase was used in this work.
