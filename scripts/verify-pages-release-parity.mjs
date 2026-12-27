import {readFile,writeFile,mkdir,rm} from "node:fs/promises";
import {createHash} from "node:crypto";
import {join,resolve} from "node:path";
import {pathToFileURL} from "node:url";

export const PAGES_ORIGIN="https://ai-advokat.github.io";
export const PUBLIC_ASSETS=Object.freeze([
  ["index.html","/","pages-home.html",["frontend-runtime-guard.js?v=20261101-root-r1","ai-advokat-chat.js?v=20261109-root-r15-voice-r4-runtime","ai-advokat-chat.css?v=20261106-root-r15-voice"]],
  ["bot/index.html","/bot/","pages-bot.html",["frontend-runtime-guard.js?v=20261101-root-r1","standalone-bot.js?v=20261109-core-r15-voice-r4","standalone-bot-vnext.js?v=20261107-hybrid-r2-lawyer-view","standalone-bot-toolkit.js?v=20261106-toolkit-r14","standalone-bot-toolkit.css?v=20261106-toolkit-r14","Водилка · Како да ги користиш новите функции во надворешниот AI Advokat","09 · Gold Review Gate","10 · ECHR Crosswalk"]],
  ["hybrid-legal-intelligence.html","/hybrid-legal-intelligence.html","pages-hybrid.html",["Hybrid Legal Intelligence R2","Lawyer View","AI_ADVOCAT_HYBRID_CONTROL_R3"]],
  ["hybrid-matter-command.html","/hybrid-matter-command.html","pages-hybrid-matter.html",["Hybrid Matter Command"]],
  ["assets/hybrid-matter-command.js","/assets/hybrid-matter-command.js","pages-hybrid-matter.js",["WORKING_MATERIAL_HUMAN_GATE_LOCKED"]],
  ["professional-tools.html","/professional-tools.html","pages-professional-tools.html",["Batch Review · до 100 документи"]],
  ["assets/professional-tools.js","/assets/professional-tools.js","pages-professional-tools.js",["buildReviewTable"]],
  ["casepilot-workspace.html","/casepilot-workspace.html","pages-casepilot.html",["XLS · XLSX"]],
  ["assets/casepilot-workspace-ui.js","/assets/casepilot-workspace-ui.js","pages-casepilot-ui.js",["application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"]],
  ["gold-set-review-gate.html","/gold-set-review-gate.html","pages-gold.html",["Gold Set Review Gate v2.1","reviewed_authority_promoted:false"]],
  ["echr-crosswalk.html","/echr-crosswalk.html","pages-echr.html",["F0-FAST-27 · ECHR ↔ Domestic Case-Law Crosswalk","PRODUCTION NO-GO"]],
  ["assets/ai-advokat-voice.mjs","/assets/ai-advokat-voice.mjs","pages-voice.mjs",["AI_ADVOCAT_VOICE_R4","getUserMedia","microphonePermissionErrorMessage","AI_ADVOCAT_VOICE_RESILIENCE_R5"]],
  ["assets/ai-advokat-chat.js","/assets/ai-advokat-chat.js","pages-root-chat.js",["cancelVoiceTurn","transcriptionEndpoint:CHAT_API_BASE"]],
  ["assets/standalone-bot.js","/assets/standalone-bot.js","pages-external-chat.js",["cancelVoiceTurn",'transcriptionEndpoint:base+"/api/voice/transcribe"']],
  ["assets/zoki-simple-view.js","/assets/zoki-simple-view.js","pages-zoki-simple-view.js",["data-zoki-simple","data-zoki-view-toggle"]],
  ["assets/zoki-simple-view.css","/assets/zoki-simple-view.css","pages-zoki-simple-view.css",["data-zoki-simple","aiChatEvidence"]],
  ["academy/index.html","/academy/","pages-academy.html",["academyChatFullHero","academyChatFullLink"]],
  ["assets/academy-ai-advokat-chat.js","/assets/academy-ai-advokat-chat.js","pages-academy-chat.js",["location.origin","mount.replaceChildren(frame)"]],
  ["assets/casepilot-export.js","/assets/casepilot-export.js","pages-casepilot-export.js",["resolveCaseExportApi","downloadCasePilotExportFromApi"]],
  ["assets/ui-translation-pack.mjs","/assets/ui-translation-pack.mjs","pages-ui-translation-pack.mjs",["loadReviewedPublicUiPack","AI_ADVOCAT_PUBLIC_UI_TRANSLATION_PACK_V1"]],
  ["assets/zpp-timeline.js","/assets/zpp-timeline.js","pages-r78-zpp-timeline.js",[]],
  ["assets/legal-formatter-v10.4/lfcore.js","/assets/legal-formatter-v10.4/lfcore.js","pages-r78-lfcore.js",[]],
  ["assets/consolidator-intake-review.js","/assets/consolidator-intake-review.js","pages-r78-consolidator-intake-review.js",[]],
  ["consolidator/index.html","/consolidator/","pages-r78-consolidator.html",["legal-formatter-v10.4/lfcore.js","consolidator-intake-review.js"]],
  ["agent-architecture.html","/agent-architecture.html","pages-r78-agent-architecture.html",[]],
  ["ai-contract.html","/ai-contract.html","pages-r78-ai-contract.html",[]],
  ["membership.html","/membership.html","pages-r78-membership.html",[]],
  ["assets/analytics.js","/assets/analytics.js","pages-r78-analytics.js",[]],
  ["assets/legal-base.js","/assets/legal-base.js","pages-r78-legal-base.js",[]],
  ["assets/bot-device-access.mjs","/assets/bot-device-access.mjs","pages-r78-bot-device-access.mjs",[]]
]);
const digest=bytes=>createHash("sha256").update(bytes).digest("hex");

async function boundedBody(response,maxBytes){
  const stated=Number(response.headers.get("content-length")||0);
  if(stated>maxBytes) return null;
  const reader=response.body?.getReader();
  if(!reader)return null;
  const chunks=[];let size=0;
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)break;
      size+=value.byteLength;
      if(size>maxBytes){await reader.cancel();return null;}
      chunks.push(Buffer.from(value));
    }
    return Buffer.concat(chunks,size);
  }finally{reader.releaseLock();}
}

export async function verifyPagesRelease({expectedSha,attempt="1",fetcher=fetch,sourceReader=readFile,snapshotDir=null}={}){
  if(!/^[0-9a-f]{40}$/.test(expectedSha||""))throw new Error("invalid_expected_release_sha");
  if(snapshotDir)await mkdir(snapshotDir,{recursive:true});
  const probe=async(urlPath,maxBytes,snapshotName)=>{
    if(snapshotDir)await rm(join(snapshotDir,snapshotName),{force:true});
    const url=new URL(urlPath,PAGES_ORIGIN);
    url.searchParams.set("root_smoke",String(attempt));
    let status=null;
    try{
      const response=await fetcher(url,{redirect:"error",headers:{"Cache-Control":"no-cache"},signal:AbortSignal.timeout(12000)});
      status=response.status;
      if(status!==200)return {status,error:"http_status"};
      const bytes=await boundedBody(response,maxBytes);
      if(!bytes)return {status,error:"body_limit"};
      if(snapshotDir)await writeFile(join(snapshotDir,snapshotName),bytes);
      return {status,bytes};
    }catch{return {status,error:"fetch_failed"};}
  };
  const tasks=PUBLIC_ASSETS.map(async([path,url,snapshot,markers])=>{
    const expected=await sourceReader(path);
    const probeResult=await probe(url,Math.min(4*1024*1024,Math.max(expected.length+65536,262144)),snapshot);
    const received=probeResult.bytes;
    const missingMarkers=received?markers.filter(marker=>!received.toString("utf8").includes(marker)):markers;
    const expectedSha256=digest(expected);
    const observedSha256=received?digest(received):null;
    return {path,httpStatus:probeResult.status,expectedSha256,observedSha256,
      exactBytes:expectedSha256===observedSha256,missingMarkers,error:probeResult.error||null,
      pass:probeResult.status===200&&expectedSha256===observedSha256&&missingMarkers.length===0};
  });
  const markerTask=probe("/pages-release.txt",128,"pages-release.txt").then(result=>{
    const observed=result.bytes?.toString("utf8").match(/^source_main_sha=([0-9a-f]{40})\n$/)?.[1]||null;
    return {httpStatus:result.status,expectedSha,observedSha:observed,error:result.error||(!observed?"invalid_release_marker":null),pass:result.status===200&&observed===expectedSha};
  });
  const [assets,marker]=await Promise.all([Promise.all(tasks),markerTask]);
  return {version:"AI_ADVOCAT_PAGES_RELEASE_PARITY_R2",attempt:String(attempt),marker,assets,pass:marker.pass&&assets.every(a=>a.pass)};
}

if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
  const report=await verifyPagesRelease({expectedSha:process.argv[2],attempt:process.argv[3],snapshotDir:"/tmp"});
  await writeFile("/tmp/pages-release-parity.json",JSON.stringify(report,null,2)+"\n");
  console.log(JSON.stringify({marker:report.marker,passedAssets:report.assets.filter(a=>a.pass).length,totalAssets:report.assets.length,failedAssets:report.assets.filter(a=>!a.pass),pass:report.pass}));
  if(!report.pass)process.exitCode=1;
}
