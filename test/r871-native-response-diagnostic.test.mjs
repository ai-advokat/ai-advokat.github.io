import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {createD1} from './d1-shim.mjs';
import {createR85Worker,MODEL,boundedAI} from '../src/r85-first-bot-uat.mjs';
import {HOST} from '../src/r841-temporary-readonly.mjs';

const now=1798693200,day=new Date(now*1000).toISOString().slice(0,10),key='a'.repeat(64);
const sentinel='PRIVATE_SYNTHETIC_REASON_SENTINEL';
const answer='Јасното пишување им помага на луѓето подобро да се разберат.';
function native(text){return {status:'completed',output:[{type:'reasoning',summary:[{type:'summary_text',text:sentinel}]},{type:'message',role:'assistant',content:[{type:'output_text',text}]}]};}
function setup(result){
 const {d1,raw}=createD1(),calls=[];
 const e={DB:d1,AI:{async run(model,opts){calls.push({model,opts});assert.equal(model,MODEL);assert.ok(Array.isArray(opts.input));assert.equal(opts.reasoning.effort,'low');assert.ok(opts.max_output_tokens<=1600);if(result instanceof Error)throw result;return result;}},R85_PHASE:'first_bot_only',R85_EXPECTED_HOST:HOST,R85_PLAN:'workers_free',R85_APPROVED_UTC_DAY:day,R85_NEURONS_REMAINING:'1000',ALARM_ENABLED:'false',R85_EXPIRES_AT:String(now+600),R85_INGRESS_KEY:key,RATE_LIMIT_SALT:'b'.repeat(64)};
 const w=createR85Worker(undefined,()=>now),run=()=>w.fetch(new Request('https://'+HOST+'/api/chat',{method:'POST',headers:{'X-AI-Advokat-UAT-Token':key}}),e,{});
 return {raw,run,calls};
}
test('exact core native GPT-OSS output passes clean Macedonian final answer, never reasoning',async()=>{
 const s=setup(native(answer));try{
 const r=await s.run(),b=await r.json();assert.equal(r.status,200,JSON.stringify(b));assert.equal(b.answer,answer);assert.equal(b.providerCalls,1);assert.equal(s.calls.length,1);assert.ok(!JSON.stringify(b).includes(sentinel));
 assert.equal((await s.run()).status,409);assert.equal(s.calls.length,1);
 }finally{s.raw.close();}
});
test('reason-only incomplete output keeps original no-final-text evidence despite blocked fallback',async()=>{
 const s=setup({status:'incomplete',incomplete_details:{reason:'max_output_tokens'},output:[{type:'reasoning',summary:[{type:'summary_text',text:sentinel}]}]});try{
  const r=await s.run(),b=await r.json();assert.equal(r.status,502,JSON.stringify(b));assert.equal(b.answer,null);assert.equal(b.providerCalls,1);assert.equal(s.calls.length,1);
  assert.equal(b.diagnostic.bindingFirstOutcome,'no_final_text');assert.equal(b.diagnostic.bindingState,'fulfilled');assert.ok(b.diagnostic.blockedSecondAttempts>=1);assert.ok(!JSON.stringify(b).includes(sentinel));
  assert.equal((await s.run()).status,409);
 }finally{s.raw.close();}
});
for(const [code,message,expected] of [
 ['3036','daily free allocation used','daily_quota_exhausted'],
 ['3040','capacity temporarily exceeded','temporary_capacity_exceeded'],
 ['3007','request timeout','provider_timeout'],
 ['5035','model requires Workers Paid plan','paid_plan_required'],
 ['3008','request aborted','provider_aborted'],
 ['9999','unclassified synthetic error','provider_rejected']]){
 test('exact core differentiates binding '+code+' without second provider call',async()=>{
  const err=Object.assign(Error(code+' '+message+' '+sentinel),{code});
  const s=setup(err);try{
   const r=await s.run(),b=await r.json();assert.equal(r.status,502,JSON.stringify(b));assert.equal(b.providerCalls,1);assert.equal(s.calls.length,1);assert.equal(b.diagnostic.bindingFirstOutcome,expected);assert.ok(!JSON.stringify(b).includes(sentinel));assert.equal(b.answer,null);
   assert.equal((await s.run()).status,409);
  }finally{s.raw.close();}
 });
}
test('pending first invocation and blocked retry are distinguished, no second forwarded call',async()=>{
 const ai=boundedAI({run:()=>new Promise(()=>{})});
 const opts={input:[{role:'system',content:'fixture'},{role:'user',content:'fixture'}],reasoning:{effort:'low'},max_output_tokens:600};
 void ai.run(MODEL,opts);
 await assert.rejects(ai.run(MODEL,opts));assert.equal(ai.firstOutcome,'pending');assert.equal(ai.calls,1);assert.equal(ai.blocked,1);
});
test('runner logs only allowlisted first outcome, does not leak raw or unknown text',()=>{
 const src=readFileSync('scripts/r85-first-bot-live.mjs','utf8');
 const part=src.slice(src.indexOf(' const d=j.diagnostic;'),src.indexOf('\n check(r.status===200&&j.ok===true&&j.providerCalls===1'));
 let out;
 const capture=v=>{runInNewContext('(function(){'+part+'})()', {j:{ok:false,providerCalls:1,answer:sentinel,diagnostic:{bindingFirstOutcome:v,raw:sentinel}},r:{status:502},console:{log:s=>{out=JSON.parse(s)}}});return out;};
 assert.equal(capture('temporary_capacity_exceeded').diagnostic.bindingFirstOutcome,'temporary_capacity_exceeded');
 assert.equal(capture(sentinel).diagnostic.bindingFirstOutcome,null);assert.ok(!JSON.stringify(out).includes(sentinel));
});

test('nonfinal native status with text is not a successful one-shot UAT',async()=>{
 const s=setup({...native(answer),status:'incomplete',incomplete_details:{reason:'max_output_tokens'}});try{
  const r=await s.run(),b=await r.json();assert.equal(r.status,502,JSON.stringify(b));assert.equal(b.diagnostic.bindingFirstOutcome,'nonfinal_status');assert.equal(b.answer,null);assert.equal(b.providerCalls,1);assert.equal(s.calls.length,1);
 }finally{s.raw.close();}
});
