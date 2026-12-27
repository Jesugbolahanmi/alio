# Accessibility verification

Locally verified with actual Chrome/Playwright: one visible h1 on seven principal pages, zero unnamed visible buttons, zero unlabelled visible form inputs, zero broken visible images. Tab navigation, visible focus styling, native mobile disclosure menu, Escape close, keyboard product links, docs anchors, copy status, reduced-motion manual demo and disabled expired-quote action are exercised. 640 CSS-pixel reflow is a 200%-equivalent layout check, not an operating-system zoom certification.

Fourteen viewport widths pass page overflow checks across eleven routes. Testnet remains visible. All twenty product detail routes retain their title, price and checkout action. Financial numbers retain exact Stellar precision; they are not rounded upward.

Computed contrast samples are recorded in local/browser-audit.json. All sampled foreground/background ratios were at least 4.5:1; gradient/animated surfaces were additionally inspected visually and mobile animation opacity reduced. This sampling is not an exhaustive composited-pixel audit. Focus uses a visible three-pixel outline; primary controls use 44?48px minimum heights. Screen-reader announcements use status regions; native labels/details/links remain semantic.

Not independently verified: full assistive-technology testing, VoiceOver/TalkBack, physical touch devices, every dynamic supplier/error combination, and a complete WCAG 2.2 AA audit. No certification is claimed.

A fresh-profile attempt to set native Chrome browser zoom did not take effect in headless mode (devicePixelRatio stayed 1; actual200Percent=false). Evidence is retained as zoom-preference-attempt.json/png. It is not counted as a successful 200% browser-zoom test. The reflow equivalent passed; true desktop zoom remains unverified.
