"""Read-only application audit in fresh browser contexts; never signs payments."""
import sys, json, os, time
from pathlib import Path
sys.path.insert(0, str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright

origin=os.getenv('ALIO_AUDIT_ORIGIN','http://127.0.0.1:4319')
label=os.getenv('ALIO_AUDIT_LABEL','production' if origin.startswith('https:') else 'local')
out=Path(os.getenv('ALIO_AUDIT_OUTPUT','evidence/phase-2/build-audit'))/label
out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'checkedAt':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'checks':[],'errors':[],'failedRequests':[],'mutations':'No wallet connection, signing, payment, purchase, key rotation or supplier order'}
def check(name,ok,detail=None):
 report['checks'].append({'name':name,'pass':bool(ok),'detail':detail})
 print(('PASS ' if ok else 'FAIL ')+name,flush=True)

with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 headers={}
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
 context=browser.new_context(viewport={'width':1440,'height':1000},extra_http_headers=headers)
 page=context.new_page();page.set_default_timeout(12000);page.set_default_navigation_timeout(45000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('requestfailed',lambda r:report['failedRequests'].append({'url':r.url,'error':r.failure}))
 try:
  config=context.request.get(origin+'/config');report['config']=config.json();check('Testnet configuration',config.ok and report['config'].get('network')=='testnet',report['config'])
  for route in ['/','/checkout','/store','/store/products/qr-studio','/developers','/merchants','/activity','/gift-cards','/services','/help']:
   try:
    response=page.goto(origin+route);page.locator('main h1:visible,main h2:visible').first.wait_for();page.evaluate('document.fonts.ready')
    check('Route '+route,response.status==200,{'heading':page.locator('main h1:visible,main h2:visible').first.inner_text()})
    for width in [320,375,390,430,768,1024,1280,1440,1920]:
     page.set_viewport_size({'width':width,'height':900})
     check('Overflow '+route+' '+str(width),page.evaluate('document.documentElement.scrollWidth<=innerWidth'))
     if width in [390,1440]:page.screenshot(path=str(out/((route.strip('/').replace('/','-') or 'home')+'-'+str(width)+'.png')),full_page=True)
    if route in ['/services','/gift-cards','/merchants']:report[route.strip('/')+'Text']=page.locator('main').inner_text()
   except Exception as e:check('Route journey '+route,False,str(e))
  page.set_viewport_size({'width':1440,'height':1000})
  catalogue=context.request.get(origin+'/products').json();check('Twenty catalogue entries',len(catalogue)==20)
  for product in catalogue:
   try:
    response=page.goto(origin+'/store/products/'+product['sku']);page.get_by_role('heading',name=product['title'],exact=True).first.wait_for()
    check('Product details '+product['sku'],response.ok)
   except Exception as e:check('Product details '+product['sku'],False,str(e))
  page.goto(origin+'/store');page.get_by_role('searchbox').fill('no-such-resource-alio');check('Empty search',page.get_by_text('No matching products',exact=False).first.is_visible())
  page.get_by_role('searchbox').fill('');page.get_by_role('button',name='Books',exact=True).click();check('Books filter',page.locator('#shelf .pick:visible').count()==6)
  page.locator('#next').click();check('Books pagination',page.locator('#shelf .pick:visible').count()==4)
  page.get_by_role('button',name='All',exact=True).click();page.select_option('#sort','az');check('Alphabetic sort','A Christmas Carol' in page.locator('#shelf .pick').first.inner_text())
  page.goto(origin+'/');page.keyboard.press('Tab');check('Keyboard skip focused',page.locator('.skip').evaluate('(e)=>e===document.activeElement'));page.keyboard.press('Enter');check('Keyboard skip destination',page.locator('#content').evaluate('(e)=>e===document.activeElement'))
  page.set_viewport_size({'width':390,'height':844});page.get_by_label('Open navigation',exact=True).click();page.get_by_role('navigation',name='Mobile navigation',exact=True).get_by_role('link',name='Store',exact=True).click();page.get_by_role('heading',name='Explore',exact=True).wait_for();check('Mobile menu closes',not page.locator('#nav-drawer').get_attribute('open'))
  page.goto(origin+'/store/products/not-a-product');page.get_by_role('heading',name='Product not found',exact=True).wait_for();report['unknownProduct']={'title':page.title(),'text':page.locator('main').inner_text()};check('Unknown product has a useful error','not found' in report['unknownProduct']['text'].lower() or 'unavailable' in report['unknownProduct']['text'].lower())
  qr=context.request.post(origin+'/v1/qr',data={'text':'Alio audit'});check('QR missing credentials refused',qr.status==401,qr.status)
  forbidden=context.request.post(origin+'/api',data={'action':'status'},headers={'Origin':'https://untrusted.example'});check('Cross-origin wallet action refused',forbidden.status==403,forbidden.status)
  unknown=context.request.get(origin+'/does-not-exist');check('Unknown route is 404',unknown.status==404,unknown.status)
  files=['/.env','/.alio-market/keys.json','/smart/server.mjs','/bundles/signal.zip']
  for path in files:
   r=context.request.get(origin+path);check('Private path refused '+path,r.status in [403,404],r.status)
  check('No JavaScript runtime errors',not report['errors'],report['errors'])
 except Exception as e:
  report['interrupted']=str(e);print('AUDIT INTERRUPTED '+str(e),flush=True)
 finally:
  report['passed']=sum(c['pass'] for c in report['checks']);report['failed']=sum(not c['pass'] for c in report['checks'])
  (out/'results.json').write_text(json.dumps(report,indent=2),encoding='utf-8');browser.close()
  print(json.dumps({'origin':origin,'passed':report['passed'],'failed':report['failed'],'interrupted':report.get('interrupted'),'runtimeErrors':report['errors']}),flush=True)
