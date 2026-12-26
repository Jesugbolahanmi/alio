# Pricing audit before implementation

Inspected production source `0666aef`, then the requested `codex/fortune-wallet-test` branch at `c39482d`. Dedicated working branch: `codex/pricing-polish`. Main's baseline has 83 passing tests. The wallet branch includes opt-in two-step external-service funding and a branch-only tiny-EURC fixture; these are distinct from the primary Store demonstration and must not be silently enabled in production.

## Price authority

| Source | Authority | Existing behavior / proposed treatment |
|---|---|---|
| All 20 Store products and QR Studio | Alio server catalogue | Currently hardcoded 1 USDC in quote and UI. Introduce catalogue prices and a quote-bound product snapshot. |
| Historical purchases/receipts | Actual verified order and ledger | Preserve their original amount, even when today's catalogue price changes. |
| Daily Fortune | External provider | Pinned 0.01 Testnet USDC; verify unpaid 402 challenge, display 1¢ prominently, retain exact USDC authorization. |
| Pet Portrait Studio | External provider | Pinned 0.25 Testnet USDC; verify unpaid challenge, display 25¢, keep public checkout disabled. |
| Legacy local API protocol fixtures | Alio fixture / external endpoint respectively | Preserve exact terms and local-only gate; format presentation only. |
| Fieldwork merchant | Merchant server | Exact 0.03 Testnet USDC; preserve separate deployment/price and format Alio's view only. |
| Generic merchant checkout | Authenticated merchant server | Merchant amount authoritative; browser cannot set it. |
| XLM/EURC/INK conversions | Live executable Stellar paths | Never replace with illustrative rates; retain issuer, caps, actual source and destination quantities. |
| Starter wallet and demo grants | Alio-controlled Testnet fixture | Preserve actual 0.60 USDC + 0.40 INK starter and explicit grants. This is not a zero-USDC claim. |
| Fees and account/trustline reserves | Network state and sponsor policy | Distinguish sponsored transaction fees from locked reserves; never treat reserve as purchase price. |
| Landing examples | Illustration | Label examples and distinguish from live signed quotes. |

## Product-by-product proposal

ZIP manifests for all 20 actual bundles are preserved in `product-audit.json`. No bundle contents, art, descriptions or entitlements will be replaced. These are small resources, so no existing item justifies a new 10 or 15 USDC premium tier.

| Product | Previous | Proposed Testnet USDC | Contents / reason |
|---|---:|---:|---|
| QR Studio API | 1 | 5 | Hosted 100-code quota and JS/Python client kit; API package. |
| Signal sounds | 1 | 2 | 12 WAV interface effects and listening page; small creative pack. |
| Outline icons | 1 | 2 | 24 editable SVG icons and preview; small design pack. |
| Wave backgrounds | 1 | 2 | 12 SVG backgrounds with matching CSS; small creative pack. |
| Invoice desk | 1 | 3 | Editable offline invoice tool with printing/export workflow. |
| Focus clock | 1 | 1 | Small single-purpose offline timer; inexpensive demonstration product. |
| Recall cards | 1 | 1 | Small local flashcard app; retain inexpensive study resource. |
| JSON workbench | 1 | 3 | Small offline validator/formatter; does not justify a larger developer bundle tier. |
| Studio portfolio | 1 | 3 | Editable responsive HTML/CSS template. |
| Launch page | 1 | 3 | Editable responsive landing-page template. |
| Pride and Prejudice | 1 | 1 | Public-domain EPUB plus original reading guide; retain low price. |
| Frankenstein | 1 | 1 | EPUB plus original guide. |
| The Picture of Dorian Gray | 1 | 1 | EPUB plus original guide. |
| The Adventures of Sherlock Holmes | 1 | 1 | EPUB plus original guide. |
| Dracula | 1 | 1 | EPUB plus original guide. |
| Treasure Island | 1 | 1 | EPUB plus original guide. |
| Jane Eyre | 1 | 1 | EPUB plus original guide. |
| Emma | 1 | 1 | EPUB plus original guide. |
| A Christmas Carol | 1 | 1 | EPUB plus original guide. |
| Moby Dick | 1 | 1 | EPUB plus original guide. |

## Engine assessment and release gate

The modern payment engine already takes exact arbitrary totals and verifies exact settlement. The Store adapter supplies a hardcoded total of 1, and the UI repeats it. This can be corrected without changing routing, sponsorship, signatures or network arithmetic. New Store quotes need a signed SKU/digest/price snapshot; historical quotes must retain their old commitment format and original amount. Download entitlement continues to verify the archived receipt, not today's price. The legacy fixed-credit planner remains intact for its historical/gift fixture use.

Implementation must reject browser-supplied Store price fields, bind the authoritative snapshot into the payment memo, validate it before signing/submitting, and preserve historical orders. Keep the existing starter wallet adequate for several 1-USDC products; clearly explain its balance is not enough for every new tier. The primary zero-USDC demonstration should use Focus clock (1 USDC), actual eligible non-USDC balances, explicit caps requiring both sources, and independently verified protected delivery. Any Alio-issued INK liquidity is controlled store-credit demonstration liquidity, never independent FX.
