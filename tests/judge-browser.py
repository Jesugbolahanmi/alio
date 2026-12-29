"""Real Chromium UI checks with explicitly synthetic transport/wallet fixtures.

No extensions or personal profile are opened. All non-loopback page requests are
blocked; all API requests are mocked. Existing local preview must be on port 4347.
Run: python -B -I -S tests/judge-browser.py
Uses the existing marketplace/.python Playwright installation; installs nothing.
"""
import time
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

ORIGIN = "http://127.0.0.1:4347"
OUTPUT = ROOT / "evidence/judge-demo"
OUTPUT.mkdir(parents=True, exist_ok=True)
env = {"SystemRoot": os.environ["SystemRoot"], "NODE_DISABLE_COMPILE_CACHE": "1"}
result = subprocess.run([r"C:\Program Files\nodejs\node.exe", "tests/judge-browser-fixture.mjs"], cwd=ROOT, env=env, capture_output=True, text=True, check=True)
fixture = json.loads(result.stdout)
records = []
baseline_platform = subprocess.run(['git','show','9474691:smart/platform.mjs'], cwd=ROOT, env={**env, 'PATH': os.environ['PATH']}, capture_output=True, check=True).stdout.decode('utf-8')


async def scenario(browser, name, width=1280):
    started = time.perf_counter()
    context = await browser.new_context(viewport={"width": width, "height": 900}, accept_downloads=True, reduced_motion="reduce")
    chosen = fixture["xlm"] if name == "optional-xlm" else fixture["split"]
    pay_label = "Approve payment"
    wallet = None if name in ("no-wallet", "home-before", "home-after") else {"kind": "freighter", "b": fixture["buyer"], "token": fixture["token"]}
    # A virtual IndexedDB never opens the browser's native database.
    await context.add_init_script("""(wallet => {
      const db={close(){},transaction(){const tx={objectStore(){return {get(){const r={result:wallet};queueMicrotask(()=>tx.oncomplete());return r}}}};return tx}};
      Object.defineProperty(window,'indexedDB',{value:{open(){const r={result:db};queueMicrotask(()=>r.onsuccess());return r}}});
      window.__judgeApprovals=0;window.__judgeReject=false;
      document.addEventListener('DOMContentLoaded',()=>{const b=document.createElement('p');b.textContent='AUTOMATED SYNTHETIC TEST — NO LIVE PAYMENT';b.style.cssText='background:#fff3d9;padding:8px;margin:0';document.body.prepend(b)});
    })(""" + json.dumps(wallet) + ");")
    state = {"settled": False, "delivered": False, "quotes": 0, "submits": 0, "info": 0, "demoIds": [], "requests": [], "externalBlocked": 0}
    async def route(request):
        parsed = urlsplit(request.request.url)
        if f"{parsed.scheme}://{parsed.netloc}" != ORIGIN:
            state["externalBlocked"] += 1
            return await request.abort()
        if parsed.path == "/freighter.mjs":
            source = """export async function getNetworkDetails(){return {networkPassphrase:'Test SDF Network ; September 2015'}};
            export async function getAddress(){return {address:BUYER}};
            export async function signTransaction(xdr){window.__judgeApprovals++;if(window.__judgeReject)return {error:'Synthetic rejection'};return {signerAddress:BUYER,signedTxXdr:xdr}};
            export async function requestAccess(){throw Error('No real extension in synthetic test')};
            export async function signMessage(){throw Error('No real extension in synthetic test')};""".replace("BUYER", json.dumps(fixture["buyer"]))
            return await request.fulfill(status=200, content_type="text/javascript", body=source)
        if name == "home-before" and parsed.path == "/platform.mjs":
            return await request.fulfill(status=200, content_type="text/javascript", body=baseline_platform)
        if parsed.path != "/api":
            return await request.continue_()
        data = request.request.post_data_json
        action = data["action"]
        state["requests"].append(action)
        payload, status = {}, 200
        if action == "balances":
            if name == "outage":
                status, payload = 503, {"error": "Network data unavailable"}
            else:
                usdc = "1" if name in ("nonzero-usdc", "optional-xlm") else "0"
                eurc = "0" if name == "missing-eurc" else "0.0050000"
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
    await expect(page.get_by_role("button", name="Refresh live balances")).to_be_enabled()
    if name == "wallet-return":
        await page.get_by_role("link", name="Connect or reconnect a Testnet wallet").click()
        await expect(page.get_by_role("button", name="Return to selected page", exact=True)).to_be_visible()
        await page.get_by_role("button", name="Return to selected page", exact=True).click()
        await expect(page).to_have_url(ORIGIN + "/demo")
        assert not errors, errors
        records.append({"scenario": name, "passed": True, "realTransactions": 0, "note": "Actual wallet return route with synthetic saved session; extension authorization not exercised."})
        print("PASS", name, flush=True)
        await context.close()
        return
    if name in ("no-wallet", "nonzero-usdc", "missing-eurc", "outage"):
        await page.locator("#judge-consent").check()
        await expect(page.locator("#judge-start")).to_be_disabled()
        assert state["submits"] == 0
        if name == "outage":
            await expect(page.locator("#judge-status")).to_contain_text("Upstream service unavailable")
    else:
        if name == "optional-xlm":
            await page.get_by_text("Try another settlement asset (optional)", exact=True).click()
            await page.locator("#judge-mode").select_option("XLM")
            await expect(page.get_by_role("button", name="Refresh live balances")).to_be_enabled()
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
                await expect(page.locator("#stage")).to_have_text("Payment confirmed. Delivery pending.")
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
                await expect(page.locator("#stage")).to_have_text("Payment confirmed. Delivery pending." if name == "delivery-outage" else "Payment successful. Download ready.")
                assert state["submits"] == submits == 1
    assert not errors, errors
    assert await page.evaluate("document.documentElement.scrollWidth<=innerWidth"), (name, width, "horizontal overflow")
    await page.evaluate("window.scrollTo(0,0)")
    await page.screenshot(path=str(OUTPUT / f"synthetic-{name}-{width}.png"), full_page=True)
    records.append({"scenario": name, "width": width, "syntheticSeconds": round(time.perf_counter()-started,3), "passed": True, "apiSubmits": state["submits"], "quoteRequests": state["quotes"], "realTransactions": 0, "note": "Actual browser UI with mocked API/extension; no real signing or payment."})
    print("PASS", name, width, flush=True)
    await context.close()


async def main():
    async with async_playwright() as p:
        browser = await p.chromium.launch(executable_path=r"C:\Program Files\Google\Chrome\Application\chrome.exe", headless=True)
        try:
            for name in (sys.argv[1:] or ["home-before", "home-after", "no-wallet", "nonzero-usdc", "missing-eurc", "outage", "wallet-return", "happy", "lost-create", "lost-submit", "delivery-outage", "single", "single-eurc", "liquidity", "quote-outage", "expired", "pending", "cancelled", "failed", "optional-xlm"]):
                await scenario(browser, name)
            for width in ([] if sys.argv[1:] else [320, 375, 390, 430, 768, 1024, 1440, 1920]):
                await scenario(browser, "no-wallet", width)
                await scenario(browser, "happy", width)
        finally:
            await browser.close()
    (OUTPUT / "synthetic-browser-results.json").write_text(json.dumps(records, indent=2), encoding="utf-8")


asyncio.run(main())
