# Checkout lock candidate and release gates

Update: this review records the earlier candidate. For the subsequent payment lock refactor and current validation, see [CHECKOUT-PAYMENT-REVIEW.md](CHECKOUT-PAYMENT-REVIEW.md).

Base: `9474691b234ff32c4bd32d1e778959c75cbf6499`, matching the public build metadata and remote main observed on 28 December 2026. Metadata is not a byte-for-byte deployment attestation. This branch is a review candidate, not an approved release.

The PostgreSQL path creates an intent, outbox event and idempotency index in one transaction. The disposable PostgreSQL 17 CI run linked from CHECKOUT-PAYMENT-REVIEW.md passed real contention, rollback and connection-loss checks. Local file storage does not implement transactions and cannot promise crash-atomic multi-file creation.

Sandbox checkout saves a request ID per wallet and terms in localStorage, with Web Locks for cross-tab coordination. It keeps the ID until a verified settled checkout is explicitly replaced. Storage or Web Locks failure blocks creation. Clearing site data or changing profiles/devices cannot be recovered this way. The replacement control requires the original checkout to have been loaded as settled; abandoned or cancelled checkouts need a separately designed recovery path.

The sandbox merchant identity is read under the lock, its network checks run outside it, and wallet authorization/state and merchant identity are checked again under the lock before creation. Hosted checkout and legacy Store quote, signing and reconciliation use external calls outside the lock, with state revalidation and signed-payment journaling. Other application actions can still hold the global lock during network operations. The wait remains bounded and lock conflicts remain possible.

Validation: all 15 public test files passed individually using a scrubbed environment with Node network permission denied and filesystem writes restricted to a disposable test directory (the auth test ran with that directory as its cwd). Six lock/recovery tests, five synthetic intent/storage tests, and one offline Chromium cross-tab/refresh/lost-response test passed. The public suite includes synthetic checkout UI and signature/submission regressions; it is not the complete browser acceptance suite. No live wallet, payment, external service or production database was used.

Release gates:

1. Repeat PostgreSQL CI against the exact release candidate and review its coverage. The prior run used a disposable CI service, not production credentials. No local PostgreSQL installation or service was found in this environment.
2. Design and test crash-atomic local file persistence, or explicitly constrain atomicity claims and use to durable PostgreSQL. Test old records and failed/ambiguous commits.
3. Move other safe network reads outside the lock with snapshots and revalidation. For submission and reconciliation, preserve the durable signed-envelope journal, idempotency, attribution and exact settlement verification; never rerun a payment operation merely because a lock or response failed.
4. Complete full offline browser acceptance for spending caps, wallet rejection, duplicate-payment prevention, protected delivery, USDC/XLM, concurrent tabs, storage denial and recovery. The existing live-oriented scripts require a suitably isolated, mocked environment before running.
5. Reconfirm the then-current deployed source, review this candidate and run all checks against the exact release commit. Build an isolated preview using disposable resources and run acceptance before considering production deployment. Prepare rollback and verify build metadata and logs afterwards.
