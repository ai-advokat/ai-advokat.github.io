import test from 'node:test';
import assert from 'node:assert/strict';
import {loadWorker} from './load-worker.mjs';
const {worker}=await loadWorker();
const base='https://ai-advokat-github-io.aiadvokat16.workers.dev';
const help='Што значи Human Gate во AI Advokat?';
const training={EXTERNAL_BOT_TRAINING_OPEN:'true'};
const fixture={...training,FREE_CHAT_PROVIDER:'workers_ai',AI:{run(){throw new Error('Provider must not run')}}};
function post(path,data,env={}) {
  return worker.fetch(new Request(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(data)}),env,{});
}
for(const path of ['/api/chat','/api/bot']){
  test('R66 provider outage: platform help remains available '+path,async()=>{
    const r=await post(path,{q:help,mode:'auto',outputLanguage:'mk'},training);
    assert.equal(r.status,200);
    const d=await r.json();
    assert.equal(d.sourceMode,'deterministic_platform_help_no_model');
    assert.equal(d.privacy.providerCalled,false);
    assert.equal(d.privacy.quotaConsumed,false);
  });
  test('R66 provider outage: actual legal work remains locked '+path,async()=>{
    const r=await post(path,{q:help+' Изработи тужба.'},training);
    assert.equal(r.status,503);
    const d=await r.json();
    assert.equal(d.error,'gpt_provider_locked');
    assert.equal(d.failureTrace.providerCalls,0);
  });
}
test('R66 never opens membership-locked external bot for product help',async()=>{
  assert.equal((await post('/api/bot',{q:help})).status,401);
});
for(const q of ['Здраво',help]){
  test('R66 checks confidential history before greeting/help: '+q,async()=>{
    const r=await post('/api/bot',{q,history:[{role:'user',text:'ЕМБГ: 0101000450001'}]},fixture);
    assert.equal(r.status,422);
    assert.equal((await r.json()).error,'public_history_secure_workspace_required');
  });
  test('R66 checks attachment before greeting/help: '+q,async()=>{
    const r=await post('/api/bot',{q,attachments:[{kind:'text',name:'fixture.txt',mime:'text/plain',text:'synthetic'}]},fixture);
    assert.equal(r.status,422);
    assert.equal((await r.json()).error,'public_attachment_secure_workspace_required');
  });
}
test('R66 MK source passthrough works without any AI binding',async()=>{
  const items=[{id:'1',text:'Судска практика'},{id:'2',text:'Human Gate'}];
  const r=await post('/api/ui-translate',{targetLanguage:'mk',items});
  assert.equal(r.status,200);
  const d=await r.json();
  assert.equal(d.provider,'source_passthrough');
  assert.deepEqual(d.translations,items);
});
test('R66 actual SQ translation still requires a provider',async()=>{
  const r=await post('/api/ui-translate',{targetLanguage:'sq',items:[{id:'1',text:'Судска практика'}]});
  assert.equal(r.status,503);
  assert.equal((await r.json()).error,'ui_translation_unavailable');
});
test('R66 oversized translator request rejected before provider processing',async()=>{
  const r=await post('/api/ui-translate',{targetLanguage:'mk',items:[{id:'1',text:'a'}],padding:'a'.repeat(170*1024)},fixture);
  assert.equal(r.status,413);
  assert.equal((await r.json()).error,'payload_too_large');
});
