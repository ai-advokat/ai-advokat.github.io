import test from "node:test";
import assert from "node:assert/strict";
import {createAIAdvokatVoiceRuntime} from "../assets/ai-advokat-voice.mjs";
const tick=()=>new Promise(r=>setImmediate(r));
function button(){
  const events={};return {disabled:false,addEventListener(k,v){events[k]=v;},click(){return events.click?.();}};
}
function fixture(){
  const pending=[],tracks=[],recorders=[],listeners={},stats={fetch:0,downloads:[]};
  const stream=()=>{const t={readyState:"live",stop(){this.readyState="ended";}};tracks.push(t);return {getTracks:()=>[t]};};
  class Recorder{
    static isTypeSupported(mime){return mime.startsWith("audio/webm");}
    constructor(s,options){this.stream=s;this.mimeType=options?.mimeType||"audio/ogg";this.state="inactive";recorders.push(this);}
    start(){this.state="recording";}
    stop(){this.state="inactive";queueMicrotask(()=>{this.ondataavailable?.({data:new Blob(["fixture data"],{type:this.mimeType})});this.onstop?.();});}
  }
  const win={MediaRecorder:Recorder,Blob,URL:{createObjectURL(){return "blob:fixture";},revokeObjectURL(){}},document:{createElement(){return {style:{},click(){stats.downloads.push(this.download);},remove(){}};},body:{appendChild(){}}},navigator:{mediaDevices:{getUserMedia(){return new Promise((resolve,reject)=>pending.push({resolve,reject}));}}},fetch(){stats.fetch++;throw Error("local recorder attempted network");},setTimeout:()=>1,clearTimeout(){},addEventListener(k,fn){listeners[k]=fn;}};
  const start=button(),stop=button(),download=button();let status="";
  const binding=createAIAdvokatVoiceRuntime(win).bindMicrophoneRecorder({startButton:start,stopButton:stop,downloadButton:download,status:s=>{status=s;}});
  return {pending,tracks,recorders,listeners,stats,stream,start,stop,download,binding,Recorder,status:()=>status};
}
test("local recorder permission is single-flight; start is disabled immediately, stop can cancel",async()=>{
  const f=fixture();const first=f.start.click();await tick();
  assert.equal(f.start.disabled,true);assert.equal(f.stop.disabled,false);
  // A duplicate event must not open a second device permission request.
  f.start.click();assert.equal(f.pending.length,1);
  f.stop.click();const late=f.stream();f.pending[0].resolve(late);await first;
  assert.equal(f.tracks[0].readyState,"ended");assert.equal(f.recorders.length,0);
  assert.equal(f.start.disabled,false);assert.equal(f.download.disabled,true);assert.equal(f.stats.fetch,0);
});
test("a cancelled permission resolving after a new recording cannot overwrite or stop the new audio track",async()=>{
  const f=fixture();const old=f.start.click();await tick();f.stop.click();
  const newer=f.start.click();await tick();f.pending[1].resolve(f.stream());await newer;
  f.pending[0].resolve(f.stream());await old;
  assert.equal(f.recorders.length,1);assert.equal(f.tracks[0].readyState,"live");assert.equal(f.tracks[1].readyState,"ended");
  f.stop.click();await tick();assert.equal(f.tracks[0].readyState,"ended");
  assert.ok(f.binding.getLastBlob().size>0);assert.equal(f.download.disabled,false);assert.equal(f.stats.fetch,0);
});
test("pagehide discards local audio and releases a live microphone immediately",async()=>{
  const f=fixture();const start=f.start.click();await tick();f.pending[0].resolve(f.stream());await start;
  assert.equal(f.tracks[0].readyState,"live");assert.equal(typeof f.listeners.pagehide,"function");
  f.listeners.pagehide();await tick();
  assert.equal(f.tracks[0].readyState,"ended");assert.equal(f.binding.getLastBlob(),null);assert.equal(f.download.disabled,true);
});
test("denied permission recovers, recording completes and download remains local",async()=>{
  const f=fixture();const first=f.start.click();await tick();f.pending[0].reject(Object.assign(new Error("denied"),{name:"NotAllowedError"}));await first;
  assert.equal(f.start.disabled,false);assert.match(f.status(),/Дозволи/);
  let next=f.start.click();await tick();f.pending[1].resolve(f.stream());await next;
  f.stop.click();await tick();assert.ok(f.binding.getLastBlob().size>0);assert.equal(f.tracks[0].readyState,"ended");
  f.download.click();assert.equal(f.stats.downloads.length,1);assert.equal(f.stats.fetch,0);
});
