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
