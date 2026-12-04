import {writeFile} from 'node:fs/promises';
const target=(await (await fetch('http://127.0.0.1:9224/json/list')).json()).find(x=>x.type==='page');
const ws=new WebSocket(target.webSocketDebuggerUrl);await new Promise(r=>ws.addEventListener('open',r,{once:true}));
let id=0;const pending=new Map(),events=[];
ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.id){const p=pending.get(m.id);pending.delete(m.id);m.error?p.reject(Error(m.error.message)):p.resolve(m.result)}else events.push(m)});
function send(method,params={}){return new Promise((resolve,reject)=>{const key=++id;pending.set(key,{resolve,reject});ws.send(JSON.stringify({id:key,method,params}))})}
async function js(expression){const r=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});if(r.exceptionDetails)throw Error(JSON.stringify(r.exceptionDetails));return r.result.value}
const delay=ms=>new Promise(r=>setTimeout(r,ms));
async function until(fn,timeout=25000){const start=Date.now();while(Date.now()-start<timeout){if(await fn())return;await delay(150)}throw Error('Condition timed out')}
async function nav(path){const url='http://127.0.0.1:5173'+path+(path.includes('?')?'&':'?')+'audit='+Date.now();await send('Page.navigate',{url});await until(()=>js('location.href==='+JSON.stringify(url)+' && document.readyState==="complete"'))}
async function screenshot(name){const r=await send('Page.captureScreenshot',{format:'png'});await writeFile('artifacts/'+name+'.png',Buffer.from(r.data,'base64'))}
const checks=[];function check(name,ok,data){checks.push({name,ok:!!ok,...(data?{data}:{})});if(!ok){console.log(JSON.stringify({checks,exceptions:events.filter(x=>x.method==='Runtime.exceptionThrown')}));throw Error(name)}}
await send('Page.enable');await send('Runtime.enable');await send('Network.enable');await send('Network.setCacheDisabled',{cacheDisabled:true});
await send('Emulation.setDeviceMetricsOverride',{width:390,height:844,deviceScaleFactor:1,mobile:true});
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-color-scheme',value:'light'}]});
await nav('/');
await until(()=>js('!!window.wabi?.state || !document.querySelector("#site-fallback").hidden'));
const ready=await js('({wabi:!!window.wabi?.state,fallback:!document.querySelector("#site-fallback").hidden,busy:document.querySelector("#wabi").getAttribute("aria-busy"),theme:document.documentElement.dataset.theme})');
check('scene ready and accessible busy cleared',ready.wabi&&!ready.fallback&&ready.busy==='false',ready);
await until(()=>js('window.wabi.state==="rest"'));
await js('document.querySelector("#start").click()');
await delay(3000);
const layout=await js('({state:window.wabi.state,theme:window.wabi.theme,hintHidden:document.querySelector("#loading-hint").hidden,missingAlt:[...document.images].filter(i=>!i.hasAttribute("alt")).length,overflow:document.documentElement.scrollWidth>innerWidth,tracker:!!document.querySelector("#umami-tracker")})');
check('mobile entry, alt and analytics disabled',layout.state==='revealed'&&layout.hintHidden&&layout.missingAlt===0&&!layout.overflow&&!layout.tracker,layout);
await screenshot('site-audit-mobile-day');
await js('document.querySelector("#theme-toggle").click()');await delay(500);
check('night mode preserved',await js('window.wabi.theme==="night"'));await screenshot('site-audit-mobile-night');
await nav('/does-not-exist');
const notFound=await js('({heading:document.querySelector("h1").textContent,theme:document.documentElement.dataset.theme,overflow:document.documentElement.scrollWidth>innerWidth,href:document.querySelector("[data-home]").getAttribute("href")})');
check('mobile themed 404 and recovery link',notFound.heading.includes('Lost')&&!notFound.overflow&&notFound.href==='/',notFound);
await delay(1500);await screenshot('site-audit-404');
await send('Emulation.setDeviceMetricsOverride',{width:1440,height:1000,deviceScaleFactor:1,mobile:false});
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'reduce'}]});
await nav('/share');
await until(()=>js('!!window.wabi?.state'));await js('document.querySelector("#start").click()');await delay(500);
check('desktop share page and reduced motion entry',await js('window.wabi.state==="revealed" && document.querySelector("#blueprint").hidden'));
await screenshot('site-audit-desktop');
console.log(JSON.stringify({phase:'normal-pages',checks}));
await send('Emulation.setEmulatedMedia',{features:[{name:'prefers-reduced-motion',value:'no-preference'}]});
await js('localStorage.removeItem("yueb1ng-theme")');
let held=null;ws.addEventListener('message',e=>{const m=JSON.parse(e.data);if(m.method==='Fetch.requestPaused')held=m.params.requestId});
await send('Fetch.enable',{patterns:[{urlPattern:'*assets/main-*.js',requestStage:'Request'}]});
await send('Page.navigate',{url:'http://127.0.0.1:5173/?loading-check=1'});
await until(async()=>held!==null);
await delay(6500);
check('slow load displays hint while scene is busy',await js('!document.querySelector("#loading-hint").hidden && document.querySelector("#wabi").getAttribute("aria-busy")==="true"'));
await screenshot('site-audit-loading');
await until(()=>js('!document.querySelector("#site-fallback").hidden'),34000);
check('stalled scene shows recovery after watchdog',await js('document.documentElement.dataset.loadFailed==="true" && document.querySelector("#loading-hint").hidden && document.activeElement.id==="fallback-title"'));
await screenshot('site-audit-stalled');
await send('Fetch.continueRequest',{requestId:held});await send('Fetch.disable');await delay(2500);
check('late module cannot replace recovery with the opening',await js('!document.querySelector("#site-fallback").hidden && document.querySelector("#blueprint").hidden'));
await nav('/');await until(()=>js('!!window.wabi?.state'));await until(()=>js('window.wabi.state==="rest"'));
check('retry starts healthy scene',await js('document.querySelector("#site-fallback").hidden'));
await writeFile('artifacts/site-audit-browser.json',JSON.stringify({checks,nativeIPhoneOrXAppTested:false},null,2));
console.log(JSON.stringify({phase:'complete',passed:checks.length}));
ws.close();
