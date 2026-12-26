# External service verification

## Daily Fortune

Public service: https://alio-sage.vercel.app/services/fortune. Provider endpoint: `https://try-cli-jukj.onrender.com/fortune`. Price: exactly 0.01 Testnet USDC, Soroban token `CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA`. Settlement address: `GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B`.

The provider returned actual fortune text and six distinct lucky numbers. Public hosted payment `2ad25e0d6d70ac1df87157f1a0adebd3cf9596207872d24dfb93cb0f70f1ab9f` was independently confirmed in ledger 6457964. Preparation and approval were separate HTTP requests, repeated submission returned the original result, and a later authenticated request recovered the saved result. See `03-hosted-x402/production/result.json`.

This uses a dedicated automated Testnet signer. Real Freighter authorization-entry acceptance is not proven by that test. The service is for entertainment; provider uptime and retention are external dependencies.

## Pet Portrait Studio

Provider endpoint: `https://try-cli-1.onrender.com/sketch`. Exact price: 0.25 Testnet USDC, same token and settlement address as Fortune. These are two external endpoints, not evidence of two independent operators or a commercial partnership.

The authorized input was an AI-generated cat, never a personal photograph. Provenance and the input checksum are in `05-pet-portrait/`. The first paid request (`6cf04bf2355f9a950f2c0539ddf774cb1a36a5ef6a4f71cffbed2edcf03685f5`, ledger 6457740) returned SVG that exceeded the initial path-length bound. Its body was not retained by that first harness and delivery remains unresolved. No refund is claimed.

Automatic approval review rejected another payment while that delivery remained unresolved. The user explicitly approved one additional 0.25 Testnet USDC test. That second request (`8c0306d69965e9ad42b32361f09a78855167e7b5429f1bacec2d40c590728965`, ledger 6457798) retained its response privately before validation. The saved SVG was revalidated locally after replacing the overly small per-path bound with a two-megabyte overall bound plus a 50,000-command complexity limit. No new provider request or payment was made during recovery.

The actual output is a 1.77 MB passive-geometry SVG with 37,815 path commands. A white-background raster preview was visually inspected and matches the synthetic cat. The safe SVG is available as a repository evidence download, not a fabricated placeholder. See `result-2-recovered.json`, `provider-portrait-2.svg`, and `provider-portrait-2-white-preview.png`.

**Public portrait checkout remains disabled.** Hosted upload-to-delivery, buyer Activity entitlement for this diagnostic purchase, provider privacy/retention terms, and a real wallet upload approval remain unverified. Do not upload personal photos or enable the service until those release conditions are satisfied. No third portrait test is authorized by the additional approval already used.

## Hosted x402 architecture and limits

The hosted implementation stores preparation, wallet authorization commitment, submission status, response candidate, proof and result in encrypted PostgreSQL records. It uses the official Stellar SDK to serialize/restore assembled transactions across requests. It claims a request before external dispatch and never automatically resends an authorization after uncertainty. Independent ledger verification binds buyer, Testnet, exact asset, amount, recipient, authorization and transaction uniqueness before result access.

The curated registry pins HTTPS origins, paths, prices and asset identifiers. The HTTP client validates/pins public IPv4 DNS, refuses redirects and limits time/response size. No supplier or merchant secret enters browser bundles. Portrait inputs are actually decoded, bounded and reencoded with metadata removed; SVG outputs use a passive XML allowlist and image rendering rather than HTML injection.

Only exact Testnet USDC is supported for these external services. Store multi-asset routing does not imply external x402 conversion support. The older process-local x402 demo remains local-only and is disabled on Vercel. Gift cards/Reloadly remain paused. An uncertain paid delivery requires recovery or review, never a second automatic charge. Expired portrait preparations are cleaned on access; there is no verified global retention sweep, and public uploads remain disabled.
