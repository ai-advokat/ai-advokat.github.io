/** Private exact-source fidelity check; no source text is exported. */
import fs from 'node:fs';
import path from 'node:path';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url), C=require('../assets/legal-formatter-v10.4/lfcore.js');
assert(process.env.R94_BASELINE_CORE&&process.env.R91_ACT_DIR);
const old=require(path.resolve(process.env.R94_BASELINE_CORE));
const dir=path.resolve(process.env.R91_ACT_DIR);
const prior=JSON.parse(fs.readFileSync(new URL('../data/gazette-consolidator-browser-evidence-r91.json',import.meta.url)));
const norm=s=>s.replace(/\s/gu,'');
const hash=s=>createHash('sha256').update(s).digest('hex');
const stream=l=>l.articles.map(a=>[...a.precedingStructure.map(x=>x.text),a.preArticleHeading||'',a.number,a.raw].join('')).join('');
const articleText=a=>(a.title||'')+a.paragraphs.map(p=>(p.number?'('+p.number+')':'')+p.text+p.points.map(x=>x.marker+')'+x.text).join('')+p.alineas.map(x=>x.marker+x.text).join('')).join('');
const actProof=[];
for(const file of fs.readdirSync(dir).filter(x=>x.endsWith('.private.json')).sort()){
 const b=JSON.parse(fs.readFileSync(path.join(dir,file),'utf8'));
 const before=old.parseBaseLaw(b.text,{letteredSectionTail:true}),after=C.parseBaseLaw(b.text,{letteredSectionTail:true});
 assert.deepEqual(after.articles.map(a=>a.number),before.articles.map(a=>a.number));
 assert.equal(after.articles.length,b.article_count);
 const original=hash(norm(stream(before))),newHash=hash(norm(stream(after)));
 assert.equal(newHash,original,'Non-whitespace characters in exact parsed article/heading stream differ');
 const targets=[...new Set(prior.review_queue.filter(x=>x.act_id===b.act_id).map(x=>String(x.article)))];
 for(const id of targets){const a=after.articles.find(x=>x.number===id);assert(a);assert.equal(norm(articleText(a)),norm(a.raw),'Rendered target article differs: '+id)}
 const warnings=C.validate(after,[]).issues.filter(x=>x.severity==='warning');
 const codes={};for(const w of warnings)codes[w.code]=(codes[w.code]||0)+1;
 actProof.push({act_id:b.act_id,source_sha256:b.source_sha256,article_count:b.article_count,ordered_article_and_heading_nonwhitespace_sha256:newHash,baseline_sha256:original,affected_articles_exact_character_conservation:targets.map(Number),warnings_by_code:codes});
}
assert.equal(actProof.length,3);assert.equal(actProof.reduce((n,p)=>n+p.article_count,0),972);
console.log(JSON.stringify(actProof,null,2));
