import { get, host } from "../network.mjs";
import { decode } from "./engine.mjs";

// A missing hash alone is never an authorization to replace a payment.
// Require BOTH ledger time beyond expiry AND a source sequence that was
// not consumed in a snapshot at least as recent as that ledger.
export function canClear(tx, ledger, source, readAt) {
  const time = Date.parse(ledger.closed_at) / 1000;
  return (
    Number(tx.timeBounds.maxTime) > 0 &&
    time > Number(tx.timeBounds.maxTime) + 5 &&
    Number.isSafeInteger(ledger.sequence) &&
    ledger.sequence > 0 &&
    readAt >= ledger.sequence &&
    source.account_id === tx.source &&
    BigInt(source.sequence) + 1n === BigInt(tx.sequence)
  );
}
export async function expiredUnused(signed) {
  const envelope = decode(signed),
    tx = envelope.innerTransaction || envelope;
  if (Date.now() / 1000 < Number(tx.timeBounds.maxTime) + 5) return false;
  const ledger = (await get(host + "/ledgers?order=desc&limit=1"))._embedded
    .records[0];
  const r = await fetch(host + "/accounts/" + tx.source, {
    cache: "no-store",
    signal: AbortSignal.timeout(10000),
  });
  if (!r.ok) return false;
  return canClear(
    tx,
    ledger,
    await r.json(),
    Number(r.headers.get("latest-ledger")),
  );
}
