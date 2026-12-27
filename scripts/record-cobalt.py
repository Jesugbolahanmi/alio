"""Real-time isolated Chromium recording, including three uninterrupted loops."""
import sys,os,json,time
from pathlib import Path
sys.path.insert(0,str(Path('.python').resolve()))
from playwright.sync_api import sync_playwright
origin=os.getenv('ALIO_TEST_ORIGIN','http://127.0.0.1:4319');label=os.getenv('ALIO_COBALT_LABEL','local')
out=Path('evidence/alio-cobalt')/label/'realtime';out.mkdir(parents=True,exist_ok=True)
headers={}
if os.getenv('ALIO_PREVIEW_ACCESS_FILE'):headers['x-vercel-protection-bypass']=json.loads(Path(os.environ['ALIO_PREVIEW_ACCESS_FILE']).read_text())['secret']
with sync_playwright() as p:
 browser=p.chromium.launch(executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',headless=True)
 report={'origin':origin,'classification':'Real-time browser playback, no personal profile or payment signing','newPayments':0,'browserAvailability':{name:Path(getattr(p,name).executable_path).exists() for name in ['firefox','webkit']}}
 ctx=browser.new_context(viewport={'width':1440,'height':900},extra_http_headers=headers,record_video_dir=str(out),record_video_size={'width':1440,'height':900});page=ctx.new_page();posts=[];errors=[]
 page.on('request',lambda r:posts.append(r.url) if r.method=='POST' else None);page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(origin);page.locator('.payment-demo').wait_for();page.evaluate('document.fonts.ready');page.get_by_role('button',name='Replay payment demonstration').click()
 cdp=ctx.new_cdp_session(page);cdp.send('Performance.enable');before=cdp.send('Performance.getMetrics')
 page.evaluate("window.frameIntervals=[];window.frameLast=performance.now();window.frameActive=true;function sample(now){window.frameIntervals.push(now-window.frameLast);window.frameLast=now;if(window.frameActive)requestAnimationFrame(sample)}requestAnimationFrame(sample)")
 samples=[];start=time.monotonic()
 for _ in range(25):
  page.wait_for_timeout(1500);samples.append(page.locator('.payment-demo').evaluate('(el)=>({stage:el.dataset.stage,elapsed:Number(el.dataset.elapsed),height:el.getBoundingClientRect().height})'))
 report['wallSeconds']=round(time.monotonic()-start,2);after=cdp.send('Performance.getMetrics');page.evaluate('window.frameActive=false')
 report['samples']=samples;report['loopsObserved']=sum(samples[i]['elapsed']<samples[i-1]['elapsed'] for i in range(1,len(samples)))
 assert report['loopsObserved']>=3 and {s['stage'] for s in samples}=={'connect','combine','approve','done'}
 assert max(s['height'] for s in samples)-min(s['height'] for s in samples)<1;assert not posts and not errors
 report['frameTiming']=page.evaluate('(()=>{const x=window.frameIntervals.slice(1).sort((a,b)=>a-b);return {frames:x.length,medianMs:x[Math.floor(x.length*.5)],p95Ms:x[Math.floor(x.length*.95)],maxMs:x[x.length-1]}})()')
 def metric(data,name):return next(m['value'] for m in data['metrics'] if m['name']==name)
 report['taskSecondsDuringPlayback']=metric(after,'TaskDuration')-metric(before,'TaskDuration')
 page.evaluate('window.scrollTo(0,document.body.scrollHeight)');page.wait_for_timeout(300);paused=page.locator('.payment-demo').get_attribute('data-elapsed');page.wait_for_timeout(1000);assert page.locator('.payment-demo').get_attribute('data-elapsed')==paused;assert page.locator('.payment-demo').get_attribute('data-playing')=='false';report['offscreenSuspension']='pass'
 page.evaluate('window.scrollTo(0,0)');page.wait_for_timeout(500);assert page.locator('.payment-demo').get_attribute('data-playing')=='true';report['visibleResume']='pass'
 video=page.video;ctx.close();video.save_as(str(out/'three-loops.webm'));report['video']='three-loops.webm';report['status']='pass';report['postRequests']=posts;report['errors']=errors
 browser.close();(out/'playback.json').write_text(json.dumps(report,indent=2),encoding='utf-8');print(json.dumps({'status':'pass','loops':report['loopsObserved'],'seconds':report['wallSeconds'],'frameTiming':report['frameTiming']}))
