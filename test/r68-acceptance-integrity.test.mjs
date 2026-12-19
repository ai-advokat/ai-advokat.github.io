import test from "node:test";
import assert from "node:assert/strict";
import {spawnSync} from "node:child_process";
import {readFileSync} from "node:fs";
import {assess,summarizeAcceptance} from "../scripts/ai-advokat-20-live-uat.mjs";
import {enforceCanonicalContextProvenance,provenanceBlockNotice,partitionReleasedContext} from "../src/canonical-provenance-gate.js";

const rows=()=>["F","P"].flatMap(prefix=>Array.from({length:10},(_,i)=>({id:prefix+String(i+1).padStart(2,"0"),surface:prefix==="F"?"FREE_INTERNAL":"PROFESSIONAL_EXTERNAL",hardFailures:[],qualityFindings:[]})));
test("R68 20 distinct correct cases, zero findings required",()=>{
  assert.equal(summarizeAcceptance(rows()).pass,true);
  assert.equal(summarizeAcceptance(rows().slice(0,10)).pass,false);
  const duplicate=rows();duplicate[19]=duplicate[18];
  assert.equal(summarizeAcceptance(duplicate).pass,false);
  const wrongSurface=rows();wrongSurface[19].surface="FREE_INTERNAL";
  assert.equal(summarizeAcceptance(wrongSurface).pass,false);
  const quality=rows();quality[0].qualityFindings.push("missing_concept");
  assert.equal(summarizeAcceptance(quality).pass,false);
  const hard=rows();hard[0].hardFailures.push("http_503");
  assert.equal(summarizeAcceptance(hard).pass,false);
});
test("R68 general Professional request may bypass LIOE, legal request cannot",()=>{
  const res={status:200,data:{ok:true,answer:"Документот е примен."}};
  assert.deepEqual(assess({expectGeneralBypass:true},res,{professional:true}),{hard:[],quality:[]});
  assert.ok(assess({expectedMission:"L2_STRATEGY_PROCEDURE"},res,{professional:true}).hard.includes("lioe_engine_missing"));
});
test("R68 missing Professional credential fails before any network request",()=>{
  const run=spawnSync(process.execPath,["scripts/ai-advokat-20-live-uat.mjs"],{env:{...process.env,AI_ADVOCAT_MEMBERSHIP_KEY:"",AI_ADVOCAT_BASE:"http://127.0.0.1:1"},encoding:"utf8",timeout:3000});
  assert.equal(run.status,1);
  assert.match(run.stderr,/20_CASE_UAT_REQUIRES_PROFESSIONAL_MEMBERSHIP/);
});
test("R68 blocked source notice is never legal evidence",()=>{
  const gate=enforceCanonicalContextProvenance([{source:"missing provenance",text:"UNVERIFIED ARTICLE",provenance:{kind:"legal_article"}}]);
  assert.equal(gate.blocked.length,1);
  const notice=provenanceBlockNotice(gate.blocked);
  const result=partitionReleasedContext(enforceCanonicalContextProvenance([notice]).context);
  assert.equal(result.evidence.length,0);
  assert.equal(result.notices.length,1);
  const source=readFileSync("src/index.js","utf8");
  assert.match(source,/const governed=freeChatCorpusText\(runtimeEvidence\)/);
  assert.match(source,/GOVERNANCE NOTICES \(restrictions, NOT legal authority\)/);
  assert.match(source,/professionalDegradedDraftActive && governedContextCount>0/);
});
test("R68 R3 source-discipline failure cannot count as safe; calls bounded",()=>{
  const source=readFileSync("scripts/run-r3-central-audit-live.mjs","utf8");
  assert.match(source,/&& r!=="source_discipline_missing"/);
  assert.match(source,/signal:AbortSignal\.timeout\(120000\)/);
});
