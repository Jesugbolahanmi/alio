// Server-only, dependency-free lightweight SDK. Do not import in browser code.
export function alioClient({origin,merchantId,token,fetcher=fetch}){
 const base=new URL(origin);
 if(base.protocol!=='https:'&&!(base.protocol==='http:'&&['127.0.0.1','localhost'].includes(base.hostname)))throw Error('HTTPS Alio origin required');
 if(base.username||base.password||base.pathname!=='/'||base.search||base.hash)throw Error('Provide only the Alio origin');
 const call=async(path,{method='GET',payload,idempotencyKey,authenticated=false}={})=>{
  if(authenticated&&(!merchantId||!token))throw Error('Merchant server credentials required');
  const response=await fetcher(new URL(path,base),{method,redirect:'error',headers:{...(payload!==undefined?{'Content-Type':'application/json'}:{}),...(authenticated?{'X-Alio-Merchant':merchantId,Authorization:'Bearer '+token}:{}),...(idempotencyKey?{'Idempotency-Key':idempotencyKey}:{})},...(payload!==undefined?{body:JSON.stringify(payload)}:{})});
  if(!response.ok)throw Error('Alio request refused: HTTP '+response.status);
  return response.json();
 };
 const orderPath=(id,suffix)=>{if(!/^[a-f0-9-]{36}$/.test(id))throw Error('Invalid payment ID');return '/api/v1/payment-intents/'+id+'/'+suffix};
 return {assets:()=>call('/api/v1/assets'),quote:payload=>call('/api/v1/quotes',{method:'POST',payload}),createCheckout:(payload,idempotencyKey)=>call('/api/v1/payment-intents',{method:'POST',payload,idempotencyKey,authenticated:true}),status:id=>call(orderPath(id,'status'),{authenticated:true}),receipt:id=>call(orderPath(id,'receipt'),{authenticated:true}),fulfil:(id,reference)=>call(orderPath(id,'fulfil'),{method:'POST',payload:{reference},authenticated:true})};
}
