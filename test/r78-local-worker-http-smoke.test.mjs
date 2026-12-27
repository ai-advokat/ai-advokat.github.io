import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {LOCAL_ORIGIN,RUNTIME_FILES,runLocalWorkerSmoke,waitForHealth} from '../scripts/r78-local-worker-http-smoke.mjs';
const bytes=Buffer.from('synthetic exact static data');
function fixture({ai=false,sha=null,mutate=false,ungated=false,wrongZpp=false}={}){
  return async (url,{method,redirect})=>{
    assert.equal(url.origin,LOCAL_ORIGIN);assert.equal(redirect,'error');
    const j=(obj,status=200)=>new Response(JSON.stringify(obj),{status});
    if(method==='OPTIONS')return new Response(null,{status:204});
    if(url.pathname==='/api/health'&&method==='GET')return j({ok:true,publicMode:'read_only',humanGate:true,previewReadOnly:true,workersAiBound:ai,releaseSha:sha,database:{bound:true,reachable:true,schemaReady:true,schemaVersion:53}});
    if(url.pathname==='/api/articles'){
      if(url.searchParams.get('date')==='not-a-date')return j({ok:false,error:'invalid_date'},400);
      if(url.searchParams.get('instrument')==='ci:nonexistent')return j({ok:false,error:'instrument_not_found'},404);
      return j({ok:false,error:url.searchParams.has('date')?'zpp_transition_review_required':'zpp_reference_date_required',classification:wrongZpp?'READY':'HOLD',providerCalled:false,versions:[]},409);
    }
    if(url.pathname.startsWith('/api/'))return j({ok:false,error:'preview_read_only'},ungated?200:403);
    assert.ok(RUNTIME_FILES.includes(url.pathname.slice(1)));
    return new Response(mutate&&url.pathname.endsWith('zpp-timeline.js')?Buffer.from('stale'):bytes);
  };
}
const reader=async()=>bytes;
test('isolated local HTTP harness covers health, method gates, corpus HOLD and six exact static paths',async()=>{
  const r=await runLocalWorkerSmoke({fetcher:fixture(),sourceReader:reader});
  assert.equal(r.status,'LOCAL_HTTP_PASS_ONLY');assert.equal(r.releaseAuthorized,false);assert.equal(r.results.length,19);
});
test('never accepts bound AI, a fabricated release, ungated methods, stale bytes or a false legal readiness',async()=>{
  for(const x of [{ai:true},{sha:'a'.repeat(40)},{ungated:true},{mutate:true},{wrongZpp:true}]){
    await assert.rejects(runLocalWorkerSmoke({fetcher:fixture(x),sourceReader:reader}));
  }
});
test('worker startup missing is an explicit HOLD, not a pass',async()=>{
  await assert.rejects(waitForHealth({fetcher:async()=>new Response(null,{status:503}),attempts:2,sleep:async()=>{}}),/LOCAL_WORKER_HTTP_STARTUP_HOLD/);
});
test('CI workflow never dispatches, deploys, or points to a nonlocal database',async()=>{
  const workflow=await readFile('.github/workflows/r78-local-worker-http.yml','utf8');
  const shell=await readFile('scripts/r78-local-worker-http.sh','utf8');
  assert.match(workflow,/pull_request:/);assert.doesNotMatch(workflow,/workflow_dispatch:|pull_request_target:|^\s*push:/m);
  assert.match(workflow,/contents: read/);assert.match(workflow,/persist-credentials: false/);assert.match(workflow,/unshare --net/);
  assert.match(shell,/d1 migrations apply PREVIEW_DB --local/);assert.match(shell,/dev --local/);
  assert.match(shell,/--var R75_PREVIEW_READ_ONLY:true/);assert.match(shell,/--var R75_ZPP_REVIEW:true/);
  assert.doesNotMatch(shell,/--remote|wrangler deploy/);
});
