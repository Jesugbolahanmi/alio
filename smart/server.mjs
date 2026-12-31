import { readState, writeState, locked, transaction, durable } from './storage.mjs';
import { challenge, authenticate } from './auth.mjs';
import { available } from './planner.mjs';
import { discover, policy, NATIVE, USDC } from '../payment/assets.mjs';
import { sandboxSelection } from './routing.mjs';
import { sponsorPayment, verifySettlement } from '../payment/engine.mjs';
import { merchantHTTP } from '../payment/http.mjs';
import { checkoutIntent, publicIntent, quoteIntent, submitIntent, reconcileIntent, createIntent, acknowledgeFulfilment } from '../payment/intents.mjs';
import { customerPayments, customerPayment, reconcileCustomerPayment } from '../payment/customer.mjs';
import {preparationEnabled,quotePreparation,submitPreparation,reconcilePreparation} from './judge-preparation.mjs';
import {preparationPending} from './judge-preparation-core.mjs';
import {preparationSession} from './preparation-session.mjs';
import { fulfilGift } from './fulfilment.mjs';
import { issueDownload, consumeDownload } from './downloads.mjs';
import { settledFulfilment } from './entitlements.mjs';
import {setupFortune,fundExternal,externalCapabilities,prepareExternal,payExternal,externalOrders} from './external.mjs';
import {dispatchOutbox} from '../payment/outbox.mjs';
import { reserveSponsorship } from '../payment/sponsorship.mjs';
import {settledStorePrice} from './pricing.mjs';
import { account, host, get } from '../network.mjs';
import {issue,render} from "./access.mjs";
import { reloadly } from "./reloadly.mjs";
import { grant, lookup } from "./market.mjs";
const vendor = reloadly();
let offers = [];
// Single local operator. No production endpoints.
import { club, prepareX, payX, reconcileX } from "./x402.mjs";
import { reconcile } from "./reconcile.mjs";
import { createServer } from "node:http";
import { randomUUID } from 'node:crypto';
import { readFileSync, existsSync, readdirSync } from "node:fs";
import { StrKey, TransactionBuilder, Networks } from "@stellar/stellar-sdk";
import { market, marketIdentity, verifyMarket, welcome } from "./market.mjs";
import { load, save, hash, submit, txId } from "../network.mjs";
import { catalogue } from "../checkout.mjs";
import {
  amounts,
  quote,
  attach,
  preflight,
  verify,
  inventory,
} from "./engine.mjs";
import { reviewSetup, requireThat } from "./review.mjs";
const port = Number(process.env.PORT || 4319),
  origin = (process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_URL?'https://'+process.env.VERCEL_URL:process.env.ALIO_ORIGIN) || "http://127.0.0.1:" + port,
  dir = ".alio-market";
if(process.env.VERCEL_ENV==='preview')process.env.ALIO_ORIGIN=origin;
const files = new Map([
  ['/ui.css','smart/ui.css'],
  ['/demo','smart/judge.html'],
  ['/judge','smart/judge.html'],
  ['/judge.css','smart/judge.css'],
  ['/judge-app.mjs','smart/judge-app.mjs'],
  ['/judge-core.mjs','smart/judge-core.mjs'],
  ['/judge-preparation-core.mjs','smart/judge-preparation-core.mjs'],
  ['/judge-preparation-ui.mjs','smart/judge-preparation-ui.mjs'],
  ['/judge-proofs.mjs','smart/judge-proofs.mjs'],
  ['/cobalt.css','smart/cobalt.css'],
  ['/ambient.mjs','smart/ambient.mjs'],
  ['/checkout-demo.mjs','smart/checkout-demo.mjs'],
  ['/assets/alio-cobalt.webp','smart/assets/alio-cobalt.webp'],
  ['/assets/alio-cobalt-small.webp','smart/assets/alio-cobalt-small.webp'],
  ['/favicon.svg','smart/favicon.svg'],
  ['/favicon.ico','smart/favicon.ico'],
  ['/apple-touch-icon.png','smart/apple-touch-icon.png'],
  ['/amounts.mjs','smart/amounts.mjs'],
  ['/pricing.mjs','smart/pricing.mjs'],
  ['/fortune-setup.mjs','smart/fortune-setup.mjs'],
  ["/covers.png", "smart/covers.png"],
  ["/", "smart/index.html"],
  ["/checkout", "smart/index.html"],
  ["/checkout-app.mjs", "smart/checkout-app.mjs"],
  ["/xreview.mjs", "smart/xreview.mjs"],
  ["/app.mjs", "smart/app.mjs"],
  ['/services-ui.mjs','smart/services-ui.mjs'],
  ['/external-policy.mjs','smart/external-policy.mjs'],
  ['/delivery.mjs','smart/delivery.mjs'],
  ["/freighter.mjs", "smart/freighter.mjs"],
  ["/planner.mjs", "smart/planner.mjs"],
  ["/review.mjs", "smart/review.mjs"],
  ["/payment/review.mjs", "payment/review.mjs"],
  ["/smart/planner.mjs", "smart/planner.mjs"],
  ["/sdk.js", "node_modules/@stellar/stellar-sdk/dist/stellar-sdk.min.js"],
]);
files.set('/styles.css','smart/styles.css');
files.set('/platform.css','smart/platform.css');
files.set('/platform.mjs','smart/platform.mjs');
files.set('/demo-recovery.mjs','smart/demo-recovery.mjs');
files.set('/routing.mjs','smart/routing.mjs');
for(const path of ['/store','/services','/gift-cards','/merchants','/developers','/activity','/help'])files.set(path,'smart/index.html');
for (const name of readdirSync('smart/assets')) if (/^[a-zA-Z0-9.-]+\.png$/.test(name)) files.set('/assets/'+name,'smart/assets/'+name);
for (const family of ['inter','space-grotesk']) for (const name of readdirSync('node_modules/@fontsource/'+family+'/files')) if (name.endsWith('.woff2')) files.set('/fonts/'+name,'node_modules/@fontsource/'+family+'/files/'+name);
if ((process.env.VERCEL || process.env.NODE_ENV === 'production') && (!durable || !/^[a-f0-9]{64}$/i.test(process.env.ALIO_STORAGE_KEY||'') || !origin.startsWith('https://'))) throw Error('Hosted mode requires PostgreSQL, an encryption key and ALIO_ORIGIN with HTTPS.');
let session;
function summary(state) {
  const { pub, status, b, active, orders, reason } = state;
  return {
    pub,
    mode: state.mode || "demo",
    status,
    b,
    reason,
    grant: state.grant,
    cards: [...new Map([...Object.values(state.vendor || {}).map((j) => j.card),...orders.filter(x=>x.o.card).map(x=>x.o.card)].map(c=>[c.sku,c])).values()],
    pendingService: state.apiPending && {
      kind: state.apiPending.kind,
      hash: state.apiPending.hash,
    },
    services: (state.services || []).map(({ hash, kind, data }) => ({
      hash,
      kind,
      data,
    })),
    active: active && { hash: active.hash, sku: active.o?.sku, submitted:Boolean(active.signed) },
    orders: orders.map((order) => {const {o,r}=order;return ({
      sku: o.sku,
      amount: settledStorePrice(o),
      card: o.card,
      hash: o.outer,
      fee: r.fee_charged,
      spent: amounts(o, r),
      status:'SETTLED',
      fulfilment: settledFulfilment(order,state.vendor),
      paymentId:o.id,
      ledger:r.ledger,
    })}),
  };
}
async function api({ action, b, token, sku, limit, id, signature, preferences, checkoutToken, signedXdr, downloadToken, ...extra }, res) {
  if(action==='quote')requireThat(!['price','amount','total','unit'].some(k=>Object.hasOwn(extra,k)),'Store price is determined by the product SKU');
  if(action==='checkoutInfo'){
    const intent=await checkoutIntent(id,checkoutToken);
    return async()=>publicIntent(await reconcileIntent(intent));
  }
  requireThat(
    typeof token === "string" &&
      /^[0-9a-f]{64}$/.test(token) &&
      StrKey.isValidEd25519PublicKey(b),
    "Missing local wallet",
  );
  const rateFile=dir+'/rate-'+b+'.json';const rate=await readState(rateFile)||{start:Date.now(),count:0};
  if(Date.now()-rate.start>60000){rate.start=Date.now();rate.count=0}requireThat(rate.count++<120,'Too many requests. Wait a minute.');await writeState(rateFile,rate);
  const file = dir + "/" + b + ".json";
  let st = await readState(file);
  if(action==='challenge')return challenge(b,token);
  if(action==='connect'){
    await authenticate(b,token,id,signature);
    const a=await lookup('/accounts/'+b);
    requireThat(a?.account_id===b,'Your wallet is not activated on Stellar Testnet yet. Fund it using the free Stellar Testnet faucet, then connect again. No real funds are needed.');
    session ??= await market(dir);
    st ??= {pub:session.pub,status:'ready',b,orders:[],mode:'external'};
    requireThat(st.mode==='external','Use the original browser for this disposable wallet.');
    st.owner=hash(token);st.sessionExpires=Date.now()+12*60*60*1000;await writeState(file,st);return summary(st);
  }
  if (st)
    requireThat(
      st.owner === hash(token),
      "This browser does not own that session.",
    );
  if(st?.mode==='external')requireThat(st.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
  if(['judgePreparationStatus','judgePreparationQuote','judgePreparationSubmit','judgePreparationCancel'].includes(action)){
    requireThat(st,'Connect a disposable wallet first');
    const recovering=action==='judgePreparationStatus'&&Boolean(st.preparation);
    if(action==='judgePreparationStatus'&&!preparationEnabled()&&!recovering)return {enabled:false,status:'NONE'};
    if(action==='judgePreparationStatus'&&st.mode==='external')return {enabled:false,status:'NONE'};
    requireThat(st.mode!=='external','Use a disposable browser wallet for Judge preparation');
    if(action==='judgePreparationCancel'){
      requireThat(st.preparation?.quote.id===id&&st.preparation.status==='QUOTED'&&!st.preparation.signed,'Check the existing preparation before cancelling');
      st.preparation.status='CANCELLED';await writeState(file,st);return {enabled:preparationEnabled(),status:'CANCELLED'};
    }
    requireThat(preparationEnabled()||recovering,'Judge preparation is not enabled with safe persistent storage on this instance');
    const validate=async(current,next)=>{
      requireThat(current.owner===hash(token),'Wallet session changed. Reconnect.');
      if(!current.preparation?.signed&&['QUOTED','SUBMITTED'].includes(next.preparation?.status)){
        requireThat(current.status==='ready'&&!current.active?.signed&&!current.apiPending,'Resolve the existing payment before preparing assets');
        requireThat(!(await customerPayments(current,b)).some(i=>['SUBMITTED','RECOVERY_REQUIRED'].includes(i.status)),'Resolve the existing checkout before preparing assets');
      }
    };
    return async()=>preparationSession(st,{locked,read:()=>readState(file),write:value=>writeState(file,value),validate},async(current,persist)=>({enabled:preparationEnabled(),...await (
      action==='judgePreparationStatus'?reconcilePreparation(current,persist):
      action==='judgePreparationQuote'?quotePreparation(current,extra.cap,persist):submitPreparation(current,id,signedXdr,persist)
    )}));
  }
  if(preparationPending(st?.preparation)&&['setup','sign','quote','demoCheckout','checkoutQuote','checkoutSubmit','xquote','xpay'].includes(action))throw Error('Check the existing EURC preparation on Judge Demo before approving another transaction');
  if(action==='disconnect'){
    requireThat(st,'No connected session');
    if(st.mode==='external'){st.sessionExpires=0;await writeState(file,st)}
    return {status:'new',orders:[]};
  }
  if(action==='activity'){
    requireThat(st,'Connect a wallet first');
    return {payments:await customerPayments(st,b)};
  }
  if(action==='paymentDetails'||action==='checkoutResource'){
    requireThat(st,'Connect a wallet first');
    const storeOrder=st.orders.find(x=>x.o.id===id||x.o.outer===id);
    if(action==='paymentDetails'&&storeOrder){
      const {o,r}=storeOrder;verify(o,r);
      const fulfilment=settledFulfilment(storeOrder,st.vendor);
      const proof=o.payment?verifySettlement({...o.payment,outer:o.outer},r):{network:'testnet',verified:true,settled:true,hash:o.outer,ledger:r.ledger,fee:r.fee_charged,spent:amounts(o,r),at:r.created_at};
      return {id:o.id||o.outer,kind:'store',sku:o.sku,merchantName:'Alio Store',merchant:o.pub.v,description:catalogue.find(p=>p.sku===o.sku)?.title||o.card?.title||o.sku,amount:settledStorePrice(o),settlement:{code:'USDC'},status:'SETTLED',fulfilment:fulfilment||'ready',createdAt:r.created_at,orderReference:o.sku,proof};
    }
    const intent=await customerPayment(st,b,id);
    const authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
    return async()=>reconcileCustomerPayment(intent,{buyer:b,id,readSession:()=>readState(file),
      authorize:async current=>{
        requireThat(current&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed. Reconnect to check this payment.');
        if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
      },
      finish:async current=>{
        if(action==='paymentDetails')return publicIntent(current);
        requireThat(current.merchantId==='alio-sandbox'&&current.status==='SETTLED'&&current.proof,'This resource requires a verified sandbox payment');
        await acknowledgeFulfilment(current,'sandbox-resource-v1');
        return {filename:'alio-checkout-field-guide.txt',content:'ALIO CHECKOUT FIELD GUIDE\n\nYour payment was independently verified on Stellar Testnet.\n\n1. Discover approved spendable assets.\n2. Review an executable quote and maximum spending.\n3. Approve one atomic payment.\n4. Verify exact merchant settlement before delivering.\n5. Reconcile uncertain payments without charging again.\n\nThis is a controlled Alio demonstration resource. Testnet assets have no cash value.\nPayment: '+current.id+'\nTransaction: '+current.proof.hash+'\n'};
      }});
  }
  if(action==='demoCheckout'){
    requireThat(st&&st.status==='ready'&&!st.active?.signed&&!st.apiPending,'Connect a wallet and resolve pending payments first');
    const choice=sandboxSelection({amount:limit,settlement:extra.settlement});
    requireThat(choice&&/^[a-f0-9-]{36}$/.test(id),'Choose an allowed sandbox asset and amount');
    const identity=await marketIdentity(dir),authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
    // Fixed server-side identity and receiving account. Distinct description binds the currency to the idempotency request without invalidating historic USDC keys.
    const settlement=choice.settlement==='XLM'?NATIVE:USDC;
    const description='Alio Checkout field guide · controlled Testnet demonstration'+(choice.settlement==='XLM'?' · XLM settlement':'');
    return async()=>{
      await verifyMarket(identity);
      return locked(async()=>{
        const current=await readState(file),latest=await marketIdentity(dir);
        requireThat(current&&current.status==='ready'&&!current.active?.signed&&!current.apiPending&&!preparationPending(current.preparation)&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed or has a pending payment. Reconnect and check its status.');
        if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
        requireThat(JSON.stringify(latest.pub)===JSON.stringify(identity.pub),'Merchant configuration changed. Retry checkout.');
        const result=await createIntent({id:'alio-sandbox',name:'Alio Sandbox Studio',destination:identity.pub.v,settlement},{amount:choice.amount,orderReference:'sandbox-'+id,description,idempotencyKey:b+':'+id});
        return {checkoutURL:'/pay/'+result.intent.id+'#'+result.checkoutToken};
      });
    };
  }
  if(action==='checkoutQuote'||action==='checkoutSubmit'){
    requireThat(st&&st.status==='ready'&&!st.active?.signed&&!st.apiPending,'Connect a wallet and resolve pending payments first.');
    const intent=await checkoutIntent(id,checkoutToken),identity=await marketIdentity(dir);
    const authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
    if(action==='checkoutSubmit')requireThat(intent.quote?.buyer===b,'This wallet did not approve the checkout quote');
    const validate=async()=>{
      const current=await readState(file),latest=await marketIdentity(dir);
      requireThat(current&&current.status==='ready'&&!current.active?.signed&&!current.apiPending&&!preparationPending(current.preparation)&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed or has a pending payment. Reconnect and check its status.');
      if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
      requireThat(JSON.stringify(identity.pub)===JSON.stringify(latest.pub),'Merchant configuration changed. Retry checkout.');
      await checkoutIntent(id,checkoutToken);
      if(action==='checkoutQuote'){current.paymentIds=[...new Set([...(current.paymentIds||[]),intent.id])];await writeState(file,current)}
    };
    return async()=>{
      await verifyMarket(identity);
      if(action==='checkoutQuote')return quoteIntent(intent,b,identity,preferences,validate);
      return publicIntent(await submitIntent(intent,signedXdr,identity,undefined,validate));
    };
  }
  if(action==='balances'){
    requireThat(st,'Connect a wallet first.');
    const authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
    return async()=>{
      const [a,ls]=await Promise.all([account(b),get(host+'/ledgers?order=desc&limit=1')]);
      return locked(async()=>{
        const current=await readState(file);
        requireThat(current&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed. Reconnect to check balances.');
        if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
        const l=ls._embedded.records[0];requireThat(Math.abs(Date.now()-Date.parse(l.closed_at))<45000,'Network data is stale');
        const rows=discover(a,l.base_reserve_in_stroops,policy()).filter(r=>policy().some(p=>(p.type==='native'?'native':p.type+':'+p.code+':'+p.issuer)===(r.asset.type==='native'?'native':r.asset.type+':'+r.asset.code+':'+r.asset.issuer)));
        return {discovered:rows,mode:current.mode||'demo'};
      });
    };
  }
  if(action==="pass"||action==="rotatePass")return issue(dir,st,action==="rotatePass");
  if (action === "reveal") {
    await fulfilGift(st,file,sku,vendor);
    const p = st?.orders.find((x) => x.o.card && x.o.sku === sku),
      j = st?.vendor?.[sku];
    requireThat(
      p &&
        j?.status === "ready" &&
        j.card.digest === p.o.digest &&
        j.forHash === p.o.outer,
      "No paid card",
    );
    verify(p.o, p.r);
    return { number: j.number, pin: j.pin, transactionId: j.id };
  }
  if(action==='downloadTicket')return issueDownload(st,token,sku);
  if (action === "download") {
    const data = await consumeDownload(st,token,sku,downloadToken);
    st.downloadHistory=[...(st.downloadHistory||[]),{sku,at:new Date().toISOString()}].slice(-100);
    await writeState(file,st);
    res.writeHead(200, {
      "Content-Type": "application/zip",
      "Content-Disposition": 'attachment; filename="' + sku + '.zip"',
      "Cache-Control": "private, no-store, max-age=0",
    });
    res.end(data);
    return;
  }
  if (!st && action === "status") return { status: "new", orders: [] };
  if (!st) {
    requireThat(action === "setup");
    session ??= await market(dir);
    st = { owner: hash(token), pub: session.pub, status: "new", b, orders: [] };
  }
  if (action === "status") {
    const authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
    const authorize=async current=>{
      requireThat(current&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed. Reconnect to check its status.');
      if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
    };
    return async()=>{
      if(st.apiPending)try{await reconcileX(st,file,authorize)}catch{}
      if(st.grant?.pending){
        const r=await lookup('/transactions/'+st.grant.hash);
        if(r?.hash===st.grant.hash&&r.successful)await locked(async()=>{
          const current=await readState(file);await authorize(current);
          if(JSON.stringify(current.grant)===JSON.stringify(st.grant)){current.grant.pending=false;await writeState(file,current)}
        });
      }
      if(st.active?.signed)await reconcile(st,file,authorize);
      return locked(async()=>{const current=await readState(file);await authorize(current);return summary(current)});
    };
  }
  if (st.active?.signed) return summary(st);
  if(action==='grant')throw Error('Treasury funding is retired. Use the official Testnet faucet.');
  if (action === "xquote" || action === "xpay") {
    requireThat(!process.env.VERCEL,"x402 requires the persistent Node server in this build. No payment was sent.");
    requireThat(
      st.status === "ready" && !st.apiPending,
      "Check the previous API payment first.",
    );
    if (action === "xquote") {
      session ??= await market(dir);
      st.active = null;
      await writeState(file, st);
      return prepareX(st, sku);
    }
    requireThat(!st.active, "Review the service again.");
    await payX(st, file, id, signature);
    return summary(st);
  }
  if (action === "setup") {
    requireThat(st.status === "new", "Wallet already initialized.");
    session ??= await market(dir);
    const tx = await welcome(session, b);
    st.active = { hash: txId(tx), xdr: tx.toXDR() };
    await writeState(file, st);
    return { pub: st.pub, xdr: tx.toXDR(), id: txId(tx) };
  }
  if (action === "quote") {
    requireThat(
      st.status === "ready" && !st.orders.some((e) => e.o.sku === sku),
      "Open the existing order instead.",
    );
    const snapshot=JSON.stringify(st),cachedOffers=offers;
    return async()=>{
      let card,listed;
      if (typeof sku === "string" && sku.startsWith("gift-")) {
        if(!cachedOffers.length&&vendor.enabled)listed=await vendor.list();
        card = st.vendor?.[sku]?.card || (listed||cachedOffers).find((o) => o.sku === sku);
        requireThat(vendor.enabled && card,"Connect Reloadly and reload the gift cards first.");
        if (!st.vendor?.[sku]) await vendor.match(card);
      }
      const o = await quote(st.pub, b, sku, limit, card, preferences, st.mode||'demo');
      return locked(async()=>{
        const current=await readState(file);
        requireThat(current&&JSON.stringify(current)===snapshot&&current.owner===hash(token),'Wallet session changed. Request a fresh quote.');
        if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
        requireThat(Number(o.expires)>Date.now()/1000+3,'Quote expired. Request a fresh quote.');
        if(listed)offers=listed;
        current.active = { hash: o.hash, xdr: o.xdr, o };
        current.reason = null;
        await writeState(file, current);
        return o;
      });
    };
  }
  requireThat(
    action === "sign" && st.active?.hash === id,
    "Request a fresh quote.",
  );
  const snapshot=JSON.stringify(st), authority={owner:st.owner,mode:st.mode,expires:st.sessionExpires};
  const authorize=async current=>{
    requireThat(current&&current.owner===hash(token)&&current.owner===authority.owner&&current.mode===authority.mode&&current.sessionExpires===authority.expires,'Wallet session changed. Reconnect and check payment status.');
    if(current.mode==='external')requireThat(current.sessionExpires>Date.now(),'Wallet session expired. Reconnect to verify ownership.');
  };
  const identity=st.active.o?await marketIdentity(dir):null;
  return async()=>{
  let t = st.active, tx = attach(t.xdr, b, signature);
  requireThat(
    Number(tx.timeBounds.maxTime) > Date.now() / 1000 + 3,
    "Quote expired. Request a fresh quote.",
  );
  if (t.o) {
    inventory(t.o);
    await preflight(t.o);
    await verifyMarket(identity);
    requireThat(identity.pub.s === st.pub.s);
    if (t.o.card) {
      // Recheck catalogue before payment; do not place a supplier order yet.
      await vendor.match(t.o.card);
    }
    tx = t.o.payment ? sponsorPayment(t.o.payment,tx.toXDR(),identity.sponsor) : TransactionBuilder.buildFeeBumpTransaction(
      st.pub.s,
      "1000000",
      tx,
      Networks.TESTNET,
    );
    if(!t.o.payment)tx.sign(identity.sponsor);
    t.hash = t.o.outer = txId(tx);
  }
  if(!t.o)reviewSetup(tx,b,st.pub);
  const envelope=tx.toXDR();
  const claim=await transaction(async()=>{
    const current=await readState(file);await authorize(current);
    if(current.active?.signed){
      requireThat(current.active.xdr===t.xdr&&current.active.o?.hash===t.o?.hash,'Payment changed. Check its status.');
      return {state:current,send:false};
    }
    requireThat(JSON.stringify(current)===snapshot,'Wallet session changed. Request a fresh quote.');
    requireThat(Number((tx.innerTransaction||tx).timeBounds.maxTime)>Date.now()/1000+3,'Quote expired. Request a fresh quote.');
    if(identity){const latest=await marketIdentity(dir);requireThat(JSON.stringify(latest.pub)===JSON.stringify(identity.pub),'Merchant configuration changed. Retry.');await reserveSponsorship(st.pub.s,b,t.o.hash)}
    current.active=t;current.active.signed=envelope;current.status='pending';await writeState(file,current);
    return {state:current,send:true};
  });
  if(!claim.send){await reconcile(claim.state,file,authorize);return locked(async()=>{const current=await readState(file);await authorize(current);return summary(current)})}
  try {
    await submit(tx);
  } catch (e) {
    // Even after a timeout the submission could have reached a ledger.
    console.warn("Checking submitted hash", id, e.message);
  }
  await reconcile(claim.state, file,authorize);
  return locked(async()=>{const current=await readState(file);await authorize(current);return summary(current)});
  };
}
export async function handler(req, res) {
  const reply = (code, v) => {
    res.writeHead(code, { "Content-Type": "application/json" });
    res.end(JSON.stringify(v));
  };
  res.setHeader(
    "Content-Security-Policy",
    "default-src 'self'; img-src 'self' blob:; style-src 'self' 'unsafe-inline'; font-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'",
  );
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("Referrer-Policy", "no-referrer");
  if (req.headers.host !== new URL(origin).host) return reply(403, {});
  if(req.url==='/api/worker'){
    if(req.method!=='GET'||!process.env.CRON_SECRET||hash(req.headers.authorization||'')!==hash('Bearer '+process.env.CRON_SECRET))return reply(401,{});
    try{return reply(200,{deliveries:await dispatchOutbox({limit:10})})}catch{return reply(503,{error:'Delivery worker will retry later'})}
  }
  if(req.method==='GET'&&req.url==='/service-catalogue')return reply(200,{services:externalCapabilities()});
  if(req.url==='/api/external'){
    if(req.method!=='POST'||req.headers.origin!==origin||req.headers['content-type']!=='application/json')return reply(403,{});
    try{
      let raw='';for await(const part of req){raw+=part;if(Buffer.byteLength(raw)>4200000)return reply(413,{error:'External request is too large'})}
      const body=JSON.parse(raw);requireThat(['prepare','pay','orders','fund','setupFortune'].includes(body.action),'Unknown external action');
      const result=await ({setupFortune,fund:fundExternal,prepare:prepareExternal,pay:payExternal,orders:externalOrders})[body.action](body);
      res.setHeader('Cache-Control','private, no-store, max-age=0');return reply(200,result);
    }catch{return reply(409,{error:'External request could not be completed. Check the existing order before paying again.'})}
  }
  if(await merchantHTTP(req,res,origin))return;
  if(req.method==="POST"&&req.url==="/v1/qr"){
    if((req.headers.origin&&req.headers.origin!==origin)||req.headers['content-type']?.split(';')[0]!=='application/json')return reply(403,{});
    try{
      let data=Buffer.alloc(0);
      for await(const part of req){if(data.length+part.length>4096)return reply(413,{});data=Buffer.concat([data,part])}
      const r=await render(dir,req.headers.authorization,JSON.parse(data.toString()).text);
      if(r.status!==200)return reply(r.status,{error:r.error});
      res.writeHead(200,{'Content-Type':'image/svg+xml','X-Credits-Remaining':String(r.remaining)});return res.end(r.svg)
    }catch{return reply(400,{error:'Unable to process request'})}
  }
  if (req.method === "GET") {
    if(req.url==="/config"){
      let build={commit:'development',release:'2.1',engine:'executable-path-v2'};
      try{build=JSON.parse(readFileSync('smart/build-version.json','utf8'))}catch{}
      const services=externalCapabilities();
      return reply(200,{network:"testnet",x402:!process.env.VERCEL||services.some(s=>s.state==='AVAILABLE'),legacyX402:!process.env.VERCEL,externalServices:services,giftCards:vendor.enabled,storage:durable?"postgresql":"local",build});
    }
    if (req.url === "/gifts") {
      if (!vendor.enabled) return reply(200, { connected: false, offers: [] });
      try {
        offers = await vendor.list();
        return reply(200, { connected: true, offers, country: vendor.country });
      } catch {
        return reply(503, {
          error:
            "Could not load Reloadly sandbox products. Check test credentials and network.",
        });
      }
    }
    if (req.url === "/x402/club") {
      if (!session) return reply(503, {});
      try {
        return await club(req, res, session, reply);
      } catch {
        return reply(503, {});
      }
    }
    if (req.url === "/products") return reply(200, catalogue);
    const cleanPath=new URL(req.url,origin).pathname;
    const productRoute=cleanPath.match(/^\/store\/products\/([a-z0-9-]+)$/);
    const missingProduct=cleanPath.startsWith('/store/products/')&&(!productRoute||!catalogue.some(p=>p.sku===productRoute[1]));
    const f = missingProduct?'smart/index.html':/^\/pay\/[a-f0-9-]{36}$/.test(cleanPath)?'smart/checkout.html':/^\/(?:store\/products\/[a-z0-9-]+|services\/(?:fortune|portrait|orders\/[a-f0-9-]{36})|activity\/[a-f0-9-]{36}|receipt\/(?:[a-f0-9-]{36}|[a-f0-9]{64}))$/.test(cleanPath)?'smart/index.html':files.get(cleanPath);
    if (!f) return reply(404, {});
    res.writeHead(missingProduct?404:200, {
      "Content-Type": f.endsWith(".webp") ? "image/webp" : f.endsWith(".svg") ? "image/svg+xml" : f.endsWith(".ico") ? "image/x-icon" : f.endsWith(".css") ? "text/css; charset=utf-8" : f.endsWith(".woff2") ? "font/woff2" : f.endsWith(".png")
        ? "image/png"
        : f.endsWith(".html")
          ? "text/html; charset=utf-8"
          : "application/javascript; charset=utf-8",
    });
    return res.end(readFileSync(f));
  }
  if (
    req.method !== "POST" ||
    req.url !== "/api" ||
    req.headers.origin !== origin ||
    req.headers["content-type"] !== "application/json"
  )
    return reply(403, {});
  try {
    let text = "";
    for await (const chunk of req) {
      text += chunk;
      if (text.length > 4096) throw Error("Request too large");
    }
    const body=JSON.parse(text);
    const lockMeta={requestId:randomUUID(),action:typeof body.action==='string'&&/^[A-Za-z]{1,40}$/.test(body.action)?body.action:'invalid'};
    let result = await locked(()=>api(body, res),lockMeta);
    if(typeof result==='function')result=await result();
    if(body.action==='checkoutSubmit')try{await dispatchOutbox({limit:5})}catch{console.warn('Webhook delivery deferred');}
    if (!res.writableEnded) reply(200, result);
  } catch (e) {
    console.error("Request refused");
    reply(409, { error: e.message.slice(0, 220) });
  }
}
if(!process.env.VERCEL)createServer(handler).listen(port,"127.0.0.1",()=>console.log(origin+" | Alio · Testnet only"));
