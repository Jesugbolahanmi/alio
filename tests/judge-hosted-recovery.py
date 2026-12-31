"""Recover the single authorized hosted purchase. Never signs or pays."""
import ast,asyncio,hashlib,json,re,subprocess,sys,tempfile,uuid
from pathlib import Path
ROOT=Path(__file__).resolve().parent.parent
sys.path.insert(0,str(ROOT.parent/'marketplace/.python'))
from playwright.async_api import async_playwright,expect
ORIGIN='https://alio-iju2cy8ig-jesugbolahanmis-projects.vercel.app'
PRIOR=ROOT/'evidence/judge-preparation/hosted-bounded-546qfwdr'
prior=json.loads(sorted(PRIOR.glob('live-browser-*.json'))[-1].read_text())
assert prior['paymentSubmitCount']==prior['preparationSubmitCount']==1
assert prior['paymentResponses'][0]['status']=='SETTLED'
assert prior['download']['reDownloadMatches']
OUTPUT=Path(tempfile.mkdtemp(prefix='hosted-readonly-',dir=ROOT/'evidence/judge-stabilization'))
(OUTPUT/'.gitignore').write_text('transport/\n')
READ_ONLY_RECOVERY=True
tree=ast.parse((ROOT/'tests/judge-preparation-live-browser.py').read_text())
node=next(n for n in tree.body if isinstance(n,ast.AsyncFunctionDef) and n.name=='hosted_transport')
exec(compile(ast.Module(body=[node],type_ignores=[]),'<reviewed hosted transport>','exec'))
checkout=None
for f in (PRIOR/'transport').glob('*.request'):
    if json.loads(f.read_bytes()).get('action')=='demoCheckout':
        checkout=json.loads(f.with_suffix('.body').read_bytes())['checkoutURL']
assert checkout
path,token=checkout.split('#');URL=ORIGIN+path+'?judge=USDC#'+token
async def main():
    report={'scope':'read-only hosted browser recovery; signed actions forbidden','passed':False}
    async with async_playwright() as p:
        context=await p.chromium.launch_persistent_context(str(PRIOR/'browser-profile'),executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,viewport={'width':390,'height':844},accept_downloads=True)
        await hosted_transport(context)
        page=await context.new_page();failed=[];errors=[]
        page.on('requestfailed',lambda r:failed.append({'url':r.url.split('#')[0],'failure':r.failure}))
        page.on('pageerror',lambda e:errors.append(str(e)))
        try:
            await page.goto(URL,wait_until='domcontentloaded',timeout=120000)
            await expect(page.locator('#stage')).to_have_text('Payment confirmed. Guide downloaded.',timeout=180000)
            async with page.expect_download(timeout=90000) as download:
                await page.get_by_role('button',name='Download field guide',exact=True).click()
            content=Path(await (await download.value).path()).read_bytes()
            assert hashlib.sha256(content).hexdigest()==prior['download']['sha256']
            await expect(page.locator('#stage')).to_have_text('Payment confirmed. Guide downloaded.',timeout=90000)
            assert not errors,errors
            assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            await page.screenshot(path=str(OUTPUT/'confirmed-390.png'),full_page=True)
            report.update(passed=True,downloadSHA256=prior['download']['sha256'],signedDispatches=0)
            print('PASS read-only hosted browser recovery and matching re-download',flush=True)
        except Exception as e:
            report['blocker']=re.sub(r'#[a-f0-9]{64}','#REDACTED',str(e))[:1000]
            print('READ-ONLY RECOVERY BLOCKED',type(e).__name__,flush=True)
        finally:
            report['failedRequests']=failed;report['pageErrors']=errors
            (OUTPUT/'result.json').write_text(json.dumps(report,indent=2))
            await context.close()
    return report['passed']
if not asyncio.run(main()):raise SystemExit(1)
