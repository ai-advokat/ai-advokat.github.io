// Disposable in-memory SQLite; no Wrangler, credentials, remote D1 or production.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {loadWorker} from './load-worker.mjs';
const {worker}=await loadWorker();
test('R66 all 53 migrations install cleanly; health reports numeric version; ZPP missing text remains fail-closed',async()=>{
  const db=new DatabaseSync(':memory:',{enableForeignKeyConstraints:true});
  try{
    const files=fs.readdirSync('migrations').filter(f=>f.endsWith('.sql')).sort();
    assert.equal(files.length,53);
    for(const file of files) db.exec(fs.readFileSync('migrations/'+file,'utf8'));
    assert.equal(db.prepare('PRAGMA integrity_check').get().integrity_check,'ok');
    assert.deepEqual(db.prepare('PRAGMA foreign_key_check').all(),[]);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM schema_migrations').get().n,53);
    // Reproduce multiple migrations applying in the same second.
    db.exec("UPDATE schema_migrations SET applied_at='2026-12-19 12:00:00'");
    const env={DB:{prepare(sql){
      const query=db.prepare(sql);
      function bound(params){return {
        first:async()=>query.get(...params)??null,
        all:async()=>({results:query.all(...params)})
      }}
      return {...bound([]),bind:(...params)=>bound(params)};
    }}};
    const base='https://ai-advokat-github-io.aiadvokat16.workers.dev';
    const health=await worker.fetch(new Request(base+'/api/health'),env,{});
    assert.equal(health.status,200);
    assert.equal(Number((await health.json()).database.schemaVersion),53);
    for(const article of [184,274,322]){
      const r=await worker.fetch(new Request(base+'/api/articles?instrument=mk:zpp&article='+article+'&date=2026-11-11'),env,{});
      assert.equal(r.status,404);
      const d=await r.json();
      assert.equal(d.error,'no_articles');
      assert.equal(d.instrument.canonicalKey,'mk:zpp');
    }
  }finally{db.close();}
});
