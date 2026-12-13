"""Offline GL/Canvas snowfall regression on real hand lettering.

Requires Playwright. Set BROWSER_EXECUTABLE_PATH to a local Chromium.
The clock advances in 30 Hz physics steps; the renderer samples key frames.
"""
import os
from pathlib import Path

from playwright.sync_api import sync_playwright

tree = Path(__file__).resolve().parents[1] / 'public/aurora-christmas-tree.html'
url = 'http://127.0.0.1/aurora-christmas-tree.html'


def exercise(browser, cpu):
    p = browser.new_page(viewport={'width': 390, 'height': 844}, has_touch=True,
                         is_mobile=True, color_scheme='dark', reduced_motion='no-preference')
    errors = []
    p.on('pageerror', lambda error: errors.append(str(error)))
    p.route('**/*', lambda r: r.fulfill(path=tree, content_type='text/html')
            if r.request.url == url else r.abort())
    if cpu:
        p.add_init_script("""const get=HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext=function(n,...a){
            return n.includes('webgl')?null:get.call(this,n,...a)
          };""")
    p.add_init_script("""let now=1000, id=0, callbacks=new Map();
      performance.now=()=>now;
      requestAnimationFrame=fn=>{callbacks.set(++id,fn);return id};
      cancelAnimationFrame=i=>callbacks.delete(i);
      window.step=ms=>{
        const t=now+ms, cpu=document.body.classList.contains('compatible-tree');
        while(t-now>1000/30) {
          now+=1000/30;
          treeSnow.tick(treeClock.now(),390,844,false,cpu);
        }
        now=t;
        const queue=Array.from(callbacks.values());callbacks.clear();
        queue.forEach(f=>f(now));
        return treeSnow.stats;
      };
    """)
    p.goto(url)
    p.evaluate("""async()=>{
      await new Promise(done=>{
        const ro=new ResizeObserver(()=>{ro.disconnect();done()});
        ro.observe(document.getElementById('tree-canvas'));
      });
      treeClock.seconds=()=>19;
      document.getElementById('aurora-dome').focus();
      step(0);
    }""")

    def sample(ms):
        stats = p.evaluate('ms=>step(ms)', ms)
        assert p.evaluate("document.body.classList.contains('compatible-tree')") == cpu
        assert not errors, errors
        return stats

    p.keyboard.down("Enter")
    p.wait_for_function("document.getElementById('aurora-signature') !== null", polling=40, timeout=3000)
    p.keyboard.up("Enter")
    assert not sample(1200)['falling']
    p.keyboard.press("s")
    first = sample(2100)
    assert 0 < first['settled'] < 30
    full = sample(19500)
    assert first['settled'] < full['settled'] <= 96
    for next_name in ('yueb1ng', '悦饼'):
        p.keyboard.press("n")
        tossed = sample(190)
        assert p.locator('#aurora-signature').get_attribute('aria-label') == next_name
        assert tossed['settled'] == 0 and tossed['shed'] == full['settled']
        assert sample(1500)['shed'] == 0
        full = sample(20000)
        assert 0 < full['settled'] <= 96 and full['falling'] <= 316
    p.keyboard.press('s')
    assert 0 < sample(350)['opacity'] < 1
    assert sample(1200)['opacity'] == 0
    assert p.evaluate('treeSnow.count') == 0
    p.emulate_media(reduced_motion='reduce')
    p.keyboard.press('s')
    assert p.evaluate('treeSnow.stats.settled > 0 && treeSnow.stats.shed === 0')
    p.keyboard.press('n')
    assert p.evaluate('treeSnow.stats.shed === 0')
    p.keyboard.press('s')
    assert p.evaluate('treeSnow.count') == 0
    assert not errors, errors
    print('Canvas' if cpu else 'WebGL', 'snow settles, shakes off both scripts, fades and rests.')
    p.close()


with sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE_PATH'),
                                  args=['--enable-unsafe-swiftshader', '--use-angle=swiftshader',
                                        '--disable-accelerated-2d-canvas'])
    for fallback in (True, False):
        exercise(chromium, fallback)
    chromium.close()
