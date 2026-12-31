# Submitted Judge Demo release - 31 December 2026

The submitted public links are updated:

- Live application: https://alio-sage.vercel.app/
- Guided disposable-wallet demo: https://alio-sage.vercel.app/demo
- Wallet-free historical proof gallery: https://alio-sage.vercel.app/demo#proofs
- Public source: https://github.com/Jesugbolahanmi/alio/tree/main

Application release: `b0bea181a5c60f9fac02da7cfec2fddd74476c0d`, fast-forwarded onto public main. The documentation publication follows that commit. No force push, independent main overwrite, operator-key replacement or fresh payment was performed during release publication. Production uses its existing PostgreSQL and operator; the isolated acceptance namespace was not promoted.

## Verified

- GitHub public CI passed for the application release: https://github.com/Jesugbolahanmi/alio/actions/runs/53031480735 . Local public regressions passed 157 tests; recovery regressions passed 16; synthetic browser journeys passed 12 checks.
- A normal-build Preview restored the previously authorized paid order, confirmed payment and downloaded content matching the original digest, with zero signed dispatches. Its different origin received only the original authorized disposable session, no signing key. An earlier attempt without that origin-specific browser authorization timed out at download; this did not indicate payment failure or cause repayment.
- The production build validated all 20 real encrypted product packages. The cloud-only read-only guard passed database/key/origin configuration, existing operator, funded sponsor and authorized official-USDC merchant trustline checks. No local export of production secrets was used.
- Public `/config` identified the new application commit, PostgreSQL and Testnet. The public checkout UI and stylesheet matched the committed files byte-for-byte. `/products` returned all 20 products. Private environment/source/product paths returned 404; unauthenticated worker access returned 401.
- Fresh production browser checks passed home, Judge Demo, Checkout, Store and Developers at 390px and 1440px: 10 page/viewport checks, zero page errors and no horizontal overflow. Only public GET requests were allowed. The live demo entry and historical gallery were present. See the JSON results and screenshots beside this report.

Bounded EURC preparation is enabled on the submitted site using `ALIO_JUDGE_PREPARATION=1` and `ALIO_JUDGE_PREPARATION_HOSTED=1`. It requires separate quote review and approval, uses genuine routes, and preserves pending-payment recovery. Unsupported/unfinished assets remain gated.

## Limits

No new production payment was submitted as part of publication. Earlier independent hosted two-source settlement/delivery evidence remains in the stabilization report; this release does not manufacture a new receipt or claim uninterrupted three-minute or physical-extension acceptance. Testnet liquidity, Friendbot and third-party availability can change. If live setup or a route is unavailable, judges can inspect the wallet-free proof gallery. Never pay again while an original payment is uncertain.
