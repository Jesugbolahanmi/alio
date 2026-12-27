export const escape = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ],
  );
export const button = (text, href) =>
  `<a class="button" href="${escape(href)}">${escape(text)}</a>`;
export const refresh =
  '<form method="post" action="/order/refresh"><button>Refresh status</button></form>';
const css = `
*{box-sizing:border-box}
:root{--ink:#103e34;--cream:#fbf9f2;--line:#ccd3c6;--muted:#4c6258;--hot:#ac4018}
body{margin:0;background:var(--cream);color:var(--ink);font:16px/1.55 Arial,Helvetica,sans-serif}
.wrap{width:min(1170px,90%);margin:auto}
a{color:inherit;text-underline-offset:.24em}
a:hover,summary:hover{color:var(--hot)}
header,nav,footer,.brand,.row,.price,.tag,.actions{display:flex;align-items:center;gap:1.3rem;flex-wrap:wrap}
header,footer,.row{justify-content:space-between}
header{min-height:90px;border-bottom:1px solid var(--line)}
nav{font-weight:600;font-size:14px;gap:32px}
nav a,.brand{text-decoration:none}
.brand{font:bold 35px Georgia,serif;letter-spacing:-2px;gap:9px}
.brand svg{width:37px}
.tag{font-size:12px;border-radius:25px;padding:5px 12px;border:1px solid #b5c8b9;gap:7px;background:#edf2e7}
.tag:before{content:"";background:#347352;width:7px;height:7px;border-radius:50%}
.hero,.order{display:grid;grid-template-columns:1fr 1fr;gap:clamp(32px,6vw,90px);align-items:center;padding:clamp(36px,5vw,74px) 0}
.hero>*,.order>*{min-width:0}
.hero .art{order:-1}
.art{position:relative;isolation:isolate;display:grid;place-items:center;overflow:hidden;background:linear-gradient(127deg,#e1ead8,#bbc9ac);border-radius:8px;aspect-ratio:1/1.04}
.terrain{position:absolute;inset:0;width:100%;height:100%;z-index:-1}
.book{position:relative;width:59%;aspect-ratio:.716;background:#f8ecd0;box-shadow:1px 1px #827654,3px 3px #efe8d7,4px 5px #897655,5px 7px #ece9d5,6px 9px #143c32,10px 13px 10px #00281952,19px 32px 35px #1735225e;transform:rotate(-7deg);container-type:inline-size}
.book:after{content:"";position:absolute;inset:0;background:linear-gradient(90deg,#0004,transparent 1%,#0001 2%,#fff3 3%,#0002 4%,transparent 5%,#fff1 70%,transparent)}
.book svg{position:absolute;inset:auto 0 0;width:100%}
.cover{position:absolute;inset:6% 7% auto 10%;color:#123f34}
.cover b{display:flex;justify-content:space-between;font-size:3.2cqw;letter-spacing:.13em;border-bottom:1px solid;padding-bottom:3cqw}
.cover strong{display:block;font:normal 16.4cqw/.92 Georgia,serif;letter-spacing:-.06em;margin-top:6cqw}
.cover em{font:italic 10cqw Georgia,serif}
.bookmark{position:absolute;top:-3%;right:12%;background:#df5b22;width:7%;height:5.5%}
.kicker{color:var(--hot);font-size:12px;letter-spacing:.145em;font-weight:bold;text-transform:uppercase;margin:0 0 20px}
h1,h2,h3,p{margin:0 0 18px}
h1,h2{font:normal clamp(55px,6.5vw,94px)/.97 Georgia,serif;letter-spacing:-.055em;text-wrap:balance}
h1 i{font-weight:400}
p{color:var(--muted);max-width:52ch}
.lead{font-size:clamp(17px,1.38vw,20px)}
.price{border-top:1px solid var(--line);padding:23px 0 20px;justify-content:space-between;margin-top:29px}
.price strong{font-size:23px;letter-spacing:-.04em}
small,.note,footer{font-size:14px;color:var(--muted)}
button,.button{border:none;background:var(--ink);color:white;font:600 16px/1.4 Arial,sans-serif;border-radius:6px;padding:16px 24px;display:inline-flex;align-items:center;justify-content:center;gap:22px;min-height:52px;text-decoration:none;cursor:pointer;transition:background .2s}
button:hover,.button:hover{color:white;background:#22604e}
.buy button,.buy .button{width:100%;justify-content:space-between}
button:disabled{opacity:.64;cursor:default}
:focus-visible{outline:3px solid #c35622;outline-offset:4px}
.buy .note{margin-top:13px}
.info{padding:46px 0;display:grid;grid-template-columns:1fr 1.25fr;gap:8%;border-top:1px solid var(--line)}
h2{font-size:clamp(34px,4vw,54px)}
h3,summary{font-size:18px;font-weight:600;margin-bottom:8px}
details{border-bottom:1px solid var(--line);padding:17px 0}
details:first-child{padding-top:0}
summary{display:flex;justify-content:space-between;gap:10px;margin:0;cursor:pointer;list-style:none}
summary::-webkit-details-marker{display:none}
summary:after{content:"+";font-weight:400}
details[open] summary:after{content:"−"}
details p{margin:14px 0 0}
footer{padding:28px 0 38px;border-top:1px solid var(--line)}
.order{grid-template-columns:1.5fr 1fr;min-height:65vh}
.order h1{font-size:clamp(41px,5.1vw,73px);margin-bottom:22px}
.order .art{aspect-ratio:1}
.actions{margin:26px 0}
.panel{border-block:1px solid var(--line);padding:20px 0;margin:24px 0}
.panel p:last-child{margin-bottom:0}
input,code{display:block;min-width:0;width:100%;font:16px/1.5 monospace;padding:14px;background:white;border:1px solid #7f938a;border-radius:5px;margin:9px 0 17px;color:inherit;overflow-wrap:anywhere}
code{user-select:all}
label{font-weight:bold}
.error{color:#952d14;font-weight:bold}
@media(max-width:760px){
 header{min-height:73px;gap:4px}.brand{font-size:27px;gap:4px}.brand svg{width:26px}
 nav{gap:12px;font-size:13px}.tag{padding:3px 8px;font-size:11px}nav a:first-child{display:none}
 .hero,.order,.info{grid-template-columns:1fr;gap:27px;padding:26px 0}
 .hero .art{aspect-ratio:1.55}.book{width:35%}.kicker{margin-bottom:12px;font-size:11px}
 .order .art{display:none}.order{min-height:60vh}
 h1{font-size:clamp(46px,12vw,67px)}.price{margin-top:18px;padding:16px 0;gap:6px}
 .price strong{font-size:20px}.info{padding:32px 0}footer{gap:10px}
 .actions{gap:16px}.actions form,.actions button,.actions .button{width:100%}
}
@media(max-width:365px){nav{gap:7px}.brand{font-size:24px}.tag:before{display:none}.tag{padding:3px 6px}}

.order h2{font-size:clamp(30px,3vw,40px);margin:12px 0 16px}
.order .art{align-self:start;position:sticky;top:28px}
.order article{margin:24px 0 16px;border-top:1px solid var(--line);padding:20px 0 0}
.order .actions{gap:14px}
.order>div>article + a.button{background:transparent;color:var(--ink);border:1px solid var(--line)}
.order .actions .button + .button,.order .actions form + .button{color:var(--ink);background:transparent;border:1px solid var(--line)}
.order .actions .button + .button:hover,.order .actions form + .button:hover{background:#edf2e7}
.order details{border-top:1px solid var(--line);margin:20px 0}
.order .status{font-size:14px;font-weight:600;background:#e2ecd9;padding:7px 12px;border-radius:5px;display:inline-block}
.order #status-progress:empty,.order #recovery-result:empty{display:none}
.order #status-progress,.order #recovery-result{overflow-wrap:anywhere;color:var(--hot)}
.order a{overflow-wrap:anywhere}
.order label,.order dt{display:block;font-size:14px;font-weight:600}
.order dl{margin:0}
.order dd{margin:2px 0 12px;overflow-wrap:anywhere}
.order code{font-size:14px;margin:4px 0;padding:10px;border-color:var(--line)}
.order input{margin:6px 0 16px}
.order form{margin-top:18px}.order .actions form{margin:0}
@media(max-width:760px){.order button,.order .button{width:100%}.order h1{font-size:clamp(37px,9vw,49px)}}
@media(prefers-reduced-motion:reduce){*{transition:none}}
`;
const mark = `<svg viewBox="0 0 40 40" fill="none" stroke="currentColor" stroke-width="3" aria-hidden="true"><path d="M3 35V20a17 17 0 0 1 34 0v15M9 35V20a11 11 0 0 1 22 0v15M15 35V20a5 5 0 0 1 10 0v15"/></svg>`;
const art = `<div class="art" aria-hidden="true">
<svg class="terrain" viewBox="0 0 500 500" preserveAspectRatio="xMidYMid slice" fill="none" stroke="#f6f6de" opacity=".55">
${Array.from({ length: 30 }, (_, n) => `<path transform="translate(${n * 16 - 330} ${n * 10 - 110})" d="M-420 600C-10 160 85 620 130 333S430 252 440 97 520 -95 710 -330"/>`).join('')}
</svg>
<div class="book"><div class="bookmark"></div>
<svg viewBox="0 0 360 314"><circle cx="279" cy="80" r="53" fill="#ef6626"/>
<path d="M0 143L59 101 85 104 100 95 125 100 175 59 192 68 217 93 276 120 320 94 360 88V314H0Z" fill="#b0baa1"/>
<path d="M0 103L63 120 125 169 191 133 235 127 288 100 360 80V314H0Z" fill="#6a9580"/>
<path d="M0 137Q39 110 100 138L191 181 253 144 360 136V314H0Z" fill="#357564"/>
<path d="M0 142L95 190 140 199 360 171V314H0Z" fill="#225648"/>
<path fill="#eddeac" d="M139 193 Q360 188 215 222T282 256Q354 269 222 314H63Q321 270 190 258T202 217Q301 198 139 193"/>
${Array.from({ length: 53 }, (_, i) => {
  const x = i * 7;
  const edge = Math.abs(x - 180) / 180;
  const h = 10 + ((i * 37) % 47) * edge + 48 * edge;
  return `<path fill="#123e35" transform="translate(${x} ${310 - 125 * edge ** 2 + ((i * 17) % 19)}) scale(${h / 100})" d="M0 -100L-14 -57H-8L-22 -20H-13L-27 0H27L13 -20H22L8 -57H14Z"/>`;
}).join('')}
<path fill="#123e35" d="M0 173Q90 277 170 287T360 172V314H0Z"/></svg>
<div class="cover"><b>FIELDWORK <span>VOL. 01</span></b><strong>Interview</strong><em>Field Guide</em></div></div></div>`;

function page(title, body, modules = false) {
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${escape(title)} · Fieldwork</title><style>${css}</style>${modules ? '<script type="module" src="/recovery-client.mjs"></script>' : ''}</head>
<body><div class="wrap"><header><a class="brand" href="/">${mark}Fieldwork</a><nav aria-label="Main"><a href="/#inside">Inside the guide</a><a href="/order">My order</a><span class="tag">Testnet</span></nav></header>
<main>${body}</main><footer><b>Fieldwork &nbsp; / &nbsp; Research tools</b><span>Alio sample merchant · Stellar Testnet only · No real funds</span></footer></div></body></html>`;
}
const post = (url, text) =>
  `<form action="${url}" method="post"><button>${text}</button></form>`;

export function storefront(enabled, existing) {
  return page(
    'Interview Field Guide',
    `<section class="hero"><div class="buy"><p class="kicker">Research tools &nbsp; / &nbsp; No. 01</p>
<h1>Interview<br><i>Field Guide</i></h1><p class="lead">Turn a customer conversation into a clear next step. Get a prep checklist, five interview prompts and a worksheet for making sense of your notes.</p>
<div class="price"><strong>0.03 test USDC</strong><small>Digital download · TXT</small></div>
${existing ? '<a class="button" href="/order">View my order <span>→</span></a>' : enabled ? post('/buy', 'Pay with Alio <svg aria-hidden="true" width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 17L17 3M4 3H17V16"/></svg>') : '<button disabled>Checkout unavailable</button>'}
<p class="note">${existing ? 'This browser has a saved order. Open it to check delivery.' : enabled ? 'Stellar Testnet only. No real funds.' : 'Checkout is paused.'} ${existing ? '' : '<a href="/order">Check existing order</a>'}</p>
</div>${art}</section>
<section class="info" id="inside"><div><p class="kicker">The worksheet</p><h2>Inside the guide</h2></div><div>
<details open><summary>01 &nbsp; Before the interview</summary><p>Decide what you need to learn, choose who to speak to and get permission to take notes.</p></details>
<details><summary>02 &nbsp; Five questions to ask</summary><p>Start with a real example. Ask “Tell me about the last time this happened.”</p></details>
<details><summary>03 &nbsp; After the conversation</summary><p>Separate what you heard from what you think it means. Pick one idea to test next.</p></details></div></section>
<section class="info"><div><p class="kicker">Orders &amp; delivery</p><h2>Common questions</h2></div><div>
<details><summary>How do I pay?</summary><p>Choose Pay with Alio, connect your Stellar Testnet wallet and review the amount before signing. Return here in the same browser after payment.</p></details>
<details><summary>What do I receive?</summary><p>Once payment is verified, open <a href="/order">My order</a> to download the plain text worksheet. You can edit it in any text editor. No physical book is shipped.</p></details>
<details><summary>Can I use a different device?</summary><p>In My order, save your order reference and private recovery code. On your new device, <a href="/recover">recover your purchase</a> using both. You can also verify the original paying wallet with your order reference and transaction hash.</p></details></div></section>`,
  );
}

export function html(title, body) {
  return page(
    title,
    `<section class="order"><div><p class="kicker">Fieldwork &nbsp; / &nbsp; My order</p>${body}</div>${art}</section>`,
    true,
  );
}
export function recoveryForm(title = 'No saved order found.', error = '') {
  return html(
    title,
    `<h1>${escape(title)}</h1><p>${error ? escape(error) : 'Open the browser you used at checkout or recover your purchase below. If you already paid, don’t pay again.'}</p><article><h2>Recover your purchase</h2><p>Enter the two details you saved from My order. A public transaction hash alone cannot unlock the file.</p><form method="post" action="/recover"><label for="reference">Merchant order reference</label><input id="reference" name="reference" autocomplete="off" spellcheck="false" autocapitalize="none" required maxlength="36"><label for="token">Private recovery code</label><input id="token" name="token" type="password" autocomplete="off" spellcheck="false" autocapitalize="none" required maxlength="64"><button>Recover purchase</button></form><details><summary>Use the original paying wallet</summary><p>Sign a message in your wallet to confirm ownership. This won’t make a payment. Never enter your recovery phrase or private key.</p><form id="wallet-recovery" method="post" action="/recover"><label for="wallet-reference">Merchant order reference</label><input id="wallet-reference" name="reference" required maxlength="36"><label for="transaction">Stellar Testnet transaction hash</label><input id="transaction" name="transactionHash" required maxlength="64"><button>Verify paying wallet</button></form><p id="recovery-result" role="status" aria-live="polite"></p><p>Still locked out? Keep your payment reference for manual verification. Do not pay again.</p></details></article>${button('Return to Fieldwork', '/')}`,
  );
}
export function orderView(order, intent, { unavailable = false } = {}) {
  const ready =
    intent?.status === 'SETTLED' &&
    order.ready &&
    order.notificationVerified &&
    order.proof?.verified &&
    order.fulfilmentAcknowledged;
  const status = intent?.status || order.paymentStatus;
  const pending = ['SUBMITTED', 'RECOVERY_REQUIRED'].includes(status);
  let title = 'Payment not completed.',
    label = 'Awaiting payment',
    description =
      'Your existing checkout is saved. Continue it only if you still want to buy this guide.',
    action = order.checkoutURL
      ? button('Continue existing checkout', order.checkoutURL)
      : refresh;
  if (
    unavailable ||
    !intent?.status ||
    ![
      'CREATED',
      'QUOTED',
      'SUBMITTED',
      'RECOVERY_REQUIRED',
      'SETTLED',
      'FAILED',
      'EXPIRED',
      'CANCELLED',
    ].includes(status)
  ) {
    title = 'Checking your payment.';
    label = 'Status temporarily unavailable';
    description =
      'We could not confirm the latest status. Your order is saved. Refresh status shortly; do not make another payment.';
    action = refresh;
  } else if (ready) {
    title = 'Payment successful.';
    label = 'Download ready';
    description =
      'Your field guide is ready. Download the text file below and save your recovery details for later.';
    action = button('Download field guide', '/download');
  } else if (status === 'SETTLED') {
    title = 'Payment confirmed.';
    label = 'Delivery pending';
    description =
      'We received your payment. We’re checking delivery with Alio before unlocking your file. Do not pay again.';
    action = refresh;
  } else if (pending) {
    title = 'Checking your payment.';
    label = 'Payment pending';
    description =
      'We’re waiting for Alio to confirm your payment. Refresh this order to check again. Do not pay again.';
    action = refresh;
  } else if (status === 'FAILED' || status === 'EXPIRED') {
    title = 'Payment failed.';
    label = status === 'EXPIRED' ? 'Payment expired' : 'Payment rejected';
    description =
      status === 'EXPIRED'
        ? 'Alio established that the original transaction expired without spending. You can review a fresh quote in the same checkout.'
        : 'Alio confirmed the original transaction was rejected. You can review a fresh quote in the same checkout.';
  } else if (status === 'CANCELLED') {
    title = 'Checkout cancelled.';
    label = 'No payment submitted';
    description = 'No payment was sent. You can start again when you’re ready.';
    action =
      '<form method="post" action="/order/retry"><button>Start a new checkout</button></form>';
  }
  const automatic =
    !unavailable && (pending || (status === 'SETTLED' && !ready));
  return html(
    'Your purchase',
    `<h1>${title}</h1><p>${description}</p><article ${automatic ? 'data-poll-order' : ''}><span class="status">${label}</span><h2>Interview Field Guide</h2><dl><dt>${status === 'SETTLED' ? 'Amount paid' : 'Price'}</dt><dd>0.03 test USDC</dd></dl>
<div class="actions">${action}${ready ? '' : button('Return to Fieldwork', '/')}</div><p id="status-progress" role="status" aria-live="polite"></p>
<dl><dt>Merchant order reference</dt><dd><code>${escape(order.reference)}</code></dd>${order.proof ? `<dt>Transaction reference</dt><dd><code>${escape(order.proof.hash)}</code><br><a href="https://stellar.expert/explorer/testnet/tx/${escape(order.proof.hash)}" target="_blank" rel="noopener noreferrer">View on Stellar Testnet</a></dd>` : ''}</dl><details><summary>Save your private recovery code</summary><p>Keep both values private. You’ll need them to restore this purchase in another browser. Anyone with both can access this order.</p><p>Order reference <code>${escape(order.reference)}</code></p><p data-private-recovery>Private recovery code <code>${escape(order.recoveryToken)}</code></p></details><p><a href="/recover">Recover another purchase</a></p></article>`,
  );
}
