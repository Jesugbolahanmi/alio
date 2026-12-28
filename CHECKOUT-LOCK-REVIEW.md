# Checkout lock candidate and release gates

Update: this review records the earlier candidate. For the subsequent payment lock refactor and current validation, see [CHECKOUT-PAYMENT-REVIEW.md](CHECKOUT-PAYMENT-REVIEW.md).

Base: `9474691b234ff32c4bd32d1e778959c75cbf6499`, matching the public build metadata and remote main observed on 28 December 2026. Metadata is not a byte-for-byte deployment attestation. This branch is a review candidate, not an approved release.

The PostgreSQL path now creates an intent, outbox event and idempotency index in one transaction. Synthetic tests exercise rollback on index failure and concurrent/lost-response retries. Local file storage does not implement transactions: it cannot promise crash-atomic multi-file creation. Real PostgreSQL transaction, contention and connection-loss validation remains required.

Sandbox checkout saves a request ID per wallet and terms in localStorage, with Web Locks for cross-tab coordination. It keeps the ID until a verified settled checkout is explicitly replaced. Storage or Web Locks failure blocks creation. Clearing site data or changing profiles/devices cannot be recovered this way. The replacement control requires the original checkout to have been loaded as settled; abandoned or cancelled checkouts need a separately designed recovery path.

The sandbox merchant identity is read under the lock, its network checks run outside it, and wallet authorization/state and merchant identity are checked again under the lock before creation. Other long operations, including quote, submission and reconciliation, remain under the global lock. The wait remains bounded; this does not eliminate all lock conflicts. The submit journal and existing settlement, signature, cap and delivery checks remain in place.

Validation: all 15 public test files passed individually using a scrubbed environment with Node network permission denied and filesystem writes restricted to a disposable test directory (the auth test ran with that directory as its cwd). Six lock/recovery tests, five synthetic intent/storage tests, and one offline Chromium cross-tab/refresh/lost-response test passed. The public suite includes synthetic checkout UI and signature/submission regressions; it is not the complete browser acceptance suite. No live wallet, payment, external service or production database was used.

Release gates:

1. Provision an explicitly disposable local PostgreSQL instance and run independent-session contention, concurrent same-key creation, second-write failure/rollback, connection-loss, transaction and pool cleanup tests. Production credentials must never be used. No local PostgreSQL installation or service was found in this environment.
2. Design and test crash-atomic local file persistence, or explicitly constrain atomicity claims and use to durable PostgreSQL. Test old records and failed/ambiguous commits.
3. Move other safe network reads outside the lock with snapshots and revalidation. For submission and reconciliation, preserve the durable signed-envelope journal, idempotency, attribution and exact settlement verification; never rerun a payment operation merely because a lock or response failed.
4. Complete full offline browser acceptance for spending caps, wallet rejection, duplicate-payment prevention, protected delivery, USDC/XLM, concurrent tabs, storage denial and recovery. The existing live-oriented scripts require a suitably isolated, mocked environment before running.
5. Reconfirm the then-current deployed source, review this candidate and run all checks against the exact release commit. Build an artifact from that commit. Only after acceptance, perform an authorized isolated preview and then request production deployment authorization. Prepare rollback and verify build metadata and logs afterwards.
