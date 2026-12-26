"""Reopen the already paid production wallet after a new deployment/session."""
from playwright.sync_api import sync_playwright
from pathlib import Path
import json,hashlib,os
origin='https://alio-sage.vercel.app'
out=Path('evidence/hosted-checkout/production');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as pw:
 b=pw.chromium.launch_persistent_context('.alio-browser-hosted',executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000},accept_downloads=True)
 p=b.pages[0];p.goto(origin+'/#purchases');p.locator('.order-row').first.wait_for(timeout=30000)
 public=p.evaluate('''async()=>{const db=await new Promise(ok=>{const r=indexedDB.open('alio-store-v5',1);r.onsuccess=()=>ok(r.result)});const w=await new Promise(ok=>{const r=db.transaction('keys').objectStore('keys').get('active');r.onsuccess=()=>ok(r.result)});db.close();return (await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action:'status',b:w.b,token:w.token})})).json()}''')
 (out/'public-orders.json').write_text(json.dumps(public,indent=2))
 p.goto(origin+'/#order/pride-and-prejudice');p.get_by_role('button',name='Download book + guide',exact=True).wait_for(timeout=30000)
 with p.expect_download(timeout=30000) as d:p.get_by_role('button',name='Download book + guide',exact=True).click()
 digest=hashlib.sha256(d.value.path().read_bytes()).hexdigest()
 expected=next(x for x in json.loads(Path('catalog.json').read_text()) if x['sku']=='pride-and-prejudice')['digest']
 assert digest==expected
 p.evaluate('document.activeElement?.blur()')
 p.screenshot(path=str(out/'restored-1440.png'),full_page=True)
 for width in [320,375,390,430,768,1024,1280,1440,1920]:
  p.set_viewport_size({'width':width,'height':1000})
  assert not p.evaluate('document.documentElement.scrollWidth>innerWidth')
  if width==390:p.screenshot(path=str(out/'restored-390.png'),full_page=True)
 result={'origin':origin,'status':'pass','newBrowserSession':True,'afterDeployment':os.getenv('ALIO_VERIFIED_DEPLOYMENT','not specified'),'afterRedeployment':os.getenv('ALIO_VERIFY_AFTER_REDEPLOY')=='1','downloadDigest':digest,'additionalPayments':0,'responsiveWidths':[320,375,390,430,768,1024,1280,1440,1920],'orders':[{'sku':o['sku'],'hash':o['hash']} for o in public['orders']]}
 (out/'recovery.json').write_text(json.dumps(result,indent=2))
 print('PASS new hosted browser session, protected re-download and nine responsive widths')
 print('Production receipt',public['orders'][0]['hash'])
 b.close()
