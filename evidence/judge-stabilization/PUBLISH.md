# Reviewed branch publication

Publication target: `origin/feat/judge-demo`. No main merge, production deployment or new transaction is authorized by this publication step. `vercel.json` disables automatic Git deployment for this exact branch; the ordinary application build and production branch behavior are unchanged.

The publication includes the Judge Demo, bounded preparation and persistent recovery work, hosted checkout UX, synthetic tests, documentation and curated evidence. `payment/engine.mjs` and `payment/routing/` are unchanged relative to the existing branch HEAD. Latest local checks: 151 public tests, 16 recovery tests, and 12 synthetic browser checks passed. Live settlement evidence is historical and remains separately qualified in REPORT.md. No new live acceptance is claimed.

Browser profiles, authentication transport captures, disposable keys, local release packages and raw live-run session records remain local and ignored. The unrelated imported `CHECKOUT-RELEASE-EVIDENCE.md` is also left local; it describes a different frozen release. A sanitized read-only recovery result is published as `hosted-readonly-result.json`.

Source files were staged using an explicit path list. Staged text was checked for Stellar seed patterns, private checkout URL fragments, database URL literals and prohibited private paths; no matches were found. This is a scoped credential-pattern check, not a guarantee that arbitrary secrets can never exist.

Normal-config Preview and production configuration review remain release gates. GitHub CI results are separate from the local test results above.
