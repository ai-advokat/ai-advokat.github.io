// Owner-gated, single attempt, fixed isolated account; no provider or D1 writes.
// Temporary ingress is closed in finally; independent expiry denies requests if runner disappears.
import {readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {resolve,dirname} from 'node:path';
import {tmpdir} from 'node:os';
import {fileURLToPath} from 'node:url';
import {createHash,randomBytes} from 'node:crypto';
import {spawnSync} from 'node:child_process';
import {isDeepStrictEqual} from 'node:util';
import {TARGET} from './r82-isolated-staging-preflight.mjs';
import {prepareR83} from './r83-closed-worker-preflight.mjs';
import {HOST,FILES,MIGRATION_HASH} from '../src/r841-temporary-readonly.mjs';
const check=(ok,m)=>{if(!ok)throw Error(m);};
const root=resolve(dirname(fileURLToPath(import.meta.url)),'..');
const base='/workers/scripts/'+TARGET.worker;
const account='https://api.cloudflare.com/client/v4/accounts/'+TARGET.account;
const oldVars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''};
const newVars={ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R841_PHASE:'temporary_read_only',R841_EXPECTED_HOST:HOST};
const secretNames=['R841_INGRESS_KEY','R841_EXPIRES_AT'];
const sleep=ms=>new Promise(r=>setTimeout(r,ms));
const digest=b=>createHash('sha256').update(b).digest('hex');
export async function preflight(){
 await prepareR83(root,false);
 const c=JSON.parse(await readFile(resolve(root,'wrangler.r841-temporary-review.jsonc'),'utf8'));
 const old=JSON.parse(await readFile(resolve(root,'wrangler.r83-closed.jsonc'),'utf8'));
 check(isDeepStrictEqual(c,{...old,main:'./src/r841-temporary-readonly.mjs',vars:newVars}),'exact staging config mismatch');
 const manifest=JSON.parse(await readFile(resolve(root,'evidence/hg2-c/migration-manifest.json')));
 check(digest(JSON.stringify(manifest.files.map(x=>x.path.slice(11)).sort()))===MIGRATION_HASH,'migration ledger hash mismatch');
}
function makeApi(token,fetcher=fetch){
 check(/^cfat_[A-Za-z0-9_-]+$/.test(token),'account token missing or malformed');
 const paths=['/tokens/verify','/d1/database?page=1&per_page=100','/d1/database/'+TARGET.uuid,'/workers/scripts',base+'/settings',base+'/subdomain'];
 return async(path,enabled)=>{
  check(paths.includes(path),'API path not allowlisted');check(enabled===undefined||(path===base+'/subdomain'&&typeof enabled==='boolean'),'API mutation not allowlisted');
  const r=await fetcher(account+path,{method:enabled===undefined?'GET':'POST',headers:{Authorization:'Bearer '+token,...(enabled===undefined?{}:{'Content-Type':'application/json'})},...(enabled===undefined?{}:{body:JSON.stringify({enabled,previews_enabled:false})}),redirect:'error',signal:AbortSignal.timeout(30000)});
  check(r.ok,'Cloudflare API HTTP '+r.status+' at '+path);const j=await r.json();check(j.success===true,'Cloudflare API unsuccessful at '+path);return j;
 };
}
async function identity(api){
 check((await api('/tokens/verify')).result?.status==='active','account token not active');
 const d=(await api('/d1/database?page=1&per_page=100'));const same=x=>x?.uuid===TARGET.uuid&&x?.name===TARGET.database;
 check(Array.isArray(d.result)&&d.result.length===1&&same(d.result[0])&&(d.result_info?.total_count??1)===1,'D1 inventory mismatch');
 check(same((await api('/d1/database/'+TARGET.uuid)).result),'D1 identity mismatch');
 const w=(await api('/workers/scripts')).result;
 check(Array.isArray(w)&&w.length===1&&w[0].id===TARGET.worker,'Worker inventory mismatch');
}
async function settings(api,vars,secrets=[]){
 const bindings=(await api(base+'/settings')).result?.bindings;
 check(Array.isArray(bindings),'Worker bindings unavailable');
 const d1=bindings.filter(b=>b.type==='d1');
 check(d1.length===1&&d1[0].name==='DB'&&(d1[0].id??d1[0].database_id)===TARGET.uuid,'D1 binding mismatch');
 check(bindings.every(b=>b===d1[0]||(b.type==='assets'&&b.name==='ASSETS')||(b.type==='plain_text'&&Object.hasOwn(vars,b.name)&&b.text===vars[b.name])||(b.type==='secret_text'&&secrets.includes(b.name))),'unknown binding');
 check(Object.keys(vars).every(n=>bindings.some(b=>b.name===n&&b.type==='plain_text'&&b.text===vars[n])),'required variables missing');
 check(secrets.every(n=>bindings.some(b=>b.name===n&&b.type==='secret_text')),'required secret metadata missing');
}
async function ingress(api,enabled){
 await api(base+'/subdomain',enabled);
 const s=(await api(base+'/subdomain')).result;
 check(s?.enabled===enabled&&s?.previews_enabled===false,'ingress metadata mismatch after operation');
}
export async function runTemporary({api,deploy,probes,report=console.log}){
 await identity(api);
 await settings(api,oldVars);
 const before=(await api(base+'/subdomain')).result;
 check(typeof before?.enabled==='boolean'&&before.previews_enabled===false,'unexpected preview state; stop');
 report('R84.1 PRECHECK PASS: dedicated account, D1 and R83 binding identity');
 try {
  if(before.enabled)await ingress(api,false); // close existing R83 ingress if operator enabled it
  await deploy();
  await identity(api);
  await settings(api,newVars,secretNames);
  const s=(await api(base+'/subdomain')).result;
  check(s?.enabled===false&&s?.previews_enabled===false,'deploy was not closed');
  report('R84.1 CLOSED DEPLOY PASS; temporary key metadata verified');
  await ingress(api,true);
  report('R84.1 TEMPORARY PROTECTED HTTPS ENABLED; preview disabled');
  await probes();
 } finally {
  // Do not delete, roll back or mutate any other resource. Credential expiry is independent of cleanup.
  await ingress(api,false);
  report('R84.1 INGRESS CLOSED PASS; temporary key expires automatically');
 }
 return {status:'REMOTE_READ_ONLY_PASS',providerTests:'NOT TESTED',productionAuthorization:false};
}
export async function runProbes(key,{fetcher=fetch,report=console.log,pause=sleep}={}){
 let total=0;
 const origin='https://'+HOST;
 async function request(path,method='GET',k=key){
  const u=new URL(path,origin);check(u.origin===origin,'non-staging URL');
  return fetcher(u,{method,redirect:'error',signal:AbortSignal.timeout(12000),headers:k?{'X-AI-Advokat-UAT-Token':k,Accept:'application/json'}:{Accept:'application/json'}});
 }
 async function probe(label,path,status,validate,method='GET',k=key){
  const r=await request(path,method,k);
  check(r.status===status&&r.headers.get('X-AI-Advokat-Stage')==='R84.1-temporary-read-only','HTTPS '+label+' status/stage mismatch: '+r.status);
  check(r.headers.get('Cache-Control')==='no-store','cache boundary mismatch');
  check(validate(await r.json()),'HTTPS '+label+' assertion failed');
  total++;report('R84.1 LIVE PASS: '+label);
 }
 let ready=false;
 for(let i=0;i<12;i++){try{const r=await request('/api/r841/status');if(r.status===200&&r.headers.get('X-AI-Advokat-Stage')==='R84.1-temporary-read-only'){ready=(await r.json()).ok===true;if(ready)break;}}catch{}if(i<11)await pause(5000);}
 check(ready,'HTTPS endpoint not ready; inspect metadata, no blind retry');
 await probe('authenticated stage','/api/r841/status',200,j=>j.ok===true&&j.productionAuthorization===false);
 await probe('unauthenticated denied','/api/r841/status',404,j=>j.ok===false,'GET','');
 await probe('wrong key denied','/api/r841/status',404,j=>j.ok===false,'GET','0'.repeat(64));
 await probe('D1 real health','/api/health',200,j=>j.ok===true&&j.humanGate===true&&j.previewReadOnly===true&&j.workersAiBound===false&&j.database?.bound===true&&j.database?.reachable===true&&j.database?.schemaReady===true&&Number(j.database?.schemaVersion)===53);
 await probe('exact 53 migration ledger','/api/r841/schema',200,j=>j.ok===true&&j.migrationCount===53&&j.exactFrozenLedger===true);
 await probe('ZPP source HOLD','/api/r841/zpp?date=2027-01-18',409,j=>j.classification==='HOLD'&&j.evidence?.selectedVersion===null&&j.evidence?.articleImportAuthorized===false);
 await probe('ZPP missing date HOLD','/api/articles?instrument=mk%3Azpp&article=517',409,j=>j.error==='zpp_reference_date_required'&&j.providerCalled===false);
 await probe('ZPP transition HOLD','/api/articles?instrument=mk%3Azpp&article=517&date=2027-01-18',409,j=>j.error==='zpp_transition_review_required'&&j.providerCalled===false&&j.versions?.length===0);
 for(const path of ['/api/chat','/api/bot','/api/voice/transcribe','/api/ui-translate'])await probe('write refused '+path,path,405,j=>j.error==='read_only','POST');
 await probe('active browser assets blocked','/bot/',404,j=>j.ok===false);
 for(const path of FILES){const want=digest(await readFile(resolve(root,path)));await probe('remote asset hash '+path,'/api/r841/asset-digest?path='+encodeURIComponent(path),200,j=>j.ok===true&&j.path===path&&j.sha256===want);}
 report('R84.1 REMOTE READ-ONLY HTTPS PASS: '+total+'/'+total+'; provider calls 0');
 return total;
}
async function main(){
 await preflight();
 if(process.argv.length===3&&process.argv[2]==='--preflight'){console.log('R84.1 OFFLINE PREFLIGHT PASS');return;}
 check(process.argv.length===3&&process.argv[2]==='--live'&&process.env.GITHUB_ACTIONS==='true'&&process.env.GITHUB_REPOSITORY==='ai-advokat/ai-advokat.github.io'&&process.env.GITHUB_REF==='refs/heads/review/r83-closed-worker-20261231'&&process.env.GITHUB_RUN_ATTEMPT==='1','protected exact workflow only');
 const token=process.env.R83_WORKER_DEPLOY_TOKEN||'';
 const api=makeApi(token);
 const key=randomBytes(32).toString('hex');
 const secretDir=await mkdtemp(resolve(process.env.RUNNER_TEMP||tmpdir(),'r841-'));
 try{
  const secretFile=resolve(secretDir,'secrets.json');
  const deploy=async()=>{
   await writeFile(secretFile,JSON.stringify({R841_INGRESS_KEY:key,R841_EXPIRES_AT:String(Math.floor(Date.now()/1000)+900)}),{mode:0o600,flag:'wx'});
   const env={};
   for(const k of ['PATH','Path','HOME','USERPROFILE','TMPDIR','TEMP','LANG','LC_ALL','SystemRoot'])if(process.env[k])env[k]=process.env[k];
   Object.assign(env,{CLOUDFLARE_API_TOKEN:token,CLOUDFLARE_ACCOUNT_ID:TARGET.account,WRANGLER_SEND_METRICS:'false',NO_COLOR:'1',CI:'true'});
   const child=spawnSync(process.execPath,[resolve(root,'node_modules/wrangler/bin/wrangler.js'),'deploy','--strict','--config',resolve(root,'wrangler.r841-temporary-review.jsonc'),'--secrets-file',secretFile],{cwd:root,env,stdio:['ignore','pipe','pipe'],maxBuffer:8*1024*1024,timeout:180000});
   check(child.status===0,'Wrangler deploy failed/interrupted; inspect metadata before another attempt');
  };
  await runTemporary({api,deploy,probes:()=>runProbes(key)});
 }finally{await rm(secretDir,{recursive:true,force:true});}
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url))main().catch(e=>{console.error('R84.1 HOLD: '+e.message);process.exitCode=1;});
