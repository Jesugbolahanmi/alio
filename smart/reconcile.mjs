import { readState, writeState, locked, durable } from './storage.mjs';
import { xdr } from "@stellar/stellar-sdk";
import { expiredUnused } from "./recovery.mjs";
import { lookup } from "./market.mjs";
import { verify, receipt, decode, inventory } from "./engine.mjs";
import { requireThat } from "./review.mjs";
import { save, txId } from "../network.mjs";

// Check an existing intent without ever initiating a new transaction.
export async function reconcile(st, file, authorize = async()=>{}) {
  const t = st.active;
  if (!t?.signed) return;
  const signed = decode(t.signed);
  requireThat(txId(signed) === t.hash, "Local payment reference mismatch");
  const r = await lookup("/transactions/" + t.hash);
  const unused=!r&&await expiredUnused(t.signed);
  return locked(async()=>{
  const current=await readState(file);
  await authorize(current);
  if(!current || JSON.stringify(current.active)!==JSON.stringify(t))return current;
  st=current;
  if (!r) {
    if (unused) {
      st.reason =
        "Expired without a debit. Request a fresh quote before signing.";
      st.status = t.o ? "ready" : "new";
      st.active = null;
    } else st.status = "pending";
    await writeState(file, st);
    return st;
  }
  requireThat(
    r.hash === t.hash && txId(decode(r.envelope_xdr)) === t.hash,
    "Network receipt mismatch",
  );
  requireThat(typeof r.successful === "boolean");
  const result = xdr.TransactionResult.fromXDR(r.result_xdr, "base64");
  requireThat(
    result.result.type ===
      (t.o
        ? r.successful
          ? "txFeeBumpInnerSuccess"
          : "txFeeBumpInnerFailed"
        : r.successful
          ? "txSuccess"
          : "txFailed") && result.feeCharged === BigInt(r.fee_charged),
    "Inconsistent network result",
  );
  if (t.o) verify(t.o, r, r.successful, false);
  if (r.successful) {
    if (!t.o) st.setup = receipt(r);
    if (t.o&&!st.orders.some(order=>order.o.hash===t.o.hash)) {
      let fulfilment=t.o.card?'delivery_pending':'ready';try{inventory(t.o)}catch{fulfilment='delivery_pending'}
      st.orders.push({ o: t.o, r: receipt(r), fulfilment });
    }
    st.status = "ready";
    st.reason = null;
  } else {
    st.status = t.o ? "ready" : "new";
    st.reason =
      t.o?'Network rejected the transaction. No purchase funds moved. Alio covers any network fee. Request a new quote.':'Wallet setup failed. Your Testnet wallet may have paid a network fee. Check its status before trying setup again.';
  }
  st.last = { hash: t.hash, success: r.successful };
  st.active = null;
  await writeState(file, st);
  return st;
  });
}
