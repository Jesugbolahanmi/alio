import { readState, writeState, locked, durable } from './storage.mjs';
import * as S from "@stellar/stellar-sdk";
import { ExactStellarScheme as Client } from "@x402/stellar/exact/client";
import { ExactStellarScheme as Facilitator } from "@x402/stellar/exact/facilitator";
import { createEd25519Signer } from "@x402/stellar";
import {
  decodePaymentRequiredHeader,
  encodePaymentRequiredHeader,
  encodePaymentSignatureHeader,
  decodePaymentSignatureHeader,
  decodePaymentResponseHeader,
  encodePaymentResponseHeader,
} from "@x402/core/http";
import { randomUUID, randomBytes } from "node:crypto";
import { save, txId, hash } from "../network.mjs";
import { catalogue } from "../checkout.mjs";
import { lookup } from "./market.mjs";
import { decode, receipt } from "./engine.mjs";
import { token, pin, inspect, ensure, external, local } from "./xreview.mjs";

const gate = randomBytes(32).toString("hex"),
  prepare = new Map();
const deadline = (ms) =>
  new Promise((_, reject) =>
    setTimeout(
      () => reject(Error("Request expired. Check orders.")),
      ms,
    ).unref(),
  );
export function clubTerms(pub) {
  return {
    x402Version: 2,
    resource: {
      url: local,
      description: "Book club kit for ten classics",
      mimeType: "application/json",
    },
    accepts: [
      {
        scheme: "exact",
        network: "stellar:testnet",
        asset: token,
        amount: "100000",
        payTo: pub.v,
        maxTimeoutSeconds: 240,
        extra: { areFeesSponsored: true },
      },
    ],
  };
}
const prompts = [
  "Look at Darcy’s first proposal and his letter. Which of Elizabeth’s judgments change, and which survive?",
  "Compare Victor’s account of the creation with the creature’s first memories. When does responsibility begin?",
  "Track the moments Dorian looks at the portrait. What changes when nobody else can see it?",
  "Pick an object Holmes treats as evidence. Which detail does Watson overlook, and why?",
  "Compare two diary entries about the same threat. What does the group learn by sharing its records?",
  "When does Jim trust Long John Silver? Mark one example where trust protects him and one where it puts him at risk.",
  "Compare Jane’s choices at Thornfield and Moor House. How does financial independence change her answer?",
  "Return to the picnic at Box Hill. What does Emma miss about Miss Bates that Mr Knightley sees?",
  "Compare the first and last visits to the Cratchit home. Where does generosity turn into action?",
  "Compare Ishmael’s opening invitation with the final image of the sea. What keeps him alive?",
];
export function kit() {
  return {
    title: "Alio book club • Ten conversations",
    agenda: [
      "5 min — Everyone shares one line they marked.",
      "15 min — Compare two passages using the question for your book.",
      "10 min — Argue the opposite reading. End with a vote.",
    ],
    books: catalogue.filter(p=>p.epub).map((p, i) => ({
      title: p.title,
      question: p.theme,
      activity: prompts[i],
      freeBook: p.source,
    })),
  };
}
// A local resource server with a private facilitator. Only the in-process broker
// can relay signed requests. Unsigned requests still get the standard challenge.
export async function club(req, res, session, send) {
  const reqs = clubTerms(session.pub),
    sig = req.headers["payment-signature"];
  res.setHeader("Payment-Required", encodePaymentRequiredHeader(reqs));
  if (!sig) return send(402, {});
  if (req.headers["x-alio-internal"] !== gate) return send(403, {});
  const payload = decodePaymentSignatureHeader(sig);
  const result = await new Facilitator([
    createEd25519Signer(session.sponsor.secret()),
  ]).settle(payload, reqs.accepts[0]);
  res.removeHeader("Payment-Required");
  res.setHeader("Payment-Response", encodePaymentResponseHeader(result));
  return result.success ? send(200, kit()) : send(402, {});
}
function request(kind, signature) {
  const url = kind === "club" ? local : external;
  return fetch(url, {
    redirect: "error",
    signal: AbortSignal.timeout(55000),
    headers: {
      "Cache-Control": "no-store",
      ...(kind === "club" ? { "x-alio-internal": gate } : {}),
      ...(signature ? { "PAYMENT-SIGNATURE": signature } : {}),
    },
  });
}
export function proof(record, b, terms, encoded) {
  const outer = decode(record.envelope_xdr),
    tx = outer.innerTransaction ?? outer;
  ensure(
    txId(outer) === record.hash &&
      record.successful === true &&
      tx.operations.length === 1,
  );
  const op = tx.operations[0],
    auth = op.auth?.[0];
  ensure(
    op.type === "invokeHostFunction" &&
      op.auth.length === 1 &&
      auth &&
      op.func.invokeContract.toXdr("base64") ===
        auth.rootInvocation.function.contractFn.toXdr("base64"),
  );
  const creds = auth.credentials.addressV2 ?? auth.credentials.address;
  ensure(creds && S.Address.fromScAddress(creds.address).toString() === b);
  const pre = S.buildAuthorizationEntryPreimage(
    auth,
    creds.signatureExpirationLedger,
    S.Networks.TESTNET,
  ).toXdr("base64");
  ensure(!encoded || encoded === pre, "Wrong authorization");
  const { digest } = inspect(S, pre, b, terms);
  const [sig] = S.scValToNative(creds.signature);
  ensure(
    S.StrKey.encodeEd25519PublicKey(sig.public_key) === b &&
      S.Keypair.fromPublicKey(b).verify(digest, sig.signature),
  );
  return pre;
}
export async function reconcileX(st, file, authorize=async()=>{}) {
  let x = st.apiPending;
  if (!x?.hash || !x.data) return;
  const record = await lookup("/transactions/" + x.hash);
  if (!record) return;
  return locked(async()=>{
  const current=await readState(file);
  await authorize(current);
  if(!current||JSON.stringify(current.apiPending)!==JSON.stringify(x))return current;
  const a = pin(x.terms, x.kind, current.pub);
  proof(record, current.b, a, x.encoded);
  (current.services ??= []).push({
    kind: x.kind,
    hash: x.hash,
    data: x.data,
    r: receipt(record),
    terms: x.terms,
    encoded: x.encoded,
  });
  delete current.apiPending;
  await writeState(file, current);
  return current;
  });
}
export async function prepareX(st, kind) {
  ensure(
    ["club", "remote"].includes(kind) &&
      !st.apiPending &&
      !st.services?.some((x) => x.kind === kind),
    "Check the existing request.",
  );
  const r = await request(kind);
  ensure(r.status === 402, "Service did not request an x402 payment.");
  const terms = decodePaymentRequiredHeader(r.headers.get("payment-required")),
    a = pin(terms, kind, st.pub);
  const id = randomUUID(),
    prompt = Promise.withResolvers(),
    sig = Promise.withResolvers();
  const task = new Client({
    address: st.b,
    signAuthEntry: async (encoded) => {
      const { digest } = inspect(S, encoded, st.b, a);
      const current = { id, kind, encoded, terms, expires: Date.now() + 90000 };
      prompt.resolve(current);
      const signature = await Promise.race([sig.promise, deadline(95000)]);
      ensure(
        S.Keypair.fromPublicKey(st.b).verify(
          digest,
          Buffer.from(signature, "base64"),
        ),
      );
      return { signedAuthEntry: signature, signerAddress: st.b };
    },
  }).createPaymentPayload(2, a);
  task.catch((e) => prompt.reject(e));
  let current;
  try {
    current = await Promise.race([prompt.promise, deadline(65000)]);
  } catch {
    throw Error(
      "Cannot prepare x402. Check test USDC and network availability. No payment submitted.",
    );
  }
  prepare.set(st.b, { current, sig, task });
  setTimeout(() => {
    if (prepare.get(st.b)?.current === current) prepare.delete(st.b);
  }, 92000).unref();
  return current;
}
export async function payX(st, file, id, signature) {
  const pending = prepare.get(st.b);
  ensure(
    pending &&
      pending.current.id === id &&
      pending.current.expires > Date.now() &&
      !st.apiPending,
    "Review the service again.",
  );
  prepare.delete(st.b);
  const { kind, terms, encoded } = pending.current,
    a = pin(terms, kind, st.pub);
  pending.sig.resolve(signature);
  let built;
  try {
    built = await Promise.race([pending.task, deadline(45000)]);
  } catch {
    throw Error("Authorization invalid or expired. No payment submitted.");
  }
  const header = encodePaymentSignatureHeader({
    ...built,
    resource: terms.resource,
    accepted: a,
  });
  const journal = (st.apiPending = {
    kind,
    terms,
    encoded,
    id,
    started: Date.now(),
  });
  await writeState(file, st);
  try {
    const res = await request(kind, header);
    const reply = decodePaymentResponseHeader(
      res.headers.get("payment-response"),
    );
    ensure(
      reply.success === true &&
        reply.network === a.network &&
        reply.payer === st.b &&
        /^[0-9a-f]{64}$/.test(reply.transaction),
    );
    journal.hash = reply.transaction;
    await writeState(file, st);
    ensure(res.status === 200);
    const body = await res.text();
    ensure(body.length < 65536);
    const data = JSON.parse(body);
    if (kind === "club") ensure(hash(body) === hash(JSON.stringify(kit())));
    else
      ensure(
        data.network === a.network &&
          typeof data.message === "string" &&
          data.message.length > 0,
      );
    journal.data = data;
    await writeState(file, st);
    const current=await reconcileX(st, file);
    if(current&&!current.apiPending){st.services=current.services;delete st.apiPending}
  } catch {
    /* A lost HTTP response is never authority for another debit. */
  }
}
