import {readState,writeState,locked} from './storage.mjs';
﻿import { randomBytes } from 'node:crypto';
import { Keypair, Networks, StrKey } from '@stellar/stellar-sdk';
import { hash } from '../network.mjs';

export function challenge(b,token,now=Date.now()) {return locked(()=>makeChallenge(b,token,now))}
async function makeChallenge(b,token,now) {
 if(!StrKey.isValidEd25519PublicKey(b)||! /^[a-f0-9]{64}$/.test(token))throw Error('Invalid wallet identity');

 const id=randomBytes(24).toString('hex'),expires=now+120000;
 const message=['Alio wallet ownership','Origin: '+(process.env.ALIO_ORIGIN||'http://127.0.0.1:4319'),'Network: '+Networks.TESTNET,'Account: '+b,'Session: '+hash(token),'Nonce: '+id,'Expires: '+expires,'Signing connects this wallet. It does not authorize a payment.'].join('\n');
 await writeState('.alio-market/challenge-'+b+'.json',{id,b,owner:hash(token),expires,message});return {id,message,expires};
}
export function authenticate(b,token,id,signature,now=Date.now()) {return locked(()=>verifyChallenge(b,token,id,signature,now))}
async function verifyChallenge(b,token,id,signature,now) {
 const file='.alio-market/challenge-'+b+'.json';const row=await readState(file);
 if(!row||row.id!==id||row.used||row.expires<now||row.b!==b||row.owner!==hash(token))throw Error('Connection request expired or changed');
 const sig=Buffer.from(signature||'','base64');
 if(sig.length!==64||!Keypair.fromPublicKey(b).verifyMessage(row.message,sig))throw Error('Wallet ownership was not verified');
 await writeState(file,{...row,used:true});return true;
}
