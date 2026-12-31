# Normal release candidate review

The normal application package is prepared locally in `.alio-normal-release/`. It has not been committed, uploaded, promoted or deployed. Existing working-tree changes were preserved. This package is a review artifact, not a substitute for a reviewed source commit.

## Changes in this preparation

- Removed `!scripts/preview-storage-check.mjs` from the candidate `.vercelignore`. Only the normal build script is allowed through the scripts exclusion.
- Copied 118 explicitly selected application/configuration/encrypted-catalogue files into an ignored, separate directory. No acceptance checker, acceptance environment overrides, browser profile, test transport bodies, plaintext products, secrets file or deployment credentials were copied.
- Preserved the normal `node scripts/build-release.mjs` build, daily worker schedule, private function inputs and restricted public output.
- Recorded exact file hashes in `normal-release-manifest.json`; manifest SHA-256: `d36f13b564b9922fe90e7757e2b7afda571504b269672e422a8529e1dc9ce9ee`.

## Checks run

From `judge-demo`, using a sanitized process environment without loading `.env`:

```text
npm run test:public
npm run test:recovery
node tests/build-fixture.mjs 0da562a1fa48b3ea077f25a0cd2bc4e52fdaef79
git diff --check
```

Results: 151/151 public tests; 16/16 recovery tests; disposable encrypted 20-product build passed; diff check passed with line-ending notices. The fixture's commit argument identifies the existing base HEAD, not a new release commit or proof that the dirty source was committed.

Each of the package's 68 JavaScript modules additionally passed `node --check <absolute-module-path>`. The local packaging check verified all 118 file hashes and 198 relative import references, with zero failures. See `normal-release-checks.json`. These checks execute no live payment and do not verify production environment values.

## Deployment configuration boundary

Use a reviewed source commit and the normal `vercel.json`, never promote the isolated acceptance deployment. Do not copy its `ALIO_ACCEPTANCE_*` flags, custom build command, test operator records or `ALIO_PREVIEW_NAMESPACE` into production. Existing production encrypted records and encryption keys must be preserved.

The optional Judge preparation feature remains default-off in `.env.example`. A production release that enables it must explicitly set both preparation opt-ins and use existing durable PostgreSQL, the matching storage key, a funded Testnet fee sponsor and the intended merchant's valid official USDC trustline. Production operator readiness has not been established by the separate test-operator evidence. Do not generate or replace production keys as a release shortcut. External services, x402 conversion and unfinished assets must retain their current safety gates.

## Remaining release work and limitations

1. Review and commit the intended source/tests/docs on the isolated branch, excluding private evidence and unrelated work. The current source is dirty; HEAD alone does not identify the package.
2. Review production configuration readiness using metadata and public account checks, without exposing secrets. Confirm whether Judge preparation is intended to be enabled. No production configuration was changed here.
3. Build and inspect a normal-config release Preview from that exact commit before requesting production approval. This local package has no Git commit metadata; do not deploy it ad hoc with the old HEAD as its source identity.
4. Preserve the documented first hosted browser run's resource-load error. Separate read-only recovery passed, and the actual two-source payment, exact merchant credit and delivery were independently verified earlier. An uninterrupted three-minute journey and physical extension acceptance remain unverified.

No new Testnet transaction, external state change, push, merge or production deployment occurred during this preparation.

## Hosted checkout disclosure refinement

The normal package was refreshed with readable quote/receipt facts and an opaque hosted header. Only display code/styles changed; authorization, quote validation, caps, signing and settlement logic were preserved. `npm run test:public` passed 151 tests; `python -B -I -S tests/run-browser-acceptance.py` passed 11 synthetic browser checks, with zero page errors. Expanded disclosures were tested at 320/390/430/1440px; mobile and desktop captures were visually inspected. Screenshots and results are in `hosted-disclosures/`. The original manifest is preserved as `normal-release-manifest-before-hosted-disclosures.json`. Existing package syntax/import checks preceded this display-only refinement; the changed UI module was separately syntax checked. No live payment or deployment was performed.

## Plain-language hosted checkout UX

Reorganized the review around wallet debits and visible maximums, followed by exact merchant credit and sponsored fee. Optional exchange/issuer detail is grouped in one disclosure. The primary button is now "Approve payment" for both settlement and source-asset combinations. Product description appears in the order summary. Wallet approval explains where to act; a pre-submission signature error exits the waiting state with "Payment not sent". Existing expiry, signature validation, server settlement checks and uncertain-submission recovery remain intact. The hosted header scrolls naturally with the page instead of covering review content. Repaired corrupted confirmation/address display characters using ASCII-safe source escapes.

Commands: `npm run test:public` (151 passed); `python -B -I -S tests/run-browser-acceptance.py` (12 synthetic browser checks passed, zero page errors); `node --check smart/checkout-app.mjs`; `git diff --check`. Browser cases include single-USDC and split review, explicit wallet waiting instructions, rejection with no submit, synthetic single submission, pending recovery, expiry, empty balance and refresh. Captures at 320/390/430/1440px are under `hosted-plain-ux/`; mobile, desktop and waiting states were visually inspected. These are synthetic UI checks, not new live settlement evidence.

The local normal release package and manifest were refreshed. Production remains unchanged. Source commit/configuration/normal Preview review gates still apply.

Wallet approval also disables payment-edit, repeat-approval and disconnect controls while it is in progress; they are restored after a refusal with quote expiry still enforced. The browser test holds a synthetic extension prompt open across a countdown tick to check this. The final synthetic browser run passed all 12 checks. No external wallet or live submission was used.
