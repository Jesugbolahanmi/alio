# Operator setup (not required for public judge tests)

See [the judge quickstart](../README.md) first. The live site is a Stellar Testnet demonstration. This document is for an authorized operator, not a prerequisite for a reviewer.

## Configured local development

Use Node.js 22.14+. Copy `.env.example` to ignored `.env`. The public repository includes authenticated encrypted paid product packages; the original `ALIO_PRODUCT_KEY` must be supplied by the authorized operator. Existing operator workspaces may instead have ignored plaintext `private/products/` files. Do not generate a replacement catalogue key, publish protected ZIPs, or share credentials. Reloadly credentials are optional; gift-card checkout remains disabled pending real supplier acceptance.

```sh
npm ci
npm run build:wallet
npm test
npm start
```

Open http://127.0.0.1:4319. Use a recent Chromium with local storage enabled; the disposable wallet is linked to the browser profile. Testnet setup supplies Friendbot XLM and buyer-owned USDC/EURC trustlines only; payments require separate approval.

Store pricing is SKU-specific (1–5 test USDC). The ten original bundles and ten classic novels with original reading guides are described by [catalog.json](../catalog.json). Extract the full delivered ZIP and open its index.html for offline tools; QR Studio uses server-issued API credentials and 100 credits. Replacing the key revokes the previous key without resetting quota.

## Hosting

Import into the existing Vercel Node.js project. Apply [migrations/001_state.sql](../migrations/001_state.sql), configure `ALIO_DATABASE_URL` as a direct or session-mode PostgreSQL connection, retain the unique 32-byte (64 hexadecimal characters) `ALIO_STORAGE_KEY` and the original `ALIO_PRODUCT_KEY` in server-only secret storage, and configure `ALIO_ORIGIN` to the exact HTTPS origin. Changing storage keys can make encrypted records unreadable. Never copy live credentials into a browser or commit them. Review `ALIO_MERCHANTS`, `CRON_SECRET` and external-service configuration according to [.env.example](../.env.example). Run `node scripts/build-release.mjs` to validate the configured catalogue and public-output allowlist before a deployment.

Daily Fortune uses the separate provider's exact Testnet USDC authorization and durable result recovery. Do not present it as multi-asset atomic settlement. Pet Portrait and gift cards remain disabled or under review. For Reloadly sandbox checks only, configure `RELOADLY_TEST_CLIENT_ID`, `RELOADLY_TEST_CLIENT_SECRET` and `RELOADLY_COUNTRY` (two-letter redemption country), then run `npm run reloadly` without ordering. Real authenticated supplier fulfilment has not been verified. Keep `ALIO_RELOADLY_VERIFIED` disabled until real acceptance.

## Testing and evidence boundaries

- `npm run test:public`: the credential-free named subset; `npm test`: unchanged full configured suite, including private product validation and historical receipt tests.
- `npm run verify:proof`: only public Horizon GET requests for the Dec 28 two-asset proof. A Testnet reset can remove historical records.
- `npm run auditnet`: older receipt audit; requires the locally configured catalogue. Older live scripts and evidence can reference retired INK and are historical, not instructions to re-enable it or seed new liquidity.
- [UI report](../evidence/ui-final-refinement/REPORT.md), [Fieldwork report](../evidence/fieldwork-recovery/REPORT.md), [deployment details](../evidence/phase-2/completion/DEPLOYMENT.md), [external services](../evidence/phase-2/completion/EXTERNAL-SERVICES.md). Run fresh hosted acceptance only in an authorized Testnet environment with explicit test approval.

If a submission is uncertain, reconcile the existing signed hash. Do not clear an unresolved payment, regenerate the merchant record or retry a charge just because a request timed out.
