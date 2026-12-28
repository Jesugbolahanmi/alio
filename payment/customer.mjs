import { readState,locked } from '../smart/storage.mjs';
import { publicIntent, reconcileIntent } from './intents.mjs';

// The wallet session, not the checkout URL, authorizes private activity.
export async function customerPayments(state, buyer) {
  const items=[];
  for(const id of [...new Set(state.paymentIds||[])].slice(-100).reverse()) {
    if(!/^[a-f0-9-]{36}$/.test(id))continue;
    const intent=await readState('.alio-market/intents/'+id+'.json');
    if(intent?.quote?.buyer===buyer)items.push(publicIntent(intent));
  }
  return items;
}
export async function customerPayment(state,buyer,id) {
  if(!(state.paymentIds||[]).includes(id)||!/^[a-f0-9-]{36}$/.test(id))throw Error('Payment not found for this wallet');
  const intent=await readState('.alio-market/intents/'+id+'.json');
  if(intent?.quote?.buyer!==buyer)throw Error('Payment not found for this wallet');
  return intent;
}

// No network work runs under the outer request lock. Revalidate the wallet and
// payment ownership before reconciliation commits and again before disclosure.
export async function reconcileCustomerPayment(intent,{buyer,id,readSession,authorize,finish}){
  const validate=async()=>{const state=await readSession();await authorize(state);return customerPayment(state,buyer,id)};
  await reconcileIntent(intent,validate);
  return locked(async()=>finish(await validate()));
}
