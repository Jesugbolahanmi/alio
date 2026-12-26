import {raw} from './planner.mjs';
// Catalogue strings are authoritative. No floating point or browser price input.
export function productPrice(product){
 const price=product?.price;
 if(typeof price!=='string'||!/^\d+$/.test(price)||raw(price)<raw('1')||raw(price)>raw('15'))throw Error('Invalid catalogue price');
 return price;
}
export function validatePurchaseSnapshot(order){
 const q=order.payment,snapshot=q?.purchase;
 if(!snapshot)return; // Preserve the original commitment of historical orders.
 if(snapshot.sku!==order.sku||snapshot.digest!==order.digest||snapshot.price!==order.price||raw(snapshot.price)!==raw(q.amount))throw Error('Product price or identity changed');
 productPrice(snapshot);
}
export function settledStorePrice(order){return order.payment?.amount??String(order.card?.unit??order.input?.unit??1);}
