import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/index.js';

const host='https://6d445206-ai-advokat-staging.aiadvokat16.workers.dev';
const guarded={R75_PREVIEW_READ_ONLY:'true'};
const guardEnv={...guarded, AI:{run(){throw Error('provider called');}}};
const ctx={waitUntil(){throw Error('background task queued');}};
test('preview bindings preserve isolated D1 and keep top-level configuration unchanged by guard design',()=>{
  const c=JSON.parse(readFileSync(new URL('../wrangler.jsonc',import.meta.url)));
  assert.equal(c.previews.ai.binding,'AI');
  assert.equal(c.previews.vars.R75_PREVIEW_READ_ONLY,'true');
  assert.notEqual(c.previews.d1_databases[0].database_id,c.d1_databases[0].database_id);
  assert.equal(c.vars?.R75_PREVIEW_READ_ONLY,undefined);
});
for(const [method,path] of [
  ['POST','/api/chat'],['POST','/api/bot'],['POST','/api/voice/transcribe'],
  ['POST','/api/ui-translate'],['GET','/api/legal-news?days=7&limit=100'],
  ['GET','/api/legal-alarm/status'],['OPTIONS','/api/chat']
]){
  test('public preview denies '+method+' '+path+' before adapters',async()=>{
    const r=await worker.fetch(new Request(host+path,{method}),guardEnv,ctx);
    assert.equal(r.status,403);
    assert.equal((await r.json()).error,'preview_read_only');
  });
}
test('preview host is guarded even without the preview variable',async()=>{
  const r=await worker.fetch(new Request(host+'/api/chat',{method:'POST'}),{},ctx);
  assert.equal(r.status,403);
});
test('explicit preview flag also protects non-versioned host',async()=>{
  const r=await worker.fetch(new Request('https://unresolved.example/api/chat',{method:'POST'}),guardEnv,ctx);
  assert.equal(r.status,403);
});
test('read-only health provides binding status without calling a model or queuing writes',async()=>{
  const r=await worker.fetch(new Request(host+'/api/health'),guardEnv,ctx);
  const b=await r.json();
  assert.equal(b.previewReadOnly,true);
  assert.equal(b.workersAiBound,true);
  assert.equal(b.ok,false); // no mock D1; no fabricated readiness
});
test('preview scheduled handler queues no work',async()=>{
  const env={...guarded,get DB(){throw Error('database touched');},get AI(){throw Error('provider touched');}};
  await worker.scheduled({},env,ctx);
});
test('production-path behavior and the existing private ingress guard are unchanged',async()=>{
  const url='https://app.aiadvokat16.mk/api/knowledge-intake-policy';
  assert.equal((await worker.fetch(new Request(url),{},{})).status,200);
  const deny=await worker.fetch(new Request(host+'/api/health'),{...guarded,OPENAI_PROVIDER_ACTIVATION_STATE:'staging_private_uat_only'},ctx);
  assert.equal(deny.status,404);
  assert.equal((await deny.json()).error,'uat_ingress_denied');
});
