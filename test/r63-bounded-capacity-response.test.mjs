import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {buildAgentPlan,runOpenAIOrchestrator} from "../src/agent-orchestrator.js";

const env={OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test",OPENAI_EXTERNAL_RESEARCH_TOOLS_ENABLED:"true"};
const q="Напиши краток професионален мејл.";
const plan=buildAgentPlan(q);

test("R6.3 compact contract is restricted to the explicitly bounded FREE capacity handoff",async()=>{
  const original=globalThis.fetch;
  const bodies=[];
  globalThis.fetch=async(_url,options)=>{
    bodies.push(JSON.parse(options.body));
    return new Response(JSON.stringify({status:"completed",output_text:"Test response.",usage:{input_tokens:10,output_tokens:5,total_tokens:15}}),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    for(const flags of [
      {capacityFallbackMode:true,boundedFreeCapacityResponse:true},
      {capacityFallbackMode:true,boundedFreeCapacityResponse:false},
      {capacityFallbackMode:false,boundedFreeCapacityResponse:true}
    ]){
      const result=await runOpenAIOrchestrator(env,{plan,input:q,maxOutputTokens:900,...flags});
      assert.equal(result.ok,true);
      assert.equal(result.providerCalls,1);
      assert.equal(result.humanGate,"output_not_authorized_for_autonomous_legal_reliance");
    }
    assert.equal(bodies.length,3);
    assert.match(bodies[0].instructions,/BOUNDED FREE CAPACITY RESPONSE/);
    assert.match(bodies[0].instructions,/Do not omit material source locators/);
    assert.match(bodies[0].instructions,/bounded working outline/);
    assert.match(bodies[0].instructions,/Do not claim that specialists/);
    for(const body of bodies){
      assert.equal(body.max_output_tokens,900);
      assert.equal(body.store,false);
      assert.equal(body.tools,undefined);
    }
    assert.equal(bodies[0].reasoning.effort,"low");
    assert.doesNotMatch(bodies[1].instructions,/BOUNDED FREE CAPACITY RESPONSE/);
    assert.doesNotMatch(bodies[2].instructions,/BOUNDED FREE CAPACITY RESPONSE/);
  }finally{globalThis.fetch=original;}
});

test("R6.3 incomplete content remains rejected; no automatic replay",async()=>{
  const original=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls++;return new Response(JSON.stringify({
    status:"incomplete",incomplete_details:{reason:"max_output_tokens"},output_text:"UNVERIFIED PARTIAL TEXT"
  }),{status:200,headers:{"content-type":"application/json"}});};
  try{
    const result=await runOpenAIOrchestrator(env,{plan,input:q,maxOutputTokens:900,capacityFallbackMode:true,boundedFreeCapacityResponse:true});
    assert.equal(calls,1);
    assert.equal(result.ok,false);
    assert.equal(result.error,"openai_incomplete_response");
    assert.equal(result.failureDetail,"max_output_tokens");
    assert.equal(Object.hasOwn(result,"text"),false);
  }finally{globalThis.fetch=original;}
});

test("R6.3 Worker enables compact contract only on the existing FREE handoff",()=>{
  const worker=fs.readFileSync("src/index.js","utf8");
  assert.match(worker,/capacityFallbackMode:freeCapacityHandoff!==null,\s*boundedFreeCapacityResponse:freeCapacityHandoff!==null/);
  assert.match(worker,/Math\.min\(isFormalLegalDraftRequest\(q\)\?1200:900,maxOutputTokens\)/);
  assert.match(worker,/if\(!result\.ok && membership\)/);
  assert.match(worker,/NOT_EXECUTED_CAPACITY_FALLBACK/);
});
