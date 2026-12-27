# Deployment verification

Release preparation is complete locally. Preview and production deployment results will be appended after their actual checks. Intended target: https://alio-sage.vercel.app. Baseline rollback deployment: dpl_H3EseTVrbhr1nGn53hpV4sdkAJ28 (ae62520).

No deployment success is claimed until the hosted build commit, browser journeys and existing paid recovery pass. Preview automation access must be revoked after verification; protection stays enabled.

## Verified preview

- Source commit: bd90cd570e86f421461552c846b4762612b9f137.
- Deployment: dpl_3EYS4V7wYPtLqQeCH8dpm6R1wktz.
- URL: https://alio-nbo9eqje5-jesugbolahanmis-projects.vercel.app.
- Exact commit, PostgreSQL, Testnet, all twenty products, protected files/worker and nine frontend byte digests passed.
- All nineteen grouped browser checks passed, including 154 route/width cases, all twenty products, exact 5/10 context, simulated rejection/approval/recovery, demo and keyboard/reduced motion. Final run: zero page errors, failed requests and retries.
- Actual preview performance and visually inspected desktop/mobile captures saved. Wallet/API interactions are synthetic; no new transaction was sent.
- Historical production account order is absent in preview; genuine recovery remains to be verified on production.

Production publication follows this verified preview. Rollback remains the prior ae62520 deployment above. Application frontend bytes are pinned by preview/release.json and will be compared on production.

## First live verification

Build 5b4e4b5a4c75f8933dbb2323efc96d6d3942e76d deployed as dpl_5HpYFu3fLgCmq7LZnix29Y2TLzKC. All nineteen grouped browser checks pass with 44 responsive cases at 320/390/430/1366 and all twenty product pages. Page errors and failed requests: zero. Exact commit, frontend digests, protected files and genuine historical protected re-download recovery pass. No new payment. First live LCP exceeded the requested target, prompting a small frontend startup follow-up; original measurements are retained.

Loading-refinement preview ed1ff6c397a4d28e54237653d724c8043608065f (dpl_CRappsbuCSwybyDE8RVNVzJ8C8jv) passed twelve exact frontend/HTML digests, actual anonymous 5/10 context/refresh, demo, docs, desktop/mobile smoke and measured accessibility/performance checks. Vercel appends a feedback script to preview HTML; only that identified suffix is excluded when hashing HTML. Static module/stylesheet bytes remain exact.

Final frontend preview d05bea38eceb55b2cd58985eb9ae4abe789c1f70, deployment dpl_J4BvBNFMSxHTrht7QWZG6mKYEYpQ, passed actual anonymous checkout-context/demo/docs/mobile checks and exact file verification. Both task-created temporary bypasses were revoked; anonymous and revoked-header requests receive 302. No protection was disabled. Metrics and remaining performance miss are retained in preview-final/.

## Final live UI verification

- URL: https://alio-sage.vercel.app. Frontend source: d05bea38eceb55b2cd58985eb9ae4abe789c1f70. Deployment: dpl_4aAxmW4T7kzLHK3FMbxtNK5LcLMD (https://alio-isu9dtas8-jesugbolahanmis-projects.vercel.app).
- Actual anonymous 5/10 amount selection ? wallet ? refresh works with no unrelated product. No API/wallet stubs in this smoke run; no wallet connection or financial operation was requested.
- Exactly one automatic demo, supported-assets destination, visible Testnet and no page overflow at 320/390/430/1366 pass. Final desktop captures after network-idle were visually inspected; early screenshots can show artwork still loading.
- All twenty products and protected file paths are checked. The final source comparison normalizes only Windows CRLF versus committed Git LF, and the exact Vercel feedback suffix for HTML; raw served digests are retained. The initial strict-raw comparison correctly exposed this line-ending difference, not a different application implementation.
- The read-only HTTP verifier now consumes response bodies to release its connection pool. An earlier negative-path request timed out; that failure was not counted as success.
- Genuine historical paid order and protected re-download digest pass again on the final UI. Transaction evidence: 8a8aacb0eb0e65ee0a07918bb6baf0c0da041e079a5283abbdd797cfea65a9cc. New payments: zero.
- Final live measurements: LCP target remains missed; CLS <0.1. No production-ready claim.

Final evidence-only publication may advance the build commit without changing these reviewed frontend files. Its exact build and canonical frontend digests are checked under publication/. The earlier 5b4e4b5/dpl_5HpYFu3fLgCmq7LZnix29Y2TLzKC and original ae62520/dpl_H3EseTVrbhr1nGn53hpV4sdkAJ28 remain rollback references. Restore a known deployment through the existing Vercel project if required; do not mix in the unfinished four-asset branch.

Seven original product-art PNGs were additionally fetched from the live site and matched their source SHA-256 digests. Final verifier result: production-final/release.json (full mode, four grouped checks, zero new payments).
