// Ingest readiness only: no DB operation or legal promotion.
import {createHash} from 'node:crypto';
import {readFileSync,statSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import {ZPP_ANCHORS} from './review-zpp-handoff.mjs';
const editions=['7/2011','124/2015','151/2026'];
export function checkZppBytes(edition,bytes){
 const expected=ZPP_ANCHORS.find(x=>x.edition===edition)?.pdf_sha256??null;
 const valid=Buffer.isBuffer(bytes)&&bytes.length>=100&&bytes.length<=60*1024*1024&&bytes.subarray(0,5).toString()==='%PDF-'&&bytes.subarray(-4096).includes(Buffer.from('%%EOF'));
 const observed=valid?createHash('sha256').update(bytes).digest('hex'):null;
 return {edition,status:!valid?'INVALID_OR_MISSING_PDF':!expected?'NO_INDEPENDENT_REFERENCE_DIGEST':expected===observed?'MATCHES_REFERENCE_BYTES_ONLY':'DIGEST_MISMATCH',
   expected,observed,legalApplicability:'NOT_VERIFIED',importAuthorized:false};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 const files=process.argv.slice(2);
 if(files.length!==3){console.error('Usage: node scripts/r77-check-zpp-source-bytes.mjs <7-2011.pdf> <124-2015.pdf> <151-2026.pdf>');process.exitCode=2;}
 else{
 const checks=editions.map((e,i)=>{let bytes=null;try{if(statSync(files[i]).size<=60*1024*1024)bytes=readFileSync(files[i]);}catch{}return checkZppBytes(e,bytes);});
 console.log(JSON.stringify({status:'HOLD',checks,legalReviewRequired:true,importAuthorized:false},null,2));process.exitCode=1;
 }
}
