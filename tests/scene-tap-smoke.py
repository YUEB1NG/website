"""Playwright regression for native touch dblclick crossing from Start to the orb."""
import os
import sys
from playwright.sync_api import sync_playwright

origin = sys.argv[1].rstrip('/')
assert origin.startswith('http://127.0.0.1:')
with sync_playwright() as pw:
    browser = pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE_PATH'),
        args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader'])
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,
                            reduced_motion='reduce', color_scheme='dark')
    page.route('**/*',lambda r: r.continue_() if r.request.url.startswith(origin+'/')
        and '/api/' not in r.request.url else r.abort())
    errors = []
    page.on('pageerror',lambda e:errors.append(str(e)))
    page.add_init_script("""window.eventsSeen=[];
        for(const k of ['pointerdown','click','dblclick'])addEventListener(k,e=>{
            eventsSeen.push([k,e.target.id,e.detail]);
        },true);""")
    page.goto(origin,wait_until='domcontentloaded')
    page.wait_for_function("window.wabi?.state==='rest' && wabi.planet.starterStickers===6")
    cdp = page.context.new_cdp_session(page)
    def tap(x,y,stamp):
        for kind in ['touchStart','touchEnd']:
            points = [{'x':x,'y':y,'id':1}] if kind=='touchStart' else []
            cdp.send('Input.dispatchTouchEvent',{'type':kind,'timestamp':stamp,'touchPoints':points})
    def now():
        return page.evaluate('(performance.timeOrigin+performance.now())/1000')
    # Keep the native input times close even on a slow software GL runner.
    at = now()
    tap(195,406,at)
    page.wait_for_function("document.elementFromPoint(195,420)?.id==='orb'")
    tap(195,420,at+.043)
    page.wait_for_timeout(450)
    events = page.evaluate('eventsSeen')
    assert [e[1] for e in events if e[0]=='pointerdown']==['start','orb'],events
    assert any(e[0]=='dblclick' for e in events),events
    assert page.evaluate("wabi.state==='rest' && !wabi.planet.bursts"),events
    print('PASS: synthetic double click did not swallow the return',flush=True)

    page.locator('#start').tap()
    page.wait_for_function("wabi.state==='revealed' && wabi.planet.surfaceMix>.99")
    for mode in ('touch','mouse'):
        page.wait_for_function('!wabi.planet.bursts')
        page.wait_for_timeout(350)
        if mode=='touch':
            at = now()
            tap(195,338,at)
            tap(195,338,at+.085)
        else:
            page.mouse.dblclick(195,338)
        assert page.evaluate("wabi.state==='revealed' && wabi.planet.bursts>=3 && wabi.planet.bursts<=6")
        page.wait_for_timeout(330)
        assert page.evaluate("wabi.state==='revealed'")
        print('PASS:',mode,'double still emits a single burst',flush=True)
    rect = page.locator('#football-toggle').bounding_box()
    at = now()
    for delay in (0,.065):
        tap(rect['x']+rect['width']/2,rect['y']+rect['height']/2,at+delay)
    page.wait_for_function("wabi.planet.name===wabi.planet.objectLibrary[1]")
    assert page.evaluate("eventsSeen.filter(e=>e[0]==='click' && e[1]==='football-toggle').length===2")
    assert not errors,errors
    print('PASS: rapid Like pair still selects second football')
    browser.close()
