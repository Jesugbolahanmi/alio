import sharp from 'sharp';
import {DOMParser,XMLSerializer} from '@xmldom/xmldom';
import {externalCheck as check} from './external-policy.mjs';
export async function portraitInput(dataURL){
 check(typeof dataURL==='string'&&dataURL.length<4200000,'Choose an image smaller than 3 MB');
 const m=dataURL.match(/^data:image\/(png|jpeg|webp);base64,([A-Za-z0-9+/]+={0,2})$/);check(m,'Use a JPEG, PNG or WebP image');
 const bytes=Buffer.from(m[2],'base64');check(bytes.length<=3000000&&bytes.toString('base64')===m[2],'Invalid image encoding');
 const input=sharp(bytes,{limitInputPixels:16000000,failOn:'warning',animated:false});const meta=await input.metadata();
 check(['png','jpeg','webp'].includes(meta.format)&&meta.format===m[1]&&meta.width>=128&&meta.height>=128&&meta.width<=4096&&meta.height<=4096&&(!meta.pages||meta.pages===1),'Use one still image, 128–4096 pixels per side');
 // Decode and re-encode: metadata is removed by default. Bound provider input.
 const normalized=await input.rotate().resize({width:1536,height:1536,fit:'inside',withoutEnlargement:true}).jpeg({quality:85}).toBuffer();
 return {dataURL:'data:image/jpeg;base64,'+normalized.toString('base64'),bytes:normalized.length,width:meta.width,height:meta.height};
}
const tags=new Set(['svg','g','path','line','polyline','polygon','circle','ellipse','rect','title','desc']);
const attrs=new Set(['xmlns','width','height','viewBox','fill','fill-rule','stroke','stroke-width','stroke-linecap','stroke-linejoin','stroke-miterlimit','stroke-dasharray','stroke-dashoffset','stroke-opacity','fill-opacity','opacity','d','points','x','y','x1','x2','y1','y2','cx','cy','r','rx','ry','transform','id','preserveAspectRatio','version']);
export function safePortraitSVG(text){
 check(typeof text==='string'&&Buffer.byteLength(text)<=2000000&&!/<!DOCTYPE|<!ENTITY|<\?xml-stylesheet/i.test(text),'Invalid SVG document');
 const doc=new DOMParser({onError:()=>{throw Error('Invalid SVG XML')}}).parseFromString(text,'image/svg+xml');
 check(doc.documentElement?.nodeName==='svg'&&doc.documentElement.namespaceURI==='http://www.w3.org/2000/svg','Expected SVG artwork');
 let count=0,paths=0,commands=0;
 function visit(node,depth=0){
  check(++count<=20000&&depth<=32,'SVG complexity limit exceeded');
  if(node.nodeType===1){check(tags.has(node.nodeName)&&node.namespaceURI==='http://www.w3.org/2000/svg','SVG active or unsupported element refused');
   if(['path','polyline','polygon'].includes(node.nodeName))paths++;
   for(let i=0;i<node.attributes.length;i++){const a=node.attributes.item(i);check(attrs.has(a.name)&&a.value.length<=(a.name==='d'?2000000:100000)&&!/url\s*\(|javascript:|data:|https?:|[\u0000-\u0008]/i.test(a.name==='xmlns'?'':a.value),'SVG active attribute or external resource refused');
    if(a.name==='d'){commands+=(a.value.match(/[a-df-z]/gi)||[]).length;check(commands<=50000,'SVG path complexity limit exceeded');}
   }
  }else check([3,4,7,8,9].includes(node.nodeType),'Invalid SVG node');
  if(node.nodeType===7)check(node.target==='xml','SVG processing instruction refused');
  for(let child=node.firstChild;child;child=child.nextSibling)visit(child,depth+1);
 }
 visit(doc);check(paths>0,'SVG contains no portrait paths');return new XMLSerializer().serializeToString(doc.documentElement);
}
