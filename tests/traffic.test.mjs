import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Readable} from 'node:stream';
import {analytics, budgetFor, clientAddress, createLimiter} from '../deploy/aliyun/traffic.mjs';
import {safeCover} from '../worker/playlist.mjs';

const id='00000000-0000-4000-8000-000000000001';
const address='192.0.2.5';
function request(body={page:'/'}, headers={}){
 const stream=Readable.from([Buffer.from(JSON.stringify(body))]);
 stream.headers={host:'yueb1ng.com', origin:'https://yueb1ng.com','user-agent':'Test Browser',
  'content-type':'application/json',...headers};
 return stream;
}
test('the final hop from the local proxy identifies the client',()=>{
 const req={headers:{'x-forwarded-for':'192.0.2.6, 192.0.2.5'},socket:{remoteAddress:'127.0.0.1'}};
 assert.equal(clientAddress(req),address);
 req.socket.remoteAddress='192.0.2.7';
 assert.equal(clientAddress(req),'192.0.2.7');
});
test('rate budgets admit real cover bursts and refill independently',()=>{
 const allow=createLimiter();
 for(let i=0;i<120;i++)assert.ok(allow(budgetFor('/api/covers/'+i),address,0));
 assert.equal(allow('covers',address,1),false);
 assert.ok(allow('covers',address,250));
 assert.ok(allow('covers','192.0.2.6',250));
 assert.ok(allow(budgetFor('/api/playlist'),address,250));
 assert.ok(allow(budgetFor('/assets/main.js'),address,250));
 assert.ok(allow('covers',address,125000));
 assert.equal(budgetFor('/api/covers/foo'),'invalid');
});
test('a page view goes only to the local Umami instance with an allowlisted payload',async()=>{
 const sent=[];
 const metrics=analytics(id,async(url,options)=>{sent.push({url,options});return new Response(null,{status:204});});
 assert.equal(metrics.config().enabled,true);
 assert.equal(JSON.stringify(metrics.config()).includes(id),false);
 const req=request({page:'/share'},{cookie:'ignored',authorization:'ignored',referer:'ignored'});
 assert.equal((await metrics.view(req,address)).status,204);
 assert.equal(sent.length,1);
 assert.equal(sent[0].url,'http://127.0.0.1:3001/api/send');
 assert.deepEqual(JSON.parse(sent[0].options.body),{type:'event',payload:{website:id,hostname:'yueb1ng.com',url:'/share',title:'YUEB1NG'}});
 assert.doesNotMatch(JSON.stringify(sent),/ignored/);
});
test('cross-site, unknown, excessive and opted out views never reach Umami',async()=>{
 let count=0;
 const metrics=analytics(id,()=>{count++;throw Error('offline');});
 for(const [body,headers,status] of [
   [undefined,{origin:'https://example.com'},403],
   [undefined,{'sec-fetch-site':'cross-site'},403],
   [undefined,{host:'example.com',origin:'https://example.com'},403],
   [undefined,{dnt:'1'},204],[undefined,{'sec-gpc':'1'},204],
   [{page:'/share?q=private'},undefined,400],[{page:'/',message:'test'},undefined,400],
   [undefined,{'content-type':'text/plain'},415],[{page:'x'.repeat(600)},undefined,413]
 ])assert.equal((await metrics.view(request(body,headers),address)).status,status);
 assert.equal(count,0);
 assert.equal((await analytics().view(request(),address)).status,404);
 assert.equal((await metrics.view(request(),address)).status,503);
});
test('cover origins do not accept credentials or port overrides',()=>{
 for(const u of ['https://other@p1.music.126.net/file','https://p2.music.126.net:8443/a'])assert.throws(()=>safeCover(u));
});
