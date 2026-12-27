"""Read-only UI acceptance for the dedicated automated Testnet buyer only."""
import sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
origin=os.environ['ALIO_TEST_ORIGIN'];label=os.environ['ALIO_COBALT_LABEL'];journal=json.loads(Path(os.environ['ALIO_COBALT_JOURNAL']).read_text());out=Path('evidence/alio-cobalt')/label/'purchased';out.mkdir(parents=True,exist_ok=True)
headers={}
if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);ctx=b.new_context(extra_http_headers=headers,viewport={'width':1440,'height':900});page=ctx.new_page();page.set_default_timeout(45000);errors=[];actions=[]
 page.on('pageerror',lambda e:errors.append(str(e)))
 page.on('request',lambda r:actions.append(r.post_data_json.get('action')) if r.method=='POST' and r.url.endswith('/api') else None)
 page.goto(origin);page.locator('.payment-demo').wait_for()
 # Session belongs to this stage's dedicated test account; no private key exists
 # in the browser, and no signing or payment controls are invoked by this test.
 page.evaluate("""async w=>{await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readwrite');t.objectStore('keys').put(w,'active');t.oncomplete=()=>{db.close();resolve()}}})}""",{'kind':'readonly-test-session','b':journal['buyer'],'token':journal['token']})
 page.reload();page.locator('.hero-balance').first.wait_for();assert page.locator('.hero-wallet + .payment-demo').count()==1
 for width in [390,1440]:page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.screenshot(path=str(out/f'actual-connected-{width}.png'))
 page.goto(origin+'/#order/focus');page.get_by_role('heading',name='Your purchase is ready',exact=True).wait_for();assert page.get_by_role('button',name='Download product',exact=True).is_visible();page.screenshot(path=str(out/'actual-confirmation.png'),full_page=True)
 page.goto(origin+'/activity');page.get_by_role('heading',name='Activity',exact=True).wait_for();page.screenshot(path=str(out/'actual-activity.png'),full_page=True)
 # Server reconciles and verifies this buyer's actual receipt before rendering.
 r=ctx.request.post(origin+'/api',headers={**headers,'Origin':origin},data={'action':'status','b':journal['buyer'],'token':journal['token']});assert r.ok
 state=r.json();order=next(o for o in state['orders'] if o['sku']=='focus');page.goto(origin+'/receipt/'+order['paymentId']);page.get_by_role('heading',name='Payment receipt',exact=True).wait_for();page.get_by_role('link',name='Access purchase',exact=True).wait_for();page.screenshot(path=str(out/'actual-receipt.png'),full_page=True)
 page.reload();page.get_by_role('link',name='Access purchase',exact=True).wait_for();assert not any(a in ['sign','checkoutSubmit','quote','demoCheckout'] for a in actions);assert not errors
 ctx.close();b.close()
(out/'results.json').write_text(json.dumps({'status':'pass','classification':'Actual dedicated Testnet buyer data from backend; read-only browser, no wallet signature or payment','checks':['Actual connected balances','Demo below actual wallet','Verified confirmation and delivery control','Activity','Private receipt','Receipt after refresh'],'errors':errors,'newPayments':0},indent=2));print('PASS actual dedicated-buyer connected wallet, confirmation, Activity and receipt UI')
