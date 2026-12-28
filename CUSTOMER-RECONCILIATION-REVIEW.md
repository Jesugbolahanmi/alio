# Customer reconciliation candidate

The starting commit `16315d2a44128b6b142fb5e08d7fcd27967235b5` has tree `c56998c31b86c52dc258d329e9013da1d271bc8d`, matching Ella's reported tree. The customer payment path now snapshots ownership under the lock, reconciles outside it, and rechecks wallet authority and payment ownership before the reconciliation commit and before returning a receipt or protected resource.

Offline tests cover session revocation during the network wait, lock release, stale settlement, ambiguous submission and retries. All 15 public test files passed locally in a sanitized environment with Node network access denied. The workflow `.github/workflows/checkout-postgres.yml` provisions a disposable PostgreSQL service and exercises real contention, rollback, concurrent creation and customer authorization revalidation. The workflow has not run yet and no real PostgreSQL result is claimed.

The user supplied a patch labelled as Ella's `7aa284308f1984fc53a7e2ed3b083fc3622a653c`, "Clarify upstream Testnet outage and preserve order recovery". Its Git author metadata is not independently authenticated. The patch was applied with a three-way merge; the checkout test fixture retains both the recovery and delivery module imports. On the combined working tree, all 15 public test files, nine existing synthetic browser checks, and 17 targeted offline lock/recovery tests passed. These tests did not use PostgreSQL.

A branch push can trigger connected deployment integrations; confirm a CI-only route that cannot deploy before pushing. The disposable PostgreSQL workflow has not run. Do not merge or deploy until the exact combined candidate passes the required checks.
