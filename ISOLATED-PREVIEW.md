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

After explicit deployment authorization, deploy to the separate project only, without a production alias. Check `/config` for the exact source commit, Testnet and PostgreSQL, and independently confirm the database and keys are disposable. Perform wallet-approved USDC and XLM settlement and verify recipient, asset, exact amount and ledger proof. Interrupt responses and refresh/reopen in another tab: confirm one payment, one durable journal and correct recovery. Simulate an upstream outage; confirm clear status, no repeated payment and no protected delivery before verification. Repeat concurrent checkout against deliberately slow balance, Store quote, Store sign and Store status calls. The current candidate still needs fixes and regression coverage for slow Store sign/status before that gate can pass.

Tear down only the disposable resources after acceptance and retain non-secret evidence. Do not merge or deploy production until all gates pass and deployment is separately authorized.
