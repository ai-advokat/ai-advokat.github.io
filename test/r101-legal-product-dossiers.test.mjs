import test from 'node:test';import assert from 'node:assert/strict';import fs from 'node:fs';import core from '../src/index.js';import {productDossiersR101 as seed} from '../src/legal-product-dossiers-r101-snapshot.js';import {parseLegalProductRequest as parse,legalProduct as product} from '../src/legal-product-dossiers-r101.js';
const env={EXTERNAL_BOT_TRAINING_OPEN:'true',R75_ZPP_REVIEW:'true'};
async function call(route,q,extra={},over={}){const r=await core.fetch(new Request('https://aiadvokat16.mk'+route,{method:'POST',headers:{'content-type':'application/json','CF-Connecting-IP':'192.0.2.70'},body:JSON.stringify({q,mode:'auto',...extra})}),{...env,...over},{});return [r.status,await r.json()]}
test('exact snapshot and source deduplication, legal authority remains HOLD',()=>{
 assert.deepEqual(seed,JSON.parse(fs.readFileSync('data/legal-product-dossiers-r101.json','utf8')));
 assert.equal(seed.source_count,51);assert.equal(new Set(seed.source_records.map(x=>x.url)).size,51);assert.equal(seed.products.reduce((n,p)=>n+p.source_count,0),51);
 assert.ok(seed.source_records.every(x=>!x.bulk_reuse_authorized&&!x.current_law_authority&&!x.original_bytes_verified));
 assert.deepEqual(seed.products.map(x=>[x.scope,x.source_count]),[['mk',15],['balkan',8],['region',6],['world',22]]);
 assert.equal(seed.archive_cycle.catalogue_records,8957);assert.equal(seed.archive_cycle.verified_complete_issues,0);assert.equal(seed.archive_cycle.pdf_candidates,4);assert.equal(seed.archive_cycle.heading_locators,972);
 assert.ok(seed.eu_source_observations.every(x=>x.direct_cellar_http_status===404));assert.equal(seed.eu_direct_originals_obtained,0);assert.equal(seed.no_duplicate_motor_execution,true);
});
test('explicit product commands preserve jurisdiction, three distinct EU roles, no actual current-law determination',()=>{
 assert.equal(product(parse('правна карта македонија')).records.every(r=>r.scope==='mk'),true);assert.equal(product(parse('legal map balkans')).records.length,8);
 assert.equal(product(parse('правна карта свет')).records.filter(x=>x.source_type==='scholarly_metadata_or_repository').length,2);
 assert.deepEqual(product(parse('правна карта ЕУ договор')).eu_source_observations.map(x=>x.role),['original_agreement','dated_informational_consolidation','entry_into_force_notice']);
 assert.equal(parse('правна карта __proto__'),null);assert.equal(parse('правна карта свет објасни спор'),null);
});
for(const route of ['/api/chat','/api/bot'])test(route+' all legal map products, no provider/quota, no case advice or secrets',async()=>{
 for(const [q,n] of [['правна карта',0],['правна карта македонија',15],['правна карта балкан',8],['правна карта регион',6],['правна карта свет',22],['legal map eu agreement',3]]){
  const [s,b]=await call(route,q,{guideIds:['free_legal_aid']});assert.equal(s,200,JSON.stringify(b));assert.equal(b.sources.length,n);assert.equal(b.performance.providerCalls,0);assert.equal(b.privacy.quotaConsumed,false);assert.equal(b.legalProductDossier.current_law_authority,false);assert.equal(b.legalSources.length,0);
 }
 assert.equal((await call(route,'правна карта',{history:[{role:'user',text:'ЕМБГ: 0101000450001'}]}))[0],422);
 assert.equal((await call(route,'правна карта',{mode:'web'}))[0],503);assert.equal((await call(route,'правна карта ЗПП'))[0],409);
});
test('external bot locked remains locked',async()=>{assert.equal((await call('/api/bot','правна карта',{}, {EXTERNAL_BOT_TRAINING_OPEN:'false'}))[0],401)});
