import os,json
from pathlib import Path
from playwright.sync_api import sync_playwright
out=Path('evidence/restructuring/manual');out.mkdir(parents=True,exist_ok=True)
report={'mode':'Actual Testnet balances and live quotes; no payment submitted','checks':[]}
with sync_playwright() as p:
 b=p.chromium.launch_persistent_context('.alio-restructure-browser-local',executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1440,'height':1000});page=b.pages[0]
 try:
  page.goto('http://127.0.0.1:4319/checkout');page.get_by_role('button',name='Continue to payment',exact=True).wait_for(timeout=60000);page.get_by_role('button',name='Continue to payment',exact=True).click();page.get_by_text('Choose assets and limits myself',exact=False).wait_for(timeout=60000);page.get_by_label('Choose assets and limits myself').check()
  page.get_by_label('Maximum USDC to spend',exact=True).wait_for(timeout=60000)
  for a in ['INK','XLM']:
   page.locator('.asset-editor').filter(has=page.locator('label',has_text=a).first).locator('input[type=checkbox]').uncheck()
  page.get_by_label('Maximum USDC to spend',exact=True).fill('0.5');page.get_by_label('Maximum USDC to spend',exact=True).blur();page.get_by_role('button',name='Find payment options',exact=True).click();page.get_by_text('Insufficient spendable balance or executable liquidity for the selected assets',exact=True).wait_for(timeout=60000);report['checks'].append('Excluded assets stay unchecked and capped selection cannot cover order')
  page.get_by_label('Maximum USDC to spend',exact=True).fill('1');page.get_by_label('Maximum USDC to spend',exact=True).blur();page.get_by_role('button',name='Find payment options',exact=True).click();page.get_by_role('button',name='Approve payment',exact=True).wait_for(timeout=60000);assert page.locator('.quote-leg').count()==1;assert '1.0000000 USDC' in page.locator('.quote-leg').inner_text();report['checks'].append('Updated source cap produces a live quote using only the authorized USDC asset')
  for w in [390,1440]:page.set_viewport_size({'width':w,'height':900});page.screenshot(path=str(out/('review-'+str(w)+'.png')),full_page=True)
  report['status']='pass';print('PASS manual selection',len(report['checks']),'checks; zero submissions',flush=True)
 except Exception as e:report['status']='fail';report['error']=str(e);page.screenshot(path=str(out/'failure.png'),full_page=True);raise
 finally:(out/'results.json').write_text(json.dumps(report,indent=2));b.close()
