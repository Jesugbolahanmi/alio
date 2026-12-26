import test from 'node:test';
import assert from 'node:assert/strict';
import { Keypair } from '@stellar/stellar-sdk';
import { challenge, authenticate } from '../smart/auth.mjs';
const token='a'.repeat(64);
test('Wallet login binds account, session, expiry and a single-use challenge',async()=>{
 const buyer=Keypair.random(),other=Keypair.random(),b=buyer.publicKey();
 const c=await challenge(b,token,1000);const signature=Buffer.from(buyer.signMessage(c.message)).toString('base64');
 await assert.rejects(()=>authenticate(other.publicKey(),token,c.id,signature,1001));
 await assert.rejects(()=>authenticate(b,'b'.repeat(64),c.id,signature,1001));
 await assert.rejects(()=>authenticate(b,token,c.id,Buffer.from(other.signMessage(c.message)).toString('base64'),1001));
 assert.equal(await authenticate(b,token,c.id,signature,1001),true);
 await assert.rejects(()=>authenticate(b,token,c.id,signature,1001));
 const expired=await challenge(b,token,1000);await assert.rejects(()=>authenticate(b,token,expired.id,Buffer.from(buyer.signMessage(expired.message)).toString('base64'),121001));
});
