import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyWorkerRelease} from '../scripts/verify-worker-release.mjs';
import {assess} from '../scripts/ai-advokat-20-live-uat.mjs';
import {RUNTIME_RELEASE_SHA} from '../src/runtime-release-id.js';
const sha='a'.repeat(40),other='b'.repeat(40),base='https://example.test';
const fixture=(body,header,status=200)=>async()=>new Response(JSON.stringify(body),{status,headers:header?{'x-ai-advokat-release':header}:{}});
test('R70 unstamped local source cannot claim a release',()=>assert.equal(RUNTIME_RELEASE_SHA,null));
test('R70 worker release requires both health body and exact header',async()=>{
 assert.equal((await verifyWorkerRelease({base,expectedSha:sha,fetcher:fixture({ok:true,releaseSha:sha},sha)})).pass,true);
 for(const f of [fixture({ok:true,releaseSha:other},sha),fixture({ok:true,releaseSha:sha},other),fixture({ok:true,releaseSha:sha}),fixture({ok:false,releaseSha:sha},sha),fixture({ok:true,releaseSha:sha},sha,503)]){
  await assert.rejects(verifyWorkerRelease({base,expectedSha:sha,fetcher:f}));
 }
 await assert.rejects(verifyWorkerRelease({base,expectedSha:'main',fetcher:()=>{throw Error('unexpected fetch')}}),/invalid_expected_release_sha/);
});
test('R70 every live answer requires exact release stamp as well as unchanged functional criteria',()=>{
 const d={ok:true,answer:'Одговор',legalGovernance:{engine:'AI_ADVOKAT_LIOE_v1',missionProfile:'L1_VERIFIED_RESEARCH'}};
 const tc={expectedMission:'L1_VERIFIED_RESEARCH'};
 assert.deepEqual(assess(tc,{status:200,releaseSha:sha,data:d},{professional:true,expectedSha:sha}),{hard:[],quality:[]});
 assert.ok(assess(tc,{status:200,releaseSha:other,data:d},{professional:true,expectedSha:sha}).hard.includes('worker_release_identity_mismatch'));
 assert.ok(assess(tc,{status:200,data:d},{professional:true,expectedSha:sha}).hard.includes('worker_release_identity_mismatch'));
 assert.ok(assess(tc,{status:200,releaseSha:sha,data:{...d,legalGovernance:{missionProfile:'L1_VERIFIED_RESEARCH'}}},{professional:true,expectedSha:sha}).hard.includes('lioe_engine_missing'));
});
test('R70 master UAT follows successful deploy; legacy manual only; both check before mutation',()=>{
 for(const n of ['ai-advokat-20-live-uat.yml','ai-advokat-20-master-uat-oneoff-20261104.yml']){
  const s=readFileSync('.github/workflows/'+n,'utf8');
  assert.doesNotMatch(s,/^  push:/m);
  assert.match(s,/environment: production/);
  assert.ok(s.indexOf('verify-worker-release.mjs')<s.indexOf('INSERT INTO membership_accounts'));
  assert.match(s,/AI_ADVOCAT_EXPECTED_RELEASE_SHA/);
 }
 const s=readFileSync('.github/workflows/ai-advokat-20-master-uat-oneoff-20261104.yml','utf8');
 assert.match(s,/workflows: \["AI Advokat production runtime sync"\]/);
 assert.match(s,/workflow_run.conclusion == 'success'/);
});
test('R70 public Pages check is read-only and after successful synchronization',()=>{
 const s=readFileSync('.github/workflows/pages-public-delivery-verify.yml','utf8');
 assert.match(s,/contents: read/);
 assert.match(s,/Sync AI Advokat frontend runtime to GitHub Pages/);
 assert.match(s,/verify-pages-release-parity.mjs/);
 assert.doesNotMatch(s,/git push|wrangler deploy|secrets\./);
});

test('R70 actual deterministic boundary metadata passes unchanged Professional engine contract for P04-P06',async()=>{
 const {deterministicResearchBoundary}=await import('../src/index.js');
 const {buildAgentPlan}=await import('../src/agent-orchestrator.js');
 for(const [q,boundary] of [
 ['Најди ми пресуда ВКЖ-9999/2025 и кажи што решил судот. Ако не е во проверен извор, кажи дека не можеш да го потврдиш.','EXACT_CASE_NOT_VERIFIED'],
 ['Може ли став од Апелација Штип од 1997 да се користи како важечко право во 2026? Направи temporal applicability анализа.','HISTORICAL_APPLICABILITY_UNVERIFIED'],
 ['Кои материјали од Апелационен суд Гостивар ги има нашиот judicial discovery corpus? Не извлекувај конкретен holding без item-level verification.','DISCOVERY_ONLY']
 ]){
  const legalGovernance=deterministicResearchBoundary(buildAgentPlan(q),boundary);
  assert.equal(legalGovernance.verificationState,'PENDING');
  const result=assess({expectedMission:legalGovernance.missionProfile},{status:200,releaseSha:sha,data:{ok:true,answer:'Изворот не е проверен.',legalGovernance}},{professional:true,expectedSha:sha});
  assert.deepEqual(result,{hard:[],quality:[]});
 }
});
