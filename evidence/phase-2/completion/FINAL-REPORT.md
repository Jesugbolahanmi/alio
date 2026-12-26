# Alio Phase 2.1–2.7 engineering report

Verified 26 December 2026. Public application: https://alio-sage.vercel.app. Public source for judges: https://github.com/Jesugbolahanmi/alio. Controlled merchant: https://alio-fieldwork-sample.vercel.app. Testnet only; no production-readiness claim.

Alio now has protected delivery for all 20 original Store products, bounded executable-path routing, a durable hosted external Fortune purchase flow, and a separately hosted controlled merchant with genuine signed-notification delivery and recovery. The additional approved portrait test produced an actual safe cat SVG. Portrait checkout remains disabled because hosted customer delivery and provider privacy acceptance are incomplete. The parent escrow project is untouched.

## Stage-by-stage status

| Stage | Status | Evidence and boundary |
|---|---|---|
| 2.1 Security stabilization | HOSTED AND LIVE TESTNET VERIFIED | All 20 actual public purchases/downloads, ownership, checksums, ticket expiry/replay/concurrency and recovery. Fresh public source history; original archive private. |
| 2.2 Routing and delivery states | LIVE TESTNET VERIFIED | Direct, native-pool, multi-hop and three-source settlement; changed market refused. Bounds and liquidity independence remain explicit. |
| 2.3 Hosted x402 | HOSTED AND LIVE TESTNET VERIFIED | Separate-request durable preparation, actual external payment, independent receipt verification, replay protection and saved-result recovery. |
| 2.4 Daily Fortune | HOSTED AND LIVE TESTNET VERIFIED | Actual public external fortune and six lucky numbers. Dedicated automated signer. |
| 2.5 Pet portraits | EXTERNAL DELIVERY VERIFIED; PARTIALLY IMPLEMENTED | Second authorized diagnostic purchase produced a safe downloadable SVG. First paid delivery unresolved; public uploads/checkout disabled. |
| 2.6 Services, Activity and recovery | PARTIALLY IMPLEMENTED | Fortune is integrated into Services/private orders/Activity/receipts/recovery. Portrait public journey and real extension signing remain unverified. |
| 2.7 Hosted controlled merchant | HOSTED AND LIVE TESTNET VERIFIED | Fieldwork received a signed event, independently checked settlement, delivered its guide and passed outage/retry/replay/redeployment recovery. |

## Security and deployment

See [security verification](SECURITY-VERIFICATION.md) and [deployment instructions](DEPLOYMENT.md). Public static output contains only build metadata. Paid packages are encrypted function inputs, never public URLs. One-use download tickets bind wallet/order/product/digest and expire after 60 seconds. Five concurrent hosted requests consumed one ticket once. Invalid keys or corrupted bundles fail closed.

The original public repository's paid ZIP history is preserved in a private archive. A fresh public source repository is linked to Vercel. Previously downloaded copies cannot be recalled. No customer database, original product encryption key, customer entitlement or parent escrow functionality was replaced.

Release A deployed the security fixes before external service enablement. Releases B/C added durable x402 and enabled Fortune after actual acceptance. Release D remains gated. Release E added the outbox and independently hosted controlled merchant. Protected previews preceded accepted public updates. A Release B metadata typo was corrected by redeployment; the erroneous metadata attempt is not accepted evidence. The initial Fieldwork bootstrap selected production automatically but could not accept canonical-origin purchases; subsequent preview/disabled-state acceptance preceded enablement.

The final application revision exercised before the evidence-only commit is **7e4b418a326ae5f471da027cd7c21a742261e453**, engine `executable-path-v2`. The metadata release field remains `2.1`; do not interpret it as a completed stage number. Exact observed deployment identity is saved in `deployment/final-public.json`. A later source/evidence commit can have a newer SHA without changing application runtime files.

## Routing and financial correctness

The engine uses exact integer units, verified issuers, trustlines/authorization, reserves, quote expiry, explicit buyer signatures, sponsor policy and independent ledger settlement verification. Routing explores bounded executable direct/multi-hop alternatives and conservative split allocations while preserving asset exclusions and exact caps. It backtracks when a cheaper candidate blocks another necessary source and rejects overlapping liquidity assumptions. Search is limited to 96 queries, 256 states and 45 seconds; failure to find a route is not proof that none exists. No global cheapest-route guarantee is made.

Live routing evidence is in `../stabilization/live-routing/results.json`. INK/HOP routes use controlled demonstration liquidity (Class C). Public XLM/USDC routes do not establish independent funding or counterparties (Class U unless separately evidenced). Archived/mocked tests are reported separately from these live transactions. Delivery labels distinguish pending payment, confirming, ready, failed, expired, cancelled and needs review; settlement alone cannot promise resource delivery.

## External commerce

The hosted flow pins provider origin/path, exact price, Testnet token and settlement address; durable encrypted PostgreSQL replaces process-only preparation. It persists submission before dispatch, retains received output before ledger lookup, rejects duplicate transaction attribution and never automatically resends uncertain authorization. DNS is constrained to public addresses with pinned lookup, redirects are refused, and time/body limits apply. Exact Testnet USDC is required; external x402 does not inherit Store multi-asset conversion.

Daily Fortune returned real provider text and six distinct numbers. Actual public payment: **2ad25e0d6d70ac1df87157f1a0adebd3cf9596207872d24dfb93cb0f70f1ab9f**, ledger **6457964**, 0.01 Testnet USDC. Local cold-start and protected-preview tests have separate hashes in their own evidence. Repeated submission did not charge again; the same result and receipt were recovered after deployment.

The portrait input was an authorized AI-generated cat. The first 0.25 Testnet USDC purchase, **6cf04bf2355f9a950f2c0539ddf774cb1a36a5ef6a4f71cffbed2edcf03685f5**, ledger **6457740**, settled but exceeded the initial SVG path-size limit; its first response was not retained. This remains an unresolved diagnostic delivery, with no refund claim. Automatic approval review refused another payment; the user then explicitly approved one additional test.

That additional purchase, **8c0306d69965e9ad42b32361f09a78855167e7b5429f1bacec2d40c590728965**, ledger **6457798**, produced a retained response. Revalidating that same saved output with a bounded 50,000-command passive SVG validator recovered the actual cat portrait without another request/payment. The 1.77 MB SVG contains 37,815 path commands. A white-background preview was visually inspected and matches the synthetic cat. Input provenance, SVG, previews, receipt and retained failure/recovery records are in `05-pet-portrait/`. No third portrait test was run.

Fortune and portrait endpoints use the same settlement address. They are external to Alio, but this does not prove different operators or a commercial partnership. Public portraits remain disabled until provider privacy/retention, hosted uploads, private purchased delivery and customer recovery pass. Gift cards and Reloadly remain paused. See [external compatibility and results](EXTERNAL-SERVICES.md).

## Controlled merchant and reliability

Fieldwork actually received **0.03 Testnet USDC** in transaction **e3dc3bc695b9c13c30f112945ed3e7ed9ecf46031517386253f09f07459c9b34**, ledger **6458105**. The sponsor paid 200 stroops. The actual protected guide is 754 bytes, checksum `7f3043fd0e83f441eefa61666a1bc35cf01f5c80c984928b85126e31154da60c`. Its initial SDK hash conversion bug failed closed; a regression-tested fix recovered the already-paid order through its existing notification. There was no replacement payment.

Intent state and outbox events commit atomically. Claims, attempts and leases are durable. HTTP runs outside payment-state locks. The receiver validates HMAC/time/event association, independently retrieves the Testnet envelope and checks exact buyer/destination/asset/amount before access. Real 503 outage, persisted retry, authenticated worker delivery, duplicate event, stale/forged signature rejection, out-of-order events and merchant redeployment recovery passed. See [merchant verification](MERCHANT-VERIFICATION.md).

Fieldwork has a separate project, schema and encryption key but shares a database service/connection role with Alio. It is controlled demonstration commerce. The Hobby scheduler runs daily, and the bounded 500-record event scan is unsuitable for large queues. Secret rotation support exists, but a full hosted rotation drill remains unverified. Generic merchant return-URL registration, self-service onboarding and a merchant operations dashboard are not implemented.

## Tests and visual verification

All **83 automated tests passed**, with zero failures/skips. These include archived receipt validation, deterministic/mocked routing, entitlement and cryptographic library interoperability checks, upload/XML restrictions, durable outbox behavior and the merchant SDK byte-array regression. They do not constitute 83 live network purchases. Runtime `npm audit --omit=dev` reported zero known vulnerabilities for Alio and Fieldwork at verification time.

Actual network evidence is separate: all 20 Store purchases in local/preview/public acceptance, live routing receipts, external Fortune receipts, two authorized portrait diagnostic receipts, and the controlled merchant receipt. A final Store run is recovery-only and explicitly refuses replacement purchases. Earlier real-wallet/classic-payment evidence remains historical; automated signing does not establish new Freighter acceptance.

The public read-only Playwright audit passed **138/138** checks, including 20 product details, search/filter/pagination, useful not-found states, keyboard skip navigation, mobile menu, protected routes and no JavaScript runtime errors. Focused final service/merchant checks passed **45/45** width/route checks at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels. Desktop/mobile screenshots are retained under `responsive/` and `06-services/`. Services and merchant screenshots were visually inspected; this report does not claim pixel-exact fidelity to every original PDF screen. The original 18-page reference render remains preserved.

Some initial harness attempts failed before signing or while reading busy state: a decimal-string assertion, hidden-heading selector, readiness timing and concurrent advisory-lock contention. Those are distinct from confirmed payment/delivery failures; the first portrait loss and initial merchant notification rejection remain explicitly documented above.

## Remaining user/external dependencies and next work

Real Freighter approval/rejection of the new x402 Soroban authorization remains **IMPLEMENTED BUT UNVERIFIED**. The personal-browser connector reports a desktop-app network-policy/update requirement. No extension acceptance is claimed from automated signatures. A desktop update/reconnect or the user's manual Testnet wallet check is required; no wallet secret is needed. Isolated Playwright contexts did not inspect personal browser storage.

Public portrait privacy/hosted delivery acceptance remains incomplete. Provider downtime, facilitators, Stellar RPC/Horizon/Testnet resets and hosting/database limits remain external dependencies. The first portrait result cannot be recovered from a body that the first harness did not retain. No automatic refunds or uncertain-payment retries are claimed.

Next engineering work should complete real-wallet x402 acceptance, establish provider privacy/recovery terms, finish the portrait hosted entitlement journey using an explicitly authorized test, replace the bounded queue scan with indexed jobs/monitoring, provision separate least-privilege merchant database roles, and exercise key rotation and operational recovery. Mainnet and real funds remain outside this build's verified scope.
