import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('../assets/legal-formatter-v10.4/lfcore.js');
const parse=(body)=>C.parseBaseLaw('ЗАКОН ЗА ТЕСТ\n'+body,{letteredSectionTail:true});
const flags=(law)=>C.validate(law,[]).issues;
test('wrapped cross-references remain in body, not title or paragraph markers',()=>{
  for(const body of ['Против решението од членот 12 став\n(3), 14 став (2) не е дозволена жалба.','Непостапувањето во членот 11 ставови (9) и\n(10) претставува прекршок.']){
    const l=parse('Член 1\n'+body);const a=l.articles[0];
    assert.equal(a.title,null);assert.equal(a.paragraphs.length,1);assert.equal(a.paragraphs[0].number,null);
    assert.equal(a.paragraphs[0].text,body.replace('\n',' '));assert.equal(flags(l).filter(i=>i.severity==='error').length,0);
  }
});
test('reference wrapping in enumerated point retains the point and reference',()=>{
 const l=parse('Член 1\nОдлучувањето се врши, ако:\n1) постои основ согласно член 3 став\n(2) од овој закон;\n2) постои друга причина.');
 assert.equal(l.articles[0].paragraphs[0].points.length,2);
 assert.match(l.articles[0].paragraphs[0].points[0].text,/став \(2\)/);
});
test('explicit second paragraph preserved and missing source first marker stays a warning',()=>{
 const l=parse('Член 1\nСе изрекува глоба за прекршок, доколку:\n- не се изврши дејствие (член 2 став\n(10) од овој закон).\n(2) Глоба се изрекува и за друг прекршок.');
 const a=l.articles[0];assert.deepEqual(a.paragraphs.map(p=>p.number),[null,'2']);
 assert.match(a.paragraphs[0].alineas[0].text,/став \(10\)/);
 assert.ok(flags(l).some(i=>i.code==='source_initial_paragraph_number_missing'&&i.severity==='warning'));
});
test('genuine duplicate markers and unrelated grammatical heading leaks still fail',()=>{
 const l=parse('Член 1\n(1) (1) Повторен став.');
 assert.ok(flags(l).some(i=>i.code==='double_paragraph_marker'&&i.severity==='error'));
 const h=parse('Член 1\n(1) Глава XVII Текст на членот.');
 assert.ok(flags(h).some(i=>i.code==='structural_heading_leak'&&i.severity==='error'));
 const r=parse('Член 1\n(1) Постапката се води согласно одредбите од Глава XVII од овој закон.');
 assert.ok(!flags(r).some(i=>i.code==='structural_heading_leak'));
 assert.match(r.articles[0].paragraphs[0].text,/Глава XVII/);
});
test('paired separated headings preserve article title and do not consume normal list',()=>{
 const l=parse('Член 1\n(1) Завршена реченица.\n\n4. Пренос на побарување\n\nа) Општи одредби\n\nВид на пренос\n\nЧлен 2\n(1) Следна реченица.');
 assert.equal(l.articles[0].paragraphs[0].text,'Завршена реченица.');
 assert.deepEqual(l.articles[1].precedingStructure.map(x=>x.text),['4. Пренос на побарување','а) Општи одредби']);
 assert.equal(l.articles[1].preArticleHeading,'Вид на пренос');
 const n=parse('Член 1\n(1) Доказите се доставуваат:\n4. Документ\nа) Потврда.\nЧлен 2\n(1) Следна реченица.');
 assert.match(n.articles[0].raw,/Документ/);assert.equal(n.articles[1].precedingStructure.length,0);
});
test('chapter anchored compact numbering and long title remain ordered before the next article',()=>{
 const long='Квалификационен испит и испит за рангирање за извршители, испит за заменици извршители и стручен испит за проверка на знаењата на извршителите';
 for(const heading of ['1.Извршување врз хартии од вредност',long]){
  const l=parse('Член 1\n(1) Завршена реченица.\n\nДЕЛ ТРЕТИ\n\nГлава дваесет и седма\n\n'+heading+'\n\nУслови за полагање\n\nЧлен 2\n(1) Следна реченица.');
  assert.equal(l.articles[0].paragraphs[0].text,'Завршена реченица.');
  assert.deepEqual(l.articles[1].precedingStructure.map(x=>x.text),['ДЕЛ ТРЕТИ','Глава дваесет и седма',heading]);
  assert.equal(l.articles[1].preArticleHeading,'Услови за полагање');
 }
});
test('recorded R94 private browser proof closes only structural findings, not legal release',()=>{
 const fs=createRequire(import.meta.url)('node:fs');
 const p=JSON.parse(fs.readFileSync(new URL('../data/gazette-consolidator-browser-evidence-r94.json',import.meta.url)));
 assert.equal(p.proof.reduce((n,a)=>n+a.articles,0),972);
 assert.equal(p.proof.reduce((n,a)=>n+a.validationErrors,0),0);
 assert.equal(p.proof.reduce((n,a)=>n+a.validationWarnings,0),64);
 assert.equal(p.fidelity.reduce((n,a)=>n+a.affected_articles_exact_character_conservation.length,0),13);
 assert.ok(p.fidelity.every(a=>a.baseline_sha256===a.ordered_article_and_heading_nonwhitespace_sha256));
 assert.equal(p.review_queue.length,15);assert.ok(p.review_queue.every(x=>x.human_legal_review_required));
 assert.equal(p.review_status,'PRIVATE_HOLD');assert.equal(p.legal_authority_approved,false);assert.equal(p.source_documents_republished,false);
 assert.ok(p.proof.every(a=>a.classification.includes('HUMAN GATE')));
});
