// Curated destinations and financial limits, shared with the review client.
export const externalToken='CBIELTK6YBZJU5UP2WWQEUCYKLPU6AUNZ2BQ4WWFEIE3USCIHMXQDAMA';
const payTo='GBCKZHYGFWRS77UVZCOGTST55OL3HHXDSAYZRKPNBQGO5DXHSCBGRL7B';
export const externalRegistry=Object.freeze({
 fortune:Object.freeze({id:'fortune',name:'Daily Fortune',provider:'Stellar Fortunes',url:'https://try-cli-jukj.onrender.com/fortune',method:'GET',amount:'100000',price:'0.01',payTo,mime:'application/json',maxBytes:65536,timeout:55000,category:'Entertainment'}),
 portrait:Object.freeze({id:'portrait',name:'Pet Portrait Studio',provider:'Pet Pen Portraits',url:'https://try-cli-1.onrender.com/sketch',method:'POST',amount:'2500000',price:'0.25',payTo,mime:'image/svg+xml',maxBytes:2000000,timeout:180000,category:'Creative services'})
});
export function externalCheck(ok,message='External service verification failed'){if(!ok)throw Error(message)}
export function serviceFor(id){const s=externalRegistry[id];externalCheck(s,'Unknown external service');return s}
export function pinExternal(terms,id,url){
 const s=serviceFor(id),a=terms?.accepts?.[0];
 externalCheck(terms?.x402Version===2&&terms.accepts?.length===1&&terms.resource?.url===url,'Provider resource or protocol changed');
 const u=new URL(url),approved=new URL(s.url);
 externalCheck(u.origin===approved.origin&&u.pathname===approved.pathname&&!u.username&&!u.password&&!u.hash,'Provider destination refused');
 externalCheck(a.scheme==='exact'&&a.network==='stellar:testnet'&&a.asset===externalToken&&a.amount===s.amount&&a.payTo===s.payTo&&a.extra?.areFeesSponsored===true&&Number.isInteger(a.maxTimeoutSeconds)&&a.maxTimeoutSeconds>0&&a.maxTimeoutSeconds<=300,'Provider payment terms changed. No authorization permitted.');
 return a;
}
export function validateFortune(data){
 externalCheck(data&&typeof data.fortune==='string'&&data.fortune.trim().length>=10&&data.fortune.length<=4000,'Provider did not deliver a meaningful fortune');
 externalCheck(Array.isArray(data.luckyNumbers)&&data.luckyNumbers.length===6&&new Set(data.luckyNumbers).size===6&&data.luckyNumbers.every(n=>Number.isInteger(n)&&n>=1&&n<=99),'Provider lucky numbers are invalid');
 return {fortune:data.fortune,luckyNumbers:data.luckyNumbers,...(typeof data.topic==='string'?{topic:data.topic.slice(0,40)}:{})};
}
