"""Live QR Studio entitlement and key rotation check; uses only a disposable test wallet."""
import os,json,http.cookiejar,hashlib
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319')
out=Path('evidence/qr-live');out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'checks':[]}
def passed(name):report['checks'].append({'name':name,'status':'pass'});print('PASS',name,flush=True)
with sync_playwright() as pw:
 b=pw.chromium.launch_persistent_context('.alio-browser-'+('hosted' if origin.startswith('https:') else 'local'),executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000},accept_downloads=True)
 p=b.pages[0]
 try:
  if os.getenv('ALIO_PREVIEW_COOKIE_FILE'):
   jar=http.cookiejar.MozillaCookieJar(os.environ['ALIO_PREVIEW_COOKIE_FILE']);jar.load(ignore_discard=True,ignore_expires=True)
   b.add_cookies([{'name':c.name,'value':c.value,'domain':c.domain,'path':c.path,'secure':c.secure} for c in jar])
  p.goto(origin+'/#product/qr-studio')
  p.locator('#detail-view').wait_for(timeout=30000)
  if p.get_by_role('link',name='Access your purchase',exact=True).count():
   p.get_by_role('link',name='Access your purchase',exact=True).click()
  else:
   p.get_by_role('link',name='Continue to checkout',exact=True).click(timeout=30000)
   p.get_by_role('button',name='Add 10 test USDC (once)',exact=True).click()
   p.get_by_role('button',name='Review payment',exact=True).wait_for(timeout=90000)
   p.get_by_role('button',name='Review payment',exact=True).click()
   p.get_by_role('button',name='Sign and pay on Testnet',exact=True).click(timeout=60000)
   p.get_by_role('button',name='Open API key',exact=True).wait_for(timeout=90000)
  passed('QR Studio purchased with real Testnet settlement')
  if p.get_by_role('button',name='Open API key',exact=True).count():p.get_by_role('button',name='Open API key',exact=True).click()
  p.locator('#token').wait_for(timeout=30000)
  assert p.locator('#token').get_attribute('type')=='password'
  passed('Verified entitlement issued a masked API key')
  oldkey=p.locator('#token').input_value()
  initialCredits=int(p.locator('#remaining').inner_text().split()[0])
  p.locator('#qrtext').fill('https://example.com/alio-testnet-verification')
  p.get_by_role('button',name='Generate QR · 1 credit',exact=True).click()
  p.locator('#qrout[src]').wait_for(timeout=30000)
  p.locator('#qrout').screenshot(path=str(out/'scannable-qr.png'))
  p.wait_for_function('(expected)=>document.querySelector("#remaining").textContent===expected',arg=str(initialCredits-1)+' requests left')
  passed('Real QR generated and one usage credit consumed')
  p.on('dialog',lambda dialog:dialog.accept())
  p.get_by_role('button',name='Replace key',exact=True).click()
  p.wait_for_function('(old)=>document.querySelector("#token").value!==old',arg=oldkey,timeout=30000)
  assert p.locator('#token').input_value()!=oldkey
  assert str(initialCredits-1)+' requests left' in p.locator('#remaining').inner_text()
  code=p.evaluate('''async key=>(await fetch('/v1/qr',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+key},body:JSON.stringify({text:'old key rejection check'})})).status''',oldkey)
  assert code==401
  passed('Key replacement revoked old credential and preserved credits')
  p.screenshot(path=str(out/'studio-1440.png'),full_page=True)
  p.set_viewport_size({'width':390,'height':844});p.screenshot(path=str(out/'studio-390.png'),full_page=True)
  assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
  passed('Real purchased Studio rendered at desktop and mobile widths')
 except Exception as e:
  report['failure']=str(e);p.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:
  (out/'browser.json').write_text(json.dumps(report,indent=2));b.close()
