// Review-only and read-only. No deployment, network writes, secrets creation or production authorization.
import {readFile,readdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export const TARGET=Object.freeze({account:'a4b58d4d31b84d7a58dbc798b04fc52d',worker:'ai-advokat-r82-uat',database:'ai-advokat-r82-uat-db',uuid:'f8e43427-cab1-40e5-a20a-79f2fbddd97b'});
const EXCLUDED_ACCOUNTS=['d5dc6930860338e3c75d798cc0fa05b4','0fee10e2bd9a2183d16eb0d73f13dfce'];
const EXPECTED={
 '$schema':'./node_modules/wrangler/config-schema.json',name:TARGET.worker,account_id:TARGET.account,main:'./src/index.js',compatibility_date:'2026-09-26',workers_dev:false,preview_urls:false,
 vars:{ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true'},
 assets:{directory:'./',binding:'ASSETS',run_worker_first:true},
 d1_databases:[{binding:'DB',database_name:TARGET.database,database_id:TARGET.uuid,migrations_dir:'migrations'}]
};
export function auditR82(config,production,legacy){
 const issues=[];
 if(!isDeepStrictEqual(config,EXPECTED))issues.push('R82 config must exactly equal the closed allowlist');
 const ids=[...(production?.d1_databases??[]),...(production?.previews?.d1_databases??[]),...(legacy?.d1_databases??[])].map(x=>x.database_id);
 if(ids.length!==3||new Set([...ids,TARGET.uuid]).size!==4||ids.some(id=>typeof id!=='string'||!id))issues.push('production/preview/legacy D1 separation not established');
 if(EXCLUDED_ACCOUNTS.includes(TARGET.account)||[production?.name,legacy?.name].includes(TARGET.worker))issues.push('target matches excluded account/worker');
 return {status:issues.length?'HOLD':'DECLARED_CLOSED_TARGET_PASS',remoteVerified:false,authorized:false,issues};
}
export async function verifyFrozenMigrations(root='.'){
 const m=JSON.parse(await readFile(resolve(root,'evidence/hg2-c/migration-manifest.json'),'utf8'));
 const files=(await readdir(resolve(root,'migrations'))).filter(f=>f.endsWith('.sql')).sort();
 if(m.status!=='FROZEN_REPOSITORY_ONLY_REMOTE_NO_GO'||m.migration_count!==53||m.files?.length!==53||files.length!==53)throw Error('migration inventory mismatch');
 for(let i=0;i<files.length;i++){
  const file='migrations/'+files[i],e=m.files[i],b=await readFile(resolve(root,file));
  const hash=createHash('sha1').update('blob '+b.length+'\0').update(b).digest('hex');
  if(!files[i].startsWith(String(i+1).padStart(4,'0')+'_')||e.ordinal!==i+1||e.path!==file||e.size_bytes!==b.length||e.git_blob_sha!==hash)throw Error('migration integrity mismatch: '+files[i]);
 }
 return {status:'FROZEN_MIGRATION_BYTES_PASS',count:files.length,remoteApplied:false};
}
export async function inspectD1Metadata(token,{fetcher=fetch}={}){
 if(typeof token!=='string'||!token.trim())return {status:'HOLD',reason:'dedicated R82 metadata-read token missing',authorized:false};
 try{
  const url='https://api.cloudflare.com/client/v4/accounts/'+TARGET.account+'/d1/database/'+TARGET.uuid;
  const response=await fetcher(url,{method:'GET',headers:{Authorization:'Bearer '+token},redirect:'error',signal:AbortSignal.timeout(15000)});
  if(!response.ok)return {status:'HOLD',reason:'D1 metadata request failed: HTTP '+response.status,authorized:false};
  const j=await response.json();
  if(j.success!==true||j.result?.uuid!==TARGET.uuid||j.result?.name!==TARGET.database)return {status:'HOLD',reason:'D1 metadata identity mismatch',authorized:false};
  return {status:'REMOTE_D1_IDENTITY_MATCH',remoteVerified:true,tokenScopeVerified:false,authorized:false};
 }catch{return {status:'HOLD',reason:'D1 metadata request could not be verified',authorized:false};}
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{
  const args=process.argv.slice(2);
  if(args.length>1||(args.length===1&&args[0]!=='--remote-readonly'))throw Error('unsupported arguments; no deploy mode');
  const [config,prod,legacy]=await Promise.all(['wrangler.r82-staging.jsonc','wrangler.jsonc','wrangler.staging.jsonc'].map(async p=>JSON.parse(await readFile(p,'utf8'))));
  const declared=auditR82(config,prod,legacy);
  const migration=await verifyFrozenMigrations();
  const remote=declared.issues.length?{status:'HOLD'}:args.length?await inspectD1Metadata(process.env.R82_D1_METADATA_READ_TOKEN):{status:'NOT_TESTED'};
  console.log(JSON.stringify({schema:'aiadv-r82-isolated-staging/1',status:'HOLD',authorized:false,productionTouched:false,declared,migration,remote},null,2));
  process.exitCode=declared.issues.length||(args.length&&remote.status!=='REMOTE_D1_IDENTITY_MATCH')?1:0;
 }catch(e){console.error('R82 PREFLIGHT HOLD:',e.message);process.exitCode=1;}
}
