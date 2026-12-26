// A prior digest recorded in R75 is a byte identity reference, not legal certification.
import {readFile,stat} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import {resolve} from 'node:path';
export const priorDigests=Object.freeze({
 '7/2011':'7ff032e450c7df7a8145af73563addf653e3a44c0d2e6380b38e0335f5a09f37',
 '124/2015':'c3073c69e7aead49be0926f1f05118b4fcf9909f595f5501a8ca627c71d12d2f',
 '151/2026':'8312c7b3a1c7d9f59d73d48ffddd820b1aa0774a7f5e4afb7515819d6be49553'
});
export function compareIntake(edition,bytes){
 const expected=Object.hasOwn(priorDigests,edition)?priorDigests[edition]:null;
 const plausible=Buffer.isBuffer(bytes)&&bytes.length>=100&&bytes.length<=60*1024*1024&&
  bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-4096).includes(Buffer.from('%%EOF'));
 const observed=plausible?createHash('sha256').update(bytes).digest('hex'):null;
 return {edition,expected,observed,reference:'R75_CONSOLIDATOR_INTAKE_REVIEW',
   status:!expected?'UNKNOWN_EDITION':!plausible?'INVALID_OR_MISSING_PDF':observed===expected?'MATCHES_RECORDED_BYTES_ONLY':'DIGEST_MISMATCH',
   legalReviewRequired:true,importAuthorized:false};
}
export async function inspectIntake(paths){
 const checks=[];
 for(const [i,edition] of Object.keys(priorDigests).entries()){
  let b=null;try{const s=await stat(paths[i]);if(s.isFile()&&s.size<=60*1024*1024)b=await readFile(paths[i]);}catch{}
  checks.push(compareIntake(edition,b));
 }
 return {status:'HOLD',byteIdentityAllMatch:checks.every(c=>c.status==='MATCHES_RECORDED_BYTES_ONLY'),checks,legalApplicability:'NOT_VERIFIED',importAuthorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(resolve(process.argv[1])).href){
 if(process.argv.length!==5){console.error('Usage: node scripts/r78-check-zpp-intake.mjs 7-2011.pdf 124-2015.pdf 151-2026.pdf');process.exitCode=2;}
 else{console.log(JSON.stringify(await inspectIntake(process.argv.slice(2)),null,2));process.exitCode=1;}
}
