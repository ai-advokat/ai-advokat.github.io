#!/usr/bin/env python3
"""R92 private, resumable Gazette intake and incremental catalogue.

No production DB, no AI calls, no public full text. Only approved bounded
downloads from actually observed official URLs; no fabricated IDs.
"""
import argparse, collections, datetime as dt, hashlib, json, os, re, sqlite3, tempfile
from html.parser import HTMLParser
from pathlib import Path
from urllib.parse import urljoin, urlsplit
from gazette_discover import load_catalog, normal_url, PublicFetcher, StopNetwork, ARCHIVE

MONTHS={x:i for i,x in enumerate(('јануари','февруари','март','април','мај','јуни','јули','август','септември','октомври','ноември','декември'),1)}
LABEL=re.compile(r'^(СЛУЖБЕН\s+(?:ВЕСНИК|ЛИСТ)\s+НА\s+[А-ЯЀ-ӿ ]+?)\s+(\d{1,4})$',re.I)
OFFICIAL="https://slvesnik.com.mk/besplaten-pristap-do-izdanija.nspx"
TYPE_2026="СЛУЖБЕН ВЕСНИК НА РСМ"
def sha(b):return hashlib.sha256(b).hexdigest()
def j(x):return json.dumps(x,ensure_ascii=False,sort_keys=True,separators=(',',':'))
def iso(x):
 try:return dt.date.fromisoformat(x).isoformat()==x
 except (ValueError,TypeError):return False
def issue_key(typ,year,num,date=None):
 return "historic|"+typ+"|"+str(num)+"|"+date if year<=2017 else "supplemental|"+str(year)+"|"+typ+"|"+str(num)
def normalize_label(v):
 m=LABEL.fullmatch(' '.join(v.strip().split()))
 if not m:return None
 return (' '.join(m[1].upper().split()),str(int(m[2])))
def parse_text_snapshot(text,year):
 """Only actual displayed labels, explicit operator-selected year and month. No exact dates."""
 if not 1944<=year<=dt.date.today().year:raise ValueError('Invalid selected year')
 month=None;out={};year_options=[]
 for line in text.splitlines():
  line=' '.join(line.strip().split())
  if re.fullmatch(r'(?:(?:19|20)\d{2}\s+){2,}(?:19|20)\d{2}',line):
   year_options=[int(x) for x in line.split()]
  if line.casefold() in MONTHS:month=MONTHS[line.casefold()];continue
  entry=normalize_label(line)
  if entry and month:
   typ,num=entry;k=(typ,num)
   if k in out and out[k]['issue_month']!=month:raise ValueError('Conflicting month in snapshot')
   out[k]={'publication_type':typ,'issue_number':num,'year':year,'issue_month':month,'issue_date':None,'source_status':'OPERATOR_COPIED_PUBLIC_LISTING','pdf_url':None,'detail_url':None}
 if not out:raise ValueError('No month-scoped labels')
 if year_options and year not in year_options:raise ValueError('Selected year absent from provided navigation')
 nums=sorted({int(x['issue_number']) for x in out.values()})
 return {'schema':'aiadvokat-gazette-listing-r92/v1','source_url':OFFICIAL,'year':year,'navigation_years':year_options,'source_status':'OPERATOR_COPIED_PUBLIC_LISTING_NOT_LIVE_VERIFIED','observed_count':len(out),'observed_max_number':max(nums),'numeric_gaps':sorted(set(range(1,max(nums)+1))-set(nums)),'completeness_verified':False,'exact_dates_verified':False,'rows':sorted(out.values(),key=lambda x:(int(x['issue_number']),x['publication_type']))}
def detail_url(raw):
 try:
  p=urlsplit(raw)
  if p.scheme=='https' and p.netloc.lower() in {'slvesnik.com.mk','www.slvesnik.com.mk'} and p.path.lower()=='/arhivirani-izdanija.nspx' and re.fullmatch(r'issue=[1-9]\d{0,8}',p.query) and not p.fragment:return raw
 except (TypeError,ValueError):pass
 return None
class ArchiveHTML(HTMLParser):
 def __init__(self):
  super().__init__();self.active=None;self.links=[];self.skip=0
 def handle_starttag(self,tag,attrs):
  if tag in ('script','style'):self.skip+=1;return
  if tag=='a' and not self.skip:self.active={'href':dict(attrs).get('href',''),'label':[]}
 def handle_data(self,data):
  if self.active and not self.skip:self.active['label'].append(data)
 def handle_endtag(self,tag):
  if tag in ('script','style'):self.skip=max(0,self.skip-1);return
  if tag=='a' and self.active:
   label=normalize_label(' '.join(self.active['label']));url=urljoin(OFFICIAL,self.active['href'])
   direct=normal_url(url,'pdf');detail=detail_url(url)
   if label and (direct or detail):self.links.append({'publication_type':label[0],'issue_number':label[1],'pdf_url':direct,'detail_url':detail})
   self.active=None
def db_open(db):
 c=sqlite3.connect(db);c.row_factory=sqlite3.Row
 c.executescript("""
 PRAGMA foreign_keys=ON; PRAGMA journal_mode=WAL;
 CREATE TABLE IF NOT EXISTS issues(id TEXT PRIMARY KEY, publication_type TEXT NOT NULL, issue_number TEXT NOT NULL, year INTEGER NOT NULL, issue_month INTEGER, issue_date TEXT, metadata_status TEXT NOT NULL, month_conflict INTEGER NOT NULL DEFAULT 0, date_conflict INTEGER NOT NULL DEFAULT 0, complete_issue_verified INTEGER NOT NULL DEFAULT 0 CHECK(complete_issue_verified=0), legal_authority INTEGER NOT NULL DEFAULT 0 CHECK(legal_authority=0));
 CREATE INDEX IF NOT EXISTS issue_year_num ON issues(year,issue_number);
 CREATE TABLE IF NOT EXISTS listings(source_sha TEXT PRIMARY KEY, year INTEGER NOT NULL, count INTEGER NOT NULL, max_num INTEGER NOT NULL, metadata_status TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS links(url TEXT NOT NULL, kind TEXT NOT NULL, issue_id TEXT REFERENCES issues(id), evidence TEXT NOT NULL, verification_status TEXT NOT NULL, PRIMARY KEY(url,kind,issue_id));
 CREATE TABLE IF NOT EXISTS documents(sha TEXT PRIMARY KEY, issue_id TEXT REFERENCES issues(id), filename TEXT NOT NULL, page_count INTEGER, native_pages INTEGER, status TEXT NOT NULL, copy_restricted INTEGER NOT NULL, original_complete_verified INTEGER NOT NULL DEFAULT 0 CHECK(original_complete_verified=0));
 CREATE TABLE IF NOT EXISTS acts(act_id TEXT PRIMARY KEY, document_sha TEXT NOT NULL REFERENCES documents(sha), title TEXT NOT NULL, article_count INTEGER NOT NULL, evidence_status TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS locators(act_id TEXT NOT NULL REFERENCES acts(act_id), article INTEGER NOT NULL, page INTEGER NOT NULL, col INTEGER NOT NULL, PRIMARY KEY(act_id,article));
 CREATE TABLE IF NOT EXISTS events(event_id TEXT PRIMARY KEY, event_type TEXT NOT NULL, identity TEXT NOT NULL, evidence TEXT NOT NULL);
 CREATE TABLE IF NOT EXISTS meta(k TEXT PRIMARY KEY,v TEXT NOT NULL);
 """);return c
def event(c,kind,identity,evidence):
 payload=j(evidence);e=sha(j([kind,identity,payload]).encode())
 c.execute('INSERT OR IGNORE INTO events VALUES(?,?,?,?)',(e,kind,identity,payload))
def seed_historical(c,rows):
 for r in rows:
  typ,num,date=r['publication_type'],str(r['issue_number']),r['issue_date'];year=int(r['year'])
  c.execute('INSERT OR IGNORE INTO issues(id,publication_type,issue_number,year,issue_month,issue_date,metadata_status) VALUES(?,?,?,?,?,?,?)',(issue_key(typ,year,num,date),typ,num,year,int(date[5:7]),date,'PINNED_CC0_HISTORICAL'))
 c.commit()
def add_listing(c,snapshot,source_sha):
 year=snapshot['year'];updated=0
 same=c.execute('SELECT year FROM listings WHERE source_sha=?',(source_sha,)).fetchone()
 if same and same['year']!=year:raise ValueError('Same archive snapshot cannot establish a different year')
 if year<=2017:raise ValueError('Historical listings must reconcile to pinned catalogue, not supplement it')
 for row in snapshot['rows']:
  typ,num,month=row['publication_type'],row['issue_number'],row['issue_month'];k=issue_key(typ,year,num)
  current=c.execute('SELECT * FROM issues WHERE id=?',(k,)).fetchone()
  if not current:
   c.execute('INSERT INTO issues(id,publication_type,issue_number,year,issue_month,metadata_status) VALUES(?,?,?,?,?,?)',(k,typ,num,year,month,'OPERATOR_LISTING_UNVERIFIED'))
   event(c,'new_listing_label',k,{'month':month,'source_sha':source_sha});updated+=1
  elif current['issue_month'] is not None and current['issue_month']!=month:
   c.execute('UPDATE issues SET month_conflict=1 WHERE id=?',(k,));event(c,'listing_month_conflict',k,{'existing':current['issue_month'],'incoming':month,'source_sha':source_sha})
 c.execute('INSERT OR IGNORE INTO listings VALUES(?,?,?,?,?)',(source_sha,year,snapshot['observed_count'],snapshot['observed_max_number'],snapshot['source_status']))
 c.commit();return updated
def store_link(c,url,kind,issue_id,evidence,status):
 if kind=='pdf' and normal_url(url,'pdf')!=url:return False
 if kind=='detail' and detail_url(url)!=url:return False
 # Null identity is represented by a sentinel in evidence event, not a fake issue.
 if not issue_id:
  event(c,'unmapped_official_url',url,{'kind':kind,'evidence':evidence});return False
 if not c.execute('SELECT 1 FROM issues WHERE id=?',(issue_id,)).fetchone():return False
 c.execute('INSERT OR IGNORE INTO links VALUES(?,?,?,?,?)',(url,kind,issue_id,evidence,status));return True
def import_html(c,html,year):
 p=ArchiveHTML();p.feed(html);found=0
 for x in p.links:
  rows=c.execute('SELECT id FROM issues WHERE publication_type=? AND issue_number=? AND year=?',(x['publication_type'],x['issue_number'],year)).fetchall()
  if len(rows)!=1:continue
  for kind in ('pdf','detail'):
   url=x[kind+'_url']
   if url:found+=int(store_link(c,url,kind,rows[0]['id'],'operator_saved_public_html:'+sha(html.encode()),'LINK_OBSERVED_PENDING_PDF'))
 c.commit();return found
def import_discovery(c,ledger):
 for x in ledger.get('candidates',[]):
  url=normal_url(x.get('url'),'pdf')
  if not url:continue
  identities=x.get('catalogue_candidates',[])
  if len(identities)==1 and x.get('status') in ('preview_identity_pending_pdf','operator_listing_identity_pending_pdf'):
   typ,num,date=identities[0]
   if iso(date):
    k=issue_key(typ,int(date[:4]),str(num),date)
    if x.get('status')=='operator_listing_identity_pending_pdf':
     store_link(c,url,'pdf',k,'OPERATOR_MARKDOWN_LISTING:'+x['listing_sha256'],'LINK_OBSERVED_PENDING_PDF')
    else:store_link(c,url,'pdf',k,'R90_PUBLIC_SEARCH_PREVIEW','PREVIEW_MATCH_PENDING_PDF')
  else:event(c,'unmapped_official_url',url,{'kind':'pdf','evidence':'R90_PUBLIC_SEARCH_PREVIEW'})
 c.commit()
def import_supplemental_previews(c,observations):
 """New-year and post-2017 exact cover previews are candidates, not verified dates."""
 added=0
 for x in observations:
  url=normal_url(x.get('url'),'pdf');date=x.get('cover_issue_date');typ=x.get('cover_publication_type');num=str(x.get('cover_issue_number',''))
  if not url or not iso(date) or not re.fullmatch(r'[0-9]{1,4}',num) or not 2018<=int(date[:4])<=dt.date.today().year or typ not in ('СЛУЖБЕН ВЕСНИК НА РМ','СЛУЖБЕН ВЕСНИК НА РСМ') or x.get('evidence_kind')!='EXPLICIT_OFFICIAL_PDF_COVER_PREVIEW':continue
  num=str(int(num));year=int(date[:4]);month=int(date[5:7]);k=issue_key(typ,year,num)
  row=c.execute('SELECT * FROM issues WHERE id=?',(k,)).fetchone()
  if not row:
   c.execute('INSERT INTO issues(id,publication_type,issue_number,year,issue_month,issue_date,metadata_status) VALUES(?,?,?,?,?,?,?)',(k,typ,num,year,month,date,'PUBLIC_COVER_PREVIEW_PENDING_ORIGINAL'));event(c,'new_supplemental_preview',k,{'url':url,'preview_date':date});added+=1
  elif (row['issue_date'] is not None and row['issue_date']!=date) or (row['issue_month'] is not None and row['issue_month']!=month):
   c.execute('UPDATE issues SET date_conflict=1 WHERE id=?',(k,));event(c,'preview_date_conflict',k,{'url':url,'preview_date':date});continue
  # Existing listing date stays null until a source PDF is examined.
  store_link(c,url,'pdf',k,'EXPLICIT_OFFICIAL_PDF_COVER_PREVIEW','PREVIEW_MATCH_PENDING_PDF')
 c.commit();return added

def cover_scope(path,c):
 import fitz
 from gazette_batch_intake import header_identity,clean
 with fitz.open(path) as d:
  if d.needs_pass or not 1<=len(d)<=1500:return []
  p=d[0];text=p.get_text('text',clip=fitz.Rect(0,0,p.rect.width,p.rect.height*.38),sort=True)
 if not re.search(r'службен\s+(?:весник|лист)|(?<![.\w])(?:www\.)?slvesnik\.com\.mk(?![.\w])',clean(text),re.I):return []
 numbers,dates=header_identity(text);pairs=[]
 for n in numbers:
  for date in dates:
   year=int(date[:4])
   for row in c.execute('SELECT * FROM issues WHERE year=? AND issue_number=?',(year,n)):
    if row['issue_date'] and row['issue_date']!=date:continue
    if row['issue_month'] is not None and row['issue_month']!=int(date[5:7]):continue
    pairs.append((dict(row),date))
 return pairs
def import_pdf(c,path,objects,expected_issue=None,origin='OPERATOR_SUPPLIED',visual_attestation=None):
 if path.stat().st_size>150*1024*1024:return 'size_limit'
 b=path.read_bytes();digest=sha(b)
 old=c.execute('SELECT * FROM documents WHERE sha=?',(digest,)).fetchone()
 if old:
  # Ignore duplicate bytes unless incoming link purports to be a different issue.
  if expected_issue and old['issue_id']!=expected_issue:return 'identity_conflict'
  cached=objects/old['filename']
  if not cached.exists() or sha(cached.read_bytes())!=digest:
   return 'stored_object_mismatch'
  return 'duplicate_hash'
 if not b.startswith(b'%PDF-'):return 'not_pdf'
 # Read document metadata only to detect copying restrictions BEFORE any
 # text extraction. A protected source may be retained as exact bytes
 # after independently observed visual cover identity; no OCR/text extraction.
 try:
  import fitz
  with fitz.open(path) as doc:
   if doc.needs_pass or not 1<=len(doc)<=1500:return 'unreadable_pdf'
   restricted=bool(doc.is_encrypted or (doc.permissions & fitz.PDF_PERM_COPY)==0)
   pages=len(doc)
 except Exception:return 'unreadable_pdf'
 if restricted:
  a=visual_attestation
  if not isinstance(a,dict) or origin!='OPERATOR_SUPPLIED':return 'COPY_RESTRICTED_VISUAL_ATTESTATION_REQUIRED'
  if a.get('evidence_kind')!='VISUAL_COVER_INSPECTED_NO_TEXT_EXTRACTION' or a.get('sha256')!=digest or a.get('pages')!=pages or a.get('copy_restricted') is not True or a.get('authority_approved') is not False or a.get('redistribution_authorized') is not False:
   return 'COPY_RESTRICTED_ATTESTATION_MISMATCH'
  typ=a.get('publication_type');num=a.get('issue_number');date=a.get('issue_date')
  if not isinstance(typ,str) or not isinstance(num,str) or not iso(date):return 'COPY_RESTRICTED_ATTESTATION_MISMATCH'
  matches=c.execute('SELECT * FROM issues WHERE publication_type=? AND issue_number=? AND year=? AND issue_date=? AND month_conflict=0 AND date_conflict=0',(typ,num,int(date[:4]),date)).fetchall()
  if len(matches)!=1:return 'COPY_RESTRICTED_IDENTITY_HOLD'
  row=matches[0];k=row['id'];url=normal_url(a.get('source_url'),'pdf')
  if not url or not c.execute("SELECT 1 FROM links WHERE issue_id=? AND url=? AND kind='pdf'",(k,url)).fetchone():return 'COPY_RESTRICTED_IDENTITY_HOLD'
  if expected_issue and expected_issue!=k:return 'identity_conflict'
  other=c.execute('SELECT COUNT(*) FROM documents WHERE issue_id=?',(k,)).fetchone()[0]
  status='CONFLICTING_BINARY_HOLD' if other else 'PDF_COVER_MATCHED_PENDING_COMPLETENESS'
  objects.mkdir(parents=True,exist_ok=True);target=objects/(digest+'.pdf')
  if target.is_symlink() or target.exists() and sha(target.read_bytes())!=digest:return 'stored_object_mismatch'
  if not target.exists():
   with tempfile.NamedTemporaryFile(dir=objects,delete=False) as f:f.write(b);tmp=Path(f.name)
   os.replace(tmp,target)
  # NULL means NOT TESTED, never zero readable pages. No text extracted.
  c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(digest,k,target.name,pages,None,status,1))
  if other:c.execute("UPDATE documents SET status='CONFLICTING_BINARY_HOLD' WHERE issue_id=?",(k,))
  event(c,'pdf_candidate_received',digest,{'issue_id':k,'status':status,'origin':origin,'evidence':'VISUAL_COVER_INSPECTED_NO_TEXT_EXTRACTION','native_pages_tested':False,'copy_restricted':True})
  c.commit();return status
 try:pairs=cover_scope(path,c)
 except Exception:return 'unreadable_pdf'
 if expected_issue and (len(pairs)!=1 or pairs[0][0]['id']!=expected_issue):
  event(c,'pdf_identity_conflict',digest,{'candidate_count':len(pairs),'expected_issue':expected_issue,'origin':origin});c.commit();return 'identity_conflict'
 if len(pairs)!=1:
  event(c,'pdf_identity_hold',digest,{'candidate_count':len(pairs),'expected_issue':expected_issue,'origin':origin});c.commit();return 'identity_hold'
 row,date=pairs[0];k=row['id']
 # R89 confirms exact spatial cover identity, native pages, copy restriction.
 # A known headline/date does not establish a complete issue.
 mapping={(row['issue_number'],date):[{**row,'issue_date':date,'scope':'historical_1944_2017' if row['year']<=2017 else 'supplemental_registry_pending_review'}]}
 from gazette_batch_intake import read_pdf
 result=read_pdf(path,mapping)
 if result.get('status')!='header_match_pending_review' or result.get('sha256')!=digest:return 'identity_hold'
 if row['issue_date'] and row['issue_date']!=date:
  c.execute('UPDATE issues SET date_conflict=1 WHERE id=?',(k,));c.commit();return 'date_conflict'
 other=c.execute('SELECT COUNT(*) FROM documents WHERE issue_id=?',(k,)).fetchone()[0]
 status='CONFLICTING_BINARY_HOLD' if other else 'PDF_COVER_MATCHED_PENDING_COMPLETENESS'
 objects.mkdir(parents=True,exist_ok=True);target=objects/(digest+'.pdf')
 if target.exists() and sha(target.read_bytes())!=digest:raise ValueError('Object checksum mismatch')
 if not target.exists():
  with tempfile.NamedTemporaryFile(dir=objects,delete=False) as f:f.write(b);tmp=Path(f.name)
  os.replace(tmp,target)
 c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(digest,k,target.name,result['pdf_pages'],result['native_readable_pages'],status,int(result['copy_restricted'])))
 if other:c.execute("UPDATE documents SET status='CONFLICTING_BINARY_HOLD' WHERE issue_id=?",(k,))
 if row['issue_date'] is None:c.execute('UPDATE issues SET issue_date=?,metadata_status=? WHERE id=?',(date,'PDF_COVER_DATE_PENDING_REVIEW',k))
 event(c,'pdf_candidate_received',digest,{'issue_id':k,'status':status,'origin':origin})
 c.commit();return status
def import_bridge(c,m):
 if m.get('schema')!='aiadvokat-gazette-consolidator-bridge-r91/v1' or m.get('review_status')!='PRIVATE_HOLD' or m.get('governance',{}).get('publishable') is not False:raise ValueError('Not a private evidence manifest')
 # The exact R91 manifest is pinned, not an arbitrary self-declared legal package.
 raw=json.dumps(m,ensure_ascii=False,indent=2)+'\n'
 if sha(raw.encode())!='34835d5e53dbb1626e6c159f7de1aba3c2d6265cb8c18753496f7ef4e72aa951':raise ValueError('Wrong pinned manifest')
 sources={s['source_id']:s for s in m['sources']}
 for a in m['acts']:
  s=sources[a['source_id']];digest=s['source_sha256']
  d=c.execute('SELECT * FROM documents WHERE sha=?',(digest,)).fetchone()
  if not d or d['copy_restricted'] or d['status']!='PDF_COVER_MATCHED_PENDING_COMPLETENESS':continue
  c.execute('INSERT OR IGNORE INTO acts VALUES(?,?,?,?,?)',(a['act_id'],digest,a['title'],a['article_count'],'HEADING_LOCATORS_ONLY_PRIVATE_HOLD'))
  for l in a['article_locators']:c.execute('INSERT OR IGNORE INTO locators VALUES(?,?,?,?)',(a['act_id'],l['article'],l['pdf_page'],l['column']))
 c.commit()
def download_batch(c,objects,policy,limit=2):
 # No network until an operator has documentary permission for batch retrieval.
 if not policy or policy.get('allow_private_batch_download') is not True or not isinstance(policy.get('approval_reference'),str) or not policy['approval_reference'].strip() or not iso(policy.get('review_date')):return {'status':'HOLD_ACCESS_TERMS_NOT_VERIFIED','downloads':0,'requests':0}
 lo,hi=policy.get('year_min'),policy.get('year_max')
 if not isinstance(lo,int) or not isinstance(hi,int) or not 1944<=lo<=hi<=dt.date.today().year:raise ValueError('Invalid approved year scope')
 f=PublicFetcher(max_requests=min(8,limit*2+2));new=0
 rows=c.execute("SELECT l.*,i.year FROM links l JOIN issues i ON i.id=l.issue_id WHERE l.kind='pdf' AND i.year BETWEEN ? AND ? AND i.month_conflict=0 AND i.date_conflict=0 AND NOT EXISTS (SELECT 1 FROM documents d WHERE d.issue_id=i.id) AND (SELECT COUNT(DISTINCT x.issue_id) FROM links x WHERE x.kind='pdf' AND x.url=l.url)=1 AND l.verification_status IN ('LINK_OBSERVED_PENDING_PDF','PREVIEW_MATCH_PENDING_PDF') ORDER BY i.year DESC,CAST(i.issue_number AS INTEGER) DESC LIMIT ?",(lo,hi,limit)).fetchall()
 for row in rows:
  try:body=f.fetch(row['url'],'pdf')
  except StopNetwork as e:return {'status':str(e),'downloads':new,'requests':f.requests}
  with tempfile.TemporaryDirectory() as t:
   p=Path(t)/'candidate.pdf';p.write_bytes(body)
   status=import_pdf(c,p,objects,row['issue_id'],'AUTHORIZED_PUBLIC_DOWNLOAD')
  if status=='PDF_COVER_MATCHED_PENDING_COMPLETENESS':new+=1
  c.execute('UPDATE links SET verification_status=? WHERE url=? AND kind=? AND issue_id=?',(status,row['url'],row['kind'],row['issue_id']));c.commit()
 return {'status':'BOUNDED_BATCH_COMPLETE','downloads':new,'requests':f.requests}
def summarize(c):
 years=[]
 for year in range(1944,max(2027,dt.date.today().year)+1):
  n=c.execute('SELECT COUNT(*) FROM issues WHERE year=?',(year,)).fetchone()[0]
  pdfs=c.execute('SELECT COUNT(DISTINCT d.issue_id) FROM documents d JOIN issues i ON i.id=d.issue_id WHERE i.year=?',(year,)).fetchone()[0]
  years.append({'year':year,'catalogue_records':n,'pdf_candidates':pdfs,'coverage_state':'PINNED_METADATA' if year<=2017 else 'OBSERVED_NOT_COMPLETE' if n else 'CATALOGUE_NOT_OBTAINED','complete_issue_verified':0})
 h=sum(x['catalogue_records'] for x in years if x['year']<=2017);p=sum(x['catalogue_records'] for x in years if x['year']>2017)
 return {'status':'PRIVATE_HOLD','historical_metadata':h,'supplemental_metadata':p,'historical_pdf_candidates':sum(x['pdf_candidates'] for x in years if x['year']<=2017),'supplemental_pdf_candidates':sum(x['pdf_candidates'] for x in years if x['year']>2017),'complete_issue_verified':0,'mapped_pdf_urls':c.execute("SELECT COUNT(DISTINCT url) FROM links WHERE kind='pdf'").fetchone()[0],'unmapped_url_candidates':c.execute("SELECT COUNT(DISTINCT identity) FROM events WHERE event_type='unmapped_official_url'").fetchone()[0],'source_locators':c.execute('SELECT COUNT(*) FROM locators').fetchone()[0],'acts':c.execute('SELECT COUNT(*) FROM acts').fetchone()[0],'legal_authority_approved':0,'production_changed':False,'years':years}
def atomic_json(p,value):
 p.parent.mkdir(parents=True,exist_ok=True);tmp=p.with_suffix(p.suffix+'.tmp');tmp.write_text(json.dumps(value,ensure_ascii=False,indent=2)+'\n',encoding='utf8');tmp.replace(p)
def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--index',type=Path,required=True);p.add_argument('--work-dir',type=Path,required=True);p.add_argument('--archive-text',type=Path);p.add_argument('--archive-year',type=int);p.add_argument('--archive-html',type=Path);p.add_argument('--discovery',type=Path);p.add_argument('--supplemental-previews',type=Path);p.add_argument('--pdf',type=Path,action='append',default=[]);p.add_argument('--bridge',type=Path);p.add_argument('--download-policy',type=Path);p.add_argument('--download-limit',type=int,default=2);p.add_argument('--download',action='store_true');p.add_argument('--snapshot-output',type=Path);a=p.parse_args()
 root=Path(__file__).resolve().parents[1];work=a.work_dir.resolve()
 if work==root or root in work.parents:p.error('Private storage must be outside source checkout')
 if (a.archive_text or a.archive_html) and not a.archive_year:p.error('Operator-selected archive year is required')
 if not 1<=a.download_limit<=4:p.error('Bounded download limit 1–4')
 work.mkdir(parents=True,exist_ok=True);c=db_open(work/'archive.sqlite3')
 try:
  seed_historical(c,load_catalog(a.index));new=0
  if a.archive_text:
   b=a.archive_text.read_bytes();s=parse_text_snapshot(b.decode('utf8'),a.archive_year);s['source_sha256']=sha(b)
   new=add_listing(c,s,sha(b))
   if a.snapshot_output:atomic_json(a.snapshot_output,s)
  html_n=import_html(c,a.archive_html.read_text(encoding='utf8'),a.archive_year) if a.archive_html else 0
  if a.discovery:import_discovery(c,json.loads(a.discovery.read_text(encoding='utf8')))
  new_previews=import_supplemental_previews(c,json.loads(a.supplemental_previews.read_text(encoding='utf8'))) if a.supplemental_previews else 0
  imported=[import_pdf(c,file,work/'objects') for file in a.pdf]
  if a.bridge:import_bridge(c,json.loads(a.bridge.read_text(encoding='utf8')))
  network=download_batch(c,work/'objects',json.loads(a.download_policy.read_text(encoding='utf8')) if a.download_policy else None,a.download_limit) if a.download else {'status':'OFFLINE_NO_DOWNLOAD','downloads':0,'requests':0}
  report=summarize(c);report['run']={'new_labels':new,'new_supplemental_previews':new_previews,'observed_html_links':html_n,'local_pdf_statuses':imported,'network':network};atomic_json(work/'latest-report.json',report);print(j({k:v for k,v in report.items() if k!='years'}))
 finally:c.close()
if __name__=='__main__':main()
