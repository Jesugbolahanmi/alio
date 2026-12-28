# Alio public API — separate Testnet preview

The submitted release is unchanged. The preview extends the existing merchant API, not the settlement engine.

1. Discover exact asset identities: `GET /api/v1/assets`.
2. Explore an indicative multi-asset allocation: `POST /api/v1/quotes` with
   `{"buyer":"G...","settlement":"native","amount":"1.0000000"}`. Replace G... with a real public funded Testnet address. Do not include a private key. No recipient, XDR, order or payment is created. A successful estimate does not establish receiver trustline capacity, sponsorship or future liquidity.
3. Access the machine-readable specification: `GET /api/v1/openapi.json`. The developer page has a quote playground. Server-side merchant SDK: `examples/alio-client.mjs`.
4. Obtain merchant credentials through operator provisioning, or the experimental wallet-signed enrollment below.
5. Create an authenticated payment intent. Redirect the buyer to the private returned checkout link, never log or publish it. The buyer signs and the merchant verifies the receipt before delivery.

## Experimental registration

Enable `ALIO_SELF_SERVICE_TESTNET=1` only on a local instance or isolated Vercel **preview** with separate storage. Production registration is refused even if the flag is set. Register an activated Testnet account with a sufficient master signer and authorized receiving trustline.

POST `/api/v1/merchants/challenge` with `destination`, `name`, `settlement` (exact asset key). Sign the returned human-readable message with the destination wallet via SEP-53. Send the same terms, challenge `id` and base64 message `signature` to `/api/v1/merchants/register`. A unique random server token is issued once; only its hash is stored. Registration binds the merchant to that destination and asset; it never authorizes a transaction. Store credentials in a server-side secret store. Name is self-declared, not a verification badge.

Use `X-Alio-Merchant` and `Authorization: Bearer` for authenticated operations. The registration endpoint does not accept webhook URLs, allow changes to receiving addresses or issue multiple keys for the same wallet. For now use authenticated status/receipt polling and acknowledge fulfilment. Webhook provisioning and credential rotation/recovery require operator review; no automatic unrestricted webhook target. Preview registration is experimental; accounts are not migrated to production. The global enrollment budget is persisted; public quote/concurrency throttles are per runtime instance. Deploy a distributed request limit and enrollment abuse monitoring before broad availability. Testnet fee sponsorship is governed by the existing budget.

## No real funds
All amounts are decimal strings in Testnet asset units, not a dollar conversion. Receipt verification, signed payment requirements, protected delivery and idempotency continue to use the existing merchant engine.

## Acceptance evidence (2026-12-28)

102 public regression tests passed. The isolated local HTTP service issued a new wallet-verified merchant credential, created an idempotent checkout, and obtained a public two-source indicative quote without an XDR. A disposable buyer with zero USDC signed the subsequent authenticated quote. The merchant received exactly 1.0000000 USDC via EURC + XLM in two strict-receive operations in one atomic Testnet transaction ([ledger proof](https://horizon-testnet.stellar.org/transactions/f65741a459e0287130560503ecede6dc78899f9016a0f64455a073fd517f3a6e)). A duplicate submission returned the same hash; receipt and fulfillment acknowledgement were separately checked. See [sanitized evidence](../evidence/open-api/local-testnet-2026-12-28.json). This is local isolated acceptance, not a hosted deployment or commercial transaction.
