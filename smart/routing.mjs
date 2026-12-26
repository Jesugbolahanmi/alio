export function routeFor(path,hash='') {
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
