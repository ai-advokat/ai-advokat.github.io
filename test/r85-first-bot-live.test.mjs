import test from 'node:test';
import assert from 'node:assert/strict';
import {runLive,quotaProof,makeApi,preflight,ingress,rehearseIngress} from '../scripts/r85-first-bot-live.mjs';
const now=Date.parse('2026-12-31T16:00:00Z');
const q={R85_PLAN:'workers_free',R85_QUOTA_DAY:'2026-12-31',R85_QUOTA_OBSERVED_AT:'2026-12-31T15:59:00Z',R85_QUOTA_SOURCE:'owner_dashboard_total',R85_NEURONS_REMAINING:'1000'};
test('quota proof must be current, same day, verified source and >=1000',()=>{assert.equal(quotaProof(q,now).remaining,'1000');for(const [k,v] of [['R85_PLAN','workers_paid'],['R85_QUOTA_SOURCE','unknown'],['R85_NEURONS_REMAINING','999'],['R85_QUOTA_OBSERVED_AT','2026-12-31T15:44:59Z'],['R85_QUOTA_DAY','2026-12-30']])assert.throws(()=>quotaProof({...q,[k]:v},now));});
test('config exactly isolated staging',async()=>preflight());
test('no unexpected resource or mutation via API helper',async()=>{let n=0;const api=makeApi('cfat_fixture',async()=>{n++;return Response.json({success:true,result:{}})});await assert.rejects(api('/billing/subscriptions'));await assert.rejects(api('/tokens/verify',true));assert.equal(n,0);});
function fixture(restored=false){
 const uuid='f8e43427-cab1-40e5-a20a-79f2fbddd97b',db={uuid,name:'ai-advokat-r82-uat-db'};
 const d={name:'DB',type:'d1',id:uuid};
 const secret=n=>({name:n,type:'secret_text'});
 const vars=o=>Object.entries(o).map(([name,text])=>({name,text,type:'plain_text'}));
 const old=[secret('R841_INGRESS_KEY'),secret('R841_EXPIRES_AT')];
 const start=[d,{name:'ASSETS',type:'assets'},...old,...vars({ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R841_PHASE:'temporary_read_only',R841_EXPECTED_HOST:'ai-advokat-r82-uat.ai-advokat-4-staging-a4b.workers.dev'})];
 let bindings=restored?[d,{name:'ASSETS',type:'assets'},...old,...vars({ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''})]:start,enabled=false;const events=[];
 return {events,get enabled(){return enabled;},api:async(p,v)=>{
  if(p==='/tokens/verify')return {status:'active'};
  if(p==='/d1/database?page=1&per_page=100')return [db];
  if(p==='/d1/database/'+uuid)return db;
  if(p==='/workers/scripts')return [{id:'ai-advokat-r82-uat'}];
  if(p.endsWith('/settings'))return {bindings};
  if(p.endsWith('/subdomain')){if(v!==undefined){enabled=v;events.push(v?'open':'close');}return {enabled,previews_enabled:false};}
  throw Error('unexpected');
 },deploy:async()=>{events.push('deploy');bindings=[d,{name:'AI',type:'ai'},...old,...['R85_PLAN','R85_APPROVED_UTC_DAY','R85_NEURONS_REMAINING','R85_EXPIRES_AT','R85_INGRESS_KEY','RATE_LIMIT_SALT'].map(secret),...vars({ALARM_ENABLED:'false',R85_PHASE:'first_bot_only',R85_EXPECTED_HOST:'ai-advokat-r82-uat.ai-advokat-4-staging-a4b.workers.dev'})];},restore:async()=>{events.push('restore');bindings=[d,{name:'ASSETS',type:'assets'},...vars({ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''})];}};
}
test('one live probe on exact target, closes then restores no AI',async()=>{const f=fixture();await runLive({...f,key:'unused',validateFresh:()=>quotaProof(q,now),probe:async()=>{assert.equal(f.enabled,true);f.events.push('probe');},report:()=>{}});assert.deepEqual(f.events,['deploy','open','probe','close','restore']);assert.equal(f.enabled,false);});
test('failed quota blocks deploy; failed probe still closes and restores',async()=>{const a=fixture();await assert.rejects(runLive({...a,validateFresh:()=>{throw Error('quota');},report:()=>{}}));assert.deepEqual(a.events,[]);const f=fixture();await assert.rejects(runLive({...f,key:'unused',validateFresh:()=>quotaProof(q,now),probe:async()=>{f.events.push('probe');throw Error('fail');},report:()=>{}}));assert.deepEqual(f.events,['deploy','open','probe','close','restore']);assert.equal(f.enabled,false);});

test('verified closed R83 restore is a safe starting state for a fresh owner-approved run',async()=>{const f=fixture(true);await runLive({...f,key:'unused',validateFresh:()=>quotaProof(q,now),probe:async()=>{f.events.push('probe');},report:()=>{}});assert.deepEqual(f.events,['deploy','open','probe','close','restore']);});

test('ingress metadata lag: bounded read-only polling after precisely one mutation',async()=>{
 const calls=[],states=[{enabled:false,previews_enabled:false},{enabled:false,previews_enabled:false},{enabled:true,previews_enabled:false}],logs=[];
 await ingress(async(p,v)=>{calls.push(v);return v===undefined?states.shift():{};},true,{pause:async()=>{},report:m=>logs.push(m)});
 assert.deepEqual(calls,[true,undefined,undefined,undefined]);assert.equal(logs.length,3);
});
test('unsafe or unknown preview state immediately blocks opening',async()=>{
 for(const previews_enabled of [true,undefined]){
  const calls=[];
  await assert.rejects(ingress(async(p,v)=>{calls.push(v);return {enabled:true,previews_enabled};},true,{pause:async()=>assert.fail('must not wait while previews unsafe'),report:()=>{}}),/preview state unsafe/);
  assert.deepEqual(calls,[true,undefined]);
 }
});
test('persistent mismatch is bounded; never repeats opening or proceeds',async()=>{
 const calls=[];
 await assert.rejects(ingress(async(p,v)=>{calls.push(v);return {enabled:false,previews_enabled:false};},true,{pause:async()=>{},report:()=>{}}),/bounded read-back/);
 assert.deepEqual(calls,[true,...Array(8).fill(undefined)]);
});
test('closing waits until both route and previews are explicitly disabled',async()=>{
 const calls=[],states=[{enabled:true,previews_enabled:true},{enabled:false,previews_enabled:true},{enabled:false,previews_enabled:false}];
 await ingress(async(p,v)=>{calls.push(v);return v===undefined?states.shift():{};},false,{pause:async()=>{},report:()=>{}});
 assert.deepEqual(calls,[false,undefined,undefined,undefined]);
});

test('closed rehearsal has one open and close, no deploy or provider',async()=>{
 const f=fixture(true);
 await rehearseIngress({api:f.api,probe:async()=>{assert.equal(f.enabled,true);f.events.push('denial');},report:()=>{}});
 assert.deepEqual(f.events,['open','denial','close']);
});
test('rehearsal denies other phase and closes if HTTPS fails',async()=>{
 const a=fixture();
 await assert.rejects(rehearseIngress({api:a.api,probe:async()=>assert.fail('must not probe'),report:()=>{}}));
 assert.deepEqual(a.events,[]);
 const f=fixture(true);
 await assert.rejects(rehearseIngress({api:f.api,probe:async()=>{throw Error('HTTPS failure');},report:()=>{}}));
 assert.deepEqual(f.events,['open','close']);assert.equal(f.enabled,false);
});
