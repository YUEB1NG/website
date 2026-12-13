// node tests/worlds-browser.mjs against the production preview.
// Playwright is a test-only tool. No test code is used in the live scene.
import assert from 'node:assert/strict';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
import {editions} from '../src/matchballs.ts';
const {chromium}=await import('playwright').catch(()=>import('../.tools/cool-particles-runtime/node_modules/playwright/index.mjs'));
const edge=(process.env['ProgramFiles(x86)']||'')+'/Microsoft/Edge/Application/msedge.exe';
const browser=await chromium.launch({
  executablePath:process.env.BROWSER_EXECUTABLE_PATH || (existsSync(edge)?edge:undefined),
  args:['--enable-unsafe-swiftshader'],headless:true,
});
const folder=process.env.WORLD_QA_DIR||'artifacts/worlds-browser';
mkdirSync(folder,{recursive:true});
const checks=[],errors=[],models=[],cups=[];
try{
  const page=await browser.newPage({hasTouch:true,isMobile:true,colorScheme:'dark',
    viewport:{width:390,height:844},deviceScaleFactor:1});
  const snap=async name=>page.screenshot({path:folder+'/'+name+'.png'});
  page.on('pageerror',e=>errors.push(e.message));
  page.on('console',m=>{if(m.type()==='error' && /shader|WebGL|THREE/i.test(m.text()))errors.push(m.text());});
  await page.addInitScript(()=>sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()})));
  const rest=()=>page.waitForFunction(()=>window.wabi?.state==='rest'&&wabi.planet.surfaceMix===0);
  const open=async()=>{
    await page.locator('#start').click();
    await page.waitForFunction(()=>wabi.state==='revealed'&&wabi.planet.surfaceMix>.99995);
  };
  const like=()=>page.locator('#football-toggle').click();
  const rotating=async()=>{
    const a=await page.evaluate(()=>wabi.planet.modelAngle);
    await page.waitForFunction(first=>Math.abs(wabi.planet.modelAngle-first)>.002,a,{timeout:1800});
  };
  await page.goto(process.env.WABI_TEST_URL||'http://127.0.0.1:5173/');
  await rest();
  assert.ok(await page.evaluate(()=>wabi.planet.warmedPlanets.includes(2)));
  await open();
  assert.equal(await page.evaluate(()=>wabi.planet.activeModel),'Earth');
  const checkSize=async()=>{
    const r=await page.evaluate(()=>[wabi.position.radius,document.querySelector('#orb').getBoundingClientRect().width,wabi.planet.surfaceScale]);
    assert.equal(r[2],.9);
    assert.ok(Math.abs(r[0]*r[2]-77.3955)<.4,JSON.stringify(r));
    assert.ok(Math.abs(r[0]-85.995)<.4&&Math.abs(r[1]-171.99)<.9,JSON.stringify(r));
  };
  await page.waitForFunction(()=>Math.abs(wabi.position.radius-85.995)<.3);
  await checkSize();
  await snap('earth');
  await page.waitForFunction(()=>wabi.planet.warmedPlanets.length===10);
  await page.waitForFunction(()=>wabi.planet.stickersLoaded>0);
  await page.touchscreen.tap(195,338);await page.touchscreen.tap(195,338);
  await page.waitForFunction(()=>wabi.planet.bursts>=3);
  await page.waitForTimeout(425);
  assert.ok(await page.evaluate(()=>wabi.state==='revealed'&&wabi.planet.bursts<=6));
  checks.push('double-tap stickers');
  await page.mouse.move(195,338);await page.mouse.down();await page.waitForTimeout(625);await page.mouse.up();
  await page.waitForFunction(()=>wabi.orbit&&wabi.planet.orbitMix>.99);
  const coverKeys=await page.evaluate(()=>wabi.planet.covers.coverKeys);
  assert.ok(coverKeys.length>=20&&coverKeys.length<=25);
  await snap('orbit');
  await page.waitForTimeout(550);
  assert.deepEqual(coverKeys,await page.evaluate(()=>wabi.planet.covers.coverKeys));
  checks.push('long press, orbit and cover identity');
  await page.keyboard.press('o');
  await page.mouse.move(195,338);await page.mouse.down();
  await page.mouse.move(8,361,{steps:9});await page.waitForTimeout(240);
  assert.ok(await page.evaluate(()=>wabi.position.x<45));
  await page.mouse.move(195,338,{steps:8});await page.mouse.up();
  await page.waitForTimeout(1000);
  checks.push('edge drag');
  await like();
  // The whole catalogue is exercised with real animation, including cold objects.
  for(const [i,edition] of editions.entries()){
    if(i>0)await like();
    await page.waitForFunction(()=>wabi.planet.footballTransition?.progress>.12,null,{timeout:9000});
    const motion=await page.evaluate(()=>wabi.planet.lastMotion);
    if(i<6){await page.waitForFunction(()=>wabi.planet.footballTransition?.progress>.35);await snap('motion-'+motion);}
    await page.waitForFunction(()=>wabi.planet.mode==='football'&&!wabi.planet.footballTransition&&!wabi.planet.pendingFootball);
    const info=await page.evaluate(()=>{
      const p=wabi.planet;
      return {year:p.year,name:p.name,panels:p.panelCount,motion:p.lastMotion,programs:p.shaderPrograms,
        click:p.lastFootballClickMs,maintenance:p.maintenance,caption:document.getElementById('object-caption').textContent};
    });
    assert.equal(info.name,edition.name);
    assert.equal(info.year,edition.year);
    assert.ok(info.panels>=4);
    assert.equal(info.maintenance.workDuringTransition,0);
    assert.ok(info.maintenance.retired<=3,'retired balls should be bounded');
    assert.equal(info.maintenance.coverUploadsDuringMorph,0);
    assert.ok(info.caption.includes(edition.name)&&info.caption.includes(String(edition.year)));
    await rotating();
    await checkSize();
    cups.push(info);
    console.log('verified',i+1,info.year,info.name,motion);
    if(i===0)await snap('trionda');
  }
  for(let i=0;i<cups.length;i+=6)assert.equal(new Set(cups.slice(i,i+6).map(c=>c.motion)).size,6);
  assert.ok(cups.at(-1).maintenance.disposals>=20,'rapid switching must also release resources');
  checks.push('24 match balls, rotation, date order, six morphs and bounded retirement');
  await page.touchscreen.tap(195,338);
  await page.waitForTimeout(120);
  assert.equal(await page.evaluate(()=>wabi.state),'revealed');
  await rest();
  checks.push('original tap timing');
  for(const name of ['Mars','Jupiter','Saturn','Uranus','Neptune','Moon','Sun','Mercury','Venus','Earth']){
    const next=await page.evaluate(()=>wabi.planet.activeModel);
    assert.equal(next,name);
    await open();await rotating();
    await checkSize();
    assert.equal(await page.evaluate(()=>wabi.planet.activeModel),name);
    const surface=await page.evaluate(()=>wabi.planet.surfaceTexture);
    assert.ok(surface?.endsWith(name==='Earth'?'.jpg':'.webp'),name+' base map '+surface);
    models.push(name);
    await page.keyboard.press('Escape');await rest();
  }
  checks.push('ten pre-staged rotating worlds');
  await open();
  await like();await page.waitForFunction(()=>!!wabi.planet.footballTransition);
  await like();
  await page.waitForFunction(()=>wabi.planet.year===2022&&!wabi.planet.footballTransition);
  await like();await page.waitForFunction(()=>!!wabi.planet.footballTransition);
  await page.keyboard.press('Escape');await rest();
  assert.equal(await page.evaluate(()=>wabi.planet.mode),'planet');
  checks.push('wraparound, queued tap, interrupted change');
  await page.emulateMedia({reducedMotion:'reduce',colorScheme:'light'});
  await page.reload();await rest();await open();
  assert.equal(await page.evaluate(()=>wabi.theme),'day');
  await snap('day');
  await like();
  await page.waitForFunction(()=>wabi.planet.year===2026&&!wabi.planet.footballTransition);
  await snap('day-ball');
  checks.push('reduced motion and light appearance');
  assert.deepEqual(errors,[]);
  console.log('passed',checks);
}finally{
  writeFileSync(folder+'/checks.json',JSON.stringify({checks,models,cups,errors},null,2)+'\n');
  await browser.close();
}
