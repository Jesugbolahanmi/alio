import assert from "node:assert/strict";
import { xdr, Keypair } from "@stellar/stellar-sdk";
import { load, get, host, network, hash, txId } from "../network.mjs";
import { decode, verify, amounts, receipt } from "./engine.mjs";
import { reviewSetup } from "../payment/history/setup.mjs";
import { raw, issuer } from "./planner.mjs";
const { o, r, setup } = load("evidence/receipt.json");
const init = decode(setup.envelope_xdr);
assert.equal(txId(init), setup.hash);
assert.equal(setup.successful, true);
assert.equal(
  xdr.TransactionResult.fromXDR(setup.result_xdr, "base64").result.type,
  "txSuccess",
);
reviewSetup(init, o.b, o.pub);
for (const k of [o.pub.s, o.pub.i, o.b]) {
  assert(
    init.signatures.some((sig) =>
      Keypair.fromPublicKey(k).verify(init.hash(), sig.signature.value),
    ),
  );
}
assert.equal(hash(verify(o, r)), o.digest);
assert.deepEqual(amounts(o, r), { USDC: "0.6000000", INK: "0.4000000" });
assert.equal(o.input.balances.XLM, "0.0000000");
assert.equal(r.fee_charged, "300");
console.log("Signed wallet setup and purchase verified for", o.sku, r.hash);
if (process.argv.includes("--online")) {
  await network();
  const url = host + "/transactions/" + r.hash;
  const [a, p, e] = await Promise.all([
    get(host + "/transactions/" + setup.hash),
    get(url),
    get(url + "/effects"),
  ]);
  assert.deepEqual(receipt(a), setup);
  assert.deepEqual(receipt(p), r);
  assert.equal(p.fee_account, o.pub.s);
  const records = e._embedded.records;
  const sum = (type, addr, code, who) =>
    records
      .filter(
        (x) =>
          x.type === type &&
          x.account === addr &&
          x.asset_code === code &&
          x.asset_issuer === who,
      )
      .reduce((t, x) => t + raw(x.amount), 0n);
  assert.equal(sum("account_credited", o.pub.v, "USDC", issuer), raw("1"));
  assert.equal(sum("account_debited", o.b, "USDC", issuer), raw("0.6"));
  assert.equal(sum("account_debited", o.b, "INK", o.pub.i), raw("0.4"));
  assert(
    !records.some(
      (x) =>
        x.type === "account_debited" &&
        x.account === o.b &&
        x.asset_type === "native",
    ),
  );
  console.log(
    "Horizon verified the sponsor, both buyer debits and one USDC total to the seller.",
  );
}
import { proof } from "./x402.mjs";
import { pin } from "./xreview.mjs";
const demo = load("evidence/services.json");
assert.deepEqual(
  demo.services.map((x) => x.kind),
  ["club", "remote"],
);
for (const x of demo.services) {
  const terms = pin(x.terms, x.kind, demo.pub);
  assert.equal(x.hash, x.r.hash);
  assert.equal(proof(x.r, demo.b, terms, x.encoded), x.encoded);
  if (process.argv.includes("--online")) {
    const current = await get(host + "/transactions/" + x.hash);
    assert.deepEqual(receipt(current), x.r);
  }
  console.log(x.kind, terms.amount, "base units of test USDC", x.hash);
}
const pass=load("evidence/qr-receipt.json");
assert.equal(pass.o.sku,"qr-studio");
assert.equal(hash(verify(pass.o,pass.r)),pass.o.digest);
assert.deepEqual(amounts(pass.o,pass.r),{USDC:"0.6000000",INK:"0.4000000"});
if(process.argv.includes('--online')){
 const current=await get(host+'/transactions/'+pass.r.hash);
 assert.deepEqual(receipt(current),pass.r);
}
console.log("Verified QR Studio checkout",pass.r.hash);
