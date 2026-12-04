import {chromium} from '../.tools/cool-particles-runtime/node_modules/playwright/index.mjs';
import {mkdir,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
import {pathToFileURL} from 'node:url';
import {existsSync} from 'node:fs';
await mkdir('.tools/juice-browser-temp',{recursive:true});
process.env.TEMP=process.cwd()+'/.tools/juice-browser-temp';process.env.TMP=process.env.TEMP;
const browser=await chromium.launch({executablePath:'C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe',headless:true,args:['--no-proxy-server','--enable-unsafe-swiftshader']});
const errors=[],checks=[],starts=[];
try{
 if(!process.argv.includes('--skip-reference')&&existsSync('.tools/juice-20261205/juice.html')){
 const reference=await browser.newPage({viewport:{width:390,height:844},colorScheme:'light'});
 await reference.route('**/*cloudflareinsights.com/**',r=>r.abort());
 await reference.goto(pathToFileURL(process.cwd()+'/.tools/juice-20261205/juice.html').href,{waitUntil:'domcontentloaded',timeout:30000});
 await reference.waitForTimeout(3500);
 await reference.screenshot({path:'artifacts/juice-reference-day.png',fullPage:true});
 await reference.emulateMedia({colorScheme:'dark'});await reference.waitForTimeout(800);
 await reference.screenshot({path:'artifacts/juice-reference-night.png',fullPage:true});
 await reference.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'light'});
 page.on('pageerror',e=>errors.push(e.message));
 page.on('console',m=>{if(m.type()==='error'&&/shader|WebGL|THREE/.test(m.text()))errors.push(m.text())});
 await page.goto('http://127.0.0.1:5173/?juice-polish=1');
 await page.waitForFunction(()=>window.wabi?.state==='rest',{},{timeout:40000});
 await page.locator('#start').click();await page.waitForTimeout(2200);
 for(const name of ['gem','megaphone','microphone','controller','coffee']){
  const start=performance.now();
  await page.locator('#football-toggle').click();
  await page.waitForFunction(()=>!!window.wabi.earth.footballTransition,{},{timeout:5000});
  starts.push({name,ms:Math.round(performance.now()-start)});
  assert.equal(await page.locator('#football-toggle').getAttribute('aria-busy'),'true');
  await page.waitForTimeout(300);
  assert.equal(await page.locator('#object-caption').textContent(),name);
  await page.waitForFunction(()=>!window.wabi.earth.footballTransition&&!window.wabi.earth.pendingFootball);
  await page.waitForTimeout(40);
  assert.equal(await page.locator('#football-toggle').getAttribute('aria-busy'),'false');
 }
 checks.push('five consecutive models; early label handoff; busy clears');
 assert.equal(await page.locator('#football-toggle').evaluate(e=>getComputedStyle(e).color),'rgb(39, 50, 66)');
 await page.screenshot({path:'artifacts/juice-polish-day.png'});
 await page.locator('#theme-toggle').evaluate(e=>e.click());await page.waitForTimeout(500);
 await page.screenshot({path:'artifacts/juice-polish-night.png'});
 assert.equal(await page.locator('#football-toggle').evaluate(e=>getComputedStyle(e).color),'rgb(255, 255, 255)');
 await page.locator('#football-toggle').click();await page.waitForTimeout(350);
 await page.locator('#orb').evaluate(e=>e.click());
 await page.waitForFunction(()=>window.wabi.state==='rest'&&window.wabi.earth.surfaceMix<.001);
 await page.waitForTimeout(600);assert.equal(await page.locator('#object-caption').textContent(),'');
 assert.equal(await page.locator('#football-toggle').getAttribute('aria-busy'),'false');
 checks.push('cancel in-flight transition clears label and busy state');
 await page.setViewportSize({width:1440,height:900});
 await page.locator('#start').click();await page.waitForTimeout(2200);
 await page.locator('#football-toggle').click();await page.waitForFunction(()=>!window.wabi.earth.footballTransition&&!window.wabi.earth.pendingFootball);
 await page.waitForTimeout(300);await page.screenshot({path:'artifacts/juice-polish-desktop.png'});
 assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 checks.push('desktop fits viewport');
 assert.deepEqual(errors,[]);
 await writeFile('artifacts/juice-polish-browser.json',JSON.stringify({checks,starts,errors,nativeMobileTest:false},null,2));
 console.log(JSON.stringify({checks,starts,errors}));
}finally{await browser.close();}
