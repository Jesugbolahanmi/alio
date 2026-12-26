# Digital-service discovery — 2026-12-26

The user cancelled the gift-card supplier search and requested easier digital-product onboarding. This research does not delete existing adapters or enable new purchases.

## Observed checks

- Rail402 public discovery returned HTTP 200 and reported 34 listings across two pages. These are listings, not 34 independently verified vendors. Some advertise mainnet; those are excluded from Alio's Testnet scope.
- The public Rail402 supported endpoint returned HTTP 200 and advertised stellar:testnet for exact and upto schemes.
- Stellar's official Testnet protected-content demo returned HTTP 402 and advertised stellar:testnet. This is a protocol demo, not a commercial product supplier.
- The fortune endpoint returned HTTP 402 and advertised 100000 atomic units of the documented 7-decimal Testnet USDC asset (0.01 test USDC). No account or API key was used for this challenge request. Paid delivery remains unverified.
- A pet-photo-to-SVG endpoint is listed at 2500000 atomic units (0.25 test USDC), using POST. An unauthenticated GET returned 404; this does not establish whether its POST workflow works. No image was uploaded.
- The shortlisted DEX-depth endpoint returned HTTP 502 with a facilitator timeout. Do not enable it based on its catalogue listing.
- Rail402's weather endpoint returned HTTP 402; it is a demo and must not be represented as independently verified real weather data.

Public catalogue responses and probe observations are retained in catalogue.json and probes.json. No payments, wallet signatures, accounts or personal data were submitted during discovery.

## Recommendation

Prioritize one external Testnet x402 service for an end-to-end delivery test, starting with the simple fortune endpoint. The pet portrait service is a more useful consumer-product candidate, but needs schema, output, licensing, availability and paid-delivery checks. Do not list either as deliverable yet.

Keep Alio's existing downloadable catalogue and QR Studio as the primary demonstrator. Additional self-hosted PDF, image and document utilities could avoid supplier onboarding, but would be Alio-operated services, not external Testnet suppliers.

Cloudflare Workers AI and Pinata offer documented self-service developer access. Their quotas are separate from Stellar: a free developer tier does not mean either accepts Testnet tokens. Any Alio wrapper needs its own payment integration, usage caps and provider-term review.

## Sources

- https://developers.stellar.org/docs/build/agentic-payments/x402
- https://stellar.org/x402-demo
- https://github.com/tolgayayci/rail402
- https://testnet.rail402.dev/discovery/resources
- https://developers.cloudflare.com/workers-ai/get-started/rest-api/
- https://developers.cloudflare.com/workers-ai/platform/pricing/
- https://pinata.cloud/pricing
- https://pinata.cloud/blog/how-to-use-pinata-a-step-by-step-guide-for-beginners/

## Verification still required

Explicit Testnet-only payment selection; expected asset/issuer and recipient; independent ledger confirmation; actual useful response/file; retry and duplicate-payment behavior; provider attribution and resale permissions; practical uptime. Discovery metadata and HTTP 402 alone do not satisfy these checks.
