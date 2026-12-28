// Offline evidence gate. No network, no credentials, no deployment authorization.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {reviewReadiness} from './r78-review-readiness.mjs';
import {inventory} from './r78-stage-pages-review.mjs';
const git=/^[a-f0-9]{40}$/;
const digest=/^[a-f0-9]{64}$/;
const str=v=>typeof v==='string'&&v.trim().length>0;
const utc=v=>typeof v==='string'&&/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d(?:\.\d{1,3})?Z$/.test(v)&&Number.isFinite(Date.parse(v))&&new Date(v).toISOString().slice(0,19)===v.slice(0,19);
export function auditDeclaredIsolation({production,staging,workflow}){
 const issues=[];
 const ids=x=>Array.isArray(x?.d1_databases)?x.d1_databases.map(d=>d?.database_id):[];
 const p=ids(production),v=ids(production?.previews),s=ids(staging);
 if([p,v,s].some(x=>x.length!==1||!str(x[0]))||new Set([...p,...v,...s]).size!==3)issues.push('production, preview and private staging D1 identities must be distinct');
 if(!str(production?.name)||!str(staging?.name)||production.name===staging.name)issues.push('Worker identity overlap');
 if(staging?.workers_dev!==false||staging?.preview_urls!==false||staging?.routes?.length||staging?.triggers?.crons?.length)issues.push('private staging baseline must be closed and unscheduled');
 if(production?.previews?.vars?.R75_PREVIEW_READ_ONLY!=='true'||production?.previews?.vars?.R75_ZPP_REVIEW!=='true')issues.push('preview fail-closed flags missing');
 if(typeof workflow!=='string'||!workflow.includes('environment: staging-uat')||!workflow.includes("github.ref == 'refs/heads/main'")||!workflow.includes('APPROVE_PRIVATE_ZOKI_STAGING_UAT')||!/\n  workflow_dispatch:/.test(workflow)||/\n  (?:push|pull_request|schedule):/.test(workflow)||!workflow.includes('Independent staging cleanup'))issues.push('protected manual staging workflow contract missing');
 return {status:issues.length?'HOLD':'DECLARED_ISOLATION_PASS',remoteIsolationVerified:false,credentialsVerified:false,authorized:false,issues};
}
export function handoverPreflight(e,curated,declared){
 const base=reviewReadiness(e,curated),issues=[...base.issues,...declared.issues];
 const revision=e?.revision;
 const receipt=p=>git.test(revision??'')&&p?.revision===revision&&p.status==='PASS'&&str(p.ref)&&utc(p.checkedAt);
 const stage=e?.stagingUat;
 if(!receipt(stage)||stage?.environment!=='staging-uat'||stage?.dedicatedWorker!==true||stage?.dedicatedD1!==true||stage?.productionExcluded!==true||stage?.environmentProtectionVerified!==true||stage?.testCredentialsVerified!==true||stage?.privateIngressVerified!==true||stage?.approvedByOwner!==true||stage?.cleanupVerified!==true||!str(stage?.reviewedBy)||stage?.productionTouched!==false)issues.push('current exact-candidate staging approval, remote isolation, credentials and cleanup evidence missing');
 for(const bot of ['internal','external']){
  const p=e?.physicalMicrophone?.[bot];
  if(!receipt(p)||p?.deviceType!=='physical'||p?.virtual!==false||p?.userAttested!==true||p?.captureVerified!==true||p?.playbackClear!==true||p?.dictationVerified!==true||p?.realTranscription!==true||p?.mock!==false||p?.tracksReleased!==true||p?.productionTouched!==false)issues.push('physical microphone and live dictation receipt missing: '+bot);
 }
 const original=e?.zpp?.originalEditions?.['151/2026'];
 for(const n of ['517','518','519']){
  const p=e?.zpp?.transitionArticles?.[n];
  if(!receipt(p)||p?.originalPdfVerified!==true||!digest.test(p?.originalBytesSha256??'')||p.originalBytesSha256!==original?.sha256||!str(p?.reviewedBy)||!str(p?.officialSourceRef)||p?.applicabilityReviewed!==true)issues.push('original Gazette transition provision and reviewer missing: '+n);
 }
 if(e?.kind!=='manual')issues.push('manual evidence required for handover; fixtures cannot authorize production');
 return {schema:'aiadv-r80-handover-preflight/1',revision:git.test(revision??'')?revision:null,status:issues.length?'HOLD':'EVIDENCE_COMPLETE_NOT_AUTHORIZATION',declaredIsolation:declared.status,authorized:false,issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [production,staging,workflow,pages]=await Promise.all(['wrangler.jsonc','wrangler.staging.jsonc','.github/workflows/private-zoki-uat-activation.yml','.github/workflows/sync-pages-runtime.yml'].map(p=>readFile(p,'utf8')));
  const declared=auditDeclaredIsolation({production:JSON.parse(production),staging:JSON.parse(staging),workflow});
  const result=handoverPreflight(process.argv[2]?JSON.parse(await readFile(process.argv[2],'utf8')):{},inventory(pages),declared);
  console.log(JSON.stringify({declared,result},null,2));process.exitCode=result.status==='HOLD'?1:0;
 }catch{console.log(JSON.stringify({status:'HOLD',authorized:false,issues:['Missing or invalid local configuration/evidence']}));process.exitCode=1;}
}
