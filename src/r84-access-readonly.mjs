// R84: separate, deny-by-default Access-authenticated read-only diagnostics.
// No user JWT, provider secret, or production binding is forwarded to the core.
import core from './index.js';
import {zppReviewHold} from './zpp-review-gate.js';
import {r84ZppSourceEvidence} from './r84-zpp-source-evidence.mjs';
const hostPattern=/^ai-advokat-r82-uat\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.workers\.dev$/;
const issuerPattern=/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.cloudflareaccess\.com$/;
const audiencePattern=/^[a-f0-9]{64}$/;
const owner='aiadvokat16@gmail.com';
const headers={'Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'",'Referrer-Policy':'no-referrer','X-AI-Advokat-Stage':'R84-access-read-only'};
const json=(value,status=200)=>new Response(JSON.stringify(value),{status,headers:{...headers,'Content-Type':'application/json; charset=utf-8'}});
const b64=s=>{if(!/^[A-Za-z0-9_-]+$/.test(s)||s.length%4===1)throw Error('invalid encoding');return Uint8Array.from(atob(s.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));};
const decode=s=>JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(b64(s)));
export function validConfig(env){
 return env?.R84_PHASE==='access_read_only'&&env?.R75_PREVIEW_READ_ONLY==='true'&&env?.R75_ZPP_REVIEW==='true'&&env?.ALARM_ENABLED==='false'&&hostPattern.test(env?.R84_EXPECTED_HOST||'')&&issuerPattern.test(env?.R84_ACCESS_ISSUER||'')&&audiencePattern.test(env?.R84_ACCESS_AUD||'');
}
export async function verifyAccessJWT(token,env,{fetcher=fetch,now=()=>Math.floor(Date.now()/1000)}={}){
 try{
  if(!validConfig(env)||typeof token!=='string'||token.length>16384)return false;
  const parts=token.split('.');if(parts.length!==3)return false;
  const [h,p,s]=parts, head=decode(h), claims=decode(p), t=now();
  if(head.alg!=='RS256'||typeof head.kid!=='string'||!/^[a-f0-9]{64}$/.test(head.kid)||head.crit!==undefined)return false;
  if(claims.iss!==env.R84_ACCESS_ISSUER||!Array.isArray(claims.aud)||!claims.aud.includes(env.R84_ACCESS_AUD)||claims.type!=='app'||claims.email!==owner||typeof claims.sub!=='string'||!claims.sub)return false;
  if(!Number.isSafeInteger(claims.exp)||claims.exp<=t||!Number.isSafeInteger(claims.iat)||claims.iat>t+30||claims.iat>=claims.exp||(claims.nbf!==undefined&&(!Number.isSafeInteger(claims.nbf)||claims.nbf>t)))return false;
  const r=await fetcher(env.R84_ACCESS_ISSUER+'/cdn-cgi/access/certs',{redirect:'error',signal:AbortSignal.timeout(5000),headers:{Accept:'application/json'}});
  if(!r.ok)return false;
  const raw=await r.text();if(raw.length>100000)return false;
  const keys=JSON.parse(raw).keys;if(!Array.isArray(keys))return false;
  const matches=keys.filter(k=>k.kid===head.kid&&k.kty==='RSA'&&(!k.alg||k.alg==='RS256')&&(!k.use||k.use==='sig'));
  if(matches.length!==1||b64(matches[0].n).length<256)return false;
  const key=await crypto.subtle.importKey('jwk',matches[0],{name:'RSASSA-PKCS1-v1_5',hash:'SHA-256'},false,['verify']);
  return await crypto.subtle.verify('RSASSA-PKCS1-v1_5',key,b64(s),new TextEncoder().encode(h+'.'+p));
 }catch{return false;}
}
export function createR84Worker(handler=core,verify=verifyAccessJWT){
 return {async fetch(request,env,ctx){
  const u=new URL(request.url);
  if(!validConfig(env)||u.protocol!=='https:'||u.port||u.hostname!==env.R84_EXPECTED_HOST)return json({ok:false},404);
  if(!await verify(request.headers.get('Cf-Access-Jwt-Assertion'),env))return json({ok:false},403);
  if(!['GET','HEAD'].includes(request.method))return json({ok:false,error:'read_only'},405);
  if(u.pathname==='/api/r84/status')return json({ok:true,stage:'access_read_only',providerTests:'NOT TESTED',productionAuthorization:false});
  if(u.pathname==='/api/r84/zpp'){
   const review=zppReviewHold('mk:zpp',u.searchParams.get('date'));
   return json({ok:false,classification:'HOLD',sourceIntake:'original_pdf_and_legal_review_pending',evidence:r84ZppSourceEvidence(),review},409);
  }
  // No executable front-end served at this stage: some existing assets call production origins.
  if(!['/api/health','/api/articles'].includes(u.pathname))return json({ok:false},404);
  const safeRequest=new Request(u,{method:request.method,headers:{Accept:'application/json'}});
  const safeEnv={DB:env.DB,ASSETS:env.ASSETS,ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true'};
  const result=await handler.fetch(safeRequest,safeEnv,ctx);
  const h=new Headers(headers);h.set('Content-Type','application/json; charset=utf-8');
  return new Response(request.method==='HEAD'?null:result.body,{status:result.status,headers:h});
 }};
}
export default createR84Worker();
