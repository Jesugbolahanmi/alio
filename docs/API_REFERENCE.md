# Alio merchant API reference

Base URL: `https://alio-sage.vercel.app`. Stellar Testnet only. Configure a merchant through server-only `ALIO_MERCHANTS`, with its own funded destination and authorized settlement trustline. Self-service registration is not available.

Every merchant request sends `X-Alio-Merchant: <configured-id>` and `Authorization: Bearer <merchant-server-token>`. Store only the SHA-256 token hash in Alio's configuration. Never embed the raw token in frontend code.

## Create a checkout with cURL

Run from your merchant server with environment variables configured:

```sh
curl --fail-with-body https://alio-sage.vercel.app/api/v1/payment-intents \
  -H "Content-Type: application/json" \
  -H "X-Alio-Merchant: $ALIO_MERCHANT_ID" \
  -H "Authorization: Bearer $ALIO_MERCHANT_TOKEN" \
  -H "Idempotency-Key: merchant-order-1001" \
  --data '{"amount":"1.0000000","orderReference":"1001","description":"Your digital resource"}'
```

The response contains `intent`, `checkoutToken` and `checkoutURL`. Redirect the customer to `checkoutURL`. The URL contains a limited private capability in its fragment; do not log or publish it. Use a distinct idempotency key per business order. Repeating the same terms/key returns the same intent; changed terms are rejected. The amount must be a positive decimal string, at most seven decimals and no more than 100 Testnet settlement units. Recipient and asset come from merchant configuration, never arbitrary browser input.

## Create a checkout with Python

This uses the standard library. Run on your merchant server:

```python
import json
import os
from urllib.request import Request, urlopen

def create_checkout(order_id, amount, description):
    request = Request(
        'https://alio-sage.vercel.app/api/v1/payment-intents',
        method='POST',
        headers={
            'Content-Type': 'application/json',
            'X-Alio-Merchant': os.environ['ALIO_MERCHANT_ID'],
            'Authorization': 'Bearer ' + os.environ['ALIO_MERCHANT_TOKEN'],
            'Idempotency-Key': 'merchant-order-' + order_id,
        },
        data=json.dumps({
            'amount': amount,
            'orderReference': order_id,
            'description': description,
        }).encode(),
    )
    with urlopen(request, timeout=60) as response:
        checkout = json.load(response)
    return checkout['checkoutURL']  # Redirect the customer; keep this URL private.
```

## Implemented endpoints

All are under `/api/v1/payment-intents` and require merchant authentication.

| Method | Suffix | Behavior |
|---|---|---|
| POST | empty | Create immutable payment terms; Idempotency-Key required |
| GET | `/:id` or `/:id/status` | Reconcile the existing transaction; return payment and fulfilment status |
| POST | `/:id/quote` | Body `buyer`, optional `preferences`; return unsigned transaction and exact spending terms |
| POST | `/:id/submit` | Body `signedXdr`; verify, journal, sponsor, submit and reconcile |
| POST | `/:id/cancel` | Cancel only an unsubmitted intent |
| GET | `/:id/receipt` | Return independently verified execution proof, or current status if not settled |
| POST | `/:id/notify` | Attempt a due signed notification; requires configured public HTTPS receiver |
| POST | `/:id/fulfil` | Body `reference`; idempotently acknowledge merchant delivery after settlement |

`preferences.excluded` and `preferences.order` contain exact asset keys. `preferences.limits` maps those keys to source-unit decimal strings. Native uses `native`; issued assets use `type:code:issuer`. Current executable-path-v2 prefers direct settlement and disjoint route edges; a narrowly bounded shared-pool exception is documented in the payment engine. Other competing routes are refused. Merchant integrations can normally let hosted Checkout handle these details.

Errors use JSON `{ "error": "..." }` with a non-2xx response; current validation/authentication errors use 409. Unknown endpoints use 404; unsupported methods use 405. Do not build financial logic from message text alone. After any uncertain submission, query the original status rather than creating a new charge.

## Delivery and notification

`SETTLED` requires server-side ledger verification. Fulfilment is separate. Check the expected amount, asset/issuer, merchant address, order and verified receipt before delivering. A return URL or browser message is not settlement evidence.

Webhook headers and signature validation are documented in `MERCHANT_INTEGRATION.md`. Keep timestamp checks and durable event deduplication. Submission attempts notification delivery immediately; the authenticated Vercel daily worker is a backstop, not a continuous queue. Merchant-authenticated `GET /api/v1/events` and `POST /api/v1/events/:eventId/redeliver` support durable status and replay. See the [integration quickstart](INTEGRATION_GUIDE.md). The separate `examples/merchant.mjs` also exposes `/my-order`: its HttpOnly browser order cookie identifies the order, and the merchant retrieves the authenticated receipt before returning its real downloadable guide. This polling route does not claim webhook delivery.


## Public API (separate preview branch)

`GET /api/v1/assets` exposes the exact supported asset identities. `POST /api/v1/quotes` takes a public buyer address, exact settlement asset key, decimal amount and optional source preferences. It estimates the allocation but creates no order, XDR, signature or receipt. Actual checkout rechecks recipient capacity and sponsorship. The API is Testnet-only and restricts source, intermediate and destination issuer identities. Public quote limits are per runtime instance; deploy a distributed rate limit before a broad public rollout.

`GET /api/v1/openapi.json` exposes the OpenAPI 3.1 specification, including both required merchant authentication headers. See [open API quickstart](OPEN_API_QUICKSTART.md).
