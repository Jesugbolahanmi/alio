import {randomBytes} from 'node:crypto';
import {hash} from '../network.mjs';
import {verify} from './engine.mjs';
import {readState,writeState,locked} from './storage.mjs';
const denied=()=>{throw Error('Download access refused. Open your verified purchase and request a new download.')};
function entitled(state,session,sku,now){
 if(!state||!session||state.owner!==hash(session)||(state.mode==='external'&&!(state.sessionExpires>now)))return denied();
 const order=state.orders.find(x=>x.o.sku===sku&&!x.o.card&&x.o.b===state.b);
 if(!order)return denied();
 return {order,data:verify(order.o,order.r)};
}
const name=token=>'.alio-market/downloads/'+hash(token)+'.json';
// Tickets are one-use, short-lived and useless without the same wallet session.
// No ticket, session token or product bytes are put in a public URL.
export async function issueDownload(state,session,sku,now=Date.now()){
 const {order}=entitled(state,session,sku,now),token=randomBytes(32).toString('hex'),expires=now+60000;
 await writeState(name(token),{buyer:state.b,owner:state.owner,sku,order:order.o.outer,digest:order.o.digest,expires,used:false});
 return {token,expires};
}
export function consumeDownload(state,session,sku,token,now=Date.now()){
 return locked(()=>consumeTicket(state,session,sku,token,now));
}
async function consumeTicket(state,session,sku,token,now){
 if(!/^[a-f0-9]{64}$/.test(token||''))return denied();
 const {order,data}=entitled(state,session,sku,now),ticket=await readState(name(token));
 if(!ticket||ticket.used||ticket.expires<=now||ticket.buyer!==state.b||ticket.owner!==state.owner||ticket.sku!==sku||ticket.order!==order.o.outer||ticket.digest!==order.o.digest)return denied();
 await writeState(name(token),{...ticket,used:true,usedAt:now});
 return data;
}
