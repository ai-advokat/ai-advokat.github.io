// R76: offline, deterministic review of public current-law watcher snapshots.
// No provider, network, credentials, database, filing, publication or approval.
import { readFileSync, statSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { buildProactiveRun } from '../src/proactive-legal-agents.js';

const VERSION='AI_ADVOCAT_MK_CURRENT_LAW_WATCH_R2';
const sha256=(b)=>createHash('sha256').update(b).digest('hex');
const key=(source,url)=>JSON.stringify([source,url]);
const WEEK=7*24*60*60*1000;
const MAX_BYTES=1024*1024;
const fail=(message)=>{throw new Error(message);};
export const recurringTasks=Object.freeze([
  Object.freeze({id:'law_change',label:'Следење на законски измени и недостапни извори',template:'regulatory_change_review',execution:'automated_snapshot_review'}),
  Object.freeze({id:'matter',label:'Хронологија, рокови и доказни празнини',template:'litigation_case_review',execution:'manual_existing_workflow'}),
  Object.freeze({id:'contract',label:'Проверка на договори и обврски',template:'contract_review',execution:'manual_existing_workflow'}),
  Object.freeze({id:'research',label:'Правно истражување и проверка на цитати',template:'legal_research_memo',execution:'manual_existing_workflow'}),
  Object.freeze({id:'compliance',label:'Контрола на усогласеност и работни нацрти',template:'compliance_review',execution:'manual_existing_workflow'})
]);
export function parseSnapshot(raw,config,now){
  if(typeof raw!=='string'||Buffer.byteLength(raw)>MAX_BYTES)fail('snapshot_size');
  const s=JSON.parse(raw);
  const captured=Date.parse(s.captured_at);
  if(s.version!==VERSION||!Number.isFinite(captured)||captured>now+300000||captured<now-WEEK)fail('snapshot_version_or_time');
  const g=s.governance;
  if(g?.source_first!==true||g.human_gate_required!==true||
    g.automatic_current_law_promotion!==false||g.secondary_sources_are_corroboration_only!==true||
    g.secondary_signal_requires_official_binding!==true)fail('snapshot_governance');
  if(!Array.isArray(s.pages)||!Array.isArray(s.candidates)||!Array.isArray(s.diff?.new_candidates)||
    !Array.isArray(s.diff.changed_pages)||!Array.isArray(s.diff.removed_candidates))fail('snapshot_shape');
  const expected=new Map();
  for(const source of config.sources)for(const e of source.endpoints){
    const k=key(source.id,e.url);
    if(expected.has(k))fail('config_duplicate');
    expected.set(k,{source_id:source.id,url:e.url,role:source.role,instrument_key:e.instrument_key??null});
  }
  if(!expected.size||s.pages.length>expected.size)fail('snapshot_page_count');
  const found=new Map();
  for(const p of s.pages){
    const k=key(p.source_id,p.url),e=expected.get(k);
    if(!e||found.has(k)||typeof p.ok!=='boolean'||p.role!==e.role||
      (p.instrument_key??null)!==e.instrument_key)fail('snapshot_page_identity');
    const valid=p.ok===true&&Number.isInteger(p.status)&&p.status>=200&&p.status<300&&
      /^[a-f0-9]{64}$/.test(p.page_sha256||'')&&/^[a-f0-9]{64}$/.test(p.normalized_sha256||'');
    found.set(k,{...e,result:valid?'REPORTED_OK':'UNAVAILABLE_OR_UNVERIFIED',
      http_status:Number.isInteger(p.status)&&p.status>=100&&p.status<=599?p.status:null});
  }
  const pages=[...expected].map(([k,e])=>found.get(k)||{...e,result:'MISSING',http_status:null});
  const reportedOk=pages.filter(p=>p.result==='REPORTED_OK').length;
  const consistent=s.counts?.pages===s.pages.length&&s.counts?.pages_ok===s.pages.filter(p=>p.ok).length&&
    s.counts?.candidates===s.candidates.length;
  const poll=Number(config.poll_interval_minutes);
  const stale=s.stale===true||now-captured>Math.max(60,2*(Number.isFinite(poll)&&poll>0?poll:30))*60000;
  // Record counts only. Untrusted source titles, URLs, error messages and text never enter the report.
  const signals={seen:s.candidates.length,new:s.diff.new_candidates.length,
    removed:s.diff.removed_candidates.length,changed_pages:s.diff.changed_pages.length,
    secondary:s.candidates.filter(c=>c?.legal_stage==='SECONDARY_CHANGE_SIGNAL').length};
  return {captured_at:new Date(captured).toISOString(),sha256:sha256(raw),stale,
    expected:expected.size,reportedOk,consistent,signals,pages,
    partial:reportedOk!==expected.size};
}

export function buildWeeklyReview({rawSnapshots,config,now=Date.now()}){
  if(!Number.isFinite(now)||!Array.isArray(rawSnapshots)||rawSnapshots.length>1008)fail('input_limit');
  let rejected=0;
  const accepted=new Map();
  const conflictingTimes=new Set();
  for(const raw of rawSnapshots){
    try{
      const item=parseSnapshot(raw,config,now);
      if(conflictingTimes.has(item.captured_at))continue;
      const prior=accepted.get(item.captured_at);
      if(prior&&prior.sha256!==item.sha256){accepted.delete(item.captured_at);conflictingTimes.add(item.captured_at);rejected++;continue;}
      accepted.set(item.captured_at,item);
    }catch{rejected++;}
  }
  const snapshots=[...accepted.values()].sort((a,b)=>a.captured_at.localeCompare(b.captured_at));
  const latest=snapshots.at(-1)||null;
  const reviewRun=buildProactiveRun({runId:'r76-'+new Date(now).toISOString(),templateId:'regulatory_change_review',
    objective:'Review public watcher coverage and route unresolved signals to Human Gate'});
  const obstacles=[];
  if(!latest)obstacles.push('NO_VERIFIABLE_SNAPSHOT');
  if(latest?.stale)obstacles.push('STALE_SNAPSHOT');
  if(latest?.partial)obstacles.push('PARTIAL_SOURCE_COVERAGE');
  if(latest&&!latest.consistent)obstacles.push('INCONSISTENT_COUNTS');
  if(rejected)obstacles.push('REJECTED_OR_CONFLICTING_INPUT');
  return {version:'R76_RECURRING_LEGAL_REVIEW_V1',generated_at:new Date(now).toISOString(),
    report_type:'OFFLINE_SNAPSHOT_REVIEW_NOT_LIVE_SOURCE_VERIFICATION',
    window:{days:7,snapshots_accepted:snapshots.length,snapshots_rejected:rejected,
      first_capture:snapshots[0]?.captured_at??null,last_capture:latest?.captured_at??null,
      weekly_continuity_verified:false},
    status:obstacles.length?'HOLD':'REVIEW_REQUIRED',obstacles,latest,
    source_history:snapshots.map(({captured_at,sha256,expected,reportedOk,consistent,signals})=>({captured_at,sha256,expected,reportedOk,consistent,signals})),
    tasks:recurringTasks,workflow:{template:reviewRun.templateId,phases:reviewRun.phases,
      agents:reviewRun.agents.map(a=>a.id),schedule_enabled:false},
    human_gate:{required:true,authorized:false,current_law_verified:false,external_transmission:false,
      database_write:false,publication:false,provider_invocation:false},
    next_action:'Human reviewer checks missing official source bytes, ZPP provenance and dated applicability; no inference of no changes from missing data.'};
}
function readBounded(path){if(statSync(path).size>MAX_BYTES)fail('snapshot_size');return readFileSync(path,'utf8');}
function main(){
  const paths=process.argv.slice(2);
  if(!paths.length||paths.length>1008)fail('Usage: node scripts/r76-weekly-legal-review.mjs <snapshot.json> [snapshot.json ...]');
  const config=JSON.parse(readFileSync(new URL('../data/mk-current-law-watch-config.json',import.meta.url),'utf8'));
  const rawSnapshots=paths.map(p=>{try{return readBounded(p);}catch{return null;}});
  const report=buildWeeklyReview({rawSnapshots,config});
  console.log(JSON.stringify(report,null,2));
  if(report.status==='HOLD')process.exitCode=1;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  try{main();}catch{console.error('R76 input/configuration error; no report authorized');process.exitCode=2;}
}
