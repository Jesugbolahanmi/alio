"""Actual silent browser recording: animation and checkout navigation, no wallet approval."""
import sys,os,json
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4322');out=Path('evidence/ui-final-refinement/motion');out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);c=b.new_context(viewport={'width':1366,'height':768},record_video_dir=str(out),record_video_size={'width':1366,'height':768});page=c.new_page();page.goto(origin);page.locator('.payment-demo').wait_for();page.wait_for_timeout(15000);page.get_by_role('button',name='Pause payment demonstration',exact=True).click();page.wait_for_timeout(600);page.get_by_role('button',name='Resume payment demonstration',exact=True).click();page.wait_for_timeout(500);page.get_by_role('button',name='Replay payment demonstration',exact=True).click();page.wait_for_timeout(600);page.goto(origin+'/checkout');page.get_by_label('Sandbox payment amount').select_option('10');page.get_by_role('link',name='Connect my wallet',exact=True).click();page.wait_for_timeout(1500);assert '10 test USDC' in page.locator('#flow-context').inner_text();video=page.video;page.close();c.close();video.save_as(str(out/'homepage-and-checkout.webm'));b.close()
(out/'recording.json').write_text(json.dumps({'origin':origin,'silent':True,'type':'Actual rendered UI recording','walletConnected':False,'payments':0,'duration':'approximately 20 seconds'},indent=2));print('Recorded actual home motion and preserved 10 USDC wallet context')
