"""Store card layout checks against the rendered catalogue; no wallet or payment."""
import os,sys,json
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4320');out=Path('evidence/store-spacing')/os.getenv('ALIO_TEST_LABEL','local');out.mkdir(parents=True,exist_ok=True)
widths=[320,390,430,768,1024,1440];errors=[];checks=[]
geometry="""cards=>cards.flatMap(card=>{const c=card.getBoundingClientRect();return [...card.querySelectorAll('.card-name,.price,.card-meta')].flatMap(el=>{const r=el.getBoundingClientRect();return r.left<c.left+10||r.right>c.right-10||r.bottom>c.bottom-9||el.scrollWidth>el.clientWidth+1?[{text:el.textContent,card:c.toJSON(),textBounds:r.toJSON()}]:[]})})"""
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);page=b.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 for width in widths:
  page.set_viewport_size({'width':width,'height':1000});page.goto(origin+'/store');page.locator('#shelf .pick').first.wait_for();page.evaluate('document.fonts.ready');names=[]
  for n in range(4):
   cards=page.locator('#shelf .pick');names.extend(cards.locator('.card-name').all_text_contents());assert not cards.evaluate_all(geometry),(width,n,cards.evaluate_all(geometry));assert page.evaluate('document.documentElement.scrollWidth<=innerWidth'),(width,n,page.evaluate('({scroll:document.documentElement.scrollWidth,width:innerWidth,elements:[...document.querySelectorAll("body *")].filter(e=>{const r=e.getBoundingClientRect();return r.width&&r.right>innerWidth+.5}).map(e=>({tag:e.tagName,cls:e.className,right:e.getBoundingClientRect().right}))})'))
   if n==0:page.screenshot(path=str(out/f'store-{width}.png'),full_page=True)
   if n<3:page.locator('#next').click();page.wait_for_timeout(100)
  assert len(names)==20 and len(set(names))==20,(width,names);checks.append({'width':width,'allProducts':20,'containedWithPadding':True})
 # Stress real browser wrapping without truncating a long title or format.
 page.set_viewport_size({'width':320,'height':1000});page.goto(origin+'/store');page.locator('#shelf .pick').first.wait_for();page.locator('#shelf .card-name').first.evaluate("el=>el.textContent='Averylongunbrokentitlethatmustwrapwithoutescapingtheproductcard'");page.locator('#shelf .card-meta').first.evaluate("el=>el.textContent='Design / SVG+PNG+JavaScript+Documentation' ");assert not page.locator('#shelf .pick').evaluate_all(geometry);checks.append({'longUnbrokenTitleAndFormat':'pass'})
 page.goto(origin+'/store/products/focus');expect(page.locator('.detail-info h1')).to_have_text('Focus clock');related=page.locator('#detail-view .product-card');expect(related).to_have_count(4);assert not related.evaluate_all(geometry);related.first.click();expect(page.locator('.detail-info h1')).not_to_have_text('Focus clock');checks.append({'relatedCardsAndProductNavigation':'pass'})
 b.close()
assert not errors,errors
result={'origin':origin,'checks':checks,'errors':errors,'payments':0};(out/'results.json').write_text(json.dumps(result,indent=2));print(json.dumps(result,indent=2))
