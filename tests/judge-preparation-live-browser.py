"""Opt-in real Testnet browser journey against the isolated local server only.
No personal browser profile, production URLs, or existing wallet keys are used.
"""
import asyncio, hashlib, json, os, re, sys, time, tempfile, subprocess, uuid
from decimal import Decimal
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT.parent/'marketplace/.python'))
from playwright.async_api import async_playwright, expect
HOSTED='--hosted-origin' in sys.argv
ORIGIN=sys.argv[sys.argv.index('--hosted-origin')+1] if HOSTED else 'http://127.0.0.1:4358'
if HOSTED: assert re.fullmatch(r'https://alio-[a-z0-9]+-jesugbolahanmis-projects\.vercel\.app',ORIGIN)
EVIDENCE=ROOT/'evidence/judge-preparation'
META=json.loads((EVIDENCE/'local-server.json').read_text())
if not HOSTED: assert META['origin']==ORIGIN
if '--live-testnet' not in sys.argv: raise SystemExit('Requires --live-testnet')
if '--fresh-bounded' not in sys.argv: raise SystemExit('Requires --fresh-bounded: one fresh wallet, preparation <=5 XLM, purchase <=5 XLM +0.001 EURC')
if '--resume' in sys.argv: raise SystemExit('Fresh acceptance cannot reuse a prepared wallet; recover uncertain orders separately')
continuing=None
if '--continue-unpaid' in sys.argv:
    continuing=Path(sys.argv[sys.argv.index('--continue-unpaid')+1]).resolve()
    assert continuing.parent==EVIDENCE.resolve() and continuing.name.startswith('fresh-bounded-')
    prior=json.loads(sorted(continuing.glob('live-browser-*.json'))[-1].read_text())
    assert prior['preparationSubmitCount']==1 and prior['paymentSubmitCount']==0
    assert any(v.get('status')=='SETTLED' for v in prior['preparationResponses'])
OUTPUT=Path(tempfile.mkdtemp(prefix='hosted-bounded-' if HOSTED else 'fresh-bounded-',dir=EVIDENCE))
PROFILE=continuing/'browser-profile' if continuing else OUTPUT/'browser-profile'
# This directory contains browser-held disposable keys and is never public evidence.
(PROFILE.parent/'.gitignore').write_text('browser-profile/\ntransport/\n',encoding='utf-8')
report={'scope':('Real hosted Chromium Testnet journey via authenticated Vercel transport; no API mocks' if HOSTED else 'Real local Chromium disposable-wallet Testnet journey; no extension'),'passed':False,'stages':[],'apiTimings':[],'limits':{'preparationXLM':'5','paymentXLM':'5','paymentEURC':'0.001','invoiceUSDC':'1'},'freshProfile':continuing is None,'continuedFrom':continuing.name if continuing else None}
seen={};errors=[]
started=time.perf_counter()
def stage(name):
    report['stages'].append({'name':name,'elapsedSeconds':round(time.perf_counter()-started,3)})
    print(name,flush=True)
async def hosted_transport(context):
    transport=OUTPUT/'transport';transport.mkdir(exist_ok=True)
    cache={};counts={};gate=asyncio.Semaphore(1)
    async def relay(route):
        request=route.request
        if not request.url.startswith(ORIGIN+'/'): return await route.abort()
        path=request.url[len(ORIGIN):]
        if request.method not in ('GET','POST') or (request.method=='POST' and path!='/api'): return await route.abort()
        if request.method=='GET' and request.url in cache:
            status,ct,body=cache[request.url];return await route.fulfill(status=status,content_type=ct,body=body)
        serial=uuid.uuid4().hex;bodyfile=transport/(serial+'.body');headers=transport/(serial+'.headers')
        args=[r'C:\Users\DELL\AppData\Roaming\npm\vercel.cmd','curl',request.url,'--','--silent','--show-error','--max-time','115','--dump-header',str(headers),'--output',str(bodyfile),'--write-out','%{http_code}']
        if request.method=='POST':
            data=request.post_data_json;action=data.get('action')
            if globals().get('READ_ONLY_RECOVERY',False) and action not in ('checkoutInfo','checkoutResource','paymentDetails','balances','activity','status','judgePreparationStatus'):
                raise RuntimeError('Read-only recovery refuses action '+str(action))
            if action in ('sign','judgePreparationSubmit','checkoutSubmit'):
                counts[action]=counts.get(action,0)+1
                # Dispatch journal is private and written before the sole request.
                (transport/'dispatch-counts.json').write_text(json.dumps(counts))
                if counts[action]>1: raise RuntimeError('Refusing a repeated signed dispatch: '+action)
            postfile=transport/(serial+'.request');postfile.write_bytes(request.post_data_buffer)
            args+=['--request','POST','--header','Content-Type: application/json','--header','Origin: '+ORIGIN,'--data-binary','@'+str(postfile)]
        try:
            async with gate: result=await asyncio.to_thread(subprocess.run,args,capture_output=True,text=True,encoding='utf-8',timeout=75)
        except subprocess.TimeoutExpired:
            return await route.fulfill(status=503,json={'error':'Authenticated preview transport timed out. Check the existing payment; no automatic resubmission.'})
        match=re.search(r'(\d{3})\s*$',result.stdout)
        if result.returncode or not match or not bodyfile.exists(): return await route.fulfill(status=503,json={'error':'Authenticated preview transport failed. Check the existing payment before retrying.'})
        status=int(match[1]);ct='application/octet-stream'
        with (transport/'responses.jsonl').open('a',encoding='utf-8') as log: log.write(json.dumps({'path':path,'status':status})+'\n')
        for line in headers.read_text(encoding='utf-8',errors='replace').splitlines():
            if line.lower().startswith('content-type:'):ct=line.split(':',1)[1].strip()
        body=bodyfile.read_bytes()
        if request.method=='GET' and status==200: cache[request.url]=(status,ct,body)
        await route.fulfill(status=status,content_type=ct,body=body)
    await context.route('**/*',relay)

async def main():
    async with async_playwright() as p:
        context=await p.chromium.launch_persistent_context(str(PROFILE),executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':1280,'height':900},accept_downloads=True,reduced_motion='reduce')
        if HOSTED: await hosted_transport(context)
        page=context.pages[0] if context.pages else await context.new_page()
        page.set_default_timeout(90000 if HOSTED else 20000)
        page.on('pageerror',lambda e:errors.append(str(e)))
        page.on('console',lambda m:errors.append('console: '+m.text[:300]) if m.type=='error' else None)
        async def response(r):
            if r.url!=ORIGIN+'/api': return
            try:
                action=r.request.post_data_json.get('action');data=await r.json()
                timing=r.request.timing
                report['apiTimings'].append({'action':action,'httpStatus':r.status,'milliseconds':round(timing.get('responseEnd',0)-max(0,timing.get('requestStart',0)),1)})
                if action in ['balances','judgePreparationQuote','judgePreparationStatus','judgePreparationSubmit','checkoutQuote','checkoutSubmit','checkoutInfo']:
                    seen.setdefault(action,[]).append(data)
            except Exception: pass
        page.on('response',response)
        await context.add_init_script("""window.__setupMessages=[];new MutationObserver(()=>{const s=document.querySelector('#status');if(s?.textContent&&!window.__setupMessages.includes(s.textContent))window.__setupMessages.push(s.textContent)}).observe(document,{childList:true,subtree:true,characterData:true});""")
        try:
            print('Evidence directory: '+str(OUTPUT),flush=True)
            stage('Opening the first-time Judge Demo')
            await page.goto(ORIGIN+'/demo',wait_until='networkidle',timeout=120000 if HOSTED else 20000)
            await page.screenshot(path=str(OUTPUT/'live-start-1280.png'),full_page=True)
            if continuing is None:
                await page.get_by_role('link',name='Create a free Testnet wallet',exact=True).click()
                stage('Creating a fresh disposable wallet and trustlines')
                async with page.expect_response(lambda r:r.url==ORIGIN+'/api' and r.request.post_data_json.get('action')=='sign',timeout=120000) as setup_response:
                    await page.get_by_role('button',name='Create a test wallet',exact=True).click()
                await page.wait_for_url(ORIGIN+'/demo',timeout=20000)
                report['setup']={'status':'returned-to-demo-after-ready'}
            await expect(page.locator('#judge-refresh')).to_be_enabled(timeout=45000)
            await expect(page.locator('#judge-balances')).to_contain_text('USDC: 0',timeout=45000)
            stage('Wallet ready; checking EURC preparation status')
            await page.screenshot(path=str(OUTPUT/'live-wallet-ready-1280.png'),full_page=True)
            prep=page.locator('#judge-preparation')
            if await prep.get_by_role('button',name='Check preparation status',exact=True).count():
                # Recovery only: never repeat an uncertain preparation submission.
                for attempt in range(3):
                    await prep.get_by_role('button',name='Check preparation status',exact=True).click()
                    await asyncio.sleep(4)
                    if 'EURC is ready.' in await prep.inner_text():break
                    if not await prep.get_by_role('button',name='Check preparation status',exact=True).count():break
            if continuing: assert 'EURC is ready.' in await prep.inner_text(),'Continuation must recover already confirmed preparation'
            if not continuing and await prep.get_by_role('button',name='Get EURC preparation quote',exact=True).count():
                stage('Reviewing and cancelling one EURC preparation quote')
                await prep.get_by_role('button',name='Get EURC preparation quote',exact=True).click()
                await expect(prep.get_by_role('button',name='Approve EURC preparation',exact=True)).to_be_disabled(timeout=45000)
                await page.screenshot(path=str(OUTPUT/'live-preparation-review-1280.png'),full_page=True)
                await prep.get_by_role('button',name='Cancel preparation review',exact=True).click()
                await expect(prep).to_contain_text('Nothing was submitted.')
                assert not seen.get('judgePreparationSubmit')
                await prep.get_by_role('button',name='Get EURC preparation quote',exact=True).click()
                await expect(prep.locator('input[type=checkbox]')).to_be_visible(timeout=45000)
                await prep.locator('input[type=checkbox]').check()
                preparation_quote=seen['judgePreparationQuote'][-1]['quote']
                assert preparation_quote['network']=='testnet' and Decimal(preparation_quote['cap'])<=Decimal('5') and Decimal('0')<Decimal(preparation_quote['amount'])<=Decimal('0.001')
                stage('Approving one bounded EURC preparation, maximum 5 XLM')
                await prep.get_by_role('button',name='Approve EURC preparation',exact=True).click()
                try: await expect(prep).to_contain_text('EURC is ready.',timeout=55000)
                except AssertionError:
                    for attempt in range(3):
                        if not await prep.get_by_role('button',name='Check preparation status',exact=True).count():break
                        await prep.get_by_role('button',name='Check preparation status',exact=True).click();await asyncio.sleep(4)
                        if 'EURC is ready.' in await prep.inner_text():break
                    await expect(prep).to_contain_text('EURC is ready.',timeout=5000)
            await expect(prep).to_contain_text('EURC is ready.',timeout=10000)
            stage('Preparation confirmed; reviewing the two-asset purchase')
            await expect(page.locator('#judge-refresh')).to_be_enabled(timeout=45000)
            await page.locator('#judge-refresh').click()
            await expect(page.locator('#judge-checkout-step')).to_be_visible(timeout=45000)
            report['startingBalances']=seen['balances'][-1]['discovered']
            assert next(r for r in report['startingBalances'] if r['asset']['code']=='USDC')['balance']=='0.0000000'
            await page.get_by_text('Optional spending limits',exact=True).click()
            await page.get_by_label('Demo maximum XLM',exact=True).fill('5')
            await page.get_by_label('Demo maximum XLM',exact=True).blur()
            await page.get_by_label('Demo maximum EURC',exact=True).fill(str(min(Decimal('0.001'),Decimal(next(r for r in report['startingBalances'] if r['asset']['code']=='EURC')['spendable']))))
            await page.get_by_label('Demo maximum EURC',exact=True).blur()
            await page.locator('#judge-consent').check()
            await page.locator('#judge-start').click()
            await page.wait_for_url(re.compile(r'.*/pay/'),timeout=30000)
            for attempt in range(3):
                await expect(page.locator('#stage')).not_to_have_text('Loading your checkout',timeout=45000)
                await expect(page.locator('#stage')).not_to_have_text('Finding executable payment routes',timeout=60000)
                await page.wait_for_function("() => document.querySelector('#checkout-actions')?.children.length > 0", timeout=90000)
                if await page.get_by_role('button',name='Approve payment',exact=True).count():break
                cap=page.get_by_role('button',name=re.compile(r'^Cap .* and requote$'))
                if await cap.count():await cap.click()
                else:raise RuntimeError('No approvable two-source quote: '+await page.locator('#stage').inner_text())
            await expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_enabled(timeout=45000)
            await page.screenshot(path=str(OUTPUT/'live-payment-review-1280.png'),full_page=True)
            stage('Cancelling the purchase review before any payment')
            await page.get_by_role('button',name='Cancel review',exact=True).click()
            assert not seen.get('checkoutSubmit')
            await page.get_by_role('button',name='Review again',exact=True).click()
            await expect(page.get_by_role('button',name='Approve payment',exact=True)).to_be_enabled(timeout=60000)
            report['paymentQuote']=seen['checkoutQuote'][-1]
            assert {leg['asset']['code'] for leg in report['paymentQuote']['legs']}=={'EURC','XLM'}
            q=report['paymentQuote'];assert q['network']=='testnet' and Decimal(q['amount'])==Decimal('1') and len(q['legs'])==2
            for leg in q['legs']:
                assert Decimal(leg['max'])>0 and Decimal(leg['max'])<=Decimal('5' if leg['asset']['code']=='XLM' else '0.001')
            assert sum(Decimal(leg['out']) for leg in q['legs'])==Decimal('1')
            stage('Approving one payment for exactly 1 USDC')
            await page.get_by_role('button',name='Approve payment',exact=True).click()
            try: await expect(page.get_by_role('button',name='Download field guide',exact=True)).to_be_visible(timeout=90000)
            except AssertionError:
                for attempt in range(3):
                    check=page.get_by_role('button',name=re.compile(r'^Check (existing payment|payment)$'))
                    if not await check.count():break
                    await check.first.click();await asyncio.sleep(4)
                    if await page.get_by_role('button',name='Download field guide',exact=True).count():break
                await expect(page.get_by_role('button',name='Download field guide',exact=True)).to_be_visible(timeout=10000)
            stage('Payment confirmed; downloading the field guide')
            async with page.expect_download(timeout=20000) as info:await page.get_by_role('button',name='Download field guide',exact=True).click()
            download=await info.value;content=Path(await download.path()).read_bytes()
            (OUTPUT/'live-field-guide.txt').write_bytes(content)
            report['download']={'filename':download.suggested_filename,'sha256':hashlib.sha256(content).hexdigest(),'bytes':len(content)}
            await expect(page.locator('#stage')).to_have_text('Payment confirmed. Guide downloaded.',timeout=30000)
            settled=next(v for v in reversed(seen['checkoutInfo']) if v.get('status')=='SETTLED')
            report['payment']=settled['proof'];report['fulfilment']=settled['fulfilment']
            prep_records=seen.get('judgePreparationSubmit',[])+seen.get('judgePreparationStatus',[])
            report['preparation']=next(v['proof'] for v in reversed(prep_records) if v.get('status')=='SETTLED')
            report['liveJourneySeconds']=round(time.perf_counter()-started,3)
            await page.screenshot(path=str(OUTPUT/'live-confirmed-1280.png'),full_page=True)
            await page.set_viewport_size({'width':390,'height':844})
            assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            await page.screenshot(path=str(OUTPUT/'live-confirmed-390.png'),full_page=True)
            async with page.expect_download() as info:await page.get_by_role('button',name='Download field guide',exact=True).click()
            again=Path(await (await info.value).path()).read_bytes();assert content==again;report['download']['reDownloadMatches']=True
            assert len(seen.get('checkoutSubmit',[]))==1
            assert len(seen.get('judgePreparationSubmit',[]))==(0 if continuing else 1)
            assert not errors,errors
            report['passed']=True
            stage('PASS: confirmed two-source Testnet payment and matching re-download')
        except Exception as e:
            report['blocker']=re.sub(r'#[a-f0-9]{64}','#REDACTED',str(e))[:1200]
            report['visibleStatus']={}
            for selector in ['#judge-status','#judge-preparation','#stage','#checkout-status','#status']:
                if await page.locator(selector).count():report['visibleStatus'][selector]=await page.locator(selector).inner_text()
            await page.screenshot(path=str(OUTPUT/'live-blocker.png'),full_page=True)
            print('BLOCKED:',type(e).__name__,report['visibleStatus'],flush=True)
        finally:
            report['errors']=errors;report['elapsedSeconds']=round(time.perf_counter()-started,3)
            report['preparationSubmitCount']=len(seen.get('judgePreparationSubmit',[]))
            report['paymentSubmitCount']=len(seen.get('checkoutSubmit',[]))
            report['preparationResponses']=seen.get('judgePreparationSubmit',[])
            report['paymentResponses']=seen.get('checkoutSubmit',[])
            (OUTPUT/('live-browser-'+time.strftime('%Y%m%d-%H%M%S')+'.json')).write_text(json.dumps(report,indent=2),encoding='utf-8')
            await context.close()
    return report['passed']
if not asyncio.run(asyncio.wait_for(main(),timeout=720 if HOSTED else 420)):raise SystemExit(1)
