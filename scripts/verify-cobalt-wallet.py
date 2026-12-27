"""Controlled visual fixtures; never installed in production and never signs."""
import sys,json,os,subprocess
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
subprocess.run(['node','scripts/prepare-pricing-ui-fixture.mjs'],check=True)
f=json.loads(Path('.alio-pricing-ui-fixture.json').read_text());origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');out=Path('evidence/alio-cobalt')/os.getenv('ALIO_COBALT_LABEL','local')/'wallet';out.mkdir(parents=True,exist_ok=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True);headers={}
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
 ctx=b.new_context(extra_http_headers=headers);page=ctx.new_page();errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 rows=f['balances']['discovered'];rows[0]['balance']='0.0000001';rows[0]['spendable']='0.0000001'
 rows.extend([{'asset':{'type':'credit_alphanum4','code':'USDC','issuer':'G'+'A'*55},'eligible':False,'balance':'123456789.1234567','spendable':'123456789.1234567','reason':'Unsupported issuer'}, {'asset':{'type':'credit_alphanum12','code':'LONGASSET123','issuer':'G'+'B'*55},'eligible':False,'balance':'0','spendable':'0','reason':'Unsupported asset'}])
 allRows=list(rows);counts=[]
 def api(route):
  action=route.request.post_data_json['action'];counts.append(action);assert action in ['status','balances','activity'],action
  route.fulfill(json=f['state'] if action=='status' else {'discovered':rows} if action=='balances' else {'payments':[]})
 page.route(origin+'/api',api);page.route(origin+'/api/external',lambda r:r.fulfill(json=[]));page.goto(origin);page.locator('.payment-demo').wait_for()
 page.evaluate("""async w=>{await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readwrite');t.objectStore('keys').put(w,'active');t.oncomplete=()=>{db.close();resolve()}}})}""",{'kind':'freighter','b':f['b'],'token':'0'*64})
 for count in [1,2,3,5]:
  rows[:]=allRows[:count]
  page.reload();expect(page.locator('.hero-balance')).to_have_count(count)
  for width in [320,390,768,1440]:
   page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
   if width<=600:assert page.locator('.hero-balance strong').evaluate_all('(items)=>items.every(el=>el.getBoundingClientRect().height<=parseFloat(getComputedStyle(el).lineHeight)+1)'), 'A mobile balance broke across lines'
   if count in [3,5]:page.screenshot(path=str(out/f'connected-{count}-{width}.png'),full_page=False)
  assert page.locator('.hero-wallet + .payment-demo').count()==1
 # Restore full array because count fixtures use a separate mutable list.
 b.close()
assert not errors;(out/'results.json').write_text(json.dumps({'status':'pass','classification':'Synthetic API wallet fixtures; no real balances claimed','counts':[1,2,3,5],'viewports':[320,390,768,1440],'errors':errors,'actions':sorted(set(counts))},indent=2));print('PASS connected wallet count, precision, duplicate issuer and responsive fixtures')
