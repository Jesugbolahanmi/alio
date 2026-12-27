# Alio UI final refinement

Implemented on the isolated codex/checkout-ux worktree, based on ae62520. This is a frontend/context refinement; the unfinished four-asset engine is excluded.

1. **Issues discovered:** lost checkout context, default product substitution, empty-wallet route errors, blank paused demo, oversized hero, hidden tablet Testnet badge, inconsistent spacing, documentation anchors, Store back-state and populated Activity wrapping.
2. **Corrections:** shared Cobalt tokens and alignment, compact home, neutral/context-specific wallet, preserved 1/5/10 selection, hosted inline setup/funding, safe review cancellation, exact balances, semantic product links, persistent discovery controls, consistent Activity/receipt/help/services/docs.
3. **Visual comparisons:** visual-comparison.md, before/, after/, mobile/, motion/. Actual rendered screenshots and recording; authorized states are synthetic fixtures.
4. **Files:** smart/ui.css, styles.css, index.html, checkout.html, app.mjs, platform.mjs, routing.mjs, checkout-app.mjs, checkout-demo.mjs, services-ui.mjs, ambient.mjs, amounts.mjs; one static stylesheet route in server.mjs; tests/scripts and this evidence.
5. **Reusable parts:** CSS tokens/layout rails, wallet context validator, code example/copy component, wallet-choice cards, exact numeric formatter, status/timestamp presentation, shared card/focus/mobile styles.
6. **Responsive:** fourteen widths from 320 to 1920, eleven routes (154 cases), all twenty product pages; no horizontal page overflow and visible Testnet. Short laptop and mobile navigation covered by automated browser runs.
7. **Accessibility:** keyboard/focus, labels, copy status, headings, reduced motion and reflow checks; see accessibility-report.md for explicit limits.
8. **Performance:** actual local browser measurements in performance-report.md; hosted measurements recorded separately, no invented score or field INP claim.
9. **Existing regressions:** 106 baseline checks preserved, 109 final total pass; updated intentional presentation expectations.
10. **New checks:** UI context, docs routing, exact precision; 19 grouped browser checks covering fifteen journeys and responsive matrix.
11. **Context bug:** corrected and locally verified with synthetic connection/setup/rejection/approval; see checkout-context-verification.md.
12. **Hosted verification:** tracked in deployment-verification.md and preview/production evidence. No local-only claim is presented as live success.
13. **Commit:** UI source bd90cd570e86f421461552c846b4762612b9f137; later evidence-only commits are recorded by deployment metadata.
14. **Target:** https://alio-sage.vercel.app.
15. **Limits:** real wallet extension prompts, physical iPhone/Safari, full screen-reader audit and live supplier credentials are unverified here. Unavailable suppliers remain unavailable. No new real payment was performed. This is a Testnet hackathon application, not a production-readiness certification.
16. **Isolation:** scope-verification.json proves payment files unchanged and unfinished original four-asset tracked diff/status unchanged. No four-asset implementation was started.

Implemented and verified locally and on preview: UI/context changes and synthetic browser journeys (154 cases each). Local regression/build pass. Simulated: financial/extension responses in browser tests. Preview/live verification is documented only after execution. External dependencies and fresh real-wallet acceptance are not fabricated.
