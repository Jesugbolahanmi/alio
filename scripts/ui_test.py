import json,os,subprocess,time,urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('evidence/current');out.mkdir(exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe')
 page=b.new_page(viewport={'width':1440,'height':1000}); errors=[]; page.on('pageerror',lambda e: errors.append(str(e)))
 page.goto('http://127.0.0.1:4319');page.wait_for_selector('#home:not([hidden])')
 for width in [320,375,390,430,768,1024,1280,1440,1920]:
  page.set_viewport_size({'width':width,'height':900})
  for route,selector in [('home','#home'),('store','#catalog-view'),('product/qr-studio','#detail-view'),('wallet','#flow-view'),('purchases','#purchase-view'),('api','#flow-view'),('gifts','#flow-view'),('help','#help-view')]:
   page.goto('http://127.0.0.1:4319/#'+route);page.wait_for_selector(selector+':not([hidden])');page.wait_for_function('document.fonts.status === "loaded"')
   assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,route)
   if width in [390,1440]:page.screenshot(path=str(out/(route.replace('/','-')+'-'+str(width)+'.png')),full_page=True)
 page.goto('http://127.0.0.1:4319/#store');page.fill('#search','invoice');assert page.locator('#shelf .pick').count()==1
 page.fill('#search','no-such-product');page.get_by_role('button',name='Clear filters').click();assert page.locator('#shelf .pick').count()==6
 page.get_by_role('button',name='Books',exact=True).click();assert page.locator('#shelf .pick').count()==6
 page.click('#next');assert page.locator('#shelf .pick').count()==4
 page.get_by_role('button',name='All',exact=True).click();page.select_option('#sort','az');assert 'A Christmas Carol' in page.locator('#shelf .pick').first.inner_text()
 page.goto('http://127.0.0.1:4319/#gifts');assert 'Checkout is locked' in page.locator('aside').inner_text();assert not page.get_by_text('Sign and pay on Testnet',exact=True).count()
 assert not errors,errors
 print('PASS: 72 route/breakpoint overflow checks, search, empty reset, category pagination, sorting, disabled gift checkout; no JavaScript errors.')
 (out/'ui-results.json').write_text(json.dumps({'breakpoints':[320,375,390,430,768,1024,1280,1440,1920],'routes':8,'checks':72,'errors':errors,'network':'not exercised'},indent=2))
 b.close()
