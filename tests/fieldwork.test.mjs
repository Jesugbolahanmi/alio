import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Keypair,Account,Asset,Operation,TransactionBuilder,Networks} from '@stellar/stellar-sdk';
import {verifyMerchantEnvelope} from '../fieldwork/settlement.mjs';
test('Fieldwork verifies SDK byte-array envelope hashes and exact merchant settlement',()=>{
 const buyer=Keypair.random(),merchant=Keypair.random(),sponsor=Keypair.random();
 const asset=new Asset('USDC','GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5');
 const inner=new TransactionBuilder(new Account(buyer.publicKey(),'1'),{fee:'100',networkPassphrase:Networks.TESTNET}).addOperation(Operation.payment({destination:merchant.publicKey(),asset,amount:'0.03'})).setTimeout(90).build();inner.sign(buyer);
 const outer=TransactionBuilder.buildFeeBumpTransaction(sponsor.publicKey(),'100',inner,Networks.TESTNET);outer.sign(sponsor);
 const hash=Buffer.from(outer.hash()).toString('hex'),record={successful:true,hash,envelope_xdr:outer.toXDR()},proof={hash,buyer:buyer.publicKey()};
 assert(verifyMerchantEnvelope(record,proof,merchant.publicKey()));
 assert.throws(()=>verifyMerchantEnvelope({...record,hash:'0'.repeat(64)},proof,merchant.publicKey()));
 assert.throws(()=>verifyMerchantEnvelope(record,{...proof,buyer:sponsor.publicKey()},merchant.publicKey()));
 assert.throws(()=>verifyMerchantEnvelope(record,proof,sponsor.publicKey()));
 const mainnet=new TransactionBuilder(new Account(buyer.publicKey(),'1'),{fee:'100',networkPassphrase:Networks.PUBLIC}).addOperation(Operation.payment({destination:merchant.publicKey(),asset,amount:'0.03'})).setTimeout(90).build();
 const mainnetHash=Buffer.from(mainnet.hash()).toString('hex');assert.throws(()=>verifyMerchantEnvelope({successful:true,hash:mainnetHash,envelope_xdr:mainnet.toXDR()},{hash:mainnetHash,buyer:buyer.publicKey()},merchant.publicKey()));
});
