"""Measured browser evidence; not a Lighthouse score or WCAG certification."""
import os,sys,json,time
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4322');label=os.getenv('ALIO_TEST_LABEL','local');out=Path('evidence/ui-final-refinement')/label;out.mkdir(parents=True,exist_ok=True)
headers={}
if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
results=[]
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 for route in ['/','/checkout','/store','/merchants','/developers','/services','/help']:
  c=b.new_context(viewport={'width':1366,'height':768},extra_http_headers=headers);page=c.new_page()
  page.add_init_script("""window.uiMetrics={lcp:null,cls:0,events:[]};new PerformanceObserver(l=>{for(const e of l.getEntries())uiMetrics.lcp=e.startTime}).observe({type:'largest-contentful-paint',buffered:true});new PerformanceObserver(l=>{for(const e of l.getEntries())if(!e.hadRecentInput)uiMetrics.cls+=e.value}).observe({type:'layout-shift',buffered:true});try{new PerformanceObserver(l=>{for(const e of l.getEntries())uiMetrics.events.push(e.duration)}).observe({type:'event',durationThreshold:16,buffered:true})}catch{}""")
  page.goto(origin+route,wait_until='networkidle');page.evaluate('document.fonts.ready');page.wait_for_timeout(800)
  data=page.evaluate("""()=>{const visible=e=>!!(e.offsetWidth||e.offsetHeight);const rgb=s=>s.match(/[\\d.]+/g)?.slice(0,3).map(Number);const lum=a=>a.map(x=>{x/=255;return x<=.04045?x/12.92:((x+.055)/1.055)**2.4}).reduce((n,x,i)=>n+x*[.2126,.7152,.0722][i],0);const samples=[...document.querySelectorAll('h1,.hero-description,.btn,.eyebrow,.lead')].filter(visible).slice(0,18).map(e=>{const cs=getComputedStyle(e);let p=e,bg;while(p){const v=getComputedStyle(p).backgroundColor;if(!v.endsWith(', 0)')&&v!=='transparent'){bg=rgb(v);break}p=p.parentElement}bg=bg||[248,250,253];const fg=rgb(cs.color),a=lum(fg),d=lum(bg);return {text:e.textContent.trim().slice(0,70),ratio:+((Math.max(a,d)+.05)/(Math.min(a,d)+.05)).toFixed(2),fontSize:cs.fontSize,background:cs.backgroundImage!=='none'?'gradient: inspect visually':'nearest opaque CSS background'}});return {metrics:uiMetrics,publicFetchCounts:Object.fromEntries(['/products','/config'].map(p=>[p,performance.getEntriesByType('resource').filter(r=>r.name===location.origin+p).length])),navigation:performance.getEntriesByType('navigation').map(n=>({ttfb:n.responseStart,domContentLoaded:n.domContentLoadedEventEnd,transferSize:n.transferSize}))[0],unlabelledInputs:[...document.querySelectorAll('input,select,textarea')].filter(visible).filter(e=>!e.labels?.length&&!e.getAttribute('aria-label')&&!e.getAttribute('aria-labelledby')).map(e=>e.id),unnamedButtons:[...document.querySelectorAll('button')].filter(visible).filter(e=>!e.textContent.trim()&&!e.getAttribute('aria-label')).length,h1:[...document.querySelectorAll('h1')].filter(visible).length,contrastSamples:samples,brokenImages:[...document.images].filter(e=>visible(e)&&e.complete&&!e.naturalWidth).map(e=>e.src)}}""")
  assert all(n<=1 for n in data['publicFetchCounts'].values()),(route,data['publicFetchCounts']);assert not data['unlabelledInputs'],(route,data['unlabelledInputs']);assert not data['unnamedButtons'];assert not data['brokenImages'];assert data['h1']==1,(route,data['h1'])
  page.screenshot(path=str(out/('rendered-'+(route.strip('/') or 'home')+'-1366.png')),full_page=True)
  page.keyboard.press('Tab');data['keyboardFocus']=page.evaluate("({tag:document.activeElement.tagName,outline:getComputedStyle(document.activeElement).outlineStyle})")
  data.update(route=route,origin=origin,viewport='1366x768',cache='fresh browser context; unthrottled desktop Chrome',classification='Actual network/page measurement, no wallet/payment');results.append(data);c.close()
 b.close()
(out/'browser-audit.json').write_text(json.dumps(results,indent=2));print(json.dumps([{'route':r['route'],'lcpMs':r['metrics']['lcp'],'cls':r['metrics']['cls'],'h1':r['h1']} for r in results]))
