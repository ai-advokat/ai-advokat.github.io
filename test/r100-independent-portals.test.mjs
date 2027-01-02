import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import core from '../src/index.js';
import {independentPortalsR100 as snapshot} from '../src/independent-legal-portals-r100-snapshot.js';
import {parseIndependentPortalRequest as parse,independentPortals as portals} from '../src/independent-legal-portals-r100.js';
const env={EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true'};
async function bot(route,q,extra={},over={}){const r=await core.fetch(new Request('https://aiadvokat16.mk'+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.70'},body:JSON.stringify({q,mode:'auto',...extra})}),{...env,...over},{});return [r.status,await r.json()]}
test('independent official link metadata is identical and contains no commercial database content or authorization',()=>{
 assert.deepEqual(snapshot,JSON.parse(fs.readFileSync('data/independent-legal-portals-r100.json','utf8')));
 assert.equal(snapshot.source_count,24);assert.equal(new Set(snapshot.records.map(r=>r.url)).size,24);
 assert.ok(snapshot.records.every(r=>new URL(r.url).protocol==='https:'&&!new URL(r.url).hostname.includes('dejure')&&!r.bulk_reuse_authorized&&!r.runtime_eligible&&!r.current_law_eligible&&!r.original_bytes_verified));
 assert.equal(snapshot.commercial_source_policy.mode,'EXCLUDED_NO_AUTOMATED_COPY_OR_REPUBLICATION');
 assert.ok(snapshot.records.filter(r=>r.access_review!=='VIEW_ONLY_PENDING_TERMS').every(r=>r.policy_evidence_url));
});
test('explicit jurisdiction filters, no substring or prototype key matches',()=>{
 const all=portals(parse('отворени портали'));assert.equal(all.records.length,24);assert.equal(portals(parse('отворени портали балкан')).records.length,7);assert.equal(portals(parse('отворени портали македонија')).records.length,5);
 assert.equal(portals(parse('open portals croatia')).records.length,1);assert.equal(portals(parse('open portals api')).records.length,5);
 assert.equal(parse('отворени портали србија објасни закон'),null);assert.equal(parse('отворени портали __proto__'),null);assert.equal(parse('закон за отворени портали'),null);
});
for(const route of ['/api/chat','/api/bot'])test(route+' returns navigation, preserves security and consumes no paid or free model quota',async()=>{
 let [s,b]=await bot(route,'отворени портали');assert.equal(s,200,JSON.stringify(b));assert.equal(b.independentLegalPortals.returned,24);assert.equal(b.sources.length,24);assert.equal(b.legalSources.length,0);assert.equal(b.performance.providerCalls,0);assert.equal(b.privacy.quotaConsumed,false);
 [s,b]=await bot(route,'open portals croatia',{outputLanguage:'en',guideIds:['free_legal_aid']});assert.equal(s,200,JSON.stringify(b));assert.equal(b.sources.length,1);assert.equal(b.sources[0].url,'https://narodne-novine.nn.hr/search.aspx');assert.match(b.answer,/Foreign legislation is comparative/);
 assert.equal((await bot(route,'отворени портали',{history:[{role:'user',text:'ЕМБГ: 0101000450001'}]}))[0],422);assert.equal((await bot(route,'отворени портали',{mode:'web'}))[0],503);
});
test('closed external training stays closed',async()=>{assert.equal((await bot('/api/bot','отворени портали',{}, {EXTERNAL_BOT_TRAINING_OPEN:'false'}))[0],401)});
