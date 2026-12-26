import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.environ['ALIO_TEST_ORIGIN'];mode='production' if origin=='https://alio-sage.vercel.app' else 'preview';case=mode+('-flagship' if os.getenv('ALIO_FLAGSHIP')=='1' else '');out=Path('evidence/restructuring')/case
prior=json.loads((out/'journey.json').read_text());expected=prior['proof']['hash'];receipt=prior['paymentURL'].replace(prior['origin'],origin);report={'origin':origin,'expectedTransaction':expected,'checks':[],'additionalPayments':0}
if os.getenv('ALIO_RECOVERY_OUTPUT'):
 out=Path(os.environ['ALIO_RECOVERY_OUTPUT']);out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch_persistent_context('.alio-restructure-browser-'+case,executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000},accept_downloads=True)
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):
  secret=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret'];browser.route(origin+'/**',lambda r:r.continue_(headers={**r.request.headers,'x-vercel-protection-bypass':secret}))
 page=browser.pages[0];page.set_default_navigation_timeout(90000)
 def requested(r):
  if r.method=='POST' and r.url==origin+'/api':
   action=(r.post_data_json or {}).get('action')
   if action in ['sign','checkoutSubmit','demoCheckout']:report['additionalPayments']+=1
 page.on('request',requested)
 try:
  page.goto(receipt,wait_until='domcontentloaded');page.get_by_text('Verified execution data',exact=True).wait_for(timeout=90000);page.get_by_text('Verified execution data',exact=True).click();proof=json.loads(page.locator('details pre').inner_text());assert proof['hash']==expected;report['checks'].append('Original private receipt restored in a new browser session')
  with page.expect_download() as pending:page.get_by_role('button',name='Download field guide',exact=True).click()
  assert expected in pending.value.path().read_text();report['checks'].append('Same paid resource downloaded without a new payment')
  page.goto(origin+'/activity',wait_until='domcontentloaded');page.get_by_role('link',name='Payment details',exact=True).first.wait_for(timeout=90000);page.reload(wait_until='domcontentloaded');page.get_by_role('link',name='Payment details',exact=True).first.wait_for(timeout=90000);report['checks'].append('Activity restored after refresh')
  if page.get_by_role('link',name='Receipt',exact=True).count():
   page.get_by_role('link',name='Receipt',exact=True).first.click();page.get_by_role('heading',name='Payment receipt',exact=True).wait_for(timeout=90000);page.get_by_role('link',name='Access purchase',exact=True).wait_for();report['checks'].append('Preserved Store purchase opens its authenticated receipt')
  for w in [320,375,390,430,768,1024,1280,1440,1920]:
   page.set_viewport_size({'width':w,'height':900});assert not page.evaluate('document.documentElement.scrollWidth>innerWidth')
  report['checks'].append('Private receipt has no horizontal overflow at nine widths');assert report['additionalPayments']==0;report['status']='pass';print('PASS recovery',len(report['checks']),'checks, zero new payments',flush=True)
 except Exception as e:report['status']='fail';report['error']=str(e);raise
 finally:(out/'recovery.json').write_text(json.dumps(report,indent=2));browser.close()
