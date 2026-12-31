// Offline static asset staging only. Never deploys or writes remote data.
import {readFile,writeFile,readdir,lstat,realpath,mkdir,copyFile} from 'node:fs/promises';
import {resolve,dirname,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {isDeepStrictEqual} from 'node:util';
import {fileURLToPath} from 'node:url';
import {inventory} from './r78-stage-pages-review.mjs';
import {TARGET,auditR82,verifyFrozenMigrations} from './r82-isolated-staging-preflight.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function auditR83(config){
 const expected={
  '$schema':'./node_modules/wrangler/config-schema.json',name:TARGET.worker,account_id:TARGET.account,main:'./src/r83-private-worker.mjs',compatibility_date:'2026-09-26',workers_dev:false,preview_urls:false,
  vars:{ALARM_ENABLED:'false',R75_PREVIEW_READ_ONLY:'true',R75_ZPP_REVIEW:'true',R83_PHASE:'closed_read_only',R83_EXPECTED_HOST:''},
  assets:{directory:'./.r83-assets',binding:'ASSETS',run_worker_first:true},
  d1_databases:[{binding:'DB',database_name:TARGET.database,database_id:TARGET.uuid,migrations_dir:'migrations'}]};
 if(!isDeepStrictEqual(config,expected))throw Error('R83 closed-only config mismatch');
}
export async function prepareR83(root,stage=false){
 root=await realpath(root);
 const readJson=async p=>JSON.parse(await readFile(resolve(root,p),'utf8'));
 const [config,r82,prod,legacy]=await Promise.all(['wrangler.r83-closed.jsonc','wrangler.r82-staging.jsonc','wrangler.jsonc','wrangler.staging.jsonc'].map(readJson));
 auditR83(config);
 if(auditR82(r82,prod,legacy).issues.length)throw Error('R82 isolation mismatch');
 await verifyFrozenMigrations(root);
 if((await readdir(root)).some(n=>/^\.(?:env|dev\.vars)(?:\.|$)/.test(n)))throw Error('local environment files forbidden');
 const paths=inventory(await readFile(resolve(root,'.github/workflows/sync-pages-runtime.yml'),'utf8'));
 const assets=[];
 for(const p of paths){
  const src=resolve(root,p);const st=await lstat(src);const real=await realpath(src);
  if(!st.isFile()||st.isSymbolicLink()||real!==src||!real.startsWith(root+sep))throw Error('unsafe asset path');
  const bytes=await readFile(src);assets.push({path:p,sha256:digest(bytes),size:bytes.length});
 }
 if(stage){
  const out=resolve(root,'.r83-assets');
  await mkdir(out); // fails if exists; no replacement
  for(const a of assets){const dest=resolve(out,a.path);await mkdir(dirname(dest),{recursive:true});await copyFile(resolve(root,a.path),dest);if(digest(await readFile(dest))!==a.sha256)throw Error('asset mismatch');}
  await writeFile(resolve(out,'.assetsignore'),'_headers\n',{flag:'wx'});
 }
 return {status:'CLOSED_BOOTSTRAP_PREFLIGHT_PASS',assets:assets.length,staged:stage,remoteDeployed:false,providerTests:'NOT TESTED',productionTouched:false};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 try{const a=process.argv.slice(2);if(a.length>1||(a.length&&a[0]!=='--stage'))throw Error('unsupported args');console.log(JSON.stringify(await prepareR83('.',a.length===1)));}catch(e){console.error('R83 HOLD:',e.message);process.exitCode=1;}
}
