import * as Freighter from './freighter.mjs';
import { pin, inspect } from "./xreview.mjs";
import { review, reviewSetup, commitment, requireThat } from "./review.mjs";
import { fmt, raw } from "./planner.mjs";
import {exactAmount,formatUSDC,formatAsset,formatBalance} from './amounts.mjs';
import {productPrice} from './pricing.mjs';
import { routeFor, pathFor, walletContext as validateWalletContext } from './routing.mjs';
import { renderPlatform,disposePlatform } from './platform.mjs';
import {assetIcon} from './checkout-demo.mjs';
import {mountAmbient} from './ambient.mjs';
const ambient=mountAmbient();
import {deliveryStatus,paymentAvailabilityMessage} from './delivery.mjs';
import {renderServices,externalCall} from './services-ui.mjs';
const $ = (s) => document.querySelector(s),
  { Networks, StrKey, TransactionBuilder } = StellarSdk;
const value = exactAmount;
const hex = (buf) =>
  Array.from(new Uint8Array(buf), (v) => v.toString(16).padStart(2, "0")).join(
    "",
  );
const digest = async (x) =>
  new Uint8Array(await crypto.subtle.digest("SHA-256", x));
const decode = (x) => TransactionBuilder.fromXDR(x, Networks.TESTNET);
const msg = (s) => { s=paymentAvailabilityMessage(s); $("#status").textContent = s; $('#global-status').textContent = view==='home'||view==='store'||view==='detail'||view==='purchases'?s:''; };
const capabilitiesPromise=fetch('/config').then(r=>r.ok?r.json():{}).catch(()=>({}));
const products = await (async()=>{try{const r=await fetch('/products',{signal:AbortSignal.timeout(15000)});if(!r.ok)throw Error();return await r.json()}catch{document.querySelector('#boot-state').textContent='Alio could not load. Check your connection and refresh this page.';throw Error('Product catalogue unavailable')}})();
const capabilities=await capabilitiesPromise;
const legacyX402=capabilities.legacyX402??capabilities.x402;
let view = "home";
let purchasesFilter = 'all';
let paymentPreferences = { excluded: [] };
let tab = "books",
  giftList = [],
  giftInfo = "";
let wallet = null,
  savedDemo = null,
  state = { status: "new", orders: [] },
  working = false,
  limit = "0.40",
  timer;
const product = () => products.find((p) => p.sku === $("#sku").value);
let activeWalletContext=null,restoringStore=false;
function rememberStore(){if(view!=='store'||restoringStore)return;const data={search:$('#search').value,category:$('#category').value,sort:$('#sort').value,page:pageNo,scroll:scrollY};history.replaceState({...history.state,storeUI:data},'');try{sessionStorage.setItem('alio.ui.store',JSON.stringify(data))}catch{}}
function restoreStore(){let saved=history.state?.storeUI;try{saved??=JSON.parse(sessionStorage.getItem('alio.ui.store')||'null')}catch{}if(!saved)return null;$('#search').value=typeof saved.search==='string'?saved.search.slice(0,200):'';if([...$('#category').options].some(o=>o.value===saved.category))$('#category').value=saved.category;if(['featured','az','za'].includes(saved.sort))$('#sort').value=saved.sort;pageNo=Number.isInteger(saved.page)&&saved.page>=0&&saved.page<4?saved.page:0;return saved}
async function resumeWalletContext(){
 if(state.status!=='ready')return false;
 if(activeWalletContext?.kind==='demo'){history.pushState({checkoutAmount:activeWalletContext.amount,checkoutSettlement:activeWalletContext.settlement||'USDC'},'','/checkout');await route(true);return true}
 if(activeWalletContext?.kind==='return'&&['/demo','/judge'].includes(activeWalletContext.path)){location.assign(activeWalletContext.path);return true}
 if(activeWalletContext?.kind==='return'){history.pushState({},'',activeWalletContext.path);await route(true);return true}
 return false;
}
function walletChoices(body){
 textBlock(body,'Wallet setup never approves a purchase.');
 const freighter=textBlock(body,'','div');freighter.className='wallet-choice';freighter.append(button('Connect Freighter',connectFreighter));textBlock(freighter,'Use your existing Stellar Testnet wallet.','small');
 const demo=textBlock(body,'','div');demo.className='wallet-choice';demo.append(button('Create a test wallet',setup,true));textBlock(demo,'Try Alio with free Testnet XLM.','small');textBlock(demo,'Disposable keys stay in this browser. Clearing site data can remove access.','p');
 const details=textBlock(demo,'','details');textBlock(details,'Test wallet details','summary');textBlock(details,'Friendbot provides Testnet XLM. Setup adds official USDC/EURC trustlines, which do not fund token balances. No real funds are used. A purchase requires separate review and approval.');
 if(savedDemo)button('Use saved test wallet',useSavedDemo,true);
 if(activeWalletContext?.kind==='return'&&['/demo','/judge'].includes(activeWalletContext.path)){body.prepend(demo);const alternative=textBlock(body,'','details');textBlock(alternative,'Use an existing wallet instead','summary');alternative.append(freighter)}
}
function neutralWalletBody(){
 $('#title').textContent=state.status==='new'?'Choose your wallet':state.status==='pending'?'Checking wallet setup':'Wallet connected';$('#address').textContent=wallet?walletName(wallet):'Stellar Testnet';$('#description').hidden=true;const body=$('#body');body.replaceChildren();
 if(state.status==='pending'){textBlock(body,'Check the existing transaction before starting anything else.');button('Check status',sync);return}
 if(state.status==='new'){walletChoices(body);return}
 showWalletIdentity(body);button(activeWalletContext?.kind==='return'?'Return to selected page':'Continue to checkout',async()=>{if(!await resumeWalletContext()){history.pushState({},'','/checkout');await route(true)}});button('Refresh balances',showBalances,true);button('Reconnect or switch wallet',connectFreighter,true);button('Disconnect wallet',disconnectWallet,true);
}

const titles = ["Captain", "Professor", "Admiral", "Duchess", "Doctor", "Sir", "Lady", "Baron", "Agent", "Mayor", "Chef", "Wizard", "Inspector", "Count", "Pilot", "Chief"];
const moods = ["Wobble", "Cosmic", "Sneaky", "Bouncy", "Pickle", "Sparkly", "Sleepy", "Turbo", "Noodle", "Mighty", "Jolly", "Fluffy", "Dizzy", "Lucky", "Wiggly", "Moon"];
const creatures = ["Goose", "Waffle", "Otter", "Turnip", "Puffin", "Muffin", "Badger", "Banana", "Penguin", "Llama", "Biscuit", "Noodle", "Hedgehog", "Taco", "Duck", "Potato"];
function walletName(w) {
  if (!w || w.kind === "freighter") return "Freighter wallet";
  const key = w.b;
  const pick = (at, words) => words[key.charCodeAt(at) % words.length];
  return `${pick(3, titles)} ${pick(11, moods)} ${pick(19, creatures)} #${key.slice(-12)}`;
}
const shortAddress = (address) => address.slice(0, 6) + "..." + address.slice(-6);
function storage(key, set) {
  return new Promise((resolve, reject) => {
    const open = indexedDB.open("alio-store-v5", 1);
    open.onupgradeneeded = () => open.result.createObjectStore("keys");
    open.onsuccess = () => {
      const db = open.result,
        tx = db.transaction("keys", set ? "readwrite" : "readonly"),
        s = tx.objectStore("keys");
      const r = set ? s.put(set, key) : s.get(key);
      tx.oncomplete = () => {
        db.close();
        resolve(r.result);
      };
      tx.onerror = () => reject(tx.error);
    };
    open.onerror = () => reject(open.error);
  });
}
function forgetActiveWallet(){return new Promise((resolve,reject)=>{const open=indexedDB.open('alio-store-v5',1);open.onerror=()=>reject(open.error);open.onsuccess=()=>{const db=open.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').delete('active');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})}
async function disconnectWallet(){
 if(wallet?.kind==='freighter')await call('disconnect').catch(()=>null);
 await forgetActiveWallet();clearInterval(timer);wallet=null;paymentPreferences={excluded:[]};state={status:'new',orders:[]};view='wallet';display();msg('Wallet disconnected. Purchases and pending payments are saved. Reconnect the same wallet to access them.');
}
async function walletApproval(promise){
 let timeout;try{return await Promise.race([promise,new Promise((_,reject)=>{timeout=setTimeout(()=>reject(Error('Wallet approval timed out. No transaction was submitted by Alio. Check status before trying again.')),120000)})])}finally{clearTimeout(timeout)}
}
async function create() {
  const k = await crypto.subtle.generateKey({ name: "Ed25519" }, false, [
    "sign",
    "verify",
  ]);
  const publicBytes = new Uint8Array(
    await crypto.subtle.exportKey("raw", k.publicKey),
  );
  const w = {
    key: k.privateKey,
    b: StrKey.encodeEd25519PublicKey(publicBytes),
    token: hex(crypto.getRandomValues(new Uint8Array(32))),
  };
  await storage("active", w);
  await storage("demo", w);
  savedDemo = w;
  return w;
}
function showWalletIdentity(container) {
  if (!wallet) return;
  const box = document.createElement("div");
  box.className = "wallet-identity";
  textBlock(box, walletName(wallet), "strong");
  textBlock(box, wallet.kind === "freighter" ? "Connected with Freighter on Stellar Testnet" : "Your disposable Stellar Testnet wallet");
  textBlock(box, wallet.b, "code");
  const copy=textBlock(box,'Copy public address','button');copy.className='light compact';copy.onclick=async()=>{try{await navigator.clipboard.writeText(wallet.b);copy.textContent='Address copied'}catch{msg('Copy the public address shown above.')}};
  container.prepend(box);
}
async function call(action, body = {}, attempt=0) {
  const { b, token } = wallet;
  const r = await fetch("/api", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ b, token, action, ...body }),
  });
  if (!r.ok){const error=(await r.json()).error||'Request refused';if(['status','balances','activity','paymentDetails'].includes(action)&&/Another request is being checked|Wait for the current request/.test(error)&&attempt<20){await new Promise(resolve=>setTimeout(resolve,750));return call(action,body,attempt+1)}throw Error(error)}
  return action === "download" ? r.arrayBuffer() : r.json();
}
function lock(v) {
  working = v;
  document
    .querySelectorAll("button,select,input")
    .forEach((el) => (el.disabled = v));
}
function button(label, fn, light = false) {
  const btn = document.createElement("button");
  btn.textContent = label;
  if (light) btn.className = "light";
  btn.onclick = async () => {
    if (working) return;
    lock(true);
    msg("");
    try {
      await fn();
    } catch (e) {
      clearInterval(timer);
      if(wallet?.kind==='freighter'&&/Wallet account changed|Switch Freighter to Stellar Testnet/.test(e.message)){
        view='wallet';display();msg(e.message);return;
      }
      if (e.code === 'WALLET_SIGNATURE_REJECTED') {
        view = 'wallet';
        display();
        msg(e.message);
        return;
      }
      if (view === "wallet" && (fn === connectFreighter || fn === useSavedDemo)) {
        display();
        msg(e.message);
        return;
      }
      $("#quote").replaceChildren();
      $("#actions").replaceChildren();
      msg(e.message);
      button("Check wallet and orders", sync, true);
    } finally {
      lock(false);
    }
  };
  $("#actions").append(btn);
  return btn;
}
async function walletSignature(tx, id) {
  requireThat(hex(tx.hash()) === id, "Envelope hash changed");
  let signature;
  if(wallet.kind==='freighter'){
    await ensureWalletNetwork();
    msg('Waiting for approval in your wallet. You can cancel there.');
    const result=await walletApproval(Freighter.signTransaction(tx.toXDR(),{networkPassphrase:Networks.TESTNET,address:wallet.b}));
    if(result.error||!result.signedTxXdr){const error=Error('Wallet signature cancelled or refused. No payment was submitted by Alio.');error.code='WALLET_SIGNATURE_REJECTED';throw error}
    requireThat(result.signerAddress===wallet.b,'Wallet account changed. Reconnect and review a new payment quote.');
    const signed=decode(result.signedTxXdr);requireThat(hex(signed.hash())===id,'Wallet changed the transaction');
    const sig=signed.signatures.find(s=>StellarSdk.Keypair.fromPublicKey(wallet.b).verify(tx.hash(),s.signature.value));
    requireThat(sig,'Missing buyer signature');signature=btoa(String.fromCharCode(...sig.signature.value));
    await ensureWalletNetwork();
  }else{const sig=await crypto.subtle.sign('Ed25519',wallet.key,tx.hash());signature=btoa(String.fromCharCode(...new Uint8Array(sig)))}
  return signature;
}
async function sign(tx,id,purpose='payment') {
  const signature=await walletSignature(tx,id);
  msg(purpose==='setup'?'Submitting wallet trustline setup and checking Stellar confirmation. No purchase payment is being submitted.':'Submitting the approved payment and checking Stellar confirmation…');
  state = await call("sign", { id, signature });
  display();
}
async function setup() {
  msg("Requesting free test XLM for your wallet. This may take a minute. No purchase is being made…");
  wallet ??= await create();
  const w = await call("setup"),
    tx = decode(w.xdr);
  reviewSetup(tx, wallet.b, w.pub);
  await sign(tx, w.id, 'setup');
  await resumeWalletContext();
}
async function sync(render=true) {
  msg("Checking the saved order…");
  state = wallet ? await call("status") : { status: "new", orders: [] };
  if(render)display();
}
async function download(p) {
  const authorization = await call('downloadTicket',{sku:p.sku});
  const data = await call("download", { sku: p.sku, downloadToken:authorization.token });
  requireThat(
    hex(await digest(data)) === p.digest,
    "File did not match this purchase.",
  );
  const url = URL.createObjectURL(
    new Blob([data], { type: "application/zip" }),
  );
  const a = document.createElement("a");
  a.href = url;
  a.download = p.sku + ".zip";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
  msg("File verified. You can download this order again.");
}
function paymentDisplay() {
  clearInterval(timer);
  if(outURL){URL.revokeObjectURL(outURL);outURL=null}
  msg(state.reason || "");
  $("#quote").replaceChildren();
  $("#actions").replaceChildren();
  if(view==='wallet'&&activeWalletContext?.kind!=='store'){neutralWalletBody();return}
  if(!['wallet','checkout','order','api','gifts','studio'].includes(view))return;
  const p = product(),
    order = state.orders.find((x) => x.sku === p.sku);

  $("#theme").textContent = p.author + " · " + p.theme;
  $("#description").hidden=tab!=="books";
  $("#source").hidden=!p.source;
  if(p.source)$("#source").href = p.source;
  renderShelf();
  $("#address").textContent = wallet ? walletName(wallet) : "Choose a wallet";
  $("#address").title = wallet?.b || "";
  $("#title").textContent = p.title;
  const body = $("#body");
  if(tab==='api'&&legacyX402!==true){
    $('#title').textContent='API services unavailable';$('#address').textContent='Unavailable';
    body.replaceChildren();textBlock(body,'API services are unavailable in this deployment. No payment can be started here.');
    textBlock(body,'You can still browse the Store and access previous purchases.');return;
  }
  if (tab !== "books" && state.status !== "new" && state.status !== "pending") {
    if (tab === "api") return displayAPI(body);
    return displayGift(body);
  }
  if (tab !== "books")
    $("#title").textContent = tab === "gifts" ? "Gift cards" : "Stellar x402";
  if (
    tab !== "books" &&
    state.status === "new" &&
    tab === "gifts" &&
    !giftList.length
  )
    return displayGift(body);
  if (order && tab === "books") {
    body.innerHTML =
      '<p>Payment confirmed. The seller received '+formatUSDC(order.amount||'1')+'.</p><p>You paid ' +
      Object.entries(order.spent)
        .map(([c, v]) => value(v) + " " + c)
        .join(" + ") +
      ". Alio paid the network fee of " +
      value(fmt(BigInt(order.fee))) +
      ' XLM.</p><a target="_blank" rel="noopener" href="https://horizon-testnet.stellar.org/transactions/' +
      order.hash +
      '">View Stellar receipt</a>';
    if(p.sku==="qr-studio")button("Open API key",()=>showPass());
  button(p.epub?"Download book + guide":p.sku==="qr-studio"?"Download client kit":"Download product", () => download(p),p.sku==="qr-studio");
    return;
  }
  if (state.status === "pending") {
    body.innerHTML =
      "<p>Waiting for confirmation. Check the same transaction before trying another purchase.</p><details><summary>Transaction ID</summary>" +
      state.active.hash +
      "</details>";
    button("Check payment", sync);
    return;
  }
  if (state.status === "new") {
    body.replaceChildren();walletChoices(body);
    return;
  }
  body.innerHTML =
    '<p>Total: <b>'+formatUSDC(productPrice(p))+'</b></p><input id="budget" type="hidden" value="0"><p>Alio checks supported wallet balances and executable payment routes. Set optional spending caps under available balances.</p>';
  $("#budget").value = "0";
  if (view === "wallet") showWalletIdentity(body);
  button("Review payment", compare);
  button("Refresh balances", showBalances,true);
  fundButton();
  if (view === "wallet") {
    if (wallet.kind === "freighter") button("Reconnect or switch wallet", connectFreighter, true);
    if (wallet.kind === "freighter" && savedDemo) button("Use saved test wallet", useSavedDemo, true);
    if (wallet.kind !== "freighter") button("Connect Freighter wallet", connectFreighter, true);
    button('Disconnect wallet',disconnectWallet,true);
  }
}
async function compare() {
  const p = tab === "gifts" ? selectedGift() : product();
  limit = $("#budget").value;
  requireThat(
    /^\d+(\.\d{1,7})?$/.test(limit) && raw(limit) <= raw("1"),
    "Choose a limit between 0 and 1.",
  );
  msg("Reading balances, reserves and exchange offers…");
  const o = await call("quote", { sku: p.sku, limit, preferences: paymentPreferences });
  const tx = decode(o.xdr);
  const check = async () => {
    requireThat(
      o.b === wallet.b &&
        o.sku === p.sku &&
        p.digest === o.digest &&
        (tab === "gifts"
          ? o.card?.unit === p.unit &&
            o.card?.productId === p.productId &&
            o.card.country === p.country &&
            o.card.title === p.title
          : !o.card && o.payment?.purchase?.sku===p.sku && raw(o.payment.amount)===raw(productPrice(p))) &&
        o.input.limit === limit &&
        JSON.stringify(state.pub) === JSON.stringify(o.pub),
    );
    review(o, tx, await digest(new TextEncoder().encode(commitment(o))));
    requireThat(
      o.expires > Date.now() / 1000 + 3,
      "Quote expired. Compare again.",
    );
  };
  await check();
  msg("");
  $("#body").replaceChildren();
  $("#actions").replaceChildren();
  const { legs } = o.route;
  const rows = legs
    .map(
      (l) =>
        '<div class="line"><b>' +
        formatAsset(l.max,l.code) +
        '</b><span>Contributes '+formatUSDC(l.out,{approximate:true})+'</span></div>',
    )
    .join("");
  const balances = Object.entries(o.input.balances)
    .map(([c, s]) => formatBalance(s,c))
    .join(" · ");

  $("#quote").innerHTML =
    "<p>Available · " +
    balances +
    '</p><h3>Total · '+formatUSDC(o.payment?.amount||String(p.unit))+'</h3><small>Pay using · exact maximum amounts</small>' +
    rows +
    '<div class="line"><span>Network fee</span><b>Sponsored · 0 XLM for you</b></div><div class="total"><p>Merchant receives</p><h3>' +
    formatUSDC(o.payment?.amount||String(p.unit)) +
    '</h3><div>Alio covers the fee</div></div><details><summary>Exact payment and balance details</summary><pre>'+JSON.stringify({amount:o.payment?.amount||String(p.unit),balances:o.input.balances,legs:o.route.legs},null,2)+'</pre><p>Seller · ' +
    o.pub.v +
    "</p><p>Fee sponsor · " +
    o.pub.s +
    '</p></details><p id="clock"></p>';
  const clock = () => {
    const left = Math.floor(o.expires - Date.now() / 1000) - 3;
    $("#clock").textContent =
      left > 0
        ? "Approve within " + left + " seconds."
        : "Expired. Get a new quote.";
    if (left <= 0) {
      clearInterval(timer);
      $("#actions button").disabled = true;
    }
  };
  button("Sign and pay on Testnet", async () => {
    clearInterval(timer);
    await check();
    await sign(tx, o.hash);
  });
  button("Cancel quote", display, true);
  view="checkout";renderView();
  clock();
  timer = setInterval(clock, 1000);
}
function textBlock(el, text, tag = "p") {
  const n = document.createElement(tag);
  n.textContent = text;
  el.append(n);
  return n;
}
function receiptLink(el, id) {
  if (!/^[a-f0-9]{64}$/.test(id)) return;
  const a = textBlock(el, "View Stellar receipt", "a");
  a.href = "https://horizon-testnet.stellar.org/transactions/" + id;
  a.target = "_blank";
  a.rel = "noopener";
}
const service = () => $("#service").value;
function apiInfo() {
  const own = service() === "club";
  $("#apiTitle").textContent = own ? "Book club kit" : "External payment test";
  $("#apiInfo").textContent = own
    ? "A 30-minute agenda and discussion activities for all ten books. Alio operates this paid API."
    : "Request a payment confirmation from wallet.402.md, an outside test service. No commercial goods are included.";
}
function displayAPI(el) {
  if(wallet?.kind==='freighter'){el.replaceChildren();textBlock(el,'This x402 demo currently supports the disposable wallet signer only. Your connected wallet will not be charged.');return;}

  apiInfo();
  const kind = service(),
    own = kind === "club",
    cost = own ? "0.01" : "0.05";
  $("#title").textContent = own ? "Book club kit" : "402.md test response";
  el.replaceChildren();
  const purchased = state.services?.find((x) => x.kind === kind);
  if (purchased) {
    textBlock(el, "Confirmed · " + formatUSDC(cost));
    receiptLink(el, purchased.hash);
    const data = purchased.data;
    if (own) {
      const list = textBlock(
        el,
        data.agenda.join("\n") +
          "\n\n" +
          data.books.map((x) => x.title + " · " + x.activity).join("\n\n"),
        "div",
      );
      list.className = "out";
    } else textBlock(el, data.message);
    button("Save API response", () => {
      const a = document.createElement("a");
      a.href = URL.createObjectURL(
        new Blob([JSON.stringify(data, null, 2)], { type: "application/json" }),
      );
      a.download = kind + ".json";
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 15000);
    });
    return;
  }
  if (state.pendingService) {
    textBlock(
      el,
      "An API request is awaiting confirmation. No automatic retry. Check its status before paying again.",
    );
    receiptLink(el, state.pendingService.hash);
    button("Check API status", sync);
    return;
  }
  textBlock(el, formatUSDC(cost) + " · Sponsored network fee");
  button("Review API payment", async () => {
    msg("Requesting the price and preparing your authorization…");
    const q = await call("xquote", { sku: kind });
    const check = () => {
      requireThat(
        q.kind === service() && q.kind === kind && Date.now() < q.expires,
        "Quote expired. Request again.",
      );
      const terms = pin(q.terms, kind, state.pub);
      return inspect(StellarSdk, q.encoded, wallet.b, terms);
    };
    check();
    msg("");
    $("#actions").replaceChildren();
    textBlock(
      el,
      "Pay " +
        (own ? "Alio" : "wallet.402.md") +
        " once. Only the transfer is recorded on Stellar. The service returns the response separately.",
    );
    textBlock(el, "Recipient · " + q.terms.accepts[0].payTo, "small");
    button("Pay " + formatUSDC(cost), async () => {
      const { digest } = check();
      const sig = await crypto.subtle.sign("Ed25519", wallet.key, digest);
      msg("Checking the API response and Stellar receipt…");
      state = await call("xpay", {
        id: q.id,
        signature: btoa(String.fromCharCode(...new Uint8Array(sig))),
      });
      display();
    });
    button("Cancel quote", display, true);
  });
  fundButton();
}
for (const el of document.querySelectorAll("[data-tab]")) {
  el.onclick = async () => {
    if (working) return;
    tab = el.dataset.tab;
    for (const other of document.querySelectorAll("[data-tab]")) {
      $("#" + other.dataset.tab).hidden = other !== el;
      other.setAttribute("aria-pressed", String(other === el));
    }
    apiInfo();
    if (tab === "gifts") {
      lock(true);
      try {
        await loadGifts();
      } finally {
        lock(false);
      }
    }
    display();
  };
}
$("#service").onchange = () => {
  apiInfo();
  display();
};
function fundButton() {}
const selectedGift = () => giftList.find((x) => x.sku === $("#card").value);
async function loadGifts() {
  const select = $("#card"),
    old = select.value;
  let result;
  try {
    result = await (await fetch("/gifts")).json();
  } catch {
    result = { error: "Sandbox unavailable." };
  }
  const list = new Map((result.offers || []).map((p) => [p.sku, p]));
  for (const p of state.cards || []) list.set(p.sku, p);
  giftList = [...list.values()];
  giftInfo =
    result.error ||
    (result.connected
      ? "Reloadly test catalog · " +
        result.country +
        " · " +
        result.offers.length +
        " eligible offers"
      : "Sandbox access required. Set the test credentials on the local server. The store and x402 services work separately.");
  $("#giftInfo").textContent = giftInfo;
  select.replaceChildren();
  if (!giftList.length)
    select.add(new Option("No eligible offers available", ""));
  for (const c of giftList)
    select.add(
      new Option(c.title + " · " + c.country + " · $" + c.unit, c.sku),
    );
  if (list.has(old)) select.value = old;
}
$("#card").onchange = display;
function displayGift(el) {
  const p = selectedGift();
  $("#title").textContent = p?.title || "Reloadly sandbox";
  el.replaceChildren();
  if (!p) {
    textBlock(
      el,
      "Checkout is locked until Reloadly returns an eligible product. No payment can be taken here.",
    );
    button("Refresh catalog", async () => {
      await loadGifts();
      display();
    });
    return;
  }
  const paid = state.orders.find((x) => x.sku === p.sku);
  if (paid) {
    textBlock(el, "Payment confirmed · " + p.unit + " test USDC");
    textBlock(el, paid.fulfilment==='ready'?'Supplier delivery ready.':'Supplier delivery is pending. Check the existing order; do not pay again.');
    receiptLink(el, paid.hash);
    button("Show sandbox code", async () => {
      const row = await call("reveal", { sku: p.sku });
      $("#quote").replaceChildren();
      textBlock(
        $("#quote"),
        "Test order " + row.transactionId + " · No cash value",
      );
      textBlock($("#quote"), "Code · " + row.number);
      if (row.pin) textBlock($("#quote"), "PIN · " + row.pin);
    });
    return;
  }
  textBlock(
    el,
    "Alio price · " +
      p.unit +
      " test USDC for a $" +
      p.unit +
      " sandbox card (" +
      p.country +
      ").",
  );
  textBlock(
    el,
    "Alio verifies your Stellar Testnet payment first, then orders through its separate Reloadly sandbox balance. Supplier delivery may remain pending and can be checked without paying again.",
  );
  const input=document.createElement('input');input.id='budget';input.type='hidden';input.value='0';el.append(input);
  button("Review payment", compare);
  fundButton();
}
for (const p of products) $("#sku").add(new Option(p.title, p.sku));
let pageNo=0;
const colors=['#baeff0,#3978f1','#361446,#f05464','#421faa,#bca2ff','#f99073,#8024b1','#31795d,#a4d9ab','#201f42,#6661d9','#cc5834,#ffbd91','#131e2a,#19625b','#ffbd8b,#fc746a','#253278,#3975df'];
function design(p){
 const i=products.indexOf(p);
 const el=document.createElement('div');el.className="tile";
 el.style.background='linear-gradient(135deg,'+colors[i%10]+')';
 const many=(n,f)=>Array.from({length:n},(_,j)=>f(j)).join("");
 if(p.epub){
 el.style.background=['linear-gradient(#18103444,#170b3fc4),url(/covers.png) 0% 64% /300% auto','linear-gradient(#06322944,#092e2fc9),url(/covers.png) 50% 58% /300% auto','linear-gradient(#07223944,#071847d9),url(/covers.png) 100% 60% /300% auto'][i%3];
 textBlock(el,p.title,"em");return el;
 }
 const art=[
 '<rect x="36" y="6" width="78" height="78" rx="14" fill="white"/><g fill="#1a2150">'+many(121,j=>{let x=j%11,y=Math.floor(j/11);return ((x<4&&y<4)||(x>6&&y<4)||(x<4&&y>6))?"":(j*37%17<8?'<rect x="'+(42+x*6)+'" y="'+(12+y*6)+'" width="6" height="6"/>':"")})+many(3,j=>'<rect x="'+(j===1?92:44)+'" y="'+(j===2?62:14)+'" width="14" height="14" stroke="#1a2150" stroke-width="4" fill="none"/>')+'</g>',
 many(33,j=>{let h=6+Math.abs(Math.sin(j*.47)*Math.cos(j*.23))*63;return '<rect x="'+(9+4*j)+'" y="'+(45-h/2)+'" width="2.65" height="'+h+'" rx="1.3"/>'}),
 '<g fill="none" stroke="white" stroke-width="2.4"><path d="M35 11l-11 17h9l-1 11 13-18h-10zM76 12l-14 12 14 12 14-12zM111 12h17v22h-17zM22 67h24M34 55v24M65 56l20 20M85 56L65 76M106 65l8 8 15-17"/></g>',
 many(22,j=>'<path d="M0 '+(68+j)+' Q45 '+(-11+j*3)+' 78 '+(41+j)+' T160 '+(23-j)+'" stroke="#fff" opacity=".67" fill="none"/>'),
 '<g transform="rotate(-7 75 45)"><rect x="42" y="6" width="66" height="81" rx="5"/><path d="M51 19h27M51 32h46M51 42h46M51 52h46M80 72h17" stroke="#1a6653" stroke-width="4"/></g>',
 '<circle cx="75" cy="45" r="37" stroke="#aaa6fd" stroke-width="5" fill="none"/><path d="M75 8A37 37 0 0 1 112 45" fill="none" stroke="#abffe4" stroke-width="5"/><text x="75" y="52" font-size="23" text-anchor="middle">25:00</text>',
 many(3,j=>'<rect x="29" y="19" width="92" height="55" rx="7" opacity="'+(.45+.27*j)+'" transform="rotate('+(j*12-22)+' 75 70)"/>')+'<text x="75" y="59" fill="#c45524" font-size="34" text-anchor="middle">Aa</text>',
 '<text x="75" y="57" fill="#99ffd8" font-size="40" font-family="monospace" text-anchor="middle">{ : }</text>',
 '<rect x="11" y="9" width="128" height="72" rx="6" fill="#fff1df"/><text x="21" y="51" font-size="27" font-family="Georgia" fill="#124638">Kai.</text><circle cx="104" cy="44" r="24" fill="#154d43"/><path d="M20 62h44" stroke="#154d43" stroke-width="3"/>',
 '<rect x="11" y="9" width="128" height="72" rx="6"/><text x="22" y="45" font-size="22" fill="#401db7">Loop</text><path d="M22 57h39" stroke="#6745d8" stroke-width="7"/>'+many(6,j=>'<circle cx="105" cy="44" r="'+(6+j*4)+'" fill="none" stroke="#764cea" stroke-width="2"/>')
 ];
 el.innerHTML='<svg viewBox="0 0 150 90" fill="white" aria-hidden="true">'+art[i]+'</svg>';return el
}
function renderShelf(selectFirst=false){
 const category=$("#category").value,query=$("#search").value.toLowerCase().trim();
 const paid=p=>state.orders.some(x=>x.sku===p.sku);
 let list=products.filter(p=>(category==="All"||category===p.category||(category==="Productivity"&&['Work','Study','Templates'].includes(p.category))||(category==="Purchased"&&paid(p)))&&[p.title,p.author,p.category,p.theme,p.format].join(" ").toLowerCase().includes(query));
 if($('#sort').value==='featured'){
  const referenceOrder=['qr-studio','signal','outline','wave','pride-and-prejudice','frankenstein'];
  const rank=sku=>{const index=referenceOrder.indexOf(sku);return index<0?referenceOrder.length+products.findIndex(p=>p.sku===sku):index};
  list.sort((a,b)=>rank(a.sku)-rank(b.sku));
 }
 if($('#sort').value==='az')list.sort((a,b)=>a.title.localeCompare(b.title));
 if($('#sort').value==='za')list.sort((a,b)=>b.title.localeCompare(a.title));
 const pages=Math.ceil(list.length/6);
 if(pageNo>=pages)pageNo=0;
 const nav=$('#shelf');nav.replaceChildren();
 if(selectFirst){
   if(list.length)$('#sku').value=list[pageNo*6].sku;
   display();return
  }
  $('#pages span').textContent=pages?(pageNo+1)+' / '+pages+' · '+list.length+' items':'No matches';
 $('#prev').hidden=pageNo===0;$('#next').hidden=pageNo+1>=pages;
 if(!list.length){nav.innerHTML='<div class="empty"><h2>No matching products</h2><p>Try another term or clear your filters.</p><button id="clear-search" class="dark">Clear filters</button></div>';$('#clear-search').onclick=()=>{$('#search').value='';$('#category').value='All';renderShelf();renderChips()}}
 for(const p of list.slice(pageNo*6,pageNo*6+6)){
  const el=document.createElement('a');el.className='pick';el.href='/store/products/'+p.sku;el.dataset.sku=p.sku;el.append(artwork(p));const copy=textBlock(el,'','div');copy.className='card-copy';const name=textBlock(copy,'','div');name.className='card-title';textBlock(name,p.title,'span').className='card-name';textBlock(name,formatUSDC(productPrice(p),{testnet:false}),'b').className='price';textBlock(copy,(paid(p)?'Purchased · ':'')+p.category+' / '+p.format,'div').className='card-meta';
  nav.append(el)
 }
}
$('#prev').onclick=()=>{pageNo--;renderShelf(true)};
$('#next').onclick=()=>{pageNo++;renderShelf(true)};
$('#category').onchange=$('#search').oninput=()=>{pageNo=0;renderShelf(true)};
let outURL;
async function showPass(rotate=false){
 view="studio";renderView();
 const result=await call(rotate?'rotatePass':'pass');
 const box=$("#quote");box.replaceChildren();$("#actions").replaceChildren();
 textBlock(box,"Private local API key · keep it secret","label");
 const key=document.createElement("input");key.id="token";key.type="password";key.readOnly=true;key.value=result.key;box.append(key);
 button("Show / hide key",()=>{key.type=key.type==="password"?"text":"password"},true);
 button("Copy key",async()=>{await navigator.clipboard.writeText(result.key);msg("Key copied. Keep it private.")},true);
 const count=textBlock(box,result.remaining+" requests left","p");count.id="remaining";
 const usage=document.createElement('section');usage.className='usage-history';
 textBlock(usage,'Recent usage','h3');
 const history=document.createElement('ol');usage.append(history);
 const renderHistory=(rows)=>{
  history.replaceChildren();
  if(!rows?.length){textBlock(history,'No QR codes generated yet.','li');return}
  for(const row of rows.slice(-5).reverse()){
   const item=document.createElement('li');
   const at=new Date(row.at);
   textBlock(item,Number.isNaN(at.getTime())?'Time unavailable':at.toLocaleString(),'span');
   textBlock(item,Number(row.bytes)+' bytes','b');
   history.append(item);
  }
 };
 renderHistory(result.history);
 const field=document.createElement("input");field.placeholder="Text or URL for your QR";field.id='qrtext';field.setAttribute("aria-label","QR text");box.append(field);
 const pic=document.createElement("img");pic.id="qrout";pic.alt="Generated QR";box.append(pic);
 const save=textBlock(box,"Download SVG","a");save.hidden=true;save.download="alio-qr.svg";
 box.append(usage);
 button("Generate QR · 1 credit",async()=>{
  const r=await fetch('/v1/qr',{method:'POST',headers:{Authorization:"Bearer "+result.key,"Content-Type":"application/json"},body:JSON.stringify({text:field.value})});
  if(!r.ok){msg((await r.json()).error);return}
  if(outURL)URL.revokeObjectURL(outURL);
  outURL=URL.createObjectURL(await r.blob());save.href=pic.src=outURL;save.hidden=false;
  count.textContent=r.headers.get("x-credits-remaining")+" requests left";
  const latest=await call('pass').catch(()=>null);
  if(latest){count.textContent=latest.remaining+" requests left";renderHistory(latest.history)}
  msg('QR code ready. Download the SVG or generate another.');
 });
 button("Replace key",async()=>{if(confirm("Stop the previous key from working? Your remaining credits will stay the same."))await showPass(true)},true);
 button("Back to order",display,true)
}
$("#sku").onchange = display;
try {
  lock(true);
  wallet = await storage("active");
  savedDemo = await storage("demo");
  if (wallet && wallet.kind !== "freighter" && !savedDemo) {
    savedDemo = wallet;
    await storage("demo", wallet);
  }
  await sync(false);
} catch (e) {
  msg(e.message);
  button("Check status", sync);
} finally {
  lock(false);
}

initializeUI();

function artwork(p){
 if(['qr-studio','signal','outline','wave','pride-and-prejudice','frankenstein','moby-dick'].includes(p.sku)){
  const el=document.createElement('div');el.className='artwork '+p.sku;el.setAttribute('role','img');el.setAttribute('aria-label',p.title+' artwork');return el;
 }
 return design(p);
}
function card(p){
 const a=document.createElement('a');a.className='product-card';a.href='#product/'+p.sku;a.append(artwork(p));
 const copy=textBlock(a,'','div');copy.className='card-copy';const title=textBlock(copy,'','div');title.className='card-title';textBlock(title,p.title,'span').className='card-name';textBlock(title,formatUSDC(productPrice(p),{testnet:false}),'b').className='price';
 textBlock(copy,p.category+' / '+p.format,'div').className='card-meta';return a;
}
function display(){
 if(['wallet','checkout'].includes(view)&&state.orders.some(o=>o.sku===product()?.sku))view='order';
 paymentDisplay();renderView();
}
function renderChips(){
 const box=$('#category-chips');box.replaceChildren();
 for(const [name,value] of [['All','All'],['Developer','Developer'],['Design','Design'],['Audio','Audio'],['Productivity','Productivity'],['Books','Books']]){
  const b=textBlock(box,name,'button');b.setAttribute('aria-pressed',String($('#category').value===value));b.onclick=()=>{$('#category').value=value;pageNo=0;renderShelf();renderChips()};
 }
}
function mini(p,el){const box=document.createElement('div');box.className='mini-product';box.append(artwork(p));const copy=document.createElement('div');textBlock(copy,p.title,'h3');textBlock(copy,p.category+' / '+p.format);box.append(copy);el.append(box)}
function renderView(){
 if(!$('#platform-view'))return;
 const p=product();if(!p)return;
 ambient.setView(view);
 const externalView=['services','external-service','external-order'].includes(view);
 const platform=externalView||['home','checkout-landing','merchants','developers','payment','receipt'].includes(view);
 $('#platform-view').hidden=!platform;
 if(!platform||externalView)disposePlatform();
 if(externalView)renderServices($('#platform-view'),{wallet,signFunding:walletSignature,serviceId:view==='external-service'?routeFor(location.pathname,location.hash).split('/')[1]:undefined,orderId:view==='external-order'?routeFor(location.pathname,location.hash).split('/')[1]:undefined,signAuth:async(encoded,a)=>{
  const {digest}=inspect(StellarSdk,encoded,wallet.b,a);
  if(wallet.kind==='freighter'){await ensureWalletNetwork();const result=await walletApproval(Freighter.signAuthEntry(encoded,{networkPassphrase:Networks.TESTNET,address:wallet.b}));requireThat(!result.error&&result.signedAuthEntry&&result.signerAddress===wallet.b,'Wallet authorization cancelled or unavailable. No payment was submitted.');await ensureWalletNetwork();return result.signedAuthEntry;}
  return btoa(String.fromCharCode(...new Uint8Array(await crypto.subtle.sign('Ed25519',wallet.key,digest))));
 }}).catch(e=>{$('#global-status').textContent=e.message});
 else if(platform)renderPlatform(view,{wallet,state,call,products,artwork,detailId:routeFor(location.pathname,location.hash).split('/')[1]}).catch(e=>{$('#global-status').textContent=e.message});
 for(const [id,yes] of Object.entries({'catalog-view':view==='store','detail-view':['detail','not-found'].includes(view),'purchase-view':view==='purchases','help-view':view==='help','flow-view':['wallet','checkout','api','gifts','studio','order'].includes(view)}))$('#'+id).hidden=!yes;
 const nav=externalView?'api':view==='home'?null:view==='wallet'?(activeWalletContext?.kind==='store'?'store':null):platform?view:view==='api'?'api':view==='gifts'?'gifts':['purchases','studio','order','help'].includes(view)?'purchases':'store';
 document.querySelectorAll('[data-nav]').forEach(a=>{a.removeAttribute('aria-current');if(a.dataset.nav===nav)a.setAttribute('aria-current','page')});
 $('#wallet-nav').replaceChildren();textBlock($('#wallet-nav'),wallet?(wallet.kind==='freighter'?'Freighter '+shortAddress(wallet.b):walletName(wallet).split(' #')[0]):'Connect wallet','span');
 $('#wallet-nav').title=wallet?(walletName(wallet)+' · '+wallet.b):'Choose a wallet';
 $('#wallet-nav').setAttribute('aria-expanded','false');$('#wallet-menu').hidden=true;
 $('#wallet-menu-address').textContent=wallet?wallet.b:'';
 if(wallet)textBlock($('#wallet-nav'),'▾','span');
 $('#global-status').textContent='';
 if(view==='detail')renderDetail(p);
 if(view==='not-found'){const root=$('#detail-view');root.replaceChildren();textBlock(root,'Product not found','h1');textBlock(root,'This product link is invalid or no longer available.');const back=textBlock(root,'Return to Store','a');back.href='/store';back.className='btn';}
 if(view==='purchases')renderPurchases();
 if(view==='store'){renderChips();renderShelf()}
 if(!$('#flow-view').hidden){
  const heading=$('#flow-heading'),ctx=$('#flow-context');heading.replaceChildren();ctx.replaceChildren();
  const titles={wallet:state.status==='new'?'Connect your wallet':'Your wallet',checkout:'Review your payment',api:'Pay for one response',gifts:'Gift cards',studio:'QR Studio API',order:'Your purchase'};
  const confirmed=view==='order'&&state.orders.some(o=>o.sku===p.sku);
  $('#flow-view').classList.toggle('payment-confirmed',confirmed);
  if(confirmed){const icon=textBlock(heading,'✓','span');icon.className='confirmation-mark';icon.setAttribute('aria-hidden','true')}
  textBlock(heading,confirmed?'Your purchase is ready':titles[view],'h1');textBlock(heading,confirmed?'Payment independently confirmed on Stellar Testnet. Your purchase is available below.':view==='checkout'?'Check the recipient and amounts before you sign on Stellar Testnet.':view==='api'?'Choose a service. Each request needs your approval and uses test USDC only.':view==='gifts'?'Only eligible products returned by Reloadly sandbox can be purchased.':view==='studio'?'Your personal API pass':state.status==='new'?'Stellar Testnet only. Wallet setup and payment approval are separate.':'Alio checks your balances and available exchange offers before preparing a payment.').className='lead';
  if(view==='wallet'&&activeWalletContext?.kind!=='store'){
   ctx.className='panel wallet-context';
   if(activeWalletContext?.kind==='demo'){textBlock(ctx,'YOUR CHECKOUT','span').className='eyebrow';textBlock(ctx,'Alio Checkout field guide','h2');textBlock(ctx,'Alio Sandbox Studio');textBlock(ctx,formatUSDC(activeWalletContext.amount),'strong').className='context-amount';textBlock(ctx,'Selected amount. Final terms are verified by the server before payment.');}
   else{const icons=textBlock(ctx,'','div');icons.className='supported-asset-strip';for(const code of ['USDC','XLM','EURC']){const span=textBlock(icons,'','span');span.append(assetIcon(code),document.createTextNode(code))}textBlock(ctx,'Your wallet. Your choice.','h2');textBlock(ctx,activeWalletContext?.kind==='return'?'Connect to return to the page you selected.':'Connect to see supported balances, explore checkout and access your Activity.');}
  }else if(view==='wallet'&&state.status==='new'){
   ctx.className='panel wallet-context';mini(p,ctx);textBlock(ctx,'Alio Studio');textBlock(ctx,formatUSDC(productPrice(p)),'strong').className='context-amount';textBlock(ctx,'Your selected product stays with you. Connect first, then review a separate payment.');
  }else if(view==='api'){
   ctx.className='';for(const [kind,title,sku,price] of [['club','Book club kit','frankenstein','0.01'],['remote','402.md test response','wave','0.05']]){const b=document.createElement('button');b.className='service-card'+(service()===kind?' selected':'');b.append(artwork(products.find(p=>p.sku===sku)));const content=document.createElement('div');textBlock(content,title,'h3');textBlock(content,kind==='club'?'Alio / Ten reading activities':'wallet.402.md / Test confirmation');textBlock(content,formatUSDC(price,{cents:true})+' ('+formatUSDC(price)+')','b');b.append(content);b.disabled=legacyX402!==true;b.onclick=()=>{$('#service').value=kind;display()};ctx.append(b)}textBlock(ctx,'What is x402?','h3');textBlock(ctx,'An API can ask for payment before sending data. Alio shows its price before you approve. These are Testnet demonstration endpoints, not commercial subscriptions.');
  }else if(view==='gifts'){
   ctx.className='panel';textBlock(ctx,giftList.length?'Available gift cards':'Gift cards unavailable','h2');textBlock(ctx,giftInfo||'The supplier catalog is unavailable. You can still browse digital downloads and APIs. No payment has been taken.');
   if(giftList.length){const select=document.createElement('select');select.setAttribute('aria-label','Available gift cards');for(const c of giftList)select.add(new Option(c.title+' · '+c.country+' · $'+c.unit,c.sku));select.value=$('#card').value;select.onchange=()=>{$('#card').value=select.value;display()};ctx.append(select)}
   const a=textBlock(ctx,'Browse the store','a');a.href='#store';a.className='btn dark';
  }else{
   ctx.className=view==='checkout'?'dark-panel':'panel';mini(p,ctx);
   if(view==='checkout'){textBlock(ctx,'SELLER RECEIVES','small').className='eyebrow';textBlock(ctx,formatUSDC(String(selectedGift()&&tab==='gifts'?selectedGift().unit:productPrice(p))),'h2');textBlock(ctx,'Alio Studio','h3');textBlock(ctx,'One purchase / No renewal');}
   else if(view==='studio'){textBlock(ctx,'100 QR codes per pass','h2');textBlock(ctx,'Generate a scannable SVG from text or a URL. Each successful request uses one credit. Replacing a key preserves your remaining credits.');const b=textBlock(ctx,'Download Python and JavaScript clients','button');b.onclick=()=>download(p).catch(e=>msg(e.message));}
   else{const order=state.orders.find(o=>o.sku===p.sku);if(order){textBlock(ctx,'Payment confirmed','h2');textBlock(ctx,'Paid with '+Object.entries(order.spent).map(([a,n])=>value(n)+' '+a).join(' + '));textBlock(ctx,'Order '+order.hash.slice(0,12),'p');receiptLink(ctx,order.hash)}else{textBlock(ctx,formatUSDC(productPrice(p)),'h2');textBlock(ctx,'A verified payment unlocks your '+p.format.toLowerCase()+'. Your purchase stays available in this browser.')}}
   const back=textBlock(ctx,'View Activity','a');back.href='/activity';
  }
 }
}
function renderDetail(p){
 const root=$('#detail-view');root.replaceChildren();const crumb=textBlock(root,'','nav');crumb.className='breadcrumbs';crumb.setAttribute('aria-label','Breadcrumb');const back=textBlock(crumb,'Store','a');back.href='/store';textBlock(crumb,' / '+p.category+' / '+p.title,'span');
 const grid=document.createElement('div');grid.className='detail-grid';grid.append(artwork(p));const info=document.createElement('div');info.className='detail-info';textBlock(info,p.category,'span').className='badge';textBlock(info,p.title,'h1');textBlock(info,'Sold by '+p.author,'div').className='seller';textBlock(info,p.theme);
 const list=document.createElement('ul');list.className='features';for(const text of p.sku==='qr-studio'?['100 QR codes per pass','Python and JavaScript examples','Usage counter and key replacement']:[p.format,'Verified download after payment','Re-download from Activity'])textBlock(list,text,'li');info.append(list);
 const buy=document.createElement('div');buy.className='purchase-line';textBlock(buy,state.orders.some(o=>o.sku===p.sku)?'Purchased for '+formatUSDC(state.orders.find(o=>o.sku===p.sku).amount||'1'):formatUSDC(productPrice(p)),'b');const a=textBlock(buy,state.orders.some(o=>o.sku===p.sku)?'Access your purchase':'Continue to checkout','a');a.className='btn';a.href=state.orders.some(o=>o.sku===p.sku)?'#order/'+p.sku:'#wallet/'+p.sku;info.append(buy);grid.append(info);root.append(grid);
 const note=document.createElement('div');note.className='panel delivery-note';textBlock(note,'How delivery works','h3');textBlock(note,'After payment, open Activity in this browser to '+(p.sku==='qr-studio'?'generate your first code or download the sample clients.':'download the original bundle. Extract the ZIP to use the files.'));root.append(note);
 textBlock(root,'More to explore','h2');const related=document.createElement('div');related.className='featured-grid';for(const next of products.filter(x=>x.sku!==p.sku).slice(0,4))related.append(card(next));root.append(related);
}
function actualTime(parent,value){const date=new Date(value);if(!value||!Number.isFinite(date.getTime()))return;const time=textBlock(parent,date.toLocaleString(undefined,{dateStyle:'medium',timeStyle:'short'}),'time');time.dateTime=date.toISOString();}
function renderPurchases(){
 const root=$('#purchase-view');root.replaceChildren();textBlock(root,'Activity','h1');
 textBlock(root,'Your store purchases, API responses and merchant payments. Payment and delivery are tracked separately.').className='lead';
 const filters=document.createElement('div');filters.className='chips purchase-filters';filters.setAttribute('role','group');filters.setAttribute('aria-label','Filter purchases');
 for(const [label,value] of [['All orders','all'],['Store','store'],['Merchant payments','merchant'],['API services','api'],['Gift cards','gifts'],['Ready','ready'],['Needs review','review']]){
  const chip=textBlock(filters,label,'button');chip.type='button';if(['ready','review'].includes(value))chip.classList.add('status-filter');chip.setAttribute('aria-pressed',String(purchasesFilter===value));chip.onclick=()=>{purchasesFilter=value;renderPurchases()};
 }root.append(filters);
 const list=document.createElement('div');root.append(list);
 const matches=(kind,status)=>purchasesFilter==='all'||purchasesFilter===kind||purchasesFilter==='ready'&&status.ready||purchasesFilter==='review'&&status.review;
 const badge=(row,status)=>textBlock(row,status.label,'span').className='badge '+(status.ready?'success':status.review?'warning':'');
 for(const order of state.orders||[]){
  const status=deliveryStatus(order),kind=order.card?'gifts':'store';if(!matches(kind,status))continue;
  const p=products.find(p=>p.sku===order.sku),row=document.createElement('article');row.className='order-row';
  if(p)row.append(artwork(p));else textBlock(row,'Gift card','div');
  const desc=document.createElement('div');textBlock(desc,p?.title||order.card?.title||order.sku,'h3');textBlock(desc,p?.format||'Sandbox voucher');textBlock(desc,'Paid '+formatUSDC(order.amount||String(order.card?.unit??1)),'b');textBlock(desc,order.hash.slice(0,12),'code');actualTime(desc,order.createdAt||order.at);textBlock(desc,'Payment confirmed','small');row.append(desc);badge(row,status);
  const access=textBlock(row,status.ready?(p?.sku==='qr-studio'?'Open API':'Files'):'Check delivery','a');access.className='btn light';access.href=p?'#order/'+p.sku:'#gifts';
  const receipt=textBlock(row,'Receipt','a');receipt.href='/receipt/'+(order.paymentId||order.hash);list.append(row);
 }
 for(const order of state.services||[]){
  const status=deliveryStatus({status:'SETTLED',fulfilment:'ready'});if(!matches('api',status))continue;
  const row=document.createElement('article');row.className='panel delivery-note';textBlock(row,order.kind==='club'?'Book club kit':'402.md test response','h3');badge(row,status);receiptLink(row,order.hash);
  const open=textBlock(row,'Open response','button');open.onclick=()=>{$('#service').value=order.kind;location.hash='api'};list.append(row);
 }
 const submitted=state.active?.submitted||state.status==='pending',needsReview=submitted||state.pendingService;
 if(needsReview&&matches(state.pendingService?'api':'store',{review:true,ready:false})){
  const row=document.createElement('article');row.className='panel delivery-note';textBlock(row,state.status==='pending'?'Pending':'Needs review','h2');textBlock(row,'Check this existing payment before starting another payment.');
  const id=state.active?.hash||state.pendingService?.hash;if(id){textBlock(row,id,'p').style.overflowWrap='anywhere';receiptLink(row,id)}
  const check=textBlock(row,'Check status','button');check.onclick=()=>sync().catch(e=>msg(e.message));list.append(row);
 }
 const empty=document.createElement('div');empty.className='empty';
 const refreshEmpty=()=>{empty.remove();empty.replaceChildren();if(!list.children.length){const mark=textBlock(empty,'=','span');mark.className='empty-icon';mark.setAttribute('aria-hidden','true');textBlock(empty,purchasesFilter==='all'?'No payments yet.':'No matching payments.','h2');textBlock(empty,purchasesFilter==='all'?'Your payments, receipts and delivery updates will appear here.':'Try another filter to find your payment.');for(const [label,path] of [['Try Alio Checkout','/checkout'],['Explore the Store','/store']]){const a=textBlock(empty,label,'a');a.href=path;a.className=path==='/checkout'?'btn':'btn light'}if(purchasesFilter!=='all'){const clear=textBlock(empty,'Clear filters','button');clear.className='light';clear.onclick=()=>{purchasesFilter='all';renderPurchases()}}root.append(empty)}};
 refreshEmpty();
 if(wallet)externalCall(wallet,'orders').then(orders=>{if(!list.isConnected)return;for(const order of orders){const status=deliveryStatus(order);if(!matches('api',status))continue;const row=document.createElement('article');row.className='order-row';textBlock(row,order.name,'h3');textBlock(row,order.provider,'p');actualTime(row,order.createdAt);textBlock(row,formatUSDC(order.amount),'b');badge(row,status);const open=textBlock(row,status.ready?'Open purchase':'Check order','a');open.href='/services/orders/'+order.id;list.append(row);}refreshEmpty();}).catch(()=>{});
 if(wallet)call('activity').then(({payments})=>{
  if(!list.isConnected)return;
  for(const p of payments){const status=deliveryStatus(p);if(!matches('merchant',status))continue;
   const row=document.createElement('article');row.className='order-row merchant-payment';textBlock(row,p.merchantName,'h3');actualTime(row,p.createdAt);textBlock(row,p.settlement.code==='USDC'?formatUSDC(p.amount):formatAsset(p.amount,p.settlement.code),'b');badge(row,status);const details=textBlock(row,'Payment details','a');details.href='/activity/'+p.id;list.append(row);
  }refreshEmpty();
 }).catch(e=>{if(list.isConnected)textBlock(root,e.message)});
}
async function route(force=false){
 if(working&&!force)return;
 clearInterval(timer);
 if(location.pathname==='/checkout'&&/^#[a-f0-9-]{36}\/[a-f0-9]{64}$/.test(location.hash)){const [id,token]=location.hash.slice(1).split('/');location.replace('/pay/'+id+'#'+token);return}
 const parts=routeFor(location.pathname,location.hash).split('/'),[page,sku]=parts;
 if(page==='not-found'||(['product','order'].includes(page)&&(parts.length!==2||!products.some(p=>p.sku===sku)))){view='not-found';tab='books';renderView();window.scrollTo({top:0});return}
 activeWalletContext=page==='wallet'?validateWalletContext(sku?{kind:'store',sku}:history.state?.walletContext??(['demo','judge'].includes(new URLSearchParams(location.search).get('return'))?{kind:'return',path:new URLSearchParams(location.search).get('return')==='demo'?'/demo':'/judge'}:null),products):null;
 if(sku&&products.some(p=>p.sku===sku))$('#sku').value=sku;
 view=page==='product'?'detail':['home','store','wallet','purchases','api','services','external-service','external-order','gifts','help','order','checkout-landing','merchants','developers','payment','receipt'].includes(page)?page:'home';
 tab=view==='api'?'api':view==='gifts'?'gifts':'books';
 if(view==='gifts')await loadGifts();
 restoringStore=view==='store';const storeSnapshot=restoringStore?restoreStore():null;
 display();restoringStore=false;
 if(view==='order'&&product().sku==='qr-studio'&&state.orders.some(o=>o.sku==='qr-studio'))await showPass();
 window.scrollTo({top:view==='store'&&Number.isFinite(storeSnapshot?.scroll)?storeSnapshot.scroll:0,behavior:'instant'});
 if(view==='store')rememberStore();
 if(view==='developers'&&location.hash)requestAnimationFrame(()=>document.getElementById(location.hash.slice(1))?.scrollIntoView({block:'start'}));
}
function initializeUI(){
 $('#boot-state').remove();
 document.addEventListener('click',e=>{
   const a=e.target.closest('a');if(!a||e.defaultPrevented||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||a.target||a.hasAttribute('download'))return;
   const u=new URL(a.href,location.href);if(u.origin!==location.origin||u.hash==='#content')return;
   if(location.pathname==='/developers'&&u.pathname==='/developers'&&u.hash&&document.getElementById(u.hash.slice(1))){e.preventDefault();history.pushState(history.state,'',u.pathname+u.hash);document.getElementById(u.hash.slice(1)).scrollIntoView();return}
   let target=u.pathname+u.hash;
   if(u.hash&&u.pathname===location.pathname&&u.pathname!=='/developers')target=pathFor(u.hash.slice(1));
   if(/^\/pay\//.test(target)||!/^\/(?:$|store(?:\/products\/[a-z0-9-]+)?$|services(?:\/(?:fortune|portrait|orders\/[a-f0-9-]{36}))?(?:\?.*)?$|gift-cards$|activity(?:\/[a-f0-9-]{36})?$|receipt\/(?:[a-f0-9-]{36}|[a-f0-9]{64})$|checkout$|merchants$|developers(?:#[a-z0-9-]+)?$|help$|#)/.test(target))return;
   e.preventDefault();rememberStore();const context=a.dataset.walletKind==='demo'?validateWalletContext({kind:'demo',amount:a.dataset.amount,settlement:a.dataset.settlement},products):a.dataset.walletReturn?validateWalletContext({kind:'return',path:a.dataset.walletReturn},products):null;history.pushState(context?{walletContext:context}:{},'',target);$('#nav-drawer')?.removeAttribute('open');document.body.classList.remove('menu-open');route().catch(e=>msg(e.message));
 });
 window.addEventListener('popstate',()=>route().catch(e=>msg(e.message)));
 $('.skip').onclick=e=>{e.preventDefault();$('#content').focus();$('#content').scrollIntoView({block:'start'})};

 $('#wallet-nav').onclick=()=>{if(!wallet){rememberStore();history.pushState({},'','/#wallet');route().catch(e=>msg(e.message));return}const open=$('#wallet-menu').hidden;$('#wallet-menu').hidden=!open;$('#wallet-nav').setAttribute('aria-expanded',String(open))};
 $('#wallet-disconnect').onclick=async()=>{if(working)return;lock(true);try{await disconnectWallet()}catch(e){msg(e.message)}finally{lock(false)}};
 document.addEventListener('click',e=>{if(!e.target.closest('.wallet-controls')){$('#wallet-menu').hidden=true;$('#wallet-nav').setAttribute('aria-expanded','false')}});
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!$('#wallet-menu').hidden){$('#wallet-menu').hidden=true;$('#wallet-nav').setAttribute('aria-expanded','false');$('#wallet-nav').focus()}});
 $('#nav-drawer').addEventListener('toggle',()=>document.body.classList.toggle('menu-open',$('#nav-drawer').open));
 document.addEventListener('keydown',e=>{if(e.key==='Escape'&&$('#nav-drawer').open){$('#nav-drawer').open=false;$('#nav-drawer summary').focus()}});
 window.addEventListener('scroll',()=>{if(view==='store')rememberStore()},{passive:true});
 $('#sort').onchange=()=>{pageNo=0;renderShelf();rememberStore()};$('#recover').onclick=()=>sync().catch(e=>msg(e.message));
 window.addEventListener('hashchange',()=>route().catch(e=>msg(e.message)));window.addEventListener('offline',()=>msg('Connection lost. Check the existing order when you reconnect.'));window.addEventListener('online',()=>msg('Connection restored. Check your order before paying again.'));
 window.addEventListener('focus',async()=>{if(!working&&view==='checkout'&&wallet?.kind==='freighter')try{await ensureWalletNetwork()}catch(e){clearInterval(timer);view='wallet';display();msg(e.message)}});
 route().catch(e=>msg(e.message));
}

async function ensureWalletNetwork(checkAccount=true){
 const n=await Freighter.getNetworkDetails();requireThat(!n.error&&n.networkPassphrase===Networks.TESTNET,'Switch Freighter to Stellar Testnet. Mainnet is not supported.');
 if(checkAccount&&wallet?.kind==='freighter'){const current=await Freighter.getAddress();requireThat(!current.error&&current.address===wallet.b,'Wallet account changed. Reconnect and review a new payment quote.');}
}
async function connectFreighter(){
 const connected=await Freighter.isConnected();requireThat(connected.isConnected,'Freighter is not available. Install or unlock the extension, or use the disposable demo wallet.');
 const result=await Freighter.requestAccess();requireThat(!result.error&&StrKey.isValidEd25519PublicKey(result.address),'Wallet connection cancelled.');await ensureWalletNetwork(false);
 const existing=await storage('account:'+result.address);
 const candidate=existing?.kind==='freighter'?existing:{kind:'freighter',b:result.address,token:hex(crypto.getRandomValues(new Uint8Array(32)))};
 const previous=wallet,previousState=state;
 if(previous&&previous.kind!=='freighter'){savedDemo=previous;await storage('demo',previous)}
 wallet=candidate;
 try{
  const c=await call('challenge');const signed=await Freighter.signMessage(c.message,{networkPassphrase:Networks.TESTNET,address:wallet.b});
  requireThat(!signed.error&&signed.signedMessage&&signed.signerAddress===wallet.b,'Wallet ownership signature cancelled');
  const signature=typeof signed.signedMessage==='string'?signed.signedMessage:btoa(String.fromCharCode(...signed.signedMessage));
  state=await call('connect',{id:c.id,signature});
  paymentPreferences={excluded:[]};clearInterval(timer);
  await storage('account:'+wallet.b,wallet);
  await storage('active',wallet);
  if(await resumeWalletContext())return;
  display();
  await showBalances().catch(e=>msg(e.message));
 }catch(e){wallet=previous;state=previousState;throw e}
}
async function useSavedDemo(){
 requireThat(savedDemo,'No saved disposable wallet was found in this browser.');
 const previous=wallet,previousState=state;
 wallet=savedDemo;
 try{await sync();await storage('active',wallet);if(await resumeWalletContext())return;await showBalances().catch(e=>msg(e.message))}
 catch(e){wallet=previous;state=previousState;display();throw e}
}
async function showBalances(){
 const data=await call('balances');const ctx=$('#flow-context');let existing=$('#actual-balances');if(existing)existing.remove();const box=document.createElement('div');box.id='actual-balances';textBlock(box,'Available balances','h3');
 if(data.discovered){
  textBlock(box,'Choose assets and optional spending caps in their own units. Your quote shows how much each contributes toward the USDC total.');
  for(const item of data.discovered){
   const a=item.asset,id=a.type==='native'?'native':a.type+':'+a.code+':'+a.issuer;
   const row=document.createElement('div');row.className='asset-option';
   const label=document.createElement('label');
   const check=document.createElement('input');check.type='checkbox';check.disabled=!item.eligible;check.checked=item.eligible&&!paymentPreferences.excluded.includes(id);
   check.onchange=()=>{paymentPreferences.excluded=paymentPreferences.excluded.filter(x=>x!==id);if(!check.checked)paymentPreferences.excluded.push(id)};
   label.append(check,assetIcon(a.code||a.type),document.createTextNode(a.code||a.type));row.append(label);
   textBlock(row,item.spendable?formatBalance(item.spendable,a.code||a.type)+' available':'Unavailable','b');
   if(item.spendable){const exact=textBlock(row,undefined,'details');textBlock(exact,'Exact balance','summary');textBlock(exact,formatAsset(item.spendable,a.code||a.type));}
   textBlock(row,item.reason||'Route availability checked at checkout','small');
   if(item.eligible){
    const capLabel=textBlock(row,'Maximum '+a.code+' to spend (optional)','label');capLabel.className='spending-cap';
    const cap=document.createElement('input');cap.type='text';cap.inputMode='decimal';cap.placeholder='Use available balance';cap.value=paymentPreferences.limits?.[id]||'';cap.setAttribute('aria-label','Maximum '+a.code+' to spend');
    cap.onchange=()=>{paymentPreferences.limits??={};if(cap.value.trim())paymentPreferences.limits[id]=cap.value.trim();else delete paymentPreferences.limits[id]};capLabel.append(cap);
   }
   if(a.issuer)textBlock(row,'Issuer: '+a.issuer,'code');box.append(row);
  }
 }else for(const [asset,amount] of Object.entries(data.balances)){const row=document.createElement('div');row.className='line';textBlock(row,asset,'span');textBlock(row,value(amount),'b');box.append(row)}
 if(data.discovered&&!data.discovered.some(r=>r.eligible&&raw(r.spendable||'0')>0n)){textBlock(box,'Your wallet has no spendable assets.','strong');textBlock(box,'Reconnect a funded wallet, or request free Testnet XLM and refresh balances.');const faucet=textBlock(box,'Official Testnet faucet','a');faucet.href='https://friendbot.stellar.org/?addr='+encodeURIComponent(wallet.b);faucet.target='_blank';faucet.rel='noopener noreferrer';}
 textBlock(box,'Only supported Stellar Testnet assets are eligible for new payments.');ctx.append(box);
}
