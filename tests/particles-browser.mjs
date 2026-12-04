import {chromium} from '../.tools/cool-particles-runtime/node_modules/playwright/index.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
await mkdir('.tools/particle-browser-temp',{recursive:true});process.env.TEMP=process.cwd()+'/.tools/particle-browser-temp';process.env.TMP=process.env.TEMP;
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-proxy-server','--enable-unsafe-swiftshader']});
const page=await browser.newPage({viewport:{width:390,height:844},deviceScaleFactor:1});
const errors=[];page.on('pageerror',e=>errors.push(e.message));page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text())});
await page.goto('http://127.0.0.1:5173/?particles=1');
await page.waitForFunction(()=>window.wabi?.state==='rest',{},{timeout:35000});
await page.locator('#start').click();await page.waitForTimeout(2400);
await page.screenshot({path:'artifacts/particles-day.png'});
console.log(JSON.stringify({phase:'planet',diagnostics:await page.evaluate(()=>({style:window.wabi.earth.modelStyle,ready:window.wabi.earth.loadedSurfaces,programs:window.wabi.earth.shaderPrograms}))}));
await page.locator('#theme-toggle').evaluate(e=>e.click());await page.waitForTimeout(500);
await page.screenshot({path:'artifacts/particles-night.png'});
await page.locator('#football-toggle').click();
const frames=[];
for(let i=0;i<7;i++){await page.waitForTimeout(300);frames.push(await page.evaluate(()=>({t:window.wabi.earth.footballTransition,maintenance:window.wabi.earth.maintenance})));await page.screenshot({path:'artifacts/particles-morph-'+i+'.png'});}
await page.waitForTimeout(500);await page.screenshot({path:'artifacts/particles-football.png'});
await page.locator('#theme-toggle').evaluate(e=>e.click());await page.waitForTimeout(500);await page.screenshot({path:'artifacts/particles-football-day.png'});
await writeFile('artifacts/particles-qa.json',JSON.stringify({errors,frames,final:await page.evaluate(()=>window.wabi.earth)},null,2));
console.log(JSON.stringify({phase:'complete',errors}));

const checks=[];const verify=(name,pass)=>{checks.push({name,pass:!!pass});if(!pass)throw Error(name)};
for(const expected of ['megaphone','microphone']){
 await page.locator('#football-toggle').click();
 await page.waitForFunction(()=>!window.wabi.earth.footballTransition&&!window.wabi.earth.pendingFootball);
 await page.waitForTimeout(200);
 verify('library order '+expected,(await page.evaluate(()=>window.wabi.earth.name))===expected);
}
await page.locator('#orb').hover();await page.mouse.down();await page.waitForTimeout(650);await page.mouse.up();await page.waitForTimeout(1200);
verify('long press enters orbit',await page.evaluate(()=>window.wabi.orbit));
await page.screenshot({path:'artifacts/particles-orbit.png'});
const pos=await page.evaluate(()=>window.wabi.position);await page.mouse.move(pos.x,pos.y);await page.mouse.down();await page.mouse.move(pos.x+50,pos.y+65,{steps:16});await page.mouse.up();await page.waitForTimeout(900);
verify('drag preserves finite position',await page.evaluate(()=>Number.isFinite(window.wabi.position.x)&&Number.isFinite(window.wabi.position.y)));
const planets=[];
for(let i=0;i<10;i++){
 await page.locator('#orb').click();
 await page.waitForFunction(()=>window.wabi.state==='rest'&&window.wabi.earth.surfaceMix<.0001,{},{timeout:8000});
 await page.locator('#start').click();
 await page.waitForFunction(()=>window.wabi.state==='revealed'&&window.wabi.earth.surfaceMix>.999);
 await page.waitForTimeout(200);
 const name=await page.evaluate(()=>window.wabi.earth.name);planets.push(name);
 if(name==='Saturn')await page.screenshot({path:'artifacts/particles-saturn.png'});
}
verify('all ten planets cycle',new Set(planets).size===10);
verify('no shader or page errors',errors.length===0);
await writeFile('artifacts/particles-interactions.json',JSON.stringify({checks,planets,errors,renderer:'headless Chromium; not native iOS'},null,2));
console.log(JSON.stringify({checks,planets,errors}));

await browser.close();
