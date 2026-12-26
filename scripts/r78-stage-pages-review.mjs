// Local review delivery only. This script never publishes or writes a Git ref.
import {readFile,writeFile,mkdir,lstat,readdir,copyFile,realpath} from 'node:fs/promises';
import {resolve,join,relative,sep} from 'node:path';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {PUBLIC_ASSETS} from './verify-pages-release-parity.mjs';
const digest=b=>createHash('sha256').update(b).digest('hex');
export function inventory(workflow){
 const copy=workflow.match(/files=\(\s*\n([\s\S]*?)\n\s*\)/);
 const verify=workflow.match(/for f in (.+); do\n\s+main_blob=/);
 if(!copy||!verify)throw Error('missing_curated_inventory');
 const paths=copy[1].trim().split(/\s+/), checked=verify[1].trim().split(/\s+/);
 const safe=p=>/^[a-zA-Z0-9_.-]+(?:\/[a-zA-Z0-9_.-]+)*$/.test(p)&&p.split('/').every(s=>s!=='.'&&s!=='..');
 if(paths.length!==77||paths.some(p=>!safe(p))||new Set(paths).size!==paths.length||
    checked.length!==paths.length||[...paths].sort().join('\n')!==[...checked].sort().join('\n')||
    PUBLIC_ASSETS.some(([p])=>!paths.includes(p)))throw Error('curated_inventory_mismatch');
 return paths;
}
export async function stageReview({sourceRoot,outputDir,candidateSha}){
 if(!/^[a-f0-9]{40}$/.test(candidateSha||''))throw Error('invalid_candidate');
 const root=await realpath(sourceRoot), out=resolve(outputDir);
 if(out===root||out.startsWith(root+sep))throw Error('output_must_be_outside_source');
 // Exclusive destination: don't overwrite existing files or a symlink.
 const parent=await realpath(resolve(out,'..'));
 const target=join(parent,relative(resolve(out,'..'),out));
 if(target===root||target.startsWith(root+sep))throw Error('output_must_be_outside_source');
 const workflow=await readFile(join(root,'.github/workflows/sync-pages-runtime.yml'),'utf8');
 const paths=inventory(workflow);
 await mkdir(target,{recursive:false});
 const assets=[];
 for(const p of paths){
  const src=join(root,p), st=await lstat(src), real=await realpath(src);
  if(!st.isFile()||st.isSymbolicLink()||!real.startsWith(root+sep)||real!==src)throw Error('unsafe_source_path');
  const dest=join(target,p);
  await mkdir(resolve(dest,'..'),{recursive:true});
  const before=await readFile(src);
  await copyFile(src,dest);
  const after=await readFile(dest);
  if(!before.equals(after))throw Error('copy_mismatch');
  assets.push({path:p,sha256:digest(before),bytes:before.length});
 }
 // No production marker, no release assertion, no network.
 const manifest={schema:'aiadv-r78-pages-review/1',candidateSha,kind:'LOCAL_ONLY',authorized:false,
  productionTouched:false,productionMarkerWritten:false,assets,publicProbePaths:PUBLIC_ASSETS.map(([p])=>p)};
 await writeFile(join(target,'REVIEW_ONLY.json'),JSON.stringify(manifest,null,2)+'\n',{flag:'wx'});
 return manifest;
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 try{const m=await stageReview({sourceRoot:process.cwd(),outputDir:process.argv[3],candidateSha:process.argv[2]});
 console.log(JSON.stringify({status:'LOCAL_COPY_PASS',candidateSha:m.candidateSha,assets:m.assets.length,authorized:false}));
 }catch(e){console.error('HOLD:',e.message);process.exitCode=1;}
}
