// Structural evidence preflight only: does not authenticate review records, run UAT or grant approval.
import {readFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {evaluate} from '../release/r75-acceptance/gate.mjs';
import {inventory} from './r78-stage-pages-review.mjs';
import {PUBLIC_ASSETS} from './verify-pages-release-parity.mjs';
const samePaths=(got,expected)=>Array.isArray(got)&&got.length===expected.length&&new Set(got).size===got.length&&[...got].sort().join('\n')===[...expected].sort().join('\n');
const sha256=/^[0-9a-f]{64}$/;
export function reviewReadiness(e,curatedPaths){
 const base=evaluate(e),issues=[...base.issues];
 const source=e?.zpp?.originalEditions;
 for(const id of ['7/2011','124/2015','151/2026']){
  const s=source?.[id];
  if(s?.revision!==e?.revision||s?.status!=='PASS'||!sha256.test(s?.sha256??'')||!s?.officialSourceRef||!s?.reviewedBy)issues.push('ZPP original edition missing or unreviewed: '+id);
 }
 const branches=Array.isArray(e?.pages?.branchAssets)?e.pages.branchAssets:[];
 const publicAssets=Array.isArray(e?.pages?.assets)?e.pages.assets:[];
 if(!samePaths(branches.map(a=>a?.path),curatedPaths)||branches.some(a=>!sha256.test(a?.expectedSha256??'')||a?.observedSha256!==a?.expectedSha256))issues.push('Pages complete curated branch parity missing');
 if(!samePaths(publicAssets.map(a=>a?.path),PUBLIC_ASSETS.map(([p])=>p)))issues.push('Pages complete public probe set missing');
 const free=e?.provider?.tests?.FREE;
 if(free?.revision!==e?.revision||free?.status!=='PASS'||free?.realProvider!==true||free?.mock!==false||!free?.providerRef||!free?.ref||!Number.isFinite(Date.parse(free?.checkedAt??'')))issues.push('FREE exact revision real-provider evidence missing');
 if(e?.provider?.privateAccessVerified!==true||e?.provider?.cleanupVerified!==true||e?.provider?.testOnlyCredentialsVerified!==true)issues.push('Private staging access, credential scope and cleanup evidence missing');
 return {schema:'aiadv-r78-release-review/1',baseStatus:base.status,status:issues.length?'HOLD':base.kind==='synthetic'?'SYNTHETIC_PASS_ONLY':'EVIDENCE_COMPLETE_NOT_AUTHORIZATION',authorized:false,issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const curated=inventory(await readFile('.github/workflows/sync-pages-runtime.yml','utf8'));const result=reviewReadiness(JSON.parse(await readFile(process.argv[2],'utf8')),curated);console.log(JSON.stringify(result,null,2));process.exitCode=result.status==='HOLD'?1:0;}
 catch{console.log(JSON.stringify({status:'HOLD',authorized:false,issues:['Missing or invalid evidence input']}));process.exitCode=1;}
}
