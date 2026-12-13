// Optional offline workshop. Run from the project root with Playwright installed.
// Only the small resulting colour charts are used by the website.
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs'
import { build } from 'esbuild'
const {chromium} = await import('playwright').catch(()=>import('../../.tools/cool-particles-runtime/node_modules/playwright/index.mjs'))
const edge=(process.env['ProgramFiles(x86)']||'')+'/Microsoft/Edge/Application/msedge.exe'
const browser=await chromium.launch({executablePath:process.env.BROWSER_EXECUTABLE_PATH || (existsSync(edge)?edge:undefined),headless:true})
try {
  const js=await build({entryPoints:['scripts/cup-print/project.mjs'],write:false,format:'iife',globalName:'press',bundle:true})
  const page=await browser.newPage()
  await page.addScriptTag({content:js.outputFiles[0].text})
  const folder=process.env.PRINT_PATH||'public/ball-prints'
  mkdirSync(folder,{recursive:true})
  const years=process.argv.length>2?process.argv.slice(2).map(Number):[2026,2022,2018,2014,2010,2006]
  for (const year of years) {
    const data=await page.evaluate(y=>press.render(y),year)
    if(!data.startsWith('data:image/webp;'))throw new Error('WebP encoder unavailable')
    const path=folder+'/'+year+'.webp'
    const bytes=Buffer.from(data.split(',')[1],'base64')
    if(!existsSync(path)||!readFileSync(path).equals(bytes))writeFileSync(path,bytes)
    console.log(year,bytes.length)
  }
} finally {await browser.close()}
