"""Offline Chromium regression: mocked origin; no payment or external request."""
import asyncio
from pathlib import Path
import sys

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT.parent / 'marketplace' / '.python'))
from playwright.async_api import async_playwright

async def main():
    script = (ROOT / 'smart' / 'demo-recovery.mjs').read_text(encoding='utf-8')
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe', args=['--disable-background-networking', '--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])
        context = await browser.new_context(service_workers='block')
        async def route_handler(route):
            url = route.request.url
            if url == 'http://localhost/recovery.mjs':
                await route.fulfill(status=200, content_type='text/javascript', body=script)
            elif url == 'http://localhost/':
                await route.fulfill(status=200, content_type='text/html', body='<title>Offline recovery fixture</title>')
            else:
                await route.abort()
        await context.route('**/*', route_handler)
        a, b = await context.new_page(), await context.new_page()
        await asyncio.gather(a.goto('http://localhost/'), b.goto('http://localhost/'))
        command = """async () => {
          const m=await import('/recovery.mjs');
          return m.withDemoLock(navigator.locks,()=>m.pendingDemo(localStorage,'wallet','1','USDC',()=>crypto.randomUUID()));
        }"""
        one, two = await asyncio.gather(a.evaluate(command), b.evaluate(command))
        assert one == two
        await a.reload()
        assert await a.evaluate(command) == one
        checkout = '22222222-2222-4222-8222-222222222222'
        await b.evaluate("""async ([id,checkout])=>{const m=await import('/recovery.mjs');
          await m.withDemoLock(navigator.locks,()=>m.recordDemoCheckout(localStorage,'wallet','1','USDC',id,'/pay/'+checkout+'#'+'a'.repeat(64)));
        }""", [one, checkout])
        assert await a.evaluate(command) == one
        await a.evaluate("""async checkout=>{const m=await import('/recovery.mjs');
          await m.withDemoLock(navigator.locks,()=>m.completeDemoRecovery(localStorage,checkout));
          await m.withDemoLock(navigator.locks,()=>m.startAnotherDemo(localStorage,'wallet','1','USDC'));
        }""", checkout)
        assert await b.evaluate(command) != one
        await browser.close()
    print('PASS: Chromium cross-tab coordination, refresh, lost response and explicit replacement')

asyncio.run(main())
