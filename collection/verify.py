"""Smoke-test the actual offline pages. Retain successful, unchanged checkpoints."""
import hashlib, json, sys, os
from pathlib import Path
from playwright.sync_api import sync_playwright

root=Path(__file__).resolve().parent
results=root/'verification.json'
state=json.loads(results.read_text()) if results.exists() else {}
catalog=json.loads((root/'catalog.json').read_text())
numbers=list(map(int,sys.argv[1:]))
screens=root/'.cache'
screens.mkdir(exist_ok=True)
problems=[]
def settle(pg):
    pg.evaluate('()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r(true))))')
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
    ctx=browser.new_context(offline=True,viewport={'width':1024,'height':740})
    pg=ctx.new_page()
    pg.goto((root/'gallery.html').as_uri())
    assert pg.locator('figure').count()==70
    pg.fill('input','维纳斯的诞生')
    assert pg.locator('figure').count()==2
    pg.fill('input','')
    pg.evaluate('Promise.all([...document.images].map(i=>{i.loading="eager";return i.decode()}))')
    assert pg.evaluate('document.body.scrollWidth<=innerWidth')
    if numbers:pg.screenshot(path=screens/'index.png')
    pg.goto((root/'progress.html').as_uri())
    assert pg.locator('tbody tr').count()==70
    pg.fill('input','梳妆的浴女')
    assert pg.locator('tbody tr').count()==1
    pg.fill('input','')
    pg.select_option('select','crowd')
    assert pg.locator('tbody tr').count()>0
    pg.close()
    for r in catalog:
        n=r['no']
        if numbers and n not in numbers:continue
        folder=root.parent/'scenes'/r['slug']
        path=folder/('venus-ensemble.html' if n==27 else 'study.html')
        digest=hashlib.sha256(path.read_bytes()).hexdigest()
        if not numbers and state.get(str(n),{}).get('hash')==digest:continue
        pg=ctx.new_page()
        errors=[]
        pg.on('pageerror',lambda e:errors.append(str(e)))
        pg.on('console',lambda m:errors.append(m.text[:500]) if m.type=='error' else None)
        pg.set_default_timeout(16000)
        try:
            pg.goto(path.as_uri())
            pg.wait_for_selector('canvas')
            if n==27:
                pg.wait_for_selector('body:not(.loading)',state='attached')
                pg.wait_for_function("getComputedStyle(document.querySelector('.intro')).opacity === '0'")
            if n!=27:
                pg.wait_for_selector('body[data-mode]',state='attached')
                assert int(pg.get_attribute('body','data-actors'))==len(r['cast'])
                if n not in [7,58]:
                    assert pg.get_attribute('body','data-mode')=='relief'
                    pg.click('#original')
                    pg.evaluate('Promise.all([...document.images].map(i=>i.decode()))')
                    assert pg.locator('#flat img').count()==len(r['sources'])
                    pg.click('#relief')
                    pg.mouse.move(380,350);pg.mouse.down();pg.mouse.move(491,390);pg.mouse.up()
                    settle(pg)
                    if numbers:pg.screenshot(path=screens/f'{n}-relief.png')
                pg.click('#space')
                assert pg.get_attribute('body','data-mode')=='space'
            settle(pg)
            if numbers:pg.screenshot(path=screens/f'{n}-scene.png')
            for key in ['3','4','1']:
                pg.keyboard.press(key)
                if n==27:
                    pg.wait_for_function("k => document.querySelector('#current').textContent === '0'+k && getComputedStyle(document.querySelector('#veil')).opacity === '0'",arg=key)
                settle(pg)
                if numbers and key in ('3','4'):
                    angle='back' if key=='4' else 'side'
                    pg.screenshot(path=screens/f'{n}-{angle}.png')
            if n!=27:
                if n not in [7,58]:
                    pg.click('#compare')
                    assert pg.locator('#reference').is_visible()
                    pg.click('#compare')
                pg.click('#pose');pg.click('#solo');pg.click('#guide')
                pg.locator('#axes input').first.fill('13')
                pg.click('#clear')
                if n in [1,3,7,10,17,20,22,29,37,41,58,60,65,70]:
                    pg.set_viewport_size({'width':390,'height':844})
                    pg.click('#pose');pg.keyboard.press('1');settle(pg)
                    assert pg.evaluate('document.body.scrollWidth<=innerWidth')
                    if numbers:pg.screenshot(path=screens/f'{n}-mobile.png')
            assert pg.evaluate('document.querySelector("canvas").getContext("webgl2")?.isContextLost()===false')
            if errors:raise ValueError(errors)
            state[str(n)]={'hash':digest,'checks':'WebGL2, orbit keys' if n==27 else 'WebGL2, modes, orbit keys, pose controls'}
            temp=results.with_suffix('.tmp');temp.write_text(json.dumps(state,indent=2,sort_keys=True)+'\n');temp.replace(results)
            print('OK',n,flush=True)
        except Exception as e:
            problems.append(n);print('FAILED',n,str(e)[:280],errors[:2],flush=True)
            pg.screenshot(path=screens/f'{n}-error.png',timeout=3000)
        finally:pg.close()
    browser.close()
if problems:raise SystemExit('Failed '+str(problems))
