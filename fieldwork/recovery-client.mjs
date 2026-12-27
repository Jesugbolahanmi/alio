import * as Freighter from '/freighter.mjs';
const result=document.querySelector('#recovery-result');
async function request(path,body){const r=await fetch(path,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});const data=await r.json();if(!r.ok)throw Error(data.error||'Recovery could not be verified.');return data}
document.querySelector('#wallet-recovery')?.addEventListener('submit',async e=>{
 e.preventDefault();const button=e.currentTarget.querySelector('button');button.disabled=true;
 try{
  result.textContent='Connect the original paying wallet on Stellar Testnet.';
  const access=await Freighter.requestAccess();if(access.error||!access.address)throw Error('Wallet connection was cancelled or unavailable. Install Freighter/Varial or use your private recovery code.');
  const network=await Freighter.getNetworkDetails();if(network.error||network.networkPassphrase!=='Test SDF Network ; September 2015')throw Error('Switch your wallet to Stellar Testnet, then try again.');
  const fields=Object.fromEntries(new FormData(e.currentTarget));const challenge=await request('/recover/challenge',{...fields,wallet:access.address});
  result.textContent='Review the Fieldwork recovery message in your wallet. This does not authorize a payment.';
  const signed=await Freighter.signMessage(challenge.message,{networkPassphrase:'Test SDF Network ; September 2015',address:access.address});
  if(signed.error||!signed.signedMessage||signed.signerAddress!==access.address)throw Error('Wallet verification was cancelled or refused. No payment was requested.');
  const signature=typeof signed.signedMessage==='string'?signed.signedMessage:btoa(String.fromCharCode(...signed.signedMessage));
  const recovered=await request('/recover/wallet',{id:challenge.id,signature});location.assign(recovered.location);
 }catch(error){result.textContent=error.message}finally{button.disabled=false}
});
if(document.querySelector('[data-poll-order]')){
 let count=0;const progress=document.querySelector('#status-progress');
 async function poll(){
  if(document.hidden||count>=5){progress.textContent='Automatic checks paused. Use Refresh status to check this same payment again.';return}
  count++;progress.textContent=`Checking the existing payment (${count}/5)…`;
  try{const r=await fetch('/order/status',{cache:'no-store'});if(!r.ok)throw Error();const data=await r.json();if(data.terminal){location.replace('/order');return}}
  catch{progress.textContent='Status is temporarily unavailable. Use Refresh status shortly; do not pay again.';return}
  if(count<5)setTimeout(poll,6000);else progress.textContent='Still checking. Use Refresh status later. Do not make another payment.';
 }
 setTimeout(poll,6000);
}
