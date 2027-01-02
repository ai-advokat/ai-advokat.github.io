/** Actual user-supplied original PDF + pinned extraction; exports proof metadata only. */
import fs from 'node:fs';import path from 'node:path';import assert from 'node:assert/strict';import {createRequire} from 'node:module';
const req=createRequire(import.meta.url),C=req('../assets/legal-formatter-v10.4/lfcore.js'),X=req('../assets/gazette-private-chunks-r97.js'),B=req('../assets/gazette-consolidator-bridge.js');
const m=await B.parsePinnedManifest(fs.readFileSync(new URL('../data/gazette-consolidator-bridge-r91.json',import.meta.url),'utf8'));
assert(process.env.R91_ACT_DIR&&process.env.R91_PDF_DIR&&process.env.R91_PDF_151&&process.env.R91_PDF_72);
const dir=path.resolve(process.env.R91_ACT_DIR),proof=[];
for(const f of fs.readdirSync(dir).filter(x=>x.endsWith('.private.json')).sort()){
 const b=JSON.parse(fs.readFileSync(path.join(dir,f),'utf8'));
 const pdf=fs.readFileSync(path.join(process.env.R91_PDF_DIR,b.act_id.includes('2194')?process.env.R91_PDF_151:process.env.R91_PDF_72));
 const e=await B.verifyBundle(m,b,pdf.buffer.slice(pdf.byteOffset,pdf.byteOffset+pdf.byteLength));
 const engine=await X.buildIndex(e,b.text,C);assert.equal(engine.summary.assembled_articles,b.article_count);assert.equal(engine.summary.blocked_articles.length,0);
 let chunks=0,paragraphs=0,points=0,alineas=0,completePointSelections=0,completeParagraphSelections=0;
 for(const loc of b.article_locators){
  const a=await engine.article(loc.article);assert.equal(a.status,'SOURCE_WORKING_COPY');assert.equal(a.pdf_page,loc.pdf_page);assert.equal(a.column,loc.column);assert.equal(a.source_sha256,b.source_sha256);assert.equal(a.current_law_authority,false);assert.equal(a.publishable,false);assert.equal(a.native_text,a.chunks.map(c=>c.text).join(''));assert.equal(await X.sha(a.native_text),a.sha256);
  let prev=null;for(const c of a.chunks){assert.equal(c.text,b.text.slice(c.source_offset_start,c.source_offset_end));assert(c.text.length<=X.MAX_CHARS);if(prev!==null)assert.equal(c.source_offset_start,prev);prev=c.source_offset_end;}
  chunks+=a.chunks.length;paragraphs+=a.analysis.paragraph_count;points+=a.analysis.point_count;alineas+=a.analysis.alinea_count;
  for(const p of new Set(a.chunks.filter(c=>c.paragraph_index!==null).map(c=>c.paragraph_index))){
   const s=await engine.article(loc.article,{index:p});assert.equal(s.status,'SOURCE_WORKING_COPY');assert.equal(s.native_text,a.chunks.filter(c=>c.paragraph_index===p).map(c=>c.text).join(''));completeParagraphSelections++;
   for(const marker of new Set(a.chunks.filter(c=>c.paragraph_index===p&&c.kind==='point').map(c=>c.item_marker))){
    const hits=a.chunks.filter(c=>c.paragraph_index===p&&c.kind==='point'&&c.item_marker===marker),q=await engine.article(loc.article,{index:p,point:marker});if(new Set(hits.map(c=>c.component_index)).size!==1){assert.equal(q.status,'HOLD');continue;}assert.equal(q.native_text,hits.map(c=>c.text).join(''));completePointSelections++;
   }
  }
 }
 assert.equal(chunks,engine.summary.chunk_count);
 const law=await engine.fullAct();assert.equal(law.native_text,b.text);assert.equal(law.sha256,b.text_sha256);assert.equal(law.publishable,false);
 if(b.act_id.endsWith('2060')){const a=await engine.article(169);assert.equal(a.analysis.explicit_paragraph_numbers.join(','),'2');assert.equal(a.analysis.alinea_count,14);assert.equal((await engine.article(169,{number:'1'})).status,'HOLD');assert.equal((await engine.article(169,{number:'2'})).status,'SOURCE_WORKING_COPY');}
 proof.push({act_id:b.act_id,source_sha256:b.source_sha256,text_sha256:b.text_sha256,articles:b.article_count,chunks,paragraphs,points,alineas,completeParagraphSelections,completePointSelections,fullActExact:true,lawAnalysis:engine.lawAnalysis});
}
assert.equal(proof.reduce((n,x)=>n+x.articles,0),972);
console.log(JSON.stringify({review_status:'PRIVATE_HOLD',proof,all_article_source_spans_exact:true,all_chunk_order_sha256_verified:true,no_remote_requests:true,source_text_republished:false,legal_authority_approved:false,publishable:false,human_gate_required:true},null,2));
