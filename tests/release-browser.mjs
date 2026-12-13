// Independent release checks. Point WABI_TEST_URL at the Node deployment adapter.
// AXE_SCRIPT can point to a verified local axe.min.js for the accessibility pass.
import {strict as assert} from 'node:assert';
import {existsSync,mkdirSync,writeFileSync} from 'node:fs';
const {chromium}=await import('playwright').catch(()=>import('../.tools/cool-particles-runtime/node_modules/playwright/index.mjs'));
const edge=(process.env['ProgramFiles(x86)']||'')+'/Microsoft/Edge/Application/msedge.exe';
const origin=new URL(process.env.WABI_TEST_URL||'http://127.0.0.1:5173/').origin;
const dest=process.env.AUDIT_DIR||'artifacts/release';
const browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE_PATH||(existsSync(edge)?edge:undefined),args:['--enable-unsafe-swiftshader']});
mkdirSync(dest,{recursive:true});
const report=[],errors=[];
async function audit(page,name){
  if(!process.env.AXE_SCRIPT)return;
  if(!await page.evaluate(()=>!!window.axe))await page.addScriptTag({path:process.env.AXE_SCRIPT});
  const failures=await page.evaluate(async()=>(await axe.run()).violations.map(v=>[v.id,...v.nodes.map(n=>n.target.join()+': '+n.failureSummary)]));
  report.push({name,failures});
  if(failures.length)errors.push({name,failures});
}
try{
 for(const dark of [false,true]){
  const tag=dark?'night':'day';
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,isMobile:true,
    colorScheme:dark?'dark':'light',reducedMotion:'reduce'});
  page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(country=>{
    Object.defineProperty(navigator,'globalPrivacyControl',{value:true});
    sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country,time:Date.now()}));
  },dark?'CN':'GB');
  const viewed=[];
  page.on('request',req=>{if(['/api/pageview','/analytics-config.json'].includes(new URL(req.url()).pathname))viewed.push(req.url());});
  const home=await page.goto(origin+(dark?'/share':'/'));
  assert.equal(home.status(),200);
  await page.waitForFunction(()=>window.wabi?.state==='rest');
  assert.equal(await page.locator('#start').innerText(),'Tap to start');
  await audit(page,tag+' entry');
  await page.locator('#start').tap();
  await page.waitForFunction(()=>wabi.state==='revealed'&&+getComputedStyle(document.querySelector('#social')).opacity>.9);
  assert.equal(await page.locator('#social').getAttribute('data-platform'),dark?'douyin':'x');
  await audit(page,tag+' main');
  for(const [width,height] of [[390,844],[320,568],[360,640],[375,667],[568,320],[844,390],[768,1024],[1440,900]]){
    await page.setViewportSize({width,height});
    await page.waitForTimeout(320);
    const data=await page.evaluate(()=>{
      const rect=s=>document.querySelector(s).getBoundingClientRect();
      const boxes=['#orb','.likes','#social','#registration'].map(rect);
      return {width:innerWidth,height:innerHeight,offset:Math.max(...boxes.map(b=>Math.abs(b.x+b.width/2-innerWidth/2))),
        margin:Math.min(...[...document.querySelectorAll('.likes>*')].map(e=>Math.min(e.getBoundingClientRect().left,innerWidth-e.getBoundingClientRect().right))),
        gap:rect('#social').top-rect('.likes').bottom,bottom:innerHeight-rect('#registration').bottom,
        footerOpacity:+getComputedStyle(document.querySelector('#registration')).opacity,
        overflow:document.documentElement.scrollWidth>innerWidth,alt:[...document.images].every(i=>i.hasAttribute('alt'))};
    });
    report.push({tag,...data});
    if(data.offset>1||data.margin<4||data.gap<3||data.bottom<0||data.footerOpacity<.8||data.overflow||!data.alt)errors.push(data);
    if([320,390,844,1440].includes(width))await page.screenshot({path:dest+'/'+tag+'-'+width+'.png'});
  }
  await page.locator('[data-reveal="name"]').click();
  await page.waitForFunction(()=>!document.querySelector('.profile-name').inert,null,{timeout:10000});
  await page.locator('#theme-toggle').click();
  assert.equal(await page.locator('html').getAttribute('data-theme'),dark?'day':'night');
  await audit(page,tag+' reveal');
  for(const [width,height] of [[320,568],[568,320],[390,844],[1440,900]]){
    await page.setViewportSize({width,height});
    const missing=await page.goto(origin+'/this-route-is-missing');
    assert.equal(missing.status(),404);
    assert.equal(await page.locator('[data-home]').count(),1);
    assert.equal(await page.locator('[data-home]').getAttribute('href'),'/');
    await page.evaluate(()=>document.fonts.ready);
    const fits=await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&document.querySelector('[data-home]').getBoundingClientRect().bottom<innerHeight);
    if(!fits)errors.push('404 overflow '+width);
    await page.screenshot({path:dest+'/404-'+tag+'-'+width+'.png'});
    if(width===390)await audit(page,tag+' recovery');
  }
  await page.locator('[data-home]').click();
  await page.waitForURL(origin+'/');
  await page.waitForFunction(()=>window.wabi?.state==='rest');
  assert.deepEqual(viewed,[]);
  await page.close();
 }
 const pc=await browser.newPage({viewport:{width:1280,height:720},reducedMotion:'reduce'});
 await pc.addInitScript(()=>Object.defineProperty(navigator,'globalPrivacyControl',{value:true}));
 await pc.goto(origin);
 await pc.waitForFunction(()=>window.wabi?.state==='rest');
 assert.equal(await pc.locator('#start').innerText(),'Click to start');
 await pc.keyboard.press('Tab');
 assert.equal(await pc.evaluate(()=>document.activeElement.id),'start');
 await pc.keyboard.press('Enter');
 await pc.waitForFunction(()=>wabi.state==='revealed'&&document.activeElement.id==='orb');
 await pc.keyboard.press('Escape');
 await pc.waitForFunction(()=>wabi.state==='rest'&&document.activeElement.id==='start');
 await pc.route('**/assets/main-*.js',route=>route.abort());
 await pc.reload();
 await pc.waitForSelector('#site-fallback:not([hidden])');
 assert.equal(await pc.locator('#site-fallback button').count(),1);
 await audit(pc,'load failure');
 assert.deepEqual(errors,[]);
 console.log('Day/night, 8 viewports, 404 recovery, keyboard, GPC, region, failed scene and accessibility checks passed');
}finally{
 writeFileSync(dest+'/release.json',JSON.stringify({report,errors},null,2));
 await browser.close();
}
