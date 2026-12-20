import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';
import {resolveCaseExportApi} from '../assets/casepilot-export.js';
import {previewOrigin,verifyPreview,PREVIEW_ASSETS} from '../scripts/verify-r74-preview-readonly.mjs';
const origin='https://65ea0807-ai-advokat-staging.aiadvokat16.workers.dev';
const sha='a'.repeat(40);
test('reject production, arbitrary host, HTTP and URL tricks before any request',()=>{
  for(const u of ['https://ai-advokat-github-io.aiadvokat16.workers.dev','https://aiadvokat16.mk',origin+'.evil.example',origin+'/api',origin+'?x=1',origin+'#x',origin.replace('https:','http:'),origin.replace('https://','https://user@')])
    assert.throws(()=>previewOrigin(u),/preview_origin_not_allowlisted/);
  assert.equal(previewOrigin(origin),origin);
});
function fixture({identity=true,missing=false,altered=false,healthOverrides={},header=true}={}){
  return async (url,opts)=>{
    assert.equal(url.origin,origin);assert.equal(opts.method,'GET');assert.equal(opts.credentials,'omit');assert.equal(opts.redirect,'error');
    if(url.pathname==='/api/health')return Response.json({ok:true,releaseSha:identity?sha:null,publicMode:'read_only',humanGate:true,database:{bound:true,schemaReady:true},...healthOverrides},{headers:identity&&header?{'x-ai-advokat-release':sha}:{}});
    if(url.pathname==='/api/articles'){
      if(missing)return new Response('',{status:404});
      return Response.json({ok:true,instrument:{canonicalKey:'mk:zpp'},articles:[{articleNumber:url.searchParams.get('article'),text:'Synthetic test fixture only, not legal text',sourceUrl:'https://example.invalid/fixture'}]});
    }
    assert.ok(PREVIEW_ASSETS.some(x=>new URL(x[1],origin).pathname===url.pathname && new URL(x[1],origin).search===url.search));
    return new Response(altered?'altered':'expected');
  };
}
test('read-only checks never claim provider UAT, source review or isolation',async()=>{
  const r=await verifyPreview({origin,expectedSha:sha,fetcher:fixture(),sourceReader:async()=>Buffer.from('expected')});
  assert.equal(r.readOnlyParityPass,true);assert.equal(r.allArticlesPresent,true);assert.equal(r.previewPreflight,'PASS_READ_ONLY');assert.deepEqual(r.blockers,[]);
  assert.equal(r.providerUat,'NOT_TESTED');assert.equal(r.isolatedDatabaseVerified,false);assert.equal(r.productionReleaseApproved,false);
  assert.ok(r.articles.every(a=>a.legalReview==='NOT_TESTED'));
});
test('health 200 without exact release identity and missing ZPP fail closed',async()=>{
  const r=await verifyPreview({origin,expectedSha:sha,fetcher:fixture({identity:false,missing:true}),sourceReader:async()=>Buffer.from('expected')});
  assert.equal(r.health.ok,true);assert.equal(r.readOnlyParityPass,false);assert.equal(r.allArticlesPresent,false);
});
test('static hash mismatch fails even with exact release',async()=>{
  const r=await verifyPreview({origin,expectedSha:sha,fetcher:fixture({altered:true}),sourceReader:async()=>Buffer.from('expected')});
  assert.equal(r.health.identityPass,true);assert.equal(r.readOnlyParityPass,false);
});
test('CasePilot export defaults to local/preview origin, retains production Pages fallback',()=>{
  for(const url of [origin,'http://127.0.0.1:8787','http://localhost:8787'])assert.equal(resolveCaseExportApi(new URL(url)),url);
  assert.equal(resolveCaseExportApi(new URL('https://ai-advokat.github.io')),'https://ai-advokat-github-io.aiadvokat16.workers.dev');
});
test('Academy preview full-tab and iframe never target production; iframe remains lazy',()=>{
  const nodes=new Map(['academyChatLaunch','academyChatDialog','academyChatOpenHero','academyChatClose','academyChatFrame','academyChatFullLink','academyChatFullHero'].map(id=>[id,{addEventListener(n,f){this[n]=f;},setAttribute(){},focus(){},replaceChildren(x){this.frame=x;},showModal(){this.open=true;}}]));
  const doc={readyState:'complete',getElementById:id=>nodes.get(id),addEventListener(){},createElement(){return {setAttribute(){}};}};
  runInNewContext(readFileSync('assets/academy-ai-advokat-chat.js','utf8'),{location:new URL(origin),document:doc});
  assert.equal(nodes.get('academyChatFullLink').href,origin+'/bot/');
  assert.equal(nodes.get('academyChatFullHero').href,origin+'/bot/');
  assert.equal(nodes.get('academyChatFrame').frame,undefined);
  nodes.get('academyChatLaunch').click();
  assert.equal(nodes.get('academyChatFrame').frame.src,origin+'/bot/');
});
test('protected Pages sync covers CasePilot import in copy and parity without disabling protection',()=>{
  const sync=readFileSync('.github/workflows/sync-pages-runtime.yml','utf8');
  assert.match(sync,/environment: production/);
  assert.match(sync,/node --check assets\/casepilot-export\.js/);
  assert.match(sync,/^\s+assets\/casepilot-export\.js$/m);
  assert.match(sync,/for f in .*assets\/casepilot-export\.js.*; do/);
});

for(const [label,options,code] of [
  ['write mode',{healthOverrides:{publicMode:'write'}},'STAGING_HEALTH_CONTROLS_NOT_VERIFIED'],
  ['missing gate',{healthOverrides:{humanGate:undefined}},'STAGING_HEALTH_CONTROLS_NOT_VERIFIED'],
  ['schema not ready',{healthOverrides:{database:{bound:true,schemaReady:false}}},'STAGING_HEALTH_CONTROLS_NOT_VERIFIED'],
  ['body SHA mismatch',{healthOverrides:{releaseSha:'b'.repeat(40)}},'EXACT_RUNTIME_SHA_NOT_VERIFIED'],
  ['missing response header',{header:false},'EXACT_RUNTIME_SHA_NOT_VERIFIED'],
  ['absent legal article',{missing:true},'REQUESTED_ZPP_PRESENCE_NOT_VERIFIED'],
  ['altered static content',{altered:true},'STATIC_ASSET_PARITY_NOT_VERIFIED']
]){
  test('R75 preview holds: '+label,async()=>{
    const actual=await verifyPreview({origin,expectedSha:sha,fetcher:fixture(options),sourceReader:async()=>Buffer.from('expected')});
    assert.equal(actual.previewPreflight,'HOLD');assert.ok(actual.blockers.includes(code));
    assert.equal(actual.isolatedDatabaseVerified,false);assert.equal(actual.productionReleaseApproved,false);
  });
}
