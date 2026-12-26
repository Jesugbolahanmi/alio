import {horizonParams} from '../assets.mjs';
export function discovery(get){
 return {
  receive:async(source,destination,out)=>{
   const params=new URLSearchParams({source_assets:source.type==='native'?'native':source.code+':'+source.issuer,...horizonParams(destination,'destination'),destination_amount:out});
   return (await get('/paths/strict-receive?'+params))._embedded.records;
  },
  send:async(source,destination,cap)=>{
   const params=new URLSearchParams({...horizonParams(source,'source'),source_amount:cap,destination_assets:destination.type==='native'?'native':destination.code+':'+destination.issuer});
   return (await get('/paths/strict-send?'+params))._embedded.records;
  }
 };
}
