// All shared-storage mutations must be serialized across tabs.
const prefix='alio.demoCheckout.';
const key=(wallet,amount,settlement)=>prefix+wallet+'.'+settlement+'.'+amount;
export function withDemoLock(locks,fn){
 if(!locks?.request)throw Error('This browser cannot safely coordinate checkout tabs. Use a browser with Web Locks support.');
 return locks.request('alio.demoCheckout',fn);
}
export function pendingDemo(storage,wallet,amount,settlement,uuid){
 const k=key(wallet,amount,settlement),raw=storage.getItem(k);
 if(raw){const row=JSON.parse(raw);if(!/^[a-f0-9-]{36}$/.test(row.id))throw Error('Saved checkout request is invalid. Contact support before starting again.');return row.id}
 const id=uuid();storage.setItem(k,JSON.stringify({id}));return id;
}
export function recordDemoCheckout(storage,wallet,amount,settlement,id,checkoutURL){
 const k=key(wallet,amount,settlement),row=JSON.parse(storage.getItem(k)||'null');
 if(!row||row.id!==id)throw Error('Saved checkout request changed. Retry to recover it.');
 const match=/^\/pay\/([a-f0-9-]{36})#[a-f0-9]{64}$/.exec(checkoutURL);
 if(!match)throw Error('Invalid checkout response. Retry to recover your request.');
 row.checkoutId=match[1];storage.setItem(k,JSON.stringify(row));
}
export function completeDemoRecovery(storage,checkoutId){
 for(let i=storage.length-1;i>=0;i--){const k=storage.key(i);if(!k?.startsWith(prefix))continue;
  const row=JSON.parse(storage.getItem(k));if(row?.checkoutId===checkoutId){row.complete=true;storage.setItem(k,JSON.stringify(row))}
 }
}
export function demoCompleted(storage,wallet,amount,settlement){return JSON.parse(storage.getItem(key(wallet,amount,settlement))||'null')?.complete===true}
export function startAnotherDemo(storage,wallet,amount,settlement){
 if(!demoCompleted(storage,wallet,amount,settlement))throw Error('Check the existing checkout before starting another.');
 storage.removeItem(key(wallet,amount,settlement));
}
