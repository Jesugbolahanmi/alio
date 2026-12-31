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

## Judge Demo wallet preparation (isolated branch)

Open the [live Judge Demo](https://alio-sage.vercel.app/demo). Choose **Create a free Testnet wallet** and then **Create a test wallet** on the existing wallet screen. That click consents to Friendbot XLM and official token trustlines; purchase approval remains separate. Disposable private keys remain in this browser's secure key storage. Clearing site data can lose access. An existing wallet with USDC should use a separate disposable account rather than move funds to meet the demo criteria.

The required primary starting balances are zero official USDC, positive authorized EURC, and spendable XLM after reserves. Setup alone supplies XLM and trustlines. On an enabled instance, the preparation panel quotes a separate self-directed conversion to a small live-quoted quantity of official EURC (at most 0.0010000). Review its live route, spending cap (at most 25 XLM), fee and expiry, then approve explicitly. USDC may be an approved intermediary but is not deposited in the wallet. No purchase is made by preparation.

Local preparation requires `ALIO_JUDGE_PREPARATION=1`. Hosted preparation additionally requires `ALIO_JUDGE_PREPARATION_HOSTED=1`, configured PostgreSQL and a valid storage encryption key. Both flags default off. The server retains its HTTPS and Testnet checks. The submitted public site now enables both preparation flags after isolated hosted settlement/recovery acceptance and a read-only production operator readiness check. Other environments remain default-off. Production builds opt into `ALIO_VERIFY_HOSTED=1`: this reads existing encrypted operator records and public Testnet account state, and fails closed when configuration, sponsor funding or the official merchant USDC trustline is unavailable. It never creates, funds or signs for an operator. Keep storage and product keys unchanged.

An uncertain preparation is recovered using its saved transaction, without resubmission, including when new preparation is disabled. If liquidity is unavailable, keep the current wallet and try a fresh quote later; the historical proof gallery remains available. Circle's official faucet is an alternative only if it currently offers EURC on Stellar Testnet; do not request USDC for this example.

A recorded Dec 29 local live run completed preparation and a two-source purchase, but its successful timed attempt reused a prepared wallet. It is historical evidence, not a fresh three-minute acceptance result for the current combined code.

Source caps are deliberate demonstration preferences. A EURC-only quote never exposes payment approval. Its estimated EURC debit can suggest a smaller maximum; explicitly accept the cap and obtain a fresh quote with positive EURC and XLM contributions totaling exactly 1 USDC. Different asset units are never compared as though they had a fixed exchange rate.

After a pending/uncertain submission, open the original checkout or Activity and check status. Do not fund or pay a replacement invoice to fix delivery. Expired sessions require reconnecting the same wallet; local cap context alone grants no entitlement. Keep wallet and checkout tabs open during the manual test. If all browser data or wallet keys are lost, a public transaction hash cannot restore wallet ownership.

For the manual acceptance run, start timing in an empty browser profile, include wallet preparation, personally reject one review, request a fresh quote, then approve once. Save the order reference and public transaction hash, stop timing only after the actual file is received, and independently inspect both source operations and exact merchant credit in the same transaction. This full live timing and new physical-extension acceptance remain unverified. See [current stabilization report](../evidence/judge-stabilization/REPORT.md).
