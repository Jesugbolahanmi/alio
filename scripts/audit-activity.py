"""UI-only synthetic paid/delivery-pending history. No real session or payment."""
import sys,json,os
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
buyer='GCAJFOO2EKOTNB477AHCTRAGYI4UJ4GOZVL6DXMI267UREP4ONRJ4WAN'
state={'status':'ready','mode':'external','b':buyer,'orders':[{'sku':'gift-1-US-1','card':{'title':'Synthetic pending gift'},'hash':'a'*64,'fulfilment':'delivery_pending'}], 'services':[]}
checks=[]
output=Path(os.getenv('ALIO_AUDIT_OUTPUT','evidence/phase-2/build-audit'));(output/'local').mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 context=browser.new_context(viewport={'width':1440,'height':1000})
 page=context.new_page()
 page.goto('http://127.0.0.1:4319/')
 page.evaluate('''async ({buyer})=>{await new Promise((resolve,reject)=>{const req=indexedDB.open('alio-store-v5',1);req.onupgradeneeded=()=>req.result.createObjectStore('keys');req.onsuccess=()=>{const db=req.result,tx=db.transaction('keys','readwrite');tx.objectStore('keys').put({kind:'freighter',b:buyer,token:'0'.repeat(64)},'active');tx.oncomplete=()=>{db.close();resolve()};tx.onerror=()=>reject(tx.error)}})}''',{'buyer':buyer})
 def mock(route):
  action=route.request.post_data_json.get('action')
  route.fulfill(status=200,content_type='application/json',body=json.dumps({'payments':[]} if action=='activity' else state))
 page.route('**/api',mock)
 page.goto('http://127.0.0.1:4319/activity')
 page.get_by_role('button',name='Ready',exact=True).click()
 ready=page.locator('#purchase-view').inner_text()
 checks.append({'name':'Ready filter excludes delivery-pending gift','pass':'Synthetic pending gift' not in ready,'visibleText':ready})
 page.screenshot(path=str(output/'local/activity-ready-filter.png'),full_page=True)
 page.get_by_role('button',name='Needs review',exact=True).click()
 review=page.locator('#purchase-view').inner_text()
 checks.append({'name':'Needs review includes paid delivery-pending gift','pass':'Synthetic pending gift' in review,'visibleText':review})
 page.screenshot(path=str(output/'local/activity-review-filter.png'),full_page=True)
 browser.close()
report={'classification':'Mocked UI state; no real supplier order or payment', 'checks':checks}
(output/'activity.json').write_text(json.dumps(report,indent=2),encoding='utf-8')
print(json.dumps(report))
