"""Anonymous final-release smoke test. No API stubs, wallet connection or payments."""
import sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
expect.set_options(timeout=30000)
origin=os.environ['ALIO_TEST_ORIGIN'];label=os.getenv('ALIO_TEST_LABEL','production');errors=[];checks=[];headers={};out=Path('evidence/ui-final-refinement')/label;out.mkdir(parents=True,exist_ok=True)
if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);page=b.new_page(viewport={'width':1366,'height':768},extra_http_headers=headers);page.on('pageerror',lambda e:errors.append(str(e)))
 config=page.request.get(origin+'/config').json();assert config['build']['commit']==os.environ['ALIO_EXPECT_COMMIT']
 page.goto(origin,wait_until='domcontentloaded');demo=page.locator('.payment-demo');demo.scroll_into_view_if_needed();expect(demo).to_have_attribute('data-playing','true');assert demo.count()==1;checks.append('One visible automatic demonstration')
 for amount in ['5','10']:
  page.goto(origin+'/checkout',wait_until='domcontentloaded');page.get_by_label('Sandbox payment amount').select_option(amount);page.get_by_role('link',name='Connect my wallet',exact=True).click();expect(page.locator('#flow-context')).to_contain_text(amount+' test USDC');assert 'QR Studio' not in page.locator('#flow-view').inner_text();page.reload(wait_until='domcontentloaded');expect(page.locator('#flow-context')).to_contain_text(amount+' test USDC')
 checks.append('Actual anonymous 5/10 wallet context survives refresh without unrelated product')
 page.goto(origin+'/developers#supported-assets',wait_until='domcontentloaded');expect(page.locator('#supported-assets')).to_be_visible();assert page.locator('.document-asset').count()==3;checks.append('Actual supported-assets documentation route')
 for width in [320,390,430,1366]:
  page.set_viewport_size({'width':width,'height':844});page.goto(origin,wait_until='networkidle');expect(page.locator('.payment-demo')).to_be_visible();assert page.locator('.header .network').is_visible();assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');page.evaluate('document.fonts.ready');page.screenshot(path=str(out/f'actual-home-{width}.png'),full_page=True)
 checks.append('Visible Testnet and no horizontal overflow at 320/390/430/1366');b.close()
assert not errors,errors
result={'origin':origin,'build':config['build'],'classification':'Actual anonymous page requests (preview automation header only where configured); no wallet or payment operations','checks':checks,'errors':errors,'newPayments':0};out=Path('evidence/ui-final-refinement')/label;out.mkdir(parents=True,exist_ok=True);(out/'final-smoke.json').write_text(json.dumps(result,indent=2));print(json.dumps(result))
