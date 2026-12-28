# Disposable checkout preview preparation

This is a configuration and acceptance plan, not a deployed preview. Do not use the submitted Vercel project, its domains, database, keys, wallets, environment variables or product storage. Do not deploy until explicitly authorized. Use a separately created project with no Git integration or production aliases so CI branch pushes cannot publish it.

## Resources

- A separate empty PostgreSQL database, accessible over TLS with a direct/session-mode connection. Session advisory locks do not work with transaction-mode pooling. Provision a database rather than a branch copied from production. The Actions service is ephemeral and is not a preview database.
- A separate Vercel project with an eligible plan, no production domains and no imported production environment. Vercel Hobby is free only for personal/non-commercial use; confirm eligibility. Neon offers a free PostgreSQL plan, subject to quotas and availability. Use its direct connection endpoint, not its transaction pooler. See [Vercel plans](https://vercel.com/docs/plans), [Vercel terms](https://vercel.com/legal/terms), [Neon plans](https://neon.com/docs/introduction/plans) and [Neon session locks](https://neon.com/docs/connect/connection-pooling).
- Fresh Testnet buyer wallet, sponsor and merchant identities. The application creates sponsor and seller keys in its empty database when first needed; fund their public addresses with Testnet XLM. Establish the seller's official Testnet USDC trustline, and fund the buyer with Testnet XLM and USDC. Use the official [Stellar Testnet guidance](https://developers.stellar.org/docs/networks/index) and [wallet funding and Circle faucet steps](https://developers.stellar.org/docs/build/agentic-payments/x402/quickstart-guide). Faucet availability and liquidity are external dependencies.
- Fresh, unrelated random 32-byte hex values for `ALIO_STORAGE_KEY` and `ALIO_PRODUCT_KEY`. Generate them privately; never put them in Git, command output, client code or shared logs. The product key must match the disposable encrypted catalogue included in the preview build.

## Database setup

Only after confirming the connection points to the new empty disposable database, create the schema and table using the database owner's console or a scoped setup role:

```sql
CREATE SCHEMA alio_private;
CREATE TABLE alio_private.records (
  record_key text PRIMARY KEY,
  ciphertext text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
```

The application connection needs the required schema and table privileges. Check the direct connection maintains a session advisory lock across statements. Never point this setup at an existing database. Do not copy production rows. The `preview/` record prefix is not a substitute for a separate database.

## Preview environment (values are placeholders)

Set these only on the separate preview project, through its server-side secret configuration:

```text
ALIO_DATABASE_URL=<new disposable PostgreSQL direct TLS URL>
ALIO_STORAGE_KEY=<fresh 64 hex characters>
ALIO_PRODUCT_KEY=<fresh 64 hex characters matching disposable fixtures>
ALIO_ORIGIN=<exact isolated HTTPS preview origin if needed>
ALIO_MERCHANTS=[]
ALIO_EXTERNAL_SERVICES=
ALIO_X402_FUNDING=0
ALIO_RELOADLY_VERIFIED=false
```

Leave Reloadly credentials and other integrations unset. Configure no cron secret or external webhooks for this acceptance. Vercel supplies `VERCEL_ENV` and `VERCEL_URL` for a preview; the application derives its preview origin from those values. Verify the actual origin and `/config` before connecting the test wallet.

## Build and acceptance gate

Use an isolated checkout of the exact reviewed commit. Replace *all* catalogue ciphertext and the matching catalogue digests with newly generated dummy products under a new test-only key, never production product files. `tests/build-fixture.mjs <commit>` demonstrates fixture generation and validates the build in a temporary partial tree, but does **not** currently produce a full deployable preview bundle or retain its key; a safe packaging step must be implemented and reviewed before deploying. Record both the source commit and the fixture substitutions, and verify the built function receives only dummy ciphertext.

After explicit deployment authorization, deploy to the separate project only, without a production alias. Check `/config` for the exact source commit, Testnet and PostgreSQL, and independently confirm the database and keys are disposable. Perform wallet-approved USDC and XLM settlement and verify recipient, asset, exact amount and ledger proof. Interrupt responses and refresh/reopen in another tab: confirm one payment, one durable journal and correct recovery. Simulate an upstream outage; confirm clear status, no repeated payment and no protected delivery before verification. Repeat concurrent checkout against deliberately slow balance, Store quote, Store sign and Store status calls. CI uses simulated ledger traffic and is not a substitute for this preview acceptance.

## Prepared Testnet harness

`node scripts/testnet-acceptance.mjs --help` makes no requests. `--init` creates a new buyer key and fixed per-currency request IDs in ignored `.alio-testnet-acceptance/state.json`, without network access. Protect this directory; Windows filesystem permissions must be reviewed separately. Fund the buyer with official [Testnet XLM](https://lab.stellar.org/account/fund), establish the official USDC trustline, and use the [Circle faucet](https://faucet.circle.com) for Testnet USDC. The preview's newly generated seller also needs an official USDC trustline and the sponsor needs Testnet XLM. These setup transactions are not automated here.

Only after a separate deployment and Testnet payments are explicitly authorized, set `ALIO_TEST_ORIGIN` to the exact isolated `https://...vercel.app` origin, `ALIO_EXPECT_COMMIT` to its full reviewed commit, `ALIO_EXPECT_MERCHANT` to the independently checked Testnet seller public key, and `ALIO_DISPOSABLE_PREVIEW_CONFIRMED=yes`; then run `node scripts/testnet-acceptance.mjs --execute --approved-testnet-payments`. These assertions do not by themselves prove database isolation. Optional `ALIO_SIMULATE_LOST_RESPONSE=1` aborts the submission response; the harness persists its request ID, checkout capability and signed-attempt marker first and never automatically resends that payment. An unresolved attempt stops for manual investigation, even if transport never occurred. Keep the state file to recover the same checkout. The harness verifies quote terms and independently verifies the ledger receipt for USDC and XLM; it does not automate browser outage UX or cross-tab testing. No faucet or payment request was executed as part of preparing it.

Tear down only the disposable resources after acceptance and retain non-secret evidence. Do not merge or deploy production until all gates pass and deployment is separately authorized.
