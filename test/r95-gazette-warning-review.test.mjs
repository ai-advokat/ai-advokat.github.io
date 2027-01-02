import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url),B=req('../assets/gazette-consolidator-bridge.js'),W=req('../assets/gazette-warning-review-r95.js'),C=req('../assets/legal-formatter-v10.4/lfcore.js');
const raw=fs.readFileSync('data/gazette-warning-evidence-r95.json','utf8'),m=JSON.parse(fs.readFileSync('data/gazette-consolidator-bridge-r91.json','utf8'));
test('three Article 169s, two from same issue; qualified alternatives and exact source coordinates',()=>{
 const rows=B.qualifiedArticleCandidates(m,169);
 assert.deepEqual(rows.map(x=>[x.issue,x.publication_act_number,x.pdf_page,x.column]),[['151/2026',2194,22,1],['72/2016',2060,37,2],['72/2016',2061,106,2]]);
 assert.equal(rows[1].source_sha256,rows[2].source_sha256);assert.notEqual(rows[1].act_id,rows[2].act_id);
 assert.ok(rows.every(x=>x.human_gate_required&&!x.current_law_eligible&&!x.local_pdf_verified));
 assert.deepEqual(B.qualifiedArticleCandidates(m,169,rows[2].act_id),[rows[2]]);
 assert.deepEqual(B.qualifiedArticleCandidates(m,169,'unknown'),[]);
 assert.deepEqual(B.qualifiedArticleCandidates(m,1.2),[]);
});
test('points are part of validation, not ignored text',()=>{
 const law=C.parseBaseLaw('ЗАКОН ЗА ТЕСТ\nЧлен 1\n(1) Одредба:\n1) члeнот е проверен.');
 assert.equal(law.articles[0].paragraphs[0].points.length,1);
 assert.ok(C.validate(law,[]).issues.some(x=>x.code==='latin_contamination'&&x.where==='1'));
});
test('exact hash pins all source warning dispositions, no publication or auto-edit',async()=>{
 const p=await W.parseProof(raw,B.sha);
 assert.equal(p.warning_occurrences,66);assert.equal(p.unique_warnings,38);assert.equal(p.acts.reduce((n,x)=>n+x.articles,0),972);
 assert.equal(p.by_disposition.NATIVE_MIXED_SCRIPT_CODEPOINTS,29);assert.equal(p.by_disposition.NATIVE_QUOTE_STYLE_AND_EXISTING_NORMALIZATION,4);
 assert.ok(p.entries.every(e=>e.review_status==='HUMAN_GATE_PENDING'&&e.facts.normalized_source_contains_working_article));
 await assert.rejects(W.parseProof(raw.replace('PRIVATE_HOLD','APPROVED'),B.sha),/не се совпаѓа/);
});
test('group exact warning keys only and preserve different messages',()=>{
 const r=W.buildReview({issues:[{severity:'warning',code:'X',where:'1',message:'First'},{severity:'warning',code:'X',where:'1',message:'Second'},{severity:'warning',code:'X',where:'2',message:'Third'},{severity:'error',code:'X',where:'1'}]},null,null);
 assert.equal(r.warning_occurrences,3);assert.equal(r.unique_warnings,2);
 assert.deepEqual(r.rows[0].messages,['First','Second']);assert.equal(r.source_evidence_attached,false);assert.equal(r.publishable,false);
});
test('source evidence attaches only to exact verified original and whole matched warning set',async()=>{
 const p=await W.parseProof(raw,B.sha),a=p.acts[0];
 const val={issues:p.entries.filter(e=>e.act_id===a.act_id).flatMap(e=>Array.from({length:e.occurrences},()=>({severity:'warning',where:String(e.article),code:e.warning,message:'review'}))),counts:{error:0}};
 const h={review_status:'PRIVATE_HOLD',amendment_chain_status:'NOT_SUPPLIED',engine_validation_errors:0,current_law_eligible:false,publishable:false,base:{...a,source_pdf_byte_match:true,working_extraction_hash_match:true}};
 const yes=W.buildReview(val,h,p);assert.equal(yes.source_evidence_attached,true);assert.ok(yes.rows.every(x=>x.source&&x.source.act_id===a.act_id));
 for(const bad of [null,{...h,amendment_chain_status:'UNVERIFIED_AMENDMENT_TEXT'},{...h,base:{...h.base,text_sha256:'bad'}},{...h,engine_validation_errors:1},{...h,publishable:true}])assert.equal(W.buildReview(val,bad,p).source_evidence_attached,false);
 assert.equal(W.buildReview({...val,issues:val.issues.slice(1)},h,p).source_evidence_attached,false);
});
