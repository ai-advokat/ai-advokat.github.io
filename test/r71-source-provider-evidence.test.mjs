import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {assess} from '../scripts/ai-advokat-20-live-uat.mjs';
const sha='a'.repeat(40);
test('R71 exact article preliminary eligibility cannot authorize unbounded FREE OpenAI',()=>{
 const source=readFileSync('src/index.js','utf8');
 const start=source.indexOf('let freeCapacityHandoff=null');
 const end=source.indexOf('await runOpenAIOrchestrator(env,{',start);
 const boundary=source.slice(start,end);
 assert.ok(start>=0 && end>start);
 assert.match(boundary,/if\(!membership && !canonicalExactArticleSourceFirst && !freeCapacityHandoff\)\{\s*await releaseMonthlyQuota\(env,\{subject,period\}\);\s*return json\(request,\{[\s\S]*?paidFallback:false\}[\s\S]*?\},503\);/);
});
test('R71 FREE live OpenAI must prove bounded capacity recovery',()=>{
 const body={ok:true,answer:'Одговор',provider:'openai'};
 const check=data=>assess({}, {status:200,releaseSha:sha,data},{expectedSha:sha,freeSurface:true}).hard;
 assert.deepEqual(check(body),['free_openai_handoff_unverified']);
 const providerRecovery={direction:'workers_ai_to_openai',firstError:'workers_ai_daily_capacity_exhausted',boundedAnonymousFallback:true,retryWebSearch:false};
 assert.deepEqual(check({...body,providerRecovery}),[]);
 for(const key of Object.keys(providerRecovery))assert.ok(check({...body,providerRecovery:{...providerRecovery,[key]:null}}).includes('free_openai_handoff_unverified'));
 assert.deepEqual(check({...body,provider:'workers_ai_free'}),[]);
});
test('R71 missing runtime identity remains a hard failure, not a proven wrong revision',()=>{
 const findings=assess({}, {status:503,data:null},{expectedSha:sha}).hard;
 assert.ok(findings.includes('worker_release_identity_missing'));
 assert.ok(findings.includes('worker_release_identity_mismatch'));
 assert.ok(findings.includes('http_503'));
 assert.ok(!assess({}, {status:200,releaseSha:'b'.repeat(40),data:{ok:true,answer:'Одговор'}},{expectedSha:sha}).hard.includes('worker_release_identity_missing'));
});
