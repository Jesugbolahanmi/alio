# Testnet liquidity findings

The read-only snapshot in `liquidity-audit.json` was captured on 26 December 2026. It contains the top 20 levels of three public order books and strict-receive paths for 0.01, 1, 2, 3 and 5 USDC. It is a time-specific sample, not a guarantee of future execution or complete market depth. No offers, pools or external prices were changed.

The configured settlement issuer is `GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5` for USDC; EURC is pinned to `GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO`. Identical asset codes from other issuers remain different assets. The existing engine checks issuer identity, authorization, receiving capacity and Stellar's seven-decimal units before quoting or verifying payment.

| Observed route | Strict-receive output | Source required |
|---|---:|---:|
| XLM → USDC | 1 USDC | 0.6000438 XLM |
| XLM → USDC | 5 USDC | 3.0002189 XLM |
| EURC → USDC | 0.01 USDC | 0.0000005 EURC |
| EURC → USDC | 1 USDC | 0.0000476 EURC |
| EURC → USDC | 5 USDC | 0.0002383 EURC |

These are Testnet quantities with no monetary value. The EURC route implies over 20,000 test USDC per EURC. That is unsuitable as an illustration of ordinary euro/dollar purchasing power. The source is only a handful of seven-decimal units for a cent-sized purchase, making quantization prominent. Integer arithmetic correctly preserves those units; changing formatting cannot make the underlying liquidity economically realistic.

The XLM/USDC book's sampled best bid was 0.2435470 and best ask 0.2525000 in buying-asset units per selling asset. EURC/USDC showed a best bid of 1.0957129 and no sampled asks; XLM/EURC had no sampled bids and a best ask of 0.1. Strict-receive results can use pool liquidity and differ substantially from visible SDEX book prices. The returned raw paths are retained; the production router separately rejects cycles and inconsistent source/destination identities. A returned path containing a redundant terminal asset is not automatically eligible.

At the sampled 1–5 USDC sizes, the XLM quote scaled almost linearly; this does not prove depth beyond the sample or independent counterparties. Quote size, rounding, fees and slippage caps still require a fresh preflight before signing. Public visibility alone does not identify pool/offer operators or their funding. These routes remain Class U (independence unknown).

For a clearer demonstration, recommend Focus clock at 1 USDC using XLM plus Alio-issued INK store credit, with both source caps below the purchase requirement. INK's existing 1:1 offer is explicitly controlled Alio demonstration liquidity (Class C), not a real FX valuation or independent liquidity claim. The proposed verification script does not change that offer. It checks actual zero USDC, insufficient individual capped sources, exact combined settlement and protected delivery. Its new live execution is blocked by workspace approval-review credits; no new transaction hash is claimed for this polish stage.
