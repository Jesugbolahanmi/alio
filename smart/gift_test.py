"""Offline vendor fixture, online Stellar Testnet. No real Reloadly orders."""
from browser_test import *
os.environ['NODE_OPTIONS']=os.environ.get('NODE_OPTIONS','')+' --import=./tests/fake-reloadly.mjs'
with sync_playwright() as pw:
    opts={'executable_path':os.environ['ALIO_CHROMIUM']} if os.getenv('ALIO_CHROMIUM') else {}
    browser=pw.chromium.launch(**opts)
    server=start()
    try:
        page=browser.new_page(viewport={'width':390,'height':844})
        page.on('pageerror',lambda err:print(str(err)[:190]))
        def click(t):
            print('click',t)
            page.get_by_text(t,exact=True).first.click(timeout=14000)
            page.wait_for_selector('#actions button:enabled',timeout=185000)
            print(page.locator('aside').inner_text()[:250],flush=True)
        page.goto(origin)
        click("Create test wallet")
        if page.get_by_text("Check payment",exact=True).count():click("Check payment")
        click("Gift cards")
        click("Add 10 test USDC (once)")
        click("Review payment")
        assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        click('Sign and pay on Testnet')
        assert 'No Stellar payment submitted' in page.locator('#status').inner_text()
        assert not page.get_by_text('Show sandbox code').count()
        click('Check wallet and orders')
        click('Review payment')
        click('Sign and pay on Testnet')
        if page.get_by_text("Check payment",exact=True).count():click("Check payment")
        click("Show sandbox code")
        assert "SIMULATED-ONLY" in page.locator("#quote").inner_text()
        stop(server);server=start()
        page.reload();page.wait_for_selector('#actions button:enabled')
        click('Gift cards')
        click('Show sandbox code')
        assert "SIMULATED-ONLY" in page.locator("#quote").inner_text()
        print("PASS simulated vendor, lost response, single order, real Stellar payment, gated delivery and recovery")
    finally:
        stop(server);browser.close()
