import test from 'node:test';
import assert from 'node:assert/strict';
import sharp from 'sharp';
import {externalRegistry,pinExternal,validateFortune,externalToken} from '../smart/external-policy.mjs';
import {portraitInput,safePortraitSVG} from '../smart/media.mjs';
const s=externalRegistry.fortune,url=s.url+'?topic=work';
const terms=()=>({x402Version:2,resource:{url},accepts:[{scheme:'exact',network:'stellar:testnet',asset:externalToken,amount:s.amount,payTo:s.payTo,maxTimeoutSeconds:60,extra:{areFeesSponsored:true}}]});
test('external registry binds exact Testnet price, asset, destination and resource',()=>{
 assert.equal(pinExternal(terms(),'fortune',url).amount,'100000');
 for(const [field,value] of [['network','stellar:pubnet'],['asset','unapproved'],['payTo','changed'],['amount','100001'],['scheme','upto'],['maxTimeoutSeconds',301]]){const t=terms();t.accepts[0][field]=value;assert.throws(()=>pinExternal(t,'fortune',url));}
 for(const version of [1,3]){const t=terms();t.x402Version=version;assert.throws(()=>pinExternal(t,'fortune',url));}
 const t=terms();t.resource.url='https://127.0.0.1/fortune';assert.throws(()=>pinExternal(t,'fortune',url));assert.throws(()=>pinExternal(terms(),'unknown',url));
});
test('fortune delivery requires useful provider text and six distinct valid lucky numbers',()=>{
 const valid={fortune:'Something kind awaits you today.',luckyNumbers:[1,2,3,4,5,6]};assert.deepEqual(validateFortune(valid),valid);
 for(const data of [{},{...valid,fortune:''},{...valid,luckyNumbers:[1,1,2,3,4,5]},{...valid,luckyNumbers:[0,2,3,4,5,6]}])assert.throws(()=>validateFortune(data));
});
test('portrait upload decodes a bounded still image and strips metadata',async()=>{
 const png=await sharp({create:{width:128,height:128,channels:3,background:'#eeddaa'}}).png().toBuffer();
 const result=await portraitInput('data:image/png;base64,'+png.toString('base64'));assert(result.dataURL.startsWith('data:image/jpeg;base64,'));
 const meta=await sharp(Buffer.from(result.dataURL.split(',')[1],'base64')).metadata();assert.equal(meta.exif,undefined);assert.equal(meta.format,'jpeg');
 for(const data of ['data:image/svg+xml;base64,PHN2Zy8+','data:image/png;base64,YmFk','https://private.example/photo.jpg'])await assert.rejects(portraitInput(data));
});
test('portrait SVG accepts passive geometry and refuses active or external content',()=>{
 const svg='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100"><path fill="#000" d="M1 1L10 10Z"/></svg>';assert(safePortraitSVG(svg).includes('<path'));
 for(const bad of ['<script>alert(1)</script>','<foreignObject/>','<image href="https://example.com/a.png"/>','<use href="#a"/>','<style>path{fill:red}</style>'])assert.throws(()=>safePortraitSVG(svg.replace('<path fill="#000" d="M1 1L10 10Z"/>',bad)));
 for(const attr of ['onload="alert(1)"','style="fill:url(https://example.com/x)"','fill="url(https://example.com/x)"'])assert.throws(()=>safePortraitSVG(svg.replace('fill="#000"',attr)));
 assert.throws(()=>safePortraitSVG('<!DOCTYPE svg [<!ENTITY a SYSTEM "file:///etc/passwd">]>'+svg));
 assert.throws(()=>safePortraitSVG(svg.replace('M1 1L10 10Z','M0 0'+'L1 1'.repeat(50001))),/complexity/);
});
