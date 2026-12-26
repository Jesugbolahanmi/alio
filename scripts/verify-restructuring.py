import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');out=Path('evidence/restructuring/responsive');out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'viewports':[],'checks':[],'errors':[]}
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 context=browser.new_context(viewport={'width':1440,'height':1000})
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):
  secret=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
  context.route(origin+'/**',lambda r:r.continue_(headers={**r.request.headers,'x-vercel-protection-bypass':secret}))
 page=context.new_page();page.set_default_navigation_timeout(90000);page.on('pageerror',lambda e:report['errors'].append(str(e)))
 try:
  for route in ['/','/checkout','/store','/store/products/qr-studio','/developers','/merchants','/activity','/gift-cards','/services','/help']:
   page.goto(origin+route);page.locator('main h1:visible,main h2:visible').first.wait_for(timeout=60000);page.evaluate('document.fonts.ready')
   name=route.strip('/').replace('/','-') or 'home'
   for w in [320,375,390,430,768,1024,1280,1440,1920]:
    page.set_viewport_size({'width':w,'height':900})
    overflow=page.evaluate('document.documentElement.scrollWidth>innerWidth')
    report['viewports'].append({'route':route,'width':w,'noOverflow':not overflow});assert not overflow,(route,w)
    if w in [390,1440]:page.screenshot(path=str(out/(name+'-'+str(w)+'.png')),full_page=True)
   print('PASS responsive',route,flush=True)
  page.goto(origin+'/store');page.get_by_role('searchbox').fill('no-such-resource-alio');page.get_by_text('No matching products',exact=False).first.wait_for(timeout=10000);report['checks'].append('Store empty search')
  page.get_by_role('searchbox').fill('');page.get_by_role('button',name='Books',exact=True).click();assert page.locator('#shelf .pick:visible').count()>0;report['checks'].append('Preserved category filtering')
  page.goto(origin+'/');page.locator('h1:visible').wait_for();page.keyboard.press('Tab');assert page.locator('.skip').evaluate('(el)=>el===document.activeElement');page.keyboard.press('Enter');assert page.locator('#content').evaluate('(el)=>el===document.activeElement');report['checks'].append('Keyboard skip navigation')
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Open navigation',exact=True).click();page.get_by_role('navigation',name='Mobile navigation',exact=True).get_by_role('link',name='Store',exact=True).click();page.get_by_role('heading',name='Explore',exact=True).wait_for();assert not page.locator('#nav-drawer').get_attribute('open');report['checks'].append('Mobile drawer routes and closes')
  page.goto(origin+'/#product/qr-studio');page.get_by_role('heading',name='QR Studio API',exact=True).wait_for();report['checks'].append('Legacy product hash')
  page.goto(origin+'/store');page.get_by_role('heading',name='Explore',exact=True).wait_for();page.get_by_role('link',name='Checkout',exact=True).first.click();page.get_by_role('heading',name='Alio Checkout',exact=True).wait_for();page.go_back();page.get_by_role('heading',name='Explore',exact=True).wait_for();page.reload();page.get_by_role('heading',name='Explore',exact=True).wait_for();report['checks'].append('Browser back and direct refresh')
  assert not report['errors'];report['status']='pass'
 except Exception as e:report['status']='fail';report['failure']=str(e);raise
 finally:(out/'results.json').write_text(json.dumps(report,indent=2));browser.close()
