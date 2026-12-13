import {createHash} from 'node:crypto';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';

const types={'.txt':'text/plain; charset=utf-8','.xml':'application/xml; charset=utf-8','.json':'application/json; charset=utf-8','.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.css':'text/css; charset=utf-8','.svg':'image/svg+xml','.jpg':'image/jpeg','.jpeg':'image/jpeg','.png':'image/png','.webp':'image/webp','.woff2':'font/woff2','.woff':'font/woff'};
export function createAssets(directory){
 const root=resolve(directory);
 const headers=(name)=>({'Content-Type':types[extname(name).toLowerCase()]||'application/octet-stream','X-Content-Type-Options':'nosniff','Cache-Control':extname(name)==='.html'?'no-cache':name.startsWith('/assets/')?'public, max-age=31536000, immutable':'public, max-age=3600'});
 async function errorPage(request,status){
  const accept=request.headers.get('accept')||'*/*';
  const path=new URL(request.url).pathname;
  const acceptsHtml=accept.includes('text/html')||(accept.trim()==='*/*'&&!extname(path)&&!path.startsWith('/api/'));
  if(!acceptsHtml)return new Response(request.method==='HEAD'?null:status===404?'Not found':'Internal server error',{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
  try{return new Response(request.method==='HEAD'?null:await readFile(resolve(root,status+'.html')),{status,headers:{...headers(status+'.html'),'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});}
  catch{return new Response(request.method==='HEAD'?null:'Unable to load this page',{status,headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'no-store'}});}
 }
 return {errorPage,async fetch(request){
  const url=new URL(request.url);let name;
  try{name=decodeURIComponent(url.pathname);}catch{return new Response('Bad request',{status:400});}
  if(name.includes('\\')||name.includes('\0'))return new Response('Bad request',{status:400});
  // /share is a fresh, non-redirecting crawler entry; all visitors get the same HTML.
  if(name==='/'||name==='/share'||name==='/share/')name='/index.html';
  if(name==='/favicon.ico')name='/social/yueb1ng-square-v1.png';
  if(name.split('/').some(part=>part.startsWith('.')))return errorPage(request,404);
  const target=resolve(root,'.'+name);
  if(target!==root&&!target.startsWith(root+sep))return errorPage(request,404);
  try{
   if(!(await stat(target)).isFile())return errorPage(request,404);
   // This opt-in document embeds its renderer. Revalidate every visit,
   // but avoid transferring it again if and only if the bytes still match.
   const tree=name==='/aurora-christmas-tree.html' && ['GET','HEAD'].includes(request.method);
   let bytes=request.method==='HEAD'&&!tree?null:await readFile(target);
   if(tree){
    const tag='"'+createHash('sha256').update(bytes).digest('hex')+'"';
    const prior=request.headers.get('if-none-match')||'';
    const unchanged=prior.trim()==='*'||prior.split(',').some(item=>item.trim().replace(/^W\//,'')===tag);
    return new Response(unchanged||request.method==='HEAD'?null:bytes,{
     status:unchanged?304:200,headers:{...headers(name),ETag:tag}
    });
   }
   if(bytes&&name==='/index.html'){
    // This mainland deployment must display its verified ICP registration.
    const footer='<a id="registration" class="registration" href="https://beian.miit.gov.cn/" target="_blank" rel="noopener noreferrer" inert>辽ICP备2026025063号-1</a>';
    bytes=Buffer.from(bytes.toString('utf8').replace('<!-- deployment-registration -->',footer));
   }
   const status=name==='/404.html'?404:name==='/500.html'?500:200;
   return new Response(request.method==='HEAD'?null:bytes,{status,headers:{...headers(name),...(status>=400?{'X-Robots-Tag':'noindex','Cache-Control':'no-store'}:{})}});
  }catch(e){if(e.code==='ENOENT'||e.code==='EISDIR'||e.code==='ENOTDIR')return errorPage(request,404);throw e;}
 }};
}
