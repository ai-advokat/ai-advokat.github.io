// Closed R83 bootstrap. Explicitly not the real-provider phase.
import core from './index.js';
const TOKEN=/^[A-Za-z0-9_-]{32,128}$/;
const HOST=/^ai-advokat-r82-uat\.[a-z0-9-]+\.workers\.dev$/;
const deny=(status=404)=>new Response(status===404?'Not found':'Read-only test stage',{status,headers:{'Cache-Control':'no-store','X-Robots-Tag':'noindex'}});
async function equalToken(a,b){
 if(!TOKEN.test(a)||!TOKEN.test(b))return false;
 const hashes=await Promise.all([a,b].map(s=>crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))));
 const x=new Uint8Array(hashes[0]),y=new Uint8Array(hashes[1]);let n=0;
 for(let i=0;i<x.length;i++)n|=x[i]^y[i];
 return n===0;
}
export function createR83Worker(handler=core){
 return {async fetch(request,env,ctx){
  const u=new URL(request.url);
  if(env?.R83_PHASE!=='closed_read_only'||env?.R75_PREVIEW_READ_ONLY!=='true'||env?.R75_ZPP_REVIEW!=='true'||env?.ALARM_ENABLED!=='false')return deny();
  if(u.protocol!=='https:'||u.port||!HOST.test(env.R83_EXPECTED_HOST||'')||u.hostname!==env.R83_EXPECTED_HOST)return deny();
  if(!await equalToken(env.R83_INGRESS_TOKEN||'',request.headers.get('X-AI-Advokat-R83-Token')||''))return deny();
  if(!['GET','HEAD'].includes(request.method))return deny(403);
  if((u.pathname==='/api'||u.pathname.startsWith('/api/'))&&!['/api/health','/api/articles'].includes(u.pathname))return deny(403);
  const headers=new Headers(request.headers);
  headers.delete('X-AI-Advokat-R83-Token');
  headers.delete('Authorization');
  headers.delete('Cookie');
  // No AI, provider, membership, third-party or production credentials may reach the core.
  const safeEnv={DB:env.DB,ASSETS:env.ASSETS,ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true'};
  const r=await handler.fetch(new Request(request,{headers}),safeEnv,ctx);
  const h=new Headers(r.headers);h.set('Cache-Control','no-store');h.set('X-Robots-Tag','noindex');h.set('X-AI-Advokat-Stage','R83-closed-read-only');
  return new Response(r.body,{status:r.status,statusText:r.statusText,headers:h});
 }};
}
export default createR83Worker();
