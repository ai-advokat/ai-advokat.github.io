import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
const d=JSON.parse(fs.readFileSync('data/gazette-synthetic-motors-r93.json','utf8'));
const h=fs.readFileSync('sluzben-vesnik/motors/index.html','utf8');
test('four motors have independent truthful states and 4 actual cycles',()=>{
 assert.deepEqual(d.motors.map(x=>x.motor),['M1_DISCOVERY','M2_INTAKE','M3_EVIDENCE','M4_AUDIT']);
 assert.deepEqual(d.motors.map(x=>x.status),['PASS_LOCAL','ACCESS_HOLD','REVIEW_HOLD','PASS_LOCAL']);assert.equal(d.cycle_history.sequence,4);
 assert.equal(d.archive.catalogue_records,8957);assert.equal(d.archive.pdf_candidates,4);assert.equal(d.archive.scoped_article_heading_locators,972);
});
test('concrete local recovery simulation is recorded without live corpus change',()=>{
 assert.equal(d.isolated_recovery.test_only,true);assert.equal(d.isolated_recovery.real_archive_untouched,true);assert.equal(d.isolated_recovery.detected_corrupt_objects,1);assert.equal(d.isolated_recovery.locators_held,453);assert.equal(d.isolated_recovery.exact_original_restorations,1);assert.equal(d.isolated_recovery.restored_locators,972);assert.equal(d.isolated_recovery.incomplete_checkpoint_recovered,true);
});
test('real search additions are URL candidates and not claimed PDF downloads',()=>{
 assert.equal(d.actual_search.current_historical_url_candidates-d.actual_search.previous_historical_url_candidates,6);assert.equal(d.actual_search.new_pdf_downloads,0);assert.equal(d.motors[1].network.requests,0);assert.equal(d.motors[1].network.status,'HOLD_ACCESS_TERMS_NOT_VERIFIED');
});
test('synthesis holds incomplete coverage, legal authority and external handoff',()=>{
 assert.equal(d.synthetic_algorithm.human_gate_required,true);assert.equal(d.synthetic_algorithm.current_law_eligible,false);assert.equal(d.synthetic_algorithm.production_changed,false);assert.equal(d.synthetic_algorithm.publishable,false);assert.equal(d.synthetic_algorithm.full_archive_complete_claim,false);assert.equal(d.motors[2].amendment_chain_verified,false);assert.equal(d.motors[2].structural_errors_in_R91_review,15);assert.equal(d.motors[2].zoki_external_build_verified,false);
});
test('dashboard reflects actual proof and no live-status misrepresentation',()=>{
 assert.match(h,/PRIVATE HOLD/);assert.match(h,/Ова не е live продукциска табла/);assert.match(h,/453 локации привремено HOLD/);assert.match(h,/972 локации обновени/);assert.ok(h.includes(d.cycle_history.event_sha256));assert.match(h,/noindex,nofollow/);assert.doesNotMatch(h,/<script|<form|<button/i);
 assert.match(fs.readFileSync('sluzben-vesnik/index.html','utf8'),/\/sluzben-vesnik\/motors\//);
});
