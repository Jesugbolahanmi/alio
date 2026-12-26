import { verify } from './engine.mjs';
import { writeState } from './storage.mjs';

// External fulfilment is strictly downstream of independently verified payment.
// The supplier journal persists its reference before making an order request.
export async function fulfilGift(state,file,sku,vendor) {
  const order=state.orders.find(x=>x.o.sku===sku&&x.o.card);
  if(!order)throw Error('A verified gift card payment is required');
  verify(order.o,order.r);
  order.fulfilment='delivery_pending';
  await writeState(file,state);
  state.vendor??={};
  try {
    const result=await vendor.reserve(order.o.card,state.vendor,()=>writeState(file,state));
    if(result.status!=='ready')throw Error('Supplier delivery remains pending');
    result.forHash=order.o.outer;
    order.fulfilment='ready';delete order.deliveryError;
    await writeState(file,state);return result;
  } catch {
    order.deliveryError='Payment confirmed; supplier delivery requires reconciliation. Do not pay again.';
    await writeState(file,state);throw Error(order.deliveryError);
  }
}
