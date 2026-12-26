# Wallet controls and extension acceptance

The connected-wallet button now opens a global wallet menu with the public address, Wallet overview and Disconnect wallet. It is available across marketplace pages and supports Escape, outside click, keyboard focus and mobile widths down to 320px. Hosted merchant checkout also has a Disconnect wallet button.

Disconnect clears the active browser wallet and local quote/timer state, attempts to expire an external-wallet server session, and retains saved demo credentials, purchase records and pending transactions for recovery. It does not revoke extension permissions or cancel a submitted transaction. If the server is unreachable, local disconnection still works; no claim of successful remote session revocation is made.

Verification: 99 regression tests passed. Ten isolated browser checks passed, including a synthetic signature rejection with no submission, seven-width menu sizing, Escape focus, retained demo recovery data, disconnected refresh and hosted-checkout disconnection. These fixtures do not replace real extension acceptance. Screenshots at 390px and 1440px were inspected.

Real wallet rejection: the user reported ?Wallet signature cancelled or refused. No payment was submitted by Alio.? Server inspection observed the Focus quote still unsigned, wallet ready, and only the two earlier purchases. A new approval and independent ledger confirmation remain pending; no personal wallet signature is performed by the agent.
