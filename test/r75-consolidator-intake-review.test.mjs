import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {createRequire} from 'node:module';
import {Script} from 'node:vm';
const req=createRequire(import.meta.url);
const G=req('../assets/consolidator-intake-review.js');
const C=req('../assets/legal-formatter-v10.4/lfcore.js');
test('large local input is whole; ambiguous converted and malformed payloads stop without truncation',()=>{
  const long='А'.repeat(363460)+'\nЧлен 519\nКрај.';
  assert.equal(G.checkText(long),long);
  assert.throws(()=>G.checkText(long,{converted:true}),/скратување/);
  assert.throws(()=>G.checkText('А'.repeat(G.MAX_TEXT_CHARS+1)),/локалниот лимит/);
  assert.throws(()=>G.parseTextJson('{"articles":[{"number":1}]}'),/структуриран извоз/);
  assert.throws(()=>G.parseTextJson('["Член 1",{}]'),/само текстуални/);
  assert.throws(()=>G.parseTextJson('{"text":"A","content":"B"}'),/едно јасно поле/);
  assert.equal(G.parseTextJson(JSON.stringify({text:long})),long);
});
test('paired layout subheadings leave the previous article without moving ordinary lists',()=>{
  const raw='ЗАКОН ЗА ПАРНИЧНАТА ПОСТАПКА\nЧлен 37\n(1) Цела реченица.\n                 5. Месна надлежност\n\n                 a) Општа месна надлежност\n\nЧлен 38\n(1) Следен член.';
  const base=C.parseBaseLaw(raw,{letteredSectionTail:true});
  assert.equal(base.articles[0].paragraphs[0].text,'Цела реченица.');
  assert.deepEqual(base.articles[1].precedingStructure.map(x=>x.text),['5. Месна надлежност','a) Општа месна надлежност']);
  const normal=C.parseBaseLaw(raw.replace('                 5. Месна надлежност\n\n                 a) Општа месна надлежност','а) Доказите се доставуваат'),{letteredSectionTail:true});
  assert.equal(normal.articles[1].precedingStructure.length,0);
  assert.match(normal.articles[0].raw,/Доказите се доставуваат/);
});
test('structural errors, missing evidence and unapplied amendments never claim readiness',()=>{
  const base={base:'Основен',amendments:'',con:{law:{articles:[{number:1}]},operations:[]},validation:{issues:[],counts:{}},fidelity:{clean:true},workflow:{allResolved:true}};
  const ok=G.assess(base);
  assert.equal(ok.classification,'WORKING_COPY');
  assert.equal(ok.publishable,false);
  for(const [changed,reason] of [[{validation:{issues:[{severity:'error'}],counts:{error:1}}},'VALIDATION_ERRORS'],[{amendments:'Непрепозната измена'},'AMENDMENT_NOT_RECOGNISED'],[{fidelity:null},'FIDELITY_NOT_PROVEN'],[{workflow:{allResolved:false}},'EDITORIAL_PENDING']]){
    const p=G.assess({...base,...changed});
    assert.equal(p.classification,'HOLD');
    assert.ok(p.reasons.includes(reason));
    assert.equal(p.humanGateRequired,true);
  }
});
test('existing Consolidator loads intake guard, invalidates edited results and labels review-only export',()=>{
  const page=fs.readFileSync('consolidator/index.html','utf8');
  assert.match(page,/consolidator-intake-review\.js/);
  assert.doesNotMatch(page,/\.slice\(0,180000\)/);
  assert.match(page,/revision!==importRevision\[targetId\]/);
  assert.match(page,/REVIEW-ONLY\.json/);
  assert.match(page,/sourcePageEvidence:'NOT_VERIFIED'/);
  for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
});
