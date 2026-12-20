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
test("Pages R2: all 20 exact public assets and expected source-main marker pass",async()=>{
  const report=await verifyPagesRelease({expectedSha,fetcher:fixture()});
  assert.equal(report.assets.length,20);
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
