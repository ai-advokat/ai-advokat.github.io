import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {Script} from 'node:vm';
const req=createRequire(import.meta.url),B=req('../assets/gazette-consolidator-bridge.js');
const raw=fs.readFileSync('data/gazette-consolidator-bridge-r91.json','utf8'),m=JSON.parse(raw);
test('R91 pinned manifest: three source candidates, three acts, 972 source locations',async()=>{
 assert.equal(await B.sha(raw),B.PIN);assert.equal((await B.parsePinnedManifest(raw)).counts.article_heading_locators,972);
 assert.equal(m.catalogue.historical_total,8638);assert.equal(m.catalogue.missing_original_historical,8636);
 assert.deepEqual(m.acts.map(x=>x.article_count),[519,184,269]);assert.equal(m.catalogue.discovery_candidate_urls,21);
});
test('manifest byte tamper rejected; no current law promotion',async()=>{
 await assert.rejects(B.parsePinnedManifest(raw.replace('PRIVATE_HOLD','APPROVED')),/Хешот/);
 let changed=structuredClone(m);changed.governance.publishable=true;assert.throws(()=>B.validateManifest(changed),/Human Gate/);
 changed=structuredClone(m);changed.acts[0].application_date='2027-01-18';assert.throws(()=>B.validateManifest(changed),/Неусогласени/);
});
test('source identity, locator sequence, bounds and duplicate act checked',()=>{
 for(const fn of [v=>v.sources[0].source_id='wrong',v=>v.acts[0].article_locators[0].pdf_page=999,v=>v.acts[0].article_locators[1].article=1,v=>v.acts.push(v.acts[0]),v=>v.acts[0].source_id=v.sources[2].source_id]){
  const v=structuredClone(m);fn(v);assert.throws(()=>B.validateManifest(v));
 }
});
test('wrong original and fake extraction cannot be accepted',async()=>{
 const a=m.acts[0],s=m.sources.find(x=>x.source_id===a.source_id);
 const b={schema:'aiadvokat-gazette-private-act-r91/v1',review_status:'PRIVATE_HOLD',act_id:a.act_id,source_id:s.source_id,source_sha256:s.source_sha256,text_sha256:a.text_sha256,text_chars:a.text_chars,article_count:a.article_count,article_locators:a.article_locators,extraction_profile:a.extraction_profile,text:'X'.repeat(a.text_chars),legal_applicability_verified:false,current_law_eligible:false,publishable:false};
 await assert.rejects(B.verifyBundle(m,b,new ArrayBuffer(5)),/Работниот текст/);
 await assert.rejects(B.verifyBundle(m,{...b,publishable:true},new ArrayBuffer(5)),/Неподдржан/);
 const alternate=structuredClone(m);alternate.catalogue.historical_total=1;await assert.rejects(B.verifyBundle(alternate,b,new ArrayBuffer(5)),/точната R91/);
});
test('exact trace: ZPP article 517 on p59 col2; nonexistent article is null',()=>{
 const a=m.acts[0],s=m.sources.find(x=>x.source_id===a.source_id);
 const e={...a,issue:s.issue,issue_date:s.issue_date,source_sha256:s.source_sha256};
 const t=B.trace(e,517);assert.equal(t.issue,'151/2026');assert.equal(t.pdf_page,59);assert.equal(t.column,2);assert.equal(t.locator_kind,'article_heading');assert.equal(B.trace(e,520),null);
});
test('handoff is HOLD, rejects stale inputs, and does not promote amendments',()=>{
 const a=m.acts[0],s=m.sources.find(x=>x.source_id===a.source_id);
 const e={manifest_sha256:B.PIN,source_pdf_byte_match:true,working_extraction_hash_match:true,current_law_eligible:false,publishable:false,source_sha256:s.source_sha256,act_id:a.act_id};
 const h=B.createHandoff(e,'same','same','amendment',{validation:{counts:{error:5}}});
 assert.equal(h.amendment_chain_status,'UNVERIFIED_AMENDMENT_TEXT');assert.equal(h.engine_validation_errors,5);assert.equal(h.current_law_eligible,false);assert.equal(h.publishable,false);
 assert.equal(B.createHandoff(e,'edited','same','',null),null);
 assert.equal(B.createHandoff({...e,source_pdf_byte_match:false},'same','same','',null),null);
});
test('source-backed operation proposal cannot apply absent actual amendment evidence',()=>{
 const p={schema:'aiadvokat-consolidator-change-proposal-r91/v1',base_act_id:m.acts[0].act_id,current_law_eligible:false,publishable:false,operations:[{operation_id:'op1',kind:'replace_article',target_article:517,source_act_id:m.acts[1].act_id,entry_into_force:'2027-01-18',application_date:'2027-01-17'}]};
 const x=B.reviewChangeProposal(m,p);assert.equal(x.operations_applied,0);assert.ok(x.reasons.includes('AMENDMENT_SOURCE_NOT_REVIEWED'));assert.ok(x.reasons.includes('TEMPORAL_CONFLICT'));assert.equal(x.accepted_for_application,false);
 p.operations[0].target_article=900;p.current_law_eligible=true;p.operations[0].application_date=null;
 const y=B.reviewChangeProposal(m,p);assert.ok(y.reasons.includes('TARGET_LOCATOR_MISSING'));assert.ok(y.reasons.includes('TEMPORAL_EVIDENCE_MISSING'));assert.ok(y.reasons.includes('UNAUTHORIZED_PROMOTION'));
});
test('existing Consolidator UI links evidence, no new PDF POST, old gate retained',()=>{
 const html=fs.readFileSync('consolidator/index.html','utf8'),ui=fs.readFileSync('assets/gazette-consolidator-bridge-ui.js','utf8');
 assert.match(html,/id="r91SourceBridge"/);assert.match(html,/sourcePageEvidence:'NOT_VERIFIED'/);assert.match(html,/sourceBridge:window.R91GazetteEvidence/);
 assert.match(ui,/pdf.arrayBuffer\(\)/);assert.doesNotMatch(ui,/method:\s*['"]POST/);assert.match(ui,/baseText.*dispatchEvent/);
 for(const a of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(a[1]);new Script(ui);
});
