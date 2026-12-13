"""Offline interactive QA against an already-running local Aliyun build.

python tests/aurora-smoke.py http://127.0.0.1:3000 --mobile --live
python tests/aurora-smoke.py http://127.0.0.1:3000 --fallback
Requires Python Playwright and its browser. Set BROWSER_EXECUTABLE_PATH for
a local Chromium executable. --shots DIR writes actual PNGs for visual review.
"""
import argparse
import math
import os
from pathlib import Path
from urllib.parse import urlparse

from playwright.sync_api import sync_playwright


def exercise(browser, options):
    mobile, live = options.mobile, options.live
    w, h = options.width or (390 if mobile else 1280), options.height or (844 if mobile else 768)
    prefix = f'{options.browser}-{w}x{h}-{"cpu" if options.fallback else "gl"}-{"live" if live else "reduced"}'
    p = browser.new_page(viewport={'width': w, 'height': h}, is_mobile=mobile, has_touch=mobile,
                         color_scheme='dark' if mobile else 'light', reduced_motion='no-preference' if live else 'reduce')
    p.set_default_timeout(60000)
    cdp = p.context.new_cdp_session(p) if mobile and options.browser == 'chromium' else None
    errors, tree_requests, media = [], [], []
    origin = options.origin.rstrip('/')
    p.on('pageerror', lambda e: errors.append(str(e)))
    p.on('request', lambda r: tree_requests.append(r.url) if 'aurora-christmas-tree' in r.url else None)
    p.on('request', lambda r: media.append(r.url[:80]) if r.resource_type == 'media' else None)
    # Never call outside services, send analytics or fill the album-cover cache.
    p.route('**/*', lambda r: r.continue_() if r.request.url.startswith(origin + '/') and
            r.request.method == 'GET' and '/api/covers/' not in r.request.url else r.abort())
    p.add_init_script("""Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()}));""")
    if options.fallback:
        p.add_init_script("""if(window!==top){
        const g=HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext=function(n,...a){return n.includes('webgl')?null:g.call(this,n,...a)};
        }""")

    def shot(label):
        path = options.shots
        if path:
            path.mkdir(parents=True, exist_ok=True)
            return p.screenshot(path=str(path / f'{prefix}-{label}.png'))
        return p.screenshot()

    def hit(selector):
        p.locator(selector).tap() if mobile else p.locator(selector).click()

    def touch(kind, x=0, y=0):
        pts = [{'x': x, 'y': y, 'id': 1}] if kind in ('Start', 'Move') else []
        cdp.send('Input.dispatchTouchEvent', {'type': 'touch' + kind, 'touchPoints': pts})

    def tap(x, y):
        p.touchscreen.tap(x, y) if mobile else p.mouse.click(x, y)

    def gesture(x, y, dx=0, hold=0, before_move=0):
        if cdp:
            touch('Start', x, y)
            if before_move:
                p.wait_for_timeout(before_move)
            if dx:
                for i in range(1, 6):
                    touch('Move', x + round(dx*i/5), y)
        else:
            p.mouse.move(x, y)
            p.mouse.down()
            if before_move:
                p.wait_for_timeout(before_move)
            if dx:
                p.mouse.move(x + dx, y, steps=5)
        if hold:
            p.wait_for_timeout(hold)
        touch('End') if cdp else p.mouse.up()

    def backing(document, expected, *surfaces):
        result = document.evaluate("""selectors=>[
          document.querySelector('meta[name=theme-color]').content,
          ...selectors.map(s=>getComputedStyle(document.querySelector(s)).backgroundColor)
        ]""", ['html', 'body', *surfaces])
        colour = 'rgb(0, 0, 0)' if expected == '#000000' else 'rgb(244, 246, 250)'
        assert result == [expected] + [colour] * (2 + len(surfaces)), result

    def ready():
        p.wait_for_selector('#aurora-dialog[open] #aurora-frame.ready')
        child = p.locator('#aurora-frame').element_handle().content_frame()
        child.wait_for_selector('#aurora-dome', state='attached')
        backing(p, '#000000', '#aurora-frame')
        backing(child, '#000000', '.experience')
        return child

    def returned(keyboard):
        p.wait_for_function("""!document.querySelector('#aurora-dialog').open && !history.state?.aurora &&
            !document.querySelector('#aurora-frame') && wabi.state==='revealed' && wabi.position.radius<140""")
        focus = p.evaluate("""()=>{const el=document.querySelector('#tree-toggle'),s=getComputedStyle(el);
          return [document.activeElement.id,el.matches(':focus-visible'),s.outlineStyle,s.textDecorationLine,s.boxShadow]}""")
        print('Return focus', focus, flush=True)
        assert focus[2] == 'none' and focus[4] == 'none', focus
        if keyboard:
            assert focus[0] == 'tree-toggle' and focus[3] == 'underline', focus
        else:
            assert focus[3] == 'none', focus
        assert p.evaluate('[wabi.planet.name,wabi.theme,wabi.orbit]') == original
        backing(p, home_color)

    p.goto(origin + ('/share' if mobile else '/'), wait_until='domcontentloaded')
    p.wait_for_function("window.wabi?.state==='rest'")
    hit('#start')
    p.wait_for_function("wabi.state==='revealed' && +document.querySelector('#greeting h1').style.opacity>.99")
    assert not errors and not tree_requests, (errors, tree_requests)
    original = p.evaluate('[wabi.planet.name,wabi.theme,wabi.orbit]')
    home_color = '#000000' if original[1] == 'night' else '#f4f6fa'
    backing(p, home_color)
    print(prefix, original, flush=True)
    if cdp and not live:
        # The scene owns only a single, uninterrupted touch. A second
        # finger used to turn the first one's release into a planetary exit.
        ax, ay = map(round, p.evaluate('[wabi.position.x,wabi.position.y]'))
        touch('Start', ax, ay)
        cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [
            {'x': ax, 'y': ay, 'id': 1}, {'x': ax+54, 'y': ay, 'id': 2}]})
        touch('End')
        p.wait_for_timeout(420)
        assert p.evaluate('[wabi.state,wabi.planet.name,wabi.theme,wabi.orbit]') == ['revealed', *original]

        # Simulate the document lifecycle: headless browser tabs do not
        # reliably become hidden when another page gets focus.
        touch('Start', ax, ay)
        p.evaluate("""()=>{
          Object.defineProperty(document,'hidden',{value:true,configurable:true});
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        p.wait_for_timeout(850)
        p.evaluate("""()=>{
          delete document.hidden;
          document.dispatchEvent(new Event('visibilitychange'));
        }""")
        touch('End')
        p.wait_for_timeout(420)
        assert p.evaluate('[wabi.state,wabi.planet.name,wabi.theme,wabi.orbit]') == ['revealed', *original]
        print('Two fingers and a simulated hidden hold left the home scene intact', flush=True)
    if live:
        p.wait_for_function("wabi.planet.orbitPortraits.length>=4", timeout=60000)
        sizes = p.evaluate('wabi.planet.orbitPortraits.map(s=>s.size*wabi.position.radius)')
        print('Floating cover diameters, CSS px:', [round(x, 2) for x in sizes], flush=True)
        cap = max(24, min(36, h*.048, max(26, w*.076)))
        assert cap * .72 <= min(sizes) < max(sizes) <= cap + .01, sizes
        shot('floating')
    p.evaluate("""()=>{window.motionLog=[];
        function step(){ const pos=wabi.position;
          motionLog.push([performance.now(),pos.y,pos.radius,!!document.querySelector('#aurora-frame.ready')]);
          if(!motionLog.at(-1)[3] && motionLog.length<1200)requestAnimationFrame(step);
        } requestAnimationFrame(step)}""")
    hit('#tree-toggle')
    f = ready()
    assert not f.locator('audio,video,button,#code-panel,.code-panel').count()
    dome_ring = "el=>getComputedStyle(el,'::after').borderTopStyle"
    assert f.locator('#aurora-dome').evaluate(dome_ring) == 'none', 'pointer entry left a ring'
    assert f.locator('h1').text_content().strip() == 'Merry Christmas'
    assert not f.locator('#aurora-signature, #aurora-dome canvas').count()
    assert f.evaluate("!!document.querySelector('#tree-canvas').getContext('2d')") == options.fallback
    if live:
        motion = p.evaluate('window.motionLog')
        print('Globe return frames:', len(motion), 'last:', motion[-1], flush=True)
        assert max(t[1] for t in motion) > h*.965 and any(.5*h < t[1] < .94*h for t in motion)
    cx, r = w//2, round(min(200, w*.465, h*.265))
    cy = h - r//2
    tap(cx, h-r-15)  # arc above the glass
    tap(int(cx+.85*r), int(h-.85*r))  # outside the circle, inside its bounding rectangle
    tap(round(w*.08), round(h*.1))
    if not live:
        # A settled background makes the later palette change unambiguous.
        p.wait_for_timeout(400)
        untinted = shot('original')
    tap(cx, round(.41*h))
    p.keyboard.press('Escape')
    p.wait_for_timeout(350)
    assert p.locator('#aurora-dialog[open]').count() and not f.is_detached()
    if not live:
        p.wait_for_timeout(750)
        assert shot('tinted') != untinted, 'single tree tap did not recolor a settled scene'
    # A deliberate swipe must neither add the mark nor close the tree.
    gesture(cx, cy, round(w*.22), hold=610)
    assert not f.is_detached() and not f.locator('#aurora-signature, #aurora-dome canvas').count()
    # Simulate a stalled first frame on a low-power device. Even after the
    # long-press threshold a late swipe must not commit a transient mark.
    gesture(cx, cy, -round(w*.22), before_move=625)
    assert not f.is_detached() and not f.locator('#aurora-signature, #aurora-dome canvas').count()
    print('Quick swipe and delayed swipe left no signature', flush=True)
    p.wait_for_timeout(350)
    before = shot('before')

    # Inspect while the finger is still down: release now eases to the front.
    def angle():
        return math.degrees(f.evaluate('treeGesture.update()'))

    def check_turn(degrees):
        actual = angle()
        assert abs(actual - degrees) < .01, (actual, degrees)

    def let_settle():
        if live:
            f.wait_for_function('treeGesture.update() === 0', timeout=3500)
        check_turn(0)

    start_x, end_x, ty = round(.1*w), round(.9*w), round(.38*h)
    if cdp:
        touch('Start', start_x, ty)
        touch('Move', end_x, ty)
    else:
        p.mouse.move(start_x, ty)
        p.mouse.down()
        p.mouse.move(end_x, ty, steps=3)
    check_turn(14)
    p.wait_for_timeout(150)
    assert shot('rotated') != before and not f.is_detached(), 'drag did not redraw the scene'
    back_x = end_x - round(.1*min(w,h))
    touch('Move', back_x, ty) if cdp else p.mouse.move(back_x, ty)
    assert 0 < angle() < 14
    touch('Move', start_x, ty) if cdp else p.mouse.move(start_x, ty)
    check_turn(-14)
    touch('End') if cdp else p.mouse.up()
    let_settle()
    for direction, stop in (('ArrowRight', 14), ('ArrowLeft', -14)):
        for _ in range(6):
            p.keyboard.down(direction)
        check_turn(stop)
        p.keyboard.up(direction)
        let_settle()
    print('Tree drag and arrow limits ±14°, reverse without windup, return to centre', flush=True)
    if not live:
        # When settled, a hold on the tree exclusively toggles snowfall.
        state = '() => [treeSnow.enabled, treeState.palette, treeState.replayAt]'
        previous = f.evaluate(state)
        gesture(cx, round(.41*h), hold=640)
        p.wait_for_timeout(390)
        assert f.evaluate(state) == [True, *previous[1:]]
        gesture(cx, round(.41*h), round(.16*w), before_move=630)
        gesture(round(.035*w), round(.2*h), hold=625)
        assert f.evaluate(state) == [True, *previous[1:]]
        p.keyboard.press('s')
        assert f.evaluate(state) == previous
    gesture(cx, cy, hold=760)
    f.wait_for_selector('#aurora-signature', state='attached')
    p.wait_for_timeout(1150)
    assert f.locator('#aurora-dome > canvas#aurora-signature').count() == 1
    sig = f.locator('#aurora-signature')
    measure_ink = """el=>{
      const {width:w,height:h}=el, data=el.getContext('2d').getImageData(0,0,w,h).data;
      let gold=0,escaped=0,top=0,bottom=-h;
      for(let i=0;i<data.length;i+=4) {
        if(data[i+3]<40)continue;
        const x=i/4%w-w/2,y=Math.floor(i/4/w)-h;
        if(Math.hypot(x,y)>h+1)escaped++;
        if(data[i]>data[i+2]&&data[i]>175){
          gold++;
          top=Math.min(top,y);
          bottom=Math.max(bottom,y);
        }
      }
      return [el.ariaLabel||el.getAttribute('aria-label'),gold,escaped,-(top+bottom)/(2*h)];
    }"""
    ink = sig.evaluate(measure_ink)
    print('Signature label, gold, escaped, height over radius:', ink, flush=True)
    assert ink[0] == '悦饼' and ink[1] > 100 and ink[2] == 0, ink
    shot('signed')
    gesture(cx, cy, -round(w*.17), before_move=625)
    assert not f.is_detached() and f.locator('#aurora-dome > canvas#aurora-signature').count() == 1
    if live:
        p.wait_for_timeout(15000)
        shot('final')
    # Hit the painted text itself; the two signatures have distinct arcs.
    sign_y = h - round(ink[3] * r)
    # A held signature should not trigger a delayed exit.
    gesture(cx, sign_y, hold=630)
    p.wait_for_timeout(420)
    assert not f.is_detached() and sig.get_attribute('aria-label') == '悦饼'
    f.evaluate("""()=>{window.touchTimes=[];
      addEventListener('pointerdown',e=>touchTimes.push(e.timeStamp),true)}""")
    tap(cx, sign_y)
    tap(cx, sign_y)
    print('Double tap separation, ms:', f.evaluate('touchTimes[1]-touchTimes[0]'), flush=True)
    f.wait_for_selector('#aurora-signature[aria-label="yueb1ng"]', timeout=3500)
    p.wait_for_timeout(1100)
    shot('latin')
    latin = sig.evaluate(measure_ink)
    assert latin[0] == 'yueb1ng' and latin[1] > 100 and latin[2] == 0, latin
    latin_y = h - round(latin[3] * r)
    tap(cx, latin_y)
    tap(cx, latin_y)
    f.wait_for_selector('#aurora-signature[aria-label="悦饼"]', timeout=3500)
    p.keyboard.press('n')
    f.wait_for_selector('#aurora-signature[aria-label="yueb1ng"]', timeout=3500)
    assert set(f.locator('#aurora-dome').get_attribute('aria-keyshortcuts').split()) >= {'C', 'R', 'S', 'N'}
    p.keyboard.press('n')
    f.wait_for_selector('#aurora-signature[aria-label="悦饼"]', timeout=3500)
    tap(cx, sign_y)  # Single tap on the name returns, just like clear glass.
    returned(False)
    shot('returned')
    p.keyboard.press('Enter')
    f = ready()
    assert not f.locator('#aurora-signature, #aurora-dome canvas').count()
    check_turn(0)
    f.wait_for_function("document.activeElement.id==='aurora-dome'")
    assert f.locator('#aurora-dome').evaluate(dome_ring) == 'dotted', 'missing keyboard focus'
    if not live:
        # The ring is already visible; only the tree should change now.
        p.wait_for_timeout(450)
        base = shot('keyboard')
        p.keyboard.press('c')
        p.wait_for_timeout(450)
        tint = shot('keyboard-tint')
        assert base != tint, 'C did not change the tree'
        p.keyboard.press('r')
        p.wait_for_timeout(620)
        assert shot('keyboard-replay') != tint, 'R did not restart the tree'
    p.keyboard.press('Space')
    returned(True)
    hit('#tree-toggle')
    ready()
    p.go_back()
    p.wait_for_function("!document.querySelector('#aurora-dialog').open && !document.querySelector('#aurora-frame')")
    assert p.evaluate('[wabi.planet.name,wabi.theme,wabi.orbit]') == original
    assert not errors and not media, (errors, media)
    print('PASS', prefix, flush=True)
    p.close()


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('origin')
    parser.add_argument('--browser', choices=['chromium', 'webkit'], default='chromium')
    parser.add_argument('--mobile', action='store_true')
    parser.add_argument('--live', action='store_true')
    parser.add_argument('--fallback', action='store_true')
    parser.add_argument('--width', type=int)
    parser.add_argument('--height', type=int)
    parser.add_argument('--shots', type=Path)
    args = parser.parse_args()
    if urlparse(args.origin).hostname not in ('127.0.0.1', 'localhost', '::1'):
        parser.error('Use a loopback server.')
    with sync_playwright() as pw:
        launch = {}
        if args.browser == 'chromium':
            launch = {'executable_path': os.getenv('BROWSER_EXECUTABLE_PATH'),
                      'args': ['--enable-unsafe-swiftshader', '--use-angle=swiftshader']}
        browser = getattr(pw, args.browser).launch(**launch)
        try:
            exercise(browser, args)
        finally:
            browser.close()
