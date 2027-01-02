import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../src/index.js';
import {parseArticleLocatorRequest,resolveArticleLocator,lookup2025Candidate} from '../src/gazette-article-locator-r96.js';
const manifest=JSON.parse(fs.readFileSync('data/gazette-consolidator-bridge-r91.json','utf8'));
const root='https://aiadvokat16.mk',env={EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true',RATE_LIMIT_SALT:'a'.repeat(64)};
async function chat(route,q,extra={},override={}){const req=new Request(root+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.25'},body:JSON.stringify({q,mode:'auto',...extra})});const r=await core.fetch(req,{...env,...override},{});return [r.status,await r.json()]}
test('exact source-only syntax, never capture a substantive question or ambiguous date',()=>{
 for(const q of ['локација член 169','локација член 169 во 72/2016','локација акт 2060 член 169','локација член 169 акт 2061 72/2016','locate article 517 act 2194'])assert.ok(parseArticleLocatorRequest(q),q);
 for(const q of ['член 169','локација член 169 кажи што значи','локација член 169 во 12/04/2016','локација член 169- а','предмет 72/2016','локација член 0','ЗПП 151/2026'])assert.equal(parseArticleLocatorRequest(q),null,q);
 assert.equal(lookup2025Candidate('Службен весник 270/2025 за мој предмет'),null);
});
test('100% manifest parity across 972 exact act/article source coordinates, with no legal authority',()=>{
 let count=0;for(const a of manifest.acts){const s=manifest.sources.find(x=>x.source_id===a.source_id);
  for(const loc of a.article_locators){const x=resolveArticleLocator({article:loc.article,act:a.publication_act_number,issue:s.issue});assert.equal(x.status,'matched');assert.equal(x.candidates.length,1);const c=x.candidates[0];
   assert.equal(c.act_id,a.act_id);assert.equal(c.source_id,s.source_id);assert.equal(c.source_sha256,s.source_sha256);assert.equal(c.pdf_page,loc.pdf_page);assert.equal(c.column,loc.column);assert.equal(c.article,loc.article);assert.equal(c.official_pdf_url,null);assert.equal(c.legal_text_authority,false);assert.equal(c.current_law_authority,false);assert.equal(c.human_gate_required,true);
   const u=new URL(c.evidence_card_url);assert.equal(u.origin,root);assert.equal(u.pathname,'/consolidator/');assert.equal(u.searchParams.get('act'),a.act_id);assert.equal(u.searchParams.get('article'),String(loc.article));count++;
  }}
 assert.equal(count,972);
});
for(const route of ['/api/chat','/api/bot'])test(route+' navigates actual source-heading locators and 2025 candidates without AI, with guards',async()=>{
 let [status,b]=await chat(route,'локација член 169');
 assert.equal(status,200,JSON.stringify(b));assert.equal(b.gazetteArticleLocator.status,'ambiguous');assert.equal(b.gazetteArticleLocator.candidates.length,3);assert.equal(b.performance.providerCalls,0);assert.equal(b.privacy.quotaConsumed,false);assert.equal(b.legalSources.length,0);
 [status,b]=await chat(route,'локација член 169 во 72/2016');assert.equal(status,200);assert.equal(b.gazetteArticleLocator.candidates.length,2);
 [status,b]=await chat(route,'локација акт 2060 член 169',{history:[{role:'user',text:'локација член 169'},{role:'assistant',text:'Изберете точен акт.'}]});assert.equal(status,200);assert.equal(b.gazetteArticleLocator.status,'matched');assert.equal(b.gazetteArticleLocator.candidates[0].pdf_page,37);assert.equal(b.gazetteArticleLocator.candidates[0].column,2);assert.ok(b.sources[0].url.includes('act-2060'));
 [status,b]=await chat(route,'locate article 517 act 2194',{outputLanguage:'en'});assert.equal(status,200);assert.match(b.answer,/PDF page 59, column 2/);assert.equal(b.gazetteArticleLocator.currentLawAuthority,false);
 [status,b]=await chat(route,'локација акт 2061 член 999');assert.equal(status,200);assert.equal(b.gazetteArticleLocator.status,'not_found');assert.equal(b.gazetteArticleLocator.candidates.length,0);
 [status,b]=await chat(route,'Службен весник бр. 270/2025');assert.equal(status,200,JSON.stringify(b));assert.equal(b.gazetteSourceCandidate.original_received,true);assert.equal(b.gazetteSourceCandidate.pdf_pages,64);assert.equal(b.gazetteSourceCandidate.native_readable_pages,64);assert.equal(b.gazetteSourceCandidate.pdf_complete_verified,false);assert.equal(b.gazetteSourceCandidate.public_pdf_url,null);assert.equal(b.performance.providerCalls,0);
 [status,b]=await chat(route,'Службен весник бр. 266/2025');assert.equal(status,200);assert.equal(b.gazetteSourceCandidate.original_received,false);assert.equal(b.gazetteSourceCandidate.source_sha256,null);
 assert.equal((await chat(route,'ЗПП 151/2026'))[0],409);
 assert.equal((await chat(route,'локација акт 2194 член 517',{instrument:'ЗПП'}))[0],409);
 assert.equal((await chat(route,'локација член 169',{mode:'web'}))[0],503);
 assert.equal((await chat(route,'локација член 169',{history:[{role:'user',text:'ЕМБГ: 0101000450001'}]}))[0],422);
 assert.equal((await chat(route,'локација член 169 кажи што значи'))[0],503);
});
test('external membership gate remains when training closed',async()=>{const [s,b]=await chat('/api/bot','локација член 169',{}, {EXTERNAL_BOT_TRAINING_OPEN:'false'});assert.equal(s,401,JSON.stringify(b));});
