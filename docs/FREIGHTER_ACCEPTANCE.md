# Wallet acceptance — Phase 2

Status: partially verified on Stellar Testnet, 26 December 2026.

The user installed and configured the browser wallet, connected account `GCAJFOO2EKOTNB477AHCTRAGYI4UJ4GOZVL6DXMI267UREP4ONRJ4WAN`, and completed two purchases through the Alio interface. The installed extension is displayed by Chrome as **Varial Wallet**, while Alio uses the Freighter API and currently labels the connection Freighter. The extension branding and Alio label differ; this evidence must not be represented as an independently identified Freighter-branded extension installation.

## Verified

- Ownership authentication and external wallet session completed.
- The initially unfunded account was activated using the official Testnet faucet; Horizon reported 10,000 test XLM. Alio displayed 9,999 spendable XLM after its native reserve calculation.
- QR Studio purchase: `3d0cfb879c8fdf80820816ff8639a09fc2f1334ff4b659cfa52821c3056d4e38`, ledger 6450813.
- Signal sounds purchase: `7e21e99ae00fd56c0b8f358901758026a2e16b74de1fdc11db9a66678fb99cd9`, ledger 6450969.
- Both receipts were fetched afresh from Testnet Horizon and validated using the application's independent settlement verifier. Public verification metadata is saved in `evidence/phase-2/freighter/verified-payments.json`.
- Native Chrome inspection directly observed the Signal sounds confirmation: 0.5880455 XLM paid, seller received 1 test USDC, sponsor fee 0.00002 XLM, and a product download control.
- Browser control became available through native Windows access. The dedicated browser connector remained unavailable at the time of observation.
- Rejection test: opened Outline icons checkout, reviewed a maximum 0.5910046 XLM for 1 test USDC, inspected the native wallet transaction details, and clicked **Cancel** inside the extension. The prompt showed Test Net, one strict-receive operation, the expected maximum and destination amount. The application returned its cancellation message; recovery did not submit another payment.
- Horizon returned 404 for the rejected transaction hash. Buyer sequence remained one below the quoted transaction sequence; native balance remained 9998.8240273 XLM (9997.8240273 spendable). The only completed purchases remained QR Studio and Signal sounds. See `evidence/phase-2/freighter/cancellation.json`.
- Corrected the pre-signature status to say wallet approval is pending. Explicit signature refusal now returns to the wallet screen with a no-submission message; account mismatch remains a separate error.
- Repeated the native UI rejection after refreshing the updated application. Directly observed "Waiting for approval in your wallet. You can cancel there." before rejection and "Wallet signature cancelled or refused. No payment was submitted by Alio." afterward, with the wallet screen and Review payment action restored.

## Not yet verified

- Account or network changes while checkout is open; locked extension; approval timeout; reconnect recovery; multisignature accounts.
- Download completion and inspection for these externally signed purchases. A visible download button alone does not establish successful delivery.

The cancellation case above is verified; complete wallet acceptance is still outstanding. No wallet secrets were requested or stored as acceptance evidence.
