import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {auditDeclaredIsolation,handoverPreflight} from '../scripts/r80-handover-preflight.mjs';
import {inventory} from '../scripts/r78-stage-pages-review.mjs';
const read=p=>readFileSync(p,'utf8');
const config=()=>({production:JSON.parse(read('wrangler.jsonc')),staging:JSON.parse(read('wrangler.staging.jsonc')),workflow:read('.github/workflows/private-zoki-uat-activation.yml')});
const curated=inventory(read('.github/workflows/sync-pages-runtime.yml'));
test('declared staging is separate, never proof of current remote credentials',()=>{
 const d=auditDeclaredIsolation(config());assert.equal(d.status,'DECLARED_ISOLATION_PASS');assert.equal(d.remoteIsolationVerified,false);assert.equal(d.credentialsVerified,false);assert.equal(d.authorized,false);
});
test('staging aliases to either production or preview rejected',()=>{
 for(const pick of ['production','preview']){
  const c=config();c.staging.d1_databases[0].database_id=(pick==='production'?c.production:c.production.previews).d1_databases[0].database_id;
  assert.equal(auditDeclaredIsolation(c).status,'HOLD');
 }
});
test('public staging, automatic dispatch or missing gate cannot pass',()=>{
 for(const change of [c=>c.staging.workers_dev=true,c=>c.staging.routes=[{pattern:'example.invalid'}],c=>c.workflow=c.workflow.replace('environment: staging-uat','environment: production'),c=>c.workflow=c.workflow.replace("github.ref == 'refs/heads/main'","true"),c=>c.workflow=c.workflow.replace('workflow_dispatch:','push:')]){
  const c=config();change(c);assert.equal(auditDeclaredIsolation(c).status,'HOLD');
 }
});
test('virtual audio, stale or invented receipts and secondary sources cannot close final gate',()=>{
 const e=JSON.parse(read('release/r75-acceptance/synthetic-ready.json'));
 const rev=e.revision;
 e.physicalMicrophone={internal:{revision:rev,status:'PASS',ref:'synthetic:mic',deviceType:'virtual',virtual:true},external:{revision:'0'.repeat(40),status:'PASS',deviceType:'physical'}};
 e.zpp.transitionArticles={517:{revision:rev,status:'PASS',originalPdfVerified:false},518:{revision:rev,status:'PASS',originalPdfVerified:false}};
 const r=handoverPreflight(e,curated,auditDeclaredIsolation(config()));
 assert.equal(r.status,'HOLD');assert.equal(r.authorized,false);
 for(const part of ['internal','external','517','518','519','staging','manual evidence'])assert.ok(r.issues.some(i=>i.includes(part)),part);
});
test('missing evidence stays HOLD despite valid repository config',()=>{
 const r=handoverPreflight({},curated,auditDeclaredIsolation(config()));assert.equal(r.status,'HOLD');assert.equal(r.authorized,false);
});
