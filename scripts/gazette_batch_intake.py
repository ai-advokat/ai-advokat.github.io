#!/usr/bin/env python3
"""Local, bounded intake for the complete 1944–2017 Gazette metadata index.
No network or DB writes. Never export PDF text or assume publication rights.
Input original PDFs obtained through lawful access; coverage ledger distinguishes missing,
ambiguous, received candidate and readable/OCR-pending. A matching cover is not legal approval.
"""
import argparse, datetime, hashlib, json, re, subprocess, tempfile, unicodedata
from collections import defaultdict
from pathlib import Path
import fitz
from gazette_open_data_backfill import EXPECTED_SHA256, read_rows, canonicalize

MONTHS={}
for i,aliases in enumerate((('јануари','јануар','januar'),('февруари','фебруар','februar'),('март','mart'),('април','april'),('мај','maj'),('јуни','јун','jun'),('јули','јул','jul'),('август','avgust','august'),('септември','септембар','septembar'),('октомври','октобар','oktobar'),('ноември','новембар','novembar'),('декември','децембар','decembar')),1):
 for m in aliases:MONTHS[m]=i
DATE_REGEX=re.compile(r'(?<!\d)(\d{1,2})\s+('+'|'.join(sorted(MONTHS,key=len,reverse=True))+r')\s+(\d{4})(?!\d)',re.I)
NUMERIC_DATE=re.compile(r'(?<!\d)(\d{1,2})[.\-/](\d{1,2})[.\-/](\d{4})(?!\d)')
NUMBER_REGEX=re.compile(r'(?<!\w)(?:број|бр\.?|broj|br\.?)\s*[:.]?\s*([0-9]{1,4})(?!\d)',re.I)

def sha_path(p):
 h=hashlib.sha256()
 with p.open('rb') as f:
  for b in iter(lambda:f.read(1024*1024),b''):h.update(b)
 return h.hexdigest()
def clean(t):return ' '.join(unicodedata.normalize('NFKC',t).casefold().split())
def header_identity(text):
 # The initial cover/header only. The raw page text is never exported.
 t=clean(text)[:1200]; numbers={str(int(x)) for x in NUMBER_REGEX.findall(t)}; dates=set()
 for day,month,year in DATE_REGEX.findall(t):
  try:dates.add(datetime.date(int(year),MONTHS[month.casefold()],int(day)).isoformat())
  except ValueError:pass
 for day,month,year in NUMERIC_DATE.findall(t):
  try:dates.add(datetime.date(int(year),int(month),int(day)).isoformat())
  except ValueError:pass
 return numbers,dates

def match_header(text,by_pair):
 numbers,dates=header_identity(text); candidates=[]
 for n in sorted(numbers):
  for d in sorted(dates):candidates.extend(by_pair.get((n,d),[]))
 if len(candidates)==1:return candidates[0], 'unique_catalogue_candidate'
 # Type must be explicit if number/date alone are ambiguous. Do not guess historical names.
 t=clean(text); typed=[r for r in candidates if clean(r['publication_type']) in t]
 if len(typed)==1:return typed[0], 'explicit_type_catalogue_candidate'
 return None,'ambiguous' if candidates else 'no_catalogue_match'

def read_pdf(path,by_pair,ocr=False,tessdata=None):
 if path.stat().st_size>150*1024*1024:return {'status':'size_limit','sha256':None}
 sha=sha_path(path)
 try:
  with path.open('rb') as f:
   if f.read(5)!=b'%PDF-':return {'status':'not_pdf','sha256':sha}
  with fitz.open(path) as doc:
   if doc.needs_pass:return {'status':'password_required','sha256':sha}
   if not 1<=len(doc)<=1500:return {'status':'page_limit','sha256':sha}
   # Only inspect the text layer for the cover; scan all pages for non-content readability counts.
   cover=doc[0]; first=cover.get_text('text',clip=fitz.Rect(0,0,cover.rect.width,cover.rect.height*0.38),sort=True); row,method=match_header(first,by_pair); header_ocr=False
   copy_restricted= bool(doc.is_encrypted or (doc.permissions & fitz.PDF_PERM_COPY)==0)
   if row is None and method=='no_catalogue_match' and ocr and not copy_restricted:
    with tempfile.TemporaryDirectory() as tmp:
     img=Path(tmp)/'cover.png';cover.get_pixmap(matrix=fitz.Matrix(2.5,2.5),clip=fitz.Rect(0,0,cover.rect.width,cover.rect.height*0.38),alpha=False).save(img)
     args=['tesseract',str(img),'stdout','-l','mkd']+(['--tessdata-dir',str(tessdata)] if tessdata else [])
     proc=subprocess.run(args,capture_output=True,check=True,timeout=90);row,method=match_header(proc.stdout.decode('utf-8','replace'),by_pair);header_ocr=True
   readable=0
   for page in doc:
    current=page.get_text('text');readable+=int(sum(c.isalpha() for c in current)>=10);del current
   result={'status':'header_match_pending_review' if row else method,'sha256':sha,'pdf_pages':len(doc),'native_readable_pages':readable,'ocr_or_review_needed_pages':len(doc)-readable,'cover_extraction':'ocr_pending_review' if header_ocr else 'native_text','copy_restricted':copy_restricted,'identity_method':method,'pdf_redistribution_authorized':False,'fulltext_coverage_verified':False,'current_law_eligible':False,'runtime_eligible':False}
   if row:result['identity']={k:row[k] for k in ('issue_number','issue_date','publication_type','scope')}
   return result
 except (RuntimeError,ValueError,subprocess.SubprocessError,OSError) as e:return {'status':'unreadable_or_ocr_unavailable','sha256':sha,'error_category':type(e).__name__}

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--index',type=Path,required=True);p.add_argument('--pdf',type=Path,action='append',default=[]);p.add_argument('--folder',type=Path);p.add_argument('--recursive',action='store_true');p.add_argument('--batch-offset',type=int,default=0);p.add_argument('--additional-registry',type=Path);p.add_argument('--previous-ledger',type=Path);p.add_argument('--ocr',action='store_true');p.add_argument('--tessdata',type=Path);p.add_argument('--max-files',type=int,default=250);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
 if sha_path(a.index)!=EXPECTED_SHA256:p.error('Unverified XLSX snapshot hash')
 rows=[{**r,'scope':'historical_1944_2017'} for r in canonicalize(read_rows(a.index))]
 supplement=[]
 if a.additional_registry:
  for x in json.loads(a.additional_registry.read_text()):
   # Operator-supplied later registry identity is distinct from the validated historic snapshot.
   if not re.fullmatch(r'\d{1,4}',str(x['issue_number'])) or not 2018<=datetime.date.fromisoformat(x['issue_date']).year<=2100:p.error('Invalid supplemental record')
   supplement.append({**x,'scope':'supplemental_registry_pending_review'})
 by_pair=defaultdict(list)
 for x in rows+supplement:by_pair[(str(x['issue_number']),x['issue_date'])].append(x)
 paths=set(p.resolve() for p in a.pdf)
 if a.folder:
  it=a.folder.rglob('*') if a.recursive else a.folder.iterdir()
  paths.update(f.resolve() for f in it if f.is_file() and f.suffix.lower()=='.pdf')
 if not 1<=a.max_files<=10000 or not 0<=a.batch_offset<=len(paths):p.error('Invalid file bound or offset')
 ordered=sorted(paths,key=str);pathlist_sha=hashlib.sha256('\n'.join(map(str,ordered)).encode()).hexdigest()
 selected=ordered[a.batch_offset:a.batch_offset+a.max_files]
 next_offset=a.batch_offset+len(selected) if a.batch_offset+len(selected)<len(ordered) else None
 known={};unmatched=[];duplicates=0
 if a.previous_ledger:
  prev=json.loads(a.previous_ledger.read_text());assert prev['metadata_sha256']==EXPECTED_SHA256
  if a.batch_offset and prev.get('batch',{}).get('pathlist_sha256')!=pathlist_sha:p.error('Input folder changed between batches; restart at offset 0 using the existing ledger')
  for x in prev['files']:
   if x.get('sha256'):known[x['sha256']]=x
   else:unmatched.append(x)
 elif a.batch_offset:p.error('Resume at nonzero offset requires the previous ledger')
 for path in selected:
  r=read_pdf(path,by_pair,a.ocr,a.tessdata);r['local_filename']=path.name
  if r.get('sha256') and r['sha256'] in known:duplicates+=1;continue
  if r.get('sha256'):known[r['sha256']]=r
  else:unmatched.append(r)
 matches=defaultdict(list)
 for r in known.values():
  if 'identity' in r:
   x=r['identity'];matches[(x['scope'],x['publication_type'],str(x['issue_number']),x['issue_date'])].append(r)
 ledger=[]
 for x in rows+supplement:
  rs=matches.get((x['scope'],x['publication_type'],str(x['issue_number']),x['issue_date']),[])
  ledger.append({'scope':x['scope'],'publication_type':x['publication_type'],'issue_number':str(x['issue_number']),'issue_date':x['issue_date'],'status':'received_candidate' if len(rs)==1 else 'conflicting_binaries_review' if len(rs)>1 else 'missing_original_pdf','candidate_hashes':[r['sha256'] for r in rs],'runtime_eligible':False})
 h=[x for x in ledger if x['scope']=='historical_1944_2017'];s=[x for x in ledger if x['scope']!='historical_1944_2017'];summary={'historical_total':len(h),'historical_received_candidates':sum(x['status']=='received_candidate' for x in h),'historical_missing':sum(x['status']=='missing_original_pdf' for x in h),'historical_conflicts':sum(x['status']=='conflicting_binaries_review' for x in h),'supplemental_candidates':sum(x['status']=='received_candidate' for x in s),'duplicate_files_skipped':duplicates,'files_without_identity':sum('identity' not in x for x in known.values())+len(unmatched),'remote_writes':False,'public_text_release':False,'legal_authority_approved':0}
 a.output.write_text(json.dumps({'status':'PRIVATE_HOLD','metadata_sha256':EXPECTED_SHA256,'summary':summary,'batch':{'pathlist_sha256':pathlist_sha,'input_pdf_count':len(ordered),'offset':a.batch_offset,'processed_count':len(selected),'next_offset':next_offset},'files':list(known.values())+unmatched,'coverage':ledger},ensure_ascii=False,indent=2)+'\n',encoding='utf-8');print(json.dumps(summary,ensure_ascii=False))
if __name__=='__main__':main()
