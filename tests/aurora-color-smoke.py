"""Offline, deterministic tree colour sweep. Requires Playwright and Pillow.

python tests/aurora-color-smoke.py
Set BROWSER_EXECUTABLE_PATH to use a local Chromium executable.
"""
import io
import os
from pathlib import Path

from PIL import Image, ImageChops
from playwright.sync_api import sync_playwright

tree = Path(__file__).resolve().parents[1] / 'public/aurora-christmas-tree.html'
url = 'http://127.0.0.1/aurora-christmas-tree.html'


def exercise(browser, fallback):
    page = browser.new_page(viewport={'width': 390, 'height': 844}, is_mobile=True,
                            has_touch=True, color_scheme='dark', reduced_motion='no-preference')
    page.route('**/*', lambda r: r.fulfill(path=tree, content_type='text/html')
               if r.request.url == url else r.abort())
    if fallback:
        page.add_init_script("""const get = HTMLCanvasElement.prototype.getContext;
          HTMLCanvasElement.prototype.getContext = function(n, ...args) {
            return n.includes('webgl') ? null : get.call(this,n,...args);
          }""")
    # Advance only the dye clock. Holding the sky, camera and tree at the
    # same instant makes it possible to measure the edge on the actual canvas.
    page.add_init_script("""let now = 1000, id = 0, frames = new Map();
      performance.now = () => now;
      requestAnimationFrame = fn => { frames.set(++id,fn); return id; };
      cancelAnimationFrame = i => frames.delete(i);
      window.step = ms => {
        now += ms;
        const queue = [...frames.values()];
        frames.clear();
        for (const fn of queue) fn(now);
      };""")
    page.goto(url)
    assert page.evaluate("document.body.classList.contains('compatible-tree')") == fallback
    page.evaluate("""async () => {
        // Let the initial resize callback settle before sampling.
        await new Promise(done => {
          const ro = new ResizeObserver(() => { ro.disconnect(); done(); });
          ro.observe(document.querySelector('#tree-canvas'));
        });
        treeClock.seconds = () => 19;
        step(19000);
        document.querySelector('#aurora-dome').focus();
    }""")

    def shot(delay):
        page.evaluate('ms => step(ms)', delay)
        return Image.open(io.BytesIO(page.screenshot(timeout=60000))).convert('RGB')

    def peak(a, b, y0, y1):
        diff = ImageChops.difference(a, b).crop((0, y0, 390, y1))
        return max(high for _, high in diff.getextrema())

    assert page.evaluate('TREE_PALETTES.length === 6 && FIR_PALETTE === 1')
    # Compare local points at one height: the front must ripple between
    # branches, without ever escaping the bounded dye buffer.
    assert page.evaluate("""() => {
        const bands = Array.from({length: 100}, (_, i) => dyeBand(i*.025-1.25,.3,.5,.4));
        return Math.max(...bands)-Math.min(...bands)>=5 &&
          dyeBand(0,0,0,0) === 0 && dyeBand(0,0,1,1) === dyeRows.length-1;
    }""")
    silver = shot(0)
    page.keyboard.press('c')
    midway = shot(370)
    fir = shot(370)
    # A real top-to-bottom change, not an all-over tint or static image.
    # Keep clear of the folded front (up to 6 bands either side, plus
    # perspective). The crown and skirt must remain fully separated.
    assert peak(midway, silver, 130, 265) > 12
    assert peak(midway, fir, 130, 265) <= 4
    assert peak(midway, silver, 472, 560) <= 4
    assert peak(midway, fir, 472, 560) > 12
    assert peak(midway, silver, 0, 85) <= 6
    assert peak(midway, silver, 610, 844) <= 4

    # A second pass is allowed to follow the first before the hem is done.
    page.keyboard.press('c')
    page.evaluate('step(390)')
    page.keyboard.press('c')
    page.evaluate('step(75)')
    assert page.evaluate('[0,15,37].map(i => Math.floor(dyeRows[i]))') == [3, 2, 1]
    for _ in range(3):
        page.keyboard.press('c')
    assert peak(shot(750), silver, 0, 844) == 0
    page.emulate_media(reduced_motion='reduce')
    page.keyboard.press('c')
    page.wait_for_function('dyeRows.every(value => value === 1)', polling=50, timeout=2000)
    print('Canvas2D' if fallback else 'WebGL', 'colour sweep, overlap, wrap, reduced motion passed')
    page.close()


with sync_playwright() as pw:
    chromium = pw.chromium.launch(executable_path=os.getenv('BROWSER_EXECUTABLE_PATH'),
                                  args=['--use-angle=swiftshader', '--enable-unsafe-swiftshader',
                                        '--disable-accelerated-2d-canvas'])
    for cpu in (True, False):
        exercise(chromium, cpu)
    chromium.close()
