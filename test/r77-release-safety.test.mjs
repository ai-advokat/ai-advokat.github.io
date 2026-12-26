import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync,existsSync} from 'node:fs';
import {PUBLIC_ASSETS} from '../scripts/verify-pages-release-parity.mjs';
import {zppReviewHold} from '../src/zpp-review-gate.js';
test('every curated Pages file is verified after branch delivery; main environment gate retained',()=>{
 const s=readFileSync('.github/workflows/sync-pages-runtime.yml','utf8');
 const files=s.match(/files=\(\s*\n([\s\S]*?)\n\s*\)/)[1].trim().split(/\s+/);
 const verified=s.match(/for f in (.+); do\n\s+main_blob=/)[1].trim().split(/\s+/);
 assert.equal(new Set(files).size,files.length);
 assert.deepEqual([...verified].sort(),[...files].sort());
 for(const p of files)assert.ok(existsSync(p),p);
 for(const [p] of PUBLIC_ASSETS)assert.ok(files.includes(p),p);
 assert.match(s,/environment: production/);
 assert.match(s,/test "\$GITHUB_REF" = "refs\/heads\/main"/);
 assert.match(s,/test "\$current_main" = "\$GITHUB_SHA"/);
});
test('invalid dates cannot bypass the ZPP review hold',()=>{
 for(const d of ['2026-02-30','2026-00-01','2026-99-99','2026-04-31','2026-13-01','2026-2-1']){
  assert.equal(zppReviewHold('mk:zpp',d).error,'zpp_reference_date_required',d);
 }
 assert.equal(zppReviewHold('mk:zpp','2024-02-29'),null);
 assert.equal(zppReviewHold('mk:zpp','2027-01-16').classification,'HOLD');
});

import {checkZppBytes} from '../scripts/r77-check-zpp-source-bytes.mjs';
test('HTTP error text is never accepted as original PDF and unreviewed bytes cannot authorize import',()=>{
 assert.equal(checkZppBytes('7/2011',Buffer.from('HTTP 503')).status,'INVALID_OR_MISSING_PDF');
 const fake=Buffer.from('%PDF-1.4\n'+'x'.repeat(120)+'\n%%EOF');
 assert.equal(checkZppBytes('7/2011',fake).status,'DIGEST_MISMATCH');
 assert.equal(checkZppBytes('124/2015',fake).status,'NO_INDEPENDENT_REFERENCE_DIGEST');
 assert.equal(checkZppBytes('151/2026',fake).importAuthorized,false);
});
