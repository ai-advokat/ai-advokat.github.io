/* R91: local evidence handoff, no network upload of PDF or extracted text. */
(function(root){
'use strict';
const PIN='34835d5e53dbb1626e6c159f7de1aba3c2d6265cb8c18753496f7ef4e72aa951';
const HEX=/^[a-f0-9]{64}$/;
const own=(x,k)=>Object.hasOwn(x,k);
const fail=(msg)=>{throw Error(msg)};
const strictFalse=(v)=>v===false;
function bytes(t){return new TextEncoder().encode(t);}
async function sha(t){const b=typeof t==='string'?bytes(t):t;const h=await globalThis.crypto.subtle.digest('SHA-256',b);return [...new Uint8Array(h)].map(v=>v.toString(16).padStart(2,'0')).join('');}
function dateOK(value){return typeof value==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(value)&&!Number.isNaN(Date.parse(value))&&new Date(value+'T00:00:00Z').toISOString().slice(0,10)===value;}
function locKey(l){return [l.article,l.pdf_page,l.column].join('|');}
function validateManifest(m){
 if(m?.schema!=='aiadvokat-gazette-consolidator-bridge-r91/v1'||m.review_status!=='PRIVATE_HOLD')fail('Неподдржан доказен формат.');
 if(!m.governance||m.governance.human_gate_required!==true||!['publishable','current_law_eligible','automatic_amendment_application','full_text_publication_authorized','external_consolidator_compatibility_verified'].every(k=>strictFalse(m.governance[k])))fail('Human Gate не смее да се отстрани.');
 if(!Array.isArray(m.sources)||!Array.isArray(m.acts)||!Array.isArray(m.amendment_chains)||m.amendment_chains.length!==0)fail('Неподдржан изворен регистар.');
 const sources=new Map(),acts=new Map();
 for(const s of m.sources){
  if(!s||typeof s.source_id!=='string'||sources.has(s.source_id)||!HEX.test(s.source_sha256)||!dateOK(s.issue_date)||!/^\d{1,4}\/\d{4}$/.test(s.issue)||s.issue!==s.issue_number+'/'+s.issue_date.slice(0,4)||s.source_id!=='sv-'+s.issue.replace('/','-')+'-'+s.source_sha256.slice(0,16)||!Number.isSafeInteger(s.page_count)||s.page_count<1||!Number.isSafeInteger(s.size_bytes)||s.size_bytes<5||s.original_received!==true||!strictFalse(s.current_law_authority)||!strictFalse(s.redistribution_authorized)||s.source_url!==null)fail('Неусогласен изворен запис.');
  sources.set(s.source_id,s);
 }
 for(const a of m.acts){
  const s=sources.get(a?.source_id),l=a?.article_locators,q=a?.scope;
  if(!s||s.copy_restricted===true||!Number.isSafeInteger(a.publication_act_number)||a.publication_act_number<1||a.act_id!==a.source_id+'-act-'+a.publication_act_number||acts.has(a.act_id)||a.role!=='published_statute_working_base'||!HEX.test(a.text_sha256)||!Number.isSafeInteger(a.text_chars)||a.text_chars<1||a.text_chars>1200000||!strictFalse(a.legal_applicability_verified)||a.effective_date!==null||a.application_date!==null||!Array.isArray(l)||a.article_count!==l.length||!l.length||!q||!Number.isInteger(q.first_page)||!Number.isInteger(q.last_page)||q.first_page<1||q.last_page>s.page_count||q.first_page>q.last_page||![1,2].includes(q.first_column)||![1,2].includes(q.last_column))fail('Неусогласени податоци за акт.');
  let last=q.first_page*2+q.first_column;
  for(let i=0;i<l.length;i++){
   const x=l[i],linear=x?.pdf_page*2+x?.column;
   if(x?.article!==i+1||!Number.isInteger(x.pdf_page)||![1,2].includes(x.column)||linear<last||linear>q.last_page*2+q.last_column)fail('Изворна локација надвор од опфат или редослед.');
   last=linear;
  }
  acts.set(a.act_id,a);
 }
 if(m.counts?.source_candidates!==sources.size||m.counts?.act_candidates!==acts.size||m.counts?.article_heading_locators!==[...acts.values()].reduce((n,a)=>n+a.article_count,0))fail('Несовпаѓање на бројот на записи.');
 return {sources,acts};
}
async function parsePinnedManifest(raw){
 if(typeof raw!=='string'||await sha(raw)!==PIN)fail('Хешот на доказниот регистар не се совпаѓа.');
 const m=JSON.parse(raw);validateManifest(m);return m;
}
async function verifyBundle(m,b,pdf){
 if(await sha(JSON.stringify(m,null,2)+'\n')!==PIN)fail('Доказниот регистар не е точната R91 верзија.');
 const {sources,acts}=validateManifest(m);
 if(b?.schema!=='aiadvokat-gazette-private-act-r91/v1'||b.review_status!=='PRIVATE_HOLD'||!['legal_applicability_verified','current_law_eligible','publishable'].every(k=>strictFalse(b[k])))fail('Неподдржан приватен извоз или обид за правно одобрување.');
 const a=acts.get(b.act_id),s=a&&sources.get(a.source_id);
 if(!a||!s||b.source_id!==s.source_id||b.source_sha256!==s.source_sha256||b.text_sha256!==a.text_sha256||b.text_chars!==a.text_chars||b.article_count!==a.article_count||b.extraction_profile!==a.extraction_profile||typeof b.text!=='string'||Array.from(b.text).length!==a.text_chars)fail('Изворниот запис и работниот текст не се совпаѓаат.');
 if(!Array.isArray(b.article_locators)||b.article_locators.length!==a.article_count||b.article_locators.some((l,i)=>locKey(l)!==locKey(a.article_locators[i])))fail('Локациите во текстот се променети.');
 if(await sha(b.text)!==a.text_sha256)fail('Работниот текст е променет.');
 if(!(pdf instanceof ArrayBuffer)||pdf.byteLength!==s.size_bytes||await sha(pdf)!==s.source_sha256)fail('Оригиналниот PDF не се совпаѓа.');
 const header=new TextDecoder().decode(new Uint8Array(pdf,0,5));if(header!=='%PDF-')fail('Не е PDF.');
 const nums=[...b.text.matchAll(/^\s*Член\s*([0-9]+)\s*$/gm)].map(x=>Number(x[1]));
 if(nums.length!==a.article_count||nums.some((n,i)=>n!==i+1))fail('Редоследот на членовите е променет.');
 return Object.freeze({manifest_sha256:PIN,act_id:a.act_id,source_id:s.source_id,source_sha256:s.source_sha256,text_sha256:a.text_sha256,article_count:a.article_count,title:a.title,issue:s.issue,issue_date:s.issue_date,source_pdf_byte_match:true,working_extraction_hash_match:true,article_locators:a.article_locators.map(x=>({...x})),current_law_eligible:false,legal_applicability_verified:false,publishable:false,human_gate_required:true});
}
function trace(e,article){const l=e?.article_locators?.find(x=>x.article===Number(article));return l?{issue:e.issue,issue_date:e.issue_date,source_sha256:e.source_sha256,act_id:e.act_id,article:l.article,pdf_page:l.pdf_page,column:l.column,locator_kind:'article_heading',source_url:null}:null;}
// A bare article number is NOT a unique legal identifier. A catalogue lookup
// exposes qualified alternatives; only the verified selected act may export a
// locally verified trace. Issue number alone is also ambiguous.
function qualifiedArticleCandidates(manifest, article, actId=null){
 const {acts,sources}=validateManifest(manifest);
 const n=Number(article);
 if(!Number.isSafeInteger(n)||n<1||String(article).trim()==='')return [];
 if(actId!==null&&!acts.has(actId))return [];
 return [...acts.values()].filter(a=>actId===null||a.act_id===actId).flatMap(a=>{
  const l=a.article_locators.find(x=>x.article===n),s=sources.get(a.source_id);
  return l?[{...trace({...a,issue:s.issue,issue_date:s.issue_date,source_sha256:s.source_sha256},n),title:a.title,publication_act_number:a.publication_act_number,local_pdf_verified:false,current_law_eligible:false,human_gate_required:true}]:[];
 });
}
function createHandoff(e,baseText,expectedText,amendmentText,engineResult){
 if(!e||e.manifest_sha256!==PIN||e.source_pdf_byte_match!==true||e.working_extraction_hash_match!==true||!strictFalse(e.current_law_eligible)||!strictFalse(e.publishable)||baseText!==expectedText)return null;
 const errors=Number(engineResult?.validation?.counts?.error??0);
 return {schema:'aiadvokat-consolidator-evidence-return-r91/v1',review_status:'PRIVATE_HOLD',base:e,amendment_chain_status:amendmentText.trim()?'UNVERIFIED_AMENDMENT_TEXT':'NOT_SUPPLIED',amendment_operations_reviewed:0,engine_result_present:!!engineResult,engine_validation_errors:engineResult?errors:null,temporal_review:{entry_into_force:null,application_date:null,transitional_rules:'PENDING',constitutional_effects:'PENDING'},current_law_eligible:false,publishable:false,human_gate_required:true,external_consolidator_compatibility_verified:false};
}
// Proposed amendment handoff is reference-only. No code path applies operations.
// Present R91 registry contains zero verified amendment acts, so any attempted
// legal amendment is explicitly held rather than opportunistically mapped.
function reviewChangeProposal(m,proposal){
 const {acts}=validateManifest(m);
 const reasons=[];
 if(proposal?.schema!=='aiadvokat-consolidator-change-proposal-r91/v1'||!Array.isArray(proposal?.operations)||proposal.operations.length<1||proposal.operations.length>1000)reasons.push('INVALID_PROPOSAL');
 const base=acts.get(proposal?.base_act_id);if(!base)reasons.push('UNKNOWN_BASE');
 const seen=new Set();
 for(const op of Array.isArray(proposal?.operations)?proposal.operations.slice(0,1000):[]){
  if(!op||typeof op.operation_id!=='string'||seen.has(op.operation_id)){reasons.push('DUPLICATE_OR_INVALID_OPERATION');continue;}seen.add(op.operation_id);
  if(!['replace_article','insert_article','repeal_article','replace_paragraph'].includes(op.kind))reasons.push('UNSUPPORTED_OPERATION');
  if(!base?.article_locators.some(x=>String(x.article)===String(op.target_article)))reasons.push('TARGET_LOCATOR_MISSING');
  // Only future separately approved amendment registry can supply actual
  // amendment authority. Existing statute source IDs are never a substitute.
  reasons.push('AMENDMENT_SOURCE_NOT_REVIEWED');
  if(!dateOK(op.entry_into_force)||!dateOK(op.application_date))reasons.push('TEMPORAL_EVIDENCE_MISSING');
  else if(op.application_date<op.entry_into_force)reasons.push('TEMPORAL_CONFLICT');
 }
 if(!strictFalse(proposal?.current_law_eligible)||!strictFalse(proposal?.publishable))reasons.push('UNAUTHORIZED_PROMOTION');
 return {status:'HOLD',accepted_for_application:false,reasons:[...new Set(reasons)],operations_applied:0,current_law_eligible:false,publishable:false,human_gate_required:true};
}
const api={PIN,sha,parsePinnedManifest,validateManifest,verifyBundle,trace,qualifiedArticleCandidates,createHandoff,reviewChangeProposal};
if(typeof module==='object'&&module.exports){module.exports=api;return}
root.GazetteConsolidatorBridge=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
