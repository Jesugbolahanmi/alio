# Measured performance

Fresh-context, unthrottled desktop Chrome, 1366?768, localhost. Values are PerformanceObserver/navigation measurements, not Lighthouse scores or field percentiles.

| Route | LCP ms | CLS | TTFB ms |
|---|---:|---:|---:|
| / | 1276 | 0.0118 | 14 |
| /checkout | 596 | 0.0031 | 8 |
| /store | 608 | 0.0037 | 9 |
| /merchants | 548 | 0.0069 | 7 |
| /developers | 584 | 0.0118 | 10 |
| /services | 744 | 0.0035 | 8 |
| /help | 492 | 0.0113 | 6 |

No new runtime dependency or framework was introduced. Background motion runs on transform/opacity, pauses while hidden and respects reduced motion; demo is independent of wallet/network. Only actual wallet summary requests balances after connection. Hosted results are retained separately in preview/browser-audit.json and production/browser-audit.json when measured.

INP was not established: these brief runs do not provide representative real-user interaction data. CPU/bandwidth throttling, low-end phones and field performance remain unverified. Local numbers do not predict hosted latency.
