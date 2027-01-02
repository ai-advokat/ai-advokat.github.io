import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
const req=createRequire(import.meta.url),X=req('../assets/gazette-private-chunks-r97.js'),C=req('../assets/legal-formatter-v10.4/lfcore.js');
const fixture=async text=>({manifest_sha256:'34835d5e53dbb1626e6c159f7de1aba3c2d6265cb8c18753496f7ef4e72aa951',source_pdf_byte_match:true,working_extraction_hash_match:true,current_law_eligible:false,publishable:false,human_gate_required:true,source_sha256:'a'.repeat(64),text_sha256:await X.sha(text),act_id:'synthetic-review-fixture',source_id:'synthetic-source',issue:'1/2000',issue_date:'2000-01-01',article_count:2,article_locators:[{article:1,pdf_page:1,column:1},{article:2,pdf_page:2,column:2}]});
test('complete exact native article body and every paragraph/point, no trailing next heading or quote rewrite',async()=>{
 const text='ЗАКОН ЗА ТЕСТ\nЧлен 1\n(1) Во “пример” се применува одредба:\n1) Прв услов;\n2) Втор услов.\n(2) Следниот услов е исполнет.\n\nДруг наслов\n\nЧлен 2\nПостапката се врши согласно член 1 од овој закон.\n';
 const v=await fixture(text),x=await X.buildIndex(v,text,C);assert.equal(x.summary.assembled_articles,2);
 const a=await x.article(1);assert.equal(a.status,'SOURCE_WORKING_COPY');assert.match(a.native_text,/“пример”/);assert.doesNotMatch(a.native_text,/Друг наслов/);
 assert.equal(a.native_text,a.chunks.map(c=>c.text).join(''));assert.equal(await X.sha(a.native_text),a.sha256);assert.equal(a.current_law_authority,false);
 assert.equal((await x.article(1,{number:'2'})).native_text.trim(),'(2) Следниот услов е исполнет.');
 assert.equal((await x.article(1,{number:'1',point:'2'})).native_text.trim(),'2) Втор услов.');
 assert.equal((await x.article(1,{number:'9'})).status,'HOLD');
 assert.equal((await x.article(2)).analysis.referenced_article_numbers[0],'1');
 assert.equal((await x.fullAct()).native_text,text);assert.equal(x.lawAnalysis.legal_interpretation_performed,false);
 for(const c of a.chunks)assert.equal(c.text,text.slice(c.source_offset_start,c.source_offset_end));
});
test('long native paragraph assembly never truncates or repeats chunk content',async()=>{
 const body='Долга одредба '+('законска одредба '.repeat(520))+'завршува.';
 const text='ЗАКОН ЗА ТЕСТ\nЧлен 1\n(1) '+body+'\nЧлен 2\nКрај.\n';
 const x=await X.buildIndex(await fixture(text),text,C);const a=await x.article(1);
 assert.ok(a.chunks.length>2);assert.ok(a.chunks.every(c=>c.text.length<=X.MAX_CHARS));
 assert.equal(a.native_text.trim(),'(1) '+body);assert.equal(a.chunks.map(c=>c.text).join(''),a.native_text);
});
test('unverified or altered input rejected; search normalization does not rewrite original text',async()=>{
 const text='ЗАКОН ЗА ТЕСТ\nЧлен 1\nПривременo решение.\nЧлен 2\nКрај.\n',v=await fixture(text);
 await assert.rejects(X.buildIndex({...v,source_pdf_byte_match:false},text,C),/проверен оригинал/);
 await assert.rejects(X.buildIndex(v,text+'x',C),/изменет/);
 const x=await X.buildIndex(v,text,C);assert.equal(x.search('привремено').total,1);assert.match((await x.article(1)).native_text,/Привременo/);
 assert.equal((await x.article(999)).status,'HOLD');assert.equal(x.search('no-such-term').total,0);
});
test('duplicate point markers across paragraphs demand exact qualification, no inferred choice',async()=>{
 const text='ЗАКОН ЗА ТЕСТ\nЧлен 1\n(1) Услови:\n1) Прва точка.\n(2) Други услови:\n1) Втора точка.\nЧлен 2\nКрај.\n';
 const x=await X.buildIndex(await fixture(text),text,C);assert.equal((await x.article(1,{point:'1'})).status,'HOLD');assert.equal((await x.article(1,{number:'2',point:'1'})).native_text.trim(),'1) Втора точка.');
});
test('actual private proof counts and source gate remain explicit',()=>{
 const fs=req('node:fs'),p=JSON.parse(fs.readFileSync('data/gazette-private-chunk-evidence-r97.json','utf8'));
 const sum=k=>p.proof.reduce((n,a)=>n+a[k],0);
 assert.equal(sum('articles'),972);assert.equal(sum('chunks'),3698);assert.equal(sum('paragraphs'),3048);assert.equal(sum('completeParagraphSelections'),3048);assert.equal(sum('points'),381);assert.equal(sum('completePointSelections'),381);assert.equal(sum('alineas'),265);
 assert.ok(p.proof.every(a=>a.fullActExact&&a.lawAnalysis.legal_interpretation_performed===false));assert.ok(p.browser.proof.every(a=>a.full_act_export_exact_sha256&&a.point_exact&&a.unverified_amendment_invalidates));
 assert.equal(p.browser.post_requests,0);assert.equal(p.browser.external_requests,0);assert.equal(p.legal_authority_approved,false);assert.equal(p.publishable,false);assert.equal(p.source_text_republished,false);
});
