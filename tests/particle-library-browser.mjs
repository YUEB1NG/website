import {chromium} from '../.tools/cool-particles-runtime/node_modules/playwright/index.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
await mkdir('.tools/particle-library-browser-temp',{recursive:true});
process.env.TEMP=process.cwd()+'/.tools/particle-library-browser-temp';process.env.TMP=process.env.TEMP;
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-proxy-server','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[],samples=[],cards=[],motions=[],motionShots=new Set();
page.on('pageerror',e=>errors.push(e.message));
page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text())});
try{
 await page.goto('http://127.0.0.1:5173/?library=1');
 await page.waitForFunction(()=>window.wabi?.state==='rest',{},{timeout:35000});
 await page.locator('#start').click();await page.waitForTimeout(2400);
 const catalog=await page.evaluate(()=>window.wabi.earth.objectLibrary);
 assert.equal(catalog.length,26);
 for(let i=0;i<catalog.length;i++){
  await page.locator('#football-toggle').click();
  await page.waitForFunction(()=>!!window.wabi.earth.footballTransition,{},{timeout:15000});
  const motion=await page.evaluate(()=>window.wabi.earth.footballTransition.motion);motions.push(motion);
  if(!motionShots.has(motion)){
   await page.waitForTimeout(800);await page.screenshot({path:'artifacts/library-motion-'+motion+'.png'});motionShots.add(motion);
  }
  await page.waitForFunction(()=>!window.wabi.earth.footballTransition&&!window.wabi.earth.pendingFootball,{},{timeout:10000});
  await page.waitForTimeout(80);
  const info=await page.evaluate(()=>({name:window.wabi.earth.name,motion:window.wabi.earth.lastMotion,maintenance:window.wabi.earth.maintenance,position:window.wabi.position}));
  assert.equal(info.name,catalog[i]);samples.push(info);
  const clip={x:Math.max(0,info.position.x-100),y:Math.max(0,info.position.y-100),width:200,height:235};
  const shot=await page.screenshot({clip});cards.push({name:info.name,image:shot.toString('base64')});
  if(i===0){
   await page.screenshot({path:'artifacts/library-gem-day.png'});
   await page.locator('#theme-toggle').evaluate(e=>e.click());await page.waitForTimeout(500);
   await page.screenshot({path:'artifacts/library-gem-night.png'});
   await page.locator('#theme-toggle').evaluate(e=>e.click());await page.waitForTimeout(500);
  }
  console.log(JSON.stringify({model:info.name,motion}));
 }
 assert.equal(new Set(motions).size,6);
 for(let i=1;i<motions.length;i++)assert.notEqual(motions[i],motions[i-1]);
 await page.locator('#orb').hover();await page.mouse.down();await page.waitForTimeout(650);await page.mouse.up();await page.waitForTimeout(1000);
 assert.equal(await page.evaluate(()=>window.wabi.orbit),true);await page.screenshot({path:'artifacts/library-orbit.png'});
 const p=await page.evaluate(()=>window.wabi.position);
 await page.mouse.move(p.x,p.y);await page.mouse.down();await page.mouse.move(p.x+36,p.y+50,{steps:12});await page.mouse.up();await page.waitForTimeout(500);
 assert.ok(await page.evaluate(()=>Number.isFinite(window.wabi.position.x)));
 await page.locator('#orb').evaluate(e=>e.click());await page.waitForFunction(()=>window.wabi.state==='rest'&&window.wabi.earth.surfaceMix<.001);
 await page.locator('#start').click();await page.waitForTimeout(2200);assert.equal(await page.evaluate(()=>window.wabi.earth.mode),'planet');
 await page.emulateMedia({reducedMotion:'reduce'});await page.reload();
 await page.waitForFunction(()=>window.wabi?.state==='rest',{},{timeout:35000});
 await page.locator('#start').click();await page.waitForTimeout(500);
 await page.locator('#football-toggle').click();await page.waitForTimeout(250);
 assert.equal(await page.evaluate(()=>window.wabi.earth.name),'gem');assert.equal(await page.evaluate(()=>window.wabi.earth.footballTransition),null);
 assert.deepEqual(errors,[]);
 await writeFile('artifacts/library-browser.json',JSON.stringify({samples,motions,errors,checks:{allModels:true,allEffects:true,noAdjacentRepeat:true,orbit:true,drag:true,returnToPlanet:true,reducedMotion:true},renderer:'headless Edge, 390x844; not native iOS'},null,2));
 const sheet=await browser.newPage({viewport:{width:1200,height:Math.ceil(cards.length/6)*270},deviceScaleFactor:1});
 await sheet.setContent('<body style="margin:0;background:#f4f6fa;display:grid;grid-template-columns:repeat(6,200px);font:14px monospace">'+cards.map(c=>'<div style="height:270px;text-align:center"><img width="200" height="235" src="data:image/png;base64,'+c.image+'"><div>'+c.name+'</div></div>').join('')+'</body>');
 await sheet.screenshot({path:'artifacts/library-models-sheet.png',fullPage:true});
 console.log('26 objects, 6 effects, orbit, drag, return and reduced motion passed.');
}finally{await browser.close();}
