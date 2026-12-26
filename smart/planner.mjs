// Pure calculation shared between the local service and browser wallet.
// All financial arithmetic is in integer stroops (1/10,000,000).
export const UNIT = 10000000n,
  price = 1,
  codes = ["USDC", "INK", "XLM"];
export function raw(s) {
  if (typeof s !== "string" || !/^\d+(\.\d{1,7})?$/.test(s))
    throw Error("Invalid amount");
  const [w, d = ""] = s.split(".");
  return BigInt(w) * UNIT + BigInt(d.padEnd(7, "0"));
}
export const fmt = (v) => {
  if (v < 0n) throw Error("Negative amount");
  return v / UNIT + "." + String(v % UNIT).padStart(7, "0");
};
const positive = (v) => (v > 0n ? v : 0n);
export const line = (account, code, i) =>
  account.balances.find((l) =>
    code === "XLM"
      ? l.asset_type === "native"
      : l.asset_code === code &&
        l.asset_issuer === (code === "USDC" ? issuer : i) &&
        l.is_authorized === true,
  );
export function available(a, i, reserve) {
  const count = 2 + a.subentry_count + a.num_sponsoring - a.num_sponsored;
  if (
    !Number.isSafeInteger(count) ||
    count < 0 ||
    !Number.isSafeInteger(reserve) ||
    reserve <= 0
  )
    throw Error("Unknown reserve");
  const floor = BigInt(count) * BigInt(reserve);
  const balances = {};
  for (const code of codes) {
    const l = line(a, code, i);
    balances[code] = fmt(
      l
        ? positive(
            raw(l.balance) -
              raw(l.selling_liabilities) -
              (code === "XLM" ? floor : 0n),
          )
        : 0n,
    );
  }
  return { balances, floor: fmt(floor) };
}
export function capacity(a, i) {
  const l = line(a, "USDC", i);
  return l
    ? positive(raw(l.limit) - raw(l.balance) - raw(l.buying_liabilities))
    : 0n;
}
// Walk the visible asks in price order. Round up per level and require that
// the final plan fits the signed sendMax even if the market later changes.
export function cost(depth, out) {
  let total = 0n;
  for (const { amount, n, d } of depth) {
    if (!out) break;
    if (!Number.isSafeInteger(n) || !Number.isSafeInteger(d) || n < 1 || d < 1)
      throw Error("Invalid offer");
    const take = out < raw(amount) ? out : raw(amount);
    total += (take * BigInt(n) + BigInt(d) - 1n) / BigInt(d);
    out -= take;
  }
  return out ? null : total;
}

export const issuer =
  "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5";
// Use available test USDC first, then only the missing amount in store credits.
// User-entered limit applies to INK. No XLM is debited from this wallet.
export function plan({ balances, asks, fee, limit, unit = 1 }) {
  if (fee !== 100) throw Error("Unexpected inner fee");
  const cap = raw(limit),
    usd = raw(balances.USDC),
    credits = raw(balances.INK);
  if (cap > UNIT) throw Error("Maximum is one store credit");
  if (!Number.isSafeInteger(unit) || unit < 1 || unit > 10)
    throw Error("Invalid demo price");
  const total = BigInt(unit) * UNIT,
    direct = usd > total ? total : usd,
    rest = total - direct;
  const required = rest ? cost(asks.INK, rest) : 0n;
  if (
    required === null ||
    required > credits ||
    required > cap ||
    required > rest
  )
    throw Error(
      "No affordable split. Check store credit, your limit and available offers. Nothing submitted.",
    );
  const legs = [];
  if (direct) legs.push({ code: "USDC", max: fmt(direct), out: fmt(direct) });
  if (rest) legs.push({ code: "INK", max: fmt(required), out: fmt(rest) });
  return { legs, feeMax: fmt(BigInt(fee * legs.length)) };
}
