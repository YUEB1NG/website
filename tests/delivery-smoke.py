"""Measure one cold and warm homepage visit against an isolated local release.
Run with Python Playwright. Set BROWSER_EXECUTABLE_PATH if needed.
No interception: routing would disable the browser's actual HTTP cache.
"""
import json
import os
import sys
from urllib.parse import urlsplit

from playwright.sync_api import sync_playwright


def measure(browser, origin):
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,
                            color_scheme='light', reduced_motion='no-preference')
    page.set_default_timeout(60000)
    cdp = page.context.new_cdp_session(page)
    cdp.send('Network.enable')
    cdp.send('Network.setBlockedURLs', {'urls':['https://*','*/api/covers/*','*/api/pageview']})
    cdp.send('Network.emulateNetworkConditions', {'offline':False, 'latency':80,
             'downloadThroughput':1250000,'uploadThroughput':500000})
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.add_init_script("""Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    if(location.protocol==='http:')sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()}));
    let seed=669;
    Math.random=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296);
    for(const ev of ['scene-ready','opening-finished','load-failed']){
        addEventListener('wabi:'+ev,()=>performance.mark(ev),{once:true});
    }""")
    for visit in ('cold','warm'):
        page.goto(origin+'/', wait_until='domcontentloaded')
        page.wait_for_function("""window.wabi?.state==='rest' && wabi.planet.covers?.visibleSlots>0 &&
            wabi.planet.starterStickers===6""")
        assert page.evaluate("""()=>wabi.planet.stickersLoaded===0 &&
              performance.getEntriesByType('resource').every(e=>!e.name.includes('-atlas.'))""")
        # The cover budget belongs to the opening, before tapping Start. Once
        # active, the orbit can rotate in new covers while full sheets settle.
        before = page.evaluate("""()=>performance.getEntriesByType('resource').filter(
              e=>new URL(e.name).pathname.startsWith('/music-covers/')).length""")
        page.locator('#start').click()
        page.wait_for_function("wabi.planet.stickersLoaded===170")
        snap = page.evaluate("""()=>{
            const when=key=>Math.round(performance.getEntriesByName(key)[0]?.startTime||0);
            const entries=[...performance.getEntriesByType('navigation'), ...performance.getEntriesByType('resource')];
            return {paint:when('first-contentful-paint'), ready:when('scene-ready'), rest:when('opening-finished'),
              slots:wabi.planet.covers.visibleSlots, tracks:wabi.planet.covers.poolCount,
              stickers:wabi.planet.stickersLoaded, earth:wabi.planet.surfaceTexture,
              requests:entries.map(e=>[new URL(e.name).pathname,Math.round(e.startTime),Math.round(e.responseEnd),
                                      e.transferSize,e.encodedBodySize,e.decodedBodySize])}
        }""")
        rows = snap.pop('requests')
        paths = [row[0] for row in rows]
        covers = [r for r in rows if r[0].startswith('/music-covers/')]
        sheets = [r for r in rows if r[0].startswith('/stickers/')]
        earth = [r for r in rows if r[0].startswith('/planets/earth')]
        deps = [r for r in rows if r[0].startswith('/assets/')]
        assert len(earth)==4 and len(sheets)==3, (earth,sheets)
        assert 20<=snap['slots']<=25 and snap['slots']<=before<=snap['slots']+16, (before,snap)
        assert before<=len(covers)
        assert snap['paint'] and snap['ready'] and snap['rest'] and snap['tracks']>=snap['slots']
        assert snap['earth']=='earth_daymap.jpg' and snap['stickers']>=70, snap
        assert not errors and '/aurora-christmas-tree.html' not in paths, (errors,paths)
        assert len(set(paths))==len(paths), paths
        if visit=='warm':
            assert all(not r[3] for r in sheets+earth+deps), 'expected cached assets'
        print(json.dumps(dict(visit=visit, **snap, num=len(rows), covers=len(covers), covers_before_entry=before,
            bytes_before_ready=sum(r[4] for r in rows if r[2]<=snap['ready'] and r[3]),
            dependencies=sum(r[4] for r in deps if r[3]),
            sheets=sum(r[4] for r in sheets if r[3]), wire=sum(r[3] for r in rows),
            scene_ms=max(r[2] for r in deps), sticker_ms=max(r[2] for r in sheets))), flush=True)
        if os.environ.get('OVERVIEW'):
            print(json.dumps([r for r in rows if not r[0].startswith('/music-covers/')]), flush=True)
        page.goto('about:blank')
    page.context.close()


def fallback(browser, origin):
    # Inject one failed sheet. No other PNGs should be requested by the app.
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,
                            reduced_motion='reduce')
    urls, errors = [], []
    page.add_init_script("""Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    if(location.protocol==='http:')sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()}));""")
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.on('request', lambda r: urls.append(urlsplit(r.url).path))
    page.route('**/*', lambda route: route.continue_() if route.request.url.startswith(origin+'/')
               and '/api/covers/' not in route.request.url and not route.request.url.endswith('planet-atlas.webp')
               else route.abort())
    page.goto(origin+'/', wait_until='domcontentloaded')
    page.wait_for_function("window.wabi?.state==='rest' && wabi.planet.starterStickers===6", timeout=60000)
    assert not [u for u in urls if u.startswith('/stickers/')]
    page.locator('#start').click()
    page.wait_for_function("wabi.planet.stickersLoaded===170", timeout=60000)
    sheets = [u for u in urls if u.startswith('/stickers/')]
    assert len(sheets)==4 and [u for u in sheets if u.endswith('.png')]==['/stickers/planet-atlas.png'], sheets
    assert not errors, errors
    print('PASS single failed sheet used its original PNG:', sheets, flush=True)
    page.context.close()


def missing_assets(browser, origin, block_all=False):
    page = browser.new_page(viewport={'width':390,'height':844}, is_mobile=True, has_touch=True,
                            reduced_motion='reduce')
    page.set_default_timeout(90000)
    failed, errors = [], []
    page.add_init_script("""Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    if(location.protocol==='http:')sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()}));""")
    page.on('pageerror', lambda e: errors.append(str(e)))
    def intercept(route):
        url = route.request.url
        if not url.startswith(origin+'/') or '/api/' in url:
            route.abort()
        elif '/music-covers/' in url and not failed:
            failed.append(url)
            route.abort()
        elif '/stickers/' in url and (block_all or '/stranger-atlas.' in url):
            route.abort()
        else:
            route.continue_()
    page.route('**/*', intercept)
    page.goto(origin+'/', wait_until='domcontentloaded')
    page.wait_for_function("window.wabi?.state==='rest' && wabi.planet.starterStickers===6")
    burst=page.evaluate("""()=>{
      document.querySelector('#start').click();
      document.querySelector('#celebrate').click();
      return [wabi.planet.stickersLoaded,wabi.planet.bursts];
    }""")
    assert burst[0]==0 and 3<=burst[1]<=6, burst
    page.wait_for_function('wabi.planet.covers?.visibleSlots>=20')
    if not block_all:
        page.wait_for_function('wabi.planet.stickersLoaded===117')
    page.keyboard.press('o')
    page.wait_for_function('wabi.orbit && wabi.planet.orbitMix>.99')
    state=page.evaluate("""()=>{
      document.querySelector('#celebrate').click();
      const p=wabi.planet;
      return [p.stickersLoaded,p.lastBurst,p.orbitCount,p.covers.coverKeys];
    }""")
    assert len(failed)==1 and state[0]==(0 if block_all else 117), (failed,state)
    assert 3<=state[1]['count']<=6 and state[2]==len(set(state[3])) and 20<=state[2]<=25
    if not block_all:
        assert 'stranger' not in state[1]['categories']
    assert not errors, errors
    print('PASS missing one cover and', 'all sheets' if block_all else 'one sheet',
          'first burst',burst[1],'full stickers',state[0],'visible',state[2],flush=True)
    page.context.close()


if __name__=='__main__':
    origin = sys.argv[1].rstrip('/')
    assert urlsplit(origin).hostname=='127.0.0.1' and urlsplit(origin).scheme=='http'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE_PATH'), headless=True,
                    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1'])
        if '--fallback' in sys.argv:
            fallback(browser, origin)
            missing_assets(browser, origin)
            missing_assets(browser, origin, True)
        else:
            measure(browser, origin)
        browser.close()
