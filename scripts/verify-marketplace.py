"""Real browser journey using disposable Stellar Testnet funds. No mocked API routes."""
import os, json, hashlib, time
import http.cookiejar
from pathlib import Path
from playwright.sync_api import sync_playwright

origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319')
out=Path(('evidence/hosted-checkout/production' if 'alio-sage.vercel.app' in origin else 'evidence/hosted-checkout/preview') if origin.startswith('https:') else 'evidence/marketplace-checkout')
out.mkdir(parents=True,exist_ok=True)
report={'origin':origin,'mode':'live Testnet; no API mocking','checks':[]}
def passed(label):
    report['checks'].append({'name':label,'status':'pass'})
    (out/'browser.json').write_text(json.dumps(report,indent=2))
    print('PASS',label,flush=True)

with sync_playwright() as pw:
    browser=pw.chromium.launch_persistent_context('.alio-browser-'+('hosted' if origin.startswith('https:') else 'local'),
        executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True,
        viewport={'width':1440,'height':1000},accept_downloads=True)
    page=browser.pages[0]
    if os.getenv('ALIO_PREVIEW_COOKIE_FILE'):
        jar=http.cookiejar.MozillaCookieJar(os.environ['ALIO_PREVIEW_COOKIE_FILE']);jar.load(ignore_discard=True,ignore_expires=True)
        browser.add_cookies([{'name':c.name,'value':c.value,'domain':c.domain,'path':c.path,'secure':c.secure} for c in jar])
    try:
        page.goto(origin+'/#product/pride-and-prejudice')
        page.get_by_role('link',name='Continue to checkout',exact=True).wait_for(timeout=30000)
        passed('Browse product without wallet')
        page.get_by_role('link',name='Continue to checkout',exact=True).click()
        page.get_by_role('button',name='Create disposable test wallet',exact=True).click()
        for _ in range(50):
            if page.locator('#budget').is_visible():break
            page.wait_for_timeout(4000)
            if page.get_by_role('button',name='Check payment',exact=True).is_visible():
                page.get_by_role('button',name='Check payment',exact=True).click()
        page.locator('#budget').wait_for(timeout=30000)
        passed('Disposable zero-XLM wallet funded on Testnet')
        page.get_by_role('button',name='Refresh balances',exact=True).click()
        page.locator('#actual-balances').wait_for(timeout=30000)
        passed('Actual balances discovered')
        page.get_by_role('button',name='Review payment',exact=True).click()
        page.get_by_role('button',name='Sign and pay on Testnet',exact=True).wait_for(timeout=60000)
        page.screenshot(path=str(out/'checkout-1440.png'),full_page=True)
        page.set_viewport_size({'width':390,'height':844})
        page.screenshot(path=str(out/'checkout-390.png'),full_page=True)
        assert not page.evaluate('document.documentElement.scrollWidth > innerWidth')
        passed('Real quote rendered on desktop and mobile')
        page.get_by_role('button',name='Sign and pay on Testnet',exact=True).click()
        for _ in range(50):
            if page.get_by_role('button',name='Download book + guide',exact=True).is_visible():break
            page.wait_for_timeout(4000)
            if page.get_by_role('button',name='Check payment',exact=True).is_visible():page.get_by_role('button',name='Check payment',exact=True).click()
        page.get_by_role('button',name='Download book + guide',exact=True).wait_for(timeout=30000)
        passed('Atomic split settled and product unlocked')
        page.screenshot(path=str(out/'confirmation-390.png'),full_page=True)
        page.set_viewport_size({'width':1440,'height':1000})
        page.screenshot(path=str(out/'confirmation-1440.png'),full_page=True)
        with page.expect_download(timeout=30000) as pending:
            page.get_by_role('button',name='Download book + guide',exact=True).click()
        digest=hashlib.sha256(pending.value.path().read_bytes()).hexdigest()
        expected=next(p for p in json.loads(Path('catalog.json').read_text()) if p['sku']=='pride-and-prejudice')['digest']
        assert digest==expected
        report['downloadDigest']=digest
        passed('Original book bundle downloaded and SHA-256 verified')
        page.goto(origin+'/#purchases')
        page.locator('.order-row').first.wait_for()
        page.reload()
        page.locator('.order-row').first.wait_for()
        passed('Purchase history recovered after refresh')
    except Exception as e:
        report['failure']=str(e)
        page.screenshot(path=str(out/'failure.png'),full_page=True)
        print('FAIL',str(e),flush=True)
        raise
    finally:
        (out/'browser.json').write_text(json.dumps(report,indent=2))
        browser.close()
