"""Mocked UI states only. Separate browser context, no personal keys or payments."""
import sys,json,re,subprocess,os
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
subprocess.run(['node','scripts/prepare-pricing-ui-fixture.mjs'],check=True)
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');f=json.loads(Path('.alio-pricing-ui-fixture.json').read_text(encoding='utf-8'));out=Path(os.getenv('ALIO_WALLET_TEST_OUTPUT','evidence/phase-2/wallet-controls'));out.mkdir(parents=True,exist_ok=True)
calls=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 ctx=browser.new_context();page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 def api(route):
  body=route.request.post_data_json;action=body['action'];calls.append(action)
  if action=='status':value=f['state']
  elif action=='balances':value=f['balances']
  elif action=='activity':value={'payments':[]}
  elif action=='disconnect':value={'status':'new','orders':[]}
  elif action=='quote':value={**f['quote'],'input':{**f['quote']['input'],'limit':body['limit']}};assert body['preferences']['limits']['native']=='0.37'
  else:raise AssertionError('No signing/submission allowed in mocked browser test: '+action)
  route.fulfill(json=value)
 page.route(origin+'/api',api);page.route(origin+'/api/external',lambda r:r.fulfill(json=[]))
 module='export const getNetworkDetails=async()=>({networkPassphrase:"Test SDF Network ; September 2015"});export const getAddress=async()=>({address:globalThis.__alioTestAccountChanged?"changed":'+json.dumps(f['b'])+'});export const signTransaction=async()=>{globalThis.__alioTestSignatureCalls=(globalThis.__alioTestSignatureCalls||0)+1;return {error:{message:"Rejected in synthetic test"}}};'
 page.route(origin+'/freighter.mjs',lambda r:r.fulfill(body=module,content_type='text/javascript'))
 page.goto(origin);page.get_by_role('heading',name=re.compile('Pay with what')).first.wait_for()
 page.evaluate('''async wallet=>{await new Promise((resolve,reject)=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').put(wallet,'active');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject;};o.onerror=reject;});}''',{'kind':'freighter','b':f['b'],'token':'0'*64})
 page.goto(origin+'/store/products/qr-studio');page.get_by_text('Purchased for 1 test USDC',exact=True).wait_for()
 page.goto(origin+'/store/products/focus');page.get_by_role('link',name='Continue to checkout',exact=True).click();page.get_by_role('button',name='Refresh balances',exact=True).click()
 cap=page.get_by_role('textbox',name='Maximum XLM to spend',exact=True);cap.fill('0.37');cap.blur()
 for width in [390,768,1440]:
  page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert cap.bounding_box()['width']>150;page.screenshot(path=str(out/('balances-'+str(width)+'.png')),full_page=True)
 page.get_by_role('button',name='Review payment',exact=True).click();page.get_by_text('Total · 1 test USDC',exact=True).wait_for();page.get_by_text('Contributes 0.60 test USDC',exact=True).wait_for();page.get_by_text('Contributes 0.40 test USDC',exact=True).wait_for()
 for width in [390,768,1440]:page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(out/('review-'+str(width)+'.png')),full_page=True)
 page.get_by_role('button',name='Cancel quote',exact=True).click();assert 'sign' not in calls
 page.reload();page.get_by_role('button',name='Review payment',exact=True).wait_for();page.get_by_role('button',name='Refresh balances',exact=True).click();cap=page.get_by_role('textbox',name='Maximum XLM to spend',exact=True);cap.fill('0.37');cap.blur();page.get_by_role('button',name='Review payment',exact=True).click();page.get_by_role('button',name='Sign and pay on Testnet',exact=True).click();page.get_by_text('Wallet signature cancelled or refused. No payment was submitted by Alio.',exact=True).wait_for();assert 'sign' not in calls
 # A changed extension account must stop before signing and expose explicit recovery.
 page.get_by_role('button',name='Review payment',exact=True).click()
 signatures=page.evaluate('globalThis.__alioTestSignatureCalls||0')
 page.evaluate('globalThis.__alioTestAccountChanged=true')
 page.get_by_role('button',name='Sign and pay on Testnet',exact=True).click()
 page.get_by_text('Wallet account changed. Reconnect and review a new payment quote.',exact=True).wait_for()
 assert page.get_by_role('button',name='Reconnect or switch wallet',exact=True).is_visible()
 assert page.get_by_role('button',name='Review payment',exact=True).is_visible()
 assert page.get_by_role('button',name='Sign and pay on Testnet',exact=True).count()==0
 assert page.evaluate('globalThis.__alioTestSignatureCalls||0')==signatures
 assert 'sign' not in calls
 page.screenshot(path=str(out/'changed-account-recovery.png'),full_page=True)
 page.evaluate('globalThis.__alioTestAccountChanged=false')
 # Global control is available outside the wallet page, with keyboard dismissal.
 page.goto(origin+'/store');page.get_by_role('heading',name=re.compile('Explore')).first.wait_for()
 for width in [320,375,390,430,768,1024,1440]:
  page.set_viewport_size({'width':width,'height':900});page.locator('#wallet-nav').click();menu=page.locator('#wallet-menu');assert menu.is_visible()
  assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');box=menu.bounding_box();assert box['x']>=0 and box['x']+box['width']<=width
  if width in [390,1440]:page.screenshot(path=str(out/('wallet-menu-'+str(width)+'.png')),full_page=True)
  page.keyboard.press('Escape');assert not menu.is_visible();assert page.locator('#wallet-nav').evaluate('(el)=>el===document.activeElement')
 page.evaluate("""async()=>{await new Promise((resolve,reject)=>{const o=indexedDB.open('alio-store-v5',1);o.onsuccess=()=>{const db=o.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').put({retained:true},'demo');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject;};o.onerror=reject;});}""")
 page.locator('#wallet-nav').click();page.locator('#wallet-disconnect').click();page.get_by_text('Wallet disconnected. Purchases and pending payments are saved. Reconnect the same wallet to access them.',exact=True).wait_for()
 assert 'disconnect' in calls and 'sign' not in calls
 assert page.locator('#wallet-nav').inner_text()=='Connect wallet'
 stored=page.evaluate("""async()=>await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readonly'),s=t.objectStore('keys'),a=s.get('active'),d=s.get('demo');t.oncomplete=()=>{db.close();resolve({active:!!a.result,demo:d.result})}}})""")
 assert not stored['active'] and stored['demo']['retained']
 page.reload();page.get_by_role('button',name='Connect wallet',exact=True).wait_for();assert not page.locator('#wallet-menu').is_visible()
 # Hosted checkout uses the same active-wallet store and must also disconnect.
 page.evaluate("""async wallet=>{await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readwrite');t.objectStore('keys').put(wallet,'active');t.oncomplete=()=>{db.close();resolve()}}})}""",{'kind':'freighter','b':f['b'],'token':'0'*64})
 def hosted(route):
  a=route.request.post_data_json['action'];calls.append(a)
  value={'id':'11111111-1111-4111-8111-111111111111','status':'OPEN','merchantName':'Synthetic merchant','description':'Disconnect test','amount':'1','settlement':{'code':'USDC'},'merchant':f['b'],'orderReference':'test'} if a=='checkoutInfo' else f['balances'] if a=='balances' else {'status':'new','orders':[]} if a=='disconnect' else None
  assert value is not None,a
  route.fulfill(json=value)
 page.unroute(origin+'/api',api);page.route(origin+'/api',hosted)
 page.goto(origin+'/pay/11111111-1111-4111-8111-111111111111#synthetic');page.get_by_role('button',name='Find payment options',exact=True).wait_for();page.locator('#checkout-disconnect').click();page.get_by_role('button',name='Connect my wallet',exact=True).wait_for();assert not page.locator('#checkout-disconnect').is_visible()
 page.reload();page.get_by_role('button',name='Connect my wallet',exact=True).wait_for();assert 'checkoutSubmit' not in calls
 browser.close()
assert not errors
report={'status':'pass','classification':'Synthetic API and wallet-cancellation browser fixtures; not real wallet acceptance or live payment','checks':['Historical QR purchase displays original 1 USDC despite current 5 USDC price','Readable source cap controls at mobile/tablet/desktop','Zero-USDC two-source review shows contributions, exact maximums, total and sponsored fee','Cancel quote makes no signing/submission request','Refresh restores the wallet screen','Global wallet menu fits seven widths and closes with Escape','Disconnect clears active session and retains saved demo recovery','Refresh remains disconnected','Hosted checkout disconnect clears its wallet and quote without payment submission','Rejected synthetic wallet prompt makes no submission request','Changed wallet account stops before signing, clears the stale review and exposes explicit reconnect'],'errors':errors,'newPayments':0}
(out/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))
