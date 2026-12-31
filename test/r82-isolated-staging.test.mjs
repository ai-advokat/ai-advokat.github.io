import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {TARGET,auditR82,verifyFrozenMigrations,inspectD1Metadata} from '../scripts/r82-isolated-staging-preflight.mjs';
const load=p=>JSON.parse(readFileSync(p,'utf8'));
const config=()=>load('wrangler.r82-staging.jsonc');
const prod=()=>load('wrangler.jsonc');
const legacy=()=>load('wrangler.staging.jsonc');
test('owner-provided R82 target is separate and closed; no authorization',()=>{
 const r=auditR82(config(),prod(),legacy());
 assert.equal(r.status,'DECLARED_CLOSED_TARGET_PASS');assert.equal(r.authorized,false);assert.equal(r.remoteVerified,false);
});
test('production, preview and previous staging identity substitutions fail',()=>{
 for(const id of [prod().d1_databases[0].database_id,prod().previews.d1_databases[0].database_id,legacy().d1_databases[0].database_id]){
  const c=config();c.d1_databases[0].database_id=id;assert.equal(auditR82(c,prod(),legacy()).status,'HOLD');
 }
});
test('unknown account, public exposure and any expanded capability fail',()=>{
 for(const edit of [c=>c.account_id='d5dc6930860338e3c75d798cc0fa05b4',c=>c.workers_dev=true,c=>c.preview_urls=true,c=>c.routes=[{}],c=>c.ai={binding:'AI'},c=>c.vars.R75_ZPP_REVIEW='false',c=>c.vars.R75_PREVIEW_READ_ONLY='false',c=>c.triggers={crons:['* * * * *']}]){
  const c=config();edit(c);assert.equal(auditR82(c,prod(),legacy()).status,'HOLD');
 }
});
test('53 frozen migrations match canonical byte hashes',async()=>{
 const r=await verifyFrozenMigrations();assert.equal(r.count,53);assert.equal(r.remoteApplied,false);
});
test('remote metadata check contacts only the intended account and database using GET',async()=>{
 let calls=0;
 const r=await inspectD1Metadata('synthetic-test-token',{fetcher:async(url,opts)=>{
  calls++;assert.equal(url,'https://api.cloudflare.com/client/v4/accounts/'+TARGET.account+'/d1/database/'+TARGET.uuid);
  assert.equal(opts.method,'GET');assert.equal(opts.redirect,'error');
  return {ok:true,json:async()=>({success:true,result:{uuid:TARGET.uuid,name:TARGET.database}})};
 }});
 assert.equal(calls,1);assert.equal(r.status,'REMOTE_D1_IDENTITY_MATCH');assert.equal(r.tokenScopeVerified,false);assert.equal(r.authorized,false);
});
test('missing credentials, bad response and mismatched database fail closed',async()=>{
 assert.equal((await inspectD1Metadata('',{fetcher:()=>{throw Error('must not call')}})).status,'HOLD');
 for(const response of [{ok:false,status:403},{ok:true,json:async()=>({success:true,result:{uuid:prod().d1_databases[0].database_id,name:TARGET.database}})}]){
  assert.equal((await inspectD1Metadata('synthetic-test-token',{fetcher:async()=>response})).status,'HOLD');
 }
});
