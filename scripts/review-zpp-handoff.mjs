import {createHash} from 'node:crypto';
import {openSync,closeSync,fstatSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';

// The reference is intentionally edition-specific; a matching number is not a citation.
// These are document-extraction checks, not certified current-law assertions.
export const ZPP_ANCHORS=Object.freeze([
  {
    "edition": "7/2011",
    "number": "184",
    "page": 23,
    "pdf_sha256": "7ff032e450c7df7a8145af73563addf653e3a44c0d2e6380b38e0335f5a09f37",
    "body_sha256": "5d6e791c7e7321c8ef847a38cab163cd67b26cd8867508037baeb4d24dc068eb",
    "body_chars": 539,
    "reference_matches": true
  },
  {
    "edition": "7/2011",
    "number": "274",
    "page": 32,
    "pdf_sha256": "7ff032e450c7df7a8145af73563addf653e3a44c0d2e6380b38e0335f5a09f37",
    "body_sha256": "1b59af4c5c24711cf207171d594147006dca8f9a911e16be19d9957103726cfd",
    "body_chars": 1300,
    "reference_matches": true
  },
  {
    "edition": "7/2011",
    "number": "322",
    "page": 38,
    "pdf_sha256": "7ff032e450c7df7a8145af73563addf653e3a44c0d2e6380b38e0335f5a09f37",
    "body_sha256": "b3c99e3ebc92984418947102128d8e5da0419bc033b0661460073004d7c8e9aa",
    "body_chars": 527,
    "reference_matches": true
  },
  {
    "edition": "151/2026",
    "number": "183",
    "page": 47,
    "pdf_sha256": "8312c7b3a1c7d9f59d73d48ffddd820b1aa0774a7f5e4afb7515819d6be49553",
    "body_sha256": "4ad603ac4d1da52868ee62979424acd6f0625af6da53de93b1fbf298e44aa989",
    "body_chars": 678,
    "reference_matches": null
  },
  {
    "edition": "151/2026",
    "number": "284",
    "page": 69,
    "pdf_sha256": "8312c7b3a1c7d9f59d73d48ffddd820b1aa0774a7f5e4afb7515819d6be49553",
    "body_sha256": "6a503bf701c66df40067c72183fcbf5b49e635525b44c5c8932591ee88bbdb9d",
    "body_chars": 1433,
    "reference_matches": null
  },
  {
    "edition": "151/2026",
    "number": "342",
    "page": 85,
    "pdf_sha256": "8312c7b3a1c7d9f59d73d48ffddd820b1aa0774a7f5e4afb7515819d6be49553",
    "body_sha256": "5e8785ff42edf28707f1cd5ab7dc15d902c5b87a222a3ead254b9f971c6933b8",
    "body_chars": 523,
    "reference_matches": null
  }
].map(x=>Object.freeze(x)));
const editionSet=new Set(['7/2011','151/2026']);
const MAX_BYTES=12*1024*1024;
const MAX_ROWS=2000;
const MAX_TEXT=25000;
export function normaliseForComparison(text){
  return typeof text==='string'&&text.length<=MAX_TEXT
    ? text.normalize('NFC').replace(/[\p{White_Space}\ufeff]+/gu,' ').trim()
    : null;
}
export const bodyDigest=text=>createHash('sha256').update(text,'utf8').digest('hex');

export function reviewZppRecords(records,edition,anchors=ZPP_ANCHORS){
  const base={edition:editionSet.has(edition)?edition:null,legalApplicability:'NOT_VERIFIED',importAuthorised:false,publishable:false};
  if(!editionSet.has(edition)||!Array.isArray(records)||records.length>MAX_ROWS){
    return {...base,status:'HOLD',reasons:['INVALID_INPUT'],checks:[]};
  }
  const checks=anchors.filter(x=>x.edition===edition).map(expected=>{
    const options=records.filter(x=>x&&String(x.number)===expected.number);
    const reasons=[];
    if(options.length!==1)reasons.push(options.length?'DUPLICATE_ARTICLE':'MISSING_ARTICLE');
    if(options.length===1){
      const r=options[0];
      const value=normaliseForComparison(r.body);
      if(!r.edition)reasons.push('SOURCE_EDITION_MISSING');
      else if(r.edition!==edition)reasons.push('WRONG_SOURCE_EDITION');
      if(r.editorialNumber!=null&&String(r.editorialNumber)!==expected.number)reasons.push('EDITORIAL_NUMBER_DIFFERS');
      if(!Number.isInteger(r.page))reasons.push('SOURCE_PAGE_MISSING');
      else if(r.page!==expected.page)reasons.push('WRONG_SOURCE_PAGE');
      if(typeof r.pdfSha256!=='string'||!r.pdfSha256)reasons.push('SOURCE_PDF_HASH_MISSING');
      else if(r.pdfSha256!==expected.pdf_sha256)reasons.push('SOURCE_PDF_HASH_MISMATCH');
      if(!value)reasons.push('ARTICLE_TEXT_MISSING_OR_TOO_LONG');
      else if(bodyDigest(value)!==expected.body_sha256)reasons.push('ARTICLE_TEXT_DIFFERS');
    }
    return {number:expected.number,expectedPage:expected.page,status:reasons.length?'HOLD':'MATCHES_REFERENCE',reasons};
  });
  if(!checks.length)return {...base,status:'HOLD',reasons:['REFERENCE_NOT_AVAILABLE'],checks};
  return {...base,status:checks.some(x=>x.status==='HOLD')?'HOLD':'MATCHES_REFERENCE_ONLY',checks};
}

// This mapper accepts the current LFCore export already in AI Advokat; it is not
// a specification for another producer. Unknown source metadata is never inferred.
export function mapExistingConsolidator(exported){
  const candidate=exported?.schema==='aiadvokat-consolidator-review-r01'?exported.candidate:exported;
  if(!Array.isArray(candidate?.articles)||candidate.articles.length>MAX_ROWS)return null;
  return candidate.articles.map(row=>({
    number:row?.originalNumber??row?.number,
    editorialNumber:row?.editorialNumber,
    // LFCore raw text is suitable for comparison only as a diagnostic. It does
    // not attest that every rendered paragraph has matching provenance.
    body:row?.raw,
    edition:null,page:null,pdfSha256:null
  }));
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
  let fd;
  try{
    const [file,edition]=process.argv.slice(2);
    if(!file||!editionSet.has(edition))throw Error('Usage: node scripts/review-zpp-handoff.mjs <existing-Consolidator-export.json> <7/2011|151/2026>');
    fd=openSync(file,'r');
    const st=fstatSync(fd);
    if(!st.isFile()||st.size>MAX_BYTES)throw Error('INPUT_NOT_A_BOUNDED_FILE');
    const value=JSON.parse(readFileSync(fd,'utf8'));
    const report=reviewZppRecords(mapExistingConsolidator(value),edition);
    console.log(JSON.stringify(report,null,2));
    if(report.status==='HOLD')process.exitCode=2;
  }catch(e){
    console.error(e instanceof SyntaxError?'INVALID_JSON':String(e.message).startsWith('Usage:')?e.message:'INPUT_UNAVAILABLE_OR_INVALID');
    process.exitCode=2;
  }finally{if(fd!==undefined)closeSync(fd);}
}
