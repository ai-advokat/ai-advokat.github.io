import test from 'node:test';
import assert from 'node:assert/strict';
import {runTemporary,preflight} from '../scripts/r841-temporary-live.mjs';
import {TARGET} from '../scripts/r82-isolated-staging-preflight.mjs';
import {HOST} from '../src/r841-temporary-readonly.mjs';
const old={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''};
const next={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R841_PHASE:'temporary_read_only',R841_EXPECTED_HOST:HOST};
const db={uuid:TARGET.uuid,name:TARGET.database};
function fixture({badInventory=false,badBinding=false,preview=false,initialOpen=false,deployFail=false,probeFail=false}={}){
 let deployed=false,open=initialOpen,events=[];
 return {events,api:async(p,enable)=>{
  if(p==='/tokens/verify')return {result:{status:'active'}};
  if(p==='/d1/database?page=1&per_page=100')return {result:badInventory?[db,db]:[db]};
  if(p==='/d1/database/'+TARGET.uuid)return {result:db};
  if(p==='/workers/scripts')return {result:[{id:TARGET.worker}]};
  if(p.endsWith('/subdomain')){if(enable!==undefined){open=enable;events.push(enable?'open':'close');}return {result:{enabled:open,previews_enabled:preview}};}
  if(p.endsWith('/settings'))return {result:{bindings:[{name:'DB',type:'d1',id:TARGET.uuid},...Object.entries(deployed?next:old).map(([name,text])=>({name,text,type:'plain_text'})),...(deployed?['R841_INGRESS_KEY','R841_EXPIRES_AT'].map(name=>({name,type:'secret_text'})):[]),...(badBinding?[{name:'OPENAI_API_KEY',type:'secret_text'}]:[])]}};
  throw Error('unexpected path');
 },deploy:async()=>{events.push('deploy');if(deployFail)throw Error('deploy fail');deployed=true;open=false;},probes:async()=>{assert.equal(open,true);events.push('probe');if(probeFail)throw Error('probe fail');},report:()=>{}};
}
test('exact local migration, isolation and closed config',()=>preflight());
test('verified closed deployment, temporarily open, probe, close',async()=>{const f=fixture();assert.equal((await runTemporary(f)).status,'REMOTE_READ_ONLY_PASS');assert.deepEqual(f.events,['deploy','open','probe','close']);});
test('already enabled R83 closed before update',async()=>{const f=fixture({initialOpen:true});await runTemporary(f);assert.deepEqual(f.events,['close','deploy','open','probe','close']);});
for(const label of ['badInventory','badBinding','preview'])test('refuse unexpected metadata '+label,async()=>{const f=fixture({[label]:true});await assert.rejects(runTemporary(f));assert.deepEqual(f.events,[]);});
for(const label of ['deployFail','probeFail'])test('always close after '+label,async()=>{const f=fixture({[label]:true});await assert.rejects(runTemporary(f));assert.equal(f.events.at(-1),'close');});
