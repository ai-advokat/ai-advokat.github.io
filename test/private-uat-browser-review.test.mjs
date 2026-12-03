import test from 'node:test';
import assert from 'node:assert/strict';
import {randomBytes} from 'node:crypto';
import fs from 'node:fs';
import worker,{UAT_HOST} from '../scripts/private-uat-browser-review.mjs';

const operator=randomBytes(32).toString('base64url');
const lawyer=randomBytes(32).toString('base64url');
let hits=0,received;
const env={UAT_BROWSER_MODE:'REVIEW',UAT_OPERATOR_PASSWORD:operator,UAT_LAWYER_PASSWORD:lawyer,ASSETS:{async fetch(r){hits++;received=r;return new Response('asset',{headers:{'Content-Type':'text/html','Cache-Control':'public','Access-Control-Allow-Origin':'*','Set-Cookie':'unsafe=1','ETag':'test'}});}}};
const auth=(name='operator',password=operator)=>'Basic '+btoa(name+':'+password);
const get=(path='/',opts={},override={})=>worker.fetch(new Request('https://'+UAT_HOST+path,{...opts,headers:{Authorization:auth(),...opts.headers}}),{...env,...override});

test('default configuration is closed, no database, AI, schedules or preview',()=>{
 const c=JSON.parse(fs.readFileSync('wrangler.uat-browser-review.jsonc','utf8'));
 assert.equal(c.vars.UAT_BROWSER_MODE,'HOLD');assert.equal(c.workers_dev,false);assert.equal(c.preview_urls,false);assert.equal(c.assets.run_worker_first,true);
 for(const k of ['ai','d1_databases','r2_buckets','durable_objects','triggers','routes','migrations'])assert.equal(k in c,false);
});
test('wrong host and HTTP fail closed',async()=>{
 for(const url of ['https://ai-advokat-github-io.aiadvokat16.workers.dev/','http://'+UAT_HOST+'/','https://other.workers.dev/'])assert.equal((await worker.fetch(new Request(url,{headers:{Authorization:auth()}}),env)).status,503);
});
test('missing, invalid, equal or HOLD secrets fail closed',async()=>{
 for(const o of [{UAT_BROWSER_MODE:'HOLD'},{UAT_OPERATOR_PASSWORD:''},{UAT_LAWYER_PASSWORD:'short'},{UAT_LAWYER_PASSWORD:operator},{ASSETS:null}])assert.equal((await get('/',{},o)).status,503);
});
test('anonymous request gets 401 and never reaches assets',async()=>{
 const before=hits;const r=await get('/',{headers:{Authorization:''}});assert.equal(r.status,401);assert.match(r.headers.get('WWW-Authenticate'),/^Basic/);assert.equal(hits,before);
});
test('incorrect password and username fail',async()=>{
 for(const v of [auth('operator',lawyer),auth('admin',operator),'Bearer x','Basic !!!!'])assert.equal((await get('/',{headers:{Authorization:v}})).status,401);
});
test('both distinct credentials can open actual asset path',async()=>{
 for(const v of [auth(),auth('lawyer',lawyer)]){const r=await get('/consolidator/',{headers:{Authorization:v}});assert.equal(r.status,200);assert.equal(await r.text(),'asset');}
});
test('authentication is required for assets and API',async()=>{
 for(const p of ['/assets/ai-advokat-chat.js','/bot/','/api/health','/api/capabilities'])assert.equal((await get(p,{headers:{Authorization:''}})).status,401);
});
test('credentials and cookies are stripped before the underlying application',async()=>{
 const r=await get('/',{headers:{Cookie:'private=1','X-AI-Advokat-UAT-Token':'spoof','If-None-Match':'old'}});assert.equal(r.status,200);
 for(const k of ['Authorization','Cookie','X-AI-Advokat-UAT-Token','If-None-Match'])assert.equal(received.headers.has(k),false);
});
test('no-store, no external connection, no cross-origin frame or cookie',async()=>{
 const r=await get('/');assert.match(r.headers.get('Cache-Control'),/no-store/);assert.match(r.headers.get('Content-Security-Policy'),/connect-src 'self';/);assert.match(r.headers.get('Content-Security-Policy'),/worker-src 'none'/);assert.equal(r.headers.get('X-Frame-Options'),'DENY');
 for(const k of ['Set-Cookie','Access-Control-Allow-Origin','ETag'])assert.equal(r.headers.has(k),false);
});
test('cross-origin fetch and cross-site subresources rejected',async()=>{
 for(const headers of [{Origin:'https://example.org'},{'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'no-cors'},{'Sec-Fetch-Site':'same-site'}])assert.equal((await get('/',{headers})).status,403);
 assert.equal((await get('/',{headers:{'Sec-Fetch-Site':'cross-site','Sec-Fetch-Mode':'navigate','Sec-Fetch-Dest':'document'}})).status,200);
});
test('blocks all paid AI, writes, uploads and membership requests',async()=>{
 const before=hits;
 for(const p of ['/api/chat','/api/bot','/api/assistant','/api/ui-translate','/api/voice/transcribe','/api/cases','/api/consolidator/import','/api/membership/request']){
  assert.equal((await get(p)).status,503);assert.equal((await get(p,{method:'POST',body:'{}'})).status,503);
 }assert.equal(hits,before);
});
test('service workers and internal files cannot be requested',async()=>{
 for(const p of ['/service-worker.js','/.github/workflows/test.yml','/wrangler.jsonc','/src/index.js','/scripts/verify.mjs','/test/x.mjs','/migrations/x.sql','/corpus/x.json','/api%2Fchat'])assert.equal((await get(p)).status,403);
 assert.equal((await get('/assets/a.js',{headers:{'Service-Worker':'script'}})).status,403);
});
test('public browser module remains available',async()=>assert.equal((await get('/src/chat-privacy.js')).status,200));
test('same-origin redirect allowed, production redirect blocked',async()=>{
 const local={ASSETS:{fetch:async()=>new Response(null,{status:302,headers:{Location:'/next'}})}};
 assert.equal((await get('/page',{},local)).status,302);
 const remote={ASSETS:{fetch:async()=>new Response(null,{status:302,headers:{Location:'https://ai-advokat-github-io.aiadvokat16.workers.dev/'}})}};
 assert.equal((await get('/page',{},remote)).status,403);
});
test('real core health reports missing DB even if caller supplies live bindings',async()=>{
 let calls=0;const trap=()=>{calls++;throw Error('unexpected binding call');};
 const r=await get('/api/health',{}, {DB:{prepare:trap},AI:{run:trap},OPENAI_API_KEY:'synthetic',CASE_FILES:{get:trap}});
 assert.equal(r.status,503);const data=await r.json();assert.equal(data.database.bound,false);assert.equal(calls,0);
});
test('real capabilities and health cannot make external network calls',async()=>{
 let count=0;const original=globalThis.fetch;globalThis.fetch=async()=>{count++;throw Error('external call blocked');};
 try{const r=await get('/api/capabilities');assert.equal(r.status,200);const data=await r.json();assert.equal(data.capabilities.d1,'not_bound');assert.equal((await get('/api/db-status')).status,503);assert.equal(count,0);}finally{globalThis.fetch=original;}
});
test('HEAD works without granting API write access',async()=>{assert.equal((await get('/assets/a.js',{method:'HEAD'})).status,200);assert.equal((await get('/api/health',{method:'OPTIONS'})).status,503);});
