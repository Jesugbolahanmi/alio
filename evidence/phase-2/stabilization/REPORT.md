# Phase 2.1 stabilization closure

The public release protects all 20 original product packages and preserves their real downloadable bytes, wallet entitlements and history. The independent parent escrow prototype was not modified. The current extended report is [Phase 2.1–2.7](../completion/FINAL-REPORT.md).

`local/acceptance.json`, `preview/acceptance.json`, and `production/acceptance.json` separately record actual Stellar Testnet purchase and protected-delivery acceptance. Each contains all 20 products with transaction hashes, ledgers, package digests and sizes. Unauthorized users and unpaid/foreign wallets were denied. Modified, expired, replayed and wrong-product tickets were denied. Five simultaneous hosted uses of one ticket released bytes exactly once. Reconnecting restored 20 unique orders and allowed legitimate re-downloads.

The final post-redeployment recovery-only run is in `../completion/01-security/final-recovery/acceptance.json`; it explicitly refuses replacement purchases and passed for all 20 existing orders. Original real-purchase evidence remains preserved separately.

Static hosting is restricted to safe build metadata. Backend modules, product paths, environment files and repository metadata return 404. The build validates every product checksum and fails closed for missing keys, authentication failure, corruption or absent content. Production order/session/credential state uses encrypted PostgreSQL rather than the serverless filesystem.

The former public repository's history included paid ZIP files. That history is retained privately; the judge-facing repository is fresh and public with encrypted packages and no plaintext ZIP history. The Vercel connection targets the new public repository. Earlier public clones cannot be recalled. See `repositories.json` and the completion security report.

All 83 final automated tests passed. Runtime dependency audits for Alio and Fieldwork reported zero known advisories at verification time. The public read-only UI audit passed 138 checks; final service/merchant pages passed another 45 width checks. Mocked/archived tests are separate from live Testnet evidence. No result is presented as production certification.

Remaining limits include real-wallet acceptance of the new external Soroban authorization flow, the first portrait diagnostic delivery, public portrait privacy/hosted acceptance, daily worker timing, bounded queue scans and controlled-merchant database-role isolation. Gift supplier integration remains paused. No automatic refunds, mainnet or real-funds readiness are claimed.
