# Visual comparison

Reference is the existing Cobalt release ae62520 and the requested refinement brief, not a redesign of the earlier PDF. Actual browser captures: 47 baseline screenshots in before/; 51 final screenshots in after/. Synthetic authorized views are explicitly labelled in capture.json. Desktop 1440px and mobile 390px captures were inspected.

| Area | Before | After |
|---|---|---|
| Home | Tall hero, duplicated payment explanation, blank paused demo | Compact hero, small supported-assets/real connected-balance summary, one visible autoplay demo |
| Navigation | Uneven rail; Testnet disappeared at tablet widths | Shared width/gutters, three primary destinations, visible Testnet and accessible mobile menu |
| Wallet | Implicit QR Studio/default product context | Neutral generic wallet or explicit selected product/field-guide amount |
| Checkout | Funding link left private invoice; limited review cancellation | In-place setup/funding, preserved invoice, exact source maximums and merchant settlement, safe cancel review |
| Store | Padded cards retained | Semantic links, contained artwork, wrapped titles, filters restored after product navigation |
| Activity/receipt | Thin empty state and inconsistent rows | Clear empty/filter states, dated populated rows, separated exact spend and private receipt metadata |
| Developer guide | Long plain examples and broken supported-assets destination | Section navigation, labelled copyable code, syntax spans, actual API anchors and asset identities |
| Merchants/services/help | Inconsistent section density | Shared type/spacing, five merchant capabilities, explicit unavailable services, aligned recovery cards |

Inspected the four demo stages; the real silent recording in motion/homepage-and-checkout.webm demonstrates playback and checkout-context navigation. Mobile background was softened after inspection to preserve contrast. Screenshots depict real rendered components, never PDF/image overlays. Long code blocks intentionally scroll within their own labelled panels.

Limits: Chrome emulation is not physical iPhone/Safari testing. Synthetic wallet screens prove presentation and UI control flow, not a new ledger settlement. No claim of pixel identity with the superseded PDF is made.
