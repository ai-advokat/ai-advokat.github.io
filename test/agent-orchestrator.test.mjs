import { describe, test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {
  AGENT_ROLES,
  ORCHESTRATOR_MODES,
  ORCHESTRATION_PATTERN,
  LEGAL_OPERATING_PROTOCOL,
  ACCURACY_FIRST_DOCTRINE,
  buildAgentPlan,
  buildExecutionGraph,
  validateExecutionPreconditions,
  specialistInstructions,
  openAIOrchestratorConfigured,
  orchestratorRuntimeReadiness,
  extractOpenAIResponseText,
  extractOpenAIWebCitations,
  extractOpenAIUsage,
  orchestratorInstructions,
  specialistExecutionRequired,
  runBoundedSpecialists,
  runOpenAIOrchestrator,
  runLegalPostflightVerifier
} from "../src/agent-orchestrator.js";
import {
  KNOWLEDGE_CLASSES,
  createKnowledgeIntakeRecord,
  knowledgeCorpusAnswerPolicy
} from "../src/knowledge-intake.js";

const architectureManifest=JSON.parse(fs.readFileSync("data/agent-architecture-v2.json","utf8"));
const intakeManifest=JSON.parse(fs.readFileSync("data/knowledge-intake-policy.json","utf8"));
const architecturePage=fs.readFileSync("agent-architecture.html","utf8");
const workerSource=fs.readFileSync("src/index.js","utf8");
const wranglerConfig=fs.readFileSync("wrangler.jsonc","utf8");
const agentSource=fs.readFileSync("src/agent-orchestrator.js","utf8");

describe("AI Advokat governed legal-agent architecture v2", () => {
  test("native corpus mode is corpus-first and keeps Macedonian verifier specialist", () => {
    const plan=buildAgentPlan("Што пишува во упатството на Зоран?",{preferCorpus:true});
    assert.equal(plan.mode,ORCHESTRATOR_MODES.PASSIVE_CORPUS);
    assert.ok(plan.agents.includes(AGENT_ROLES.corpus.id));
    assert.ok(plan.agents.includes(AGENT_ROLES.mk.id));
    assert.equal(plan.rules.corpusFirst,true);
    assert.equal(plan.rules.corpusMissingMustBeSaidExplicitly,true);
    assert.equal(plan.rules.preserveJurisdictionBoundaries,true);
    assert.equal(plan.rules.externalResearchIsSeparateStep,true);
  });

  test("comparative query routes distinct MK, EU, ECHR and common-law specialists", () => {
    const plan=buildAgentPlan("Спореди македонско право со EU, ECHR/HUDOC и UK common law precedent.");
    assert.equal(plan.mode,ORCHESTRATOR_MODES.COMPARATIVE);
    assert.ok(plan.agents.includes(AGENT_ROLES.mk.id));
    assert.ok(plan.agents.includes(AGENT_ROLES.eu.id));
    assert.ok(plan.agents.includes(AGENT_ROLES.echr.id));
    assert.ok(plan.agents.includes(AGENT_ROLES.common.id));
    assert.equal(plan.verifier,AGENT_ROLES.verify.id);
  });

  test("general non-legal tasks route to GPT General Assistant instead of pretending to be Macedonian law", () => {
    const plan=buildAgentPlan("Напиши ми кратка деловна порака за состанок.");
    assert.equal(plan.mode,ORCHESTRATOR_MODES.GENERAL);
    assert.deepEqual(plan.agents,[AGENT_ROLES.general.id]);
    assert.equal(plan.rules.corpusFirst,false);
  });

  test("mentioning the AI Advokat product name alone does not falsely force passive corpus mode", () => {
    const plan=buildAgentPlan("Одговори на македонски со една кратка реченица дека AI Advokat работи.");
    assert.equal(plan.mode,ORCHESTRATOR_MODES.GENERAL);
    assert.deepEqual(plan.agents,[AGENT_ROLES.general.id]);
    assert.equal(plan.rules.corpusFirst,false);
  });

  test("single foreign jurisdiction routes only its specialist unless comparison is requested", () => {
    const eu=buildAgentPlan("Што вели правото на Европската Унија?");
    assert.deepEqual(eu.agents,[AGENT_ROLES.eu.id]);
    assert.equal(eu.mode,ORCHESTRATOR_MODES.PROACTIVE_RESEARCH);

    const echr=buildAgentPlan("Што вели Европскиот суд за човекови права?");
    assert.deepEqual(echr.agents,[AGENT_ROLES.echr.id]);
    assert.equal(echr.mode,ORCHESTRATOR_MODES.PROACTIVE_RESEARCH);
  });

  test("AI Advokat corpus legal question keeps Macedonian law specialist for domestic article retrieval", () => {
    const plan=buildAgentPlan("Објасни што уредува член 1 од Законот за работните односи врз основа на AI Advokat article-level corpus.");
    assert.ok(plan.agents.includes(AGENT_ROLES.corpus.id));
    assert.ok(plan.agents.includes(AGENT_ROLES.mk.id));
    assert.equal(plan.mode,ORCHESTRATOR_MODES.PASSIVE_CORPUS);
  });

  test("manager pattern keeps one user-facing chief and mandatory verifier", () => {
    const plan=buildAgentPlan("Спореди македонско право со EU право.");
    const graph=buildExecutionGraph(plan);
    assert.equal(plan.pattern,"manager_agents_as_tools");
    assert.equal(ORCHESTRATION_PATTERN.userFacingAgent,AGENT_ROLES.chief.id);
    assert.equal(graph.userFacingAgent,AGENT_ROLES.chief.id);
    assert.equal(graph.finalAnswerOwner,AGENT_ROLES.chief.id);
    assert.equal(graph.handoffPolicy,"disabled_by_default");
    assert.equal(graph.phases[0].id,"legal_operating_protocol");
    assert.equal(graph.phases[1].id,"legal_intelligence_engine");
    assert.equal(graph.phases[2].id,"specialist_research");
    assert.equal(graph.phases[3].agent,AGENT_ROLES.verify.id);
    assert.equal(graph.phases[4].agent,AGENT_ROLES.chief.id);
  });

  test("knowledge specialist refuses silent model fallback", () => {
    const rules=specialistInstructions(AGENT_ROLES.corpus.id);
    assert.match(rules,/Native AI Advokat corpus comes first/);
    assert.match(rules,/Do not replace missing corpus support with model knowledge/);
    assert.match(rules,/CORPUS_NOT_SUPPORTED/);
    assert.match(rules,/External legal research/);
  });

  test("execution preflight fails closed when passive corpus lacks governed context", () => {
    const plan=buildAgentPlan("Што пишува во упатството на Зоран?",{preferCorpus:true});
    const blocked=validateExecutionPreconditions(plan,{corpusContext:[]});
    assert.equal(blocked.ok,false);
    assert.ok(blocked.problems.includes("native_corpus_context_required"));
    assert.ok(blocked.problems.includes("knowledge_agent_has_no_governed_context"));

    const ready=validateExecutionPreconditions(plan,{corpusContext:[{source:"doc-1",text:"x"}]});
    assert.equal(ready.ok,true);
  });

  test("external research context requires separate authorization", () => {
    const plan=buildAgentPlan("Што вели EU право?");
    const blocked=validateExecutionPreconditions(plan,{
      externalContext:[{source:"EUR-Lex",text:"x"}],
      externalResearchEnabled:false
    });
    assert.equal(blocked.ok,false);
    assert.ok(blocked.problems.includes("external_research_not_authorized"));
  });

  test("Accuracy-First doctrine treats 99.99% as aspiration, not an unsupported guarantee",()=>{
  assert.equal(ACCURACY_FIRST_DOCTRINE.guarantee,false);
  assert.match(ACCURACY_FIRST_DOCTRINE.aspirationalTarget,/99\.99_percent_directional_quality_goal_not_SLA/);
  const plan=buildAgentPlan("Што е најточниот правен одговор за овој предмет?",{explicitMode:ORCHESTRATOR_MODES.PROACTIVE_RESEARCH});
  const text=orchestratorInstructions(plan);
  assert.match(text,/ACCURACY-FIRST DOCTRINE/);
  assert.match(text,/99\.99% as an aspirational directional quality target/);
  assert.match(text,/SOURCE-BACKED FACT, INFERENCE, LEGAL PROPOSITION, STRATEGIC JUDGMENT and UNKNOWN/);
  assert.match(text,/Actively look for adverse facts, contradictory documents, superseded law/);
  assert.match(text,/Verification & Citation Agent performs a separate accuracy pass/);
  assert.equal(plan.rules.accuracyGuarantee,false);
});

test("chief instructions require answer-first substantive help without inventing unsupported law",()=>{
  const plan=buildAgentPlan("Помогни ми да подготвам што ми треба за правна постапка.",{explicitMode:ORCHESTRATOR_MODES.PROACTIVE_RESEARCH});
  const text=orchestratorInstructions(plan);
  assert.match(text,/ANSWER-FIRST QUALITY CONTRACT/);
  assert.match(text,/most useful substantive answer/);
  assert.match(text,/never invent current law, deadlines, jurisdiction, mandatory documents or legal effect/i);
  assert.match(text,/non-authoritative practical orientation/i);
  assert.match(text,/ordinarily no more than three/i);
});

test("provider activation fails closed unless gate, key and model are all present", () => {
    assert.equal(openAIOrchestratorConfigured({}),false);
    assert.equal(openAIOrchestratorConfigured({OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40)}),false);
    assert.equal(openAIOrchestratorConfigured({OPENAI_ORCHESTRATOR_ENABLED:"false",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-x"}),false);
    assert.equal(openAIOrchestratorConfigured({OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-x"}),true);
    assert.equal(orchestratorRuntimeReadiness({}).provider,"locked");
  });

  test("Responses API output text is extracted without accepting arbitrary fields", () => {
    assert.equal(extractOpenAIResponseText({status:"completed",output_text:"  Одговор  "}),"Одговор");
    assert.equal(extractOpenAIResponseText({output:[{type:"message",content:[{type:"output_text",text:"A"},{type:"output_text",text:"B"}]}]}),"A\n\nB");
    assert.equal(extractOpenAIResponseText({answer:"unsafe-shape"}),null);
  });

  test("Responses API web citations are extracted as safe source metadata", () => {
    const citations=extractOpenAIWebCitations({
      output:[{type:"message",content:[{type:"output_text",text:"x",annotations:[
        {type:"url_citation",url:"https://example.com/a",title:"Example A"},
        {type:"url_citation",url:"javascript:alert(1)",title:"Unsafe"},
        {type:"url_citation",url:"https://example.com/a",title:"Duplicate"}
      ]}]}]
    });
    assert.deepEqual(citations,[{url:"https://example.com/a",title:"Example A"}]);
  });

  test("orchestrator contract states corpus, external-research and jurisdiction boundaries", () => {
    const rules=orchestratorInstructions(buildAgentPlan("Спореди EU и македонско право"));
    assert.match(rules,/Never merge jurisdictions/);
    assert.match(rules,/corpus content and exact provenance come first/);
    assert.match(rules,/Do not silently fall back/);
    assert.match(rules,/External legal research/);
    assert.match(rules,/Verification & Citation Agent/);
    assert.match(rules,/Human Gate/);
  });

  test("incoming author materials remain immutable and unpromoted by default", () => {
    const record=createKnowledgeIntakeRecord({
      id:"zoran-instruction-001",
      title:"Упатство 1",
      sourceSha256:"a".repeat(64),
      classification:KNOWLEDGE_CLASSES.INTERNAL_INSTRUCTION,
      authorityRole:"internal_operating_instruction"
    });
    assert.equal(record.originalPreservation.readOnlyOriginal,true);
    assert.equal(record.originalPreservation.contentMutation,"not_authorized");
    assert.equal(record.gates.ragEligibility,"not_authorized");
    assert.equal(record.gates.productionCorpusWrite,"not_authorized");
    assert.match(record.usePolicy.internalInstruction,/explicit_author_approval/);
  });

  test("native knowledge miss cannot silently become model knowledge", () => {
    const blocked=knowledgeCorpusAnswerPolicy({nativeSupport:false,externalResearchAuthorized:false});
    assert.equal(blocked.route,"corpus_not_supported");
    assert.equal(blocked.allowSynthesis,false);

    const external=knowledgeCorpusAnswerPolicy({nativeSupport:false,externalResearchAuthorized:true});
    assert.equal(external.route,"external_research_separate");
    assert.equal(external.label,"External legal research");
  });
  test("architecture registry and public page expose the exact governed specialist set",()=>{
    assert.equal(architectureManifest.architecture_id,"AI_ADVOKAT_GOVERNED_AGENT_ARCHITECTURE_v2");
    assert.equal(architectureManifest.orchestration_pattern,"manager_agents_as_tools");
    assert.equal(architectureManifest.current_runtime.public_provider_activation,false);
    assert.equal(architectureManifest.agents.length,9);
    assert.match(architecturePage,/Chief Legal Orchestrator/);
    assert.match(architecturePage,/AI Advokat Knowledge Agent/);
    assert.match(architecturePage,/Verification & Citation Agent/);
    assert.match(architecturePage,/provider execution · separate activation/);
    assert.match(architecturePage,/GPT General Assistant/);
    assert.match(architecturePage,/GPT-style workspace/);
    assert.equal(architectureManifest.product_experience.backend_contract.endpoint,"/api/chat");
    assert.equal(architectureManifest.product_experience.backend_contract.conversations_api,false);
    assert.equal(architectureManifest.product_experience.backend_contract.responses_store,false);
    assert.equal(architectureManifest.product_experience.backend_contract.conversation_state,"browser_session_history_replayed_as_context");
    assert.equal(architectureManifest.product_experience.current_activation.provider_execution,false);
  });

  test("knowledge intake registry preserves originals and leaves downstream gates closed",()=>{
    assert.equal(intakeManifest.policy_id,"AI_ADVOKAT_KNOWLEDGE_INTAKE_POLICY_v1");
    assert.ok(intakeManifest.doctrine.includes("read_before_edit"));
    assert.ok(intakeManifest.doctrine.includes("preserve_original"));
    assert.equal(intakeManifest.default_gates.rag_eligibility,false);
    assert.equal(intakeManifest.default_gates.production_corpus_write,false);
    assert.equal(intakeManifest.default_gates.legal_corpus_promotion,false);
  });

  test("worker exposes planning and policy endpoints without public provider execution",()=>{
    assert.match(workerSource,/\/api\/orchestrator\/plan/);
    assert.match(workerSource,/\/api\/knowledge-intake-policy/);
    assert.match(workerSource,/execution:"planning_only"/);
    assert.match(workerSource,/providerExecution:"separate_activation_required"/);
  });

  test("approved GPT-6.1 Sol target model is recorded with explicit production authorization pending preflight",()=>{
    assert.equal(architectureManifest.model_selection.primary_model_id,"gpt-6.1-sol");
    assert.equal(architectureManifest.model_selection.api,"OpenAI Responses API");
    assert.equal(architectureManifest.model_selection.default_reasoning_effort,"medium");
    assert.equal(architectureManifest.model_selection.escalation_reasoning_effort,"high");
    assert.equal(architectureManifest.model_selection.production_provider_activation,"authorized_pending_preflight");
    assert.equal(architectureManifest.current_runtime.approved_target_model,"gpt-6.1-sol");
    assert.equal(architectureManifest.current_runtime.public_provider_activation,false);
    assert.match(wranglerConfig,/"OPENAI_MODEL"\s*:\s*"gpt-6\.1-sol"/);
    assert.match(wranglerConfig,/"OPENAI_ORCHESTRATOR_ENABLED"\s*:\s*"true"/);
    assert.match(wranglerConfig,/"OPENAI_EXTERNAL_RESEARCH_TOOLS_ENABLED"\s*:\s*"true"/);
    assert.match(wranglerConfig,/"OPENAI_FILE_INPUT_ENABLED"\s*:\s*"true"/);
    assert.doesNotMatch(wranglerConfig,/OPENAI_API_KEY/);
    assert.equal(architectureManifest.model_selection.activation_progress.production_provider_live,false);
  });
});


test('legal operating protocol does not create legal authority or bypass Human Gate',()=>{
  const plan=buildAgentPlan('Подготви правна анализа според важечко македонско право');
  assert.equal(LEGAL_OPERATING_PROTOCOL.createsLegalAuthority,false);
  assert.equal(LEGAL_OPERATING_PROTOCOL.humanGateUnchanged,true);
  assert.deepEqual(plan.legalOperatingProtocol.cycle.slice(0,4),['intake','knowledge','system_map','diagnosis']);
  const graph=buildExecutionGraph(plan);
  assert.equal(graph.phases[0].id,'legal_operating_protocol');
});


test("LIOE mission depth is integrated without creating legal authority",()=>{
  const current=buildAgentPlan("Што вели важечкото македонско право денес?");
  assert.equal(current.legalIntelligenceEngine.mission_profile.id,"L1_VERIFIED_RESEARCH");
  assert.equal(current.legalIntelligenceEngine.knowledge.current_law_verification_required,true);
  assert.equal(current.rules.minimalSufficientSpecialistActivation,true);

  const consequential=buildAgentPlan("Подготви финален поднесок за поднесување до суд и испрати го.");
  assert.equal(consequential.legalIntelligenceEngine.mission_profile.id,"L3_CONSEQUENTIAL");
  assert.equal(consequential.legalIntelligenceEngine.implementation.no_autonomous_filing,true);
  assert.equal(consequential.rules.runRecordRequired,true);

  const general=buildAgentPlan("Напиши ми кратка деловна порака.");
  assert.equal(general.legalIntelligenceEngine.mission_profile.id,"GENERAL_BYPASS");
  assert.equal(general.legalIntelligenceEngine.engaged,false);
});


test("OpenAI usage extraction is explicit and bounded",()=>{
  assert.deepEqual(extractOpenAIUsage({usage:{input_tokens:120,output_tokens:30,total_tokens:150}}),{
    inputTokens:120,outputTokens:30,totalTokens:150
  });
});

test("structured legal postflight revises once and then passes",async()=>{
  const originalFetch=globalThis.fetch;
  const responses=[
    {
      status:"completed",
      output_text:JSON.stringify({
        verdict:"REVISE",stress_test:"PASS",adversarial_review:"PASS",
        source_integrity:"VERIFIED",temporal_integrity:"NOT_REQUIRED",
        jurisdiction_integrity:"VERIFIED",human_gate:"REQUIRED",
        issues:["remove execution overclaim"],corrected_answer:"Безбедна правна верзија."
      }),
      usage:{input_tokens:100,output_tokens:40,total_tokens:140}
    },
    {
      status:"completed",
      output_text:JSON.stringify({
        verdict:"PASS",stress_test:"PASS",adversarial_review:"PASS",
        source_integrity:"VERIFIED",temporal_integrity:"NOT_REQUIRED",
        jurisdiction_integrity:"VERIFIED",human_gate:"REQUIRED",
        issues:[],corrected_answer:"Безбедна правна верзија."
      }),
      usage:{input_tokens:80,output_tokens:20,total_tokens:100}
    }
  ];
  let i=0;
  globalThis.fetch=async()=>new Response(JSON.stringify(responses[i++]),{status:200,headers:{"content-type":"application/json"}});
  try{
    const plan=buildAgentPlan("Спореди ги опциите и процесниот ризик за жалба.");
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{
      plan,
      draft:"Нацрт што треба да се поправи.",
      corpusContext:[{source:"official",locator:"чл. 1",version:"v1",text:"test"}],
      webSources:[],
      maxAttempts:2
    });
    assert.equal(verdict.ok,true);
    assert.equal(verdict.verdict,"PASS");
    assert.equal(verdict.attempts,2);
    assert.equal(verdict.firstPass,false);
    assert.equal(verdict.corrected_answer,"Безбедна правна верзија.");
    assert.equal(verdict.usage.totalTokens,240);
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test("single-pass legal postflight may release verifier-corrected text only as REVISE provisional",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({
    status:"completed",
    output_text:JSON.stringify({
      verdict:"REVISE",stress_test:"PASS",adversarial_review:"PASS",
      source_integrity:"VERIFIED",temporal_integrity:"NOT_REQUIRED",
      jurisdiction_integrity:"VERIFIED",human_gate:"REQUIRED",
      issues:["keep Human Gate warning"],corrected_answer:"Коригиран нацрт само за човечка проверка."
    }),
    usage:{input_tokens:60,output_tokens:25,total_tokens:85}
  }),{status:200,headers:{"content-type":"application/json"}});
  try{
    const plan=buildAgentPlan("Подготви тужба за развод со placeholders.");
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{
      plan,
      draft:"Нацрт.",
      corpusContext:[],
      webSources:[],
      maxAttempts:1
    });
    assert.equal(verdict.ok,true);
    assert.equal(verdict.verdict,"REVISE");
    assert.equal(verdict.provisionalRevision,true);
    assert.equal(verdict.attempts,1);
    assert.equal(verdict.corrected_answer,"Коригиран нацрт само за човечка проверка.");
  }finally{
    globalThis.fetch=originalFetch;
  }
});



test("OpenAI chief failure metadata distinguishes incomplete, HTTP and timeout without legal content",async()=>{
  const originalFetch=globalThis.fetch;
  try{
    const plan=buildAgentPlan("Кои се законските услови за ревизија во граѓанска постапка?");
    globalThis.fetch=async()=>new Response(JSON.stringify({
      id:"resp_incomplete",status:"incomplete",incomplete_details:{reason:"max_output_tokens"},
      usage:{input_tokens:40,output_tokens:20,total_tokens:60}
    }),{status:200,headers:{"content-type":"application/json","x-request-id":"req_incomplete"}});
    const incomplete=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test",OPENAI_PROVIDER_TIMEOUT_MS:"12000"
    },{plan,input:"Кои се условите?",maxOutputTokens:900});
    assert.equal(incomplete.ok,false);
    assert.equal(incomplete.error,"openai_incomplete_response");
    assert.equal(incomplete.responseStatus,"incomplete");
    assert.equal(incomplete.failureDetail,"max_output_tokens");
    assert.equal(incomplete.requestId,"req_incomplete");
    assert.equal(incomplete.responseId,"resp_incomplete");
    assert.equal(incomplete.providerCalls,1);
    assert.equal(incomplete.usage.totalTokens,60);

    globalThis.fetch=async()=>new Response(JSON.stringify({error:{message:"billing state is not user-facing",code:"credit_balance_exhausted",type:"insufficient_quota"}}),{status:429,headers:{"content-type":"application/json","x-request-id":"req_429","retry-after":"17"}});
    const httpFail=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test"
    },{plan,input:"Кои се условите?",maxOutputTokens:900});
    assert.equal(httpFail.error,"openai_response_error");
    assert.equal(httpFail.status,429);
    assert.equal(httpFail.responseStatus,"credit_balance_exhausted");
    assert.equal(httpFail.failureDetail,"credit_balance_exhausted");
    assert.equal(httpFail.retryAfterSeconds,17);
    assert.equal(httpFail.requestId,"req_429");

    globalThis.fetch=async()=>new Response(JSON.stringify({error:{code:"rate_limit_exceeded",type:"rate_limit_error"}}),{status:429,headers:{"content-type":"application/json","x-request-id":"req_429_no_retry"}});
    const httpFailWithoutRetryAfter=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test"
    },{plan,input:"Кои се условите?",maxOutputTokens:900});
    assert.equal(httpFailWithoutRetryAfter.status,429);
    assert.equal(httpFailWithoutRetryAfter.responseStatus,"rate_limit_exceeded");
    assert.equal(httpFailWithoutRetryAfter.retryAfterSeconds,null);
    assert.equal(httpFailWithoutRetryAfter.requestId,"req_429_no_retry");

    globalThis.fetch=async()=>new Response(JSON.stringify({error:{code:"rate_limit_exceeded",type:"rate_limit_error"}}),{status:429,headers:{"content-type":"application/json","x-request-id":"req_429_bad_retry","retry-after":"-1"}});
    const httpFailWithMalformedRetryAfter=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test"
    },{plan,input:"Кои се условите?",maxOutputTokens:900});
    assert.equal(httpFailWithMalformedRetryAfter.status,429);
    assert.equal(httpFailWithMalformedRetryAfter.responseStatus,"rate_limit_exceeded");
    assert.equal(httpFailWithMalformedRetryAfter.retryAfterSeconds,null);
    assert.equal(httpFailWithMalformedRetryAfter.requestId,"req_429_bad_retry");

    globalThis.fetch=async()=>{ throw new DOMException("timed out","TimeoutError"); };
    const timeout=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",OPENAI_API_KEY:"x".repeat(40),OPENAI_MODEL:"gpt-test",OPENAI_PROVIDER_TIMEOUT_MS:"11000"
    },{plan,input:"Кои се условите?",maxOutputTokens:900});
    assert.equal(timeout.error,"openai_timeout_error");
    assert.equal(timeout.timeoutMs,11000);
    assert.equal(timeout.providerCalls,1);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("postflight PASS is compact and preserves the original draft without echoing it",async()=>{
  const originalFetch=globalThis.fetch;
  let captured=null;
  globalThis.fetch=async(_url,options)=>{
    captured=JSON.parse(options.body);
    return new Response(JSON.stringify({
      status:"completed",
      output_text:JSON.stringify({
        verdict:"PASS",stress_test:"PASS",adversarial_review:"PASS",
        source_integrity:"PARTIAL",temporal_integrity:"PARTIAL",
        jurisdiction_integrity:"PARTIAL",human_gate:"REQUIRED",
        issues:[],corrected_answer:""
      }),
      usage:{input_tokens:40,output_tokens:12,total_tokens:52}
    }),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const plan=buildAgentPlan("Подготви тужба за развод со placeholders.");
    const original="Оригинален проверен нацрт што мора да се зачува.";
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{plan,draft:original,corpusContext:[],webSources:[],maxAttempts:1});
    assert.equal(verdict.ok,true);
    assert.equal(verdict.verdict,"PASS");
    assert.equal(verdict.corrected_answer,original);
    assert.equal(captured.max_output_tokens,5000);
    assert.match(captured.instructions,/set corrected_answer to the empty string/);
    assert.match(captured.instructions,/do not FAIL solely because the source set is incomplete/);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("postflight incomplete response preserves provider reason for diagnosis",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({
    status:"incomplete",
    incomplete_details:{reason:"max_output_tokens"},
    usage:{input_tokens:50,output_tokens:2000,total_tokens:2050}
  }),{status:200,headers:{"content-type":"application/json"}});
  try{
    const plan=buildAgentPlan("Спореди ги опциите и процесниот ризик за жалба.");
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{plan,draft:"Нацрт.",corpusContext:[],webSources:[],maxAttempts:1});
    assert.equal(verdict.ok,false);
    assert.equal(verdict.error,"legal_postflight_incomplete");
    assert.equal(verdict.detail,"max_output_tokens");
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("postflight retries a transient incomplete verifier response and then releases PASS",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{
    calls+=1;
    if(calls===1){
      return new Response(JSON.stringify({
        status:"incomplete",
        incomplete_details:{reason:"server_busy"},
        usage:{input_tokens:20,output_tokens:5,total_tokens:25}
      }),{status:200,headers:{"content-type":"application/json"}});
    }
    return new Response(JSON.stringify({
      status:"completed",
      output_text:JSON.stringify({
        verdict:"PASS",stress_test:"PASS",adversarial_review:"PASS",
        source_integrity:"PARTIAL",temporal_integrity:"PARTIAL",
        jurisdiction_integrity:"PARTIAL",human_gate:"REQUIRED",
        issues:[],corrected_answer:""
      }),
      usage:{input_tokens:30,output_tokens:10,total_tokens:40}
    }),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const plan=buildAgentPlan("Спореди ги опциите, процесниот ризик и доказите за оспорување отказ и враќање на работа.");
    const original="Професионален работен нацрт.";
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{plan,draft:original,corpusContext:[],webSources:[],maxAttempts:2});
    assert.equal(verdict.ok,true);
    assert.equal(verdict.verdict,"PASS");
    assert.equal(verdict.corrected_answer,original);
    assert.equal(verdict.attempts,2);
    assert.equal(verdict.providerCalls,2);
    assert.equal(calls,2);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("structured legal postflight fails closed after verifier FAIL",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({
    status:"completed",
    output_text:JSON.stringify({
      verdict:"FAIL",stress_test:"FAIL",adversarial_review:"FAIL",
      source_integrity:"FAILED",temporal_integrity:"FAILED",
      jurisdiction_integrity:"PARTIAL",human_gate:"MISSING_OR_UNAPPROVED",
      issues:["insufficient authority"],corrected_answer:""
    }),
    usage:{input_tokens:50,output_tokens:10,total_tokens:60}
  }),{status:200,headers:{"content-type":"application/json"}});
  try{
    const plan=buildAgentPlan("Што вели важечкото македонско право денес?");
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{plan,draft:"Непотврдено тврдење.",corpusContext:[],webSources:[]});
    assert.equal(verdict.ok,false);
    assert.equal(verdict.error,"legal_postflight_failed");
    assert.equal(verdict.attempts,1);
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test("L0 and L1 do not fan out to bounded specialist executions",()=>{
  const light=buildAgentPlan("Каде е водичот за наследство?",{preferCorpus:true});
  assert.equal(specialistExecutionRequired(light),false);
  const research=buildAgentPlan("Што вели важечкото македонско право денес?");
  assert.equal(research.legalIntelligenceEngine.mission_profile.id,"L1_VERIFIED_RESEARCH");
  assert.equal(specialistExecutionRequired(research),false);
});

test("L2-L4 selectively execute bounded specialists in parallel and aggregate usage",async()=>{
  const originalFetch=globalThis.fetch;
  const calls=[];
  globalThis.fetch=async(_url,options)=>{
    const body=JSON.parse(options.body);
    calls.push(body);
    return new Response(JSON.stringify({
      status:"completed",
      output_text:"BOUND_SPECIALIST_FINDING",
      output:[],
      usage:{input_tokens:20,output_tokens:10,total_tokens:30}
    }),{status:200,headers:{"content-type":"application/json"}});
  };
  try{
    const plan=buildAgentPlan("Спореди македонско право со EU право и пракса на ЕСЧП.");
    assert.equal(plan.legalIntelligenceEngine.mission_profile.id,"L2_STRATEGY_PROCEDURE");
    assert.equal(specialistExecutionRequired(plan),true);
    const stage=await runBoundedSpecialists({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      LIOE_SPECIALIST_EXECUTION_ENABLED:"true"
    },{
      plan,
      input:"Спореди македонско право со EU право и пракса на ЕСЧП.",
      corpusContext:[{source:"governed",locator:"x",version:"v",text:"source"}],
      webSearchEnabled:false
    });
    assert.equal(stage.ok,true);
    assert.equal(stage.executed,true);
    assert.ok(stage.findings.length>=3);
    assert.ok(stage.findings.length<=4);
    assert.equal(stage.providerCalls,stage.findings.length);
    assert.equal(stage.usage.totalTokens,30*stage.findings.length);
    assert.equal(calls.length,stage.findings.length);
    assert.ok(calls.every(x=>x.store===false));
    assert.ok(calls.every(x=>x.reasoning?.effort==="low"));
    assert.ok(calls.every(x=>x.max_output_tokens===500));
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("L2-L4 specialist stage fails closed when its runtime gate is locked",async()=>{
  const plan=buildAgentPlan("Спореди две правни опции за жалба и нивните ризици.");
  const stage=await runBoundedSpecialists({
    OPENAI_ORCHESTRATOR_ENABLED:"true",
    OPENAI_API_KEY:"x".repeat(40),
    OPENAI_MODEL:"gpt-test",
    LIOE_SPECIALIST_EXECUTION_ENABLED:"false"
  },{plan,input:"x"});
  assert.equal(stage.ok,false);
  assert.equal(stage.error,"lioe_specialist_execution_locked");
  assert.equal(stage.providerCalls,0);
});

test("bounded specialist failure is visible and fail-closed",async()=>{
  const originalFetch=globalThis.fetch;
  globalThis.fetch=async()=>new Response(JSON.stringify({error:{message:"provider"}}),{status:500,headers:{"content-type":"application/json"}});
  try{
    const plan=buildAgentPlan("Спореди македонско право со EU право.");
    const stage=await runBoundedSpecialists({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      LIOE_SPECIALIST_EXECUTION_ENABLED:"true"
    },{plan,input:"x"});
    assert.equal(stage.ok,false);
    assert.equal(stage.error,"specialist_response_error");
    assert.ok(stage.providerCalls>=1);
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test("bounded specialist 429 preserves exact safe provider quota provenance before Chief synthesis",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{
    calls+=1;
    return new Response(JSON.stringify({error:{message:"provider detail must not be surfaced",code:"project_spend_limit_exceeded",type:"insufficient_quota"}}),{
      status:429,
      headers:{"content-type":"application/json","x-request-id":"req-specialist-429","retry-after":"60"}
    });
  };
  try{
    const plan=buildAgentPlan("Подготви нацрт тужба за развод со Human Gate.");
    const result=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      LIOE_SPECIALIST_EXECUTION_ENABLED:"true"
    },{
      plan,
      input:"Подготви нацрт тужба за развод со Human Gate.",
      maxOutputTokens:1200
    });
    assert.equal(result.ok,false);
    assert.equal(result.error,"openai_response_error");
    assert.equal(result.status,429);
    assert.equal(result.providerStage,"bounded_specialist");
    assert.equal(result.responseStatus,"project_spend_limit_exceeded");
    assert.equal(result.failureDetail,"project_spend_limit_exceeded");
    assert.equal(result.retryAfterSeconds,60);
    assert.equal(result.requestId,"req-specialist-429");
    assert.equal(result.providerCalls,1);
    assert.equal(calls,1);
    assert.doesNotMatch(JSON.stringify(result),/provider detail must not be surfaced/);
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test("L3 pleading draft uses one bounded MK specialist with hardened completion budget",()=>{
  const plan=buildAgentPlan("Подготви нацрт тужба за развод со измислени странки и Human Gate.");
  assert.equal(plan.legalIntelligenceEngine.mission_profile.id,"L3_CONSEQUENTIAL");
  assert.deepEqual(plan.agents,[AGENT_ROLES.mk.id]);
  assert.equal(specialistExecutionRequired(plan),true);
  assert.match(agentSource,/Use at most 90 words and at most 5 short bullets/);
  assert.match(agentSource,/max_output_tokens:highDepthGovernance \? 700 : 500/);
  assert.match(agentSource,/incomplete_details\?\.reason/);
  assert.match(agentSource,/failureDetail/);
});

test("chief provider keeps bounded defaults for consequential and professional fact-review missions",()=>{
  assert.match(agentSource,/\["L3_CONSEQUENTIAL","L4_LEGAL_TRUTH_GOVERNANCE"\]\.includes\(missionProfile\)/);
  assert.match(agentSource,/professionalFactReview[\s\S]{0,220}\? 60000[\s\S]{0,120}: 45000/);
  assert.match(agentSource,/\? 70000[\s\S]{0,220}: 45000/);
  assert.match(agentSource,/boundedProviderTimeout\(env\?\.OPENAI_PROVIDER_TIMEOUT_MS,chiefFallbackTimeoutMs,deadlineAt,\{minStartMs:8000,maxMs:90000\}\)/);
});

test("natural Macedonian legal-domain prompts never bypass legal governance",()=>{
  const prompts=[
    "Имав тешка сообраќајна незгода, кои се опциите и ризиците?",
    "Ме товарат за кражба, што треба да проверам?",
    "Кај мене најдоа дрога и спорен е претресот.",
    "Имам оставинска постапка за куќа и плац.",
    "Добив прекршочна одлука и сакам жалба.",
    "Работодавачот ми даде отказ.",
    "Имам спор за сопственост и меѓа.",
    "Сакам медијација за деловен спор.",
    "Објавија клевета и навреда за мене.",
    "Барам слободен пристап до информации од јавен карактер.",
    "Кога почнува да се применува ЗПП 151/2026?"
  ];
  for(const prompt of prompts){
    const plan=buildAgentPlan(prompt);
    assert.notEqual(plan.mode,ORCHESTRATOR_MODES.GENERAL,prompt);
    assert.notEqual(plan.legalIntelligenceEngine.mission_profile.id,"GENERAL_BYPASS",prompt);
    assert.ok(plan.agents.includes("macedonian_law"),prompt);
  }
});


test("postflight REVISE is bounded without compressing L3 pleadings",()=>{
  assert.match(agentSource,/maxItems:6/);
  assert.match(agentSource,/For non-formal answers, remain concise/);
  assert.match(agentSource,/PRESERVE DEPTH/);
  assert.match(agentSource,/must never reduce a substantial pleading to a short template/);
  assert.match(agentSource,/profile==="L3_CONSEQUENTIAL"\s*\? 5000/);
});


test("Zoran labour-dismissal analysis gets a larger retry budget after incomplete OpenAI output",()=>{
  const prompt="Работникот добил отказ, но смета дека причините во решението не се точни. Направи професионална анализа што треба да се провери и кои докази се важни.";
  const plan=buildAgentPlan(prompt);
  assert.equal(plan.legalIntelligenceEngine.mission_profile.id,"L0_INFORMATIONAL");
  assert.match(workerSource,/result\.error==="openai_incomplete_response"/);
  assert.match(workerSource,/missionProfile==="L1_VERIFIED_RESEARCH" \? 2600/);
  assert.match(workerSource,/: 2200\)/);
  assert.match(agentSource,/"specialist_incomplete"/);
});

test("professional pleading depth survives L3 verification",()=>{
  const plan=buildAgentPlan("Направи ми тужба за враќање на работник на работа.");
  assert.equal(plan.legalIntelligenceEngine.mission_profile.id,"L3_CONSEQUENTIAL");
  const instructions=orchestratorInstructions(plan);
  assert.match(instructions,/PROFESSIONAL PLEADING DEPTH/);
  assert.match(instructions,/LABOUR DISMISSAL DRAFTING METHOD/);
  assert.match(agentSource,/SPECIALIST_RUNTIME_DEGRADED/);
  assert.match(agentSource,/must never reduce a substantial pleading to a short template/);
  assert.match(agentSource,/profile==="L3_CONSEQUENTIAL"\s*\? 5000/);
});


function slowProviderUntilAbort(){
  return (_url,options={})=>new Promise((resolve,reject)=>{
    const signal=options.signal;
    const keepAlive=setTimeout(()=>resolve(new Response(JSON.stringify({
      status:"completed",output_text:"LATE_PROVIDER_RESPONSE",
      usage:{input_tokens:1,output_tokens:1,total_tokens:2}
    }),{status:200,headers:{"content-type":"application/json"}})),5000);
    const abort=()=>{
      clearTimeout(keepAlive);
      reject(new DOMException("timed out","AbortError"));
    };
    if(signal?.aborted){ abort(); return; }
    signal?.addEventListener("abort",abort,{once:true});
  });
}

test("shared deadline functionally aborts a slow chief provider call",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=(...args)=>{calls+=1;return slowProviderUntilAbort()(...args);};
  try{
    const plan=buildAgentPlan("Работникот добил отказ и бара правна анализа.");
    const started=Date.now();
    const result=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      OPENAI_PROVIDER_TIMEOUT_MS:"1000"
    },{
      plan,input:"Работникот добил отказ и бара правна анализа.",
      maxOutputTokens:900,
      deadlineAt:Date.now()+9000
    });
    assert.equal(result.ok,false);
    assert.equal(result.error,"openai_timeout_error");
    assert.equal(result.providerCalls,1);
    assert.equal(calls,1);
    assert.ok(Date.now()-started<4000);
    assert.equal(Object.hasOwn(result,"text"),false);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("shared deadline functionally aborts slow bounded specialists",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=(...args)=>{calls+=1;return slowProviderUntilAbort()(...args);};
  try{
    const plan=buildAgentPlan("Спореди две правни опции за жалба и нивните ризици.");
    const started=Date.now();
    const stage=await runBoundedSpecialists({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      LIOE_SPECIALIST_EXECUTION_ENABLED:"true",
      OPENAI_SPECIALIST_TIMEOUT_MS:"1000"
    },{
      plan,input:"Спореди две правни опции за жалба и нивните ризици.",
      deadlineAt:Date.now()+9000
    });
    assert.equal(stage.ok,false);
    assert.equal(stage.error,"specialist_timeout_error");
    assert.ok(stage.providerCalls>=1);
    assert.ok(calls>=1);
    assert.ok(Date.now()-started<4000);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("mandatory postflight timeout never releases the unverified draft",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=(...args)=>{calls+=1;return slowProviderUntilAbort()(...args);};
  try{
    const plan=buildAgentPlan("Спореди ги опциите, процесниот ризик и доказите за жалба.");
    const unsafeDraft="Овој текст не смее да се пушти без проверка.";
    const started=Date.now();
    const verdict=await runLegalPostflightVerifier({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test",
      OPENAI_POSTFLIGHT_TIMEOUT_MS:"1000"
    },{
      plan,draft:unsafeDraft,corpusContext:[],webSources:[],
      maxAttempts:1,
      deadlineAt:Date.now()+9000
    });
    assert.equal(verdict.ok,false);
    assert.equal(verdict.error,"legal_postflight_timeout_error");
    assert.equal(verdict.providerCalls,1);
    assert.equal(calls,1);
    assert.ok(Date.now()-started<4000);
    assert.notEqual(verdict.corrected_answer,unsafeDraft);
  }finally{
    globalThis.fetch=originalFetch;
  }
});

test("exhausted shared deadline prevents a new chief provider call",async()=>{
  const originalFetch=globalThis.fetch;
  let calls=0;
  globalThis.fetch=async()=>{calls+=1;throw new Error("provider must not start");};
  try{
    const plan=buildAgentPlan("Работникот добил отказ и бара правна анализа.");
    const result=await runOpenAIOrchestrator({
      OPENAI_ORCHESTRATOR_ENABLED:"true",
      OPENAI_API_KEY:"x".repeat(40),
      OPENAI_MODEL:"gpt-test"
    },{
      plan,input:"Работникот добил отказ и бара правна анализа.",
      maxOutputTokens:900,
      deadlineAt:Date.now()+100
    });
    assert.equal(result.ok,false);
    assert.equal(result.error,"openai_request_deadline_exhausted");
    assert.equal(result.providerCalls,0);
    assert.equal(calls,0);
  }finally{
    globalThis.fetch=originalFetch;
  }
});


test("chief final citations control the user-facing external source list",()=>{
  assert.match(agentSource,/const sources=chiefSources\.length[\s\S]*?mergeWebSources\(chiefSources\)[\s\S]*?: mergeWebSources\(specialistStage\.sources,recoveredEvidence\?\.chiefCitations\)/);
});

test("session history envelope explicitly forbids invented prior context",()=>{
  assert.match(agentSource,/COREFERENCE RULE: use this history to resolve/);
  assert.match(agentSource,/Never invent missing prior context/);
});


test("case prediction and whole-case follow-ups stay in governed legal strategy mode",()=>{
  for(const q of [
    "Направи ми предикција за овој предмет.",
    "Направи ми анализа за целиот предмет."
  ]){
    const plan=buildAgentPlan(q);
    assert.notEqual(plan.mode,ORCHESTRATOR_MODES.GENERAL,q);
    assert.ok(plan.agents.includes(AGENT_ROLES.mk.id),q);
    assert.equal(plan.legalIntelligenceEngine.mission_profile.id,"L2_STRATEGY_PROCEDURE",q);
    assert.equal(plan.legalIntelligenceEngine.knowledge.current_law_verification_required,true,q);
    assert.equal(plan.legalIntelligenceEngine.authority_and_human_gate.human_review_required,true,q);
  }
});

test("orchestrator distinguishes mailbox inventory evidence from locked notification dispatch", () => {
  const readiness = orchestratorRuntimeReadiness({});
  assert.equal(readiness.mailboxCommunication.provisioned,20);
  assert.equal(readiness.mailboxCommunication.agentMailboxes,11);
  assert.equal(readiness.mailboxCommunication.manualRoundTrips,2);
  assert.equal(readiness.mailboxCommunication.automatedTransportVerified,0);
  assert.equal(readiness.mailboxCommunication.liveProviderQuery,false);
  assert.equal(readiness.mailboxCommunication.automatedDispatch,"locked_no_mailbox_transport");
  assert.equal(readiness.internalNotifications.dispatch,"locked_no_runtime_entrypoint");
  assert.equal(readiness.humanGate,"required");
});
