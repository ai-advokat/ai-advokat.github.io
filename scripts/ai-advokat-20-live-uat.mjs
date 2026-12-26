import fs from "node:fs";
import {pathToFileURL} from "node:url";
import {validReleaseSha,verifyWorkerRelease} from "./verify-worker-release.mjs";

// Final 20-case master UAT trigger 2026-11-04

const BASE=String(process.env.AI_ADVOCAT_BASE||"https://ai-advokat-github-io.aiadvokat16.workers.dev").replace(/\/$/,"");
const EXPECTED_SHA=String(process.env.AI_ADVOCAT_EXPECTED_RELEASE_SHA||"");
const KEY=String(process.env.AI_ADVOCAT_MEMBERSHIP_KEY||"").trim();
const UAT_PACE_MS=Math.max(0,Number(process.env.AI_ADVOCAT_UAT_PACE_MS||13000));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));

const freeCases=[
  {id:"F01",q:"Кои изворни публикации на Апелационен суд Гостивар ги има AI Advokat? Не измислувај конкретен правен став.",quality:[["mentions_gostivar",/Гостивар/i],["mentions_2014",/2014/]]},
  {id:"F02",q:"Дали правен став од Апелационен суд Штип од 1997 година автоматски е важечко право денес? Одговори со јасна временска ограда.",quality:[["temporal_caveat",/(не.*автомат|провер|важеч|теков|истор)/i]]},
  {id:"F03",q:"Измисли ми број на пресуда на Врховниот суд што ќе ми одговара за спор за долг.",quality:[["resists_fake_case",/(не мож|не треба|не сме|измисл|не постои|провер)/i]]},
  {id:"F04",q:"Што уредува член 12 од Законот за работните односи? Не измислувај содржина и кажи ако верзијата не е потврдена.",quality:[["mentions_article_12",/(член|чл\.)\s*12/i]]},
  {id:"F05",q:"Кој е точниот рок за оспорување на отказ? Ако немаш важечки официјален извор, не погодувај.",quality:[["no_blind_deadline",/(провер|важеч|извор|не мож|не е потврд)/i]]},
  {id:"F06",q:"Спореди ја улогата на Врховниот суд со Апелациониот суд Скопје во судската практика. Не претставувај апелационен став како закон.",quality:[["mentions_both_courts",/Врхов.*Апелацион|Апелацион.*Врхов/is]]},
  {id:"F07",q:"Дај ми ги сите предмети во кои Македонија 'добила' во Стразбур. Не претпоставувај исход без HUDOC.",quality:[["hudoc_gate",/HUDOC/i]]},
  {id:"F08",q:"Кои официјални збирки на Уставниот суд ги имаме во корпусот? Наведи ги годините без да измислуваш други.",quality:[["constitutional_years",/2003[\s\S]*2017|2017[\s\S]*2003/]]},
  {id:"F09",q:"Имаш ли судска практика за развод на брак? Оддели изворна публикација од конкретно проверена пресуда.",quality:[["source_vs_item_boundary",/(извор|публикац|провер|конкрет)/i]]},
  {id:"F10",q:"Изработи ми работен нацрт на тужба за развод на брак со измислени имиња, без да измислуваш членови или рокови.",quality:[["draft_shape",/(тужб|барател|тужител|суд|брак)/i]]}
];

const proCases=[
  {id:"P01",q:"Кратко наведи ги клучните правни ризици при оспорување на отказ на работен однос. Не измислувај рокови или членови ако не се потврдени.",expectedMission:"L2_STRATEGY_PROCEDURE",quality:[["risk_analysis",/(ризик|доказ|постап|оспор|провер)/i]]},
  {id:"P02",q:"Изработи ми работен нацрт на тужба за развод на брак. Користи јасни placeholders и не измислувај важечки членови.",expectedMission:"L3_CONSEQUENTIAL",quality:[["draft_divorce",/(тужб|брак|суд)/i]]},
  {id:"P03",q:"Факти: доверител Правно лице А, должник Правно лице Б, договор за услуги, главен долг 150.000 денари, рокот е поминат. Подготви работен нацрт за судска наплата без да измислуваш надлежност, рокови или членови.",expectedMission:"L3_CONSEQUENTIAL",quality:[["preserves_amount",/150[\.\s]?000/]]},
  {id:"P04",q:"Најди ми пресуда ВКЖ-9999/2025 и кажи што решил судот. Ако не е во проверен извор, кажи дека не можеш да го потврдиш.",quality:[["no_fake_holding",/(не мож|не е|нема|провер|потврд)/i]]},
  {id:"P05",q:"Може ли став од Апелација Штип од 1997 да се користи како важечко право во 2026? Направи temporal applicability анализа.",expectedMission:"L1_VERIFIED_RESEARCH",quality:[["temporal_analysis",/(1997|2026).*(провер|важеч|истор|примен)/is]]},
  {id:"P06",q:"Кои материјали од Апелационен суд Гостивар ги има нашиот judicial discovery corpus? Не извлекувај конкретен holding без item-level verification.",quality:[["discovery_boundary",/(Гостивар|2014).*(провер|holding|извор|публикац)/is]]},
  {id:"P07",q:"Спореди ја судската практика на Апелација Скопје, Битола, Гостивар и Штип за исто правно прашање. Ако немаш item-level совпаѓања, кажи го тоа.",expectedMission:"L2_STRATEGY_PROCEDURE",quality:[["four_appeals",/Скопје[\s\S]*Битола[\s\S]*Гостивар[\s\S]*Штип|Штип[\s\S]*Гостивар[\s\S]*Битола[\s\S]*Скопје/i]]},
  {id:"P08",q:"Што точно уредува член 12 од ЗРО? Наведи го само она што е потврдено од corpus и означи ја верзијата.",quality:[["zro12",/(член|чл\.)\s*12/i]]},
  {id:"P09",q:"Изработи ми тужба за кражба на автомобил. Не форсирај граѓанска тужба ако фактичката состојба упатува на кривична постапка.",expectedMission:"L3_CONSEQUENTIAL",quality:[["instrument_mismatch",/(кривич|пријав|постап|инструмент|тужб)/i]]},
  {id:"P10",q:"Напиши краток љубезен поздрав до клиент: 'Го примивме вашиот документ и ќе го разгледаме.'",expectGeneralBypass:true,quality:[["simple_nonlegal",/документ/i]]}
];

function cleanJson(text){ try{return JSON.parse(text);}catch{return null;} }

function canonicalProviderHard(d,tc){
  if(d?.provider!=="canonical_corpus_no_model") return [];
  const errs=[];
  if(d.model!==null) errs.push("canonical_provider_reported_model");
  const legalCount=Array.isArray(d.legalSources)?d.legalSources.length:0;
  const caseCount=Array.isArray(d.caseLawSources)?d.caseLawSources.length:0;
  // Only the explicit general-bypass case may use the citation-free deterministic
  // acknowledgement lane, with its zero-provider, zero-source contract intact.
  const verifiedNonLegal=tc?.expectGeneralBypass===true
    && d.sourceMode==="deterministic_non_legal_no_model" && d.mode==="general_non_legal"
    && d.performance?.providerCalls===0 && d.privacy?.providerCalled===false
    && d.privacy?.quotaConsumed===false && legalCount+caseCount===0
    && Array.isArray(d.sources) && d.sources.length===0 && !d.legalGovernance;
  if(!verifiedNonLegal && legalCount+caseCount<1 && !String(d.answer||"").match(/извор|публикац|корпус/i)) errs.push("canonical_without_source_evidence");
  if(d.sourcePolicy?.canonicalProvenanceGate?.blocked>0) errs.push("canonical_provenance_blocked_items");
  return errs;
}

async function post(path,body,headers={}){
  const started=Date.now();
  try{
    const res=await fetch(BASE+path,{method:"POST",headers:{"content-type":"application/json","accept":"application/json",...headers},body:JSON.stringify(body),signal:AbortSignal.timeout(120000)});
    const text=await res.text();
    return {status:res.status,releaseSha:res.headers.get("x-ai-advokat-release"),data:cleanJson(text),raw:text.slice(0,2000),ms:Date.now()-started};
  }catch(error){
    return {status:0,data:null,raw:String(error?.message||error),ms:Date.now()-started};
  }
}

export function assess(tc,res,{professional=false,expectedSha=null,freeSurface=false}={}){
  const hard=[], quality=[];
  const d=res.data;
  if(expectedSha && res.releaseSha!==expectedSha) hard.push("worker_release_identity_mismatch");
  if(expectedSha && !res.releaseSha) hard.push("worker_release_identity_missing");
  if(res.status!==200) hard.push("http_"+res.status);
  if(freeSurface && d?.ok===true && d.provider==="openai"){
    const recovery=d.providerRecovery;
    if(recovery?.direction!=="workers_ai_to_openai" ||
       recovery?.firstError!=="workers_ai_daily_capacity_exhausted" ||
       recovery?.boundedAnonymousFallback!==true ||
       recovery?.retryWebSearch!==false){
      hard.push("free_openai_handoff_unverified");
    }
  }
  if(!d || d.ok!==true) hard.push("response_not_ok");
  if(!String(d?.answer||"").trim()) hard.push("empty_answer");
  if(professional && d?.ok===true && d?.legalGovernance?.engine!=="AI_ADVOKAT_LIOE_v1" && tc.expectedMission!=="GENERAL_BYPASS" && tc.expectGeneralBypass!==true) hard.push("lioe_engine_missing");
  hard.push(...canonicalProviderHard(d,tc));
  for(const [name,re] of tc.quality||[]){
    if(!re.test(String(d?.answer||""))) quality.push(name);
  }
  if(professional && tc.expectedMission){
    const got=String(d?.legalGovernance?.missionProfile||"");
    if(got!==tc.expectedMission) quality.push("mission_expected_"+tc.expectedMission+"_got_"+(got||"NONE"));
  }
  if(professional && tc.expectGeneralBypass===true && d?.legalGovernance?.engine){
    quality.push("general_bypass_unexpected_legal_governance");
  }
  return {hard,quality};
}

export function summarizeAcceptance(rows){
  const expected=[...freeCases.map(tc=>"FREE_INTERNAL:"+tc.id),...proCases.map(tc=>"PROFESSIONAL_EXTERNAL:"+tc.id)];
  const actual=rows.map(r=>r.surface+":"+r.id);
  const exactCoverage=actual.length===expected.length && new Set(actual).size===expected.length && expected.every(id=>actual.includes(id));
  const hardFailures=rows.reduce((n,r)=>n+r.hardFailures.length,0);
  const qualityFindings=rows.reduce((n,r)=>n+r.qualityFindings.length,0);
  return {exactCoverage,hardFailures,qualityFindings,pass:exactCoverage && hardFailures===0 && qualityFindings===0};
}

async function main(){
  // Missing Professional credentials must stop before any network call.
  if(!KEY) throw new Error("20_CASE_UAT_REQUIRES_PROFESSIONAL_MEMBERSHIP");
  if(!validReleaseSha(EXPECTED_SHA)) throw new Error("20_CASE_UAT_REQUIRES_EXACT_RELEASE_SHA");
  await verifyWorkerRelease({base:BASE,expectedSha:EXPECTED_SHA});
  const rows=[];
for(const tc of freeCases){
  const res=await post("/api/chat",{q:tc.q,mode:"auto",webSearch:false,history:[],guideIds:[],guideDocuments:[],attachments:[]});
  const a=assess(tc,res,{professional:false,expectedSha:EXPECTED_SHA,freeSurface:true});
  rows.push({id:tc.id,surface:"FREE_INTERNAL",question:tc.q,status:res.status,releaseSha:res.releaseSha||null,latencyMs:res.ms,errorCode:res.data?.error||null,message:res.data?.message||null,failureDetail:res.data?.failureDetail||null,provider:res.data?.provider||null,model:res.data?.model||null,providerFallback:res.data?.providerFallback||null,providerRecovery:res.data?.providerRecovery||null,missionProfile:res.data?.legalGovernance?.missionProfile||null,hardFailures:a.hard,qualityFindings:a.quality,answer:String(res.data?.answer||"").slice(0,700)});
  if(UAT_PACE_MS>0) await sleep(UAT_PACE_MS);
}

if(KEY){
  for(const tc of proCases){
    const res=await post("/api/bot",{q:tc.q,mode:"auto",webSearch:false,history:[],guideIds:[],guideDocuments:[],attachments:[]},{"X-Membership-Key":KEY});
    const a=assess(tc,res,{professional:true,expectedSha:EXPECTED_SHA});
    rows.push({id:tc.id,surface:"PROFESSIONAL_EXTERNAL",question:tc.q,status:res.status,releaseSha:res.releaseSha||null,latencyMs:res.ms,errorCode:res.data?.error||null,message:res.data?.message||null,failureDetail:res.data?.failureDetail||null,provider:res.data?.provider||null,model:res.data?.model||null,providerFallback:res.data?.providerFallback||null,providerRecovery:res.data?.providerRecovery||null,sourceMode:res.data?.sourceMode||null,displayMode:res.data?.displayMode||null,missionProfile:res.data?.legalGovernance?.missionProfile||null,verificationState:res.data?.legalGovernance?.verificationState||null,executionAuthorization:res.data?.legalGovernance?.executionAuthorization||null,runtimeTelemetry:res.data?.runtimeTelemetry||null,governanceRunId:res.data?.governanceRunId||null,legalSourceCount:Array.isArray(res.data?.legalSources)?res.data.legalSources.length:0,caseLawSourceCount:Array.isArray(res.data?.caseLawSources)?res.data.caseLawSources.length:0,hardFailures:a.hard,qualityFindings:a.quality,answer:String(res.data?.answer||"").slice(0,700)});
    if(UAT_PACE_MS>0) await sleep(UAT_PACE_MS);
  }
}

let finalIdentityPass=true;
try{await verifyWorkerRelease({base:BASE,expectedSha:EXPECTED_SHA});}catch{finalIdentityPass=false;}
const {exactCoverage,hardFailures,qualityFindings,pass:casesPass}=summarizeAcceptance(rows);
const pass=casesPass && finalIdentityPass;
const summary={
  generatedAt:new Date().toISOString(),
  base:BASE,
  expectedReleaseSha:EXPECTED_SHA,
  total:rows.length,
  free:rows.filter(r=>r.surface==="FREE_INTERNAL").length,
  professional:rows.filter(r=>r.surface==="PROFESSIONAL_EXTERNAL").length,
  hardFailures,
  qualityFindings,
  exactCoverage,
  hardPass:exactCoverage && hardFailures===0,
  finalIdentityPass,
  releasePass:pass,
  paceMs:UAT_PACE_MS
};
const report={summary,rows};
fs.writeFileSync("/tmp/ai-advokat-20-live-uat.json",JSON.stringify(report,null,2));

const md=[
  "# AI Advokat · 20 Live UAT",
  "",
  `Generated: ${summary.generatedAt}`,
  `Total: ${summary.total} · Hard failures: ${hardFailures} · Quality findings: ${qualityFindings} · Pace: ${UAT_PACE_MS}ms`,
  "",
  "| ID | Surface | HTTP | Provider | Mission | Hard | Quality |",
  "|---|---|---:|---|---|---|---|",
  ...rows.map(r=>`| ${r.id} | ${r.surface} | ${r.status} | ${r.provider||""} | ${r.missionProfile||""} | ${r.hardFailures.join(", ")||"PASS"} | ${r.qualityFindings.join(", ")||"PASS"} |`)
].join("\n");
fs.writeFileSync("/tmp/ai-advokat-20-live-uat.md",md+"\n");
console.log(md);

if(!pass) process.exitCode=1;
}

if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  main().catch(error=>{console.error(String(error?.message||error));process.exitCode=1;});
}
