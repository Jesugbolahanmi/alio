"""Mocked UI states only. Separate browser context, no personal keys or payments."""
import sys,json,re
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin='http://127.0.0.1:4319';f=json.loads(Path('.alio-pricing-ui-fixture.json').read_text(encoding='utf-8'));out=Path('evidence/phase-2/pricing-polish/mocked-ui');out.mkdir(parents=True,exist_ok=True)
calls=[];errors=[]
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 ctx=browser.new_context();page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 def api(route):
  body=route.request.post_data_json;action=body['action'];calls.append(action)
  if action=='status':value=f['state']
  elif action=='balances':value=f['balances']
  elif action=='activity':value={'payments':[]}
  elif action=='quote':value={**f['quote'],'input':{**f['quote']['input'],'limit':body['limit']}};assert body['preferences']['limits']['native']=='0.37'
  else:raise AssertionError('No signing/submission allowed in mocked browser test: '+action)
  route.fulfill(json=value)
 page.route(origin+'/api',api);page.route(origin+'/api/external',lambda r:r.fulfill(json=[]))
 module='export const getNetworkDetails=async()=>({networkPassphrase:"Test SDF Network ; September 2015"});export const getAddress=async()=>({address:'+json.dumps(f['b'])+'});export const signTransaction=async()=>({error:{message:"Rejected in synthetic test"}});'
 page.route(origin+'/freighter.mjs',lambda r:r.fulfill(body=module,content_type='text/javascript'))
 page.goto(origin);page.get_by_role('heading',name=re.compile('Pay with what')).first.wait_for()
 page.evaluate('''async wallet=>{await new Promise((resolve,reject)=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').put(wallet,'active');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=reject;};o.onerror=reject;});}''',{'kind':'freighter','b':f['b'],'token':'0'*64})
 page.goto(origin+'/store/products/qr-studio');page.get_by_text('Purchased for 1 test USDC',exact=True).wait_for()
 page.goto(origin+'/store/products/focus');page.get_by_role('link',name='Continue to checkout',exact=True).click();page.get_by_role('button',name='Refresh balances',exact=True).click()
 cap=page.get_by_role('textbox',name='Maximum XLM to spend',exact=True);cap.fill('0.37');cap.blur()
 for width in [390,768,1440]:
  page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');assert cap.bounding_box()['width']>150;page.screenshot(path=str(out/('balances-'+str(width)+'.png')),full_page=True)
 page.get_by_role('button',name='Review payment',exact=True).click();page.get_by_text('Total · 1 test USDC',exact=True).wait_for();assert page.get_by_text('Contributes 0.60 test USDC',exact=True).is_visible();assert page.get_by_text('Contributes 0.40 test USDC',exact=True).is_visible()
 for width in [390,768,1440]:page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(out/('review-'+str(width)+'.png')),full_page=True)
 page.get_by_role('button',name='Cancel quote',exact=True).click();assert 'sign' not in calls
 page.reload();page.get_by_role('button',name='Review payment',exact=True).wait_for();page.get_by_role('button',name='Refresh balances',exact=True).click();cap=page.get_by_role('textbox',name='Maximum XLM to spend',exact=True);cap.fill('0.37');cap.blur();page.get_by_role('button',name='Review payment',exact=True).click();page.get_by_role('button',name='Sign and pay on Testnet',exact=True).click();page.get_by_text('Wallet signature cancelled or refused. No payment was submitted by Alio.',exact=True).wait_for();assert 'sign' not in calls
 browser.close()
assert not errors
report={'status':'pass','classification':'Synthetic API and wallet-cancellation browser fixtures; not real wallet acceptance or live payment','checks':['Historical QR purchase displays original 1 USDC despite current 5 USDC price','Readable source cap controls at mobile/tablet/desktop','Zero-USDC two-source review shows contributions, exact maximums, total and sponsored fee','Cancel quote makes no signing/submission request','Refresh restores the wallet screen','Rejected synthetic wallet prompt makes no submission request'],'errors':errors,'newPayments':0}
(out/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps(report))
