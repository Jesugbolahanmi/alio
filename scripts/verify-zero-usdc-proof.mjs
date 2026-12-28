// Read-only Stellar Testnet verification. Never funds, signs or submits.
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import { Networks } from '@stellar/stellar-sdk';
import { USDC, EURC } from '../payment/assets.mjs';

const proof = JSON.parse(await fs.readFile(new URL('../evidence/live-multiasset/zero-usdc-2026-12-28.json', import.meta.url), 'utf8'));
const origin = 'https://horizon-testnet.stellar.org';
const hash = '868e13583cc751fe30ac0fcb7754178f7a949008a66d5c1eb1980bd493eb634c';
const get = async path => {
  const response = await fetch(origin + path, { signal: AbortSignal.timeout(20000) });
  if (!response.ok) throw Error(`Horizon ${response.status} for ${path}; Testnet history may be unavailable after a reset.`);
  return response.json();
};
const units = n => {
  assert.match(n, /^\d+\.\d{7}$/);
  return BigInt(n.replace('.', ''));
};
const root = await get('/');
assert.equal(root.network_passphrase, Networks.TESTNET);
assert.equal(proof.hash, hash);
const [tx, operations, effects] = await Promise.all([
  get('/transactions/' + hash),
  get('/transactions/' + hash + '/operations?limit=10'),
  get('/accounts/' + proof.buyer + '/effects?order=asc&limit=200'),
]);
assert.equal(tx.hash, hash);
assert.equal(tx.successful, true);
assert.equal(tx.ledger, 6482805);
assert.equal(tx.operation_count, 2);
assert.equal(tx.created_at, proof.closedAt);
assert.equal(tx.fee_charged, '300');
const ops = operations._embedded.records;
assert.equal(ops.length, 2);
for (const o of ops) {
  assert.equal(o.type, 'path_payment_strict_receive');
  assert.equal(o.from, proof.buyer);
  assert.equal(o.to, proof.merchant);
  assert.equal(o.asset_code, USDC.code);
  assert.equal(o.asset_issuer, USDC.issuer);
}
assert.equal(ops[0].source_asset_code, EURC.code);
assert.equal(ops[0].source_asset_issuer, EURC.issuer);
assert.equal(ops[0].source_amount, '0.0050000');
assert.equal(ops[0].amount, '0.2885925');
assert.equal(ops[1].source_asset_type, 'native');
assert.equal(ops[1].source_amount, '0.4424188');
assert.equal(ops[1].amount, '0.7114075');
assert.equal(ops.reduce((sum, op) => sum + units(op.amount), 0n), 10000000n);

// The buyer is fresh: creation and trustline are visible before checkout.
// Effects before the first payment operation contain no official-USDC credit.
// Refuse incomplete/truncated history rather than inferring zero.
const history = effects._embedded.records;
assert(history.length < 200 && history[0]?.type === 'account_created');
const firstOperation = BigInt(ops[0].id);
const before = history.filter(e => BigInt(e.paging_token.split('-')[0]) < firstOperation);
assert(before.some(e => e.type === 'trustline_created' && e.asset_code === USDC.code && e.asset_issuer === USDC.issuer));
assert.equal(before.filter(e => e.type === 'account_credited' && e.asset_code === USDC.code && e.asset_issuer === USDC.issuer).length, 0);
assert(before.some(e => e.type === 'account_credited' && e.asset_code === EURC.code && e.asset_issuer === EURC.issuer && e.amount === '0.0050000'));
console.log('PASS: fresh buyer zero USDC before payment; two successful strict-receive operations; exact 1 USDC to the same merchant; Stellar Testnet ledger 6482805.');
console.log(origin + '/transactions/' + hash + '/operations');
console.log('Delivery recovery is documented separately in the evidence JSON; it is not proved by ledger operations alone.');
