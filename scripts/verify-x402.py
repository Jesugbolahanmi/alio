"""Preserved x402 adapter exercised against real Testnet endpoints; no mocks."""
import json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('evidence/x402-live');out.mkdir(parents=True,exist_ok=True)
report={'origin':'http://127.0.0.1:4319','mode':'live Testnet','tests':[]}
with sync_playwright() as pw:
 b=pw.chromium.launch_persistent_context('.alio-browser-local',executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000})
 p=b.pages[0]
 try:
  p.goto(report['origin']+'/#api');p.get_by_role('heading',name='Pay for one response').wait_for(timeout=30000)
  if p.get_by_role('button',name='Add 10 test USDC (once)',exact=True).count():
   p.get_by_role('button',name='Add 10 test USDC (once)',exact=True).click()
   p.get_by_role('button',name='Review API payment',exact=True).wait_for(timeout=90000)
  p.wait_for_selector('#service:enabled',state='attached',timeout=180000)
  for kind,price in [('club','0.01'),('remote','0.05')]:
   try:
    p.locator('#service').select_option(kind,force=True)
    if not p.get_by_role('button',name='Save API response',exact=True).count():
     p.get_by_role('button',name='Review API payment',exact=True).click(timeout=30000)
     p.get_by_role('button',name='Pay '+price+' test USDC',exact=True).click(timeout=90000)
    p.wait_for_timeout(1000)
    for _ in range(45):
     if p.get_by_role('button',name='Save API response',exact=True).count():break
     p.wait_for_timeout(4000)
     if p.get_by_role('button',name='Check API status',exact=True).is_visible():p.get_by_role('button',name='Check API status',exact=True).click()
    if not p.get_by_role('button',name='Save API response',exact=True).count():raise RuntimeError(p.locator('#status').inner_text() or 'No verified response appeared')
    p.screenshot(path=str(out/(kind+'-1440.png')),full_page=True)
    report['tests'].append({'name':kind,'status':'pass','responseVisible':True,'receiptURL':p.locator('#body a[target="_blank"]').get_attribute('href')})
    print('PASS',kind,flush=True)
   except Exception as e:
    report['tests'].append({'name':kind,'status':'failed_or_blocked','error':str(e)})
    print('UNVERIFIED',kind,str(e)[:180],flush=True);break
 except Exception as e:report['error']=str(e);print('UNVERIFIED',str(e)[:180],flush=True)
 finally:
  (out/'browser.json').write_text(json.dumps(report,indent=2));b.close()
