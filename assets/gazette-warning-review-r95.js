/* R95 source-bound warning register: evidence, not permission or auto-edit. */
(function(root){
'use strict';
const PIN='8028c4bba45488590f648e6ac48b17c852d7d0417010abb4356e344f6acfec72';
const dispositions=Object.freeze({
 NATIVE_MIXED_SCRIPT_CODEPOINTS:'Мешана кирилица/латиница е присутна во изворниот PDF текстуален слој',
 NATIVE_QUOTE_STYLE_AND_EXISTING_NORMALIZATION:'Оригинални наводници и постојна типографска нормализација',
 PRINTED_NUMBERING_ANOMALY:'Оригиналното нумерирање е зачувано',
 INTENTIONAL_LATIN_NAME_CONTEXT:'Латиница во контекст на оригинално странско име',
 NATIVE_STANDALONE_LATIN_GLYPH:'Самостоен латиничен знак во изворниот текстуален слој',
 NATIVE_LATIN_LIST_MARKER:'Латиничен знак за набројување во изворниот текстуален слој'
});
function groups(validation){
 const out=new Map();
 for(const w of validation?.issues||[]){
  if(w.severity!=='warning')continue;
  const article=w.where==null?'':String(w.where),key=JSON.stringify([article,w.code]);
  const e=out.get(key)||{article:article||null,code:w.code,occurrences:0,messages:[]};
  e.occurrences++;
  if(typeof w.message==='string'&&!e.messages.includes(w.message))e.messages.push(w.message);
  out.set(key,e);
 }
 return [...out.values()];
}
async function parseProof(raw,sha){
 if(typeof raw!=='string'||await sha(raw)!==PIN)throw Error('Доказниот R95 регистар не се совпаѓа.');
 const p=JSON.parse(raw);
 if(p.schema!=='aiadvokat-gazette-warning-evidence-r95/v1'||p.review_status!=='PRIVATE_HOLD'||p.human_gate_required!==true||p.legal_authority_approved!==false||p.publishable!==false||p.source_text_changed!==false||p.source_reextracted_and_exact_pins_matched!==true||!Array.isArray(p.acts)||!Array.isArray(p.entries))throw Error('Неподдржан доказен регистар.');
 if(p.entries.length!==p.unique_warnings||p.entries.reduce((n,e)=>n+e.occurrences,0)!==p.warning_occurrences)throw Error('Несовпаѓање на предупредувањата.');
 return p;
}
function buildReview(validation,handoff,proof){
 const rows=groups(validation);
 const base=handoff?.base;
 // Never attach exact native evidence to amended, unverified or stale text.
 const a=proof?.acts?.find(x=>x.act_id===base?.act_id&&x.source_sha256===base?.source_sha256&&x.text_sha256===base?.text_sha256);
 const expected=proof?.entries?.filter(x=>x.act_id===a?.act_id)||[];
 const eligible=!!(a&&handoff.review_status==='PRIVATE_HOLD'&&handoff.amendment_chain_status==='NOT_SUPPLIED'&&base.source_pdf_byte_match===true&&base.working_extraction_hash_match===true&&handoff.current_law_eligible===false&&handoff.publishable===false&&a.unique_warnings===rows.length&&a.warning_occurrences===rows.reduce((n,x)=>n+x.occurrences,0)&&handoff.engine_validation_errors===a.structural_errors&&rows.every(x=>expected.some(e=>String(e.article)===x.article&&e.warning===x.code&&e.occurrences===x.occurrences)));
 return {schema:'aiadvokat-gazette-warning-review-r95/v1',warning_occurrences:rows.reduce((n,x)=>n+x.occurrences,0),unique_warnings:rows.length,source_evidence_attached:eligible,source_proof_sha256:eligible?PIN:null,review_status:'PRIVATE_HOLD',human_gate_required:true,publishable:false,rows:rows.map(x=>{
   const e=eligible?expected.find(y=>String(y.article)===x.article&&y.warning===x.code):null;
   return {...x,source:e?{act_id:e.act_id,source_sha256:e.source_sha256,article:e.article,pdf_page:e.pdf_page,column:e.column,locator_kind:e.locator_kind,disposition:e.disposition,review_status:e.review_status}:null};
 })};
}
const api={PIN,dispositions,groups,parseProof,buildReview};
if(typeof module==='object'&&module.exports)module.exports=api;else root.GazetteWarningReview=Object.freeze(api);
})(typeof window!=='undefined'?window:globalThis);
