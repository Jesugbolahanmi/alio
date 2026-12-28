# Testnet setup and recovery

Use Node 22.14+ and `npm ci`. `npm start` serves the store at `http://127.0.0.1:4319`. `npm run build:wallet` rebuilds the locally bundled wallet adapter. The server uses only `https://horizon-testnet.stellar.org` and validates its network passphrase before network submission. No Mainnet endpoint is configurable.

For hosting, retain the existing Vercel project and set `ALIO_DATABASE_URL`, `ALIO_STORAGE_KEY`, and the exact `ALIO_ORIGIN`. Apply `migrations/001_state.sql` with the database owner. The URL must use a direct or session-mode connection for advisory locks. Keep all values in server-side secret storage. Copy `.env.example` only for local configuration; never commit populated environment files.

Automation commands:

```text
npm run test:public
npm run verify:proof
# Authorized operator with configured catalogue only:
npm test
```

The proof command reads the live Dec 28 receipt and buyer ledger history from public Horizon without writing any transaction. Older live Node/Python scripts with controlled INK offers are historical and must not be used as current setup instructions. Friendbot supplies free Testnet XLM; official USDC and EURC trustlines initially carry no balances. Use only executable paths of approved assets. Testnet prices are not commercially representative.

After a Testnet reset, preserve old receipts and records as historical. Check the configured issuers and merchant/sponsor accounts against current Testnet before resuming. Create a new isolated development state namespace with `market(<new ignored directory>)` for automation; do not delete production purchase records. Recreate necessary Testnet trustlines and merchant/sponsor resources using authorized Testnet setup. Never recreate retired INK offers to manufacture current liquidity; verify available public routes before fresh acceptance. The current marketplace's legacy infrastructure initializer is not a full automatic reset migration; operator review is required before re-enabling checkout following a reset.

Reconciliation must resolve existing signed transactions before replacing a payment. A 404 alone is insufficient. Never clear an unresolved order because of a browser refresh, application restart, deployment change or timeout.
