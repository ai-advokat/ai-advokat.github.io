import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdtemp,rm,readdir} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {inventory,stageReview} from '../scripts/r78-stage-pages-review.mjs';
import {priorDigests,compareIntake,inspectIntake} from '../scripts/r78-check-zpp-intake.mjs';
const sha='a'.repeat(40);
test('R78 verifies exact production curated inventory without delivery',async()=>{
 const yaml=await readFile('.github/workflows/sync-pages-runtime.yml','utf8');
 assert.equal(inventory(yaml).length,83);
 assert.throws(()=>inventory(yaml.replace('            index.html','            ../index.html')),/mismatch/);
 assert.throws(()=>inventory(yaml.replace('            index.html','            academy/index.html')),/mismatch/);
});
test('complete isolated disk copy, no prod marker or authorization',async()=>{
 const dir=await mkdtemp(join(tmpdir(),'r78-pages-test-'));
 try{const dest=join(dir,'review');const m=await stageReview({sourceRoot:process.cwd(),outputDir:dest,candidateSha:sha});
  assert.equal(m.assets.length,83);assert.equal(m.authorized,false);assert.equal(m.productionTouched,false);
  assert.equal((await readdir(dest)).includes('pages-release.txt'),false);
  await assert.rejects(stageReview({sourceRoot:process.cwd(),outputDir:dest,candidateSha:sha}));
  await assert.rejects(stageReview({sourceRoot:process.cwd(),outputDir:join(process.cwd(),'forbidden'),candidateSha:sha}));
 }finally{await rm(dir,{recursive:true,force:true});}
});
test('three prior R75 source digests captured, all missing or unrelated bytes HOLD',async()=>{
 assert.deepEqual(Object.keys(priorDigests),['7/2011','124/2015','151/2026']);
 const recorded=await readFile('docs/public-layer/R75_CONSOLIDATOR_INTAKE_REVIEW.md','utf8');
 for(const digest of Object.values(priorDigests))assert.ok(recorded.includes(digest));
 const fake=Buffer.from('%PDF-1.4\n'+'a'.repeat(110)+'\n%%EOF');
 for(const e of Object.keys(priorDigests)){assert.equal(compareIntake(e,fake).status,'DIGEST_MISMATCH');assert.equal(compareIntake(e,Buffer.from('503')).status,'INVALID_OR_MISSING_PDF');}
 const result=await inspectIntake(['not-available','not-available','not-available']);
 assert.equal(result.status,'HOLD');assert.equal(result.byteIdentityAllMatch,false);assert.equal(result.importAuthorized,false);
});

import {reviewReadiness} from '../scripts/r78-review-readiness.mjs';
test('R78 denies inherited synthetic-ready fixture without added evidence and FREE',async()=>{
 const fixture=JSON.parse(await readFile('release/r75-acceptance/synthetic-ready.json','utf8'));
 const curated=inventory(await readFile('.github/workflows/sync-pages-runtime.yml','utf8'));
 const r=reviewReadiness(fixture,curated);
 assert.equal(r.status,'HOLD');assert.equal(r.authorized,false);
 assert.ok(r.issues.some(i=>i.includes('FREE')));
 assert.ok(r.issues.some(i=>i.includes('124/2015')));
 assert.ok(r.issues.some(i=>i.includes('branch parity')));
});

const r78Required=['assets/zpp-timeline.js','assets/legal-formatter-v10.4/lfcore.js','assets/consolidator-intake-review.js','assets/analytics.js','assets/legal-base.js','assets/bot-device-access.mjs'];
test('R78 dependency inventory: even matching 83-path lists cannot omit a required runtime',async()=>{
 const yaml=await readFile('.github/workflows/sync-pages-runtime.yml','utf8');
 const paths=inventory(yaml);
 for(const [i,path] of r78Required.entries()){
  assert.ok(paths.includes(path));
  assert.ok(yaml.includes('node --check '+path));
  const replacement='assets/synthetic-replacement-'+i+'.js';
  const missing=yaml.replace('            '+path+'\n','            '+replacement+'\n').replace(' '+path+' ',' '+replacement+' ');
  assert.throws(()=>inventory(missing),/curated_inventory_mismatch/);
 }
});
