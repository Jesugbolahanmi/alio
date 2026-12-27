"""Rendered UI inventory; fixture states are explicitly synthetic and never submit payments."""
import os,sys,json,subprocess
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4321');phase=os.getenv('ALIO_UI_PHASE','before');out=Path('evidence/ui-final-refinement')/phase;out.mkdir(parents=True,exist_ok=True)
subprocess.run(['node','scripts/prepare-checkout-ux-fixture.mjs'],check=True)
f=json.loads(Path('.alio-ux-fixture.json').read_text());f['intent']['id']='00000000-0000-4000-8000-000000000001';errors=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 c=b.new_context();page=c.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 for width in [1440,390]:
  page.set_viewport_size({'width':width,'height':900})
  for name,path in [('home','/'),('checkout','/checkout'),('wallet','/#wallet'),('store','/store'),('product','/store/products/focus'),('activity','/activity'),('receipt','/receipt/00000000-0000-4000-8000-000000000001'),('merchants','/merchants'),('developers','/developers'),('services','/services'),('help','/help'),('gifts','/gift-cards')]:
   page.goto(origin+path,wait_until='domcontentloaded');page.wait_for_timeout(180);page.evaluate("async()=>{await document.fonts.ready;for(const i of document.images)i.loading='eager';await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})))}");page.screenshot(path=str(out/f'{name}-{width}.png'),full_page=True)
   if name=='home':
    for i in range(4):page.get_by_role('button',name='Show example step '+str(i+1),exact=False).click();page.screenshot(path=str(out/f'demo-{i+1}-{width}.png'))
   if name=='store' and width==390:page.locator('#nav-drawer summary').click();page.screenshot(path=str(out/'mobile-navigation.png'))
 state={'status':'CREATED','empty':False,'failure':False}
 def api(route):
  d=route.request.post_data_json;a=d['action']
  if a=='checkoutInfo':route.fulfill(json={**f['intent'],'status':state['status'],'proof':{'amount':'1.0000000','hash':'a'*64},'fulfilment':'ready'})
  elif a=='balances':route.fulfill(json={'discovered':[{**r,'eligible':False,'spendable':'0'} if state['empty'] else r for r in f['balances']['discovered']]})
  elif a=='checkoutQuote':route.fulfill(status=409,json={'error':'No eligible route within your limits. No payment submitted.'}) if state['failure'] else route.fulfill(json=f['quote']['payment'])
  elif a=='status':route.fulfill(json={**f['state'],'orders':[{'sku':'focus','amount':'1.0000000','hash':'a'*64,'paymentId':f['intent']['id'],'at':'2026-12-27T12:00:00Z','status':'SETTLED','fulfilment':'ready'}]})
  elif a=='paymentDetails':route.fulfill(json={**f['intent'],'id':f['intent']['id'],'kind':'store','sku':'focus','merchantName':'Alio Studio','merchantId':'alio-store','merchant':f['b'],'description':'Focus clock','orderReference':'SYNTHETIC-UI-ONLY','createdAt':'2026-12-27T12:00:00Z','status':'SETTLED','fulfilment':'ready','proof':{'hash':'a'*64,'spent':[{'asset':{'code':'XLM'},'amount':'0.3600000'},{'asset':{'code':'EURC'},'amount':'0.4000000'}]}})
  elif a=='activity':route.fulfill(json={'payments':[]})
  else:raise AssertionError('Visual fixture cannot perform '+a)
 page.route(origin+'/api',api);page.route(origin+'/api/external',lambda r:r.fulfill(json=[]))
 page.evaluate("""async f=>{await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readwrite');t.objectStore('keys').put({kind:'demo',b:f.b,token:'0'.repeat(64)},'active');t.oncomplete=()=>{db.close();resolve()}}})}""",f)
 for width in [1440,390]:
  page.set_viewport_size({'width':width,'height':900})
  for name,st,empty,failure in [('breakdown','CREATED',False,False),('empty-wallet','CREATED',True,False),('pending','SUBMITTED',False,False),('success','SETTLED',False,False),('failure','CREATED',False,True)]:
   state.update(status=st,empty=empty,failure=failure);page.goto(origin+'/pay/00000000-0000-4000-8000-000000000001#synthetic',wait_until='domcontentloaded');page.wait_for_timeout(200);page.screenshot(path=str(out/f'{name}-{width}.png'),full_page=True)
   if name=='breakdown':page.get_by_role('button',name='Change payment assets',exact=True).click();page.screenshot(path=str(out/f'manual-assets-{width}.png'),full_page=True)
  page.goto(origin+'/#wallet',wait_until='domcontentloaded');page.wait_for_timeout(200);page.screenshot(path=str(out/f'connected-wallet-{width}.png'),full_page=True)
  for name,path in [('activity-populated','/activity'),('receipt-populated','/receipt/'+f['intent']['id'])]:
   page.goto(origin+path,wait_until='domcontentloaded');page.wait_for_timeout(300);page.screenshot(path=str(out/f'{name}-{width}.png'),full_page=True)
 b.close()
(out/'capture.json').write_text(json.dumps({'origin':origin,'phase':phase,'classification':'Disconnected real pages plus synthetic authorized-state fixtures; no payments','errors':errors},indent=2));print('Captured '+str(len(list(out.glob('*.png'))))+' UI states; console errors: '+str(len(errors)))
