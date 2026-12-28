// Local-only operator intake. Never dispatches, deploys, reads credentials or grants approval.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {spawnSync} from 'node:child_process';
import {auditDeclaredIsolation} from './r80-handover-preflight.mjs';
export const editions=Object.freeze({'7/2011':'ZPP_7-2011.pdf','124/2015':'ZPP_124-2015.pdf','151/2026':'ZPP_151-2026.pdf'});
const MAX=100*1024*1024;
export function inspectPdfBytes(bytes){
 if(!Buffer.isBuffer(bytes)||bytes.length>MAX||bytes.length<32||!/^%PDF-[12]\.\d/.test(bytes.subarray(0,8).toString('ascii'))||!/%%EOF\s*$/.test(bytes.subarray(-2048).toString('latin1')))return {status:'INVALID_PDF',sha256:null};
 return {status:'CANDIDATE_BYTES_ONLY',sha256:createHash('sha256').update(bytes).digest('hex'),bytes:bytes.length};
}
export function inspectEditionText(id,text){
 const t=String(text??'').normalize('NFC').replace(/\s+/gu,' ').toLocaleLowerCase('mk');
 const rules={'7/2011':[/парничната\s+постапка/u,/пречистен\s+текст/u,/2011/u], '124/2015':[/парничната\s+постапка/u,/изменување\s+и\s+дополнување/u,/2015/u], '151/2026':[/парничната\s+постапка/u,/2026/u,/член\s+517\b/u,/член\s+518\b/u,/член\s+519\b/u]};
 return Boolean(rules[id]?.every(r=>r.test(t)));
}
async function intake(dir,id,name){
 if(!dir)return {edition:id,file:name,status:'NOT_SUPPLIED',sha256:null};
 try{
  const path=resolve(dir,name),s=await stat(path);
  if(!s.isFile()||s.size>MAX)return {edition:id,file:name,status:'INVALID_PDF',sha256:null};
  const bytes=await readFile(path),r=inspectPdfBytes(bytes);
  if(r.status!=='CANDIDATE_BYTES_ONLY')return {edition:id,file:name,...r};
  // Parse from the same bytes that were hashed, never print extracted text.
  const p=spawnSync('pdftotext',['-layout','-','-'],{input:bytes,encoding:'utf8',timeout:15000,maxBuffer:12*1024*1024});
  const textCheck=p.status===0&&inspectEditionText(id,p.stdout);
  return {edition:id,file:name,...r,status:textCheck?'CANDIDATE_TEXT_AND_BYTES':'TEXT_REVIEW_REQUIRED',originalVerified:false,legalApproved:false};
 }catch{return {edition:id,file:name,status:'UNREADABLE_OR_MISSING',sha256:null};}
}
export function stagingOperatorPlan(config){
 const audit=auditDeclaredIsolation(config);
 const names=['HG2_C_UAT_WORKER_TOKEN_B','HG2_C_UAT_D1_TOKEN_W','UAT_OPENAI_API_KEY'];
 const missing=names.filter(n=>!config.workflow?.includes('secrets.'+n));
 return {status:audit.issues.length||missing.length?'DECLARED_CONFIG_HOLD':'OWNER_REMOTE_VERIFICATION_REQUIRED',environment:'staging-uat',secretNames:names,missingDeclarations:missing,declaredIsolation:audit.status,remoteVerified:false,exactCandidateDispatchAvailable:false,authorized:false,issues:audit.issues};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const [production,staging,workflow]=await Promise.all(['wrangler.jsonc','wrangler.staging.jsonc','.github/workflows/private-zoki-uat-activation.yml'].map(p=>readFile(p,'utf8')));
  const result={schema:'aiadv-r81-operator-preflight/1',status:'HOLD',authorized:false,productionTouched:false,editions:await Promise.all(Object.entries(editions).map(([id,name])=>intake(process.argv[2],id,name))),staging:stagingOperatorPlan({production:JSON.parse(production),staging:JSON.parse(staging),workflow}),physicalMicrophone:'OWNER_DEVICE_REQUIRED',productionGate:'SEPARATE_APPROVAL_REQUIRED'};
  console.log(JSON.stringify(result,null,2));process.exitCode=1;
 }catch{console.log(JSON.stringify({status:'HOLD',authorized:false,error:'Local configuration unreadable'}));process.exitCode=1;}
}
