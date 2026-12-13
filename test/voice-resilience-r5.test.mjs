import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import {createAIAdvokatVoiceRuntime,voiceCloudRetryDelayMs,AI_ADVOCAT_VOICE_RESILIENCE_VERSION} from "../assets/ai-advokat-voice.mjs";
import {voiceTranscriptionRetryAfterSeconds} from "../src/voice-transcription-provider.js";
import {loadWorker} from "./load-worker.mjs";
import {createD1} from "./d1-shim.mjs";

const tick=()=>new Promise(resolve=>setTimeout(resolve,0));
function button(){
  const listeners=new Map();
  return {dataset:{},classList:{add(){},remove(){}},setAttribute(){},addEventListener(k,v){listeners.set(k,v);},click(){return listeners.get("click")?.();}};
}
function fixture({browser=true,fetcher,permission,local=false}={}){
  const stats={streams:0,stops:0,uploads:0,recognisers:0,recorders:0};
  const stream=()=>({getTracks:()=>[{stop(){stats.stops++;}}]});
  class Recognition{
    constructor(){stats.recognisers++;Recognition.last=this;if(local)this.processLocally=false;}
    start(){this.onstart?.();}
    stop(){this.onend?.();}
    abort(){this.onend?.();}
  }
  if(local) Recognition.available=async({langs,processLocally})=>{assert.deepEqual(langs,["mk-MK"]);assert.equal(processLocally,true);return "available";};
  class Recorder{
    static isTypeSupported(type){return type.startsWith("audio/webm");}
    constructor(s,opts={}){stats.recorders++;this.mimeType=opts.mimeType;this.state="inactive";Recorder.last=this;}
    start(){this.state="recording";this.ondataavailable?.({data:new Blob(["synthetic"],{type:"audio/webm"})});}
    stop(){this.state="inactive";queueMicrotask(()=>this.onstop?.());}
  }
  const win={isSecureContext:true,SpeechRecognition:browser?Recognition:undefined,MediaRecorder:Recorder,Blob,Event,
    navigator:{mediaDevices:{getUserMedia:async()=>{stats.streams++;return permission?permission():stream();}}},
    fetch:async(url,options)=>{stats.uploads++;return fetcher?fetcher(url,options):new Response(JSON.stringify({ok:true,text:"Тест на говор"}));},
    setTimeout:()=>1,clearTimeout(){}
  };
  const runtime=createAIAdvokatVoiceRuntime(win,{transcriptionEndpoint:"https://ai-advokat-github-io.aiadvokat16.workers.dev/api/voice/transcribe"});
  const mic=button(),input={value:"",dispatchEvent(){}};
  let status="",commits=0;
  runtime.bindMicrophone({button:mic,input,status:s=>{status=s;},onTranscript:()=>commits++});
  return {runtime,mic,input,stats,Recognition,Recorder,stream,status:()=>status,commits:()=>commits};
}
test("R5 capacity retry hints reach the actual UTC reset, not an arbitrary rapid retry",()=>{
  const now=Date.parse("2026-12-13T19:00:00Z");
  assert.equal(voiceTranscriptionRetryAfterSeconds("voice_transcription_capacity_exhausted",now),18000);
  assert.equal(voiceCloudRetryDelayMs("voice_transcription_capacity_exhausted",null,now),18000000);
  assert.equal(voiceCloudRetryDelayMs("voice_transcription_capacity_exhausted","18000",now),18000000);
  assert.equal(voiceCloudRetryDelayMs("rate_limited","30",now),30000);
  assert.equal(voiceCloudRetryDelayMs("voice_transcription_failed","30",now),0);
  assert.equal(AI_ADVOCAT_VOICE_RESILIENCE_VERSION,"AI_ADVOCAT_VOICE_RESILIENCE_R5");
});
test("R5 shared quota exhaustion does not strand the browser or silently replay audio",async()=>{
  const f=fixture({fetcher:async()=>new Response(JSON.stringify({ok:false,error:"voice_transcription_capacity_exhausted"}),{status:503,headers:{"Retry-After":"3600"}})});
  await f.mic.click();
  f.Recognition.last.onerror({error:"network"});
  assert.equal(f.stats.streams,0);
  await f.mic.click();
  assert.equal(f.stats.streams,1);
  await f.mic.click();await tick();
  assert.equal(f.stats.uploads,1);assert.equal(f.stats.stops,1);
  assert.match(f.status(),/квота/iu);assert.equal(f.input.value,"");
  await f.mic.click();
  assert.equal(f.stats.recognisers,2,"native service can recover even with cloud unavailable");
  f.Recognition.last.onerror({error:"network"});
  await f.mic.click();
  assert.equal(f.stats.streams,1,"no repeated server recording during known cooldown");
  assert.equal(f.stats.uploads,1);assert.equal(f.commits(),0);
});
test("R5 without native recognition, known capacity block avoids a new recording",async()=>{
  const f=fixture({browser:false,fetcher:async()=>new Response(JSON.stringify({ok:false,error:"voice_transcription_capacity_exhausted"}),{status:503,headers:{"Retry-After":"3600"}})});
  await f.mic.click();await f.mic.click();await tick();await f.mic.click();
  assert.equal(f.stats.streams,1);assert.equal(f.stats.uploads,1);assert.equal(f.commits(),0);
  assert.equal(f.mic.dataset.voiceState,"idle");
});
test("R5 already available on-device pack uses local recognition and no server upload",async()=>{
  const f=fixture({local:true});
  await f.mic.click();
  assert.equal(f.Recognition.last.processLocally,true);
  const result=[{transcript:"Македонски говор"}];result.isFinal=true;
  f.Recognition.last.onresult({results:[result],resultIndex:0});f.Recognition.last.onend();
  assert.equal(f.input.value,"Македонски говор");assert.equal(f.stats.uploads,0);assert.equal(f.commits(),1);
});
test("R5 double click during permission is single-flight; cancellation releases late stream",async()=>{
  let resolvePermission;
  const pending=new Promise(resolve=>{resolvePermission=resolve;});
  const f=fixture({browser:false,permission:()=>pending});
  const first=f.mic.click();await tick();await f.mic.click();
  assert.equal(f.stats.streams,1);
  f.runtime.stopRecognition();resolvePermission(f.stream());await first;
  assert.equal(f.stats.stops,1);assert.equal(f.stats.recorders,0);assert.equal(f.stats.uploads,0);
  assert.equal(f.mic.dataset.voiceState,"idle");
});
test("R5 cancellation during recording discards audio instead of submitting a new chat",async()=>{
  const f=fixture({browser:false});
  await f.mic.click();f.runtime.stopRecognition();await tick();
  assert.equal(f.stats.stops,1);assert.equal(f.stats.uploads,0);assert.equal(f.commits(),0);
});
test("R5 late server response cannot populate or send a different conversation",async()=>{
  let resolveUpload,signal;
  const pending=new Promise(resolve=>{resolveUpload=resolve;});
  const f=fixture({browser:false,fetcher:async(url,opts)=>{signal=opts.signal;return pending;}});
  await f.mic.click();await f.mic.click();await tick();
  assert.equal(f.mic.dataset.voiceState,"processing");
  await f.mic.click();assert.equal(f.stats.streams,1);
  f.runtime.stopRecognition();assert.equal(signal.aborted,true);
  resolveUpload(new Response(JSON.stringify({ok:true,text:"Задоцнет говор"})));await tick();
  assert.equal(f.input.value,"");assert.equal(f.commits(),0);
  assert.equal(f.mic.dataset.voiceState,"idle");
});
test("R5 stale native callbacks are ignored after new chat",async()=>{
  const f=fixture();
  await f.mic.click();const old=f.Recognition.last;f.runtime.stopRecognition();
  await f.mic.click();
  const r=[{transcript:"Стар говор"}];r.isFinal=true;
  old.onresult({results:[r],resultIndex:0});old.onend();
  assert.equal(f.input.value,"");assert.equal(f.commits(),0);
  assert.equal(f.mic.dataset.voiceState,"listening");
});
test("R5 both public entrypoints route to the Worker and retain strict no-storage contract",()=>{
  const root=fs.readFileSync("assets/ai-advokat-chat.js","utf8");
  const bot=fs.readFileSync("assets/standalone-bot.js","utf8");
  const worker=fs.readFileSync("src/index.js","utf8");
  assert.match(root,/transcriptionEndpoint:CHAT_API_BASE\+"\/api\/voice\/transcribe"/);
  assert.match(bot,/transcriptionEndpoint:base\+"\/api\/voice\/transcribe"/);
  assert.match(worker,/voiceTranscriptionRetryAfterSeconds\(result.error\)/);
  assert.match(worker,/Access-Control-Expose-Headers.*Retry-After/);
  assert.match(worker,/retention:"no_application_storage"/);
  assert.match(worker,/humanGate:"review_transcript_before_legal_use"/);
});
test("R5 real Worker route reports capacity honestly, exposes Retry-After and does not retry providers",async()=>{
  const {worker}=await loadWorker();
  const {d1}=createD1();
  let calls=0;
  const env={DB:d1,RATE_LIMIT_SALT:"voice-r5-test-salt-"+"x".repeat(40),AI:{run:async()=>{calls++;throw new Error("3036 daily free allocation of 10,000 neurons reached");}}};
  const response=await worker.fetch(new Request("https://ai-advokat-github-io.aiadvokat16.workers.dev/api/voice/transcribe",{
    method:"POST",headers:{"content-type":"audio/wav","x-voice-language":"mk-MK","origin":"https://ai-advokat.github.io","CF-Connecting-IP":"203.0.113.19"},
    body:new Uint8Array([1,2,3,4])
  }),env,{waitUntil(){}});
  assert.equal(response.status,503);
  assert.deepEqual(await response.json(),{ok:false,error:"voice_transcription_capacity_exhausted"});
  const delay=Number(response.headers.get("Retry-After"));
  assert.ok(delay>=1&&delay<=86400);
  assert.match(response.headers.get("Access-Control-Expose-Headers"),/Retry-After/i);
  assert.equal(calls,1);
});

test("R5.1 actual chat reset, thread switch, and membership changes cancel the active voice session",()=>{
  const root=fs.readFileSync("assets/ai-advokat-chat.js","utf8");
  const ext=fs.readFileSync("assets/standalone-bot.js","utf8");
  assert.match(root,/function cancelVoiceTurn\(\)\{\s*activeVoiceRuntime\?\.stopRecognition\(\)/);
  assert.match(root,/newChatBtn\.addEventListener\("click",\(\)=>\{\s*cancelVoiceTurn\(\);/);
  assert.match(root,/if\(currentId!==c\.id\) cancelVoiceTurn\(\);currentId=c\.id/);
  assert.match(root,/if\(currentId!==t\.id\) cancelVoiceTurn\(\);currentId=t\.id/);
  assert.match(root,/async function forgetProfessionalAccess\(\)\{\s*cancelVoiceTurn\(\);/);
  assert.match(ext,/function reset\(\) \{\s*cancelVoiceTurn\(\);/);
  assert.match(ext,/function cancelVoiceTurn\(\)\{\s*voiceRuntime\?\.stopRecognition\(\);/);
  for(const source of [root,ext]) assert.match(source,/window\.addEventListener\("pagehide",cancelVoiceTurn\)/);
});
