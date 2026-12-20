// Preview-only relay of the repository's already-public monitoring snapshot.
// No user input selects the upstream address. No model, database or credentials.
export const WATCH_PATH='/data/mk-current-law-watch-latest.json';
const SOURCE='https://ai-advokat.github.io'+WATCH_PATH;
const VERSION='AI_ADVOCAT_MK_CURRENT_LAW_WATCH_R2';
const MAX=262144;
const HOSTS=new Set(['sobranie.mk','www.sobranie.mk','slvesnik.com.mk','www.slvesnik.com.mk','ldbis.pravda.gov.mk','akademik.mk','www.akademik.mk','prodavnica.akademik.mk','dejure.mk','www.dejure.mk']);
function safeUrl(value){
  try{const u=new URL(value);return u.protocol==='https:'&&!u.username&&!u.password&&!u.port&&HOSTS.has(u.hostname)?u.href:null;}catch{return null;}
}
function words(v){return typeof v==='string'?v.slice(0,300):'';}
function count(v){return Number.isSafeInteger(v)&&v>=0&&v<=10000?v:null;}
export function watchSnapshot(value,now=Date.now()){
  const d=value?.diff;
  const n=value?.counts;
  const t=typeof value?.captured_at==='string'&&/^\d{4}-\d{2}-\d{2}T/.test(value.captured_at)?Date.parse(value.captured_at):NaN;
  if(value?.version!==VERSION||!Number.isFinite(t)||t>now+300000||value.governance?.human_gate_required!==true||
     value.governance?.automatic_current_law_promotion!==false||!Array.isArray(d?.new_candidates)||!Array.isArray(d.changed_pages)||
     typeof d.requires_human_review!=='boolean'||count(n?.pages)===null||count(n?.pages_ok)===null||n.pages_ok>n.pages) return null;
  const interval=count(value.poll_interval_minutes)||30;
  const stale=now-t>Math.max(60,2*interval)*60000;
  return {
    version:VERSION,captured_at:new Date(t).toISOString(),poll_interval_minutes:interval,
    origin:'GitHub Pages · објавена снимка',stale,limited_coverage:n.pages_ok<n.pages,
    governance:{human_gate_required:true,automatic_current_law_promotion:false},
    counts:{pages:n.pages,pages_ok:n.pages_ok},
    diff:{state:words(d.state),changed_pages_count:d.changed_pages.length,
      new_candidates_count:d.new_candidates.length,requires_human_review:d.requires_human_review,
      new_candidates:d.new_candidates.slice(0,8).map(row=>({
        title:words(row?.instrument_title||row?.label),stage:words(row?.legal_stage),
        source_id:words(row?.source_id),url:safeUrl(row?.url)
      }))
    }
  };
}
async function bounded(response){
  if(Number(response.headers.get('content-length')||0)>MAX||!response.body)return null;
  const reader=response.body.getReader(), decoder=new TextDecoder('utf-8',{fatal:true});
  let length=0,out='';
  try{
    while(true){
      const {done,value}=await reader.read();
      if(done)return out+decoder.decode();
      length+=value.byteLength;
      if(length>MAX){await reader.cancel();return null;}
      out+=decoder.decode(value,{stream:true});
    }
  }finally{reader.releaseLock();}
}
export async function previewWatch(request,{fetcher=fetch,now=Date.now()}={}){
  const isHead=request.method==='HEAD';
  const respond=(data,status,extra={})=>new Response(isHead?null:JSON.stringify(data),{
    status,headers:{'Content-Type':'application/json; charset=utf-8','Cache-Control':status===200?'public,max-age=60':'no-store','X-Content-Type-Options':'nosniff',...extra}
  });
  if(request.method!=='GET'&&!isHead)return respond({ok:false,error:'method_not_allowed'},405,{Allow:'GET, HEAD'});
  try{
    const r=await fetcher(SOURCE,{method:'GET',redirect:'error',credentials:'omit',headers:{Accept:'application/json'},signal:AbortSignal.timeout(6000)});
    if(r.status!==200||!/application\/json/i.test(r.headers.get('content-type')||''))return respond({ok:false,error:'watch_snapshot_unavailable'},503);
    const text=await bounded(r);
    const result=text&&watchSnapshot(JSON.parse(text),now);
    return result?respond(result,200):respond({ok:false,error:'watch_snapshot_unverified'},503);
  }catch{return respond({ok:false,error:'watch_snapshot_unavailable'},503);}
}
