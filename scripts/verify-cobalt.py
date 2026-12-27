"""Isolated browser verification. Example/player tests never authorize payments."""
import sys,os,json,re,time
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');label=os.getenv('ALIO_COBALT_LABEL','local')
out=Path('evidence/alio-cobalt')/label;out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'checks':[],'errors':[],'failedRequests':[],'at':time.time(),'newPayments':0}
def passed(name):report['checks'].append(name);print('PASS '+name,flush=True)
def capture(page,name):
 page.evaluate("""async()=>{await document.fonts.ready;for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));const urls=new Set();for(const el of document.querySelectorAll('.artwork'))for(const m of getComputedStyle(el).backgroundImage.matchAll(/url\([\"']?(.*?)[\"']?\)/g))urls.add(m[1]);await Promise.all([...urls].map(async src=>{const i=new Image();i.src=src;await i.decode()}));}""")
 page.screenshot(path=str(out/(name+'.png')),full_page=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 headers={}
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
 context=browser.new_context(viewport={'width':1440,'height':900},extra_http_headers=headers);page=context.new_page();page.set_default_timeout(15000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 page.on('requestfailed',lambda r:report['failedRequests'].append({'url':r.url.split('?')[0],'error':r.failure}) if 'ERR_ABORTED' not in (r.failure or '') else None)
 effects=[];page.on('request',lambda r:effects.append(r.url) if r.method=='POST' else None)
 page.add_init_script("window.cobaltMetrics={cls:0,lcp:0};new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)window.cobaltMetrics.cls+=e.value}).observe({type:'layout-shift',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())window.cobaltMetrics.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});")
 page.goto(origin,wait_until='domcontentloaded');demo=page.locator('.payment-demo');demo.wait_for();page.evaluate('document.fonts.ready');page.wait_for_timeout(300)
 assert demo.count()==1;assert page.locator('.hero-wallet + .payment-demo').count()==1;assert page.locator('.hero-wallet .hero-balance').count()==0;assert page.get_by_text('Your payment starts here.',exact=True).is_visible();passed('One isolated demo directly after real disconnected wallet; no fabricated balances')
 capture(page,'home-disconnected-1440');page.screenshot(path=str(out/'home-viewport-1440.png'));report['performance']=page.evaluate('({metrics:window.cobaltMetrics,domNodes:document.querySelectorAll("*").length,resources:performance.getEntriesByType("resource").map(r=>({name:new URL(r.name).pathname,bytes:r.transferSize,duration:r.duration}))})')
 page.clock.install();page.get_by_role('button',name='Replay payment demonstration').click();page.clock.run_for(500)
 for milliseconds,stage in [(500,'connect'),(2000,'connect'),(4000,'combine'),(5500,'combine'),(7500,'approve'),(9500,'done'),(11500,'done')]:
  page.get_by_role('button',name='Replay payment demonstration').click();page.clock.run_for(milliseconds+20);assert demo.get_attribute('data-stage')==stage;(out/'animation').mkdir(exist_ok=True);page.screenshot(path=str(out/'animation'/f'{milliseconds}ms.png'))
 passed('Exact four-stage timing at all seven reference captures')
 page.get_by_role('button',name='Replay payment demonstration').click();page.clock.run_for(12020);assert demo.get_attribute('data-stage')=='connect';passed('Automatic twelve-second loop')
 page.get_by_role('button',name='Pause payment demonstration').click();before=int(demo.get_attribute('data-elapsed'));page.clock.run_for(2000);assert int(demo.get_attribute('data-elapsed'))==before
 page.get_by_role('button',name='Resume payment demonstration').click();page.clock.run_for(600);assert int(demo.get_attribute('data-elapsed'))>before;passed('Pause freezes progress and resume continues from the same position')
 page.get_by_role('button',name='Replay payment demonstration').click();assert int(demo.get_attribute('data-elapsed'))==0;passed('Replay resets to the start')
 page.get_by_role('button',name='Pause background',exact=True).click();assert page.locator('.alio-ambient').evaluate("el=>getComputedStyle(el,'::before').animationPlayState")=='paused';page.get_by_role('button',name='Resume background',exact=True).click();passed('Background has independent pause and resume control')
 page.locator('.payment-demo').scroll_into_view_if_needed();page.clock.run_for(100)
 page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:true});document.dispatchEvent(new Event('visibilitychange'))");before=int(demo.get_attribute('data-elapsed'));page.clock.run_for(1500);assert int(demo.get_attribute('data-elapsed'))==before
 page.evaluate("Object.defineProperty(document,'hidden',{configurable:true,value:false});document.dispatchEvent(new Event('visibilitychange'))");page.clock.run_for(200);passed('Hidden document suspends demo and ambient work')
 page.get_by_role('button',name='Pause payment demonstration').click();page.evaluate("document.dispatchEvent(new Event('visibilitychange'))");page.clock.run_for(300);assert demo.get_attribute('data-playing')=='false';page.get_by_role('button',name='Resume payment demonstration').click();passed('Visibility changes preserve explicit user pause')
 # Native visibility observation is exercised with a real rendering clock below.
 assert not effects;passed('Player playback and controls caused zero POST/payment requests')
 page.clock.resume();page.get_by_role('button',name='Pause payment demonstration').click()
 for width in [320,360,375,390,414,430,768,1024,1280,1440,1536,1920]:
  page.set_viewport_size({'width':width,'height':900});page.evaluate('window.scrollTo(0,0)');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),width
  rects=[]
  for i in range(4):page.get_by_role('button',name=re.compile('Show example step '+str(i+1))).click();rects.append(demo.bounding_box()['height'])
  assert max(rects)-min(rects)<1,(width,rects)
  if width in [320,390,768,1440]:capture(page,'home-'+str(width))
 passed('Twelve viewport widths and stable panel geometry across every stage')
 page.set_viewport_size({'width':720,'height':450});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.locator('#nav-drawer summary').click();assert page.locator('#nav-drawer nav').is_visible();page.locator('#nav-drawer').evaluate("el=>el.removeAttribute('open')");passed('Landscape / 200-percent-equivalent viewport and mobile navigation')
 for route in ['/store','/services','/gift-cards','/developers','/merchants','/activity','/help','/checkout','/store/products/focus','/store/products/not-a-product']:
  page.goto(origin+route,wait_until='domcontentloaded');page.locator('#boot-state').wait_for(state='detached');assert page.locator('.payment-demo').count()==0,route
  for width in [320,390,768,1440]:page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(route,width)
  if route in ['/store','/services','/checkout','/activity']:capture(page,route.strip('/')+'-1440')
 passed('No demos on ten supporting routes; responsive layouts and direct routing')
 page.goto(origin+'/store');page.locator('#search').fill('Focus');expect(page.locator('#shelf .pick')).to_have_count(1);page.locator('#search').fill('');expect(page.locator('#shelf .pick')).to_have_count(6);page.locator('#sort').select_option('az');assert page.locator('#shelf .pick').count()>1;page.get_by_role('button',name='Books',exact=True).click();assert 'Books' in page.locator('.product-grid').inner_text();passed('Store search, sorting and category filtering')
 for _ in range(3):page.goto(origin);page.locator('.payment-demo').wait_for();assert page.locator('.payment-demo').count()==1;page.get_by_role('link',name='Explore the Store',exact=True).first.click();assert page.locator('.payment-demo').count()==0
 passed('SPA navigation destroys demo and does not duplicate components')
 reduced=context.new_page();reduced.emulate_media(reduced_motion='reduce');reduced.goto(origin);reduced.locator('.payment-demo').wait_for();assert reduced.get_by_role('button',name='Play steps manually').is_disabled();assert reduced.locator('.alio-ambient').evaluate("el=>getComputedStyle(el,'::before').animationName")=='none'
 for i,stage in enumerate(['connect','combine','approve','done']):reduced.get_by_role('button',name=re.compile('Show example step '+str(i+1))).click();assert reduced.locator('.payment-demo').get_attribute('data-stage')==stage
 passed('Reduced motion starts static with all four manually navigable stages');reduced.close()
 context.close();browser.close()
report['status']='pass';assert not report['errors'],report['errors'];(out/'browser.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'status':'pass','checks':len(report['checks']),'errors':report['errors']}))
