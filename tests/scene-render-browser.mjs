// Run against a local production preview. Only the test runner needs Playwright.
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';

const {chromium}=await import('playwright').catch(()=>import('../.tools/cool-particles-runtime/node_modules/playwright/index.mjs'));
const edge=(process.env['ProgramFiles(x86)']||'')+'/Microsoft/Edge/Application/msedge.exe';
const browser=await chromium.launch({
  executablePath:process.env.BROWSER_EXECUTABLE_PATH || (existsSync(edge)?edge:undefined),
  args:['--enable-unsafe-swiftshader'],headless:true,
});

try {
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',hasTouch:true});
  const errors=[];
  page.on('pageerror',error=>errors.push(error.message));
  page.on('console',m=>{if(m.type()==='error'&&/shader|webgl|three/i.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>{
    sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()}));
    const totals=window.drawCounts={sky:0,clear:0,bounds:0};
    function count(proto,name,key,matches){
      const original=proto[name];
      proto[name]=function(...args){
        if(matches(this))totals[key]++;
        return original.apply(this,args);
      };
    }
    count(WebGLRenderingContext.prototype,'drawArrays','sky',gl=>gl.canvas.id==='scene');
    count(WebGL2RenderingContext.prototype,'clear','clear',gl=>gl.canvas.id==='planet-scene');
    count(Element.prototype,'getBoundingClientRect','bounds',el=>el.id==='social'||el.id==='greeting');
  });
  const sample=()=>page.evaluate(async()=>{
    const frame=()=>new Promise(requestAnimationFrame);
    await frame();
    const start={...window.drawCounts};
    for(let i=0;i<24;i++)await frame();
    const end=window.drawCounts;
    return {sky:end.sky-start.sky,clear:end.clear-start.clear,bounds:end.bounds-start.bounds};
  });
  await page.goto(process.env.WABI_TEST_URL||'http://127.0.0.1:5173/');
  await page.waitForFunction(()=>window.wabi?.state==='rest'&&wabi.planet.warmedPlanets.length===10);
  assert.deepEqual(await sample(),{sky:48,clear:0,bounds:0});

  await page.mouse.move(195,405);
  await page.mouse.down();
  await page.mouse.move(195,105,{steps:12});
  await page.mouse.up();
  await page.waitForFunction(()=>wabi.state==='revealed'&&Math.fround(wabi.planet.surfaceMix)===1);
  assert.deepEqual(await sample(),{sky:24,clear:24,bounds:0});
  await page.keyboard.press('Escape');
  await page.waitForFunction(()=>wabi.position.radius>199.9);
  await page.emulateMedia({reducedMotion:'reduce'});
  await page.waitForTimeout(300);
  assert.deepEqual(await sample(),{sky:0,clear:0,bounds:0});

  for(const height of [320,390,568]){
    await page.setViewportSize({width:height===568?320:844,height});
    await page.locator('#start').click();
    // A reduced-motion click sets the target immediately. Wait for its first painted layout.
    await page.waitForFunction(()=>wabi.state==='revealed' &&
      ['greeting','social'].every(id=>Number(document.getElementById(id).style.opacity)>.99));
    const fits=await page.evaluate(()=>{
      const rect=id=>document.getElementById(id).getBoundingClientRect();
      return rect('orb').bottom<rect('greeting').top && rect('greeting').bottom<rect('social').top;
    });
    assert.ok(fits,'clearance at '+height+'px');
    // Once the two warm-up passes and the entrance have settled, neither
    // canvas needs to repaint a motionless planet on a static star field.
    if(await page.evaluate(()=>wabi.planet.renderer==='threejs'&&wabi.planet.footballCache>=2)){
      assert.deepEqual(await sample(),{sky:0,clear:0,bounds:0});
    }
    await page.keyboard.press('Escape');
  }
  // A dated match ball must fit the resized layout together with its label.
  // Preserve the background-only checks for the separate ASCII preview.
  if(await page.evaluate(()=>wabi.planet.modelStyle==='miniature-worlds')){
    await page.waitForFunction(()=>wabi.state==='rest');
    await page.locator('#start').click();
    await page.waitForFunction(()=>wabi.state==='revealed');
    const sizes=[[320,568],[375,667],[390,844],[568,320],[844,390],[1440,900]];
    for(const [i,[width,height]] of sizes.entries()){
      await page.setViewportSize({width,height});
      await page.locator('#football-toggle').click();
      await page.waitForFunction(year=>wabi.planet.year===year,2026-4*i);
      await page.waitForFunction(()=>document.getElementById('object-caption').getBoundingClientRect().height>0);
      const ok=await page.evaluate(()=>{
        const [ball,caption,words,social]=['orb','object-caption','greeting','social']
          .map(id=>document.getElementById(id).getBoundingClientRect());
        const centered=[ball,caption,words].every(rect=>Math.abs(rect.x+rect.width/2-innerWidth/2)<3);
        return centered&&ball.bottom<caption.top&&caption.bottom<words.top&&words.bottom<social.top
          &&document.scrollingElement.scrollWidth===innerWidth;
      });
      assert.ok(ok,'football caption clearance at '+width+'x'+height);
    }
  }
  assert.deepEqual(errors,[]);
  console.log('Wabi passes, reduced motion, touch target and short screen clearance passed');
} finally {await browser.close();}
