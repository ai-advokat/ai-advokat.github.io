// Local-only structured preparation. Existing legal extractors, never legal conclusions.
import {extractTemporalData,extractLegalReferences,extractOfficialIdentifiers} from './legal-analyzer.js';
import {analyzeContractText,compareToPlaybook,CONTRACT_CLAUSE_CATALOG} from './contract-intelligence.js';
import {sourceAnchor,evidenceGap} from './case-intelligence.js';
import {buildProactiveRun,verifyRunForReview} from './proactive-legal-agents.js';

const ids=['litigation_case_review','contract_review','legal_research_memo','compliance_review'];
const fail=(reason)=>{throw new TypeError(reason);};
const identifier=(s)=>typeof s==='string'&&/^[A-Za-z0-9._:-]{1,100}$/.test(s);
const limitText=(s,max)=>typeof s==='string'&&s.trim().length>0&&s.length<=max;
const list=(v,max)=>{if(!Array.isArray(v)||v.length>max)fail('array_limit');return v;};
const gate=()=>({required:true,authorized:false,professionalUse:'locked',currentLawVerified:false,
  deadlineCalculated:false,signing:false,filing:false,externalTransmission:false,publication:false,
  databaseWrite:false,providerInvocation:false,scheduleEnabled:false});
function docs(input){
  const seen=new Set();let size=0;
  return list(input,40).map(d=>{
    if(!d||!identifier(d.id)||seen.has(d.id)||!limitText(d.text,120000)||
       !Number.isInteger(d.page)||d.page<1||d.page>100000)fail('invalid_document');
    seen.add(d.id);size+=d.text.length;if(size>500000)fail('total_text_limit');
    // Retain exact supplied bytes; no normalized offset used as a source locator.
    return {id:d.id,page:d.page,text:d.text,source:sourceAnchor({sourceId:d.id,page:d.page,sourceClass:'uploaded_document'})};
  });
}
function dateValue(s){
  let y,m,d;
  if(/^\d{4}-\d{2}-\d{2}$/.test(s)){[y,m,d]=s.split('-').map(Number);}
  else if(/^\d{1,2}[./-]\d{1,2}[./-]\d{4}$/.test(s)){[d,m,y]=s.split(/[./-]/).map(Number);}
  else return null;
  if(y<1000||y>9999||m<1||m>12||d<1||d>31)return null;
  const v=new Date(Date.UTC(y,m-1,d));
  return v.getUTCFullYear()===y&&v.getUTCMonth()===m-1&&v.getUTCDate()===d?v.toISOString().slice(0,10):null;
}
const exact=(document,needle)=>{const i=document.text.indexOf(needle);return i<0?null:{source:document.source,offset:i,length:needle.length,offsetUnit:'UTF16',status:'LITERAL_MATCH_ONLY'};};
function chronology(documents){
  const dates=[],deadlines=[],gaps=[];
  for(const d of documents){
    const x=extractTemporalData(d.text);
    for(const date of x.dates){
      const match=exact(d,date),iso=dateValue(date);
      dates.push({literal:date,iso,anchor:match,status:iso&&match?'DATE_MENTION_REVIEW':'UNRESOLVED_DATE'});
    }
    for(const phrase of x.deadlines){
      const anchor=exact(d,phrase);
      // Do not output copied private text; the local offset identifies the phrase.
      deadlines.push({anchor,status:anchor?'DEADLINE_LANGUAGE_REVIEW':'UNRESOLVED_LOCATOR'});
    }
    if(!x.dates.length)gaps.push(evidenceGap({id:'date-'+d.id,issue:'No date extracted',whyMaterial:'Chronology requires reviewer confirmation'}));
  }
  dates.sort((a,b)=>(a.iso??'9999').localeCompare(b.iso??'9999'));
  return {dates,deadlines,gaps,eventMeaningVerified:false,computedDeadlines:[]};
}
function contract(documents,requested){
  const allowed=new Set(CONTRACT_CLAUSE_CATALOG.map(c=>c.id));
  const req=list(requested??[],allowed.size);
  if(req.some(x=>!allowed.has(x)))fail('unknown_clause');
  const reviews=documents.map(d=>{
    const a=analyzeContractText({text:d.text,documentName:d.id});
    const p=compareToPlaybook(a,{requiredClauses:req});
    return {source:d.source,signals:a.clauses.map(c=>({id:c.clauseId,found:c.found,
      anchor:c.found?exact(d,c.firstMatch):null,status:c.status})),
      missingOrNotDetected:p.missingOrNotDetected,legalEffectDetermined:false};
  });
  return {reviews,playbookSupplied:req.length>0,automaticAcceptance:false};
}
function evidenceRows(rows,documents,kind){
  const byId=new Map(documents.map(d=>[d.id,d]));const seen=new Set();
  return list(rows??[],100).map(r=>{
    if(!r||!identifier(r.id)||seen.has(r.id)||!identifier(r.documentId)||!limitText(r.literal,2000))fail('invalid_evidence_request');
    seen.add(r.id);
    const d=byId.get(r.documentId);const anchor=d?exact(d,r.literal):null;
    return {id:r.id,documentId:r.documentId,kind,anchor,status:!d?'SOURCE_MISSING':anchor?'LITERAL_MATCH_REVIEW_REQUIRED':'LITERAL_NOT_FOUND',verified:false};
  });
}
function research(documents,citations){
  return {references:documents.map(d=>({source:d.source,articles:extractLegalReferences(d.text).articles,
      officialIdentifiers:extractOfficialIdentifiers(d.text)})),
    citationChecks:evidenceRows(citations,documents,'citation'),authorityVerified:false,versionVerified:false,adverseAuthorityChecked:false};
}
function compliance(documents,controls){
  const checks=evidenceRows(controls,documents,'control');
  return {controls:checks,controlListSupplied:checks.length>0,compliant:null,
    draft:{status:'WORKING_REVIEW_CHECKLIST',items:checks.map(c=>({controlId:c.id,source:c.anchor?.source??null,
    action:c.anchor?'REVIEW_EVIDENCE_AND_APPLICABILITY':'OBTAIN_MISSING_EVIDENCE'}))}};
}
export function runFourProcesses(input){
  if(!input||input.schema!=='R77_LOCAL_WORKFLOW_V1')fail('invalid_schema');
  const documents=docs(input.documents);
  if(!documents.length)fail('documents_required');
  const requested=list(input.processes??ids,4);
  if(!requested.length||new Set(requested).size!==requested.length||requested.some(x=>!ids.includes(x)))fail('unknown_process');
  const outputs={};
  for(const id of requested){
    const run=buildProactiveRun({runId:'r77-'+id,templateId:id,objective:'Prepare local review material from supplied sources',sourceUniverse:documents.map(d=>d.id)});
    let result;
    switch(id){
      case 'litigation_case_review':result=chronology(documents);break;
      case 'contract_review':result=contract(documents,input.requiredClauses);break;
      case 'legal_research_memo':result=research(documents,input.citations);break;
      case 'compliance_review':result=compliance(documents,input.controls);break;
    }
    outputs[id]={state:'PREPARED_FOR_REVIEW_NOT_APPROVED',agentPlan:run.agents.map(a=>a.id),phases:run.phases,
      review:verifyRunForReview(run),result};
  }
  return {version:'R77_LOCAL_WORKFLOW_V1',status:'HOLD_HUMAN_GATE',documents:documents.map(d=>({id:d.id,page:d.page,characters:d.text.length})),
    outputs,humanGate:gate()};
}
