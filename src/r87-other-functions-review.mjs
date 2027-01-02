// PRIVATE REVIEW ONLY: no default Worker export and no deployment config.
// Each approved phase uses the original R85 one-shot ledger, never another scope.
import core from './index.js';
import {HOST} from './r841-temporary-readonly.mjs';
import {MODEL,PROMPT,boundedAI,emptyPostBody} from './r85-first-bot-uat.mjs';
import {VOICE_TRANSCRIPTION_MODEL} from './voice-transcription-provider.js';
const PHASES=Object.freeze({external:'/api/bot',translator:'/api/ui-translate',voice:'/api/voice/transcribe'});
const KEY=/^[a-f0-9]{64}$/;
const TRANSLATE_MODEL='@cf/meta/m2m100-1.2b';
const TRANSLATE_TEXT='Добро утро.';
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Robots-Tag':'noindex, nofollow','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
const json=(value,status=200)=>new Response(JSON.stringify({...value,productionAuthorization:false}),{status,headers});
const exactKeys=(obj,keys)=>obj&&typeof obj==='object'&&Object.keys(obj).length===keys.length&&keys.every(k=>Object.hasOwn(obj,k));
const hex=bytes=>[...bytes].map(x=>x.toString(16).padStart(2,'0')).join('');
async function digest(bytes){return hex(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)));}
async function keyEqual(a,b){
 if(!KEY.test(a||'')||!KEY.test(b||''))return false;
 const e=new TextEncoder(),[x,y]=await Promise.all([a,b].map(v=>crypto.subtle.digest('SHA-256',e.encode(v))));
 let diff=0;const p=new Uint8Array(x),q=new Uint8Array(y);for(let i=0;i<p.length;i++)diff|=p[i]^q[i];return diff===0;
}
export function approval(env,now,phase){
 const n=Number(env?.R85_NEURONS_REMAINING);
 return Object.hasOwn(PHASES,phase)&&env?.R85_PHASE==='r87_review_only'&&env.R87_APPROVED_PHASE===phase&&env.R85_EXPECTED_HOST===HOST&&env.R85_PLAN==='workers_free'&&env.ALARM_ENABLED==='false'&&env.R85_APPROVED_UTC_DAY===new Date(now*1000).toISOString().slice(0,10)&&/^\d+$/.test(env.R85_NEURONS_REMAINING||'')&&n>=1000&&n<=10000&&/^\d{10}$/.test(env.R85_EXPIRES_AT||'')&&Number(env.R85_EXPIRES_AT)>now&&Number(env.R85_EXPIRES_AT)-now<=900&&KEY.test(env.RATE_LIMIT_SALT||'');
}
// A fixture is pinned by SHA, included locally only. No recording or caller body
// may reach the binding here. Physical mic acceptance stays separate.
async function checkedVoice(voice,env){
 if(!(voice instanceof Uint8Array)||voice.length<44||voice.length>256000||!KEY.test(env.R87_AUDIO_SHA256||''))return null;
 const d=new DataView(voice.buffer,voice.byteOffset,voice.byteLength);
 const s=(i,n)=>String.fromCharCode(...voice.subarray(i,i+n));
 // Canonical mono 16 kHz PCM16 WAV, no extra chunks, max eight seconds.
 if(s(0,4)!=='RIFF'||s(8,4)!=='WAVE'||s(12,4)!=='fmt '||s(36,4)!=='data'||d.getUint32(4,true)!==voice.length-8||d.getUint32(16,true)!==16||d.getUint16(20,true)!==1||d.getUint16(22,true)!==1||d.getUint32(24,true)!==16000||d.getUint16(34,true)!==16||d.getUint32(40,true)!==voice.length-44)return null;
 return await digest(voice)===env.R87_AUDIO_SHA256?voice:null;
}
const toBase64=bytes=>{let s='';for(let i=0;i<bytes.length;i+=8192)s+=String.fromCharCode(...bytes.subarray(i,i+8192));return btoa(s);};
function limited(binding,phase,voice){
 if(phase==='external')return boundedAI(binding);
 let calls=0,blocked=0,state='not_called';
 const expected=phase==='voice'?toBase64(voice):null;
 return {get calls(){return calls},get blocked(){return blocked},get state(){return state},async run(model,opts){
  const valid=phase==='translator'
   ? model===TRANSLATE_MODEL && exactKeys(opts,['text','source_lang','target_lang']) && opts.text===TRANSLATE_TEXT && opts.source_lang==='mk' && opts.target_lang==='en'
   : model===VOICE_TRANSCRIPTION_MODEL && exactKeys(opts,['audio','task','vad_filter','condition_on_previous_text','language']) && opts.audio===expected && opts.task==='transcribe' && opts.vad_filter===true && opts.condition_on_previous_text===false && opts.language==='en';
  if(calls||!valid){blocked++;throw Error('R87 provider boundary');}
  calls++;state='pending';try{const v=await binding.run(model,opts);state='fulfilled';return v;}catch(e){state='rejected';throw e;}
 }};
}
export function createR87Review({handler=core,clock=()=>Math.floor(Date.now()/1000),voiceFixture=null}={}){
 const voiceCopy=voiceFixture instanceof Uint8Array?voiceFixture.slice():null;
 return {async fetch(req,env){
  const u=new URL(req.url),phase=env?.R87_APPROVED_PHASE,now=clock();
  if(u.protocol!=='https:'||u.hostname!==HOST||u.port||u.search||!approval(env,now,phase)||!await keyEqual(req.headers.get('X-AI-Advokat-UAT-Token'),env.R85_INGRESS_KEY))return json({ok:false},404);
  if(u.pathname!==PHASES[phase]||req.method!=='POST'||!await emptyPostBody(req))return json({ok:false,providerCalls:0},405);
  if(typeof env.AI?.run!=='function'||typeof env.DB?.prepare!=='function')return json({ok:false},503);
  const voice=phase==='voice'?await checkedVoice(voiceCopy,env):null;
  if(phase==='voice'&&!voice)return json({ok:false,error:'pinned_voice_fixture_missing',providerCalls:0},422);
  try{
   const result=await env.DB.prepare("INSERT OR IGNORE INTO security_rate_limit_windows(scope,subject_key,window_start,request_count) VALUES ('r85-first-bot-uat','single-synthetic-run',?,1)").bind(env.R85_APPROVED_UTC_DAY).run();
   if(result?.meta?.changes!==1)return json({ok:false,error:'one_shot_unavailable',providerCalls:0},409);
   const ai=limited(env.AI,phase,voice);
   const h={'CF-Connecting-IP':'192.0.2.87','Content-Type':phase==='voice'?'audio/wav':'application/json',...(phase==='voice'?{'x-voice-language':'en-US'}:{})};
   const body=phase==='external'?JSON.stringify({q:PROMPT,mode:'auto',outputLanguage:'en'}):phase==='translator'?JSON.stringify({targetLanguage:'en',items:[{id:'r87',text:TRANSLATE_TEXT}]}):voice;
   // Explicit allowlist, no paid API credentials or inherited environment.
   const allowed={DB:env.DB,AI:{run:ai.run.bind(ai)},RATE_LIMIT_SALT:env.RATE_LIMIT_SALT,ALARM_ENABLED:'false',R75_ZPP_REVIEW:'true',FREE_CHAT_PROVIDER:'workers_ai',WORKERS_AI_CHAT_MODEL:MODEL,...(phase==='external'?{EXTERNAL_BOT_TRAINING_OPEN:'true',EXTERNAL_BOT_TRAINING_MONTHLY_QUOTA:'10'}:{})};
   const res=await handler.fetch(new Request('https://'+HOST+PHASES[phase],{method:'POST',headers:h,body}),allowed,{});
   const b=await res.json();
   const value=phase==='external'?b.answer:phase==='translator'?b.translations?.[0]?.text:b.text;
   const providerOk=phase==='external'?b.provider==='workers_ai_free'&&b.model===MODEL&&!b.modelFallback&&!b.providerFallback:phase==='translator'?b.provider==='m2m100'&&b.translationModel===TRANSLATE_MODEL&&b.fallbackItemCount===0&&b.translations?.length===1&&b.translations[0].id==='r87'&&b.targetLanguage==='en':b.provider==='workers_ai'&&b.model===VOICE_TRANSCRIPTION_MODEL&&b.retention==='no_application_storage'&&b.humanGate==='review_transcript_before_legal_use';
   const pass=res.ok&&b.ok===true&&ai.calls===1&&ai.blocked===0&&(phase!=='external'||ai.firstOutcome==='final_text_present')&&providerOk&&typeof value==='string'&&value.trim().length>3;
   return json({ok:pass,phase,providerCalls:ai.calls,blockedAttempts:ai.blocked,bindingState:ai.state,coreHttpStatus:res.status,provider:pass?b.provider:null,model:pass?(b.model||b.translationModel):null,answer:pass?value.slice(0,500):null,semanticReviewRequired:true,physicalMicrophoneAcceptance:false},pass?200:502);
  }catch{return json({ok:false,error:'controlled_test_failed'},503);}
 }};
}
