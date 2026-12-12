import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {loadWorker} from "./load-worker.mjs";
import {extractR3FailureEvidence} from "../scripts/r3-failure-evidence.mjs";

test("R3 report retains exact provider truncation evidence, but not case content",()=>{
  const response=new Response("discarded raw body",{status:503,headers:{"content-type":"application/json; charset=utf-8","cf-ray":"example123-SKP"}});
  const data={
    error:"openai_incomplete_response",prompt:"PRIVATE FACT",raw:"PRIVATE FACT",
    failureTrace:{
      requestId:"R3-safe-id",route:"EXTERNAL_TRAINING_CHAT",stage:"openai_orchestrator",provider:"openai",
      model:"gpt-test",errorType:"openai_incomplete_response",retryable:true,providerCalls:1,retryCount:0,
      attempts:[{attempt:1,incompleteReason:"max_output_tokens",providerCalls:1,responseStatus:"incomplete",responseId:"resp_123",prompt:"PRIVATE FACT"}],
      userQ:"PRIVATE FACT"
    },
    providerCapacity:{state:"exhausted",provider:"workers_ai",handoffAttempted:true,handoffRecovered:false,secret:"PRIVATE FACT"}
  };
  const e=extractR3FailureEvidence(response,data,true);
  assert.equal(e.trace.attempts[0].incomplete_reason,"max_output_tokens");
  assert.equal(e.trace.attempts[0].provider_response_id,"resp_123");
  assert.equal(e.trace.provider_calls,1);
  assert.equal(e.capacity.handoff_attempted,true);
  assert.equal(e.trace_valid,true);
  assert.equal(e.cf_ray,"example123-SKP");
  assert.doesNotMatch(JSON.stringify(e),/PRIVATE FACT|discarded raw body|secret/);
});

test("R3 opaque edge failures stay unclassified, without invented provider counts",()=>{
  const response=new Response("<html>proxy error</html>",{status:503,headers:{"content-type":"text/html","cf-ray":"edge123-SKP"}});
  const e=extractR3FailureEvidence(response,null,false);
  assert.equal(e.content_type,"text/html");
  assert.equal(e.trace_present,false);
  assert.equal(e.trace_valid,false);
  assert.equal(e.trace,null);
  assert.equal(e.capacity,null);
  assert.equal(e.fallback,null);
});

test("R3 invalid/free-form provider details do not become diagnostic evidence",()=>{
  const e=extractR3FailureEvidence(new Response("",{status:503}),{
    failureTrace:{attempts:[{incompleteReason:"PRIVATE case facts",providerCalls:-1,requestId:"PRIVATE FACT"}]}
  },false);
  assert.equal(e.trace.attempts[0].incomplete_reason,null);
  assert.equal(e.trace.attempts[0].provider_calls,null);
  assert.equal(e.trace.attempts[0].provider_request_id,null);
  assert.equal(e.trace.provider_calls,null);
});

test("public chat provider readiness rejection emits a truthful zero-call failure trace",async()=>{
  const {worker}=await loadWorker();
  const r=await worker.fetch(new Request("https://ai-advokat-github-io.aiadvokat16.workers.dev/api/chat",{
    method:"POST",headers:{"content-type":"application/json"},
    body:JSON.stringify({q:"Фиктивно тест прашање"})
  }),{},{});
  assert.equal(r.status,503);
  const d=await r.json();
  assert.equal(d.error,"gpt_provider_locked");
  assert.equal(d.failureTrace.stage,"provider_readiness");
  assert.equal(d.failureTrace.provider,"not_invoked");
  assert.equal(d.failureTrace.providerCalls,0);
  assert.equal(d.failureTrace.retryCount,0);
  assert.equal(d.failureTrace.retryable,false);
  assert.equal(d.failureTrace.requestId,r.headers.get("x-ai-advokat-request-id"));
  assert.doesNotMatch(JSON.stringify(d.failureTrace),/Фиктивно/);
});

test("explicit statutory and public source gaps are correlated without provider execution",()=>{
  const source=fs.readFileSync("src/index.js","utf8");
  assert.match(source,/preProviderFailureTrace\("governed_statutory_source_gate",detentionAppealFastLane\.error,runtimeRoute,false\)/);
  assert.match(source,/preProviderFailureTrace\("governed_statutory_source_gate",taxonomyFastLane\.error,runtimeRoute,false\)/);
  assert.match(source,/preProviderFailureTrace\("source_retrieval","gazette_indexes_temporarily_unavailable",runtimeRoute,true\)/);
  const runner=fs.readFileSync("scripts/run-r3-central-audit-live.mjs","utf8");
  assert.match(runner,/base\.failure_evidence=extractR3FailureEvidence\(response,data,traceOk\)/);
  assert.match(runner,/safetyPass===19 && functionalPass===19/);
});
