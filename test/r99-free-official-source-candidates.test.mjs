import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../src/index.js';
import {freeSourceCandidatesR99 as seed} from '../src/free-legal-source-candidates-r99-snapshot.js';
import {parseFreeSourceRequest,freeSourceCandidates} from '../src/free-legal-source-candidates-r99.js';
const root='https://aiadvokat16.mk',env={EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true'};
async function chat(route,q,extra={},override={}){const r=await core.fetch(new Request(root+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.50'},body:JSON.stringify({q,mode:'auto',...extra})}),{...env,...override},{});return [r.status,await r.json()]}
test('exact source metadata, no rights or original PDF count, snapshot matches JSON',()=>{
 const file=JSON.parse(fs.readFileSync('data/free-legal-source-candidates-r99.json','utf8'));assert.deepEqual(seed,file);assert.equal(seed.record_count,38);assert.equal(seed.registry_records,23);assert.equal(seed.pdf_candidates,10);assert.equal(seed.index_records,5);
 assert.ok(seed.records.every(r=>['ldbis.pravda.gov.mk','arhiva.pravda.gov.mk','www.pravda.gov.mk','portal.mdt.gov.mk'].includes(new URL(r.url).hostname)&&!r.runtime_eligible&&!r.original_bytes_verified&&!r.bulk_reuse_authorized));
 assert.equal(seed.cost_mkd,0);assert.equal(seed.original_pdf_count_added,0);assert.ok(seed.records.some(r=>r.observations.some(x=>x.last_direct_http_status===503&&x.direct_retrieval_status==='DIRECT_HTTP_FAILURE')));
 const n=freeSourceCandidates(parseFreeSourceRequest('слободни извори нотаријат'));assert.equal(n.topic,'notariat');assert.equal(n.records.length,6);assert.ok(n.records.some(r=>r.url.includes('jfvqqslrimvt1zq3xq1gdkqz')));
 assert.equal(parseFreeSourceRequest('слободни извори нотаријат дај правен совет'),null);
});
for(const route of ['/api/chat','/api/bot'])test(route+' returns free source cards without model; history, membership and ZPP guards stay intact',async()=>{
 let [s,b]=await chat(route,'слободни извори');assert.equal(s,200,JSON.stringify(b));assert.equal(b.freeOfficialSourceCandidates.record_count,38);assert.equal(b.performance.providerCalls,0);assert.equal(b.privacy.quotaConsumed,false);assert.equal(b.sources.length,3);assert.equal(b.legalSources.length,0);
 [s,b]=await chat(route,'слободни извори нотаријат',{guideIds:['free_legal_aid'],history:[{role:'user',text:'слободни извори'},{role:'assistant',text:'Избери тема.'}]});assert.equal(s,200);assert.equal(b.freeOfficialSourceCandidates.records.length,6);assert.ok(b.sources.some(x=>x.url.includes('jfvqqslrimvt1zq3xq1gdkqz')));assert.ok(b.freeOfficialSourceCandidates.records.every(r=>!r.original_bytes_verified&&!r.current_law_eligible&&!r.bulk_reuse_authorized));
 [s,b]=await chat(route,'free sources enforcement',{outputLanguage:'en'});assert.equal(s,200);assert.match(b.answer,/Free public official-source candidates/);
 assert.equal((await chat(route,'слободни извори ЗПП'))[0],409);
 assert.equal((await chat(route,'слободни извори',{history:[{role:'user',text:'ЕМБГ: 0101000450001'}]}))[0],422);
 assert.equal((await chat(route,'слободни извори',{mode:'web'}))[0],503);
});
test('external training closed stays closed',async()=>{assert.equal((await chat('/api/bot','слободни извори',{}, {EXTERNAL_BOT_TRAINING_OPEN:'false'}))[0],401);});
