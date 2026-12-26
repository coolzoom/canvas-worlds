"""Inspect the exported file in an offline Chrome context. No local server required."""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

here=Path(__file__).resolve().parent
captures=Path(sys.argv[1]) if len(sys.argv)>1 else None
if captures:captures.mkdir(exist_ok=True,parents=True)
errors=[]
with sync_playwright() as p:
    browser=p.chromium.launch(channel='chrome',headless=True,args=['--enable-unsafe-swiftshader'])
    ctx=browser.new_context(offline=True,viewport={'width':1320,'height':880})
    page=ctx.new_page()
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.on('console',lambda e:errors.append(e.text[:400]) if e.type=='error' else None)
    page.set_default_timeout(15000)
    page.goto((here/'study.html').as_uri())
    page.wait_for_selector('body[data-ready]',state='attached')
    def draw(name):
        page.evaluate('()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(()=>resolve(true))))')
        assert page.evaluate("!document.querySelector('canvas').getContext('webgl2').isContextLost()")
        assert not errors,errors
        if captures:page.screenshot(path=captures/(name+'.png'))
    def click(selector,name):
        page.click(selector)
        draw(name)
    draw('portrait')
    click('[data-version="old"]','previous')
    click('[data-version="new"]','trial')
    click('#faceCam','detail')
    click('button:text("凝望")','eyes')
    click('button:text("浅笑")','smile')
    click('#live','motion')
    page.wait_for_timeout(2600)
    click('#live','still')
    click('#faceCam','original-camera')
    click('#overlay','overlay')
    assert page.is_visible('#ghost')
    click('#overlay','aligned')
    click('[data-panel="pose"]','controls')
    page.fill('#turn','-17')
    page.fill('#elbow','12')
    draw('adjusted')
    click('[data-panel="shape"]','shape')
    page.fill('#flow','77')
    page.fill('#hue','36')
    page.fill('#cheek','50')
    draw('appearance')
    click('#bald','silhouette')
    click('#bald','groom')
    with page.expect_download() as saved:
        page.click('#save')
    data=json.loads(saved.value.path().read_text())
    assert data['settings']['turn']==-17 and data['settings']['flow']==77
    page.click('#restore')
    assert page.input_value('#flow')=='100'
    page.set_input_files('#json',{'name':'study.json','mimeType':'application/json','buffer':json.dumps(data).encode()})
    page.wait_for_function("document.getElementById('flow').value==='77'")
    page.click('[data-panel="pose"]')
    assert page.input_value('#turn')=='-17'
    draw('reloaded')
    page.click('#restore')
    page.click('[data-panel="expression"]')
    click('[data-frame="body"]','body')
    click('[data-angle="-67"]','left')
    click('[data-angle="180"]','back')
    click('#spin','orbit')
    page.click('#spin')
    page.click('[data-frame="cast"]')
    page.wait_for_selector('[data-frame="cast"][aria-pressed="true"]')
    draw('ensemble')
    click('[data-version="old"]','old-cast')
    click('[data-version="new"]','new-cast')
    click('[data-frame="head"]','return')
    page.set_viewport_size({'width':390,'height':844})
    page.reload()
    page.wait_for_selector('body[data-ready]',state='attached')
    draw('mobile')
    click('#drawer','drawer')
    assert page.locator('aside').is_visible()
    page.fill('#lid','10')
    click('#hidePanel','mobile-adjusted')
    assert page.evaluate('document.body.scrollWidth<=innerWidth')
    assert not errors,errors
    browser.close()
    print('OK · offline WebGL, 3 cameras, views, expressions, morphology, save/reload, ensemble and mobile')
