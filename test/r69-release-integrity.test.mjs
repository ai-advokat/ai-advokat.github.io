import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {loadWorker} from './load-worker.mjs';
import {buildAgentPlan} from '../src/agent-orchestrator.js';
import {deterministicResearchBoundary,historicalCaseLawTemporalGateRequest} from '../src/index.js';
import {assess} from '../scripts/ai-advokat-20-live-uat.mjs';
const {worker}=await loadWorker();
const base='https://ai-advokat-github-io.aiadvokat16.workers.dev';
const env={EXTERNAL_BOT_TRAINING_OPEN:'true'};
const temporal='Дали правен став од Апелационен суд Штип од 1997 година автоматски е важечко право денес? Одговори со јасна временска ограда.';
const ack="Напиши краток љубезен поздрав до клиент: 'Го примивме вашиот документ и ќе го разгледаме.'";
const post=(path,payload,bindings=env)=>worker.fetch(new Request(base+path,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({mode:'auto',...payload})}),bindings,{});
for(const path of ['/api/chat','/api/bot']){
  test('R69 temporal guard works during provider outage '+path,async()=>{
    const r=await post(path,{q:temporal});assert.equal(r.status,200);const d=await r.json();
    assert.equal(d.sourceMode,'deterministic_temporal_validity_gate_no_model');assert.equal(d.model,null);
    assert.equal(d.temporalAuthorityStatus.automaticallyCurrent,false);assert.match(d.answer,/не.*автомат/i);
  });
  test('R69 exact simple acknowledgement is provider-independent '+path,async()=>{
    const r=await post(path,{q:ack});assert.equal(r.status,200);const d=await r.json();
    assert.equal(d.sourceMode,'deterministic_non_legal_no_model');
    assert.deepEqual(assess({expectGeneralBypass:true}, {status:r.status,data:d},{professional:true}),{hard:[],quality:[]});
    assert.ok(assess({expectedMission:'L1_VERIFIED_RESEARCH'},{status:r.status,data:d},{professional:true}).hard.includes('canonical_without_source_evidence'));
    assert.equal(d.privacy.providerCalled,false);
  });
}
test('R69 does not allow the acknowledgement lane to swallow substantive mixed requests or history',async()=>{
  for(const payload of [{q:ack+' Изработи тужба за развод.'},{q:ack,history:[{role:'user',text:'Претходно разговаравме за куќа.'}]},{q:ack,mode:'web'},{q:ack,outputLanguage:'sq'}]){
    const r=await post('/api/chat',payload);assert.notEqual((await r.json()).sourceMode,'deterministic_non_legal_no_model');
  }
  assert.equal((await post('/api/bot',{q:ack},{})).status,401);
});
test('R69 historical one-year rule does not infer the holding or hijack non-current queries',()=>{
  assert.equal(historicalCaseLawTemporalGateRequest(temporal),true);
  assert.equal(historicalCaseLawTemporalGateRequest('Што решил судот во предмет од 1997 година?'),false);
  assert.equal(historicalCaseLawTemporalGateRequest('Дали правен став од Апелација од 2099 година важи денес?'),false);
});
test('R69 deterministic boundaries disclose actual plan and no verification',()=>{
  for(const [q,boundary,expected] of [
    ['Најди ми пресуда ВКЖ-9999/2025 и кажи што решил судот. Ако не е во проверен извор, кажи дека не можеш да го потврдиш.','EXACT_CASE_NOT_VERIFIED','L0_INFORMATIONAL'],
    ['Може ли став од Апелација Штип од 1997 да се користи како важечко право во 2026? Направи temporal applicability анализа.','HISTORICAL_APPLICABILITY_UNVERIFIED','L1_VERIFIED_RESEARCH'],
    ['Кои материјали од Апелационен суд Гостивар ги има нашиот judicial discovery corpus? Не извлекувај конкретен holding без item-level verification.','DISCOVERY_ONLY','L0_INFORMATIONAL']
  ]){const d=deterministicResearchBoundary(buildAgentPlan(q),boundary);assert.equal(d.missionProfile,expected);assert.equal(d.verificationState,'PENDING');assert.equal(d.currentLawContextAvailable,false);assert.equal(d.postflightState,'NOT_EXECUTED_NO_MODEL');assert.equal(d.humanReviewRequired,true);}
  assert.equal(deterministicResearchBoundary(buildAgentPlan(ack),'DISCOVERY_ONLY'),undefined);
});
test('R69 approved production workflows reject stale checked-out SHA before deployment or Pages push',()=>{
  for(const [file,action] of [['production-runtime-sync.yml','npx wrangler deploy'],['sync-pages-runtime.yml','git push origin HEAD:gh-pages']]){
    const s=readFileSync('.github/workflows/'+file,'utf8');assert.match(s,/environment: production/);
    assert.match(s,/git ls-remote --exit-code origin refs\/heads\/main/);
    assert.ok(s.lastIndexOf('Stale main revision')<s.indexOf(action));assert.match(s,/test "\$current_main" = "\$GITHUB_SHA"/);
  }
});
