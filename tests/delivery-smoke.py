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
            wabi.planet.stickersLoaded>0""")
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
        assert 20<=snap['slots']<=25 and snap['slots']<=len(covers)<=snap['slots']+16, snap
        assert snap['paint'] and snap['ready'] and snap['rest'] and snap['tracks']>=snap['slots']
        assert snap['earth']=='earth_daymap.jpg' and snap['stickers']>=70, snap
        assert not errors and '/aurora-christmas-tree.html' not in paths, (errors,paths)
        assert len(set(paths))==len(paths), paths
        if visit=='warm':
            assert all(not r[3] for r in sheets+earth+deps), 'expected cached assets'
        print(json.dumps(dict(visit=visit, **snap, num=len(rows), covers=len(covers),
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
    page.wait_for_function("window.wabi?.planet?.stickersLoaded>0", timeout=60000)
    sheets = [u for u in urls if u.startswith('/stickers/')]
    assert len(sheets)==4 and [u for u in sheets if u.endswith('.png')]==['/stickers/planet-atlas.png'], sheets
    assert not errors, errors
    print('PASS single failed sheet used its original PNG:', sheets, flush=True)
    page.context.close()


if __name__=='__main__':
    origin = sys.argv[1].rstrip('/')
    assert urlsplit(origin).hostname=='127.0.0.1' and urlsplit(origin).scheme=='http'
    with sync_playwright() as pw:
        browser = pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE_PATH'), headless=True,
                    args=['--enable-unsafe-swiftshader','--use-angle=swiftshader','--host-resolver-rules=MAP * ~NOTFOUND,EXCLUDE 127.0.0.1'])
        if '--fallback' in sys.argv:
            fallback(browser, origin)
        else:
            measure(browser, origin)
        browser.close()
