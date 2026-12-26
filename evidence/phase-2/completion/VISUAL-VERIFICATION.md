# Visual and responsive verification

The final public build passed 138 read-only browser checks. The focused service/merchant run passed 45 route/width checks at 320, 375, 390, 430, 768, 1024, 1280, 1440 and 1920 pixels with no runtime errors or horizontal overflow. These checks used isolated Playwright browser contexts; they did not control or inspect the user's personal wallet browser.

Screenshots are actual rendered application pages, not PDF screenshots displayed as the app. The original Alio wordmark, violet actions, midnight text, white/off-white surfaces, rounded cards and font hierarchy remain. Services and merchant pages were visually inspected at desktop/mobile widths; the synthetic portrait output was also inspected on white so its black line art was visible.

| View | Desktop evidence | Mobile evidence |
|---|---|---|
| Services catalogue | `responsive/release-e-production/release-e-production/services-1440.png` | `responsive/release-e-production/release-e-production/services-390.png` |
| Daily Fortune | `06-services/final-public/services-fortune-1440.png` | `06-services/final-public/services-fortune-390.png` |
| Portrait disabled state | `06-services/final-public/services-portrait-1440.png` | `06-services/final-public/services-portrait-390.png` |
| Merchant integration | `06-services/final-public/merchants-1440.png` | `06-services/final-public/merchants-390.png` |
| Fieldwork separate brand | `06-services/final-public/fieldwork-1440.png` | `06-services/final-public/fieldwork-390.png` |

The current Checkout-first product follows the later restructuring directive. New external service and Fieldwork pages do not have corresponding original PDF pages; Fieldwork intentionally has its own cream/green sample-merchant identity. The earlier 18-page reference render and prior comparison artifacts remain under the repository's reference evidence. This run does not establish pixel-perfect matching for all 18 original screens or a full real-wallet purchase journey. Initial harness readiness/hidden-heading mistakes were corrected before the successful final reports.
