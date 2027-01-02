#!/usr/bin/env python3
"""Four cooperating deterministic motors for AI Advokat. PRIVATE HOLD.

M1 discover/register, M2 acquire/deduplicate, M3 evidence/trace, M4 audit.
A SQLite lease, atomic checkpoint and chained history make runs resumable.
No fulltext, live D1, payments, legal approvals, or deployment.
"""
import argparse,datetime as dt,hashlib,json,os,sqlite3,tempfile,uuid
from pathlib import Path
from gazette_archive_pipeline import (db_open,seed_historical,add_listing,parse_text_snapshot,import_html,import_discovery,import_supplemental_previews,import_pdf,import_bridge,download_batch,summarize,atomic_json,load_catalog,sha,j,event)
from gazette_open_data_backfill import EXPECTED_SHA256

VERSION='R93'
GATES={'human_gate_required':True,'legal_authority_approved':0,'current_law_eligible':False,'production_changed':False,'publishable':False}
GENESIS='0'*64
MAX_LOCAL=8
MAX_AUDIT=64
MAX_AUDIT_BYTES=256*1024*1024
def now():return dt.datetime.now(dt.timezone.utc).isoformat(timespec='microseconds')
def count(c,sql,args=()):return int(c.execute(sql,args).fetchone()[0])
def digest_file(path):
 h=hashlib.sha256()
 with path.open('rb') as f:
  for block in iter(lambda:f.read(1024*1024),b''):h.update(block)
 return h.hexdigest()
def read_json(p):return json.loads(p.read_text(encoding='utf8'))
def mark_stage(work,run,stage,stages):
 atomic_json(work/'cycle-checkpoint.json',{'run_id':run,'stage':stage,'recorded_at':now(),'completed_motors':stages,'complete':False})

class Busy(Exception):pass
class IntegrityHold(Exception):pass
def lease_open(work):
 c=sqlite3.connect(work/'cycle-lease.sqlite3',timeout=0)
 try:
  c.execute('PRAGMA busy_timeout=0');c.execute('BEGIN EXCLUSIVE');return c
 except sqlite3.OperationalError as e:
  c.close()
  if 'locked' in str(e).lower() or 'busy' in str(e).lower():raise Busy('Another cycle owns the durable lease')
  raise
def control_open(work):
 c=sqlite3.connect(work/'cycle-control.sqlite3',timeout=0)
 c.row_factory=sqlite3.Row
 try:
  c.execute('PRAGMA busy_timeout=0')
  c.execute('CREATE TABLE IF NOT EXISTS history(sequence INTEGER PRIMARY KEY,run_id TEXT UNIQUE NOT NULL,prev_hash TEXT NOT NULL,event_hash TEXT NOT NULL,payload TEXT NOT NULL)')
  c.commit()
  c.execute('BEGIN EXCLUSIVE')
 except sqlite3.OperationalError as e:
  c.close()
  if 'locked' in str(e).lower() or 'busy' in str(e).lower():raise Busy('Another cycle owns the lease')
  raise
 return c
def verify_history(c):
 previous=GENESIS;seq=0
 for r in c.execute('SELECT * FROM history ORDER BY sequence'):
  if r['sequence']!=seq+1 or r['prev_hash']!=previous or sha((previous+'\n'+r['payload']).encode())!=r['event_hash']:raise IntegrityHold('Prior history hash-chain mismatch')
  data=json.loads(r['payload'])
  if data.get('run_id')!=r['run_id'] or any(data.get(k)!=v for k,v in GATES.items()):raise IntegrityHold('Prior history scope mismatch')
  previous=r['event_hash'];seq=r['sequence']
 return seq,previous
def append_history(c,report):
 seq,prev=verify_history(c);data=j(report);digest=sha((prev+'\n'+data).encode())
 c.execute('INSERT INTO history VALUES(?,?,?,?,?)',(seq+1,report['run_id'],prev,digest,data));return {'sequence':seq+1,'previous_sha256':prev,'event_sha256':digest}
def getmeta(c,k,default=None):
 r=c.execute('SELECT v FROM meta WHERE k=?',(k,)).fetchone();return r[0] if r else default
def setmeta(c,k,v):c.execute('INSERT OR REPLACE INTO meta VALUES(?,?)',(k,str(v)));c.commit()

def M1_discovery(c,args):
 before=count(c,'SELECT COUNT(*) FROM issues');links_before=count(c,'SELECT COUNT(*) FROM links');unmapped_before=count(c,"SELECT COUNT(DISTINCT identity) FROM events WHERE event_type='unmapped_official_url'")
 seed_historical(c,load_catalog(args.index))
 observations=0;html_count=0;new_preview=0;plan=[]
 if args.archive_text:
  raw=args.archive_text.read_bytes();s=parse_text_snapshot(raw.decode('utf8'),args.archive_year)
  observations=add_listing(c,s,sha(raw))
 if args.archive_html:html_count=import_html(c,args.archive_html.read_text(encoding='utf8'),args.archive_year)
 if args.discovery:
  d=read_json(args.discovery)
  if d.get('metadata_sha256')!=EXPECTED_SHA256 or d.get('status')!='PRIVATE_HOLD':raise IntegrityHold('Untrusted discovery ledger')
  import_discovery(c,d)
  # Only query IDs, never fetched personal notices or raw search snippets.
  plan=[x['id'] for x in d.get('next_queries',[])[:4] if isinstance(x.get('id'),str)]
 if args.supplemental_previews:new_preview=import_supplemental_previews(c,read_json(args.supplemental_previews))
 after=count(c,'SELECT COUNT(*) FROM issues')
 return {'motor':'M1_DISCOVERY','status':'PASS_LOCAL','catalogue_records':after,'new_catalogue_records':after-before,'new_listing_labels':observations,'new_supplemental_previews':new_preview,'observed_html_links':html_count,'new_mapped_links':count(c,'SELECT COUNT(*) FROM links')-links_before,'new_unmapped_url_candidates':count(c,"SELECT COUNT(DISTINCT identity) FROM events WHERE event_type='unmapped_official_url'")-unmapped_before,'unmapped_url_candidates':count(c,"SELECT COUNT(DISTINCT identity) FROM events WHERE event_type='unmapped_official_url'"),'next_query_ids':plan,'network_requests':0,'scope':'Imported actual evidence; external discovery runs through scheduled search.'}

def repair_if_exact(c,objects,source,path_hash):
 """Restore a corrupt/missing internal object only from exact pre-existing known bytes.
 Preserve corrupted bytes in quarantine; never change the user-supplied file.
 """
 row=c.execute('SELECT * FROM documents WHERE sha=?',(path_hash,)).fetchone()
 if not row:return False
 t=objects/row['filename']
 if t.name!=path_hash+'.pdf' or t.is_symlink():return False
 if t.exists() and digest_file(t)==path_hash:return False
 if digest_file(source)!=path_hash:return False
 quarantine=objects.parent/'quarantine';quarantine.mkdir(exist_ok=True)
 objects.mkdir(exist_ok=True)
 if t.exists():
  old=digest_file(t);q=quarantine/(path_hash+'.corrupt-'+old+'.pdf')
  if q.exists() and digest_file(q)!=old:raise IntegrityHold('Quarantine checksum mismatch')
  if not q.exists():
   with tempfile.NamedTemporaryFile(dir=quarantine,delete=False) as f:
    with t.open('rb') as inp:
     while b:=inp.read(1024*1024):f.write(b)
    tmp=Path(f.name)
   if digest_file(tmp)!=old:raise IntegrityHold('Corrupt source changed during quarantine copy')
   os.replace(tmp,q)
 with tempfile.NamedTemporaryFile(dir=objects,delete=False) as f:
  with source.open('rb') as inp:
   while b:=inp.read(1024*1024):f.write(b)
  tmp=Path(f.name)
 if digest_file(tmp)!=path_hash:raise IntegrityHold('Repair source changed during copy')
 os.replace(tmp,t)
 issue_id=row['issue_id']
 conflict=count(c,'SELECT COUNT(*) FROM documents WHERE issue_id=?',(issue_id,))>1
 new='CONFLICTING_BINARY_HOLD' if conflict else 'PDF_COVER_MATCHED_PENDING_COMPLETENESS'
 c.execute('UPDATE documents SET status=? WHERE sha=?',(new,path_hash));event(c,'exact_object_recovered',path_hash,{'method':'operator_supplied_exact_same_sha256','previous_status':row['status'],'restored_status':new});c.commit()
 return True

def M2_intake(c,work,args):
 objects=work/'objects';before=count(c,'SELECT COUNT(*) FROM documents')
 statuses=[];repairs=0
 attestation_file=getattr(args,'restricted_visual_attestations',None)
 attestations=read_json(attestation_file) if attestation_file else []
 if not isinstance(attestations,list) or len(attestations)>MAX_LOCAL:raise IntegrityHold('Restricted visual attestation scope invalid')
 if any(not isinstance(a,dict) for a in attestations) or len({a.get('sha256') for a in attestations})!=len(attestations):raise IntegrityHold('Restricted visual attestations duplicate or malformed')
 for p in args.pdf:
  if not p.is_file():statuses.append('missing_operator_pdf');continue
  if p.stat().st_size>150*1024*1024:statuses.append('size_limit');continue
  ph=digest_file(p)
  if repair_if_exact(c,objects,p,ph):repairs+=1
  a=next((x for x in attestations if x.get('sha256')==ph),None)
  result=import_pdf(c,p,objects,visual_attestation=a);statuses.append(result)
 network={'status':'OFFLINE_NO_DOWNLOAD','downloads':0,'requests':0}
 if args.download:
  policy=read_json(args.download_policy) if args.download_policy else None
  # Remote backoff persists across runs; a prior 403/429/503 cannot be retried in the same run.
  backoff=getmeta(c,'r93_download_not_before')
  if policy and backoff and dt.datetime.fromisoformat(backoff)>dt.datetime.now(dt.timezone.utc):
   network={'status':'HOLD_BACKOFF_UNTIL','retry_after':backoff,'downloads':0,'requests':0}
  else:
   network=download_batch(c,objects,policy,args.download_limit)
   if str(network['status']) in {'http_403','http_429','http_503','connection_or_tls_failure','robots_unverified','robots_disallow'}:
    future=(dt.datetime.now(dt.timezone.utc)+dt.timedelta(hours=24)).isoformat()
    setmeta(c,'r93_download_not_before',future);network['retry_after']=future
 doc_count=count(c,'SELECT COUNT(*) FROM documents')
 hold=network['status'] not in {'OFFLINE_NO_DOWNLOAD','BOUNDED_BATCH_COMPLETE'}
 return {'motor':'M2_INTAKE','status':'ACCESS_HOLD' if hold else 'PASS_LOCAL','document_candidates':doc_count,'new_candidates':doc_count-before,'operator_intake_statuses':statuses,'exact_object_repairs':repairs,'network':network,'verified_complete_issues':0,'scope':'PDF-cover and readability checks; access terms, original completeness and legal use separate.'}

def M3_evidence(c,args):
 if args.bridge:import_bridge(c,read_json(args.bridge))
 total=count(c,'SELECT COUNT(*) FROM locators');acts=count(c,'SELECT COUNT(*) FROM acts')
 # R91 already carries unresolved structural queue; do not infer defects are resolved from headings.
 errors=None
 if args.bridge_review:
  proof=read_json(args.bridge_review)
  if proof.get('review_status')!='PRIVATE_HOLD' or proof.get('legal_authority_approved') is not False:raise IntegrityHold('Unexpected bridge review proof')
  errors=sum(int(x.get('validationErrors',0)) for x in proof.get('proof',[]))
 return {'motor':'M3_EVIDENCE','status':'REVIEW_HOLD','mapped_acts':acts,'article_heading_locators':total,'structural_errors_in_R91_review':errors,'amendment_chain_verified':False,'zoki_external_build_verified':False,'scope':'R91 pinned heading locators only; not fulltext, applicability or verified consolidation.'}

def M4_audit(c,work,args):
 objects=work/'objects';integrity=c.execute('PRAGMA integrity_check').fetchone()[0];fk=len(c.execute('PRAGMA foreign_key_check').fetchall())
 if integrity!='ok' or fk:raise IntegrityHold('Archive SQLite integrity gate failed')
 bad_authority=count(c,'SELECT COUNT(*) FROM issues WHERE legal_authority<>0 OR complete_issue_verified<>0')+count(c,'SELECT COUNT(*) FROM documents WHERE original_complete_verified<>0')
 if bad_authority:raise IntegrityHold('Unauthorized source status mutation')
 historic=count(c,'SELECT COUNT(*) FROM issues WHERE year<=2017')
 if historic!=8638:raise IntegrityHold('Pinned historical catalogue cardinality changed')
 docs=[dict(x) for x in c.execute('SELECT * FROM documents ORDER BY sha')]
 cursor=getmeta(c,'r93_audit_cursor','');ordered=[x for x in docs if x['sha']>cursor]+[x for x in docs if x['sha']<=cursor]
 checked=0;bytes_read=0;bad=[];last=cursor
 for d in ordered:
  if checked>=args.max_audit:break
  obj=objects/d['filename'];valid=d['filename']==d['sha']+'.pdf' and not obj.is_symlink() and obj.is_file()
  if valid:
   size=obj.stat().st_size
   if bytes_read+size>MAX_AUDIT_BYTES:break
   bytes_read+=size;valid=digest_file(obj)==d['sha']
  checked+=1;last=d['sha']
  if not valid:
   c.execute("UPDATE documents SET status='OBJECT_INTEGRITY_HOLD' WHERE sha=?",(d['sha'],))
   event(c,'object_integrity_hold',d['sha'],{'previous_status':d['status'],'reason':'missing_or_wrong_sha'});bad.append(d['sha'])
 setmeta(c,'r93_audit_cursor',last)
 held=count(c,"SELECT COUNT(*) FROM documents WHERE status IN ('OBJECT_INTEGRITY_HOLD','CONFLICTING_BINARY_HOLD')")
 usable=count(c,"SELECT COUNT(*) FROM locators l JOIN acts a ON a.act_id=l.act_id JOIN documents d ON d.sha=a.document_sha WHERE d.status='PDF_COVER_MATCHED_PENDING_COMPLETENESS'")
 conflicts=count(c,'SELECT COUNT(*) FROM issues WHERE month_conflict<>0 OR date_conflict<>0')
 return {'motor':'M4_AUDIT','status':'INTEGRITY_HOLD' if held or conflicts else 'PASS_LOCAL','db_integrity':'ok','foreign_key_errors':fk,'objects_checked_this_cycle':checked,'objects_total':len(docs),'objects_checked_bytes':bytes_read,'object_failures_this_cycle':bad,'held_document_candidates':held,'metadata_conflicts':conflicts,'article_locators_from_nonheld_objects':usable,'legal_authority_approved':0,'scope':'Bounded rotating audit; completed object verification reports actual checked count only.'}

def synthesis(stats,stages):
 m1,m2,m3,m4=stages
 unknown=[y['year'] for y in stats['years'] if 2018<=y['year']<=2026 and y['coverage_state']=='CATALOGUE_NOT_OBTAINED']
 incomplete=[y['year'] for y in stats['years'] if 2018<=y['year']<=2026 and y['coverage_state']!='PINNED_METADATA']
 known_missing=sum(max(0,y['catalogue_records']-y['pdf_candidates']) for y in stats['years'])
 plans=[]
 if m4['status']=='INTEGRITY_HOLD':plans.append({'priority':0,'action':'resolve_source_integrity_or_metadata_conflict','reason':'Never auto-promote conflicting or missing binary.'})
 plans.append({'priority':1,'action':'watch_current_year_new_issues','reason':'Preserve observed labels and exact public cover evidence, no fabricated number/date.'})
 if incomplete:plans.append({'priority':2,'action':'obtain_or_verify_annual_catalogues','years':incomplete,'entirely_unavailable_years':unknown})
 if m2['status']=='ACCESS_HOLD':plans.append({'priority':3,'action':'await_permitted_archive_route','reason':m2['network']['status']})
 if known_missing:plans.append({'priority':4,'action':'discover_missing_originals_in_bounded_batches','known_missing_candidates':known_missing,'next_query_ids':m1['next_query_ids']})
 if m3['structural_errors_in_R91_review'] is None or m3['structural_errors_in_R91_review']>0:plans.append({'priority':5,'action':'human_review_R91_structure','known_errors':m3['structural_errors_in_R91_review']})
 plans.append({'priority':6,'action':'verify_latest_external_consolidator_before_integration'})
 return {'algorithm':'WPA_SYNTHETIC_EVIDENCE_LOOP_R93','cycle_decision':'CONTINUE_BOUNDED_WITH_HUMAN_GATE','historical_complete_claim':False,'full_archive_complete_claim':False,'known_catalogue_records_without_received_pdf_candidate':known_missing,'unknown_annual_catalogues':unknown,'incomplete_annual_catalogues':incomplete,'prioritized_actions':plans,**GATES}

def run(args):
 root=Path(__file__).resolve().parents[1];work=args.work_dir.resolve()
 if work==root or root in work.parents:raise ValueError('Private work outside repo required')
 if len(args.pdf)>MAX_LOCAL or not 1<=args.max_audit<=MAX_AUDIT or not 1<=args.download_limit<=4:raise ValueError('Cycle budget exceeded')
 if (args.archive_text or args.archive_html) and not args.archive_year:raise ValueError('Selected year required')
 work.mkdir(parents=True,exist_ok=True)
 for name in ('archive.sqlite3','objects','quarantine','cycle-control.sqlite3','cycle-lease.sqlite3','cycle-checkpoint.json','r93-latest-cycle.json'):
  if (work/name).is_symlink():raise IntegrityHold('Private storage contains a symbolic link')
 lease=lease_open(work)
 try:ctrl=control_open(work)
 except Exception:lease.close();raise
 try:
  seq,prev=verify_history(ctrl)
  checkpoint=work/'cycle-checkpoint.json'
  previous=read_json(checkpoint) if checkpoint.exists() else {}
  recovered=bool(previous and previous.get('complete') is False)
  run_id=str(uuid.uuid4());started=now();stages=[]
  mark_stage(work,run_id,'START',stages)
  c=db_open(work/'archive.sqlite3')
  try:
   for name,fun in [('M1_DISCOVERY',lambda:M1_discovery(c,args)),('M2_INTAKE',lambda:M2_intake(c,work,args)),('M3_EVIDENCE',lambda:M3_evidence(c,args)),('M4_AUDIT',lambda:M4_audit(c,work,args))]:
    mark_stage(work,run_id,name,stages)
    stages.append(fun())
    mark_stage(work,run_id,name+'_DONE',stages)
   stats=summarize(c);report={'version':VERSION,'run_id':run_id,'started_at':started,'completed_at':now(),'resumed_after_incomplete_checkpoint':recovered,'motor_results':stages,'archive_statistics':stats,'synthetic_decision':synthesis(stats,stages),**GATES}
   chain=append_history(ctrl,report);ctrl.commit()
   report['audit_chain']=chain
   atomic_json(work/'r93-latest-cycle.json',report)
   atomic_json(checkpoint,{'run_id':run_id,'stage':'COMPLETE','complete':True,'recorded_at':now(),'event_sha256':chain['event_sha256']})
   return report
  finally:c.close()
 except Exception:ctrl.rollback();raise
 finally:ctrl.close();lease.close()

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--index',type=Path,required=True);p.add_argument('--work-dir',type=Path,required=True);p.add_argument('--archive-text',type=Path);p.add_argument('--archive-html',type=Path);p.add_argument('--archive-year',type=int);p.add_argument('--discovery',type=Path);p.add_argument('--supplemental-previews',type=Path);p.add_argument('--pdf',type=Path,action='append',default=[]);p.add_argument('--restricted-visual-attestations',type=Path);p.add_argument('--bridge',type=Path);p.add_argument('--bridge-review',type=Path);p.add_argument('--download',action='store_true');p.add_argument('--download-policy',type=Path);p.add_argument('--download-limit',type=int,default=2);p.add_argument('--max-audit',type=int,default=64);a=p.parse_args()
 try:
  r=run(a)
  print(j({'version':r['version'],'run_id':r['run_id'],'audit_chain':r['audit_chain'],'motors':r['motor_results'],'decision':r['synthetic_decision']}))
 except Busy as e:print(j({'status':'BUSY_NO_MUTATIONS','error':str(e),**GATES}));raise SystemExit(2)
 except IntegrityHold as e:print(j({'status':'INTEGRITY_HOLD','error':str(e),**GATES}));raise SystemExit(3)
if __name__=='__main__':main()
