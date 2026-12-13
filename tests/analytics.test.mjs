import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import vm from 'node:vm';
const source=await readFile(new URL('../public/analytics.js',import.meta.url),'utf8');
const valid={enabled:true,websiteId:'94db1cb1-74f4-4a40-ad6c-962362670409',scriptUrl:'https://stats.example.test/script.js',domains:['yueb1ng.com']};
async function run({config=valid,hostname='yueb1ng.com',navigator={},disabled=null,storageError=false,networkError=false,page,pathname='/share'}={}){
 const scripts=[],sent=[];let requests=0;
 const document={documentElement:{dataset:{analyticsPage:page}},head:{append:s=>scripts.push(s)},createElement:()=>({dataset:{}}),getElementById:()=>null};
 const window={};
 const context={window,document,navigator,URL,AbortSignal,location:{hostname,protocol:'https:',origin:'https://'+hostname,pathname},localStorage:{getItem(){if(storageError)throw Error('blocked');return disabled}},fetch:async(url,init)=>{requests++;sent.push({url,init});if(networkError)throw Error('offline');return {ok:true,json:async()=>config}}};
 vm.runInNewContext(source,context);
 await new Promise(resolve=>setImmediate(resolve));
 return {scripts,requests,window,sent};
}
test('disabled config, local preview and invalid endpoints never load a tracker',async()=>{
 for(const options of [
  {config:{...valid,enabled:false}}, {hostname:'127.0.0.1'},
  {config:{...valid,websiteId:'placeholder'}},{config:{...valid,scriptUrl:'http://stats.example.test/script.js'}},
  {config:{...valid,scriptUrl:'https://user:secret@stats.example.test/script.js'}},
  {config:{...valid,scriptUrl:'https://stats.example.test/script.js?key=secret'}},
  {networkError:true}
 ]) assert.equal((await run(options)).scripts.length,0);
});
test('privacy signals and opt-out skip even the configuration request',async()=>{
 for(const options of [{navigator:{doNotTrack:'1'}},{navigator:{globalPrivacyControl:true}},{disabled:'1'},{storageError:true}]){
  const result=await run(options);assert.equal(result.requests,0);assert.equal(result.scripts.length,0);
 }
});
test('approved configuration loads the tracker asynchronously with privacy hooks',async()=>{
 const {scripts}=await run();assert.equal(scripts.length,1);
 const s=scripts[0];assert.equal(s.async,true);assert.equal(s.defer,true);
 assert.equal(s.referrerPolicy,'no-referrer');assert.equal(s.dataset.beforeSend,'yueb1ngBeforeAnalytics');
 assert.equal(s.dataset.excludeSearch,'true');assert.equal(s.dataset.excludeHash,'true');
});
test('before-send strips URL secrets, referrers and unknown fields',async()=>{
 const {window}=await run({pathname:'/share'});
 const payload=window.yueb1ngBeforeAnalytics('event',{website:'id',url:'/share?key=secret#private',referrer:'https://elsewhere/private',title:'private',screen:'390x844',language:'en',secret:'private'});
 assert.equal(payload.url,'/share');assert.equal(payload.title,'YUEB1NG');assert.equal(payload.referrer,'');
 assert.ok(!JSON.stringify(payload).includes('private'));assert.equal(payload.secret,undefined);
 assert.equal(window.yueb1ngBeforeAnalytics('event',{name:'form-content'}),false);
 assert.equal(window.yueb1ngBeforeAnalytics('identify',{id:'person'}),false);
});
test('unknown and recovery routes use normalized names and react to later opt-out',async()=>{
 const navigator={};const a=await run({pathname:'/secret/account'});
 assert.equal(a.window.yueb1ngBeforeAnalytics('event',{}).url,'/404.html');
 const b=await run({navigator,page:'/500.html'});
 assert.equal(b.window.yueb1ngBeforeAnalytics('event',{}).url,'/500.html');
 navigator.globalPrivacyControl=true;
 assert.equal(b.window.yueb1ngBeforeAnalytics('event',{}),false);
});
test('site relay posts a page name without paths, query, hash or browser credentials',async()=>{
 const config={enabled:true,domains:['yueb1ng.com'],relay:'/api/pageview'};
 const {sent,scripts}=await run({config,pathname:'/unknown'});
 assert.equal(scripts.length,0);assert.equal(sent.length,2);
 assert.equal(sent[1].url,'/api/pageview');
 assert.equal(sent[1].init.credentials,'omit');assert.equal(sent[1].init.referrerPolicy,'no-referrer');
 assert.deepEqual(JSON.parse(sent[1].init.body),{page:'/404.html'});
 assert.equal((await run({config,navigator:{globalPrivacyControl:true}})).requests,0);
});
