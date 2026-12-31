"""Synthetic hosted-checkout journeys. No network payment or wallet extension signing."""
import sys,json,os,subprocess
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright,expect
subprocess.run(['node','scripts/prepare-checkout-ux-fixture.mjs'],check=True)
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4320');f=json.loads(Path('.alio-ux-fixture.json').read_text())
out=Path('evidence/checkout-ux')/os.getenv('ALIO_UX_LABEL','local');out.mkdir(parents=True,exist_ok=True)
checks=[];errors=[];actions=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 headers={}
 if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
 ctx=b.new_context(viewport={'width':1440,'height':1000},extra_http_headers=headers);page=ctx.new_page();page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(origin);expect(page.locator('.wallet-summary')).to_be_visible();expect(page.locator('.payment-demo')).to_have_count(1)
 demo=page.locator('.payment-demo');demo.scroll_into_view_if_needed();expect(demo).to_have_attribute('data-playing','true');page.get_by_role('button',name='Pause payment demonstration',exact=True).click();before=demo.get_attribute('data-elapsed');page.wait_for_timeout(300);assert before==demo.get_attribute('data-elapsed');page.get_by_role('button',name='Resume payment demonstration',exact=True).click();checks.append('One autoplay demo with explicit pause/resume')
 for width in [320,390,430,1440]:
  page.set_viewport_size({'width':width,'height':900});assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');expect(page.locator('.network')).to_be_visible();page.evaluate("async()=>{for(const i of document.images)i.loading='eager';await Promise.all([...document.images].map(i=>i.decode().catch(()=>{})));await document.fonts.ready}");page.screenshot(path=str(out/f'home-{width}.png'),full_page=True)
 checks.append('Home responsive and Testnet visible at 320/390/430/1440')
 state={'empty':False,'status':'CREATED','reject':False,'direct':False}
 def api(route):
  data=route.request.post_data_json;a=data['action'];actions.append(a)
  if a=='checkoutInfo':route.fulfill(json={**f['intent'],'status':state['status'],'proof':{'amount':'1.0000000','hash':'a'*64},'fulfilment':'ready' if state['status']=='SETTLED' else 'pending'})
  elif a=='balances':route.fulfill(json={'discovered':[{**r,'spendable':'0','eligible':False} if state['empty'] else r for r in f['balances']['discovered']]})
  elif a=='checkoutQuote':route.fulfill(json=f['directQuote'] if state['direct'] else f['quote']['payment'])
  elif a=='checkoutSubmit':
   assert data.get('signedXdr');state['status']='SETTLED';route.fulfill(json={'status':'SETTLED'})
  elif a=='disconnect':route.fulfill(json={})
  else:raise AssertionError('Unexpected action: '+a)
 page.route(origin+'/api',api)
 page.route(origin+'/freighter.mjs',lambda route:route.fulfill(content_type='text/javascript',body='export async function getNetworkDetails(){return {networkPassphrase:StellarSdk.Networks.TESTNET}};export async function getAddress(){return {address:'+json.dumps(f['b'])+'}};export async function signTransaction(){if(window.holdSignature)await new Promise(resolve=>window.releaseSignature=resolve);return window.rejectSignature?{error:"User rejected"}:{signedTxXdr:'+json.dumps(f['signed'])+',signerAddress:'+json.dumps(f['b'])+'}}'))

 page.evaluate("""async f=>{const key=await crypto.subtle.importKey('pkcs8',Uint8Array.from(atob(f.seed),c=>c.charCodeAt(0)),{name:'Ed25519'},false,['sign']);await new Promise(resolve=>{const o=indexedDB.open('alio-store-v5',1);o.onupgradeneeded=()=>o.result.createObjectStore('keys');o.onsuccess=()=>{const db=o.result,t=db.transaction('keys','readwrite');t.objectStore('keys').put({kind:'freighter',b:f.b,token:'0'.repeat(64),key},'active');t.oncomplete=()=>{db.close();resolve()}}})}""",f)
 page.goto(origin+'/pay/00000000-0000-4000-8000-000000000001#synthetic');expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_visible();expect(page.locator('.quote-leg')).to_have_count(2);expect(page.get_by_text('Merchant receives exactly')).to_be_visible();expect(page.locator('.asset-editor')).to_have_count(0)
 page.get_by_text('Exchange and asset details',exact=True).click();expect(page.locator('.payment-facts').first).to_be_visible();assert page.locator('#checkout-details pre').count()==0;expect(page.locator('.payment-facts').first).to_contain_text('Maximum you authorize')
 page.get_by_text('Exchange and asset details',exact=True).click();expect(page.get_by_text('From your wallet',exact=True)).to_be_visible();expect(page.get_by_text('Maximum you approve:',exact=False).first).to_be_visible()
 for width in [320,390,430,1440]:
  page.set_viewport_size({'width':width,'height':1000});page.evaluate('scrollTo(0,0)');assert page.evaluate('document.documentElement.scrollWidth<=innerWidth');expect(page.locator('.header .badge')).to_be_visible();pay=page.get_by_role('button',name='Approve payment',exact=True);pay.scroll_into_view_if_needed();expect(pay).to_be_in_viewport();page.evaluate('scrollTo(0,0)');page.screenshot(path=str(out/f'checkout-{width}.png'),full_page=True)
 checks.append('Plain-language wallet debit, spending caps and merchant credit; compact review at 320/390/430/1440; readable optional details')
 assert page.locator('.header').evaluate("e=>getComputedStyle(e).backgroundColor")=="rgb(255, 255, 255)"
 checks.append('Split source maximums and exact settlement before Pay; no asset editor in recommendation; mobile action reachable')
 page.get_by_role('button',name='Change payment assets',exact=True).click();expect(page.locator('.payment-asset-settings')).to_be_visible();page.get_by_label('Choose assets and limits myself').check();expect(page.get_by_label('Maximum XLM to spend')).to_be_visible();page.get_by_label('Maximum XLM to spend').fill('0.5');page.get_by_label('Maximum XLM to spend').blur();page.get_by_role('button',name='Review payment',exact=True).click();expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_visible();checks.append('Advanced source controls, caps and fresh review available beneath primary action')
 page.evaluate('window.rejectSignature=true');page.get_by_role('button',name='Approve payment',exact=True).click();expect(page.locator('#checkout-status')).to_contain_text('No payment was submitted.');expect(page.locator('#stage')).to_have_text('Payment not sent');assert actions.count('checkoutSubmit')==0;checks.append('Simulated extension rejection exits waiting state and submits no payment');page.evaluate('window.rejectSignature=false;window.holdSignature=true');page.get_by_role('button',name='Approve payment',exact=True).click();expect(page.locator('#stage')).to_have_text('Approve in your wallet');expect(page.get_by_text('Open the Freighter / Varial extension',exact=False)).to_be_visible();assert actions.count('checkoutSubmit')==0;expect(page.get_by_role('button',name='Change payment assets',exact=True)).to_be_disabled();expect(page.get_by_role('button',name='Disconnect wallet',exact=True)).to_be_disabled();page.wait_for_timeout(1100);expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_disabled();page.screenshot(path=str(out/'wallet-approval.png'),full_page=True);page.evaluate('window.releaseSignature()');expect(page.locator('#stage')).to_have_text('Payment independently confirmed');expect(page.get_by_role('link',name='View receipt',exact=True)).to_be_visible();assert actions.count('checkoutSubmit')==1;page.reload();expect(page.locator('#stage')).to_have_text('Payment independently confirmed');assert actions.count('checkoutSubmit')==1;checks.append('Synthetic signing, single submit, confirmation, receipt and refresh without resubmission')
 assert page.locator('#checkout-details pre').count()==0;page.get_by_text('Actual payment details',exact=True).click();expect(page.locator('.payment-facts')).to_contain_text('Transaction reference');checks.append('Confirmed receipt uses readable payment facts without raw JSON')
 state['status']='SUBMITTED';page.reload();expect(page.get_by_role('button',name='Check payment',exact=True)).to_be_visible();assert page.get_by_role('button',name='Approve payment',exact=True).count()==0;checks.append('Uncertain payment offers status check, never a second payment')
 state['status']='CREATED';state['empty']=True;count=actions.count('checkoutQuote');page.reload();expect(page.locator('#stage')).to_have_text('Your wallet has no spendable assets');assert actions.count('checkoutQuote')==count;expect(page.get_by_role('button',name='Reconnect wallet',exact=True)).to_be_visible();expect(page.get_by_role('link',name='Open the official Testnet faucet')).to_be_visible();page.screenshot(path=str(out/'empty-wallet-430.png'),full_page=True);checks.append('Zero spendable balance performs no route search and offers funding/reconnect')
 state['empty']=False;state['direct']=True;page.reload();expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_visible();expect(page.locator('.quote-leg')).to_have_count(1);expect(page.locator('.checkout-guidance')).to_have_text('Use the asset below to pay the merchant.');page.get_by_text('Exchange and asset details',exact=True).click();expect(page.locator('.payment-facts')).to_contain_text('Direct USDC payment');assert page.locator('#checkout-details pre').count()==0;page.screenshot(path=str(out/'direct-usdc.png'),full_page=True);assert actions.count('checkoutSubmit')==1;checks.append('Single USDC review has one debit and explains that no conversion is needed; no further submit');page.clock.install();page.clock.fast_forward(200000);expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_disabled();checks.append('Expired quote disables payment')
 b.close()
assert not errors,errors
(out/'results.json').write_text(json.dumps({'classification':'Synthetic browser integration; no on-chain payment claimed','checks':checks,'errors':errors,'actions':actions},indent=2));print(json.dumps({'passed':len(checks),'checks':checks,'errors':errors},indent=2))


