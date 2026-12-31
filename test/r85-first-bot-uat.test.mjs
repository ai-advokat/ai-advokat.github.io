import test from 'node:test';
import assert from 'node:assert/strict';
import {createR85Worker,boundedAI,MODEL,PROMPT,emptyPostBody} from '../src/r85-first-bot-uat.mjs';
import {HOST} from '../src/r841-temporary-readonly.mjs';
const now=1798693200, day=new Date(now*1000).toISOString().slice(0,10),key='a'.repeat(64);
const opts={input:[{role:'system',content:'test'},{role:'user',content:PROMPT}],reasoning:{effort:'low'},max_output_tokens:600};
function setup(){
 let invoked=0,claimed=false;
 const e={R85_PHASE:'first_bot_only',R85_EXPECTED_HOST:HOST,R85_PLAN:'workers_free',R85_APPROVED_UTC_DAY:day,R85_NEURONS_REMAINING:'1000',ALARM_ENABLED:'false',R85_EXPIRES_AT:String(now+600),R85_INGRESS_KEY:key,RATE_LIMIT_SALT:'b'.repeat(64),AI:{async run(){invoked++;return {response:'Clear writing helps people understand one another.'};}},DB:{prepare(){return {bind(){return {async run(){const changes=claimed?0:1;claimed=true;return {meta:{changes}};}}}}}}};
 const w=createR85Worker({async fetch(req,env){const payload=await req.json();assert.equal(payload.q,PROMPT);assert.equal(env.OPENAI_API_KEY,undefined);await env.AI.run(MODEL,opts);return Response.json({ok:true,provider:'workers_ai_free',model:MODEL,answer:'Clear writing helps people understand one another.'});}},()=>now);
 const request=(p='/api/chat',k=key,init={})=>w.fetch(new Request('https://'+HOST+p,{method:'POST',headers:{'X-AI-Advokat-UAT-Token':k},...init}),e,{});
 return {e,request,invoked:()=>invoked};
}
test('one fixed prompt, real route delegated once, replay rejected',async()=>{const s=setup();assert.equal((await s.request()).status,200);assert.equal((await s.request()).status,409);assert.equal(s.invoked(),1);});
test('paid or unknown quota, expiry, bad key, extra body and external route fail closed',async()=>{const s=setup();for(const [k,v] of [['R85_PLAN','paid'],['R85_NEURONS_REMAINING','999'],['R85_APPROVED_UTC_DAY','2000-01-01'],['R85_EXPIRES_AT',String(now-1)]]){const old=s.e[k];s.e[k]=v;assert.equal((await s.request()).status,404);s.e[k]=old;}assert.equal((await s.request('/api/chat','0'.repeat(64))).status,404);assert.equal((await s.request('/api/chat',key,{body:'untrusted'})).status,405);assert.equal((await s.request('/api/bot')).status,405);assert.equal(s.invoked(),0);});
test('single physical model invocation, no fallback or over-budget model',async()=>{let n=0;const ai=boundedAI({async run(){n++;}});await assert.rejects(ai.run('paid-model',opts));await assert.rejects(ai.run(MODEL,{...opts,max_output_tokens:1601}));await ai.run(MODEL,opts);await assert.rejects(ai.run(MODEL,opts));assert.equal(n,1);});

test('real core /api/chat plus all 53 local SQLite migrations, mock provider, concurrent one-shot claim',async()=>{
 const {createD1}=await import('./d1-shim.mjs');
 const {d1,raw}=createD1();
 const s=setup();
 s.e.DB=d1;
 let n=0;
 s.e.AI={async run(model,input){n++;assert.equal(model,MODEL);assert.ok(input.max_output_tokens<=1600);return {response:'Clear writing helps people understand one another.'};}};
 const worker=createR85Worker(undefined,()=>now);
 try{
  const request=()=>worker.fetch(new Request('https://'+HOST+'/api/chat',{method:'POST',headers:{'X-AI-Advokat-UAT-Token':key}}),s.e,{});
  const results=await Promise.all([request(),request()]);
  const bodies=await Promise.all(results.map(r=>r.json()));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409],JSON.stringify(bodies));
  assert.equal(n,1);
  assert.equal(bodies.find(b=>b.ok)?.provider,'workers_ai_free');
 }finally{raw.close();}
});

test('Cloudflare-style zero-length POST stream succeeds; nonzero stream never invokes provider',async()=>{
 const s=setup();
 const empty=new ReadableStream({start(c){c.close();}});
 const denied=new ReadableStream({start(c){c.enqueue(new Uint8Array([1]));c.close();}});
 assert.equal((await s.request('/api/chat',key,{body:denied,duplex:'half'})).status,405);
 assert.equal(s.invoked(),0);
 assert.equal((await s.request('/api/chat',key,{body:empty,duplex:'half'})).status,200);
 assert.equal(s.invoked(),1);
 assert.equal(await emptyPostBody(new Request('https://fixture.invalid',{method:'POST',headers:{'Content-Length':'1'},body:new Uint8Array(0)})),false);
});
