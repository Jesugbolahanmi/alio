# Deployment and recovery

Alio: https://alio-sage.vercel.app. Controlled merchant: https://alio-fieldwork-sample.vercel.app. Both use Stellar Testnet exclusively. These are demonstration services, not production-ready payment infrastructure.

The public judges' repository is https://github.com/Jesugbolahanmi/alio. Its new history contains encrypted product packages. Original history, including earlier plaintext packages, is retained in a separate private archive. Do not merge that history back into the public repository. Existing public clones or downloads cannot be recalled.

## Alio operator setup

Use Node 22.14 or newer, `npm ci`, `npm test`, and `npm start`. The root of this repository is the marketplace application; the parent workspace's escrow experiment is separate. `.env.example` documents configuration. For hosted operation:

1. Apply `migrations/001_state.sql` to PostgreSQL. Use a direct or session-mode connection; transaction pooling cannot preserve session advisory locks.
2. Preserve the existing `ALIO_DATABASE_URL`, `ALIO_STORAGE_KEY`, and `ALIO_PRODUCT_KEY`. Changing encryption keys without migrating records loses access. Configure them only in the server secret manager. Plaintext local bundles may be used from ignored `private/products/` in an authorized operator workspace.
3. Set `ALIO_ORIGIN` to the canonical HTTPS origin. Keep `ALIO_EXTERNAL_SERVICES` empty until provider acceptance passes; the verified public configuration is `fortune`. Do not enable `portrait` based on generation evidence alone. Keep Reloadly unverified/disabled.
4. Set `ALIO_MERCHANTS` to a server-only curated registry and `CRON_SECRET` to a cryptographically random secret. Preserve existing merchant entries when adding another.
5. Build with the actual 40-character source commit in `ALIO_BUILD_COMMIT`. `node scripts/build-release.mjs` verifies all 20 product digests and the static-output allowlist. Only `public/build.json` is static. Never publish the repository directory as a static site.
6. Preview first, test unauthorized paths and authenticated delivery, then deploy using `vercel deploy --prod`. Verify `/config` and `/build.json` against the actual source revision. Keep deployment protection on unique preview URLs. Temporary automation bypasses must be removed after verification.

The metadata release field is still `2.1`; the full commit and capabilities identify the actual build. An early Release B attempt supplied an incorrect commit metadata value; a new deployment corrected it to the real source SHA. That attempt is not the accepted release.

## Separate Fieldwork deployment

`fieldwork/` is a separate free Vercel project, excluded from Alio's deployment bundle. Apply `migrations/002_fieldwork.sql`, configure `fieldwork/.env.example` in its server environment, run `npm ci` inside that directory, and deploy there. Fieldwork uses its own encryption key and private schema. This controlled sample currently shares Alio's database service and connection role; this is not database-role isolation between independent businesses.

The managed database rejected explicit GRANT/REVOKE operations. The migration therefore checks that PUBLIC has no schema/table access and stops if it does. No existing customer table or encryption key was replaced.

The first Vercel project bootstrap automatically selected production. Its canonical-origin mismatch prevented purchases. Subsequent protected previews verified origin handling and the checkout-disabled state before canonical deployment. Keep `FIELDWORK_CHECKOUT_ENABLED=false` until an operator acceptance order has genuinely settled and delivered. The acceptance script uses a dedicated Testnet signer and a private journal; it must never blindly recreate or resubmit an uncertain order.

## Webhook operations

Intent state and new event records commit together in small database transactions. No SQL transaction spans ledger submission or provider HTTP. Each event has a UUID, version, timestamp, merchant/payment association and signature. The receiver checks raw-body HMAC, five-minute freshness, merchant/order association and duplicate IDs, then independently retrieves the Stellar Testnet envelope before unlocking its resource.

Buyer submissions and privileged notify/redelivery calls drain due events synchronously outside the payment lock. `GET /api/worker` requires `Authorization: Bearer CRON_SECRET`. Vercel's Hobby scheduling backstop runs daily (`17 3 * * *`, UTC); it does not guarantee immediate retry at each due time. Retry delays grow exponentially, with six attempts, a 30-second claim lease and ten-second HTTP timeout. Authorized merchant operators can inspect `/api/v1/events` and POST `/api/v1/events/{id}/redeliver`. Redelivery retains the same event ID and never repeats the payment.

The current encrypted-record scan inspects up to 500 newest events. Before substantial traffic, replace this bounded scan with indexed SQL queue selection, add monitoring/dead-letter operations and tighten database roles. Keep a previously verified secure deployment for rollback; never restore a build known to expose paid downloads.

See [official Vercel scheduling limits](https://vercel.com/docs/schedules/cron-jobs/usage-and-pricing) and [cron authentication](https://vercel.com/docs/schedules/cron-jobs/manage-cron-jobs). Limits were checked during this release.
