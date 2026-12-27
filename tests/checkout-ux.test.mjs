import test from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,Networks} from '@stellar/stellar-sdk';
import {createQuote} from '../payment/engine.mjs';
import {USDC,policy} from '../payment/assets.mjs';

test('empty spendable wallet is rejected before route discovery, including reserved native balance',async t=>{
 const [buyer,merchant,sponsor]=Array.from({length:3},()=>Keypair.random().publicKey());let routes=0;
 const ledger={hash:'a'.repeat(64),sequence:100,closed_at:new Date().toISOString(),base_reserve_in_stroops:5000000,base_fee_in_stroops:100};
 t.mock.method(globalThis,'fetch',async url=>{
  const u=new URL(url);assert.equal(u.origin,'https://horizon-testnet.stellar.org');
  if(u.pathname==='/')return Response.json({network_passphrase:Networks.TESTNET});
  if(u.pathname==='/ledgers')return Response.json({_embedded:{records:[ledger]}});
  if(u.pathname==='/accounts/'+buyer)return Response.json({account_id:buyer,sequence:'1',subentry_count:0,num_sponsoring:0,num_sponsored:0,balances:[{asset_type:'native',balance:'1'}]});
  if(u.pathname==='/accounts/'+merchant)return Response.json({account_id:merchant,sequence:'1',balances:[{asset_type:USDC.type,asset_code:USDC.code,asset_issuer:USDC.issuer,balance:'0',limit:'100',is_authorized:true}]});
  routes++;throw Error('Empty wallet must not request liquidity');
 });
 await assert.rejects(createQuote({buyer,merchant,sponsor,settlement:USDC,total:'1',approved:policy()}),/Your wallet has no spendable assets/);assert.equal(routes,0);
});
