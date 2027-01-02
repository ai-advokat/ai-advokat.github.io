import test from 'node:test';
import assert from 'node:assert/strict';
import worker from '../src/index.js';
import {zppReviewHold} from '../src/zpp-review-gate.js';
test('court corroboration is distinct from original Gazette intake and cannot select law',()=>{
  for(const date of [null,'2026-02-30','2027-01-16','2027-01-17','2027-01-18','2028-01-18']){
    const p=zppReviewHold('mk:zpp',date);
    assert.equal(p.classification,'HOLD');
    assert.equal(p.providerCalled,false);
    assert.deepEqual(p.versions,[]);
    assert.equal(p.selectedVersion,undefined);
    const e=p.transitionEvidence;
    assert.equal(e.originalPdfVerified,false);
    assert.equal(e.legalReviewRequired,true);
    assert.equal(e.dateSelectionAuthorized,false);
    assert.equal(e.articleImportAuthorized,false);
    assert.equal(e.registry.applicationDateListed,'2027-01-18');
    assert.equal(e.quarantineFrom,'2027-01-16');
    assert.equal(e.court.decision,'У.бр.106/2026');
    assert.deepEqual(e.provisions.map(x=>[x.article,x.status]),[[517,'operator_supplied_original_page_checked'],[518,'original_page_checked_and_court_corroborated'],[519,'original_page_checked_and_court_corroborated']]);
    assert.match(e.provisions[0].summary,/првостепена пресуда/);
    assert.equal(e.originalPdfReceived,true);assert.equal(e.originalPageContentVerified,true);assert.equal(e.document.pdfPage,59);assert.equal(e.document.certificateTrustVerified,false);
    assert.deepEqual(e.provisions[1].priorGazetteIssues,['79/2005','110/2008','83/2009','116/2010','124/2015']);
    assert.equal(e.provisions[2].generalMonths,6);
    assert.equal(e.provisions[2].exceptionMonths,18);
    assert.equal(e.provisions[2].exceptionArticle,103);
    assert.equal(p.source.documentPageVerified,true);assert.equal(p.source.documentPage,59);
    assert.equal(p.articleMap.verificationStatus,'candidate_heading_locators_verified_mapping_not_approved');
  }
  assert.equal(zppReviewHold('mk:zpp','2026-11-11'),null);
  assert.equal(zppReviewHold('mk:zkp','2027-01-18'),null);
});
for(const path of ['/api/chat','/api/bot']){
 test(path+' surfaces provisional evidence without provider or quota use',async()=>{
  let calls=0;
  const r=await worker.fetch(new Request('https://fixture.invalid'+path,{
    method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:'Кој ЗПП важи за 18.01.2027?'})
  }),{EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',AI:{run(){calls++;throw Error('provider must not run');}}},{});
  assert.equal(r.status,409);
  const p=await r.json();
  assert.equal(calls,0);
  assert.equal(p.privacy.providerCalled,false);
  assert.equal(p.privacy.quotaConsumed,false);
  assert.equal(p.transitionEvidence.originalPdfVerified,false);assert.equal(p.transitionEvidence.originalPageContentVerified,true);
  assert.match(p.message,/У\.бр\.106\/2026/);
  assert.match(p.message,/чл\. 103/);
 });
}
