# Preview verification notes

The first browser runs exposed hosted navigation/assertion timeouts; the initial harness assumed local response speeds. A later static image transfer also timed out. The acceptance harness now uses 30-second assertions, read-only navigation retries and a cache populated from actual deployed static bytes. Retries are retained in journeys.json; financial actions are never retried by this adjustment. Uncached hosted performance is measured separately.

The existing historical production test order was not present in the preview account state. Therefore genuine historical re-download recovery is not claimed on preview. It will be checked against production's own authorized existing order. No new payment or supplier request was made.
