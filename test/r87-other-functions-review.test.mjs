import test from 'node:test';
import assert from 'node:assert/strict';
import {createD1} from './d1-shim.mjs';
import {createR87Review} from '../src/r87-other-functions-review.mjs';
import {HOST} from '../src/r841-temporary-readonly.mjs';
import {MODEL,createR85Worker} from '../src/r85-first-bot-uat.mjs';
import {VOICE_TRANSCRIPTION_MODEL} from '../src/voice-transcription-provider.js';

const now=1798693200,day=new Date(now*1000).toISOString().slice(0,10),key='a'.repeat(64);
const routes={external:'/api/bot',translator:'/api/ui-translate',voice:'/api/voice/transcribe'};
const wav=new Uint8Array(44+3200),v=new DataView(wav.buffer);
for(const [i,s] of [[0,'RIFF'],[8,'WAVE'],[12,'fmt '],[36,'data']])wav.set(new TextEncoder().encode(s),i);
for(const [i,n] of [[4,wav.length-8],[16,16],[24,16000],[28,32000],[40,wav.length-44]])v.setUint32(i,n,true);
for(const [i,n] of [[20,1],[22,1],[32,2],[34,16]])v.setUint16(i,n,true);
const sha=[...new Uint8Array(await crypto.subtle.digest('SHA-256',wav))].map(n=>n.toString(16).padStart(2,'0')).join('');
function env(phase,DB,AI){return {DB,AI,R85_PHASE:'r87_review_only',R87_APPROVED_PHASE:phase,R85_EXPECTED_HOST:HOST,R85_PLAN:'workers_free',R85_APPROVED_UTC_DAY:day,ALARM_ENABLED:'false',R85_NEURONS_REMAINING:'1000',R85_EXPIRES_AT:String(now+600),R85_INGRESS_KEY:key,RATE_LIMIT_SALT:'b'.repeat(64),R87_AUDIO_SHA256:sha,OPENAI_API_KEY:'fixture-must-not-forward'};}
const req=(path,k=key,extra={})=>new Request('https://'+HOST+path,{method:'POST',headers:{'X-AI-Advokat-UAT-Token':k},...extra});
function setup(phase,options={}){
 const {d1,raw}=createD1(),calls=[];
 const AI={async run(model,opts){calls.push({model,opts});if(options.reject)throw Error('fixture failure');if(model===MODEL)return {response:'Clear writing helps people understand one another.'};if(model==='@cf/meta/m2m100-1.2b')return {translated_text:'Good morning.'};if(model===VOICE_TRANSCRIPTION_MODEL)return {text:'Microphone test observation.'};throw Error('unexpected model');}};
 const e=env(phase,d1,AI),worker=createR87Review({clock:()=>now,voiceFixture:options.voiceFixture===undefined?wav:options.voiceFixture,handler:options.handler});
 return {worker,e,calls,raw,run:()=>worker.fetch(req(routes[phase]),e)};
}
for(const phase of Object.keys(routes))test('exact core route — '+phase+' — local D1 and mock provider',async()=>{
 const s=setup(phase);try{
  const r=await s.run(),b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.ok,true);assert.equal(b.providerCalls,1);assert.equal(b.blockedAttempts,0);assert.equal(s.calls.length,1);assert.equal(b.semanticReviewRequired,true);assert.equal(b.physicalMicrophoneAcceptance,false);assert.equal((await s.run()).status,409);assert.equal(s.calls.length,1);
 }finally{s.raw.close();}
});
test('fresh quota, phase, request authorization, empty body, isolation',async()=>{
 const s=setup('translator');try{
  for(const [k,val] of Object.entries({R85_PHASE:'first_bot_only',R85_PLAN:'paid',R85_NEURONS_REMAINING:'999',R85_APPROVED_UTC_DAY:'2020-01-01',R85_EXPIRES_AT:String(now-1),ALARM_ENABLED:'true',R85_EXPECTED_HOST:'example.com',R87_APPROVED_PHASE:'invalid'})){
   const before=s.e[k];s.e[k]=val;assert.equal((await s.run()).status,404,k);s.e[k]=before;
  }
  assert.equal((await s.worker.fetch(req(routes.translator,'0'.repeat(64)),s.e)).status,404);
  assert.equal((await s.worker.fetch(req(routes.external),s.e)).status,405);
  assert.equal((await s.worker.fetch(req(routes.translator,key,{body:'arbitrary'}),s.e)).status,405);
  assert.equal(s.calls.length,0);
 }finally{s.raw.close();}
});
test('same original ledger prevents R85 plus R87 on one UTC day',async()=>{
 const s=setup('translator');try{
  s.raw.prepare("INSERT INTO security_rate_limit_windows(scope,subject_key,window_start,request_count) VALUES ('r85-first-bot-uat','single-synthetic-run',?,1)").run(day);
  assert.equal((await s.run()).status,409);assert.equal(s.calls.length,0);
 }finally{s.raw.close();}
});
test('parallel attempts including different phases share one durable claim',async()=>{
 const s=setup('external');try{
  const rs=await Promise.all([s.run(),s.worker.fetch(req(routes.translator),{...s.e,R87_APPROVED_PHASE:'translator'})]);
  assert.deepEqual(rs.map(x=>x.status).sort(),[200,409]);assert.equal(s.calls.length,1);
 }finally{s.raw.close();}
});
test('unapproved or missing pinned waveform fails prior to consumption',async()=>{
 const s=setup('voice',{voiceFixture:null});try{
  assert.equal((await s.run()).status,422);assert.equal(s.calls.length,0);
 }finally{s.raw.close();}
 const x=setup('voice');try{
  x.e.R87_AUDIO_SHA256='0'.repeat(64);assert.equal((await x.run()).status,422);assert.equal(x.calls.length,0);
 }finally{x.raw.close();}
});
test('failing translation cannot use any fallback provider or retry',async()=>{
 const s=setup('translator',{reject:true});try{
  const r=await s.run();assert.equal(r.status,502);assert.equal(s.calls.length,1);
  const b=await r.json();assert.equal(b.ok,false);assert.equal(b.answer,null);assert.equal(b.providerCalls,1);
  assert.equal((await s.run()).status,409);
 }finally{s.raw.close();}
});
test('paid credentials stripped even when present on surrounding environment',async()=>{
 const s=setup('translator',{handler:{async fetch(req,allowed){
  assert.equal(allowed.OPENAI_API_KEY,undefined);assert.equal(allowed.R85_INGRESS_KEY,undefined);
  await allowed.AI.run('@cf/meta/m2m100-1.2b',{text:'Добро утро.',source_lang:'mk',target_lang:'en'});
  return Response.json({ok:true,provider:'m2m100',translationModel:'@cf/meta/m2m100-1.2b',fallbackItemCount:0,translations:[{id:'r87',text:'Good morning.'}],targetLanguage:'en'});
 }}});try{assert.equal((await s.run()).status,200);}finally{s.raw.close();}
});

test('real legal request is still held without governance even with EN output selected',async()=>{
 const {default:core}=await import('../src/index.js');
 const s=setup('external');
 try{
  const r=await core.fetch(new Request('https://'+HOST+'/api/bot',{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.88'},body:JSON.stringify({q:'Draft a legal appeal against a court judgment and identify all procedural deadlines and legal remedies.', outputLanguage:'en',mode:'auto'})}),{DB:s.e.DB,AI:s.e.AI,RATE_LIMIT_SALT:s.e.RATE_LIMIT_SALT,FREE_CHAT_PROVIDER:'workers_ai',WORKERS_AI_CHAT_MODEL:MODEL,EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true'},{});
  const b=await r.json();assert.ok(!r.ok,JSON.stringify(b));assert.equal(s.calls.length,0);
 }finally{s.raw.close();}
});
