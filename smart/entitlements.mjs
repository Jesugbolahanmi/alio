import {verify} from './engine.mjs';
export function settledFulfilment(order,vendor={}){
 if(['delivery_failed','review_required'].includes(order.fulfilment))return order.fulfilment;
 try{
  verify(order.o,order.r);
  if(!order.o.card)return 'ready';
  const code=vendor[order.o.sku];
  return code?.status==='ready'&&code.forHash===order.o.outer&&code.number?'ready':'delivery_pending';
 }catch{return 'review_required'}
}
