// R78 native MediaRecorder acceptance of both actual chat frontends.
// A stalled OPTIONAL guide catalogue must not prevent a question reaching
// the internal /api/chat or external /api/bot. Providers are mocked only in
// this PR test; physical microphone and authorised provider UAT remain separate.
import assert from "node:assert/strict";
import {createServer} from "node:http";
import {readFile} from "node:fs/promises";
import path from "node:path";
import {chromium} from "playwright-core";

const root=process.cwd();
const types={".html":"text/html; charset=utf-8",".js":"text/javascript; charset=utf-8",".mjs":"text/javascript; charset=utf-8",".json":"application/json",".css":"text/css",".svg":"image/svg+xml",".png":"image/png",".webp":"image/webp",".jpg":"image/jpeg",".woff2":"font/woff2"};
let abortedSlowGuides=0;
const server=createServer(async(req,res)=>{
  try{
    const url=new URL(req.url,"http://127.0.0.1");
    if(url.pathname==="/data/guides.json"||url.pathname==="/data/public-practical-guides-38-73.json"){
      // This response is intentionally slower than the frontend's 3500ms
      // deadline, reproducing the month-long "processing..." preflight stall.
      req.on("close",()=>{if(!res.writableEnded) abortedSlowGuides+=1;});
      await new Promise(resolve=>setTimeout(resolve,7000));
      if(res.destroyed) return;
      res.writeHead(200,{"content-type":"application/json","cache-control":"no-store"});
      res.end(url.pathname.includes("public-practical")?'{"guides":[]}':'{"records":[]}');
      return;
    }
    let pathname=decodeURIComponent(url.pathname);
    if(pathname==="/"||pathname.endsWith("/")) pathname+="index.html";
    const filename=path.resolve(root,"."+pathname);
    if(!filename.startsWith(root+path.sep)){res.writeHead(403);res.end();return;}
    const bytes=await readFile(filename);
    res.writeHead(200,{"content-type":types[path.extname(filename)]||"application/octet-stream","cache-control":"no-store"});
    res.end(bytes);
  }catch{res.writeHead(404);res.end("missing");}
});
const listen=()=>new Promise(resolve=>server.listen(0,"127.0.0.1",resolve));
const close=()=>new Promise(resolve=>server.close(resolve));
let browser;
const evidence=[];
const voiceEvidence=[];
const localRecorderEvidence=[];
try{
  await listen();
  const origin="http://127.0.0.1:"+server.address().port;
  browser=await chromium.launch({headless:true,executablePath:process.env.BROWSER_EXECUTABLE||undefined,args:["--no-sandbox","--disable-dev-shm-usage","--use-fake-device-for-media-stream","--use-fake-ui-for-media-stream","--mute-audio","--disable-background-networking","--disable-component-update","--no-first-run"]});
  const cases=[
    {url:"/",input:"#aiChatInput",send:"#aiChatSend",messages:"#aiChatMessages",endpoint:"/api/chat",label:"internal"},
    {url:"/bot/",input:"#question",send:"#send",messages:"#messages",endpoint:"/api/bot",label:"external"}
  ];
  for(const testcase of cases){
    const ctx=await browser.newContext({locale:"mk-MK",serviceWorkers:"block"});
    await ctx.route("**/*",route=>new URL(route.request().url()).origin===origin?route.fallback():route.abort());
    const page=await ctx.newPage();
    let calls=0,lastRequest=null,voiceCalls=0,holdVoice=true,releaseVoice=null,markVoiceUpload=null;
    // Native Chromium getUserMedia and MediaRecorder with browser-provided virtual audio device.
    // Disable remote browser speech recognition to force MediaRecorder fallback.
    await page.addInitScript(()=>{
      const streams=[];
      Object.defineProperty(window,"__nativeVoiceProbe",{value:{streams,states:()=>streams.flatMap(s=>s.getAudioTracks().map(t=>t.readyState))}});
      for (const name of ["SpeechRecognition","webkitSpeechRecognition"]) {
        Object.defineProperty(window,name,{value:undefined,configurable:true});
      }
      const original=navigator.mediaDevices.getUserMedia.bind(navigator.mediaDevices);
      navigator.mediaDevices.getUserMedia=async (...args)=>{
        const stream=await original(...args);
        streams.push(stream);
        return stream;
      };
    });
    const capturePayloads=[];
    const browserErrors=[];
    page.on("pageerror",error=>browserErrors.push(String(error?.message||error).slice(0,250)));
    await page.route("https://ai-advokat-github-io.aiadvokat16.workers.dev/**",route=>route.abort());
    await page.route(origin+"/api/**",async route=>{
      const req=route.request(),url=req.url();
      if(new URL(url).pathname==="/api/voice/transcribe"){
        const headers={"access-control-allow-origin":"*","access-control-allow-methods":"POST, OPTIONS","access-control-allow-headers":"content-type,x-voice-language"};
        if(req.method()==="OPTIONS"){await route.fulfill({status:204,headers});return;}
        assert.equal(req.method(),"POST");
        assert.equal(req.headers()["x-voice-language"],"mk-MK");
        const body=req.postDataBuffer();
        const contentType=req.headers()["content-type"]||"";
        assert.ok(body&&body.length>64,"native recorder produced empty/short audio");
        assert.ok(/^audio\//.test(contentType),"unexpected audio media type: "+contentType);
        const hex=body.subarray(0,4).toString("hex");
        assert.ok(hex==="1a45dfa3"||hex==="4f676753"||hex==="52494646"||hex==="00000018","unrecognised native audio container: "+hex);
        capturePayloads.push({bytes:body.length,contentType,magic:hex});
        voiceCalls++;
        if(holdVoice){
          const waiting=new Promise(resolve=>{releaseVoice=resolve;});
          markVoiceUpload?.();
          await waiting;
        }
        // The first upload is deliberately completed late after cancellation.
        // The browser may have aborted the intercepted request already.
        await route.fulfill({status:200,contentType:"application/json",headers,body:JSON.stringify({
          ok:true,text:"Што е полномошно во општа правна смисла?",provider:"workers_ai",
          model:"@cf/openai/whisper-large-v3-turbo",retention:"no_application_storage",
          humanGate:"review_transcript_before_legal_use"
        })}).catch(()=>{});
      }else if(url.includes(testcase.endpoint)){
        calls++;
        try{lastRequest=JSON.parse(req.postData()||"{}");}catch{}
        const answer=testcase.label==="internal"
          ? "Внатрешен тестен одговор на македонски со човечка проверка."
          : "Надворешен тестен одговор на македонски со човечка проверка.";
        const fake={ok:true,answer,provider:"canonical_corpus_no_model",model:null,webSearchUsed:false,sources:[],legalSources:[],sourceMode:"canonical_article_corpus_no_model",humanGate:"required",performance:{providerCalls:0}};
        await route.fulfill({status:200,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:JSON.stringify(fake)});
      }else{
        await route.fulfill({status:503,contentType:"application/json",headers:{"access-control-allow-origin":"*"},body:'{"ok":false,"error":"test_fixture_no_provider"}'});
      }
    });
    await page.goto(origin+testcase.url,{waitUntil:"domcontentloaded",timeout:35000});
    await page.waitForSelector(testcase.input,{state:"visible",timeout:22000});
    const sentAt=Date.now();
    await page.fill(testcase.input,"Што е полномошно во општа правна смисла?");
    await page.locator(testcase.send).click({timeout:15000});
    const expected=testcase.label==="internal"?"Внатрешен тестен одговор":"Надворешен тестен одговор";
    await page.waitForFunction(({selector,text})=>(document.querySelector(selector)?.textContent||"").includes(text),{selector:testcase.messages,text:expected},{timeout:14000});
    const elapsed=Date.now()-sentAt;
    assert.equal(calls,1,testcase.label+" did not issue precisely one API request");
    assert.ok(elapsed<11000,testcase.label+" guide preflight exceeded bounded deadline: "+elapsed);
    assert.ok(String(lastRequest?.q||"").includes("полномошно"),testcase.label+" lost submitted question");
    // R22: proactively offer a contextual next turn but never send it without
    // an explicit user click followed by a separate Send action.
    const proposals=page.locator(testcase.messages+" .ai-proactive-choice");
    await proposals.first().waitFor({state:"visible",timeout:7000});
    assert.equal(await proposals.count(),3,testcase.label+" missing all three contextual follow-up choices");
    await proposals.first().click();
    const drafted=await page.locator(testcase.input).inputValue();
    assert.ok(drafted.length>=20,testcase.label+" did not prepare the opted-in next turn");
    assert.equal(calls,1,testcase.label+" silently sent a paid AI request merely by clicking a suggestion");
    assert.ok(await page.locator(testcase.send).isEnabled(),testcase.label+" next turn is not sendable");
    await page.locator(testcase.send).click({timeout:15000});
    const responseSelector=testcase.label==="internal"
      ? testcase.messages+" .ai-msg.assistant .ai-msg-content"
      : testcase.messages+" .message.assistant .text";
    await page.waitForFunction(({selector,value})=>Array.from(document.querySelectorAll(selector))
      .filter(el=>String(el.textContent||"").includes(value)).length>=2,
      {selector:responseSelector,value:expected},{timeout:14000});
    assert.equal(calls,2,testcase.label+" did not send exactly one explicitly approved follow-up");
    assert.ok(Array.isArray(lastRequest?.history)&&lastRequest.history.some(x=>x.role==="user"&&String(x.text).includes("полномошно")),
      testcase.label+" lost previous user question across conversational turns");
    assert.ok(lastRequest.history.some(x=>x.role==="assistant"&&String(x.text).includes(expected)),
      testcase.label+" lost previous assistant response across conversational turns");
    evidence.push({bot:testcase.label,providerResponse:"mocked",apiRequests:calls,explicitFollowUpSends:1,autonomousRequests:0,elapsedMs:elapsed,slowGuideBudgetMs:3500});

    // R5.1: exercise actual application reset handlers, not just runtime mocks.
    const micSelector=testcase.label==="internal"?"#aiChatMic":"#mic";
    const newSelector=testcase.label==="internal"?"#aiChatNew":"#newChat";
    const mic=page.locator(micSelector);
    const waitVoiceState=state=>page.waitForFunction(({selector,state})=>
      document.querySelector(selector)?.dataset.voiceState===state,{selector:micSelector,state},{timeout:10000});
    await page.waitForFunction(selector=>Boolean(document.querySelector(selector)?.dataset.voiceConversation),micSelector,{timeout:15000});
    await page.fill(testcase.input,"");
    await mic.click();await waitVoiceState("listening");
    assert.ok(await page.evaluate(()=>window.__nativeVoiceProbe.states().includes("live")),"no native live audio track");
    await page.waitForTimeout(950);
    await page.locator(newSelector).evaluate(el=>el.click());
    await waitVoiceState("idle");
    assert.equal(await page.evaluate(()=>window.__nativeVoiceProbe.states().filter(x=>x==="ended").length),1,testcase.label+" did not release the cancelled capture");
    assert.equal(voiceCalls,0,testcase.label+" uploaded audio after a new chat");
    assert.equal(calls,2,testcase.label+" sent a stale chat request");

    await mic.click();await waitVoiceState("listening");
    assert.ok(await page.evaluate(()=>window.__nativeVoiceProbe.states().includes("live")),"no native live audio track");
    await page.waitForTimeout(950);
    const uploadStarted=new Promise(resolve=>{markVoiceUpload=resolve;});
    await mic.click();
    let uploadTimer;
    try{
      await Promise.race([uploadStarted,new Promise((_,reject)=>{uploadTimer=setTimeout(()=>reject(new Error(testcase.label+" voice upload not routed to Worker")),10000);})]);
    }finally{clearTimeout(uploadTimer);}
    await waitVoiceState("processing");
    await page.locator(newSelector).evaluate(el=>el.click());
    await waitVoiceState("idle");
    assert.equal(typeof releaseVoice,"function");
    releaseVoice();holdVoice=false;
    await page.waitForTimeout(250);
    assert.equal(await page.locator(testcase.input).inputValue(),"",testcase.label+" accepted stale transcript after reset");
    assert.equal(calls,2,testcase.label+" auto-submitted stale audio");
    assert.equal(voiceCalls,1);
    assert.equal(await page.evaluate(()=>window.__nativeVoiceProbe.states().filter(x=>x==="ended").length),2);

    // A subsequent legitimate dictation must still work after cancellation.
    await mic.click();await waitVoiceState("listening");
    assert.ok(await page.evaluate(()=>window.__nativeVoiceProbe.states().includes("live")),"no native live audio track");
    await page.waitForTimeout(950);
    await mic.click();
    await page.waitForFunction(({selector,text})=>(document.querySelector(selector)?.textContent||"").includes(text),
      {selector:testcase.messages,text:expected},{timeout:14000});
    assert.equal(voiceCalls,2,testcase.label+" did not perform exactly one new voice upload");
    assert.equal(calls,3,testcase.label+" did not perform exactly one intended dictated chat request");
    assert.match(String(lastRequest?.q||""),/полномошно/u);
    assert.equal(await page.evaluate(()=>window.__nativeVoiceProbe.states().filter(x=>x==="ended").length),3);
    voiceEvidence.push({bot:testcase.label,fixture:"native_chromium_virtual_device_mock_provider",nativeTracksEnded:await page.evaluate(()=>window.__nativeVoiceProbe.states().filter(x=>x==="ended").length),capturePayloads,cancelledBeforeUpload:true,lateUploadDiscarded:true,recovery:true,voiceUploads:voiceCalls,dictatedChatRequests:calls-2});
    // The separate "Сними/Стоп/Преземи" local recorder must never call transcription.
    const prefix=testcase.label==="internal"?"#aiChatRecord":"#record";
    const start=page.locator(prefix+"Start"),stop=page.locator(prefix+"Stop"),download=page.locator(prefix+"Download");
    await start.evaluate(el=>el.click()); // explicit local recording operation
    await page.waitForFunction(()=>window.__nativeVoiceProbe.states().includes("live"),null,{timeout:10000});
    assert.ok(await start.isDisabled());assert.ok(await stop.isEnabled());
    await page.waitForTimeout(1000);
    await stop.evaluate(el=>el.click());
    await page.waitForFunction(selector=>!document.querySelector(selector)?.disabled,prefix+"Download",{timeout:10000});
    const event=page.waitForEvent("download",{timeout:10000});
    await download.evaluate(el=>el.click());
    const result=await event;
    const recordingBytes=await readFile(await result.path());
    const magic=recordingBytes.subarray(0,4).toString("hex");
    assert.ok(recordingBytes.length>64&&magic==="1a45dfa3","local download is not valid native WebM");
    assert.equal(voiceCalls,2,"local recording incorrectly contacted transcription");
    assert.equal(calls,3,"local recording incorrectly sent chat");
    assert.equal(await page.evaluate(()=>window.__nativeVoiceProbe.states().filter(x=>x==="ended").length),4);
    await result.delete();
    localRecorderEvidence.push({bot:testcase.label,localDownloadBytes:recordingBytes.length,magic,nativeTracksEnded:4,providerCalls:0});
    await ctx.close();
  }
  console.log("NATIVE DEVICE DUAL-CHAT BROWSER PREFLIGHT: PASS");
  console.log("NATIVE MEDIARECORDER VIRTUAL DEVICE UI ACCEPTANCE: PASS");
  console.log(JSON.stringify({evidence,voiceEvidence,localRecorderEvidence,abortedSlowGuides},null,2));
}catch(error){
  console.error("NATIVE DEVICE DUAL-CHAT BROWSER PREFLIGHT: FAIL");
  console.error(String(error?.stack||error));
  console.error(JSON.stringify({evidence,voiceEvidence,localRecorderEvidence,abortedSlowGuides},null,2));
  process.exitCode=1;
}finally{
  if(browser)await browser.close().catch(()=>{});
  if(server.listening)await close();
}
