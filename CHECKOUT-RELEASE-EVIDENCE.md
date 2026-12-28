# Checkout release evidence and rollback

The submitted baseline is `9474691b234ff32c4bd32d1e778959c75cbf6499`.
The frozen tested source is `cf77914fa4d5ed5920a766e37d3d97d30a6b41dc`
(local tag `tested/checkout-cf77914`). This release is based on the submitted
commit and carries the tested `payment/` and `smart/` trees, plus regression
tests. Its Vercel configuration is the submitted configuration; CI-only
deployment settings, workflows, live-payment harnesses and disposable data
are excluded. The release commit is identified with `git rev-parse HEAD`.

## Previously recorded isolated Testnet evidence

The reported successful manual Actions run is
https://github.com/Jesugbolahanmi/alio/actions/runs/52380614317; the reported
PostgreSQL CI run is https://github.com/Jesugbolahanmi/alio/actions/runs/52379768243.
Both ran against the frozen candidate, not this release commit. The recorded
live checks reconciled interrupted responses and checked the buyer history for
exactly one payment per checkout:

| Asset | Amount | Testnet ledger | Transaction hash |
| --- | --- | --- | --- |
| USDC | 1.0000000 | 6493476 | `f1a534aab30a873661df378d1008ce5b3f963ded2c3dcc471f4c86aaf5ff598b` |
| XLM | 1.0000000 | 6493477 | `1b04c3ae8a4f55c0e9db66935dd9d09b796efa65ae35f58025177fac7d54a527` |

These are direct single-asset Testnet payments, not live evidence for every
split route or for a deployed preview. The current release preparation could
not independently access the run logs or Horizon to recheck these records.

## Release gates

The release worktree passed 98 public tests, 27 focused offline tests, nine
simulated browser checks and a Chromium cross-tab recovery check. A further
pricing/pass run passed 6 and failed 4 tests because protected products were
unavailable. A selected stabilization run passed 5 and failed 2; one failed
for unavailable products, and an entitlement expectation returned
`review_required` instead of `ready` in that environment. That failure needs
verification with an authorized isolated fixture. The complete `npm test`
suite was not run because it reads protected product inventory.

Build checks using generated encrypted products and a
test key exercise the build script but do not validate the real protected
catalogue or production artifact. PostgreSQL CI and live receipts above apply
to the frozen candidate; runtime source parity is not an exact-release CI run.
The baseline deployed source needs independent attestation. No production
build, isolated hosted preview, or real upstream-outage browser acceptance is
established by these results. No merge, deployment or payment is authorized by
this document.

## Rollback with payment journals

1. An operator must first stop new checkout submissions and retries using a
   verified maintenance control, and wait for in-flight requests to quiesce.
   If that cannot be guaranteed, keep writes stopped and escalate; do not
   switch versions while payment outcomes are unknown.
2. Take a consistent encrypted database snapshot and record the cutover time
   and pending intent/order identifiers. Retain journals, signed envelopes,
   transaction hashes, idempotency indexes, budget reservations, authorization
   records and outbox state. Never replace the live database with an older
   snapshot or delete or reset a journal to enable a retry.
3. Reconcile each uncertain submission by its existing hash against the
   authoritative ledger, without creating a new payment. Preserve unresolved
   cases for manual review. Verify the previously deployed source and database
   compatibility before any rollback; synthetic journal round-trip checks do
   not prove all live in-flight transitions are compatible.
4. Roll back only the application to a verified prior artifact, keeping the
   current database and keys. Check read-only health and journal visibility,
   then monitor contention, reconciliation and outage behavior. The baseline
   has the known lock and intent atomicity defects, so reopening payment writes
   requires an explicit operational decision and a safe remediation plan.
