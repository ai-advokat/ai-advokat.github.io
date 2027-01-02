import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import worker from '../src/index.js';
import {namesZpp,zppReviewHold} from '../src/zpp-review-gate.js';

test('bounded names and exact comparison mapping without version selection',()=>{
  for(const q of ['ЗПП','mk:zpp','Законот за парничната постапка']) assert.ok(namesZpp(q));
  for(const q of ['ЗКП','член 184','anythingzpp']) assert.ok(!namesZpp(q));
  assert.equal(zppReviewHold('mk:zkp','2027-01-18'),null);
  assert.equal(zppReviewHold('mk:zpp','2026-11-11'),null);
  for(const d of [null,'2027-01-16','2027-01-17','2027-01-18','2027-02-01']){
    const p=zppReviewHold('mk:zpp',d);
    assert.equal(p.classification,'HOLD');
    assert.deepEqual(p.articleMap.entries.map(x=>[x.historic,x.candidate]),[[184,183],[274,284],[322,342]]);
    assert.equal(p.source.documentPage,59);assert.equal(p.source.documentPageVerified,true);
    assert.match(p.message,/првостепена пресуда.+укината/);
    assert.equal(p.selectedVersion,undefined);
  }
});
for(const path of ['/api/chat','/api/bot']){
  test(path+' returns the clarification before invoking a provider',async()=>{
    const r=await worker.fetch(new Request('https://fixture.invalid'+path,{
      method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({q:'Кој закон се применува според ЗПП?'})
    }),{EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',AI:{run(){assert.fail('no provider call');}}},{});
    assert.equal(r.status,409);
    const p=await r.json();
    assert.equal(p.error,'zpp_reference_date_required');
    assert.equal(p.privacy.providerCalled,false);
    assert.equal(p.privacy.quotaConsumed,false);
  });
}
test('UI attaches LDBIS to its date and distinguishes the number mapping from substitution',()=>{
  const html=readFileSync(new URL('../index.html',import.meta.url),'utf8');
  assert.match(html,/ЛДБИС наведува 18\.01\.2027/);
  assert.match(html,/LDBIS lists 18 January 2027/);
  assert.match(html,/184 → 183, 274 → 284, 322 → 342/);
  assert.match(html,/not automatic substitutions/);
});
