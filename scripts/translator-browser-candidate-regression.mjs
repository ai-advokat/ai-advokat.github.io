// R19 pre-deploy real-browser acceptance on the exact PR source.
// Serves the repo's index.html locally; mocks only the translation transport.
// This is *not* a live provider acceptance substitute.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile,writeFile} from "node:fs/promises";
import {execFileSync} from "node:child_process";
import {buildPublicUiInventory} from "./build-ui-translation-pack.mjs";
import path from "node:path";
import {chromium} from "playwright-core";

const root=process.cwd();
const mime={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".ico":"image/x-icon",".jpg":"image/jpeg",".woff2":"font/woff2"};
const server=createServer(async(req,res)=>{
  let target;
  try{
    const pathname=decodeURIComponent(new URL(req.url,"http://127.0.0.1").pathname);
    target=path.resolve(root,"."+((pathname==="/"||pathname==="")?"/index.html":pathname));
    if(target!==path.join(root,"index.html")&&!target.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    const bytes=await readFile(target);
    res.writeHead(200,{"content-type":mime[path.extname(target)]||"application/octet-stream","cache-control":"no-store"});
    res.end(bytes);
  }catch{res.writeHead(404);res.end("not found");}
});
const listen=()=>new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const close=()=>new Promise(resolve=>server.close(resolve));
const report=[];
let browser;
try{
  await listen();
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage"]});
  for(const scenario of ["complete","partial","rtl-partial","row-mismatch","oversize-priority"]){
    const targetLanguage=scenario==="rtl-partial"?"ar":"sq";
    const translatedMarker=scenario==="rtl-partial"?"اختبار_":"SQ_TEST_";
    const context=await browser.newContext({locale:"mk-MK",serviceWorkers:"block"});
    const page=await context.newPage();
    // Capture the exact user-visible source before asynchronous provider rows
    // arrive: a reordered provider response may NEVER corrupt that text.
    await page.addInitScript((injectOversize)=>document.addEventListener("DOMContentLoaded",()=>{
      window.__r24OriginalTopLine=document.querySelector("[data-i18n='topLine']")?.textContent||"";
      if(injectOversize){
        // A >1200-character priority source is intentionally not sent to the
        // Worker. It must not indefinitely block other verified translations.
        const header=document.querySelector("header");
        if(header){
          const fixture=document.createElement("span");
          fixture.textContent="Долг тест текст за приоритетен приказ. ".repeat(48);
          fixture.setAttribute("data-fixture-oversize-priority","true");
          header.prepend(fixture);
        }
      }
    }),scenario==="oversize-priority");
    const pageErrors=[],network=[];
    page.on("pageerror",e=>pageErrors.push(String(e?.message||e).slice(0,300)));
    page.on("console",m=>{if(m.type()==="error")pageErrors.push(m.text().slice(0,220));});
    let requests=0;
    const publicInventorySources=new Set();
    // The inventory represents only the clean local public fixture, never a
    // real user session. Disable any pre-existing pack for this baseline.
    await page.route("**/data/ui-translations/*.json",route=>route.fulfill({status:404,body:"No pack in baseline fixture"}));
    let activeTranslationRequests=0;
    let peakTranslationRequests=0;
    let manualRetry=false;
    await page.route("https://ai-advokat-github-io.aiadvokat16.workers.dev/**",async route=>{
      const req=route.request(),url=req.url();
      if(!url.includes("/api/ui-translate")){
        await route.fulfill({status:503,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:'{"ok":false,"error":"fixture_unavailable"}'});
        return;
      }
      const n=++requests;
      activeTranslationRequests+=1;
      peakTranslationRequests=Math.max(peakTranslationRequests,activeTranslationRequests);
      try{
      // A deliberately non-instant transport tests that the six-worker pool
      // actually overlaps requests; it is not a production latency estimate.
      if(scenario==="complete") await new Promise(resolve=>setTimeout(resolve,300));
      let items=[];
      try{items=JSON.parse(req.postData()||"{}").items||[];}catch{}
      if(scenario==="complete") for(const row of items) publicInventorySources.add(row.text);
      const forcedFailure=["partial","rtl-partial"].includes(scenario)&&n>12&&!manualRetry;
      const malformedRows=scenario==="row-mismatch"&&n>12;
      network.push({batch:n,count:items.length,status:forcedFailure?503:200,malformedRows});
      if(forcedFailure){
        await route.fulfill({status:503,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:'{"ok":false,"error":"fixture_provider_limit"}'});
      }else{
        // Valid rows are deliberately REVERSED to detect positional coupling;
        // malformed rows omit an ID to ensure the entire batch is rejected.
        const translations=items.map(row=>({id:String(row.id),text:translatedMarker+String(row.text||"").slice(0,24)})).reverse();
        if(malformedRows && translations.length) translations.pop();
        await route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify({ok:true,translations,provider:"fixture"})});
      }
      }finally{
        activeTranslationRequests-=1;
      }
    });
    // Reproduce the user's actual selector change instead of just writing localStorage.
    await page.goto(origin+"/",{waitUntil:"domcontentloaded",timeout:35000});
    await page.waitForSelector("#langBtn",{timeout:20000});
    await page.selectOption("#langBtn",targetLanguage);
    await page.waitForURL(new RegExp("(?:[?&])lang="+targetLanguage+"(?:&|$)"),{timeout:18000});
    // Do not mistake a correct in-progress PARTIAL shell for final READY.
    // In the failure scenario, wait for the actual surfaced capacity error.
    await page.waitForFunction(kind=>{
      const state=document.documentElement.dataset.translationState;
      const status=document.getElementById("uiTranslationStatus")?.textContent||"";
      return kind==="complete" ? state==="ready" : (state==="partial"&&status.includes("Делумен"));
    },scenario,{timeout:90000});
    const originalTopLine=await page.evaluate(()=>String(window.__r24OriginalTopLine||""));
    const state=await page.evaluate(()=>({
      lang:document.documentElement.lang,
      dir:document.documentElement.dir,
      selected:document.querySelector("#langBtn")?.value,
      target:document.documentElement.dataset.translationTarget,
      state:document.documentElement.dataset.translationState,
      scope:document.documentElement.dataset.translationScope,
      status:document.getElementById("uiTranslationStatus")?.textContent||"",
      shell:document.querySelector("[data-i18n='topLine']")?.textContent||"",
      nav:document.querySelector("[data-i18n='navSources']")?.textContent||"",
      progress:document.documentElement.dataset.translationBatchesCompleted||"",
      batches:document.documentElement.dataset.translationBatches||""
    }));
    assert.equal(state.selected,targetLanguage,"visible language selector was reverted");
    assert.equal(state.target,targetLanguage,"site-language request did not propagate");
    assert.ok(requests>0,"the browser never called /api/ui-translate");
    // 48 requests/language/hour is enforced by the Worker. Never ship a
    // full-page pass that requires more requests than its own hourly cap.
    const plannedBatches=Number(state.batches||0);
    assert.ok(plannedBatches>0&&plannedBatches<=48,
      "page translation requires "+plannedBatches+" batches, exceeding the 48/hour language cap");
    assert.ok(requests<=48,"browser exceeded the 48/hour language cap");
    assert.ok(peakTranslationRequests<=6,"browser exceeded bounded six-request concurrency");
    if(scenario==="complete"){
      assert.equal(peakTranslationRequests,Math.min(6,plannedBatches),"delayed transport did not exercise the full bounded request pool");
      assert.equal(state.state,"ready",JSON.stringify({state,network}));
      assert.equal(state.lang,"sq","completed translation must identify its language");
      assert.equal(state.dir,"ltr","completed Albanian translation must be LTR");
      assert.ok(state.shell.includes(translatedMarker)||state.nav.includes(translatedMarker),"visible shell remained untranslated");
      assert.equal(String(state.shell).trim(),(translatedMarker+originalTopLine.slice(0,24)).trim(),
        "reordered row IDs corrupted the translated top-line source");
      const sourceRevision=execFileSync("git",["rev-parse","HEAD"],{encoding:"utf8"}).trim();
      const inventory=buildPublicUiInventory({sourceRevision,language:targetLanguage,sources:[...publicInventorySources]});
      await writeFile("/tmp/ui-translation-inventory-sq.json",JSON.stringify(inventory,null,2)+"\n");
      console.log(JSON.stringify({publicUiInventory:true,sourceRevision,language:targetLanguage,units:inventory.sources.length,inventorySha256:inventory.inventorySha256}));
    }else{
      assert.equal(state.state,"partial",JSON.stringify({state,network}));
      assert.equal(state.scope,"visible_shell_partial");
      assert.equal(state.lang,targetLanguage,"partial shell must keep the selected language");
      assert.equal(state.dir,targetLanguage==="ar"?"rtl":"ltr","partial shell must preserve target direction");
      assert.ok(state.status.includes("Делумен")||state.status.includes("превод"),"partial translation must be disclosed");
      assert.ok(state.shell.includes(translatedMarker)||state.nav.includes(translatedMarker),"verified first visible shell is not translated");
      if(scenario==="row-mismatch") assert.ok(network.some(row=>row.malformedRows),
        "missing-ID fixture never exercised response integrity guard");
    }
    report.push({scenario,...state,translationRequests:requests,peakTranslationRequests,failedResponses:network.filter(r=>r.status!==200).length,nonFatalPageErrors:pageErrors.slice(0,5)});
    if(scenario==="partial"){
      // A real DOM mutation may not silently reset a failed translation pass.
      // The explicit retry must preserve verified cache entries and finish only
      // when the recovered fixture has returned all outstanding rows.
      await page.waitForSelector("#uiTranslationRetry",{state:"visible"});
      await page.evaluate(()=>{
        const el=document.createElement("p");
        el.id="retry-regression-late-dom";
        el.textContent="Synthetic late UI text";
        document.body.appendChild(el);
      });
      const beforeRetry=requests;
      await page.waitForTimeout(1100);
      assert.equal(requests,beforeRetry,"DOM mutation must not trigger translation while retry is locked");
      const partialState=await page.evaluate(()=>document.documentElement.dataset.translationState);
      assert.equal(partialState,"partial");
      manualRetry=true;
      await page.click("#uiTranslationRetry");
      await page.waitForFunction(()=>document.documentElement.dataset.translationState==="ready",null,{timeout:90000});
      assert.ok(requests>beforeRetry,"explicit retry must request missing segments");
      assert.ok(requests<=48,"recovered page exceeded language request cap");
      assert.equal(await page.locator("#uiTranslationRetry").count(),0);
      assert.equal(await page.locator("#retry-regression-late-dom").textContent(),translatedMarker+"Synthetic late UI text");
      report.push({scenario:"manual-retry-recovery",pass:true,translationRequests:requests});
    }
    await context.close();
  }
  console.log("R19 CANDIDATE BROWSER TRANSLATOR: PASS");
  console.log(JSON.stringify(report,null,2));
}catch(error){
  console.error("R19 CANDIDATE BROWSER TRANSLATOR: FAIL");
  console.error(String(error?.stack||error));
  console.error(JSON.stringify(report,null,2));
  process.exitCode=1;
}finally{
  if(browser) await browser.close().catch(()=>{});
  if(server.listening) await close();
}
