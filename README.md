# Alio Checkout

Reusable payment infrastructure with Alio Checkout and Alio Store as its first merchant. This is a Testnet demonstration, available locally and at https://alio-sage.vercel.app/. No real funds or user seed phrases are required. For local development, use Node.js 22.14 or newer and port 4319. Never copy real keys into the app.

## Start here

Clone this repository and open a terminal in its root. The public repository contains encrypted product packages, not plaintext paid ZIPs. An authorized operator must configure the original `ALIO_PRODUCT_KEY` in a local `.env` or hosting secret manager to serve them. Never generate a replacement for the existing encrypted catalogue. Existing operator workspaces may use ignored `private/products/` files locally.

For a configured operator workspace, run

```sh
npm ci
npm test
npm start
```

Open [Alio](http://127.0.0.1:4319). Use a recent Chromium browser with local storage enabled. The Store and external services do not require Reloadly. Online checkout depends on Stellar Testnet and provider availability. The public [Daily Fortune service](https://alio-sage.vercel.app/services/fortune) has verified hosted payment and delivery; portrait checkout remains disabled. See the [current engineering report](evidence/phase-2/completion/FINAL-REPORT.md) for verified outcomes and limitations.

Choose **Create disposable test wallet** for sponsored test assets, or **Connect Freighter wallet** for an existing funded Stellar Testnet account. Disposable wallets receive a funny account name with an account-derived suffix. The public Stellar address remains the identity used for payments. A saved disposable wallet can be selected again from the wallet screen after connecting Freighter in the same browser profile.

## Explore 20 products

The local store offers ten original bundles and ten classic novels with guides. Use the search field, filters and Previous or Next controls. Pick Purchased to reopen paid orders from this browser. All store items cost 1 test USDC each.

| Category | Products |
|---|---|
| Developer | QR Studio API with Python and Node clients, offline JSON workbench |
| Design | 24 SVG icons, 12 backgrounds with CSS gradients |
| Audio | Signal sounds with 12 original WAV effects and a browser player |
| Work and study | Printable invoice builder, focus clock, editable flashcards |
| Templates | Editable portfolio and app launch page |
| Books | Ten original PDF reading guides bundled with free Standard Ebooks EPUBs |

Extract the entire ZIP of each purchase. Open index.html for offline tools and previews. Sample templates need editing before publication. Keep copies of your work. The tools run in memory. QR Studio requires the Alio server that issued your API key; hosted keys and credits use the persistent database.

## Try the demo

1. **Store** ? Connect a funded Stellar Testnet wallet or create a disposable account funded with XLM by the official Friendbot faucet. Setup adds official USDC/EURC trustlines without supplying token balances. Review an executable payment quote before approving; the seller receives the exact displayed USDC price. QR Studio purchases unlock 100 credits, SVG generation and client kits. API keys, quotas and orders persist on the hosted deployment. Replacing a key revokes the old key and keeps the remaining quota.
2. **Services** — Open Daily Fortune with a connected wallet holding actual Testnet USDC. Review the independent provider, exact 0.01 Testnet USDC payment and expiry before approving its Soroban authorization. The provider sponsors the network fee. Results and receipts appear in the private order and Activity. Store multi-asset routing does not apply to this exact-asset external service. An explicit one-time Testnet demo grant may be available after a Store purchase. Portrait checkout is disabled. Older book-club and 402.md protocol fixtures remain local-only demonstrations and are not publicly enabled commercial services.
3. **Gift cards** — This section stays locked until Reloadly authenticates and supplies eligible products. The app has no built-in demo cards. Alio collects the buyer’s test USDC. Reloadly supplies the code and deducts its costs from Alio's separate sandbox wallet. A gift card is not a direct order from a retailer.

## Connect Reloadly locally

- [Create or open a Reloadly developer account](https://developers.reloadly.com/developer-tools/sandbox). In **Test Mode**, open **Developers → API settings** and check that your test wallet has funds. Do not use live credentials.
- Copy `.env.example` to `.env` in the project folder. Fill in `RELOADLY_TEST_CLIENT_ID` and `RELOADLY_TEST_CLIENT_SECRET` locally. Never paste credentials into chat, distribute that file or put it into the browser.
- Set `RELOADLY_COUNTRY` to the two-letter redemption country. US is the default example. The catalog only displays active USD products with an eligible whole-dollar denomination from 1 to 10, up to ten offers. Other countries may return none. This is a demo price of one test USDC per USD of face value. Alio absorbs supplier fees in the sandbox.
- Run `npm run reloadly` to check authentication, catalog and first product without ordering. Restart with `npm start`. Check the chosen country and product before approving. One code per product per wallet. No recipient email or SMS is requested. The app shows the sandbox code only after checking the Stellar receipt.
- **Current limit** — an authenticated Reloadly order was not run. The vendor portion of our integration test used simulated responses. The real sandbox endpoint returned an authentication requirement. Confirm catalog, order status, code availability and account permissions before presenting this as an integrated supplier.

## What can fail

- If a network timeout occurs, check the existing order first. Never clear the wallet to retry a pending order. The local server records signed shop transactions and looks up the same hash. If a test transaction expires with an unused account sequence, it can be quoted again.
- For gift cards Alio independently verifies the Stellar payment before ordering through Reloadly. A missing, pending or mismatched code remains delivery pending on the paid order. The supplier journal reuses its reference when reconciling; uncertain orders require lookup or operator review. Do not pay again. No automatic refunds or cross-system atomicity.
- API payment and HTTP delivery are separate. A lost response can leave an API request pending. The app blocks further API debits in that session and never resends a signed request automatically. A receipt without its resource can require operator review.
- Local development stores operator state in ignored `.alio-market` files; never distribute them. Hosting uses encrypted PostgreSQL records and server-only encryption keys. Disposable buyer keys stay in the browser; clearing that profile can lose access. Connected wallets must prove ownership again after session expiry. This remains a Testnet demonstration with no mainnet, cross-chain or real-funds flow.
- Stellar Friendbot, Horizon, Soroban RPC and liquid XLM/USDC offers are needed. New payments support only native XLM and the pinned official USDC/EURC issuers. No Alio token, offer or invoice-funding transfer is created. Missing public liquidity can make a conversion unavailable. Testnet resets can remove accounts and receipts.

## Verify

- `npm test` checks archived signatures, the ten bundles, sponsor, credit limits, wrong recipients, altered x402 requests, simulated supplier problems and order recovery. Offline validation alone cannot prove ledger inclusion.
- `npm run auditnet` compares all four sample purchase receipts in **evidence/** against Stellar Horizon. Testnet history can expire. The receipts verify payment. The browser logs and screenshots document delivery separately.
- Optional browser tests use Python Playwright with Chromium. Stop the server before running them one at a time. Install the dependencies with `python -m pip install playwright` and `python -m playwright install chromium`. Run `python smart/product_test.py` for offline product checks, `python smart/locked_test.py` for the disconnected UI, `python smart/browser_test.py` for the QR Studio purchase, `python smart/services_test.py` for both paid services, or `python smart/gift_test.py` for a simulated vendor timeout plus a real Stellar Testnet payment. The last three use test assets. The fixture is loaded exclusively by that gift test.
- [Stellar x402 documentation](https://developers.stellar.org/docs/build/agentic-payments/x402) · [Reloadly API reference](https://docs.reloadly.com/gift-cards) · [Reloadly sandbox](https://developers.reloadly.com/developer-tools/sandbox)


The earlier bookstore and x402 screenshots and receipts are retained in evidence for reference. The new QR Studio receipt, masked-key screenshot and storefront appear in qr-receipt.json, pass.png and store.png. The private key file and all current customer secrets are excluded from this archive. A previous transaction may disappear when Testnet resets.

## Marketplace source layout

This repository contains Alio Checkout, Alio Store and authenticated encrypted product packages. Plaintext ZIPs and operator credentials are excluded. The separate Stellar escrow experiment in the parent workspace is not part of this repository.

## Local development

Use Node.js 22.14 or newer. Copy `.env.example` to an ignored `.env` for authorized local server configuration. Reloadly credentials are optional and its checkout stays disabled until acceptance. Never put private wallet keys or server credentials in the repository.

```sh
npm ci
npm run build:wallet
npm test
npm start
```

Open `http://127.0.0.1:4319`. The QR artwork and interface styles are served from local files. A disposable wallet uses the Stellar Testnet demo sponsor and has no real value. Freighter must be set to Stellar Testnet. The existing payment flow uses the original tested transaction review and receipt verification.

`evidence/reference/` contains the rendered 18-page visual reference and extracted text. `evidence/current/` contains desktop/mobile screenshots and the responsive route check report. The independent Testnet purchase and download run is recorded in `smart/marketplace_live_test.py`; it uses disposable Testnet assets.

## GitHub and Vercel

The judge-facing source repository is public at https://github.com/Jesugbolahanmi/alio. Original history is preserved in a separate private archive; do not merge it into the public repository. Import the public repository into Vercel as a Node.js project. Vercel uses `vercel.json` for the serverless API entry point. Before the first hosted deploy:

1. Apply `migrations/001_state.sql` using the project's database owner connection.
2. Set `ALIO_DATABASE_URL` to a persistent PostgreSQL direct or session-mode connection. Transaction-pooling connections do not support the session advisory lock.
3. Generate and keep a unique 32-byte encryption key as 64 hexadecimal characters in `ALIO_STORAGE_KEY`. Store it only in the hosting secret manager. Existing encrypted records become unreadable if this key changes.
4. Set `ALIO_ORIGIN` to the exact HTTPS site origin. Set `RELOADLY_COUNTRY` with Reloadly Test Mode credentials only when that integration is configured.
5. Keep the deployment on Stellar Testnet. Check the Vercel function duration and Testnet service limits before live Testnet use.
6. Configure the existing `ALIO_PRODUCT_KEY` in the server secret manager. Do not replace it; the catalogue is bound to that key. Run `node scripts/build-release.mjs` to validate all 20 products and the public-output allowlist. The only static output is non-sensitive build metadata; product downloads are authenticated server responses.

Gift cards remain paused until supplier acceptance passes, even if credentials exist. The hosted x402 implementation uses durable PostgreSQL preparation and order records, exact Testnet USDC authorization and independent ledger verification. Set `ALIO_EXTERNAL_SERVICES=fortune` only after acceptance. The older process-local x402 demo remains local-only; portrait checkout remains disabled. No mainnet or real-funds flow is provided.

The payment engine has real Testnet evidence for direct, native-conversion, multi-hop and three-asset settlement, sponsored fees, atomic failure and merchant API settlement. All 20 products passed actual public hosted purchases, verified downloads, ownership restrictions, replay protection and recovery. Daily Fortune passed hosted payment and saved-result recovery. [Fieldwork](https://alio-fieldwork-sample.vercel.app) is a separately hosted controlled merchant with real signed-notification delivery and outage/retry evidence. The portrait provider generated an actual safe SVG from an authorized synthetic cat, but public uploads remain disabled pending privacy and hosted delivery acceptance. Real extension approval of the new x402 authorization flow remains unverified. See [deployment instructions](evidence/phase-2/completion/DEPLOYMENT.md), [external services](evidence/phase-2/completion/EXTERNAL-SERVICES.md), and the [current report](evidence/phase-2/completion/FINAL-REPORT.md). Earlier reports are historical.


## Reusable payment engine

See [payment architecture](docs/PAYMENT_ENGINE.md), [merchant integration](docs/MERCHANT_INTEGRATION.md), [Testnet setup and recovery](docs/TESTNET_SETUP.md), and [known limitations](docs/KNOWN_LIMITATIONS.md). The 20-product catalog and separate escrow project are preserved.

## Checkout product restructuring

The homepage now introduces Alio Checkout; the original catalogue lives at `/store`. Try `/checkout`, view `/activity`, or read `/developers` and `/merchants`. Legacy hash links continue to work. See [product vision](docs/PRODUCT_VISION.md) and the [restructuring verification report](evidence/restructuring/REPORT.md) for current evidence and limitations. The earlier engineering report remains historical.
