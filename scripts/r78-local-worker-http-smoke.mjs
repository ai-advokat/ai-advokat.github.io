// Exact local HTTP acceptance only. This harness has no configurable remote origin.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';

export const LOCAL_ORIGIN='http://127.0.0.1:18765';
export const RUNTIME_FILES=Object.freeze([
  'assets/zpp-timeline.js','assets/legal-formatter-v10.4/lfcore.js',
  'assets/consolidator-intake-review.js','assets/analytics.js',
  'assets/legal-base.js','assets/bot-device-access.mjs',
]);
const delay=ms=>new Promise(r=>setTimeout(r,ms));

async function requestLocal(fetcher,path,method='GET'){
  const url=new URL(path,LOCAL_ORIGIN);
  if(url.origin!==LOCAL_ORIGIN)throw Error('non_loopback_target');
  return fetcher(url,{method,redirect:'error',signal:AbortSignal.timeout(10000)});
}

export async function waitForHealth({fetcher=fetch,attempts=45,sleep=delay}={}){
  for(let i=0;i<attempts;i++){
    try{
      const response=await requestLocal(fetcher,'/api/health');
      if(response.status===200)return;
    }catch{}
    if(i<attempts-1)await sleep(2000);
  }
  throw Error('LOCAL_WORKER_HTTP_STARTUP_HOLD');
}

export async function runLocalWorkerSmoke({fetcher=fetch,sourceReader=readFile}={}){
  const results=[];
  async function jsonProbe(name,path,status,validate,method='GET'){
    const r=await requestLocal(fetcher,path,method);
    assert.equal(r.status,status,name);
    const j=await r.json();
    validate(j,r);
    results.push({name,status,pass:true});
  }
  await jsonProbe('local migrated D1 and preview boundary','/api/health',200,(j,r)=>{
    assert.equal(j.ok,true);
    assert.equal(j.publicMode,'read_only');
    assert.equal(j.humanGate,true);
    assert.equal(j.previewReadOnly,true);
    assert.equal(j.workersAiBound,false);
    assert.equal(j.releaseSha,null,'local runtime must not claim an attested deployment');
    assert.equal(r.headers.get('x-ai-advokat-release'),null);
    for(const key of ['bound','reachable','schemaReady'])assert.equal(j.database?.[key],true);
    assert.equal(Number(j.database?.schemaVersion),53);
  });
  const options=await requestLocal(fetcher,'/api/health','OPTIONS');
  assert.equal(options.status,204);
  results.push({name:'health preflight',status:204,pass:true});
  for(const [method,path] of [
    ['POST','/api/health'],['GET','/api/instruments'],['GET','/api/legal-news'],
    ['POST','/api/chat'],['POST','/api/bot'],['POST','/api/voice/transcribe'],
    ['POST','/api/ui-translate']
  ]){
    await jsonProbe('read-only refusal '+method+' '+path,path,403,j=>{
      assert.equal(j.ok,false); assert.equal(j.error,'preview_read_only');
      assert.equal(j.answer,undefined);
    },method);
  }
  await jsonProbe('invalid date is not guessed','/api/articles?instrument=mk%3Azpp&date=not-a-date',400,j=>assert.equal(j.error,'invalid_date'));
  await jsonProbe('unknown instrument not invented','/api/articles?instrument=ci%3Anonexistent',404,j=>assert.equal(j.error,'instrument_not_found'));
  for(const [path,error] of [
    ['/api/articles?instrument=mk%3Azpp&article=517','zpp_reference_date_required'],
    ['/api/articles?instrument=mk%3Azpp&article=517&date=2027-01-18','zpp_transition_review_required'],
  ]){
    await jsonProbe('conditional ZPP hold '+error,path,409,j=>{
      assert.equal(j.ok,false);assert.equal(j.error,error);assert.equal(j.classification,'HOLD');
      assert.equal(j.providerCalled,false);assert.deepEqual(j.versions,[]);
      assert.equal(j.answer,undefined);assert.equal(j.articles,undefined);
    });
  }
  for(const path of RUNTIME_FILES){
    const r=await requestLocal(fetcher,'/'+path);
    assert.equal(r.status,200,path);
    const received=Buffer.from(await r.arrayBuffer());
    const expected=await sourceReader(path);
    assert.ok(received.equals(Buffer.from(expected)),path+' byte mismatch');
    results.push({name:'exact local static bytes '+path,status:200,pass:true});
  }
  return {status:'LOCAL_HTTP_PASS_ONLY',providerCalls:0,releaseAuthorized:false,results};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  try{
    await waitForHealth();
    console.log(JSON.stringify(await runLocalWorkerSmoke(),null,2));
  }catch(e){console.error('LOCAL_HTTP_HOLD:',e.message);process.exitCode=1;}
}
