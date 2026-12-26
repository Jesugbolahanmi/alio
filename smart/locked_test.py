from browser_test import *
for k in ['RELOADLY_TEST_CLIENT_ID','RELOADLY_TEST_CLIENT_SECRET']:
    os.environ.pop(k,None)
with sync_playwright() as pw:
    opts={'executable_path':os.environ['ALIO_CHROMIUM']} if os.getenv('ALIO_CHROMIUM') else {}
    browser=pw.chromium.launch(**opts)
    server=start()
    try:
        page=browser.new_page(viewport={'width':1280,'height':850})
        page.goto(origin)
        page.get_by_text('Gift cards',exact=True).first.click()
        page.get_by_text('Refresh catalog',exact=True).wait_for()
        assert 'Checkout is locked' in page.locator('aside').inner_text()
        assert 'Sign and pay' not in page.locator('aside').inner_text()
        page.screenshot(path='.alio-locked.png',full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        for x in ['books','api','gifts']:
            page.locator('[data-tab="'+x+'"]').click()
            page.wait_for_selector('#actions button:enabled')
            assert page.evaluate("document.documentElement.scrollWidth<=innerWidth")
        page.locator('[data-tab="books"]').click()
        page.fill('#search','invoice')
        assert page.locator('#title').inner_text()=='Invoice desk'
        page.fill('#search','nothing-matches-this')
        assert not page.locator('aside').is_visible()
        page.fill('#search','')
        page.select_option('#category','Books')
        assert page.locator('#title').inner_text()=='Pride and Prejudice'
        assert page.locator('#source').is_visible()
        page.click('#next')
        assert page.locator('.pick').count()==4
        page.select_option('#category','All')
        assert page.locator('#title').inner_text()=='QR Studio API'
        print('PASS mobile navigation and locked gift cards')
    finally:
        stop(server);browser.close()
