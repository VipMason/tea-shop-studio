from pathlib import Path
from zipfile import ZipFile
from playwright.sync_api import sync_playwright
import tempfile
base=Path(__file__).resolve().parents[1]
out=base/'checks'
out.mkdir(exist_ok=True)
with sync_playwright() as p,tempfile.TemporaryDirectory() as folder:
 browser=p.chromium.launch()
 for game in ['orchard','span','grove']:
  dest=Path(folder)/game
  with ZipFile(base/'dist'/(game+'.zip')) as z:
   for f in z.namelist():assert z.read(f)==(base/game/'src'/f).read_bytes()
   z.extractall(dest)
  for w,h in [(320,568),(390,844),(1366,768)]:
   ctx=browser.new_context(viewport={'width':w,'height':h},has_touch=True,offline=True)
   ctx.tracing.start(screenshots=True)
   page=ctx.new_page();errors=[]
   page.on('pageerror',lambda e:errors.append(str(e)))
   page.on('requestfailed',lambda e:errors.append(e.url))
   page.set_default_timeout(4000)
   page.add_init_script("""let frames=[],t=0;
    window.requestAnimationFrame=cb=>frames.push(cb);
    window.tick=n=>{for(let i=0;i<n;i++){let q=frames;frames=[];t+=100;for(const cb of q)cb(t)}};
    window.saves=[];window.xhs={launchOptions:{miniToolEnv:{buildVersion:9560000}},miniTool:{
     getWindowInfo:async()=>({safeArea:{top:22},menuButtons:{capsule:{width:80,height:34,bottom:72}}}),
     getStorage:async()=>({data:null}),setStorage:async o=>window.saves.push(o),vibrateShort:async()=>({})}}""")
   def step(n):page.evaluate('n=>tick(n)',n)
   def tap(k):
    el=page.locator('button[data-key="'+str(k)+'"]:visible')
    assert el.count()==1 and el.is_enabled(),(game,k,page.inner_text('body'))
    r=el.bounding_box();assert r['y']+r['height']<=h+1
    page.touchscreen.tap(r['x']+r['width']/2,r['y']+r['height']/2)
   def board(x,y):
    b=page.locator('canvas').bounding_box();u=min(b['width'],b['height'])/390
    page.touchscreen.tap(b['x']+b['width']/2+(x-195)*u,b['y']+b['height']/2+(y-195)*u)
   def capture(tag):page.screenshot(path=out/f'{game}-{w}-{tag}.png')
   try:
    page.goto((dest/'index.html').as_uri());page.wait_for_selector('.big');step(3)
    assert page.locator('#menu').bounding_box()['y']>=77
    tap('levels');tap('close');tap('play');step(1);capture('start')
    page.locator('#menu').dispatch_event('click');tap('resume');step(1)
    if game=='orchard':
     for i in range(5):
      tap(0);tap([1,2,1,2,2][i]);tap('cook');step(16)
      if not i:capture('active')
      tap('cook');step(1)
    if game=='span':
     tap('test');step(50);assert '过载' in page.inner_text('#prompt')
     tap(1);board(195,184);step(1);tap('test');step(40);capture('active');step(40)
    if game=='grove':
     board(255,119);tap(2);board(129,251);tap(1);tap('speed')
     for i in range(4):
      if i==1:board(174,120);tap(3)
      if i==2:board(255,119);tap('up')
      if i==3:board(237,252);tap(2)
      tap('go');step(20)
      if i==0:capture('active')
      if page.locator('[data-key=spell]').is_enabled():tap('spell')
      step(250)
      if i<3:
       btn=page.locator('#choices button').first
       assert btn.is_visible(),page.inner_text('body')
       btn.dispatch_event('click')
    assert page.locator('aside').is_visible(),(game,w,page.inner_text('body'))
    assert page.evaluate('saves.length')==1
    capture('win');tap('next');step(4)
    assert page.inner_text('#chapter').startswith('2')
    assert not errors,errors
    print(game,w,'OK',flush=True)
   finally:
    ctx.tracing.stop(path=out/f'{game}-{w}.trace.zip');ctx.close()
 browser.close()
