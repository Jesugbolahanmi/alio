import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.environ['ALIO_TEST_ORIGIN'];report={'origin':origin,'routes':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);c=b.new_context()
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):
  secret=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret'];c.route(origin+'/**',lambda r:r.continue_(headers={**r.request.headers,'x-vercel-protection-bypass':secret}))
 page=c.new_page();page.set_default_navigation_timeout(90000);page.on('pageerror',lambda e:report['errors'].append(str(e)))
 try:
  for path,title in [('/','Pay with what'),('/checkout','Alio Checkout'),('/store','Explore'),('/developers','Build with Alio.')]:
   response=page.goto(origin+path,wait_until='domcontentloaded');page.locator('main h1:visible').wait_for(timeout=90000);assert title in page.locator('main h1:visible').inner_text();assert response.status==200;report['routes'].append({'path':path,'status':200});print('PASS route',path,flush=True)
  assert not report['errors'];report['status']='pass'
 finally:Path('evidence/restructuring/latest-preview-smoke.json').write_text(json.dumps(report,indent=2));b.close()
