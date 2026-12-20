import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script} from 'node:vm';
import {watchSnapshot,previewWatch,WATCH_PATH} from '../src/preview-current-law-watch.js';
const sample={
 version:'AI_ADVOCAT_MK_CURRENT_LAW_WATCH_R2',captured_at:'2026-12-20T11:00:00Z',poll_interval_minutes:30,
 governance:{human_gate_required:true,automatic_current_law_promotion:false},
 counts:{pages:6,pages_ok:2},diff:{state:'UPDATED',changed_pages:[],requires_human_review:false,new_candidates:[
 {url:'https://akademik.mk/example',instrument_title:'Тест'},
 {url:'https://ustavensud.mk.bad.invalid/',instrument_title:'Друг тест'}
 ]}
};
const now=Date.parse('2026-12-20T14:00:00Z');
test('stale and partial reports remain explicitly distinguishable from healthy coverage',()=>{
 const s=watchSnapshot(sample,now);
 assert.equal(s.stale,true);
 assert.equal(s.limited_coverage,true);
 assert.equal(s.governance.human_gate_required,true);
 assert.equal(s.diff.new_candidates[0].url,'https://akademik.mk/example');
 assert.equal(s.diff.new_candidates[1].url,null);
 assert.equal(watchSnapshot({...sample,governance:{human_gate_required:false}},now),null);
 assert.equal(watchSnapshot({...sample,captured_at:'2026-12-21T00:00:00Z'},now),null);
});
const req=method=>new Request('https://preview.example'+WATCH_PATH+'?source=https://untrusted.invalid/',{method,headers:{Authorization:'do not forward'}});
test('only fixed public URL is read, credentials and input are not forwarded',async()=>{
 const r=await previewWatch(req('GET'),{now,fetcher:async(u,opt)=>{
  assert.equal(u,'https://ai-advokat.github.io'+WATCH_PATH);
  assert.equal(opt.method,'GET');
  assert.equal(opt.redirect,'error');
  assert.equal(opt.credentials,'omit');
  assert.equal(opt.headers.Authorization,undefined);
  return Response.json(sample);
 }});
 assert.equal(r.status,200);
 assert.equal((await r.json()).counts.pages_ok,2);
 const deny=await previewWatch(req('POST'),{fetcher:()=>assert.fail('POST cannot fetch')});
 assert.equal(deny.status,405);
});
test('bad upstream data shows unavailable and never pretends zero changes',async()=>{
 for(const r of [new Response('no',{status:404}),Response.json({}, {headers:{'Content-Length':'262145'}}),Response.json({})]){
   const out=await previewWatch(req('GET'),{now,fetcher:()=>r});
   assert.equal(out.status,503);
   assert.match((await out.json()).error,/unavailable|unverified/);
 }
});
test('portal uses safe DOM links and says source freshness and coverage; production flag stays absent',()=>{
 const page=readFileSync('consolidator/index.html','utf8'), cfg=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
 assert.match(page,/ДЕЛУМНА ПОКРИЕНОСТ/);
 assert.match(page,/ЗАСТАРЕНА/);
 assert.match(page,/Отвори секундарен сигнал/);
 assert.equal(cfg.vars.R75_WATCH_PREVIEW,undefined);
 assert.equal(cfg.previews.vars.R75_WATCH_PREVIEW,'true');
 for(const m of page.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
});
