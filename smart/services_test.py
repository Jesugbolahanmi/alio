from browser_test import *
with sync_playwright() as playwright:
    opts = {'executable_path':os.environ['ALIO_CHROMIUM']} if os.getenv('ALIO_CHROMIUM') else {}
    browser=playwright.chromium.launch(**opts)
    server=start()
    try:
        page=browser.new_page(viewport={'width':1280,'height':890},accept_downloads=True)
        page.on("pageerror",lambda e: print("browser error",str(e)[:180]))
        def click(label):
            print('click',label)
            page.get_by_text(label,exact=True).first.click(timeout=16000)
            page.wait_for_selector('#actions button:enabled',timeout=185000)
            print(page.locator('aside').inner_text()[:450],flush=True)
        page.goto(origin)
        click('Create test wallet')
        if page.get_by_text('Check payment',exact=True).count():click('Check payment')
        click('Stellar x402')
        for kind,amount in [('club','0.01'),('remote','0.05')]:
            page.select_option('#service',kind)
            click('Review API payment')
            page.screenshot(path='.alio-'+kind+'-review.png',full_page=True)
            click('Pay '+amount+' test USDC')
            for i in range(3):
                if not page.get_by_text('Check API status',exact=True).count():break
                time.sleep(3);click('Check API status')
            page.screenshot(path='.alio-'+kind+'.png',full_page=True)
            with page.expect_download(timeout=5000) as d:
                page.get_by_text("Save API response").click(timeout=3000)
            data=json.loads(d.value.path().read_text())
            if kind=='club':assert len(data['books'])==10
            else:assert data['network']=='stellar:testnet'
            print("PASS",kind)
        stop(server);server=start();page.reload()
        page.wait_for_selector('#actions button:enabled')
        click('Stellar x402')
        assert page.get_by_text('Save API response').count()
        page.select_option('#service','remote')
        assert page.get_by_text('Save API response').count()
        print('PASS recovery')
    finally:
        stop(server);browser.close()
