import { randomUUID } from "node:crypto";
import { hash } from "../network.mjs";
import { requireThat as check } from "./review.mjs";
export const api = "https://giftcards-sandbox.reloadly.com";
const oauth = "https://auth.reloadly.com/oauth/token";
export function item(p, country) {
  if (
    !p ||
    !Number.isSafeInteger(p.productId) ||
    p.productId <= 0 ||
    p.recipientCurrencyCode !== "USD" ||
    p.country?.isoName !== country ||
    typeof p.productName !== "string" ||
    !p.productName.trim() ||
    (p.status && p.status !== "ACTIVE")
  )
    return null;
  let unit;
  if (p.denominationType === "FIXED")
    unit = (p.fixedRecipientDenominations || [])
      .filter((v) => Number.isInteger(v) && v >= 1 && v <= 10)
      .sort((a, b) => a - b)[0];
  if (
    p.denominationType === "RANGE" &&
    Number.isFinite(p.minRecipientDenomination)
  ) {
    const n = Math.max(1, Math.ceil(p.minRecipientDenomination));
    if (
      n <= 10 &&
      n <= (p.maxRecipientDenomination ?? p.maxrecipientDenomination)
    )
      unit = n;
  }
  if (!unit) return null;
  const card = {
    sku: "gift-" + p.productId + "-" + country + "-" + unit,
    productId: p.productId,
    country,
    title: p.productName.slice(0, 120),
    unit,
  };
  return { ...card, digest: hash(JSON.stringify(card)) };
}
export function validCard(card) {
  const replica =
    card &&
    item(
      {
        productId: card.productId,
        country: { isoName: card.country },
        productName: card.title,
        recipientCurrencyCode: "USD",
        denominationType: "FIXED",
        fixedRecipientDenominations: [card.unit],
      },
      card.country,
    );
  return (
    !!replica &&
    replica.digest === card.digest &&
    card.sku === replica.sku &&
    /^[A-Z]{2}$/.test(card.country)
  );
}
const rows = (r) =>
  Array.isArray(r) ? r : Array.isArray(r?.content) ? r.content : [r];
function one(r) {
  const all = rows(r);
  check(all.length === 1 && all[0], "Expected one Reloadly result");
  return all[0];
}
function identifier(v) {
  check(Number.isSafeInteger(v) && v > 0, "Invalid vendor transaction");
  return v;
}
function testCode(v) {
  if (v == null || v === "") return "";
  check(typeof v === "string" || Number.isSafeInteger(v), "Unsafe code format");
  return String(v);
}
export function reloadly(env = process.env, http = fetch) {
  const client_id = env.RELOADLY_TEST_CLIENT_ID,
    client_secret = env.RELOADLY_TEST_CLIENT_SECRET,
    country = env.RELOADLY_COUNTRY || "US";
  const enabled = !!(client_id && client_secret && /^[A-Z]{2}$/.test(country) && (!env.VERCEL || env.ALIO_RELOADLY_VERIFIED==='true'));
  let bearer,
    expires = 0;
  async function request(url, body, auth) {
    let r;
    try {
      r = await http(url, {
        method: body ? "POST" : "GET",
        redirect: "error",
        signal: AbortSignal.timeout(16000),
        headers: {
          Accept: auth
            ? "application/com.reloadly.giftcards-v1+json"
            : "application/json",
          ...(body ? { "Content-Type": "application/json" } : {}),
          ...(auth ? { Authorization: "Bearer " + auth } : {}),
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
    } catch {
      throw Error(
        "Reloadly sandbox unavailable. No Stellar payment submitted.",
      );
    }
    if (!r.ok) {
      if (r.status === 401) expires = 0;
      throw Error(
        "Reloadly sandbox returned HTTP " +
          r.status +
          ". No Stellar payment submitted.",
      );
    }
    // Preserve long card numbers if the API encodes them as numeric JSON.
    try {
      return JSON.parse(await r.text(), (k, v, ctx) =>
        ["cardNumber", "pinCode"].includes(k) &&
        typeof v === "number" &&
        /^\d+$/.test(ctx?.source)
          ? ctx.source
          : v,
      );
    } catch {
      throw Error("Unreadable sandbox response. No Stellar debit.");
    }
  }
  async function call(path, body) {
    check(enabled, "Reloadly sandbox credentials missing.");
    if (Date.now() >= expires) {
      const r = await request(oauth, {
        client_id,
        client_secret,
        grant_type: "client_credentials",
        audience: api,
      });
      check(
        typeof r.access_token === "string" && r.access_token,
        "No Reloadly test token.",
      );
      bearer = r.access_token;
      expires =
        Date.now() +
        Math.max(0, Math.min(300, Number(r.expires_in) || 60) - 15) * 1000;
    }
    return request(api + path, body, bearer);
  }
  async function list() {
    if (!enabled) return [];
    const results = new Map();
    for (let page = 1; page <= 3 && results.size < 10; page++) {
      const r = await call(
        "/products?countryCode=" + country + "&size=100&page=" + page,
      );
      for (const p of rows(r)) {
        const c = item(p, country);
        if (c) results.set(c.sku, c);
      }
      if (
        Array.isArray(r) ||
        r.last ||
        !r.content?.length ||
        !r.totalPages ||
        page >= r.totalPages
      )
        break;
    }
    return [...results.values()].sort((a, b) => a.unit - b.unit).slice(0, 10);
  }
  async function match(c) {
    check(validCard(c) && c.country === country, "Wrong card.");
    const now = item(one(await call("/products/" + c.productId)), country);
    check(
      now && c.digest === now.digest,
      "Card price or availability changed. Refresh the catalog.",
    );
  }
  // A vendor purchase can outlive an HTTP timeout. Persist the reference first.
  // Never create a second order on an uncertain response.
  async function reserve(c, journal, persist) {
    check(
      validCard(c) && enabled && c.country === country,
      "Reloadly test order unavailable.",
    );
    let j = journal[c.sku];
    if (j)
      check(
        j.card.digest === c.digest,
        "Card changed. Review the existing order.",
      );
    if (j?.status === "ready") return j;
    let r;
    if (!j) {
      await match(c);
      j = journal[c.sku] = {
        ref: "alio-" + randomUUID(),
        card: c,
        status: "checking",
      };
      await persist();
      r = one(
        await call("/orders", {
          productId: c.productId,
          countryCode: c.country,
          quantity: 1,
          unitPrice: c.unit,
          customIdentifier: j.ref,
          senderName: "Alio",
          preOrder: false,
        }),
      );
      check(r.customIdentifier === j.ref, "Vendor reference mismatch.");
      j.id = identifier(r.transactionId);
      await persist();
    } else if (!j.id) {
      const found = rows(
        await call(
          "/reports/transactions?customIdentifier=" + encodeURIComponent(j.ref),
        ),
      ).filter((x) => x.customIdentifier === j.ref);
      check(
        found.length === 1,
        "Order uncertain. Check the Reloadly dashboard. No repeat order or Stellar debit.",
      );
      r = one(found);
      j.id = identifier(r.transactionId);
      await persist();
    } else r = one(await call("/reports/transactions/" + identifier(j.id)));
    const p = r.product;
    check(
      r.customIdentifier === j.ref &&
        r.transactionId === j.id &&
        p?.productId === c.productId &&
        p.countryCode === c.country &&
        p.quantity === 1 &&
        p.unitPrice === c.unit &&
        p.currencyCode === "USD",
      "Vendor order mismatch. No Stellar payment submitted.",
    );
    check(
      r.status === "SUCCESSFUL",
      "Reloadly has not confirmed the order. No Stellar payment submitted.",
    );
    const result = one(await call("/orders/transactions/" + j.id + "/cards"));
    const number = testCode(result.cardNumber),
      pin = testCode(result.pinCode);
    check(
      number && (!result.transactionId || result.transactionId === j.id),
      "No matching test code. No Stellar debit.",
    );
    Object.assign(j, { status: "ready", number, pin });
    await persist();
    return j;
  }
  return { enabled, country, list, match, reserve };
}
