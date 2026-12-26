import { readState, writeState } from '../smart/storage.mjs';

// Called inside the same persistence lock as submission. Reservations survive
// timeouts and are counted once for a transaction hash. No unrestricted signing.
export async function reserveSponsorship(sponsor,buyer,hash,{now=Date.now(),globalLimit=500,buyerLimit=20}={}) {
  const key='.alio-market/sponsorship/'+sponsor+'.json';
  let budget=await readState(key);
  if(!budget||now-budget.start>=86400000)budget={start:now,transactions:{},buyers:{}};
  if(budget.transactions[hash]){
    if(budget.transactions[hash]!==buyer)throw Error('Sponsorship attribution mismatch');
    return;
  }
  if(Object.keys(budget.transactions).length>=globalLimit)throw Error('Daily Testnet fee sponsorship limit reached. No payment submitted.');
  if((budget.buyers[buyer]||0)>=buyerLimit)throw Error('This wallet reached its daily sponsored payment limit. No payment submitted.');
  budget.transactions[hash]=buyer;budget.buyers[buyer]=(budget.buyers[buyer]||0)+1;
  await writeState(key,budget);
}
