import test from 'node:test';
import assert from 'node:assert/strict';
import {ZPP_ANCHORS,normaliseForComparison,bodyDigest,reviewZppRecords,mapExistingConsolidator} from '../scripts/review-zpp-handoff.mjs';

const body='Тест, не правен текст.';
const digest='1'.repeat(64);
const row={edition:'151/2026',number:'183',page:47,pdfSha256:digest,body};
const anchor={edition:row.edition,number:row.number,page:row.page,pdf_sha256:digest,body_sha256:bodyDigest(body)};
const review=(rows)=>reviewZppRecords(rows,row.edition,[anchor]);
test('reference matching never issues release or applicability authority',()=>{
  const p=review([{...row,body:'   Тест,  не правен текст.\n'}]);
  assert.equal(p.status,'MATCHES_REFERENCE_ONLY');
  assert.equal(p.importAuthorised,false);
  assert.equal(p.publishable,false);
  assert.equal(p.legalApplicability,'NOT_VERIFIED');
});
test('official reference keys never mix historic and new article numbers',()=>{
  assert.deepEqual(ZPP_ANCHORS.filter(x=>x.edition==='7/2011').map(x=>x.number),['184','274','322']);
  assert.deepEqual(ZPP_ANCHORS.filter(x=>x.edition==='151/2026').map(x=>x.number),['183','284','342']);
  assert.ok(ZPP_ANCHORS.filter(x=>x.edition==='7/2011').every(x=>x.reference_matches===true));
});
test('duplication, missing evidence, wrong edition/page/hash and text damage all hold',()=>{
  for(const [rows,reason] of [
    [[], 'MISSING_ARTICLE'],[[row,row], 'DUPLICATE_ARTICLE'],
    [[{...row,edition:'7/2011'}],'WRONG_SOURCE_EDITION'],
    [[{...row,editorialNumber:'184'}],'EDITORIAL_NUMBER_DIFFERS'],
    [[{...row,page:48}],'WRONG_SOURCE_PAGE'],
    [[{...row,pdfSha256:'2'.repeat(64)}],'SOURCE_PDF_HASH_MISMATCH'],
    [[{...row,body:'Тест не правен текст.'}],'ARTICLE_TEXT_DIFFERS'],
    [[{...row,body:'Тест,'}],'ARTICLE_TEXT_DIFFERS'],
    [[{...row,body:null}],'ARTICLE_TEXT_MISSING_OR_TOO_LONG']
  ]){
    const p=review(rows);
    assert.equal(p.status,'HOLD',reason);
    assert.ok(p.checks[0].reasons.includes(reason),reason);
  }
});
test('existing working export cannot self-approve or invent source fields',()=>{
  const data={schema:'aiadvokat-consolidator-review-r01',publishable:true,candidate:{articles:[{number:'183',raw:body,edition:'151/2026',page:47,pdfSha256:digest}]}};
  const p=review(mapExistingConsolidator(data));
  assert.equal(p.status,'HOLD');
  assert.deepEqual(p.checks[0].reasons,['SOURCE_EDITION_MISSING','SOURCE_PAGE_MISSING','SOURCE_PDF_HASH_MISSING']);
  assert.equal(p.publishable,false);
  assert.equal(mapExistingConsolidator({chunks:[]}),null);
});
test('text comparison preserves punctuation and case, but not layout whitespace',()=>{
  assert.equal(normaliseForComparison('  А,  Б.\n'),'А, Б.');
  assert.notEqual(bodyDigest('А, Б.'),bodyDigest('А Б.'));
  assert.notEqual(bodyDigest('А, Б.'),bodyDigest('а, Б.'));
});
