import {readState,writeState} from './storage.mjs';
import {issuer as usdIssuer} from './planner.mjs';
import {Asset,Keypair,TransactionBuilder,Networks,Account,Operation} from '@stellar/stellar-sdk';
import {account,host,network} from '../network.mjs';
import assert from 'node:assert/strict';
export const assets = (i) => ({
  USDC: new Asset("USDC", usdIssuer),
  EURC: new Asset("EURC", "GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO"),
  XLM: Asset.native(),
});
export const encode = (a) =>
  a.isNative() ? "native" : a.code + ":" + a.issuer;
export function build(a, ops, fee = 1000000) {
  const tb = new TransactionBuilder(new Account(a.account_id, a.sequence), {
    fee: String(fee),
    networkPassphrase: Networks.TESTNET,
  });
  for (const op of ops) tb.addOperation(op);
  return tb.setTimeout(120).build();
}
export async function lookup(path) {
  const r = await fetch(host + path, { signal: AbortSignal.timeout(12500) });
  if (r.status === 404) return null;
  if (!r.ok) throw Error("Horizon unavailable " + r.status);
  return r.json();
}
// Existing four-key files are read solely to preserve operator identity and history.
// This bootstrap never creates an issuer, offer, pool or invoice-funding transfer.
export async function marketIdentity(dir) {
 const file=dir+'/keys.json';let stored=await readState(file);
 if(!stored){stored={version:2,sponsor:Keypair.random().secret(),seller:Keypair.random().secret()};await writeState(file,stored)}
 const legacy=Array.isArray(stored),sponsor=Keypair.fromSecret(legacy?stored[0]:stored.sponsor),seller=Keypair.fromSecret(legacy?stored[3]:stored.seller);
 const pub={s:sponsor.publicKey(),v:seller.publicKey(),...(legacy?{i:Keypair.fromSecret(stored[1]).publicKey(),m:Keypair.fromSecret(stored[2]).publicKey()}: {})};
 return {sponsor,seller,pub,dir};
}
export async function verifyMarket(ctx) {
 const {pub}=ctx;
 await network();
 if(!await lookup('/accounts/'+pub.s))throw Error('Fee sponsor is not funded on Testnet. The operator must fund its public address with Friendbot.');
 if(!await lookup('/accounts/'+pub.v))throw Error('Store receiving account is not activated on Testnet. Configure the merchant before purchasing.');
 return ctx;
}
export async function market(dir) {return verifyMarket(await marketIdentity(dir));}
export async function welcome(ctx,b){
 assert(!Object.values(ctx.pub).includes(b));
 if(!await lookup('/accounts/'+b)){
  const r=await fetch('https://friendbot.stellar.org/?addr='+b,{signal:AbortSignal.timeout(65000)});
  if(!r.ok&&!await lookup('/accounts/'+b))throw Error('Official Testnet faucet unavailable. Try again later.');
 }
 const a=await account(b),ops=[];
 for(const asset of Object.values(assets()))if(!asset.isNative()&&!a.balances.some(l=>l.asset_code===asset.code&&l.asset_issuer===asset.issuer))ops.push(Operation.changeTrust({asset,limit:'1000'}));
 if(!ops.length)throw Error('Wallet already has the supported verified trustlines. Connect the existing account.');
 // Buyer reviews and signs its own trustlines; no sponsor funds the invoice.
 return build(a,ops,100);
}
export async function books(){return {}}
export async function grant(){throw Error('Treasury invoice funding is retired. Use official Testnet faucets or existing public liquidity with explicit limits.');}
