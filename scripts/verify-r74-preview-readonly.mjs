import {createHash} from 'node:crypto';
import {readFile} from 'node:fs/promises';
import {pathToFileURL} from 'node:url';

export const PREVIEW_HOST=/^[a-z0-9]{8}-ai-advokat-staging\.aiadvokat16\.workers\.dev$/;
export function previewOrigin(value){
  const u=new URL(value);
  if(u.protocol!=='https:'||!PREVIEW_HOST.test(u.hostname)||u.port||u.username||u.password||u.pathname!=='/'||u.search||u.hash)
    throw new Error('preview_origin_not_allowlisted');
  return u.origin;
}
export const PREVIEW_ASSETS=[
  ['index.html','/'],['bot/index.html','/bot/?release=core-r15'],['academy/index.html','/academy/'],
  ['consolidator/index.html','/consolidator/'],['assets/zoki-simple-view.js','/assets/zoki-simple-view.js'],
  ['assets/zoki-simple-view.css','/assets/zoki-simple-view.css'],['assets/ai-advokat-chat.js','/assets/ai-advokat-chat.js'],
  ['assets/standalone-bot.js','/assets/standalone-bot.js'],['assets/academy-ai-advokat-chat.js','/assets/academy-ai-advokat-chat.js'],
  ['assets/casepilot-export.js','/assets/casepilot-export.js'],['assets/ai-advokat-voice.mjs','/assets/ai-advokat-voice.mjs'],
  ['assets/ui-translation-pack.mjs','/assets/ui-translation-pack.mjs']
];
const sha=b=>createHash('sha256').update(b).digest('hex');
async function body(r,limit){
  const declared=Number(r.headers.get('content-length')||0);
  if(declared>limit||!r.body)throw new Error('body_limit');
  const reader=r.body.getReader();let length=0;const parts=[];
  try{
    while(true){const {value,done}=await reader.read();if(done)break;
      length+=value.byteLength;
      if(length>limit){await reader.cancel();throw new Error('body_limit');}
      parts.push(Buffer.from(value));
    }
  }finally{reader.releaseLock();}
  return Buffer.concat(parts,length);
}
export async function verifyPreview({origin,expectedSha,fetcher=fetch,sourceReader=readFile}={}){
  const base=previewOrigin(origin);
  if(!/^[0-9a-f]{40}$/.test(expectedSha||''))throw new Error('invalid_expected_sha');
  async function get(path,limit){
    let status=null;
    try{
      const r=await fetcher(new URL(path,base),{method:'GET',redirect:'error',credentials:'omit',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(15000)});
      status=r.status;
      return {status,headers:r.headers,bytes:status===200?await body(r,limit):null};
    }catch{return {status,error:'probe_failed'};}
  }
  const health=await get('/api/health',65536);
  let d=null;try{d=JSON.parse(health.bytes?.toString()||'null');}catch{}
  const releaseSha=/^[0-9a-f]{40}$/.test(d?.releaseSha||'')?d.releaseSha:null;
  const h=health.headers?.get('x-ai-advokat-release');
  const headerSha=/^[0-9a-f]{40}$/.test(h||'')?h:null;
  const identityPass=health.status===200&&d?.ok===true&&releaseSha===expectedSha&&headerSha===expectedSha;
  const assets=await Promise.all(PREVIEW_ASSETS.map(async ([file,path])=>{
    const expected=await sourceReader(file);
    const r=await get(path,Math.min(4*1024*1024,Math.max(262144,expected.length+65536)));
    const observedSha256=r.bytes?sha(r.bytes):null;
    return {file,status:r.status,expectedSha256:sha(expected),observedSha256,pass:observedSha256===sha(expected),error:r.error||null};
  }));
  const articles=await Promise.all(['184','274','322'].map(async article=>{
    const r=await get('/api/articles?instrument=mk:zpp&article='+article+'&date=2026-11-11',262144);
    let payload=null;try{payload=JSON.parse(r.bytes?.toString()||'null');}catch{}
    const row=payload?.articles?.[0];
    const present=r.status===200&&payload?.ok===true&&payload?.instrument?.canonicalKey==='mk:zpp'&&payload?.articles?.length===1&&String(row?.articleNumberNormalized||row?.articleNumber||'').replace(/\s+/g,'')===article&&String(row?.text||'').trim().length>=20&&!!String(row?.sourceUrl||'').trim();
    return {article,status:r.status,present,legalReview:'NOT_TESTED'};
  }));
  const stagingControlsPass=health.status===200&&d?.ok===true&&d.publicMode==='read_only'&&d.humanGate===true&&d.database?.bound===true&&d.database?.schemaReady===true;
  const allAssetsMatch=assets.every(a=>a.pass);
  const allArticlesPresent=articles.every(a=>a.present);
  const blockers=[];
  if(!identityPass)blockers.push('EXACT_RUNTIME_SHA_NOT_VERIFIED');
  if(!stagingControlsPass)blockers.push('STAGING_HEALTH_CONTROLS_NOT_VERIFIED');
  if(!allAssetsMatch)blockers.push('STATIC_ASSET_PARITY_NOT_VERIFIED');
  if(!allArticlesPresent)blockers.push('REQUESTED_ZPP_PRESENCE_NOT_VERIFIED');
  return {origin:base,expectedSha,health:{status:health.status,ok:d?.ok===true,releaseSha,headerSha,identityPass,stagingControlsPass,databaseBound:d?.database?.bound===true,schemaReady:d?.database?.schemaReady===true},assets,articles,
    readOnlyParityPass:identityPass&&allAssetsMatch,allArticlesPresent,
    previewPreflight:blockers.length?'HOLD':'PASS_READ_ONLY',blockers,
    providerUat:'NOT_TESTED',isolatedDatabaseVerified:false,productionReleaseApproved:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  const report=await verifyPreview({origin:process.argv[2],expectedSha:process.argv[3]});
  console.log(JSON.stringify(report,null,2));
  if(report.previewPreflight!=='PASS_READ_ONLY')process.exitCode=1;
}
