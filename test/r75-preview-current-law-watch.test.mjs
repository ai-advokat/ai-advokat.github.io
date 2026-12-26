import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Script,runInNewContext} from 'node:vm';
import worker from '../src/index.js';
const url='https://ai-advokat.github.io/data/mk-current-law-watch-latest.json';
const sample={version:'AI_ADVOCAT_MK_CURRENT_LAW_WATCH_R2',captured_at:'2026-12-20T11:00:00Z',poll_interval_minutes:30,governance:{human_gate_required:true,automatic_current_law_promotion:false},counts:{pages:14,pages_ok:2},diff:{state:'UPDATED',changed_pages:[],requires_human_review:false,new_candidates:[]}};
const html=readFileSync('consolidator/index.html','utf8');
const fn=html.slice(html.indexOf('let watchLoadSequence'),html.indexOf('function setStatus'));
const fake=()=>({className:'',textContent:'',append(){},replaceChildren(){}});
test('only the named preview page gets narrowly scoped connect permission',async()=>{
 const env={R75_PREVIEW_READ_ONLY:'true',R75_WATCH_PREVIEW:'true',ASSETS:{fetch(){return new Response('asset');}}};
 for(const [host,path,vars,allowed] of [
   ['x.invalid','/consolidator/',env,true],
   ['x.invalid','/bot/',env,false],
   ['app.aiadvokat16.mk','/consolidator/',{ASSETS:env.ASSETS,R75_WATCH_PREVIEW:'true'},false]
 ]){
   const res=await worker.fetch(new Request('https://'+host+path),vars,{});
   const csp=res.headers.get('content-security-policy').split(';').find(s=>s.trim().startsWith('connect-src'));
   assert.equal(csp.includes(url),allowed);
 }
});
test('preview loads only the public snapshot without credentials and marks stale, partial coverage',async()=>{
 const elems=new Map();const $=key=>{if(!elems.has(key))elems.set(key,fake());return elems.get(key)};
 class FakeDate extends Date{static now(){return Date.parse('2026-12-20T14:00:00Z')}}
 const actual=await runInNewContext(fn+'\nloadCurrentLawWatch()',{
   $,Date:FakeDate,AbortSignal,URL,document:{createElement:fake},location:{hostname:'review-name-ai-advokat-staging.aiadvokat16.workers.dev'},
   fetch:async (u,o)=>{assert.equal(u,url);assert.equal(o.credentials,'omit');assert.equal(o.redirect,'error');assert.equal(o.referrerPolicy,'no-referrer');return Response.json(sample)}
 });
 assert.equal(actual,undefined);
 assert.match($('watchState').textContent,/ЗАСТАРЕНА.+ДЕЛУМНА ПОКРИЕНОСТ/);
 assert.equal($('watchPages').textContent,'2 / 14');
 assert.equal($('watchGate').textContent,'ЗАДОЛЖИТЕЛНА');
});
test('unavailable or invalid data is not announced as zero change',async()=>{
 const elems=new Map();const $=key=>{if(!elems.has(key))elems.set(key,fake());return elems.get(key)};
 await runInNewContext(fn+'\nloadCurrentLawWatch()',{
   $,Date,AbortSignal,URL,document:{createElement:fake},location:{hostname:'app.aiadvokat16.mk'},
   fetch:async (u)=>{assert.equal(u,'/data/mk-current-law-watch-latest.json');return Response.json({}, {status:503})}
 });
 assert.match($('watchState').textContent,/не може да се потврди/);
 assert.equal($('watchPages').textContent,'—');
});
test('preview flag is not enabled in production',()=>{
 const cfg=JSON.parse(readFileSync('wrangler.jsonc','utf8'));
 assert.equal(cfg.vars.R75_WATCH_PREVIEW,undefined);
 assert.equal(cfg.previews.vars.R75_WATCH_PREVIEW,'true');
 for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new Script(m[1]);
});
