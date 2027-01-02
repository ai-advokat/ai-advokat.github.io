// R85: first real bot's controlled provider check, candidate only.
// No caller-controlled prompt, no paid credentials, no public UI, one claim/day.
import core from './index.js';
import {extractWorkersAIText} from './workers-ai-provider.js';
import {HOST} from './r841-temporary-readonly.mjs';
export const MODEL='@cf/openai/gpt-oss-120b';
export const PROMPT='Explain why clear writing matters in one short sentence.';
const KEY=/^[a-f0-9]{64}$/;
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','X-Content-Type-Options':'nosniff','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'",'X-AI-Advokat-Stage':'R85-first-bot-uat'};
const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers});
async function eq(a,b){
 if(!KEY.test(a||'')||!KEY.test(b||''))return false;
 const enc=new TextEncoder();
 const [x,y]=await Promise.all([a,b].map(async v=>new Uint8Array(await crypto.subtle.digest('SHA-256',enc.encode(v)))));
 let diff=0;for(let i=0;i<x.length;i++)diff|=x[i]^y[i];return diff===0;
}
export function approved(env,now){
 const day=new Date(now*1000).toISOString().slice(0,10);
 return env?.R85_PHASE==='first_bot_only'&&env.R85_EXPECTED_HOST===HOST&&env.R85_PLAN==='workers_free'&&env.R85_APPROVED_UTC_DAY===day&&env.ALARM_ENABLED==='false'&&/^\d+$/.test(env.R85_NEURONS_REMAINING||'')&&Number(env.R85_NEURONS_REMAINING)>=1000&&Number(env.R85_NEURONS_REMAINING)<=10000&&/^\d{10}$/.test(env.R85_EXPIRES_AT||'')&&Number(env.R85_EXPIRES_AT)>now&&Number(env.R85_EXPIRES_AT)-now<=900&&KEY.test(env.RATE_LIMIT_SALT||'');
}
// R86.1: expose only enumerated diagnostic facts for an authenticated synthetic UAT.
const CORE_ERRORS=new Set(['free_workers_ai_empty_response','workers_ai_daily_capacity_exhausted','free_workers_ai_provider_error','free_workers_ai_failed','macedonian_language_release_blocked']);
const FALLBACK_REASONS=new Set(['primary_timeout','empty_final_text']);
function knownOrUnknown(value,allowed){return typeof value==='string'&&allowed.has(value)?value:'unknown';}
export function safeDiagnostic(response,body,ai){
 const trace=body?.failureTrace;
 return {
  coreHttpStatus:Number.isInteger(response.status)?response.status:null,
  coreError:knownOrUnknown(body?.error??trace?.errorType,CORE_ERRORS),
  modelFallbackReason:knownOrUnknown(body?.modelFallback?.reason??trace?.modelFallback?.reason,FALLBACK_REASONS),
  bindingState:ai.state,
  bindingError:ai.error,
  bindingFirstOutcome:ai.firstOutcome,
  blockedSecondAttempts:ai.blocked
 };
}
export function boundedAI(binding){
 let calls=0,blocked=0,state='not_called',error=null,firstOutcome='not_called';
 return {get calls(){return calls;},get blocked(){return blocked;},get state(){return state;},get error(){return error;},get firstOutcome(){return firstOutcome;},async run(model,options){
   if(calls!==0){blocked++;throw Error('R85 provider boundary');}
   if(model!==MODEL||!options||!Array.isArray(options.input)||options.input.length!==2||options.input[0]?.role!=='system'||options.input[1]?.role!=='user'||!options.input.every(x=>typeof x.content==='string')||new TextEncoder().encode(JSON.stringify(options.input)).length>12000||!Number.isInteger(options.max_output_tokens)||options.max_output_tokens<1||options.max_output_tokens>1600||options.reasoning?.effort!=='low'||Object.keys(options).some(k=>!['input','reasoning','max_output_tokens'].includes(k)))throw Error('R85 provider boundary');
   calls++;
   state='pending';firstOutcome='pending';
   try{
     const result=await binding.run(MODEL,{input:options.input,reasoning:{effort:'low'},max_output_tokens:options.max_output_tokens});
     state='fulfilled';
     // A provider may return partial visible text on an incomplete native
     // response. It is not sufficient evidence of a successful UAT.
     try{
       const final=Boolean(extractWorkersAIText(result));
       const status=String(result?.status??result?.result?.status??'').toLowerCase();
       firstOutcome=final?(['incomplete','failed','cancelled','in_progress','queued'].includes(status)?'nonfinal_status':'final_text_present'):'no_final_text';
     }catch{firstOutcome='shape_unknown';}
     return result;
   }catch(e){
     state='rejected';
     const detail=String(e?.message||'');
     error=/\b(?:3036|4006)\b/.test(detail)&&/daily free allocation|10,?000 neurons|upgrade to cloudflare.*paid/i.test(detail)?'capacity_exhausted':'provider_rejected';
     // Only fixed categories escape this private UAT boundary; raw binding
     // errors, output and reasoning text never become diagnostic fields.
     const code=String(e?.code??'');
     const has=n=>code===n||new RegExp('\\b'+n+'\\b').test(detail);
     firstOutcome=has('3036')||error==='capacity_exhausted'?'daily_quota_exhausted':
       has('3040')?'temporary_capacity_exceeded':
       has('3007')||/timeout|timed out/i.test(detail)?'provider_timeout':
       has('5035')?'paid_plan_required':
       has('3008')?'provider_aborted':'provider_rejected';
     throw e;
   }
 }};
}
// Some Workers HTTP requests expose even a zero-byte POST as a non-null stream.
// Accept only EOF with zero bytes; never parse or forward a caller-supplied body.
export async function emptyPostBody(req){
 const length=req.headers.get('Content-Length');
 if(length!==null&&length!=='0')return false;
 if(req.body===null)return true;
 const reader=req.body.getReader();
 try{
  for(let i=0;i<4;i++){
   const part=await reader.read();
   if(part.done)return true;
   if(part.value?.byteLength!==0)return false;
  }
  return false;
 }catch{return false;}
 finally{void reader.cancel().catch(()=>{});}
}
export function createR85Worker(handler=core,clock=()=>Math.floor(Date.now()/1000)){
 return {async fetch(req,env,ctx){
  const u=new URL(req.url),now=clock();
  if(u.protocol!=='https:'||u.hostname!==HOST||u.port||u.search||!approved(env,now)||!await eq(req.headers.get('X-AI-Advokat-UAT-Token'),env.R85_INGRESS_KEY))return json({ok:false},404);
  if(u.pathname==='/api/r85/status'&&req.method==='GET')return json({ok:true,stage:'R85-first-bot-uat',aiBound:typeof env.AI?.run==='function',productionAuthorization:false});
  if(u.pathname!=='/api/chat'||req.method!=='POST'||!await emptyPostBody(req))return json({ok:false,providerCalls:0},405);
  if(typeof env.AI?.run!=='function'||typeof env.DB?.prepare!=='function')return json({ok:false},503);
  try{
   const result=await env.DB.prepare("INSERT OR IGNORE INTO security_rate_limit_windows(scope,subject_key,window_start,request_count) VALUES ('r85-first-bot-uat','single-synthetic-run',?,1)").bind(env.R85_APPROVED_UTC_DAY).run();
   if(result?.meta?.changes!==1)return json({ok:false,error:'one_shot_unavailable'},409);
   const ai=boundedAI(env.AI);
   const request=new Request('https://'+HOST+'/api/chat',{method:'POST',headers:{'Content-Type':'application/json','CF-Connecting-IP':'192.0.2.85'},body:JSON.stringify({q:PROMPT,mode:'auto'})});
   const response=await handler.fetch(request,{DB:env.DB,AI:{run:ai.run.bind(ai)},RATE_LIMIT_SALT:env.RATE_LIMIT_SALT,ALARM_ENABLED:'false',FREE_CHAT_PROVIDER:'workers_ai',WORKERS_AI_CHAT_MODEL:MODEL,R75_ZPP_REVIEW:'true'},{});
   const resultBody=await response.json();
   const pass=response.ok&&resultBody.ok===true&&ai.calls===1&&ai.firstOutcome==='final_text_present'&&resultBody.provider==='workers_ai_free'&&resultBody.model===MODEL&&!resultBody.modelFallback&&!resultBody.providerFallback&&typeof resultBody.answer==='string'&&resultBody.answer.trim().length>10;
   return json({ok:pass,providerCalls:ai.calls,provider:pass?'workers_ai_free':null,model:pass?MODEL:null,answer:pass?resultBody.answer.slice(0,4000):null,...(!pass?{diagnostic:safeDiagnostic(response,resultBody,ai)}:{}),productionAuthorization:false},pass?200:502);
  }catch{return json({ok:false,error:'controlled_test_failed'},503);}
 }};
}
export default createR85Worker();
