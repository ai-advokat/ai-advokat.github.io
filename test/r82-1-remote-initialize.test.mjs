import test from 'node:test';
import assert from 'node:assert/strict';
import {initialize,makeApi,prepare} from '../scripts/r82-1-remote-initialize.mjs';
import {TARGET} from '../scripts/r82-isolated-staging-preflight.mjs';
const names=await prepare('.');
const identity={uuid:TARGET.uuid,name:TARGET.database};
function mock({wrong=false,extra=false,nonempty=false,bookmark=true,ledger=names,token='active',failApply=false}={}){
 let invoked=0;
 const api=async(path,sql)=>{
  if(path==='/tokens/verify')return {result:{status:token}};
  if(path.startsWith('/d1/database?'))return {result:extra?[identity,identity]:[identity],result_info:{total_count:extra?2:1}};
  if(path.endsWith('/time_travel/bookmark'))return {result:{bookmark:bookmark?'mock-bookmark':null}};
  if(path.endsWith('/query'))return {result:[{success:true,results:sql.includes('sqlite_schema')?(nonempty?[{name:'existing'}]:[]):ledger.map(name=>({name}))}]};
  return {result:wrong?{uuid:'invalid',name:TARGET.database}:identity};
 };
 const apply=()=>{invoked++;if(failApply)throw Error('mock interrupted');};
 return {api,apply,count:()=>invoked};
}
test('all 53 frozen files and exact remote ledger',async()=>{const m=mock();assert.deepEqual(await initialize({...m,names,report:()=>{}}),{status:'PASS',count:53});assert.equal(m.count(),1);});
for(const [k,opts] of Object.entries({wrong:{wrong:true},extra:{extra:true},nonempty:{nonempty:true},bookmark:{bookmark:false},token:{token:'disabled'}})){
 test('refuses before write: '+k,async()=>{const m=mock(opts);await assert.rejects(initialize({...m,names,report:()=>{}}));assert.equal(m.count(),0);});
}
test('ledger mismatch fails after apply',async()=>{const m=mock({ledger:names.slice(0,52)});await assert.rejects(initialize({...m,names,report:()=>{}}),/ledger differs/);assert.equal(m.count(),1);});
test('interrupted migration is never retried',async()=>{const m=mock({failApply:true});await assert.rejects(initialize({...m,names,report:()=>{}}));assert.equal(m.count(),1);});
test('API refuses redirected requests and pins account',async()=>{let call;const api=makeApi('cfat_dummy',async(url,opts)=>{call={url,opts};return {ok:true,json:async()=>({success:true})};});await api('/tokens/verify');assert.equal(call.url,'https://api.cloudflare.com/client/v4/accounts/'+TARGET.account+'/tokens/verify');assert.equal(call.opts.redirect,'error');assert.equal(call.opts.method,'GET');});
