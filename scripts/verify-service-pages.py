"""Isolated read-only Playwright checks; no wallet access or payments."""
import os,sys,json,time,re
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','https://alio-sage.vercel.app')
out=Path(os.getenv('ALIO_PAGE_OUTPUT','evidence/phase-2/completion/06-services/public-pages'));out.mkdir(parents=True,exist_ok=True)
report={'at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'origin':origin,'checks':[],'errors':[]}
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 for base,routes in [(origin,['/services/fortune','/services/portrait','/merchants','/developers']),('https://alio-fieldwork-sample.vercel.app',['/'])]:
  headers={}
  if base==origin and os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
  ctx=b.new_context(extra_http_headers=headers);page=ctx.new_page();page.on('pageerror',lambda e:report['errors'].append(str(e)))
  for route in routes:
   r=page.goto(base+route);expected={'/services/fortune':'Daily Fortune','/services/portrait':'Pet Portrait Studio','/merchants':'Your asset','/developers':'Build with Alio','/':'Better questions'}[route];page.get_by_role('heading',name=re.compile(expected)).first.wait_for();page.evaluate('document.fonts.ready')
   assert r.status==200
   if route=='/services/portrait':assert page.get_by_text('Public uploads remain disabled',exact=False).is_visible();assert page.locator('input[type=file]').count()==0
   if route=='/merchants':assert page.get_by_role('link',name='Explore Fieldwork',exact=True).get_attribute('href')=='https://alio-fieldwork-sample.vercel.app'
   for w in [320,375,390,430,768,1024,1280,1440,1920]:
    page.set_viewport_size({'width':w,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');report['checks'].append({'origin':base,'route':route,'width':w,'overflow':False})
    if w in [390,1440]:page.screenshot(path=str(out/((route.strip('/').replace('/','-') or 'fieldwork')+'-'+str(w)+'.png')),full_page=True)
  ctx.close()
 b.close()
assert not report['errors'];report['status']='pass';(out/'results.json').write_text(json.dumps(report,indent=2));print(json.dumps({'status':'pass','checks':len(report['checks']),'errors':report['errors']}))
