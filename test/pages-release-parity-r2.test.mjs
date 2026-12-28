import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {readFile} from "node:fs/promises";
import {PUBLIC_ASSETS,PAGES_ORIGIN,verifyPagesRelease} from "../scripts/verify-pages-release-parity.mjs";
const expectedSha="a".repeat(40);
const paths=new Map(PUBLIC_ASSETS.map(([path,url])=>[url,path]));
function fixture({marker=expectedSha,changedPath=null,missingPath=null,invalidMarker=false}={}){
  return async url=>{
    assert.equal(url.origin,PAGES_ORIGIN);
    if(url.pathname==="/pages-release.txt")return new Response(invalidMarker?"<html>not a marker</html>":"source_main_sha="+marker+"\n");
    const path=paths.get(url.pathname);
    assert.ok(path,"unexpected public path");
    if(path===missingPath)return new Response("not found",{status:404});
    const bytes=await readFile(path);
    return new Response(path===changedPath?Buffer.concat([bytes,Buffer.from("\n// unexpected change\n")]):bytes);
  };
}
test("Pages R2: all 30 exact public assets and expected source-main marker pass",async()=>{
  const report=await verifyPagesRelease({expectedSha,fetcher:fixture()});
  assert.equal(report.assets.length,30);
  assert.equal(report.pass,true,JSON.stringify(report.assets.filter(x=>!x.pass)));
  assert.equal(report.marker.observedSha,expectedSha);
});
test("Pages R2: unchanged runtime markers cannot hide altered asset bytes",async()=>{
  const report=await verifyPagesRelease({expectedSha,fetcher:fixture({changedPath:"assets/ai-advokat-voice.mjs"})});
  assert.equal(report.pass,false);
  const asset=report.assets.find(x=>x.path==="assets/ai-advokat-voice.mjs");
  assert.deepEqual(asset.missingMarkers,[]);
  assert.equal(asset.exactBytes,false);
});
test("Pages R2: exact files do not excuse a stale release marker",async()=>{
  const report=await verifyPagesRelease({expectedSha,fetcher:fixture({marker:"b".repeat(40)})});
  assert.ok(report.assets.every(x=>x.pass));
  assert.equal(report.marker.observedSha,"b".repeat(40));
  assert.equal(report.pass,false);
});
test("Pages R2: missing translator loader and malformed marker remain explicit failures",async()=>{
  const report=await verifyPagesRelease({expectedSha,fetcher:fixture({missingPath:"assets/ui-translation-pack.mjs",invalidMarker:true})});
  assert.equal(report.pass,false);
  assert.equal(report.marker.error,"invalid_release_marker");
  const module=report.assets.find(x=>x.path==="assets/ui-translation-pack.mjs");
  assert.equal(module.httpStatus,404);
  assert.equal(module.observedSha256,null);
});
test("Pages R2: verifier fails closed for invalid expected SHA and failed network probe",async()=>{
  await assert.rejects(verifyPagesRelease({expectedSha:"main",fetcher:fixture()}),/invalid_expected_release_sha/);
  const report=await verifyPagesRelease({expectedSha,fetcher:async()=>{throw new Error("synthetic network failure");}});
  assert.equal(report.pass,false);
  assert.ok(report.assets.every(a=>a.error==="fetch_failed"));
  assert.equal(report.marker.observedSha,null);
});
test("Pages R2: curated sync includes loader in source check, copy and byte parity, not an unreviewed language pack",()=>{
  const sync=readFileSync(".github/workflows/sync-pages-runtime.yml","utf8");
  assert.match(sync,/node --check assets\/ui-translation-pack\.mjs/);
  assert.match(sync,/^\s+assets\/ui-translation-pack\.mjs$/m);
  assert.match(sync,/for f in .*assets\/ui-translation-pack\.mjs.*; do/);
  assert.doesNotMatch(sync,/data\/ui-translations\/\*/);
  const live=readFileSync(".github/workflows/root-reliability-live-smoke.yml","utf8");
  assert.match(live,/node scripts\/verify-pages-release-parity\.mjs "\$EXPECTED_RELEASE_SHA"/);
  assert.match(live,/\/tmp\/pages-release-parity\.json/);
  assert.match(live,/grep -qx "source_main_sha=\$EXPECTED_RELEASE_SHA"/);
});

const r78Deps=["assets/zpp-timeline.js","assets/legal-formatter-v10.4/lfcore.js","assets/consolidator-intake-review.js","assets/analytics.js","assets/legal-base.js","assets/bot-device-access.mjs"];
for(const path of r78Deps){
 test(`R78 exact-marker omission or stale bytes fail: ${path}`,async()=>{
  assert.ok(PUBLIC_ASSETS.some(([p])=>p===path));
  for(const opts of [{missingPath:path},{changedPath:path}]){
   const r=await verifyPagesRelease({expectedSha,fetcher:fixture(opts)});
   assert.equal(r.marker.pass,true); assert.equal(r.pass,false);
   const observed=r.assets.find(a=>a.path===path);
   assert.equal(observed.pass,false); assert.equal(observed.httpStatus,opts.missingPath?404:200);
   assert.equal(observed.exactBytes,false);
  }
 });
}

test("R78: all 16 changed public entry documents and runtime dependencies have exact probes",()=>{
  const changedPublic=["academy/index.html","agent-architecture.html","ai-contract.html","assets/academy-ai-advokat-chat.js","assets/ai-advokat-chat.js","assets/casepilot-export.js","assets/consolidator-intake-review.js","assets/legal-formatter-v10.4/lfcore.js","assets/standalone-bot.js","assets/zoki-simple-view.css","assets/zoki-simple-view.js","assets/zpp-timeline.js","bot/index.html","consolidator/index.html","index.html","membership.html"];
  assert.equal(changedPublic.length,16);
  for(const p of changedPublic)assert.ok(PUBLIC_ASSETS.some(([path])=>path===p),p);
});
