# Alio visual comparison — 24 December 2026

The 18 PDF pages are rendered in `evidence/reference/page-01.png` through `page-18.png`. The PDF's presentation frame and page navigation are intentionally absent from the application. Current browser captures are in `evidence/current/`.

| Reference | Implemented view | Observation |
| --- | --- | --- |
| Page 01, landing | `home-1440.png`, `home-390.png` | Navigation, midnight hero, violet QR artwork, calls to action, and four featured products follow the reference. The live wallet action says “Connect wallet” because existing wallets are supported as well as disposable Testnet wallets. The mobile site retains navigation and product discovery beyond the single-screen concept shown on page 15. |
| Page 02, marketplace | `store-1440.png`, `store-390.png` | The first six Featured products, extracted artwork, search icon, and six category chips now match the reference order and taxonomy. The working catalog paginates all 20 products. Its footer and pagination extend beyond the PDF's framed concept. |
| Page 03, product details | `product-qr-studio-1440.png`, `product-qr-studio-390.png` | Main QR artwork, title, seller, features, price, checkout action, and delivery note are close to the reference. The app adds related products below the note as required by the brief. |
| Page 04, wallet onboarding | `wallet-1440.png`, `wallet-390.png` | The midnight starter-balance panel and Testnet copy follow the reference. The working build separates Freighter connection from disposable-wallet creation, so its right panel has more controls and explanation than the PDF concept. The displayed starter amount is explicitly a sponsor request, not a fabricated available balance. |
| Page 10, purchases | `purchases-1440.png`, `purchases-390.png` | “All orders,” “Ready,” and “Needs review” filters now match the reference and operate on actual status records. The captures show the genuine empty state; a browser test with mocked state confirmed that completed and pending entries separate correctly. A side-by-side populated-state comparison still requires a controlled purchase. |
| Page 15, mobile discovery | `home-390.png`, `product-qr-studio-390.png` | Artwork, headline, and primary actions adapt to the same narrow layout. The browser view is a responsive web page, so it does not include the PDF's phone mockup chrome. |

Playwright checked the marketplace at 320, 375, 390, 430, 768, 1024, 1280, 1440, and 1920 pixels after the changes above. No horizontal overflow was observed. Search, empty results, the Productivity filter, and Featured/A–Z sorting were exercised locally. These are interface checks; they do not verify a live Stellar purchase or supplier integration.

The other PDF screens have rendered references, but this report does not claim a completed side-by-side visual review of their transaction-dependent states. Those states still need fresh captures from controlled Testnet journeys and comparison against pages 05–09, 11–14, and 16–17. Page 18 is the PDF's document wrap-up, not an application screen.


## Payment-engine verification, 25 December 2026

Genuine Testnet quote and confirmation states are now captured under `marketplace-checkout/` and `hosted-checkout/preview/`. PDF pages 06 and 07 were inspected beside these captures. The confirmation now changes to a success heading only after independent settlement verification, and the receipt reflects actual spending and sponsored fees. The layout retains additional wallet identity and technical details, so full pixel equivalence is not claimed. Real QR Studio and merchant confirmation captures are under `qr-live/` and `merchant/`. The merchant screen passed overflow checks at all nine requested widths.
