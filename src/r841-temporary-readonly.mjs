// Temporary CI-only staging ingress. Never expose executable app UI or paid API.
// A fresh 256-bit key and expiry are uploaded as Worker secrets; no permanent login.
import core from './index.js';
import {zppReviewHold} from './zpp-review-gate.js';
import {r84ZppSourceEvidence} from './r84-zpp-source-evidence.mjs';
export const HOST='ai-advokat-r82-uat.ai-advokat-4-staging-a4b.workers.dev';
export const MIGRATION_HASH='3dde102cc6625d7cbac382ef3a335dfb110697df546b171815fbce271a163c54';
export const FILES=Object.freeze(['assets/zpp-timeline.js','assets/legal-formatter-v10.4/lfcore.js','assets/consolidator-intake-review.js','assets/analytics.js','assets/legal-base.js','assets/bot-device-access.mjs']);
const name='X-AI-Advokat-UAT-Token',tokenPattern=/^[a-f0-9]{64}$/;
const hdr={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",'Referrer-Policy':'no-referrer','Content-Type':'application/json; charset=utf-8','X-AI-Advokat-Stage':'R84.1-temporary-read-only'};
const json=(v,s=200)=>new Response(JSON.stringify(v),{status:s,headers:hdr});
async function sha(bytes){return new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));}
const hex=bytes=>Array.from(bytes,b=>b.toString(16).padStart(2,'0')).join('');
async function equal(a,b){
 if(typeof a!=='string'||typeof b!=='string'||!tokenPattern.test(a)||!tokenPattern.test(b))return false;
 const [x,y]=await Promise.all([a,b].map(v=>sha(new TextEncoder().encode(v))));
 let d=0;for(let i=0;i<x.length;i++)d|=x[i]^y[i];return d===0;
}
export function validWindow(env,t){
 const e=env?.R841_EXPIRES_AT;
 return env?.R841_PHASE==='temporary_read_only'&&env?.R841_EXPECTED_HOST===HOST&&env?.R75_PREVIEW_READ_ONLY==='true'&&env?.R75_ZPP_REVIEW==='true'&&env?.ALARM_ENABLED==='false'&&typeof e==='string'&&/^\d{10}$/.test(e)&&Number(e)>t&&Number(e)-t<=1200;
}
export function createR841Worker(handler=core,clock=()=>Math.floor(Date.now()/1000)){
 return {async fetch(req,env,ctx){
 const url=new URL(req.url);
 if(url.protocol!=='https:'||url.port||url.hostname!==HOST||!validWindow(env,clock())||!await equal(req.headers.get(name),env.R841_INGRESS_KEY))return json({ok:false},404);
 if(!['GET','HEAD'].includes(req.method))return json({ok:false,error:'read_only'},405);
 if(url.pathname==='/api/r841/status')return json({ok:true,stage:'R84.1-temporary-read-only',providerTests:'NOT TESTED',productionAuthorization:false});
 if(url.pathname==='/api/r841/zpp')return json({ok:false,classification:'HOLD',evidence:r84ZppSourceEvidence(),review:zppReviewHold('mk:zpp',url.searchParams.get('date'))},409);
 if(url.pathname==='/api/r841/schema'){
  try{
   const rows=await env.DB.prepare('SELECT name FROM d1_migrations ORDER BY name').all();
   const names=rows.results.map(x=>x.name);
   const match=names.length===53&&hex(await sha(new TextEncoder().encode(JSON.stringify(names))))===MIGRATION_HASH;
   return json({ok:match,migrationCount:names.length,exactFrozenLedger:match},match?200:503);
  }catch{return json({ok:false},503);}
 }
 if(url.pathname==='/api/r841/asset-digest'){
  const path=url.searchParams.get('path');if(!FILES.includes(path))return json({ok:false},404);
  try{
   const r=await env.ASSETS.fetch(new Request('https://'+HOST+'/'+path));
   if(!r.ok)return json({ok:false},503);
   return json({ok:true,path,sha256:hex(await sha(await r.arrayBuffer()))});
  }catch{return json({ok:false},503);}
 }
 if(!['/api/health','/api/articles'].includes(url.pathname))return json({ok:false},404);
 const safeReq=new Request(url,{method:req.method,headers:{Accept:'application/json'}});
 const safeEnv={DB:env.DB,ASSETS:env.ASSETS,ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true'};
 const r=await handler.fetch(safeReq,safeEnv,ctx);
 return new Response(req.method==='HEAD'?null:r.body,{status:r.status,headers:hdr});
 }};
}
export default createR841Worker();
