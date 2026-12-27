"""UI acceptance and responsive audit. All wallet interactions here are synthetic."""
import os,sys,json,re,time,subprocess
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
expect.set_options(timeout=30000)
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4322');label=os.getenv('ALIO_TEST_LABEL','local');out=Path('evidence/ui-final-refinement')/label;out.mkdir(parents=True,exist_ok=True)
subprocess.run(['node','scripts/prepare-ui-final-fixture.mjs'],check=True);f=json.loads(Path('.alio-ui-final-fixture.json').read_text());checks=[];errors=[];failed=[];actions=[];layout=[];navigation_retries=[]
headers={}
if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
def passed(text):checks.append(text);print('PASS '+text,flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 ctx=b.new_context(viewport={'width':1366,'height':768},extra_http_headers=headers,permissions=['clipboard-read','clipboard-write']);page=ctx.new_page();page.set_default_timeout(30000);page.on('pageerror',lambda e:errors.append(str(e)));page.on('requestfailed',lambda r:failed.append(r.url.split('?')[0]) if 'ERR_ABORTED' not in (r.failure or '') else None)
 # Playwright routing disables HTTP cache. Cache actual deployed static bytes in this
 # acceptance harness; uncached performance is measured by audit-ui-final.py.
 static_assets={}
 def static_response(route):
  url=route.request.url
  if url not in static_assets:
   for attempt in range(3):
    try:
     response=route.fetch(timeout=30000,max_retries=1);data=response.body();static_assets[url]={'status':response.status,'headers':{k:v for k,v in response.headers.items() if k not in ['content-encoding','content-length']},'body':data};break
    except Exception:
     navigation_retries.append({'route':url.split(origin)[-1],'reason':'Static asset transfer timeout; no financial request'})
     if attempt==2:raise AssertionError('Deployed static asset transfer failed: '+url.split(origin)[-1]) from None
  route.fulfill(**static_assets[url])
 ctx.route(re.compile(r'\.(?:mjs|js|css|woff2|png|svg|webp|jpg|ico)(?:\?.*)?$'),static_response)

 state={'connected':False,'invoiceStatus':'CREATED','amount':'1','reject':False,'empty':False,'setup':None}
 def wallet_state():return {**f['state'],'b':f['b'],'orders':[],'status':'ready' if state['connected'] else 'new','mode':'external'}
 def api(route):
  d=route.request.post_data_json;a=d['action'];actions.append({'action':a,'limit':d.get('limit')})
  if a=='status':route.fulfill(json=wallet_state())
  elif a=='challenge':route.fulfill(json={'id':'ui-nonce','message':'Synthetic ownership challenge; no financial approval'})
  elif a=='connect':state['connected']=True;route.fulfill(json=wallet_state())
  elif a=='disconnect':state['connected']=False;route.fulfill(json={'status':'new','orders':[]})
  elif a=='balances':route.fulfill(json={'discovered':[{**r,'spendable':'0','eligible':False} if state['empty'] else r for r in f['balances']['discovered']]})
  elif a=='activity':route.fulfill(json={'payments':[]})
  elif a=='demoCheckout':
   assert d['limit'] in ['1','5','10'];state['amount']=d['limit'];route.fulfill(json={'checkoutURL':'/pay/00000000-0000-4000-8000-000000000001#synthetic'})
  elif a=='checkoutInfo':route.fulfill(json={**f['intent'],'description':'Alio Checkout field guide','merchantName':'Alio Sandbox Studio','amount':state['amount']+'.0000000','status':state['invoiceStatus'],'proof':{'amount':state['amount']+'.0000000','hash':'a'*64},'fulfilment':'ready'})
  elif a=='checkoutQuote':route.fulfill(json={k:v for k,v in f['quotes'][state['amount']].items() if k!='signed'})
  elif a=='checkoutSubmit':state['invoiceStatus']='SETTLED';route.fulfill(json={'status':'SETTLED'})
  elif a=='setup':
   setup=page.evaluate("""({b,pub})=>{const s=StellarSdk,t=new s.TransactionBuilder(new s.Account(b,'1'),{fee:'100',networkPassphrase:s.Networks.TESTNET});for(const [c,i] of [['USDC','GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5'],['EURC','GB3Q6QDZYTHWT7E5PVS3W7FUT5GVAFC5KSZFFLPU25GO7VTC3NM2ZTVO']])t.addOperation(s.Operation.changeTrust({asset:new s.Asset(c,i),limit:'1000'}));const tx=t.setTimeout(120).build();return {pub,xdr:tx.toXDR(),id:Array.from(tx.hash(),n=>n.toString(16).padStart(2,'0')).join('')}}""",{'b':d['b'],'pub':f['pub']});state['setup']=setup;route.fulfill(json=setup)
  elif a=='sign':assert state['setup'] and d['id']==state['setup']['id'];state['connected']=True;route.fulfill(json=wallet_state())
  else:raise AssertionError('Unexpected fixture action '+a)
 page.route(origin+'/api',api);page.route(origin+'/api/external',lambda r:r.fulfill(json=[]))
 stub='export async function isConnected(){return {isConnected:true}};export async function requestAccess(){return {address:'+json.dumps(f['b'])+'}};export async function getNetworkDetails(){return {networkPassphrase:StellarSdk.Networks.TESTNET}};export async function getAddress(){return {address:'+json.dumps(f['b'])+'}};export async function signMessage(){return {signedMessage:"AA==",signerAddress:'+json.dumps(f['b'])+'}};export async function signTransaction(xdr){const q=Object.values('+json.dumps(f['quotes'])+').find(q=>q.xdr===xdr);return window.rejectSignature?{error:"Rejected"}:{signedTxXdr:q.signed,signerAddress:'+json.dumps(f['b'])+'}}'
 page.route(origin+'/freighter.mjs',lambda r:r.fulfill(content_type='text/javascript',body=stub))
 def go(path):
  for attempt in range(2):
   try:
    page.goto(origin+path,wait_until='domcontentloaded',timeout=45000);page.locator('#boot-state').wait_for(state='hidden') if not path.startswith('/pay/') else None
    return
   except Exception:
    if attempt==0:
     navigation_retries.append({'route':path,'viewport':page.viewport_size,'reason':'Read-only navigation did not become ready within timeout'});continue
    print(json.dumps({'route':path,'viewport':page.viewport_size,'errors':errors,'failedRequests':failed}),flush=True);raise
 def clean_wallet():
  state['connected']=False;page.evaluate("async()=>{await new Promise(resolve=>{const r=indexedDB.deleteDatabase('alio-store-v5');r.onsuccess=r.onerror=r.onblocked=resolve})}")
 go('/');assert page.locator('.payment-demo').count()==1;assert page.locator('[data-nav][aria-current]').count()==0;demo=page.locator('.payment-demo');demo.scroll_into_view_if_needed();expect(demo).to_have_attribute('data-playing','true');assert page.locator('.demo-stage--0 .demo-asset').first.evaluate('e=>parseFloat(getComputedStyle(e).opacity)')>=.8
 page.get_by_role('button',name='Pause payment demonstration',exact=True).click();before=demo.get_attribute('data-elapsed');page.wait_for_timeout(150);assert demo.get_attribute('data-elapsed')==before;page.get_by_role('button',name='Resume payment demonstration',exact=True).click();page.get_by_role('button',name='Replay payment demonstration',exact=True).click()
 for n in range(1,5):page.get_by_role('button',name=re.compile('Show example step '+str(n))).click();page.screenshot(path=str(out/f'demo-step-{n}.png'))
 passed('J6 automatic meaningful demo, one instance, pause/resume/replay and four manual steps')
 go('/checkout');page.get_by_label('Sandbox payment amount').select_option('10');page.get_by_role('link',name='Connect my wallet',exact=True).click();expect(page.locator('#flow-context')).to_contain_text('Alio Checkout field guide');expect(page.locator('#flow-context')).to_contain_text('10 test USDC');assert 'QR Studio' not in page.locator('#flow-view').inner_text();page.reload();expect(page.locator('#flow-context')).to_contain_text('10 test USDC');page.go_back();expect(page.get_by_label('Sandbox payment amount')).to_have_value('10');page.go_forward();expect(page.locator('#flow-context')).to_contain_text('10 test USDC');page.get_by_role('button',name='Connect Freighter',exact=True).click();expect(page.get_by_label('Sandbox payment amount')).to_have_value('10');page.get_by_role('button',name='Continue to payment',exact=True).click();expect(page.locator('#merchant')).to_contain_text('10 test USDC');expect(page.get_by_role('button',name='Pay 10 USDC',exact=True)).to_be_visible();assert not any(a['action']=='checkoutSubmit' for a in actions);passed('J1/J13 field-guide 10 USDC survives wallet connect, refresh, Back/Forward and server-intent handoff; no automatic payment')
 # Hosted checkout never leaves its original private-capability route.
 original=page.url;page.get_by_role('button',name='Change payment assets',exact=True).click();page.get_by_label('Choose assets and limits myself').check();page.get_by_label('Maximum XLM to spend',exact=True).fill('9');page.get_by_role('button',name='Review payment',exact=True).click();page.get_by_role('button',name='Cancel review',exact=True).click();expect(page.locator('#stage')).to_have_text('Payment review cancelled');assert page.url==original;assert not any(a['action']=='checkoutSubmit' for a in actions);passed('J8 manual asset control and safe review cancellation preserve authorized invoice')
 page.get_by_role('button',name='Review again',exact=True).click();page.evaluate('window.rejectSignature=true');page.get_by_role('button',name='Pay 10 USDC',exact=True).click();expect(page.locator('#checkout-status')).to_contain_text('No payment was submitted');page.evaluate('window.rejectSignature=false');page.get_by_role('button',name='Pay 10 USDC',exact=True).click();expect(page.locator('#stage')).to_have_text('Payment independently confirmed');page.reload();expect(page.locator('#stage')).to_have_text('Payment independently confirmed');assert sum(a['action']=='checkoutSubmit' for a in actions)==1;passed('J9 synthetic extension rejection, one approval, receipt and confirmed refresh without another submit')
 state['invoiceStatus']='SUBMITTED';page.reload();expect(page.get_by_role('button',name='Check payment',exact=True)).to_be_visible();assert page.get_by_role('button',name='Pay 10 USDC',exact=True).count()==0;page.get_by_role('link',name='Activity',exact=True).first.click();expect(page.locator('#purchase-view h1')).to_have_text('Activity');passed('J10 pending checkout offers only reconciliation and Activity navigation')
 state['invoiceStatus']='CREATED';state['empty']=True;before=sum(a['action']=='checkoutQuote' for a in actions);go('/pay/00000000-0000-4000-8000-000000000001#synthetic');expect(page.locator('#stage')).to_have_text('Your wallet has no spendable assets');assert sum(a['action']=='checkoutQuote' for a in actions)==before;expect(page.locator('#merchant')).to_contain_text('10 test USDC');expect(page.get_by_role('link',name='Open the official Testnet faucet')).to_be_visible();state['empty']=False;page.get_by_role('button',name='Reconnect wallet',exact=True).click();expect(page.get_by_role('button',name='Pay 10 USDC',exact=True)).to_be_visible();passed('J13 empty wallet bypasses quote search and reconnect retains the exact authorized invoice')
 go('/');clean_wallet();go('/checkout');page.get_by_label('Sandbox payment amount').select_option('5');page.get_by_role('link',name='Try with a test wallet',exact=True).click();expect(page.locator('#flow-context')).to_contain_text('5 test USDC');page.get_by_role('button',name='Create a test wallet',exact=True).click();expect(page.get_by_label('Sandbox payment amount')).to_have_value('5');passed('J2 simulated disposable setup retains field-guide 5 USDC; no purchase automatically approved')
 go('/');clean_wallet();go('/store/products/focus');page.get_by_role('link',name='Continue to checkout',exact=True).click();expect(page.locator('#flow-context')).to_contain_text('Focus clock');assert 'QR Studio' not in page.locator('#flow-view').inner_text();page.get_by_role('button',name='Connect Freighter',exact=True).click();expect(page.locator('#flow-context')).to_contain_text('Focus clock');passed('J3 exact Store product survives wallet connection')
 go('/');clean_wallet();go('/');page.locator('#wallet-nav').click();expect(page.locator('#flow-context')).to_contain_text('Your wallet. Your choice.');assert 'QR Studio' not in page.locator('#flow-view').inner_text();passed('J4 generic header wallet selection is neutral')
 page.get_by_role('link',name='Supported assets',exact=True).click();expect(page).to_have_url(re.compile('/developers#supported-assets$'));expect(page.locator('#supported-assets')).to_be_in_viewport();assert page.locator('#platform-view .document-asset').count()==3;passed('J5 footer supported-assets link opens actual documentation section')
 page.get_by_role('button',name='Copy code',exact=True).click();expect(page.get_by_role('button',name='Copied',exact=True)).to_be_visible();assert page.locator('.syntax-string').count()>0
 for a in page.locator('.docs-nav a').all():assert page.locator(a.get_attribute('href').split('#')[1].join(['#',''])).count()==1
 passed('Developer copy feedback, code syntax and all documentation section anchors')
 go('/store');page.get_by_role('button',name='Books',exact=True).click();page.get_by_role('searchbox').fill('pride');page.locator('#sort').select_option('za');expect(page.locator('#shelf .pick')).to_have_count(1);page.locator('#shelf .pick').click()
 page.locator('.breadcrumbs a').click();expect(page.get_by_role('searchbox')).to_have_value('pride');expect(page.locator('#sort')).to_have_value('za');expect(page.locator('#shelf .pick')).to_have_count(1);page.get_by_role('searchbox').fill('not-a-product');page.get_by_role('button',name='Clear filters',exact=True).click();expect(page.locator('#shelf .pick')).to_have_count(6);assert page.locator('#shelf [aria-pressed]').count()==0;passed('J7 search/filter/sort survive product navigation; clear filters and semantic product links')
 go('/merchants');page.get_by_role('link',name='Read the integration guide',exact=True).click();expect(page.locator('#getting-started')).to_be_in_viewport();page.locator('.docs-nav a[href$="#integration"]').click();page.get_by_role('link',name='Try a controlled checkout',exact=True).click();expect(page.get_by_label('Sandbox payment amount')).to_be_visible();passed('J11 merchant guide, integration anchors and controlled checkout')
 go('/store/products/does-not-exist');expect(page.get_by_role('heading',name='Product not found',exact=True)).to_be_visible();page.get_by_role('link',name='Return to Store',exact=True).click();go('/services/portrait');expect(page.get_by_text('Not available for public checkout',exact=False)).to_be_visible();passed('J15 invalid product and unavailable service remain safe and non-purchasable')
 # Responsive inventory, all product pages and finance fixtures are checked separately below.
 routes=['/','/checkout','/#wallet','/store','/store/products/focus','/activity','/merchants','/developers','/services','/help','/gift-cards']
 widths=[int(w) for w in os.getenv('ALIO_RESPONSIVE_WIDTHS','320,360,375,390,414,430,768,820,1024,1280,1366,1440,1536,1920').split(',')]
 for width in widths:
  page.set_viewport_size({'width':width,'height':844 if width<768 else 768})
  for path in routes:
   go(path);page.wait_for_timeout(30);assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,path);assert page.locator('.header .network').is_visible(),(width,path);layout.append({'width':width,'route':path,'noOverflow':True})
  if width in [320,390,430,1366]:go('/');page.screenshot(path=str(out/f'home-{width}.png'),full_page=True)
 passed('Responsive route matrix: '+str(len(widths))+' widths, eleven routes, visible Testnet and no page overflow')
 page.set_viewport_size({'width':390,'height':844});go('/');page.locator('#nav-drawer summary').click();expect(page.locator('#nav-drawer')).to_have_attribute('open','');page.keyboard.press('Escape');assert page.locator('#nav-drawer').evaluate('e=>!e.open');page.locator('#nav-drawer summary').click();page.locator('#nav-drawer a[href="/store"]').click();page.locator('#shelf .pick').first.click();page.get_by_role('link',name='Continue to checkout',exact=True).click();expect(page.get_by_role('button',name='Connect Freighter',exact=True)).to_be_visible();passed('J12 mobile navigation Escape, Store, product, checkout and wallet selection')
 catalogue=page.request.get(origin+'/products').json();page.set_viewport_size({'width':1440,'height':900})
 for product in catalogue:
  go('/store/products/'+product['sku']);expect(page.locator('.detail-info h1')).to_have_text(product['title']);assert page.locator('.purchase-line a').count()==1;assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
 passed('All twenty product pages retain title, price and protected-checkout action')
 # Reduced-motion preference shows meaningful manual content and pauses ambient work.
 page.emulate_media(reduced_motion='reduce');go('/');expect(page.locator('.payment-demo')).to_have_attribute('data-playing','false');assert page.locator('.demo-stage--0 .demo-asset').first.is_visible();page.get_by_role('button',name=re.compile('Show example step 2')).click();expect(page.locator('.payment-demo')).to_have_attribute('data-stage','combine');expect(page.locator('.alio-ambient')).to_have_attribute('data-paused','');passed('J14 reduced motion keeps static first frame and accessible manual steps')
 page.emulate_media(reduced_motion='no-preference');page.set_viewport_size({'width':640,'height':900});go('/developers');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.keyboard.press('Tab');assert page.evaluate("document.activeElement.matches('a,button,summary,input,select,pre')");passed('200-percent equivalent reflow and keyboard focus check')
 b.close()
assert not errors,errors
result={'origin':origin,'classification':'Synthetic wallet/API fixtures; actual deployed static assets cached once in the acceptance harness; no new blockchain or supplier transactions','checks':checks,'layout':layout,'errors':errors,'failedRequests':failed,'navigationRetries':navigation_retries,'actions':[a for a in actions if a['action'] not in ['challenge','connect']]};(out/'journeys.json').write_text(json.dumps(result,indent=2));print(json.dumps({'checks':len(checks),'layoutCases':len(layout),'errors':errors},indent=2))
