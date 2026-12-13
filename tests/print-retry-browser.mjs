// Cold print, failed response and retry against the production preview.
import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
const {chromium}=await import('playwright').catch(()=>import('../.tools/cool-particles-runtime/node_modules/playwright/index.mjs'))
const edge=(process.env['ProgramFiles(x86)']||'')+'/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({headless:true,args:['--enable-unsafe-swiftshader'],
  executablePath:process.env.BROWSER_EXECUTABLE_PATH||(existsSync(edge)?edge:undefined)})
let unblock
try {
  const page=await browser.newPage({viewport:{width:390,height:844},isMobile:true,hasTouch:true,reducedMotion:'reduce'})
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>sessionStorage.setItem('yueb1ng-region-v1',JSON.stringify({country:'GB',time:Date.now()})))
  const mars=[]
  page.on('request',request=>{
    const path=new URL(request.url()).pathname
    if(path.startsWith('/planets/mars.'))mars.push(path)
  })
  await page.route('**/planets/mars.webp',route=>route.abort('failed'))
  let requests=0
  const pause=new Promise(resolve=>{unblock=resolve})
  await page.route('**/ball-prints/2026.webp*',async route=>{
    if(++requests>1)return route.continue()
    await pause
    await route.abort('failed')
  })
  await page.goto(process.env.WABI_TEST_URL||'http://127.0.0.1:5173/',{waitUntil:'commit'})
  await page.waitForFunction(()=>window.wabi?.state==='rest')
  await page.locator('#start').click()
  await page.waitForFunction(()=>wabi.planet.activeModel==='Earth'&&wabi.state==='revealed')
  assert.equal(requests,1)
  await page.locator('#football-toggle').click()
  await page.waitForFunction(()=>wabi.planet.pendingFootball)
  unblock()
  await page.waitForFunction(()=>!wabi.planet.pendingFootball)
  assert.equal(await page.evaluate(()=>wabi.planet.activeModel),'Earth')
  await page.locator('#football-toggle').click()
  await page.waitForFunction(()=>wabi.planet.activeModel==='Trionda')
  assert.equal(await page.evaluate(()=>wabi.planet.year),2026)
  assert.equal(requests,2)
  await page.keyboard.press('Escape')
  await page.waitForFunction(()=>wabi.state==='rest'&&wabi.planet.activeModel==='Mars')
  await page.locator('#start').click()
  await page.waitForFunction(()=>wabi.state==='revealed')
  assert.deepEqual(mars,['/planets/mars.webp','/planets/mars.jpg'])
  assert.equal(await page.evaluate(()=>wabi.planet.surfaceTexture),'mars.jpg')
  assert.deepEqual(errors,[])
  console.log('Cold print did not block Earth. Failure kept Earth. Retry showed 2026. Mars recovered from a missing WebP.')
} finally {unblock?.();await browser.close()}
