import assert from 'node:assert/strict';
import test, {after} from 'node:test';
import {DatabaseSync} from 'node:sqlite';
import {readFileSync,readdirSync} from 'node:fs';
import worker from '../src/index.js';

const source=new DatabaseSync(':memory:');
after(()=>source.close());
const migrations=new URL('../migrations/',import.meta.url);
for (const name of readdirSync(migrations).filter(p=>p.endsWith('.sql')).sort()) {
  source.exec(readFileSync(new URL(name,migrations),'utf8'));
}
source.exec('PRAGMA query_only = ON');
let queried=0;
const DB={prepare(sql){
  assert.match(sql,/^\s*SELECT\b/i);
  queried++;
  function bound(args=[]){
    return {
      bind(...next){return bound(next)},
      first(){return source.prepare(sql).get(...args)??null},
      all(){return {results:source.prepare(sql).all(...args)}}
    };
  }
  return bound();
}};
const env={
  DB,R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',
  OPENAI_PROVIDER_ACTIVATION_STATE:'staging_private_uat_only',
  UAT_INGRESS_TOKEN:'local-fixture-only',
  AI:{run(){assert.fail('provider must not be called');}}
};
const ctx={waitUntil(){assert.fail('no background work in the review preview');}};
const get=(path,token)=>worker.fetch(new Request('https://fixture.invalid'+path,{
  headers:token?{'X-AI-Advokat-UAT-Token':token}:{}
}),env,ctx);

test('missing or wrong fake ingress proof cannot reach the in-memory database',async()=>{
  const before=queried;
  for(const token of [undefined,'wrong-fixture-val']){
    const r=await get('/api/health',token);
    assert.equal(r.status,404);
    assert.equal((await r.json()).error,'uat_ingress_denied');
  }
  assert.equal(queried,before);
});
test('approved local health sees the migrated database without enabling providers',async()=>{
  const health=await get('/api/health',env.UAT_INGRESS_TOKEN);
  assert.equal(health.status,200);
  const body=await health.json();
  assert.equal(body.previewReadOnly,true);
  assert.ok(Number(body.database.schemaVersion)>=53);
  const chat=await get('/api/chat',env.UAT_INGRESS_TOKEN);
  assert.equal(chat.status,403);
  assert.equal((await chat.json()).error,'preview_read_only');
});
for(const date of ['2026-11-11','2027-01-16','2027-01-17','2027-01-18']){
  for(const article of [184,274,322]){
    test('missing ZPP corpus never returns article '+article+' on '+date,async()=>{
      const r=await get('/api/articles?instrument=mk:zpp&article='+article+'&date='+date,env.UAT_INGRESS_TOKEN);
      assert.equal(r.status,date==='2026-11-11'?404:409);
      const p=await r.json();
      assert.equal(p.instrument.canonicalKey,'mk:zpp');
      assert.equal(p.error,date==='2026-11-11'?'no_articles':'zpp_transition_review_required');
      assert.equal(p.articles,undefined);
    });
  }
}
