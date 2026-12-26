"""Separate isolated test browser; no personal profile, wallet signing or payments."""
import sys,os,json,re,time
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');label=os.getenv('ALIO_PRICING_LABEL','local')
out=Path('evidence/phase-2/pricing-polish')/label;out.mkdir(parents=True,exist_ok=True)
report={'at':time.strftime('%Y-%m-%dT%H:%M:%SZ',time.gmtime()),'origin':origin,'checks':[],'errors':[],'wallet':'No personal wallet accessed; no signatures or payments'}
def capture(page,path):
 page.evaluate("""async()=>{for(const img of document.images)img.loading='eager';await Promise.all([...document.images].map(img=>img.decode().catch(()=>{})));}""")
 page.evaluate("""async()=>{const urls=new Set();for(const el of document.querySelectorAll('.artwork')){const bg=getComputedStyle(el).backgroundImage;for(const match of bg.matchAll(/url\([\"']?(.*?)[\"']?\)/g))urls.add(match[1]);}await Promise.all([...urls].map(async src=>{const img=new Image();img.src=src;await img.decode();}));}""")
 assert page.evaluate('Array.from(document.images).every(i=>i.complete&&i.naturalWidth>0)'), 'Product artwork failed to load'
 page.screenshot(path=str(path),full_page=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 headers={}
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
 context=browser.new_context(extra_http_headers=headers);page=context.new_page();page.set_default_timeout(20000);page.set_default_navigation_timeout(60000)
 page.on('pageerror',lambda e:report['errors'].append(str(e)))
 products=context.request.get(origin+'/products').json();assert len(products)==20
 if os.getenv('ALIO_PRICING_EXPECT_CURRENT')=='1':assert products==json.loads(Path('catalog.json').read_text(encoding='utf-8'))
 for route,heading in [('/','Pay with what'),('/store','Explore'),('/checkout','Alio Checkout'),('/services','Something useful'),('/services/fortune','Daily Fortune'),('/services/portrait','Pet Portrait Studio'),('/activity','Activity'),('/#wallet','Connect your wallet')]:
  page.goto(origin+route,wait_until="domcontentloaded")
  if route=='/#wallet':page.locator('#flow-view:visible').wait_for()
  elif route=='/activity':page.locator('main h1:visible').first.wait_for()
  else:page.get_by_role('heading',name=re.compile(heading,re.I)).first.wait_for()
  page.evaluate('document.fonts.ready')
  if os.getenv('ALIO_PRICING_EXPECT_CURRENT')=='1' and route=='/store':assert 'Each product costs 1' not in page.locator('.catalog-note').inner_text()
  for width in [320,375,390,430,768,1024,1280,1440,1920]:
   page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(route,width)
   report['checks'].append({'route':route,'width':width,'pass':True})
   if width in [390,1440]:capture(page,out/((route.strip('/').replace('/','-').replace('#','') or 'home')+'-'+str(width)+'.png'))
  if os.getenv('ALIO_PRICING_EXPECT_CURRENT')=='1' and route.startswith('/services/'):
   amount='1¢' if route.endswith('fortune') else '25¢';assert page.get_by_role('heading',name=amount,exact=True).is_visible();assert 'no monetary value' in page.locator('main').inner_text()
 for product in products:
  page.goto(origin+'/store/products/'+product['sku'],wait_until='domcontentloaded');page.get_by_role('heading',name=product['title'],exact=True).first.wait_for()
  price=product.get('price','1')+' test USDC';assert page.locator('.purchase-line b').inner_text()==price
  report['checks'].append({'sku':product['sku'],'price':price,'pass':True})
  if product['sku'] in ['focus','qr-studio','signal','invoice']:
   for width in [390,1440]:page.set_viewport_size({'width':width,'height':900});capture(page,out/(product['sku']+'-'+str(width)+'.png'))
 browser.close()
assert not report['errors'];report['status']='pass';(out/'browser.json').write_text(json.dumps(report,indent=2));print(json.dumps({'status':'pass','checks':len(report['checks']),'errors':report['errors']}))
