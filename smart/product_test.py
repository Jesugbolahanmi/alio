"""Offline checks for the actual catalog downloads. Run from Alio-Store."""
import io,json,hashlib,os,zipfile,tempfile,wave,xml.etree.ElementTree as xml
from pathlib import Path
from playwright.sync_api import sync_playwright
items=json.loads(Path('catalog.json').read_text())
assert len(items)==20
with tempfile.TemporaryDirectory() as td,sync_playwright() as pw:
    options={'executable_path':os.environ['ALIO_CHROMIUM']} if os.getenv('ALIO_CHROMIUM') else {}
    browser=pw.chromium.launch(**options)
    page=browser.new_page(viewport={'width':390,'height':844})
    errors=[]
    page.on("pageerror",lambda e:errors.append(str(e)))
    for p in items:
        sku=p['sku']
        blob=Path('private/products/'+sku+'.zip').read_bytes()
        assert hashlib.sha256(blob).hexdigest()==p["digest"]
        z=zipfile.ZipFile(io.BytesIO(blob))
        assert not z.testzip()
        if p.get('epub'):
            assert {sku+'.epub','Alio-reading-guide.pdf'}<=set(z.namelist())
            continue
        if sku=='qr-studio':
            assert {'qr.py','qr.mjs','README.md'}<=set(z.namelist())
            continue
        root=Path(td)/sku
        z.extractall(root)
        for f in root.glob('*.svg'):xml.parse(f)
        for f in root.glob('*.wav'):
            with wave.open(str(f),'rb') as wav:
                assert wav.getframerate()==44100 and wav.getnframes()>1000
                assert any(wav.readframes(wav.getnframes()))
        page.goto((root/'index.html').as_uri())
        assert page.evaluate("document.documentElement.scrollWidth<=innerWidth"),sku
        if sku=='invoice':
            page.fill('[aria-label="Qty"]','3')
            page.fill('[aria-label="Unit price"]','19.99')
            assert '59.97' in page.locator('output').inner_text()
            page.click('#add');page.locator('.line button').last.click()
            assert '59.97' in page.locator('output').inner_text()
        if sku=='deck':
            page.click('#flip');assert 'Hypertext' in page.locator('output').inner_text()
            page.click('#next');assert '3 LEFT' in page.locator('#count').inner_text()
        if sku=='focus':
            page.click('#break');page.click('#go');page.wait_for_timeout(1400);page.click('#go')
            assert page.locator('output').inner_text().startswith('04:')
        if sku=='json':
            page.fill('textarea:not([readonly])','{"x": 2}');page.click('#mini')
            assert page.locator('textarea[readonly]').input_value()=='{"x":2}'
        if sku in ('folio','launch'):assert page.locator('a[href^="mailto:"]').count()==1
        if sku=='outline':assert page.locator('svg').count()==24
        if sku=='wave':assert page.evaluate('[...document.images].filter(im=>im.naturalWidth>0).length')==12
        if sku=='signal':assert page.locator('audio').count()==12
        assert not errors,errors
        print('PASS',sku)
    browser.close()
