/** Exact-source review of validator warnings; no statute text is exported. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const C=createRequire(import.meta.url)('../assets/legal-formatter-v10.4/lfcore.js');
const fresh=path.resolve(process.env.R95_FRESH_ACT_DIR||''),prior=path.resolve(process.env.R91_ACT_DIR||'');
assert(process.env.R95_FRESH_ACT_DIR&&process.env.R91_ACT_DIR);
const sha=s=>createHash('sha256').update(s).digest('hex'), norm=s=>s.replace(/\s/gu,'');
const mixed=/[А-ШЃЅЈЉЊЌЏа-шѓѕјљњќџ]+[a-zA-Z]+[А-ШЃЅЈЉЊЌЏа-шѓѕјљњќџ]*|[a-zA-Z]+[А-ШЃЅЈЉЊЌЏа-шѓѕјљњќџ]+/gu;
const entries=[],acts=[];
for(const f of fs.readdirSync(fresh).filter(x=>x.endsWith('.private.json')).sort()){
 const b=JSON.parse(fs.readFileSync(path.join(fresh,f),'utf8')),old=JSON.parse(fs.readFileSync(path.join(prior,f),'utf8'));
 assert.deepEqual(b,old);assert.equal(sha(b.text),b.text_sha256);
 const law=C.parseBaseLaw(b.text,{letteredSectionTail:true}),val=C.validate(law,[]);
 assert.equal(law.articles.length,b.article_count);assert.equal(val.counts.error??0,0);
 const raw=[...b.text.matchAll(/^\s*Член\s*([0-9]+)\s*$/gm)], groups=new Map();
 for(const w of val.issues.filter(x=>x.severity==='warning')){
  const key=w.where+'|'+w.code, prev=groups.get(key);
  if(prev){prev.occurrences++;continue}
  const a=law.articles.find(a=>a.number===w.where),i=raw.findIndex(x=>x[1]===w.where);assert(a&&i>=0);
  const segment=b.text.slice(raw[i].index+raw[i][0].length,raw[i+1]?.index??b.text.length);
  const location=b.article_locators.find(x=>x.article===Number(w.where));assert(location);
  // The existing quote/whitespace normalizer is explicitly distinguished from
  // original codepoints. No new substitutions are made by this review.
  const rawNorm=norm(a.raw);
  assert(norm(C.normalizeText(segment)).includes(rawNorm),'Working article not covered by normalized native source');
  let disposition, facts={native_article_segment_sha256:sha(segment),normalized_source_contains_working_article:true};
  const working=[a.title||'',...a.paragraphs.flatMap(p=>[p.text,...(p.points||[]).map(x=>x.text),...(p.alineas||[]).map(x=>x.text)])].join(' ');
  if(w.code==='latin_contamination'){
   const tokens=working.match(mixed)||[];assert(tokens.length&&tokens.every(t=>segment.includes(t)));
   disposition='NATIVE_MIXED_SCRIPT_CODEPOINTS';facts.mixed_token_count=tokens.length;
  }else if(w.code==='quote_imbalance'){
   const countQuotes=s=>Object.fromEntries([...new Set(s.match(/[„“”«»"]/gu)||[])].map(q=>['U+'+q.codePointAt(0).toString(16).toUpperCase(),Array.from(s).filter(x=>x===q).length]));
   disposition='NATIVE_QUOTE_STYLE_AND_EXISTING_NORMALIZATION';facts.native_segment_quotes=countQuotes(segment);facts.working_article_quotes=countQuotes(a.raw);
  }else if(w.code==='source_initial_paragraph_number_missing'){
   assert.equal(a.paragraphs[0].number,null);assert.equal(a.paragraphs[1].number,'2');
   assert(!/^\s*\(1\)/.test(segment));assert(/^\s*\(2\)/m.test(segment));
   disposition='PRINTED_NUMBERING_ANOMALY';facts.explicit_second_marker=true;facts.inferred_first_marker=false;
  }else if(w.code==='latin_homoglyph_needs_review'){
   if(/Shanghai Ranking[\s\S]{0,120}Academic[\s\S]{0,40}Ranking of World Universities/i.test(segment)){
    disposition='INTENTIONAL_LATIN_NAME_CONTEXT';facts.recognized_foreign_name_context=true;
   }else if(/^\s*a\)\s/m.test(segment)){
    disposition='NATIVE_LATIN_LIST_MARKER';facts.native_latin_marker=true;
   }else if(/(?:^|\s)a\s+се(?:\s|$)/u.test(segment)){
    disposition='NATIVE_STANDALONE_LATIN_GLYPH';facts.native_standalone_latin=true;
   }else throw Error('Unclassified Latin case: '+b.act_id+'/'+w.where);
  }else throw Error('Unclassified warning '+w.code);
  groups.set(key,{act_id:b.act_id,source_sha256:b.source_sha256,text_sha256:b.text_sha256,article:Number(w.where),pdf_page:location.pdf_page,column:location.column,locator_kind:'article_heading',warning:w.code,occurrences:1,disposition,facts,review_status:'HUMAN_GATE_PENDING'});
 }
 entries.push(...groups.values());acts.push({act_id:b.act_id,source_sha256:b.source_sha256,text_sha256:b.text_sha256,articles:b.article_count,structural_errors:val.counts.error??0,warning_occurrences:val.counts.warning??0,unique_warnings:groups.size});
}
assert.equal(acts.length,3);assert.equal(acts.reduce((n,x)=>n+x.articles,0),972);
const byDisposition={};for(const e of entries)byDisposition[e.disposition]=(byDisposition[e.disposition]||0)+1;
console.log(JSON.stringify({schema:'aiadvokat-gazette-warning-evidence-r95/v1',review_status:'PRIVATE_HOLD',source_reextracted_and_exact_pins_matched:true,source_text_changed:false,legal_authority_approved:false,publishable:false,human_gate_required:true,acts,warning_occurrences:entries.reduce((n,e)=>n+e.occurrences,0),unique_warnings:entries.length,by_disposition:byDisposition,entries},null,2));
