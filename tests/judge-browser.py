"""Real Chromium UI checks with explicitly synthetic transport/wallet fixtures.

No extensions or personal profile are opened. All non-loopback page requests are
blocked; all API requests are mocked. Static assets are served from this checkout
by interception: no running preview or external service is needed.
Run: python -B -I -S tests/judge-browser.py
Uses the existing marketplace/.python Playwright installation; installs nothing.
"""
import time
import mimetypes
import asyncio
import hashlib
import json
import os
from pathlib import Path
import subprocess
import sys
from urllib.parse import urlsplit

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT.parent / "marketplace/.python"))
from playwright.async_api import async_playwright, expect

ORIGIN = os.environ.get("ALIO_JUDGE_TEST_ORIGIN", "http://127.0.0.1:4347")
OUTPUT = Path(os.environ.get("ALIO_JUDGE_TEST_OUTPUT", str(ROOT / ".alio-judge-browser")))
OUTPUT.mkdir(parents=True, exist_ok=True)
env = {"SystemRoot": os.environ["SystemRoot"], "NODE_DISABLE_COMPILE_CACHE": "1"}
records = []
baseline_platform = subprocess.run(['git','show','9474691:smart/platform.mjs'], cwd=ROOT, env={**env, 'PATH': os.environ['PATH']}, capture_output=True, check=True).stdout.decode('utf-8')


async def scenario(browser, name, width=1280):
    # Each case gets fresh unsigned synthetic quotes; application expiry stays enforced.
    result = subprocess.run([r"C:\Program Files\nodejs\node.exe", "tests/judge-browser-fixture.mjs"], cwd=ROOT, env=env, capture_output=True, text=True, check=True)
    fixture = json.loads(result.stdout)
    started = time.perf_counter()
    context = await browser.new_context(viewport={"width": width, "height": 900}, accept_downloads=True, reduced_motion="reduce", service_workers="block")
    chosen = fixture["xlm"] if name == "optional-xlm" else fixture["split"]
    pay_label = "Approve payment"
    wallet = None if name in ("no-wallet", "home-before", "home-after") else {"kind": "freighter", "b": fixture["buyer"], "token": fixture["token"]}
    prep_case=name.startswith('preparation')
    if prep_case: wallet={"kind":"demo","b":fixture["buyer"],"token":fixture["token"],"key":{"synthetic":True},"syntheticSignature":fixture["preparationSignature"]}
    # A virtual IndexedDB never opens the browser's native database.
    await context.add_init_script("""(wallet => {
      const db={close(){},transaction(){const tx={objectStore(){return {get(){const r={result:wallet};queueMicrotask(()=>tx.oncomplete());return r},put(v){wallet=v;queueMicrotask(()=>tx.oncomplete());return {result:v}},delete(){wallet=null;queueMicrotask(()=>tx.oncomplete());return {}}}}};return tx}};
      Object.defineProperty(window,'indexedDB',{value:{open(){const r={result:db};queueMicrotask(()=>r.onsuccess());return r}}});
      window.__syntheticSigns=0;
      crypto.subtle.sign=async()=>{window.__syntheticSigns++;return Uint8Array.from(atob(wallet.syntheticSignature),c=>c.charCodeAt(0)).buffer};
      window.__judgeApprovals=0;window.__judgeReject=false;
      document.addEventListener('DOMContentLoaded',()=>{const b=document.createElement('p');b.textContent='AUTOMATED SYNTHETIC TEST — NO LIVE PAYMENT';b.style.cssText='background:#fff3d9;padding:8px;margin:0';document.body.prepend(b)});
    })(""" + json.dumps(wallet) + ");")
    state = {"settled": False, "delivered": False, "quotes": 0, "submits": 0, "info": 0, "demoIds": [], "requests": [], "externalBlocked": 0}
    prep={"status":"NONE","submits":0}
    async def route(request):
        parsed = urlsplit(request.request.url)
        if f"{parsed.scheme}://{parsed.netloc}" != ORIGIN:
            state["externalBlocked"] += 1
            return await request.abort()
        if parsed.path == "/freighter.mjs":
            source = """export async function getNetworkDetails(){return {networkPassphrase:'Test SDF Network ; September 2015'}};
            export async function getAddress(){return {address:BUYER}};
            export async function signTransaction(xdr){window.__judgeApprovals++;if(window.__judgeReject)return {error:'Synthetic rejection'};return {signerAddress:BUYER,signedTxXdr:xdr}};
            export async function requestAccess(){return {address:BUYER}};
            export async function signMessage(){return {signerAddress:BUYER,signedMessage:'synthetic-only'}};""".replace("BUYER", json.dumps(fixture["buyer"]))
            return await request.fulfill(status=200, content_type="text/javascript", body=source)
        if name == "home-before" and parsed.path == "/platform.mjs":
            return await request.fulfill(status=200, content_type="text/javascript", body=baseline_platform)
        if parsed.path != "/api":
            path=parsed.path
            if path == '/config': return await request.fulfill(json={"network":"testnet","giftCards":False,"x402":False,"externalServices":[]})
            if path == '/products': return await request.fulfill(json=json.loads((ROOT/'catalog.json').read_text(encoding='utf-8')))
            if path in ('/demo','/judge'): file=ROOT/'smart/judge.html'
            elif path.startswith('/pay/'): file=ROOT/'smart/checkout.html'
            elif path in ('/','/checkout','/store','/activity','/help','/developers','/merchants'): file=ROOT/'smart/index.html'
            elif path == '/sdk.js': file=ROOT/'node_modules/@stellar/stellar-sdk/dist/stellar-sdk.min.js'
            elif path.startswith('/fonts/') and path.count('/')==2:
                font_name=path.split('/')[-1]; family='space-grotesk' if font_name.startswith('space-grotesk-') else 'inter'
                file=ROOT/'node_modules/@fontsource'/family/'files'/font_name
            elif path.startswith('/payment/') or path.startswith('/smart/'): file=ROOT/path.lstrip('/')
            else: file=ROOT/'smart'/path.lstrip('/')
            file=file.resolve()
            if not (file.is_relative_to(ROOT.resolve()) or file.is_relative_to((ROOT.parent/'marketplace/node_modules').resolve())) or not file.is_file(): return await request.abort()
            content_type='application/javascript' if file.suffix in ('.mjs','.js') else mimetypes.guess_type(str(file))[0] or 'application/octet-stream'
            return await request.fulfill(content_type=content_type,body=file.read_bytes())
        data = request.request.post_data_json
        action = data["action"]
        state["requests"].append(action)
        payload, status = {}, 200
        if action in ("disconnect", "connect", "challenge"):
            payload = {"id": "synthetic", "message": "Synthetic ownership challenge"}
        elif action.startswith('judgePreparation') and prep_case:
            if action=='judgePreparationQuote':
                if name=='preparation-outage': return await request.fulfill(status=503,json={"error":"Synthetic upstream outage"})
                prep['status']='QUOTED'
            elif action=='judgePreparationCancel': prep['status']='CANCELLED'
            elif action=='judgePreparationSubmit':
                prep['submits']+=1;prep['status']='SETTLED'
                if name=='preparation-lost': return await request.abort()
            proof={"receivedEURC":"0.0010000","spentXLM":"2.0000000","ledger":123,"hash":fixture['preparation']['id']}
            return await request.fulfill(json={"enabled":True,"status":prep['status'],"quote":fixture['preparation'],"proof":proof})
        elif action == "judgePreparationStatus":
            return await request.fulfill(json={"enabled": False, "status": "NONE"})
        elif action == "balances":
            if name == "outage":
                status, payload = 503, {"error": "Network data unavailable"}
            else:
                usdc = "1" if name in ("nonzero-usdc", "optional-xlm") else "0"
                eurc = "0" if name == "missing-eurc" or (name == "funding-refresh" and state["requests"].count("balances") == 1) else "0.0050000"
                if prep_case: eurc='0.0010000' if prep['status']=='SETTLED' else '0'
                payload = {"discovered": [
                    {"asset": {"type": "native", "code": "XLM"}, "balance": "5", "spendable": "3", "eligible": True},
                    {"asset": fixture["split"]["settlement"], "balance": usdc, "spendable": usdc, "eligible": usdc != "0"},
                    {"asset": fixture["split"]["legs"][0]["asset"], "balance": eurc, "spendable": eurc, "eligible": eurc != "0"},
                ]}
        elif action == "status":
            payload = {"status": "ready", "orders": [], "services": [], "pub": {"v": fixture["merchant"]}, "mode": "external"}
        elif action == "activity":
            payload = {"payments": []}
        elif action == "demoCheckout":
            state["demoIds"].append(data["id"])
            if name == "lost-create" and len(state["demoIds"]) == 1:
                return await request.abort()
            payload = {"checkoutURL": "/pay/" + fixture["id"] + "#" + fixture["token"]}
        elif action == "checkoutInfo":
            state["info"] += 1
            payment_status = "SETTLED" if state["settled"] else "SUBMITTED" if name == "pending" else "FAILED" if name == "failed" else "CANCELLED" if name == "cancelled" else "CREATED"
            payload = {"id": fixture["id"], "merchantId": "alio-sandbox", "merchantName": "SYNTHETIC TEST MERCHANT", "merchant": fixture["merchant"], "description": "Synthetic browser fixture", "amount": chosen["amount"], "settlement": chosen["settlement"], "status": payment_status, "fulfilment": "FULFILLED" if state["delivered"] else "AWAITING_MERCHANT" if state["settled"] else "LOCKED", "orderReference": "sandbox-" + state["demoIds"][-1], "failure": "Ledger rejected the payment", "quote":{"id":chosen["id"]}, "proof": {"network":"testnet","verified":True,"settled":True,"buyer":fixture["buyer"],"merchant":fixture["merchant"],"paymentId":chosen["id"],"ledger":123,"settlement":chosen["settlement"],"amount":chosen["amount"],"hash":"b"*64,"spent":[{"asset":leg["asset"],"amount":leg["expected"],"maximum":leg["max"],"delivered":leg["out"]} for leg in chosen["legs"]]}}
        elif action == "checkoutQuote":
            state["quotes"] += 1
            state.setdefault("preferences", []).append(data["preferences"])
            if name in ("liquidity", "quote-outage"):
                status, payload = 409, {"error": "Insufficient executable liquidity" if name == "liquidity" else "Network data unavailable"}
            else:
                payload = fixture["expired"] if name == "expired" else fixture["single"] if name == "single" and state["quotes"] == 1 else fixture["singleEurc"] if name == "single-eurc" and state["quotes"] == 1 else fixture["capped"] if name == "single-eurc" else chosen
        elif action == "checkoutSubmit":
            state["submits"] += 1
            state["settled"] = True
            if name == "lost-submit":
                return await request.abort()
            payload = {"status": "SETTLED"}
        elif action == "checkoutResource":
            if name == "delivery-outage":
                status, payload = 503, {"error": "Network data unavailable"}
            else:
                state["delivered"] = True
                payload = {"filename": "synthetic-field-guide.txt", "content": "SYNTHETIC TEST DELIVERY ONLY"}
        else:
            raise AssertionError("Unexpected API action: " + action)
        return await request.fulfill(status=status, content_type="application/json", body=json.dumps(payload))
    await context.route("**/*", route)
    page = await context.new_page()
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    if name in ("home-before", "home-after"):
        await page.goto(ORIGIN + "/")
        await expect(page.get_by_role("heading", name="Pay with what you have.")).to_be_visible()
        if name == "home-after":
            await expect(page.get_by_role("link", name="Try the live demo", exact=True)).to_have_attribute("href", "/demo")
        await page.screenshot(path=str(OUTPUT / (name+".png")), full_page=True)
        records.append({"scenario":name,"width":width,"passed":True,"realTransactions":0,"note":"Actual homepage; before uses deployed-baseline platform module. All API responses synthetic."})
        await context.close()
        print("PASS", name, flush=True)
        return
    await page.goto(ORIGIN + "/demo")
    await expect(page.locator(".judge-proof")).to_have_count(5)
    await expect(page.locator("#judge-identity")).not_to_contain_text("Checking")
    await expect(page.locator("#judge-refresh")).to_be_enabled()
    if prep_case:
        await expect(page.locator('#judge-start')).to_be_disabled()
        await page.get_by_role('button',name='Get EURC preparation quote',exact=True).click()
        assert await page.evaluate('window.__syntheticSigns')==0
        if name=='preparation-outage':
            await expect(page.get_by_role('alert')).to_contain_text('Synthetic upstream outage')
        else:
            await expect(page.get_by_role('button',name='Approve EURC preparation',exact=True)).to_be_disabled()
            if name=='preparation-cancel':
                await page.get_by_role('button',name='Cancel preparation review',exact=True).click()
                await expect(page.locator('#judge-preparation')).to_contain_text('Nothing was submitted')
            else:
                await page.get_by_role('checkbox',name=__import__('re').compile('I approve this quote')).check()
                await page.get_by_role('button',name='Approve EURC preparation',exact=True).click()
                if name=='preparation-lost':
                    await expect(page.get_by_role('button',name='Check preparation status',exact=True)).to_be_visible()
                    await page.get_by_role('button',name='Check preparation status',exact=True).click()
                await expect(page.locator('#judge-preparation')).to_contain_text('EURC is ready')
                await expect(page.get_by_label('Demo maximum EURC',exact=True)).to_have_value('0.0010000')
                assert await page.evaluate('window.__syntheticSigns')==1
        assert state['submits']==0
        assert prep['submits']==(0 if name in ('preparation-outage','preparation-cancel') else 1)
        assert not errors,errors
        assert await page.evaluate('document.documentElement.scrollWidth<=innerWidth')
        await page.screenshot(path=str(OUTPUT/f'synthetic-{name}-{width}.png'),full_page=True)
        await page.screenshot(path=str(OUTPUT/f'viewport-{name}-{width}.png'),full_page=False)
        records.append({"scenario":name,"width":width,"passed":True,"mockPreparationSubmits":prep['submits'],"realTransactions":0,"note":"Actual preparation UI with unsigned synthetic envelope and mocked signer/API."})
        print('PASS',name,width,flush=True);await context.close();return
    if name == "funding-refresh":
        await expect(page.get_by_label("Demo maximum EURC", exact=True)).to_have_value("0")
        await page.locator("#judge-refresh").click()
        await expect(page.get_by_label("Demo maximum EURC", exact=True)).to_have_value("0.0050000")
        await page.get_by_text("Optional spending limits", exact=True).click()
        await page.get_by_label("Demo maximum EURC", exact=True).fill("0.0020000")
        await page.get_by_label("Demo maximum EURC", exact=True).blur()
        await page.locator("#judge-refresh").click()
        await expect(page.locator("#judge-refresh")).to_be_enabled()
        await expect(page.get_by_label("Demo maximum EURC", exact=True)).to_have_value("0.0020000")
        assert state["submits"] == 0
        records.append({"scenario": name, "passed": True, "realTransactions": 0})
        await context.close()
        return
    if name == "wallet-return":
        await page.get_by_text("Wallet details or use an existing wallet", exact=True).click()
        await page.get_by_role("link", name="Connect or reconnect a Testnet wallet").click()
        await expect(page.get_by_role("button", name="Return to selected page", exact=True)).to_be_visible()
        await page.get_by_role("button", name="Return to selected page", exact=True).click()
        await expect(page).to_have_url(ORIGIN + "/demo")
        assert not errors, errors
        records.append({"scenario": name, "passed": True, "realTransactions": 0, "note": "Actual wallet return route with synthetic saved session; extension authorization not exercised."})
        print("PASS", name, flush=True)
        await context.close()
        return
    if name == "no-wallet":
        await expect(page.locator("#judge-status")).to_contain_text("Create a free test wallet")
    if name in ("no-wallet", "nonzero-usdc", "missing-eurc", "outage"):
        await expect(page.locator("#judge-start")).to_be_disabled()
        assert state["submits"] == 0
        if name == "outage":
            await expect(page.locator("#judge-status")).to_contain_text("Upstream service unavailable")
    else:
        if name == "optional-xlm":
            await page.get_by_text("Other examples and funding help", exact=True).click()
            await page.locator("#judge-mode").select_option("XLM")
            await expect(page.locator("#judge-refresh")).to_be_enabled()
        await page.locator("#judge-consent").check()
        await page.locator("#judge-start").click()
        if name == "lost-create":
            await expect(page.locator("#judge-status")).to_contain_text("No payment was submitted by this page")
            await page.locator("#judge-start").click()
        await expect(page).to_have_url(__import__('re').compile(r"/pay/.*\?judge=" + ("XLM" if name == "optional-xlm" else "USDC") + "#"))
        if name == "lost-create":
            assert state["demoIds"][0] == state["demoIds"][1]
        if name in ("liquidity", "quote-outage"):
            await expect(page.locator("#stage")).to_have_text("No executable split available" if name == "liquidity" else "Upstream service unavailable")
            assert await page.get_by_role("button", name=pay_label, exact=True).count() == 0
        elif name == "pending":
            await expect(page.locator("#stage")).to_have_text("Checking your existing payment")
            await page.wait_for_timeout(13000)
            assert state["info"] == 4 and state["quotes"] == 0 and state["submits"] == 0
        elif name == "cancelled":
            await expect(page.locator("#stage")).to_have_text("Checkout cancelled")
            assert state["quotes"] == 0
            await page.get_by_role("button", name="Start a new demo after cancellation").click()
            await expect(page).to_have_url(ORIGIN + "/demo")
            await page.locator("#judge-consent").check()
            await page.locator("#judge-start").click()
            await expect(page.locator("#stage")).to_have_text("Checkout cancelled")
            assert len(state["demoIds"]) == 2 and state["demoIds"][0] != state["demoIds"][1]
        elif name == "expired":
            await expect(page.get_by_role("button", name="Refresh quote", exact=True)).to_be_visible()
            await expect(page.get_by_role("button", name=pay_label, exact=True)).to_be_disabled()
            assert state["submits"] == 0
        else:
            if name in ("single", "single-eurc"):
                await expect(page.locator("#stage")).to_have_text("The current quote uses one source")
                assert await page.get_by_role("button", name=pay_label, exact=True).count() == 0
                await page.get_by_role("button", name="Cap EURC at 0.0020000 and requote" if name == "single-eurc" else "Cap XLM at 0.4000000 and requote").click()
                if name == "single-eurc":
                    await expect(page.locator("#stage")).to_have_text("Review your payment")
                    await expect(page.locator("#checkout-details")).to_contain_text("below the invoice. XLM covers the remainder")
            try:
                await expect(page.locator("#stage")).to_have_text("Review your payment")
            except Exception:
                print("CHECKOUT DETAIL:", await page.locator("#checkout-status").inner_text(), flush=True)
                await page.screenshot(path=str(OUTPUT / "synthetic-failure.png"), full_page=True)
                raise
            if name == "single-eurc":
                before = state["preferences"][-1]
                await page.reload()
                await expect(page.locator("#stage")).to_have_text("Review your payment")
                assert state["preferences"][-1] == before
            if name == "reconnect":
                before = state["preferences"][-1]
                await page.locator("#checkout-disconnect").click()
                await expect(page.locator("#checkout-status")).to_contain_text("Wallet disconnected")
                await page.get_by_role("button", name="Connect my wallet", exact=True).click()
                await expect(page.locator("#stage")).to_have_text("Review your payment")
                assert state["preferences"][-1] == before and state["quotes"] == 2
                assert state["submits"] == 0
            await expect(page.locator(".quote-leg")).to_have_count(2)
            await page.evaluate("window.scrollTo(0,0)")
            await page.screenshot(path=str(OUTPUT / f"synthetic-review-{name}-{width}.png"), full_page=True)
            if name == "failed":
                await expect(page.locator("#merchant")).to_contain_text("Previous payment failed on ledger")
            if name in ("happy", "lost-create", "lost-submit", "delivery-outage"):
                await page.evaluate("window.__judgeReject=true")
                await page.get_by_role("button", name=pay_label, exact=True).click()
                await expect(page.locator("#checkout-status")).to_contain_text("Approval cancelled")
                assert state["submits"] == 0
                await page.evaluate("window.__judgeReject=false")
                await page.get_by_role("button", name="Cancel review", exact=True).click()
                await page.get_by_role("button", name="Review again", exact=True).click()
                await page.get_by_role("button", name=pay_label, exact=True).click()
                if name == "lost-submit":
                    await expect(page.locator("#stage")).to_have_text("Payment needs a status check")
                    await page.get_by_role("button", name="Check existing payment", exact=True).click()
                await expect(page.locator("#stage")).to_have_text("Payment confirmed. Download your guide.")
                await expect(page.locator("#checkout-details")).to_contain_text("Verified sources:")
                if name == "delivery-outage":
                    await page.get_by_role("button", name="Download field guide").click()
                    await expect(page.locator("#checkout-status")).to_contain_text("Upstream service unavailable")
                else:
                    async with page.expect_download() as info:
                        await page.get_by_role("button", name="Download field guide").click()
                    download = await info.value
                    assert hashlib.sha256(Path(await download.path()).read_bytes()).hexdigest() == hashlib.sha256(b"SYNTHETIC TEST DELIVERY ONLY").hexdigest()
                submits = state["submits"]
                await page.reload()
                await expect(page.locator("#stage")).to_have_text("Payment confirmed. Download your guide." if name == "delivery-outage" else "Payment confirmed. Guide downloaded.")
                assert state["submits"] == submits == 1
    assert not errors, errors
    assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (name, width, "horizontal overflow")
    await page.evaluate("window.scrollTo(0,0)")
    await page.screenshot(path=str(OUTPUT / f"synthetic-{name}-{width}.png"), full_page=True)
    await page.screenshot(path=str(OUTPUT / f"viewport-{name}-{width}.png"), full_page=False)
    records.append({"scenario": name, "width": width, "syntheticSeconds": round(time.perf_counter()-started,3), "passed": True, "apiSubmits": state["submits"], "quoteRequests": state["quotes"], "realTransactions": 0, "note": "Actual browser UI with mocked API/extension; no real signing or payment."})
    print("PASS", name, width, flush=True)
    await context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe", headless=True,args=['--disable-background-networking','--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1'])
        try:
            for name in (sys.argv[1:] or ["preparation", "preparation-lost", "preparation-cancel", "preparation-outage", "funding-refresh", "reconnect", "home-before", "home-after", "no-wallet", "nonzero-usdc", "missing-eurc", "outage", "wallet-return", "happy", "lost-create", "lost-submit", "delivery-outage", "single", "single-eurc", "liquidity", "quote-outage", "expired", "pending", "cancelled", "failed", "optional-xlm"]):
                await scenario(browser, name)
            for width in ([] if sys.argv[1:] else [320, 375, 390, 430, 768, 1024, 1440, 1920]):
                await scenario(browser, "no-wallet", width)
                await scenario(browser, "happy", width)
                if width in (320,390,430): await scenario(browser,'preparation',width)
        finally:
            await browser.close()
    (OUTPUT / "synthetic-browser-results.json").write_text(json.dumps(records, indent=2), encoding="utf-8")


asyncio.run(main())
