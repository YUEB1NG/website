import {mkdtemp,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import assert from 'node:assert/strict';
import {createAssets} from '../deploy/aliyun/assets.mjs';
const assets=createAssets(fileURLToPath(new URL('../public/',import.meta.url)));
const request=(path,accept='text/html',method='GET')=>new Request('https://example.test'+path,{method,headers:{accept}});
test('unknown navigation returns a real themed 404, not a successful homepage',async()=>{
 const response=await assets.fetch(request('/missing-page'));
 assert.equal(response.status,404);
 assert.match(response.headers.get('content-type'),/text\/html/);
 assert.equal(response.headers.get('x-robots-tag'),'noindex');
 assert.match(await response.text(),/Lost in a little space/);
});
test('HEAD and missing assets keep HTTP semantics',async()=>{
 const head=await assets.fetch(request('/missing-page','text/html','HEAD'));
 assert.equal(head.status,404);assert.equal(await head.text(),'');
 const js=await assets.fetch(request('/assets/missing.js','*/*'));
 assert.equal(js.status,404);assert.match(js.headers.get('content-type'),/text\/plain/);
 assert.doesNotMatch(await js.text(),/<html/);
});
test('500 and explicit 404 documents cannot be indexed as successful content',async()=>{
 for(const status of [404,500]){
  const response=await assets.fetch(request('/'+status+'.html'));
  assert.equal(response.status,status);assert.equal(response.headers.get('x-robots-tag'),'noindex');
 }
 const response=await assets.errorPage(request('/'),500);
 assert.equal(response.status,500);assert.match(await response.text(),/A small pause in orbit/);
});
test('malformed paths are rejected and recovery links do not echo the URL',async()=>{
 assert.equal((await assets.fetch(request('/%ZZ'))).status,400);
 assert.equal((await assets.fetch(request('/%5Cwindows'))).status,400);
 const response=await assets.fetch(request('/%3Cscript%3Ealert(1)%3C/script%3E'));
 assert.equal(response.status,404);assert.doesNotMatch(await response.text(),/alert\(1\)/);
});
test('current and legacy share images and sitemap use explicit content types with HEAD support',async()=>{
 for(const [path,type] of [
  ['/social/yueb1ng-card-v4.png','image/png'],
  ['/social/yueb1ng-square-v3.png','image/png'],
  ['/social/yueb1ng-card-v3.png','image/png'],
  ['/social/yueb1ng-square-v2.png','image/png'],
  ['/social/yueb1ng-card-v2.png','image/png'],
  ['/social/yueb1ng-square-v1.png','image/png'],
  ['/sitemap.xml','application/xml'],
 ]){
  const response=await assets.fetch(request(path,'*/*','HEAD'));
  assert.equal(response.status,200);assert.ok(response.headers.get('content-type').startsWith(type));assert.equal(await response.text(),'');
 }
});

test('fresh share entry returns identical homepage metadata without redirect',async()=>{
 const built=createAssets(fileURLToPath(new URL('../dist/client/',import.meta.url)));
 const home=await built.fetch(request('/'));
 const share=await built.fetch(request('/share'));
 assert.equal(home.status,200);assert.equal(share.status,200);
 assert.equal(await share.text(),await home.text());
 assert.equal(share.headers.get('location'),null);
});
test('legacy favicon resolves and unknown page requests get the recovery document',async()=>{
 const icon=await assets.fetch(request('/favicon.ico','*/*'));
 assert.equal(icon.status,200);
 assert.equal(icon.headers.get('content-type'),'image/png');
 const missing=await assets.fetch(request('/missing','*/*'));
 assert.equal(missing.status,404);
 assert.match(await missing.text(),/data-home/);
 assert.equal((await assets.fetch(request('/.assetsignore','*/*'))).status,404);
});

test('tree revalidates by content and never mistakes a replacement of the same size for a cache hit',async t=>{
 const root=await mkdtemp(join(tmpdir(),'tree-cache-'));
 t.after(()=>rm(root,{recursive:true,force:true}));
 const file=join(root,'aurora-christmas-tree.html');
 const directory=createAssets(root);
 const load=(method='GET',prior)=>directory.fetch(new Request('https://example.test/aurora-christmas-tree.html',{method,headers:prior?{'if-none-match':prior}:{}}));
 await writeFile(file,'tree-A');
 const first=await load();
 const tag=first.headers.get('etag');
 assert.match(tag,/^"[0-9a-f]{64}"$/);
 assert.equal(first.status,200);
 assert.equal(await first.text(),'tree-A');
 assert.equal(first.headers.get('cache-control'),'no-cache');
 const head=await load('HEAD');
 assert.equal(head.status,200);
 assert.equal(head.headers.get('etag'),tag);
 assert.equal(head.body,null);
 for(const method of ['GET','HEAD'])for(const prior of [tag,'W/'+tag,'"older", W/'+tag,'*']){
  const cached=await load(method,prior);
  assert.equal(cached.status,304);
  assert.equal(cached.body,null);
  assert.equal(cached.headers.get('etag'),tag);
  assert.equal(cached.headers.get('cache-control'),'no-cache');
 }
 await writeFile(file,'tree-B');
 const replaced=await load('GET',tag);
 assert.equal(replaced.status,200);
 assert.notEqual(replaced.headers.get('etag'),tag);
 assert.equal(await replaced.text(),'tree-B');
});
