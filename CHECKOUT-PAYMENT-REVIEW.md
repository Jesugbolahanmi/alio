# Checkout payment candidate: independent review

This candidate builds on `3bb900d49e9ad494ce057e9cf4e741a7dfb51f38`. It is not approved for preview, merge or deployment. The cumulative patch is based on `9474691b234ff32c4bd32d1e778959c75cbf6499`.

Hosted and merchant intent quote, submission and reconciliation perform external calls outside the request lock. A quote is committed only if its stored intent still matches the snapshot and wallet/merchant checks pass again. Submission preflight and signature validation precede a short transaction that revalidates, reserves sponsorship and journals the exact envelope. Only the request that commits that journal submits; retries reconcile it. Receipt lookup runs outside the lock and commits only against the same journal. Attribution and settlement are committed together. An ambiguous submission is never automatically resent.

The non-durable local file backend still cannot guarantee multi-file crash atomicity. Other application actions, including legacy Store operations and balance reads, can still hold the global lock during network I/O. A process that dies after journaling but before transport leaves a recovery-required payment; it is not automatically resent. Review these tradeoffs and authorization revalidation before release.

Validation performed with test doubles and sanitized environments:

- All 15 files in `npm run test:public` passed individually with Node network permission denied, no database credentials and writes restricted to a disposable directory.
- `node --experimental-vm-modules --test tests/payment-concurrency-offline.mjs tests/payment-http-lock-offline.mjs tests/intent-atomic-offline.mjs tests/storage-lock-offline.mjs` tests stale snapshots, lock release, concurrent submission, lost response, rollback and merchant dispatch. These are not PostgreSQL tests.
- `python -B -I tests/run-browser-acceptance.py` ran all nine existing synthetic checkout browser checks with all HTTP intercepted, including caps, wallet rejection, single submission and uncertain-payment recovery. `tests/browser-recovery.py` covers cross-tab recovery. Neither test contacts a live wallet, payment server or ledger. These do not encompass every legacy browser script.
- `node tests/build-fixture.mjs <40-character-commit>` generates 20 disposable encrypted products and a random key in an ignored test directory, substitutes fixture digests in a disposable catalogue, and builds there with network permission denied. It does not verify real product content or a deployable release artifact.

Real PostgreSQL was unavailable. On a machine with Node dependencies and PostgreSQL `initdb` and `pg_ctl` already on PATH, run `python -B -I -S tests/run-postgres-isolated.py`. It creates a fresh loopback-only cluster under the ignored `.alio-pg-fixtures` directory, checks its data directory before creating the schema, and stops it afterwards. It never reads a database URL from the caller's environment. This harness itself has not been run here. Extend it to cover connection loss during commit, real journal/transport races and independent processes before release.

Before any preview: independently review the patch, run the disposable PostgreSQL harness and full browser acceptance, test crash and concurrency cases with real PostgreSQL, and build the exact approved commit with authorized release materials. Reconfirm deployed-source parity and preserve the cap, wallet approval, settlement, replay and protected-delivery checks. No production deployment is authorized by this document.
