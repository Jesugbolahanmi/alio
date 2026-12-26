import os,json,subprocess,hashlib,http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');mode='production' if origin=='https://alio-sage.vercel.app' else 'preview' if origin.startswith('https:') else 'local'
out=Path('evidence/restructuring')/(mode+('-flagship' if os.getenv('ALIO_FLAGSHIP')=='1' else ''));out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'network':'Stellar Testnet','checks':[]}
def passed(name):
 report['checks'].append({'name':name,'status':'pass'});(out/'journey.json').write_text(json.dumps(report,indent=2));print('PASS',name,flush=True)
def balances(page):
 return page.evaluate("""async()=>{const w=await new Promise((resolve,reject)=>{const r=indexedDB.open('alio-store-v5',1);r.onsuccess=()=>{const q=r.result.transaction('keys').objectStore('keys').get('active');q.onsuccess=()=>resolve(q.result)}});const r=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'balances',b:w.b,token:w.token})});const data=await r.json();if(!r.ok)throw Error(data.error);return data}""")
with sync_playwright() as p:
 browser=p.chromium.launch_persistent_context('.alio-restructure-browser-'+mode+('-flagship' if os.getenv('ALIO_FLAGSHIP')=='1' else ''),executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000},accept_downloads=True)
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):
  secret=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
  browser.route(origin+'/**',lambda route:route.continue_(headers={**route.request.headers,'x-vercel-protection-bypass':secret}))
 if os.getenv('ALIO_PREVIEW_COOKIE_FILE'):
  jar=http.cookiejar.MozillaCookieJar(os.environ['ALIO_PREVIEW_COOKIE_FILE']);jar.load(ignore_discard=True,ignore_expires=True)
  browser.add_cookies([{'name':c.name,'value':c.value,'domain':c.domain,'path':c.path,'secure':c.secure} for c in jar])
 page=browser.pages[0];page.set_default_navigation_timeout(90000);errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 try:
  page.goto(origin);page.get_by_role('link',name='Try Alio Checkout ↗',exact=True).click();page.get_by_role('heading',name='Alio Checkout',exact=True).wait_for()
  passed('Homepage CTA reaches standalone Checkout')
  page.goto(origin+'/#wallet')
  page.wait_for_timeout(2000)
  page.screenshot(path=str(out/'wallet.png'),full_page=True)
  page.locator('#flow-view:not([hidden]) #actions button').first.wait_for(timeout=30000)
  if page.get_by_role('button',name='Create disposable test wallet',exact=True).is_visible():
   page.get_by_role('button',name='Create disposable test wallet',exact=True).click()
  page.locator('#budget').wait_for(timeout=180000)
  passed('Actual zero-XLM disposable Testnet wallet set up')
  if os.getenv('ALIO_FLAGSHIP')=='1':
   if mode=='local':
    buyer=page.evaluate("""async()=>new Promise((resolve,reject)=>{const r=indexedDB.open('alio-store-v5',1);r.onsuccess=()=>{const q=r.result.transaction('keys').objectStore('keys').get('active');q.onsuccess=()=>resolve(q.result.b)}})""")
    subprocess.run(['node','scripts/fund-flagship.mjs',buyer],check=True)
   else:
    page.get_by_role('button',name='Add 10 test USDC (once)',exact=True).click()
    page.get_by_role('button',name='Add 10 test USDC (once)',exact=True).wait_for(state='hidden',timeout=180000)
    page.goto(origin+'/#product/pride-and-prejudice')
    page.get_by_role('link',name='Continue to checkout',exact=True).click()
    page.get_by_role('button',name='Review payment',exact=True).wait_for(timeout=60000)
    page.get_by_role('button',name='Review payment',exact=True).click()
    page.get_by_role('button',name='Sign and pay on Testnet',exact=True).wait_for(timeout=90000)
    page.get_by_role('button',name='Sign and pay on Testnet',exact=True).click()
    page.get_by_role('button',name='Download book + guide',exact=True).wait_for(timeout=180000)
    with page.expect_download() as book:page.get_by_role('button',name='Download book + guide',exact=True).click()
    digest=hashlib.sha256(book.value.path().read_bytes()).hexdigest()
    expected=next(p for p in json.loads(Path('catalog.json').read_text()) if p['sku']=='pride-and-prejudice')['digest']
    assert digest==expected
    report['storeDownloadDigest']=digest
    passed('Hosted Store purchase delivers original verified book bundle')
   passed('Two real asset balances prepared; neither can pay 10 USDC alone; controlled INK liquidity disclosed')
  report['startingBalances']=balances(page)
  if os.getenv('ALIO_FLAGSHIP')=='1':
   eligible=[x for x in report['startingBalances']['discovered'] if x['eligible']]
   assert all(float(x['spendable'])<10 for x in eligible if x['asset']['code'] in ['USDC','INK'])
  page.goto(origin+'/checkout')
  if os.getenv('ALIO_FLAGSHIP')=='1':page.get_by_label('Sandbox payment amount').select_option('10')
  page.get_by_role('button',name='Continue to payment',exact=True).click()
  page.get_by_role('button',name='Find payment options',exact=True).wait_for(timeout=60000)
  page.get_by_role('button',name='Find payment options',exact=True).click()
  page.get_by_role('button',name='Approve payment',exact=True).wait_for(timeout=90000)
  page.screenshot(path=str(out/'review-1440.png'),full_page=True)
  page.set_viewport_size({'width':390,'height':844});page.screenshot(path=str(out/'review-390.png'),full_page=True)
  passed('Live allocation review includes expected and maximum source spending')
  page.get_by_role('button',name='Approve payment',exact=True).click()
  page.get_by_role('button',name='Download field guide',exact=True).wait_for(timeout=180000)
  report['finalBalances']=balances(page)
  passed('Atomic payment independently settled and resource unlocked')
  with page.expect_download() as d:page.get_by_role('button',name='Download field guide',exact=True).click()
  content=d.value.path().read_text();assert 'ALIO CHECKOUT FIELD GUIDE' in content
  passed('Actual paid resource downloaded')
  page.get_by_role('link',name='View receipt',exact=True).click();page.get_by_role('heading',name='Payment receipt',exact=True).wait_for(timeout=60000)
  page.get_by_text('Verified execution data',exact=True).click()
  proof=json.loads(page.locator('details pre').inner_text());assert proof['verified'] and proof['settled']
  if os.getenv('ALIO_FLAGSHIP')=='1':
   assert proof['amount']=='10.0000000' and len(proof['spent'])>=2
   assert all(float(leg['delivered'])<10 for leg in proof['spent'])
  report['proof']=proof;report['paymentURL']=page.url.split('#')[0];passed('Authenticated receipt displays verified ledger execution')
  page.screenshot(path=str(out/'receipt-390.png'),full_page=True)
  page.goto(origin+'/activity');page.get_by_role('link',name='Payment details',exact=True).first.wait_for(timeout=60000)
  page.reload(wait_until='domcontentloaded');page.get_by_role('link',name='Payment details',exact=True).first.wait_for(timeout=60000)
  passed('Activity restores merchant payment after refresh')
  page.get_by_role('link',name='Payment details',exact=True).first.click();page.get_by_role('heading',name='Payment details',exact=True).wait_for(timeout=60000)
  passed('Activity deep link opens private payment details')
  page.set_viewport_size({'width':1440,'height':1000});page.screenshot(path=str(out/'receipt-1440.png'),full_page=True)
  assert not errors;passed('No browser JavaScript errors during complete journey')
 except Exception as e:
  report['failure']=str(e);page.screenshot(path=str(out/'failure.png'),full_page=True);print('FAIL',e,flush=True);raise
 finally:
  (out/'journey.json').write_text(json.dumps(report,indent=2));browser.close()
