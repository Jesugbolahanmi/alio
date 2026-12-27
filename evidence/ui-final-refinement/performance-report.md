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

## Actual preview measurements

Same unthrottled fresh-context method, protected Vercel preview. Single samples, not field percentiles.

| Route | LCP ms | CLS |
|---|---:|---:|
| / | 3016 | 0.0118 |
| /checkout | 2476 | 0.0030 |
| /store | 2892 | 0.0036 |
| /merchants | 4140 | 0.0068 |
| /developers | 2868 | 0.0118 |
| /services | 2968 | 0.0641 |
| /help | 2840 | 0.0112 |

Hosted LCP (2.5?4.1 seconds in this run) is materially slower than local. Further network/SDK loading optimization remains a limitation; no perfect performance score is claimed.

## First live measurements, before startup refinement

Fresh contexts during concurrent release/browser verification, same desktop/network conditions.

| Route | LCP ms | CLS |
|---|---:|---:|
| / | 4372 | 0.0117 |
| /checkout | 4712 | 0.0030 |
| /store | 4136 | 0.0036 |
| /merchants | 5428 | 0.0068 |
| /developers | 3672 | 0.0117 |
| /services | 5676 | 0.0641 |
| /help | 4548 | 0.0112 |

LCP target of 2.5 seconds was missed. This prompted parallel public startup requests, early SDK/module/font hints and font-display swap. These affect loading only; financial APIs and transaction construction stay unchanged. Results after this refinement are measured separately. CLS remains below 0.1. INP remains unestablished.

## Startup-refinement preview

Actual protected preview ed1ff6c, measured without concurrent acceptance/browser jobs.

| Route | LCP ms | CLS |
|---|---:|---:|
| / | 2948 | 0.0117 |
| /checkout | 2524 | 0.0030 |
| /store | 3108 | 0.0036 |
| /merchants | 3024 | 0.0068 |
| /developers | 2832 | 0.0117 |
| /services | 2568 | 0.0641 |
| /help | 2724 | 0.0112 |

Range 2.524?3.108 seconds; target still not met consistently. A final heading-font/public-data preload pass is verified separately.

## Final preview observations

Final preload source d05bea3, fresh-context unthrottled desktop Chrome, no concurrent browser acceptance job.

| Route | LCP ms | CLS |
|---|---:|---:|
| / | 4104 | 0.0117 |
| /checkout | 2932 | 0.0030 |
| /store | 3324 | 0.0036 |
| /merchants | 2664 | 0.0068 |
| /developers | 3080 | 0.0117 |
| /services | 3084 | 0.0641 |
| /help | 4660 | 0.0112 |

Every route recorded exactly one /products and one /config resource request. The preload pass did not duplicate those public requests. Results remain variable and do not establish a reliable overall LCP improvement. **The requested LCP <2.5-second target remains unmet.** CLS remains below 0.1; field INP and low-end/mobile performance remain unverified. Further performance investigation is required.

## Final live measurements

Actual https://alio-sage.vercel.app, frontend d05bea3, unthrottled 1366?768 fresh Chrome contexts, one measurement per page, no concurrent browser verification.

| Route | LCP ms | CLS |
|---|---:|---:|
| / | 3628 | 0.0117 |
| /checkout | 3352 | 0.0030 |
| /store | 4544 | 0.0036 |
| /merchants | 3572 | 0.0068 |
| /developers | 3756 | 0.0117 |
| /services | 4704 | 0.0641 |
| /help | 3488 | 0.0112 |

Final live LCP: 3.352?4.704 seconds; the <2.5-second target remains incomplete. CLS is below 0.1 on every sampled route. Public data requests are not duplicated. No field INP result or mobile speed score is claimed.
