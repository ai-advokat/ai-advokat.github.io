import {pathToFileURL} from 'node:url';
export const validReleaseSha=sha=>/^[0-9a-f]{40}$/.test(sha||'');
export async function verifyWorkerRelease({base,expectedSha,fetcher=fetch}){
  if(!validReleaseSha(expectedSha)) throw new Error('invalid_expected_release_sha');
  const url=new URL('/api/health',base);
  url.searchParams.set('release_probe',crypto.randomUUID());
  const r=await fetcher(url,{redirect:'error',headers:{'cache-control':'no-cache'},signal:AbortSignal.timeout(15000)});
  if(r.status!==200) throw new Error('worker_health_unavailable');
  const d=await r.json();
  if(d.ok!==true || d.releaseSha!==expectedSha || r.headers.get('x-ai-advokat-release')!==expectedSha)
    throw new Error('worker_release_identity_mismatch');
  return {expectedSha,observedSha:d.releaseSha,pass:true};
}
if(process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href){
  verifyWorkerRelease({base:process.argv[2],expectedSha:process.argv[3]})
    .then(r=>console.log(JSON.stringify(r))).catch(e=>{console.error(e.message);process.exitCode=1;});
}
