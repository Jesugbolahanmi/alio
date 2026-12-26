import { Networks } from '@stellar/stellar-sdk';

// Deliberately not configurable to another network in this Testnet application.
export const TESTNET = Object.freeze({
  name: 'testnet', passphrase: Networks.TESTNET,
  horizon: 'https://horizon-testnet.stellar.org',
  rpc: 'https://soroban-testnet.stellar.org',
});
export async function assertTestnet(fetcher = fetch) {
  const r = await fetcher(TESTNET.horizon + '/', { signal: AbortSignal.timeout(15000) });
  if (!r.ok || (await r.json()).network_passphrase !== TESTNET.passphrase)
    throw Error('Stellar Testnet could not be verified. Nothing submitted.');
}
export function assertTransactionNetwork(tx) {
  if (tx.networkPassphrase !== TESTNET.passphrase ||
      (tx.innerTransaction && tx.innerTransaction.networkPassphrase !== TESTNET.passphrase))
    throw Error('Only Stellar Testnet transactions are permitted');
}
