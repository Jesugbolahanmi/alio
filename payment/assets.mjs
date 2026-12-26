import { Asset, StrKey } from '@stellar/stellar-sdk';
import { raw, fmt } from '../smart/planner.mjs';

export const USDC_ISSUER = 'GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5';
export const USDC = Object.freeze({ type: 'credit_alphanum4', code: 'USDC', issuer: USDC_ISSUER });
export const NATIVE = Object.freeze({ type: 'native', code: 'XLM' });
export const EURC = Object.freeze({type:'credit_alphanum4',code:'EURC',issuer:'GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO'});
export const key = a => a.type === 'native' ? 'native' : `${a.type}:${a.code}:${a.issuer}`;
export const sdkAsset = a => {
  if (a.type === 'native') { if (a.code !== 'XLM' || a.issuer) throw Error('Invalid native asset'); return Asset.native(); }
  if (!['credit_alphanum4','credit_alphanum12'].includes(a.type) ||
      !/^[a-zA-Z0-9]{1,12}$/.test(a.code) || !StrKey.isValidEd25519PublicKey(a.issuer) ||
      (a.code.length <= 4 ? 'credit_alphanum4' : 'credit_alphanum12') !== a.type)
    throw Error('Invalid asset identity');
  return new Asset(a.code, a.issuer);
};
export const identity = a => a.asset_type === 'native' ? { ...NATIVE } :
  { type: a.asset_type, code: a.asset_code, issuer: a.asset_issuer };
export const horizonParams = (a,prefix) => a.type === 'native' ? { [prefix+'_asset_type']: 'native' } : {
  [prefix+'_asset_type']: a.type, [prefix+'_asset_code']: a.code, [prefix+'_asset_issuer']: a.issuer,
};
export function policy(demoIssuer, additional = JSON.parse(process.env.ALIO_APPROVED_TESTNET_ASSETS||'[]')) {
  if(!Array.isArray(additional))throw Error('Invalid approved Testnet asset configuration');
  const approved = [NATIVE, USDC, EURC, ...(demoIssuer ? [{ type:'credit_alphanum4',code:'INK',issuer:demoIssuer }] : []), ...additional];
  approved.forEach(sdkAsset);
  return approved;
}
const floorZero = n => n > 0n ? n : 0n;
export function discover(account, reserve, approved, feeReserve = 0n) {
  const count = 2 + account.subentry_count + account.num_sponsoring - account.num_sponsored;
  if (!Number.isSafeInteger(count) || count < 0 || !Number.isSafeInteger(reserve) || reserve <= 0 || feeReserve < 0n)
    throw Error('Unknown Stellar reserve');
  const floor = BigInt(count) * BigInt(reserve);
  return account.balances.map(line => {
    if (!['native','credit_alphanum4','credit_alphanum12'].includes(line.asset_type))
      return { asset: {type:line.asset_type}, balance:line.balance, eligible:false, reason:'Unsupported asset type' };
    const asset=identity(line); sdkAsset(asset);
    const authorized=asset.type === 'native' || line.is_authorized === true;
    const supported=approved.some(a=>key(a)===key(asset));
    const spendable=floorZero(raw(line.balance)-raw(line.selling_liabilities||'0')-(asset.type==='native'?floor+feeReserve:0n));
    const reason=!supported?'Issuer is not approved for checkout':!authorized?'Trustline authorization required':spendable===0n?'No spendable balance':null;
    return {asset, balance:line.balance, spendable:fmt(authorized?spendable:0n),
      sellingLiabilities:line.selling_liabilities||'0', buyingLiabilities:line.buying_liabilities||'0',
      receivingCapacity:asset.type==='native'?null:fmt(floorZero(raw(line.limit)-raw(line.balance)-raw(line.buying_liabilities||'0'))),
      reserve:asset.type==='native'?fmt(floor):null, authorized, trustline:asset.type==='native'?'not required':'present',
      eligible:!reason, reason};
  });
}
export function receivingCapacity(account, asset) {
  const line=account.balances.find(l=>key(identity(l))===key(asset));
  if(asset.type==='native')return null;
  return line?.is_authorized===true?floorZero(raw(line.limit)-raw(line.balance)-raw(line.buying_liabilities||'0')):0n;
}
