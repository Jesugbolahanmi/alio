// Display only. Never use these strings to build, sign or verify a payment.
const SCALE=10000000n,CENT=100000n;
function units(value){
 if(typeof value!=='string'||!/^\d+(?:\.\d{1,7})?$/.test(value))throw Error('Invalid display amount');
 const [whole,fraction='']=value.split('.');return BigInt(whole)*SCALE+BigInt(fraction.padEnd(7,'0'));
}
const grouped=s=>s.replace(/\B(?=(\d{3})+(?!\d))/g,',');
export function exactAmount(value,{group=false,minFraction=0}={}){
 const n=units(value),whole=(n/SCALE).toString();
 const fraction=(n%SCALE).toString().padStart(7,'0').replace(/0+$/,'').padEnd(n%SCALE?minFraction:0,'0');
 return (group?grouped(whole):whole)+(fraction?'.'+fraction:'');
}
export function formatUSDC(value,{cents=false,testnet=true,approximate=false}={}){
 const n=units(value),label=testnet?'test USDC':'USDC';
 if(cents&&n>0n&&n<SCALE&&n%CENT===0n)return (n/CENT).toString()+'¢';
 if(approximate&&n%CENT&&n>=CENT/2n){const rounded=(n+CENT/2n)/CENT;return '≈ '+grouped((rounded/100n).toString())+'.'+(rounded%100n).toString().padStart(2,'0')+' '+label;}
 return exactAmount(value,{group:true,minFraction:2})+' '+label;
}
export function formatAsset(value,code){return exactAmount(value,{group:true})+' '+code;}
export function formatBalance(value,code){
 const n=units(value);
 if(n===0n)return '0 '+code;
 const rounded=(n+CENT/2n)/CENT;
 if(rounded===0n)return '<0.01 '+code;
 const whole=grouped((rounded/100n).toString()),fraction=(rounded%100n).toString().padStart(2,'0').replace(/0+$/,'');
 return (n%CENT?'≈ ':'')+whole+(fraction?'.'+fraction:'')+' '+code;
}
