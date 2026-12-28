const str={type:'string'},decimal={type:'string',pattern:'^[0-9]+(\\.[0-9]{1,7})?$'},id={type:'string',format:'uuid'};
const error={description:'Request refused',content:{'application/json':{schema:{type:'object',properties:{error:str}}}}};
const response=(description,schema={type:'object'})=>({description,content:{'application/json':{schema}}});
const body=schema=>({required:true,content:{'application/json':{schema}}});
const object=(properties,required=Object.keys(properties))=>({type:'object',properties,required});
const merchantSecurity=[{MerchantId:[],MerchantToken:[]}];
const pathId={name:'id',in:'path',required:true,schema:id};
const rawAsset={type:'object',properties:{type:str,code:str,issuer:str},required:['type','code']};
const assetKey={type:'string',description:'Exact asset identity from GET /api/v1/assets; native for XLM.'};
const preferences=object({excluded:{type:'array',items:assetKey},order:{type:'array',items:assetKey},limits:{type:'object',additionalProperties:decimal}},[]);
const order=object({amount:decimal,orderReference:str,description:str});
const intent=object({id,merchantId:str,merchantName:str,merchant:str,amount:decimal,settlement:rawAsset,status:str,fulfilment:str,orderReference:str},['id','merchantId','merchant','settlement','amount','status','fulfilment','orderReference']);
const protectedOp=(summary,{request,params=[],schema,description='Merchant-scoped result'}={})=>({summary,security:merchantSecurity,parameters:params,...(request?{requestBody:body(request)}:{}),responses:{200:response(description,schema),409:error}});
export function openAPI(origin){
 const paths={
 '/api/v1/assets':{get:{summary:'Discover the enabled Testnet asset identities',security:[],responses:{200:response('Supported asset policy',object({network:str,assets:{type:'array',items:{...rawAsset,properties:{...rawAsset.properties,id:assetKey}}},selfService:{type:'boolean'},testAssetsHaveNoCashValue:{type:'boolean'}}))}}},
 '/api/v1/quotes':{post:{summary:'Estimate multi-asset payment from a public wallet',description:'Read-only indicative quote; cannot be signed or submitted. Actual payment requires merchant credentials and a fresh quote.',security:[],requestBody:body(object({buyer:str,settlement:assetKey,amount:decimal,preferences},['buyer','settlement','amount'])),responses:{200:response('Indicative route and maximum amounts',object({network:str,indicative:{type:'boolean',const:true},settlement:rawAsset,amount:decimal,ledger:{type:'integer'},quotedAt:str,legs:{type:'array',items:object({asset:rawAsset,expected:decimal,max:decimal,out:decimal,path:{type:'array',items:rawAsset}})},warning:str})),422:error,429:error}}},
 '/api/v1/payment-intents':{post:protectedOp('Create hosted checkout',{request:order,params:[{name:'Idempotency-Key',in:'header',required:true,schema:{type:'string',minLength:8,maxLength:120}}],schema:object({intent,checkoutURL:{type:'string',description:'Private, order-scoped capability. Never publish or log.'},checkoutToken:{type:'string',description:'Private capability.'}})})},
 '/api/v1/payment-intents/{id}':{get:protectedOp('Reconcile existing intent',{params:[pathId],schema:intent})},
 '/api/v1/payment-intents/{id}/status':{get:protectedOp('Read payment and separate fulfillment status',{params:[pathId],schema:intent}),post:protectedOp('Reconcile existing intent',{params:[pathId],request:object({},[])})},
 '/api/v1/payment-intents/{id}/quote':{post:protectedOp('Create fresh buyer-specific unsigned quote',{params:[pathId],request:object({buyer:str,preferences},['buyer'])})},
 '/api/v1/payment-intents/{id}/submit':{post:protectedOp('Submit explicitly buyer-signed envelope',{params:[pathId],request:object({signedXdr:str}),schema:intent})},
 '/api/v1/payment-intents/{id}/cancel':{post:protectedOp('Cancel only an unsubmitted intent',{params:[pathId],request:object({},[]),schema:intent})},
 '/api/v1/payment-intents/{id}/receipt':{get:protectedOp('Read verified execution proof or unsettled status',{params:[pathId]})},
 '/api/v1/payment-intents/{id}/notify':{post:protectedOp('Retry configured signed notification',{params:[pathId],request:object({},[])})},
 '/api/v1/payment-intents/{id}/fulfil':{post:protectedOp('Acknowledge merchant fulfillment after verified settlement',{params:[pathId],request:object({reference:str}),schema:intent})},
 '/api/v1/events':{get:protectedOp('List merchant-scoped notification records')},
 '/api/v1/events/{eventId}/redeliver':{post:protectedOp('Redeliver existing notification; never charge again',{params:[{name:'eventId',in:'path',required:true,schema:id}]})}
 };
 const signup=object({destination:str,name:str,settlement:assetKey});
 paths['/api/v1/merchants/challenge']={post:{summary:'Request preview-only Testnet merchant enrollment challenge',security:[],requestBody:body(signup),responses:{200:response('Domain-separated message to sign using SEP-53',object({id:str,message:str,expires:{type:'integer'}})),403:error,422:error,429:error}}};
 paths['/api/v1/merchants/register']={post:{summary:'Verify wallet ownership and issue one-time server credential',description:'Preview and local opt-in only. Polling, not self-configured webhooks. Credential shown once.',security:[],requestBody:body(object({...signup.properties,id:str,signature:{type:'string',description:'Base64 SEP-53 message signature'}})),responses:{200:response('Private credential; keep server-side',object({merchantId:str,merchantToken:str,network:str,settlement:rawAsset,destination:str,notificationMode:str,warning:str})),403:error,422:error,429:error}}};
 return {openapi:'3.1.0',info:{title:'Alio Testnet API',version:'1.1.0-preview',description:'Testnet only. Public discovery and indicative quotes; authenticated merchant checkout, settlement and receipt. Test tokens have no cash value.'},servers:[{url:origin}],components:{securitySchemes:{MerchantId:{type:'apiKey',in:'header',name:'X-Alio-Merchant'},MerchantToken:{type:'http',scheme:'bearer'}}},paths};
}
