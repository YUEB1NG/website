import {createServer} from 'node:http';
import {resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {Readable} from 'node:stream';
import worker from '../../dist/server/index.js';
import {FileBucket} from './storage.mjs';
import {createAssets} from './assets.mjs';
import {analytics,budgetFor,clientAddress,createLimiter} from './traffic.mjs';

const root=resolve(fileURLToPath(new URL('../../dist/client/',import.meta.url)));
const data=resolve(process.env.YUEB1NG_DATA_DIR||fileURLToPath(new URL('../../.tools/aliyun-data/',import.meta.url)));
const port=Number(process.env.PORT||3000),host=process.env.HOST||'127.0.0.1';
const assets=createAssets(root);
const env={BUCKET:new FileBucket(data),ASSETS:assets};
const accept=createLimiter();
const metrics=analytics(process.env.UMAMI_WEBSITE_ID);
const server=createServer(async(req,res)=>{
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 const reject=(status,extra={})=>{res.writeHead(status,{'Cache-Control':'no-store',...extra});res.end();};
 try{
  if(!req.url?.startsWith('/')||req.url.startsWith('//')||req.url.includes('\\'))return reject(400);
  const url=new URL(req.url,`http://${host}:${port}`);
  const ip=clientAddress(req);
  const view=url.pathname==='/api/pageview';
  if(view?req.method!=='POST':!['GET','HEAD'].includes(req.method))return reject(405,{Allow:view?'POST':'GET, HEAD'});
  if(!accept(budgetFor(url.pathname),ip))return reject(429,{'Retry-After':'5'});
  if(url.pathname==='/analytics-config.json'&&metrics.config().enabled){
   res.writeHead(200,{'Content-Type':'application/json','Cache-Control':'no-store'});
   return res.end(req.method==='HEAD'?null:JSON.stringify(metrics.config()));
  }
  const response=view?await metrics.view(req,ip)
    :await worker.fetch(new Request(url,{method:req.method,headers:req.headers}),env);
  res.writeHead(response.status,Object.fromEntries(response.headers));
  if(response.body&&req.method!=='HEAD')Readable.fromWeb(response.body).pipe(res);else res.end();
 }catch(error){console.error('Request failed:',error.message);if(!res.headersSent){const fallback=await assets.errorPage(new Request('http://localhost/',{method:req.method==='HEAD'?'HEAD':'GET',headers:req.headers}),500);res.writeHead(500,Object.fromEntries(fallback.headers));res.end(req.method==='HEAD'?'':await fallback.text());}else res.end();}
});
server.headersTimeout=10000;
server.requestTimeout=15000;
server.listen(port,host,()=>console.log(`YUEB1NG listening on ${host}:${port}`));
