"""Run the existing synthetic checkout browser suite with all HTTP intercepted."""
import json
import mimetypes
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
os.chdir(ROOT)
sys.path.insert(0, str(ROOT.parent / 'marketplace' / '.python'))
NODE = r'C:\Program Files\nodejs\node.exe' if os.name == 'nt' else '/usr/bin/node'
env = {'SystemRoot': os.environ.get('SystemRoot', ''), 'NODE_DISABLE_COMPILE_CACHE': '1'}
flags = [NODE, '--permission', '--allow-fs-read=' + str(ROOT.parent),
         '--allow-fs-write=' + str(ROOT / '.alio-pricing-ui-fixture.json'),
         '--allow-fs-write=' + str(ROOT / '.alio-ux-fixture.json')]
subprocess.run(flags + ['scripts/prepare-pricing-ui-fixture.mjs'], cwd=ROOT, env=env, check=True)
source = (ROOT / 'scripts/prepare-checkout-ux-fixture.mjs').read_text(encoding='utf-8')
source = source.replace("import {execFileSync} from 'node:child_process';\nexecFileSync(process.execPath,['scripts/prepare-pricing-ui-fixture.mjs'],{stdio:'ignore'});", '')
source = source.replace("from '../payment/", "from './payment/")
subprocess.run(flags + ['--input-type=module', '-'], cwd=ROOT, env=env, input=source, text=True, check=True)

def serve(route):
    u = urlsplit(route.request.url)
    if u.scheme != 'http' or u.hostname != 'localhost' or route.request.method != 'GET':
        return route.abort()
    path = u.path
    if path == '/config': return route.fulfill(json={'network':'testnet','x402':False,'legacyX402':False,'externalServices':[],'giftCards':False})
    if path == '/products': return route.fulfill(json=json.loads((ROOT / 'catalog.json').read_text(encoding='utf-8')))
    if path.startswith('/pay/'): file = ROOT / 'smart/checkout.html'
    elif path in ('/', '/checkout', '/store', '/activity', '/help', '/merchants', '/developers'): file = ROOT / 'smart/index.html'
    elif path == '/sdk.js': file = ROOT / 'node_modules/@stellar/stellar-sdk/dist/stellar-sdk.min.js'
    elif path.startswith('/fonts/') and '/' not in path[7:]:
        name = path[7:]; family = 'space-grotesk' if name.startswith('space-grotesk-') else 'inter'
        file = ROOT / 'node_modules/@fontsource' / family / 'files' / name
    elif path.startswith('/payment/') or path.startswith('/smart/'):
        file = ROOT / path.lstrip('/')
    elif path.startswith('/assets/'):
        file = ROOT / 'smart' / path.lstrip('/')
    elif path.count('/') == 1:
        file = ROOT / 'smart' / path.lstrip('/')
    else: return route.abort()
    file = file.resolve()
    if not (file.is_relative_to(ROOT.resolve()) or file.is_relative_to((ROOT.parent / 'marketplace' / 'node_modules').resolve())) or not file.is_file():
        return route.abort()
    return route.fulfill(status=200, content_type=mimetypes.guess_type(str(file))[0] or 'application/octet-stream', body=file.read_bytes())

suite = (ROOT / 'scripts/verify-checkout-ux.py').read_text(encoding='utf-8')
suite = suite.replace("subprocess.run(['node','scripts/prepare-checkout-ux-fixture.mjs'],check=True)", '')
suite = suite.replace("os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4320')", "'http://localhost'")
suite = suite.replace("Path('evidence/checkout-ux')/os.getenv('ALIO_UX_LABEL','local')", "Path('.alio-browser-acceptance')")
suite = suite.replace("headless=True)", "headless=True,args=['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE localhost'])", 1)
suite = suite.replace("ctx=b.new_context(viewport={'width':1440,'height':1000},extra_http_headers=headers);", "ctx=b.new_context(viewport={'width':1440,'height':1000},extra_http_headers=headers,service_workers='block');ctx.route('**/*',serve);")
os.environ.pop('ALIO_PREVIEW_ACCESS_FILE', None)
exec(compile(suite, str(ROOT / 'scripts/verify-checkout-ux.py'), 'exec'), {'__name__':'__main__','serve':serve})
