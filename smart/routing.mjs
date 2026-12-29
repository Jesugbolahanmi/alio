export function routeFor(path,hash='') {
  if(path==='/developers'&&/^#[a-z][a-z0-9-]*$/.test(hash))return 'developers';
  // Old shared links take precedence, including bookmarked product purchases.
  if(hash&&hash!=='#content'&&hash!=='#integration')return hash.slice(1);
  if(path.startsWith('/store/products/')){const match=path.match(/^\/store\/products\/([a-z0-9-]+)$/);return match?'product/'+match[1]:'not-found'}
  if(path.startsWith('/receipt/'))return 'receipt/'+path.split('/')[2];
  if(path==='/services')return 'services';
  if(/^\/services\/orders\/[a-f0-9-]{36}$/.test(path))return 'external-order/'+path.split('/')[3];
  if(/^\/services\/(fortune|portrait)$/.test(path))return 'external-service/'+path.split('/')[2];
  if(path.startsWith('/activity/'))return 'payment/'+path.split('/')[2];
  return ({'/':'home','/store':'store','/services':'api','/gift-cards':'gifts','/activity':'purchases','/checkout':'checkout-landing','/merchants':'merchants','/developers':'developers','/help':'help'})[path]||'home';
}
export function pathFor(route) {
  const [page,id]=route.split('/');
  if(page==='product')return '/store/products/'+id;
  return ({home:'/',store:'/store',api:'/services',gifts:'/gift-cards',purchases:'/activity',help:'/help'})[page]||'/#'+route;
}

// The public sandbox offers fixed denominations only for its provisioned receiving assets.
// This helper is used by both UI and API; the server still pins the receiving account.
export const sandboxAmounts=Object.freeze({USDC:Object.freeze(['1','5','10']),XLM:Object.freeze(['0.06','1','1.2','5','10'])});
export function sandboxSelection(value){
 if(!value||typeof value!=='object')return null;
 const settlement=value.settlement===undefined?'USDC':value.settlement;
 const amount=value.amount;
 if(typeof settlement!=='string'||!Object.hasOwn(sandboxAmounts,settlement)||!sandboxAmounts[settlement].includes(amount))return null;
 return {settlement,amount};
}

// Presentation context only. The backend remains authoritative for invoices and prices.
export function walletContext(value,products=[]){
 if(!value||typeof value!=='object')return null;
 if(value.kind==='demo'){const selection=sandboxSelection(value);if(!selection)return null;return {kind:'demo',amount:selection.amount,...(value.settlement!==undefined?{settlement:selection.settlement}:{})}}
 if(value.kind==='store'&&products.some(p=>p.sku===value.sku))return {kind:'store',sku:value.sku};
 if(value.kind==='return'&&/^\/(?:demo|judge|services(?:\/(?:fortune|portrait|orders\/[a-f0-9-]{36}))?|receipt\/(?:[a-f0-9-]{36}|[a-f0-9]{64})|activity\/[a-f0-9-]{36})$/.test(value.path))return {kind:'return',path:value.path};
 return null;
}
