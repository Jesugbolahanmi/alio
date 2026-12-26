import { Networks } from "@stellar/stellar-sdk";
import { readFileSync, writeFileSync, renameSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
export const host = "https://horizon-testnet.stellar.org";
export const hash = (buf) => createHash("sha256").update(buf).digest("hex");
export const pause = (ms) => new Promise((r) => setTimeout(r, ms));
export const load = (p) => JSON.parse(readFileSync(p, "utf8"));
export function save(file, obj) {
  writeFileSync(file + ".part", JSON.stringify(obj, null, 2) + "\n", {
    mode: 0o600,
  });
  renameSync(file + ".part", file);
}
export async function get(url) {
  let err;
  for (let i = 0; i < 4; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(25000) });
      if (!r.ok) throw Error("GET " + r.status + " " + url);
      return await r.json();
    } catch (e) {
      err = e;
      await pause(1000 * (i + 1));
    }
  }
  throw err;
}
export async function network() {
  const info = await get(host + "/");
  assert.equal(info.network_passphrase, Networks.TESTNET);
  return info;
}
export const account = (id) => get(host + "/accounts/" + id);
export const txId = (tx) => Buffer.from(tx.hash()).toString("hex");
export async function submit(tx) {
  // A valid signature for a different network must never reach submission.
  assert.equal(tx.networkPassphrase, Networks.TESTNET);
  if(tx.innerTransaction)assert.equal(tx.innerTransaction.networkPassphrase,Networks.TESTNET);
  await network();
  const id = txId(tx);
  let response;
  try {
    const r = await fetch(host + "/transactions", {
      method: "POST",
      body: new URLSearchParams({ tx: tx.toXDR() }),
      signal: AbortSignal.timeout(35000),
    });
    response = await r.json();
    if (response.extras?.result_codes) {
      const fail = Error(JSON.stringify(response.extras.result_codes));
      fail.codes = response.extras.result_codes;
      fail.xdr = response.extras.result_xdr;
      throw fail;
    }
    if (response.hash === id && response.successful) return response;
  } catch (e) {
    if (e.codes) throw e;
  }
  // An ambiguous response can never trigger a new payment.
  const found = await get(host + "/transactions/" + id);
  assert.equal(found.hash, id);
  assert.equal(found.successful, true);
  return found;
}
