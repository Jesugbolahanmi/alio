"""Optional end-to-end exercise. Requires Python Playwright, Chromium, Node 24 and an unused local port 4319. Uses only disposable Testnet assets."""
import hashlib
import json
import os
import subprocess
import time
import urllib.request
from pathlib import Path
from playwright.sync_api import sync_playwright

origin = 'http://127.0.0.1:4319'
def start():
    server = subprocess.Popen(['node','smart/server.mjs'])
    for _ in range(100):
        if server.poll() is not None:
            raise RuntimeError('Cannot start the shop. Is port 4319 already used?')
        try:
            with urllib.request.urlopen(origin+'/products',timeout=1) as r:
                if r.status==200:
                    return server
        except OSError:
            time.sleep(.15)
    server.terminate()
    raise TimeoutError('Shop did not start.')

def stop(server):
    server.terminate()
    server.wait(timeout=10)

def main():
    with sync_playwright() as playwright:
        options = {}
        if os.getenv('ALIO_CHROMIUM'):
            options['executable_path'] = os.environ['ALIO_CHROMIUM']
        browser = playwright.chromium.launch(**options)
        server = start()
        try:
            page = browser.new_page(viewport={'width':1280,'height':900},accept_downloads=True)
            def refuse_download(sku):
                status = page.evaluate('''async sku=>{
                    const wallet=await new Promise((resolve,reject)=>{
                        const db=indexedDB.open("alio-store-v5",1)
                        db.onsuccess=()=>{const q=db.result.transaction("keys").objectStore("keys").get("active");q.onsuccess=()=>resolve(q.result);q.onerror=reject}
                        db.onerror=reject
                    });
                    return (await fetch("/api",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify({b:wallet.b,token:wallet.token,sku,action:"download"})})).status
                }''',sku)
                assert status == 409
                print('PASS. Unpaid download refused for',sku)
            def click(label):
                page.get_by_text(label,exact=True).click(timeout=20000)
                page.wait_for_selector('#actions button:enabled',timeout=210000)
                print(page.locator('aside').inner_text()[:350],flush=True)
            def pending():
                for _ in range(8):
                    if not page.get_by_text('Check payment',exact=True).count():
                        break
                    time.sleep(4)
                    click('Check payment')
            page.on('pageerror',lambda e:print(str(e)[:160]))
            page.goto(origin+'/#store')
            page.wait_for_selector('.pick')
            page.screenshot(path='.alio-store.png')
            page.get_by_role('button',name='Developer',exact=True).click()
            page.locator('[data-sku="qr-studio"]').click()

            page.get_by_role('link',name='Continue to checkout',exact=True).click()
            click('Create test wallet')
            pending()
            page.wait_for_selector('#budget')
            refuse_download('qr-studio')
            page.fill('#budget','0.39')
            click('Review payment')
            assert 'No affordable split' in page.locator('#status').inner_text()
            click('Check wallet and orders')
            page.fill('#budget','0.40')
            click('Review payment')
            page.screenshot(path='.alio-review.png',full_page=True)
            click('Cancel quote')
            page.set_viewport_size({'width':390,'height':844})
            click('Review payment')
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            click('Sign and pay on Testnet')
            pending()
            page.screenshot(path='.alio-confirmed.png',full_page=True)
            expected = json.loads(Path('catalog.json').read_text())[0]['digest']
            for restart in [False, True]:
                if restart:
                    stop(server)
                    server = start()
                    page.reload()
                    page.wait_for_selector('#actions button:enabled')
                with page.expect_download(timeout=15000) as d:
                    page.get_by_text('Download client kit').click(timeout=10000)
                assert hashlib.sha256(d.value.path().read_bytes()).hexdigest() == expected
            click("Open API key")
            assert page.locator("#remaining").inner_text()=="100 requests left"
            page.fill('#qrtext','Alio Studio · Test pass 100')
            click('Generate QR · 1 credit')
            assert page.locator("#remaining").inner_text()=="99 requests left"
            assert page.evaluate('document.documentElement.scrollWidth<=innerWidth')
            with page.expect_download() as d:
                page.get_by_text("Download SVG").click()
            d.value.save_as(".alio-test.svg")
            page.screenshot(path=".alio-key.png",full_page=True)
            page.reload()
            page.get_by_role('link',name='Purchases',exact=True).click()
            page.get_by_role('link',name='Open API',exact=True).click()
            page.wait_for_selector('#remaining')
            assert page.locator("#remaining").inner_text()=="99 requests left"
            refuse_download("signal")
            page.get_by_role('link',name='Store',exact=True).click()
            page.get_by_role('button',name='Audio',exact=True).click()
            page.locator('[data-sku="signal"]').click()
            page.get_by_role('link',name='Continue to checkout',exact=True).click()
            click('Review payment')
            assert 'No affordable split' in page.locator('#status').inner_text()
            print("PASS. Paid API, download, recovery, QR generation, quota, unpaid product and overspending.")
        finally:
            stop(server)
            browser.close()
if __name__ == '__main__':
    main()
