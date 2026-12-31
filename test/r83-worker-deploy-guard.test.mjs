import test from 'node:test';import assert from 'node:assert/strict';
import {initialWorkerDeploy} from '../scripts/r83-worker-deploy-guard.mjs';
import {TARGET} from '../scripts/r82-isolated-staging-preflight.mjs';
const db={uuid:TARGET.uuid,name:TARGET.database};
const vars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''};
function mock({extraDb=false,existing=false,open=false,provider=false,badDb=false,badToken=false,interruption=false}={}){
 let n=0;
 return {count:()=>n,deploy:()=>{n++;if(interruption)throw Error('interrupted')},api:async p=>{
  if(p==='/tokens/verify')return {result:{status:badToken?'disabled':'active'}};
  if(p.startsWith('/d1/database?'))return {result:extraDb?[db,db]:[db]};
  if(p.startsWith('/d1/database/'))return {result:db};
  if(p==='/workers/scripts')return {result:existing||n?[{id:TARGET.worker}]:[]};
  if(p.endsWith('/subdomain'))return {result:{enabled:open,previews_enabled:false}};
  return {result:{bindings:[{type:'d1',name:'DB',id:badDb?'wrong':TARGET.uuid},...Object.entries(vars).map(([name,text])=>({type:'plain_text',name,text})),...(provider?[{type:'ai',name:'AI'}]:[])]}};
 }};
}
test('closed deploy validates exact target and bindings',async()=>{const m=mock();assert.equal((await initialWorkerDeploy({...m,report:()=>{}})).status,'CLOSED_DEPLOY_PASS');assert.equal(m.count(),1);});
for(const k of ['extraDb','existing','badToken'])test('pre-write refuses '+k,async()=>{const m=mock({[k]:true});await assert.rejects(initialWorkerDeploy({...m,report:()=>{}}));assert.equal(m.count(),0);});
for(const k of ['open','provider','badDb','interruption'])test('post-write HOLD '+k,async()=>{const m=mock({[k]:true});await assert.rejects(initialWorkerDeploy({...m,report:()=>{}}));assert.equal(m.count(),1);});
