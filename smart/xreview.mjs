// Shared by the browser and server. Only two pinned Testnet resources can request a signature.
export const token = "CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA",
  external = "https://wallet.402.md/api/test/stellar",
  recipient = "GDV2XCLJFHTORWDB2QL4XPZPOGQNNPVODX3KHZNQOBX6FHEP35PBE3GS",
  local = "http://127.0.0.1:4319/x402/club";
export function ensure(ok, reason = "Unexpected Stellar x402 request") {
  if (!ok) throw Error(reason);
}
export function pin(req, kind, pub) {
  ensure(kind === "club" || kind === "remote");
  const a = req?.accepts?.[0],
    own = kind === "club";
  ensure(
    req?.x402Version === 2 &&
      req.accepts?.length === 1 &&
      req.resource?.url === (own ? local : external),
  );
  ensure(
    a.scheme === "exact" &&
      a.network === "stellar:testnet" &&
      a.asset === token &&
      a.extra?.areFeesSponsored === true &&
      a.amount === (own ? "100000" : "500000") &&
      a.payTo === (own ? pub.v : recipient) &&
      Number.isInteger(a.maxTimeoutSeconds) &&
      a.maxTimeoutSeconds > 0 &&
      a.maxTimeoutSeconds <= 300,
    "Provider terms changed. Payment blocked.",
  );
  return a;
}
export function inspect(S, encoded, b, a) {
  const h = S.xdr.HashIdPreimage.fromXdr(encoded, "base64"),
    v = h.sorobanAuthorizationWithAddress || h.sorobanAuthorization;
  ensure(v && String(v.networkId.value) === String(S.hash(S.Networks.TESTNET)));
  if (v.address) ensure(S.Address.fromScAddress(v.address).toString() === b);
  const fn = v.invocation.function.contractFn;
  ensure(
    fn &&
      v.invocation.subInvocations.length === 0 &&
      fn.functionName.toString() === "transfer" &&
      S.Address.fromScAddress(fn.contractAddress).toString() === token,
  );
  const args = fn.args.map((x) => S.scValToNative(x));
  ensure(
    args.length === 3 &&
      args[0] === b &&
      args[1] === a.payTo &&
      args[2] === BigInt(a.amount),
  );
  return { digest: S.hash(h.toXdr()), until: v.signatureExpirationLedger };
}
