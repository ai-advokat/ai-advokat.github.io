// R85 live orchestration; no inference unless owner-confirmed quota evidence, exact staging account and Human Gate.
// Not scheduled; no production targets; no retries of the single provider POST.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {isDeepStrictEqual} from 'node:util';
import {randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {TARGET} from './r82-isolated-staging-preflight.mjs';
import {prepareR83} from './r83-closed-worker-preflight.mjs';
import {HOST} from '../src/r841-temporary-readonly.mjs';
import {MODEL} from '../src/r85-first-bot-uat.mjs';
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base='/workers/scripts/'+TARGET.worker;
const check=(ok,m)=>{if(!ok)throw Error(m);};
const r85Vars={ALARM_ENABLED:'false',R85_PHASE:'first_bot_only',R85_EXPECTED_HOST:HOST};
const r841Vars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R841_PHASE:'temporary_read_only',R841_EXPECTED_HOST:HOST};
const r83Vars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''};
const oldSecrets=['R841_INGRESS_KEY','R841_EXPIRES_AT'];
const newSecrets=['R85_PLAN','R85_APPROVED_UTC_DAY','R85_NEURONS_REMAINING','R85_EXPIRES_AT','R85_INGRESS_KEY','RATE_LIMIT_SALT'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
export function quotaProof(env,now=Date.now()){
 const date=new Date(now).toISOString().slice(0,10);
 const observed=Date.parse(env.R85_QUOTA_OBSERVED_AT||'');
 check(env.R85_PLAN==='workers_free'&&env.R85_QUOTA_DAY===date&&['owner_dashboard_total','account_analytics_reported'].includes(env.R85_QUOTA_SOURCE),'missing quota evidence');
 check(Number.isFinite(observed)&&observed<=now&&now-observed<=15*60*1000&&new Date(observed).toISOString().slice(0,10)===date,'stale quota evidence');
 check(/^\d+$/.test(env.R85_NEURONS_REMAINING||'')&&Number(env.R85_NEURONS_REMAINING)>=1000&&Number(env.R85_NEURONS_REMAINING)<=10000,'quota below threshold or unverified');
 return {day:date,remaining:env.R85_NEURONS_REMAINING};
}
export async function preflight(){
 await prepareR83(root,false);
 const expected={'$schema':'./node_modules/wrangler/config-schema.json',name:TARGET.worker,account_id:TARGET.account,main:'./src/r85-first-bot-uat.mjs',compatibility_date:'2026-09-26',workers_dev:false,preview_urls:false,vars:r85Vars,d1_databases:[{binding:'DB',database_name:TARGET.database,database_id:TARGET.uuid,migrations_dir:'migrations'}],ai:{binding:'AI'}};
 check(isDeepStrictEqual(JSON.parse(await readFile(resolve(root,'wrangler.r85-first-bot-uat.jsonc'),'utf8')),expected),'R85 staging config mismatch');
}
export function makeApi(token,fetcher=fetch){
 check(/^cfat_[A-Za-z0-9_-]+$/.test(token),'dedicated account token missing');
 const paths=['/tokens/verify','/d1/database?page=1&per_page=100','/d1/database/'+TARGET.uuid,'/workers/scripts',base+'/settings',base+'/subdomain'];
 return async(path,enabled)=>{
  check(paths.includes(path),'API path denied');
  check(enabled===undefined||(path===base+'/subdomain'&&typeof enabled==='boolean'),'mutation denied');
  const r=await fetcher('https://api.cloudflare.com/client/v4/accounts/'+TARGET.account+path,{method:enabled===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(enabled===undefined?{}:{'Content-Type':'application/json'})},...(enabled===undefined?{}:{body:JSON.stringify({enabled,previews_enabled:false})}),redirect:'error',signal:AbortSignal.timeout(30000)});
  check(r.ok,'Cloudflare metadata HTTP '+r.status+' at '+path);
  const j=await r.json();check(j.success===true,'Cloudflare metadata rejected at '+path);return j.result;
 };
}
async function identity(api){
 check((await api('/tokens/verify'))?.status==='active','token inactive');
 const db=x=>x?.uuid===TARGET.uuid&&x?.name===TARGET.database;
 const list=await api('/d1/database?page=1&per_page=100');
 check(Array.isArray(list)&&list.length===1&&db(list[0])&&db(await api('/d1/database/'+TARGET.uuid)),'dedicated D1 mismatch');
 const workers=await api('/workers/scripts');
 check(Array.isArray(workers)&&workers.length===1&&workers[0].id===TARGET.worker,'dedicated Worker mismatch');
}
async function settings(api,vars,secrets,ai,assets,required=[]){
 const b=(await api(base+'/settings'))?.bindings;
 check(Array.isArray(b),'bindings missing');
 const d=b.filter(x=>x.type==='d1');
 check(d.length===1&&d[0].name==='DB'&&(d[0].id??d[0].database_id)===TARGET.uuid,'D1 mismatch');
 check(b.every(x=>x===d[0]||(ai&&x.type==='ai'&&x.name==='AI')||(assets&&x.type==='assets'&&x.name==='ASSETS')||(x.type==='plain_text'&&Object.hasOwn(vars,x.name)&&x.text===vars[x.name])||(x.type==='secret_text'&&secrets.includes(x.name))),'unexpected Worker binding');
 check(b.filter(x=>x.type==='ai').length===Number(ai),'AI binding mismatch');
 check(Object.keys(vars).every(n=>b.some(x=>x.name===n&&x.type==='plain_text'&&x.text===vars[n])),'missing variables');
 check(required.every(n=>b.some(x=>x.name===n&&x.type==='secret_text')),'missing secret metadata');
}
// Cloudflare metadata may lag a successful write. Never repeat the write or
// proceed unless both fields are explicitly verified; preview exposure fails closed.
export async function ingress(api,enabled,{pause=sleep,report=console.log}={}){
 await api(base+'/subdomain',enabled);
 for(let attempt=1;attempt<=8;attempt++){
  const s=await api(base+'/subdomain');
  const actual={enabled:typeof s?.enabled==='boolean'?s.enabled:null,previews_enabled:typeof s?.previews_enabled==='boolean'?s.previews_enabled:null};
  report('R85 ingress metadata '+JSON.stringify({attempt,expected:enabled,...actual}));
  if(actual.enabled===enabled&&actual.previews_enabled===false)return;
  if(enabled&&actual.previews_enabled!==false)throw Error('preview state unsafe or unverified');
  if(attempt<8)await pause(1500);
 }
 throw Error('ingress state mismatch after bounded read-back');
}
// Metadata/HTTPS rehearsal on the existing closed deployment: no deploy, no
// AI binding, no authenticated application access, no provider request.
export async function rehearseIngress({api,probe=probeClosed,report=console.log}){
 await identity(api);
 await settings(api,r83Vars,[...oldSecrets,...newSecrets],false,true);
 const before=await api(base+'/subdomain');
 check(before?.enabled===false&&before?.previews_enabled===false,'existing ingress not closed');
 try{
  await ingress(api,true,{report});
  await probe();
  report('R85.3 DENIAL HTTPS PASS; provider calls 0');
 }finally{
  await ingress(api,false,{report});
  await settings(api,r83Vars,[...oldSecrets,...newSecrets],false,true);
  report('R85.3 CLOSED PASS; AI binding absent');
 }
}
async function probeClosed(){
 for(let i=0;i<8;i++){
  try{
   const r=await fetch('https://'+HOST+'/api/health',{redirect:'error',signal:AbortSignal.timeout(8000)});
   if(r.status===404&&r.headers.get('Cache-Control')==='no-store'&&r.headers.get('X-Robots-Tag')==='noindex'&&await r.text()==='Not found')return;
  }catch{}
  if(i<7)await sleep(2500);
 }
 throw Error('closed Worker denial not verified over HTTPS');
}
async function request(key,path,method='GET'){
 const u=new URL(path,'https://'+HOST);
 check(u.origin==='https://'+HOST,'non-staging URL');
 return fetch(u,{method,headers:{Accept:'application/json',...(key?{'X-AI-Advokat-UAT-Token':key}:{})},redirect:'error',signal:AbortSignal.timeout(45000)});
}
async function probes(key,validateFresh){
 let ready=false;
 for(let i=0;i<12&&!ready;i++){
  try{const r=await request(key,'/api/r85/status');ready=r.ok&&r.headers.get('X-AI-Advokat-Stage')==='R85-first-bot-uat'&&(await r.json()).aiBound===true;}catch{}
  if(!ready)await sleep(5000);
 }
 check(ready,'protected AI-bound status not available');
 for(const [k,p,m,expected] of [['','/api/r85/status','GET',404],['0'.repeat(64),'/api/r85/status','GET',404],[key,'/api/bot','POST',405],[key,'/api/chat','GET',405]]){
  const r=await request(k,p,m);check(r.status===expected,'boundary rejected unexpected status');
 }
 validateFresh();
 // No retry, even on transport error. The one-shot SQL guard prevents replay.
 const r=await request(key,'/api/chat','POST');
 const j=await r.json();
 check(r.headers.get('X-AI-Advokat-Stage')==='R85-first-bot-uat','unexpected response stage');
 const d=j.diagnostic;
 const enumValue=(v,allowed)=>allowed.includes(v)?v:null;
 const diagnostic=j.ok!==true&&d?{
  coreHttpStatus:Number.isInteger(d.coreHttpStatus)&&d.coreHttpStatus>=100&&d.coreHttpStatus<=599?d.coreHttpStatus:null,
  coreError:enumValue(d.coreError,['free_workers_ai_empty_response','workers_ai_daily_capacity_exhausted','free_workers_ai_provider_error','free_workers_ai_failed','macedonian_language_release_blocked','unknown']),
  modelFallbackReason:enumValue(d.modelFallbackReason,['primary_timeout','empty_final_text','unknown']),
  bindingState:enumValue(d.bindingState,['not_called','pending','fulfilled','rejected']),
  bindingError:enumValue(d.bindingError,['provider_rejected','capacity_exhausted']),
  bindingFirstOutcome:enumValue(d.bindingFirstOutcome,['not_called','pending','final_text_present','no_final_text','nonfinal_status','shape_unknown','daily_quota_exhausted','temporary_capacity_exceeded','provider_timeout','paid_plan_required','provider_aborted','provider_rejected']),
  blockedSecondAttempts:Number.isInteger(d.blockedSecondAttempts)&&d.blockedSecondAttempts>=0&&d.blockedSecondAttempts<=10?d.blockedSecondAttempts:null
 }:null;
 console.log(JSON.stringify({httpStatus:r.status,ok:j.ok===true,providerCalls:Number.isInteger(j.providerCalls)?j.providerCalls:null,model:j.ok===true?j.model??null:null,provider:j.ok===true?j.provider??null:null,answer:j.ok===true?j.answer:null,diagnostic}));
 check(r.status===200&&j.ok===true&&j.providerCalls===1&&j.provider==='workers_ai_free'&&j.model===MODEL,'first real bot UAT HOLD');
}
export async function runLive({api,deploy,restore,key,validateFresh,probe=probes,report=console.log}){
 await identity(api);
 // Accept only the exact prior R84.1 or verified R83 closed restore.
 const prior=(await api(base+'/settings'))?.bindings;
 if(prior?.some(x=>x.type==='plain_text'&&x.name==='R83_PHASE'&&x.text==='closed_read_only'))await settings(api,r83Vars,[...oldSecrets,...newSecrets],false,true);
 else await settings(api,r841Vars,oldSecrets,false,true,oldSecrets);
 const s=await api(base+'/subdomain');
 check(s?.enabled===false&&s?.previews_enabled===false,'existing ingress not closed');
 validateFresh();
 let started=false;
 try{
  started=true;
  await deploy();
  await identity(api);
  await settings(api,r85Vars,[...oldSecrets,...newSecrets],true,false,newSecrets);
  const closed=await api(base+'/subdomain');
  check(closed?.enabled===false&&closed?.previews_enabled===false,'R85 was not closed on deploy');
  validateFresh();
  await ingress(api,true,{report});
  await probe(key,validateFresh);
  report('R85 FIRST BOT REAL PROVIDER PASS');
 }finally{
  if(started){
   await ingress(api,false,{report});
   report('R85 INGRESS CLOSED PASS');
   await restore();
   await identity(api);
   await settings(api,r83Vars,[...oldSecrets,...newSecrets],false,true);
   const closed=await api(base+'/subdomain');
   check(closed?.enabled===false&&closed?.previews_enabled===false,'closed restore mismatch');
   report('R85 CLOSED RESTORE PASS; AI binding removed');
  }
 }
}
async function main(){
 await preflight();
 if(process.argv[2]==='--preflight'&&process.argv.length===3){console.log('R85 LIVE SCRIPT PREFLIGHT PASS — NO API CALL');return;}
 check(['--live','--ingress-only'].includes(process.argv[2])&&process.argv.length===3&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ai-advokat/ai-advokat.github.io'&&process.env.GITHUB_REF==='refs/heads/review/r83-closed-worker-20261231'&&process.env.GITHUB_RUN_ATTEMPT==='1','protected workflow only');
 if(process.argv[2]==='--ingress-only'){await rehearseIngress({api:makeApi(process.env.R83_WORKER_DEPLOY_TOKEN||'')});return;}
 const q=quotaProof(process.env),token=process.env.R83_WORKER_DEPLOY_TOKEN||'',api=makeApi(token),key=randomBytes(32).toString('hex');
 const dir=await mkdtemp(resolve(process.env.RUNNER_TEMP||tmpdir(),'r85-'));
 const file=resolve(dir,'secrets.json');
 const deployConfig=(config,extra=[])=>{
  const env={};for(const k of ['PATH','HOME','TMPDIR','LANG','LC_ALL'])if(process.env[k])env[k]=process.env[k];
  Object.assign(env,{CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:TARGET.account,WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CI:'true'});
  const child=spawnSync(process.execPath,[resolve(root,'node_modules/wrangler/bin/wrangler.js'),'deploy','--strict','--config',resolve(root,config),...extra],{cwd:root,env,stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024,timeout:180000});
  check(child.status===0,'isolated Wrangler deploy failed; inspect metadata');
 };
 try{
  await runLive({api,key,validateFresh:()=>quotaProof(process.env),deploy:async()=>{
    await writeFile(file,JSON.stringify({R85_PLAN:'workers_free',R85_APPROVED_UTC_DAY:q.day,R85_NEURONS_REMAINING:q.remaining,R85_EXPIRES_AT:String(Math.floor(Date.now()/1000)+840),R85_INGRESS_KEY:key,RATE_LIMIT_SALT:randomBytes(32).toString('hex')}),{mode:0o600,flag:'wx'});
    deployConfig('wrangler.r85-first-bot-uat.jsonc',['--secrets-file',file]);
   },restore:async()=>deployConfig('wrangler.r83-closed.jsonc')});
 }finally{await rm(dir,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error('R85 HOLD: '+e.message);process.exitCode=1;});
