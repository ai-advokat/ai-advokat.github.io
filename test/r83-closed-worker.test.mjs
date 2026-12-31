import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {auditR83,prepareR83} from '../scripts/r83-closed-worker-preflight.mjs';
import {createR83Worker} from '../src/r83-private-worker.mjs';
const config=JSON.parse(await readFile('wrangler.r83-closed.jsonc','utf8'));
const host='ai-advokat-r82-uat.example-staging.workers.dev';
const token='a'.repeat(64);
const env={...config.vars,R83_EXPECTED_HOST:host,R83_INGRESS_TOKEN:token,OPENAI_API_KEY:'not-real',AI:{run(){throw Error('forbidden');}},DB:{},ASSETS:{}};
const fixture=()=>{let calls=0;let e,h;return {worker:createR83Worker({fetch(r,v){calls++;e=v;h=r.headers;return new Response('ok')}}),count:()=>calls,env:()=>e,headers:()=>h}};
const req=(path='/api/health',method='GET',value=token,origin='https://'+host)=>new Request(origin+path,{method,headers:{'X-AI-Advokat-R83-Token':value,Authorization:'Bearer dummy',Cookie:'dummy=1'}});
test('exact closed config and 83 curated assets',async()=>{auditR83(config);const r=await prepareR83('.');assert.equal(r.assets,83);});
for(const [label,change] of Object.entries({route:{workers_dev:true},preview:{preview_urls:true},cron:{triggers:{crons:['* * * * *']}},ai:{ai:{binding:'AI'}},otherdb:{d1_databases:[{binding:'DB',database_id:'wrong'}]},otherhost:{vars:{...config.vars,R83_EXPECTED_HOST:host}}})){
 test('reject config '+label,()=>assert.throws(()=>auditR83({...config,...change})));
}
for(const [label,request,bindings,status] of [
 ['closed default',req(),config.vars,404],['bad token',req('/api/health','GET','b'.repeat(64)),env,404],['production host',req('/api/health','GET',token,'https://app.aiadvokat16.mk'),env,404],
 ['write',req('/api/bot','POST'),env,403],['unknown api',req('/api/instruments'),env,403],['provider flag modified',req(),{...env,R75_PREVIEW_READ_ONLY:'false'},404]
]){
 test('deny '+label,async()=>{const f=fixture();assert.equal((await f.worker.fetch(request,bindings,{})).status,status);assert.equal(f.count(),0);});
}
test('authorized read permitted but provider secrets stripped',async()=>{const f=fixture();const r=await f.worker.fetch(req(),env,{});assert.equal(r.status,200);assert.equal(r.headers.get('Cache-Control'),'no-store');assert.equal(r.headers.get('X-AI-Advokat-Stage'),'R83-closed-read-only');assert.equal(f.env().AI,undefined);assert.equal(f.env().OPENAI_API_KEY,undefined);assert.equal(f.headers().get('X-AI-Advokat-R83-Token'),null);assert.equal(f.headers().get('Authorization'),null);assert.equal(f.headers().get('Cookie'),null);assert.equal(f.count(),1);});
