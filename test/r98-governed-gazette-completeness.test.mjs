import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import core from '../src/index.js';
import {createD1} from './d1-shim.mjs';
import {findGovernedGazetteChunks,scoreGazetteChunk,gazetteChunksToContext,parseGovernedSourceArticleRequest} from '../src/gazette-chunks.js';
const sha=t=>createHash('sha256').update(t).digest('hex'),root='https://aiadvokat16.mk';
const first='Синтетички пример. Прв дел.',second='дел. Втор дел.',full=first+second.slice(4);
function seed(raw,{year=2016,issue='72',date='2016-04-12',act='2060',article='169',policy='source_text_authorized',issueReview='approved',actReview='reviewed',articleReview='reviewed',text=full,parts=[{text:first,before:0,after:4},{text:second,before:4,after:0}],key='mk:synthetic-test',title='Синтетички тест акт'}={}){
 const url='https://slvesnik.com.mk/Issues/'+sha(year+issue).slice(0,32)+'.pdf';
 let i=raw.prepare('SELECT id FROM gazette_issues WHERE year=? AND issue_number=? AND publication_name=?').get(year,issue,'ТЕСТ ИЗДАНИЕ');
 const issueId=i?.id??Number(raw.prepare("INSERT INTO gazette_issues(publication_name,year,issue_number,issue_date,source_url,source_sha256,source_access_class,human_review_status) VALUES(?,?,?,?,?,?,?,?)").run('ТЕСТ ИЗДАНИЕ',year,issue,date,url,sha('fixture '+year+issue),'official_public',issueReview).lastInsertRowid);
 const actId=Number(raw.prepare("INSERT INTO gazette_acts(issue_id,source_key,act_number,title,canonical_instrument_key,human_review_status) VALUES(?,?,?,?,?,?)").run(issueId,'test-'+act,act,title,key,actReview).lastInsertRowid);
 const articleId=Number(raw.prepare("INSERT INTO gazette_act_articles(act_id,article_number,text_sha256,text_storage_policy,human_review_status) VALUES(?,?,?,?,?)").run(actId,article,sha(text),policy,articleReview).lastInsertRowid);
 const ins=raw.prepare(`INSERT INTO gazette_article_chunks(article_id,act_id,issue_id,chunk_key,chunk_order,chunk_kind,article_number,text_content,text_sha256,char_count,overlap_before_chars,overlap_after_chars,source_url,source_issue_number,source_issue_date,source_publication_name,canonical_instrument_key,authority_class,human_review_status,runtime_eligible,current_law_eligible,superseded) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`);
 parts.forEach((p,i)=>ins.run(articleId,actId,issueId,'fixture-'+actId+'-'+(i+1),i+1,'article_text',article,p.text,sha(p.text),Array.from(p.text).length,p.before,p.after,url,issue+'/'+year,date,'ТЕСТ ИЗДАНИЕ',key,'official_gazette_source','reviewed',1,1,0));
 return {issueId,actId,articleId,url,text};
}
function setup(){const {raw,d1}=createD1();return {raw,env:{DB:d1,EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',RATE_LIMIT_SALT:'a'.repeat(64)}};}
async function bot(env,route,q,extra={}){const r=await core.fetch(new Request(root+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.20'},body:JSON.stringify({q,mode:'auto',...extra})}),env,{});return [r.status,await r.json()]}
test('reconstruct all overlapping chunks exactly; reviewed source not current law; provenance complete',async()=>{
 const s=setup();try{seed(s.raw);const r=await findGovernedGazetteChunks(s.env,'член 169 акт 2060 во 72/2016');assert.equal(r.state,'matched',JSON.stringify(r));assert.equal(r.chunks.length,1);const a=r.chunks[0];assert.equal(a.text_content,full);assert.equal(a.text_sha256,sha(full));assert.equal(a.assembled_chunk_count,2);assert.equal(a.current_law_eligible,0);assert.equal(a.assembly_verified,true);const ctx=gazetteChunksToContext(r);assert.equal(ctx.length,1);assert.match(ctx[0].text,/COMPLETE_SOURCE_ARTICLE=true/);assert.match(ctx[0].text,/CURRENT_LAW_ELIGIBLE=false/);assert.ok(ctx[0].text.includes(full));}
 finally{s.raw.close()}
});
test('no unrelated approval-score matches and no implicit version choosing',async()=>{
 const s=setup();try{seed(s.raw);assert.equal(scoreGazetteChunk({text_content:'Синтетички пример.',current_law_eligible:1,human_review_status:'approved'},'банана'),0);assert.equal((await findGovernedGazetteChunks(s.env,'банана')).state,'no_match');
 seed(s.raw,{act:'2061',title:'Друг синтетички акт'});let r=await findGovernedGazetteChunks(s.env,'член 169 во 72/2016');assert.equal(r.state,'ambiguous');assert.equal(r.chunks.length,0);assert.equal(r.alternatives.length,2);
 r=await findGovernedGazetteChunks(s.env,'член 169 акт 2061 во 72/2016');assert.equal(r.state,'matched');assert.equal(r.chunks[0].act_number,'2061');
 r=await findGovernedGazetteChunks(s.env,'Синтетички пример');assert.equal(r.state,'ambiguous');assert.equal(r.chunks.length,0);
 assert.equal((await findGovernedGazetteChunks(s.env,'член 169 и член 170')).state,'HOLD');
 }finally{s.raw.close()}
});
test('pending middle, wrong hash, missing tail, duplicate order, overlap and source mismatch all fail closed',async()=>{
 for(const [name,mutate,reason] of [
 ['pending',r=>r.exec("UPDATE gazette_article_chunks SET human_review_status='pending',runtime_eligible=0 WHERE chunk_order=2"),'CHUNK_NOT_REVIEWED_OR_ACTIVE'],
 ['bad digest',r=>r.exec("UPDATE gazette_article_chunks SET text_sha256='a' WHERE chunk_order=2"),'CHUNK_HASH_OR_LENGTH_MISMATCH'],
 ['missing tail',r=>r.exec("DELETE FROM gazette_article_chunks WHERE chunk_order=2"),'CHUNK_SEQUENCE_OR_OVERLAP_INVALID'],
 ['duplicate order',r=>r.exec("UPDATE gazette_article_chunks SET chunk_order=1 WHERE chunk_order=2"),'CHUNK_SEQUENCE_OR_OVERLAP_INVALID'],
 ['overlap',r=>r.exec("UPDATE gazette_article_chunks SET overlap_before_chars=3 WHERE chunk_order=2"),'CHUNK_OVERLAP_MISMATCH'],
 ['source URL',r=>r.exec("UPDATE gazette_article_chunks SET source_url='https://example.test/a.pdf' WHERE chunk_order=2"),'CHUNK_SOURCE_BINDING_MISMATCH'],
 ['parent hash',r=>r.exec("UPDATE gazette_act_articles SET text_sha256='"+'b'.repeat(64)+"'"),'COMPLETE_ARTICLE_HASH_MISMATCH'],
 ['cross article',r=>r.exec("UPDATE gazette_article_chunks SET article_number='168' WHERE chunk_order=2"),'CHUNK_RELATIONAL_BINDING_MISMATCH']
 ]){
  const s=setup();try{seed(s.raw);mutate(s.raw);const x=await findGovernedGazetteChunks(s.env,'член 169 акт 2060');assert.equal(x.state,'HOLD',name+JSON.stringify(x));assert.equal(x.reason,reason,name);assert.equal(x.chunks.length,0);assert.equal(gazetteChunksToContext(x).length,0);}finally{s.raw.close()}
 }
});
test('metadata/private source or unreviewed source parents cannot enter model runtime',async()=>{
 for(const opts of [{policy:'source_text_private'},{policy:'metadata_only'},{issueReview:'pending'},{actReview:'pending'},{articleReview:'pending'}]){
  const s=setup();try{seed(s.raw,opts);const r=await findGovernedGazetteChunks(s.env,'член 169 акт 2060');assert.equal(r.state,'no_match');assert.equal(r.chunks.length,0);}finally{s.raw.close()}
 }
});
for(const route of ['/api/chat','/api/bot'])test(route+' exact reviewed-source article lane works without AI; blocked and ambiguous cases do not fall back',async()=>{
 const s=setup();try{
 let [status,b]=await bot(s.env,route,'изворен член 169 акт 2060 72/2016');assert.equal(status,200,JSON.stringify(b));assert.equal(b.gazetteCompleteSourceArticle.state,'no_match');assert.equal(b.performance.providerCalls,0);assert.equal(b.privacy.quotaConsumed,false);
 seed(s.raw);[status,b]=await bot(s.env,route,'изворен член 169 акт 2060 72/2016');assert.equal(status,200,JSON.stringify(b));assert.equal(b.gazetteCompleteSourceArticle.state,'matched');assert.ok(b.answer.includes(full));assert.equal(b.gazetteCompleteSourceArticle.article.text_sha256,sha(full));assert.equal(b.gazetteCompleteSourceArticle.currentLawAuthority,false);assert.equal(b.performance.providerCalls,0);
 seed(s.raw,{act:'2061'});[status,b]=await bot(s.env,route,'изворен член 169 72/2016');assert.equal(status,200);assert.equal(b.gazetteCompleteSourceArticle.state,'ambiguous');assert.equal(b.gazetteCompleteSourceArticle.article,null);assert.ok(!b.answer.includes(full));
 s.raw.exec("UPDATE gazette_article_chunks SET runtime_eligible=0 WHERE act_id=1 AND chunk_order=2");
 [status,b]=await bot(s.env,route,'source article 169 act 2060 72/2016',{outputLanguage:'en'});assert.equal(status,200);assert.equal(b.gazetteCompleteSourceArticle.state,'HOLD');assert.equal(b.gazetteCompleteSourceArticle.article,null);assert.ok(!b.answer.includes(full));assert.equal(b.performance.providerCalls,0);
 assert.equal((await bot(s.env,route,'ЗПП 151/2026'))[0],409);
 assert.equal((await bot(s.env,route,'изворен член 169 акт 2060',{instrument:'ЗПП'}))[0],409);
 assert.equal((await bot(s.env,route,'изворен член 169',{history:[{role:'user',text:'ЕМБГ: 0101000450001'}]}))[0],422);
 }finally{s.raw.close()}
});
test('explicit source grammar does not intercept legal interpretation prompts',()=>{
 assert.ok(parseGovernedSourceArticleRequest('изворен член 169 акт 2060 72/2016'));
 assert.equal(parseGovernedSourceArticleRequest('изворен член 169 објасни што значи за мојот предмет'),null);
});

test('a long complete article is returned whole only in exact source navigation, not silently truncated into model context',async()=>{
 const s=setup();try{const text='Синтетички податок. '.repeat(1350);assert.ok(text.length>24000&&text.length<40000);const parts=[];for(let i=0;i<text.length;i+=4000)parts.push({text:text.slice(i,i+4000),before:0,after:0});seed(s.raw,{text,parts});const a=await findGovernedGazetteChunks(s.env,'член 169 акт 2060');assert.equal(a.state,'HOLD');assert.equal(a.chunks.length,0);const b=await findGovernedGazetteChunks(s.env,'изворен член 169 акт 2060',{limit:1,selector:parseGovernedSourceArticleRequest('изворен член 169 акт 2060')});assert.equal(b.state,'matched');assert.equal(b.chunks[0].text_content,text);assert.equal(b.chunks[0].text_sha256,sha(text));}finally{s.raw.close();}
});
