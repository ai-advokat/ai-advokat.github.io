import tempfile, unittest,sqlite3,datetime as dt,json
from pathlib import Path
from types import SimpleNamespace
from unittest.mock import patch
from gazette_synthetic_cycle_r93 import *
from gazette_archive_pipeline import issue_key
def fixture_rows():
 return [{'publication_type':'FIXTURE_ONLY','issue_number':str(i+1),'issue_date':(dt.date(1944,1,1)+dt.timedelta(days=i)).isoformat(),'year':(dt.date(1944,1,1)+dt.timedelta(days=i)).year} for i in range(8638)]
def args(work,**kw):
 return SimpleNamespace(**dict({'index':work/'unused.xlsx','work_dir':work,'archive_text':None,'archive_year':None,'archive_html':None,'discovery':None,'supplemental_previews':None,'pdf':[],'bridge':None,'bridge_review':None,'download':True,'download_policy':None,'download_limit':2,'max_audit':64},**kw))
class R93Tests(unittest.TestCase):
 def setUp(self):self.tmp=tempfile.TemporaryDirectory();self.work=Path(self.tmp.name)
 def tearDown(self):self.tmp.cleanup()
 def test_lease_one_owner(self):
  a=lease_open(self.work)
  try:
   with self.assertRaises(Busy):lease_open(self.work)
  finally:a.close()
  b=lease_open(self.work);b.close()
 def test_history_tamper_detected(self):
  c=control_open(self.work)
  try:
   e=append_history(c,{'run_id':'one',**GATES});self.assertEqual(e['sequence'],1);self.assertEqual(verify_history(c)[0],1)
   c.execute("UPDATE history SET payload='{}' WHERE sequence=1")
   with self.assertRaises(IntegrityHold):verify_history(c)
  finally:c.close()
 def test_resumable_idempotent_two_runs(self):
  with patch('gazette_synthetic_cycle_r93.load_catalog',return_value=fixture_rows()):
   first=run(args(self.work));self.assertEqual(first['archive_statistics']['historical_metadata'],8638)
   x=read_json(self.work/'cycle-checkpoint.json');x['complete']=False;atomic_json(self.work/'cycle-checkpoint.json',x)
   second=run(args(self.work))
  self.assertTrue(second['resumed_after_incomplete_checkpoint']);self.assertEqual(second['motor_results'][0]['new_catalogue_records'],0)
  self.assertEqual(second['audit_chain']['sequence'],2);self.assertEqual(second['audit_chain']['previous_sha256'],first['audit_chain']['event_sha256'])
  self.assertEqual(second['motor_results'][1]['network']['requests'],0);self.assertFalse(second['production_changed'])
 def test_bad_history_blocks_cycle(self):
  c=control_open(self.work);append_history(c,{'run_id':'a',**GATES});c.execute("UPDATE history SET event_hash='bad'");c.commit();c.close()
  with patch('gazette_synthetic_cycle_r93.load_catalog') as f:
   with self.assertRaises(IntegrityHold):run(args(self.work))
   f.assert_not_called()
 def test_exact_repair_preserves_corrupt_copy(self):
  c=db_open(self.work/'archive.sqlite3');objects=self.work/'objects';objects.mkdir()
  good=b'%PDF-1.4\nfixture-only';bad=b'%PDF-1.4\ncorrupted fixture';digest=sha(good);path=objects/(digest+'.pdf');path.write_bytes(bad);src=self.work/'source.pdf';src.write_bytes(good)
  c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(digest,None,path.name,1,1,'OBJECT_INTEGRITY_HOLD',0));c.commit()
  self.assertTrue(repair_if_exact(c,objects,src,digest));self.assertEqual(path.read_bytes(),good);self.assertEqual(src.read_bytes(),good)
  quarantined=list((self.work/'quarantine').glob('*.pdf'));self.assertEqual(len(quarantined),1);self.assertEqual(quarantined[0].read_bytes(),bad)
  self.assertFalse(repair_if_exact(c,objects,src,digest));c.close()
 def test_wrong_repair_source_rejected(self):
  c=db_open(self.work/'archive.sqlite3');objects=self.work/'objects';objects.mkdir();good=b'%PDF-fixture';bad=b'corrupt';digest=sha(good);p=objects/(digest+'.pdf');p.write_bytes(bad);src=self.work/'wrong.pdf';src.write_bytes(b'different')
  c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(digest,None,p.name,1,1,'OBJECT_INTEGRITY_HOLD',0));c.commit()
  self.assertFalse(repair_if_exact(c,objects,src,digest));self.assertEqual(p.read_bytes(),bad);c.close()
 def test_audit_rotates_and_holds_corrupt_object(self):
  c=db_open(self.work/'archive.sqlite3');seed_historical(c,fixture_rows());objects=self.work/'objects';objects.mkdir()
  for b in (b'%PDF-fixture1',b'%PDF-fixture2'):
   h=sha(b);p=objects/(h+'.pdf');p.write_bytes(b if b.endswith(b'1') else b'corruption')
   c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(h,None,p.name,1,1,'PDF_COVER_MATCHED_PENDING_COMPLETENESS',0))
  c.commit()
  a=M4_audit(c,self.work,args(self.work,max_audit=1));b=M4_audit(c,self.work,args(self.work,max_audit=1))
  self.assertEqual(a['objects_checked_this_cycle'],1);self.assertEqual(b['objects_checked_this_cycle'],1)
  self.assertEqual(len(a['object_failures_this_cycle'])+len(b['object_failures_this_cycle']),1);self.assertEqual(b['held_document_candidates'],1)
  c.close()
 def test_cooldown_holds_even_with_policy(self):
  c=db_open(self.work/'archive.sqlite3')
  policy=self.work/'policy.json';policy.write_text('{}')
  policy.write_text(j({'allow_private_batch_download':True,'approval_reference':'SYNTHETIC_TEST_ONLY','review_date':'2027-01-02','year_min':2026,'year_max':2026}))
  setmeta(c,'r93_download_not_before',(dt.datetime.now(dt.timezone.utc)+dt.timedelta(hours=1)).isoformat())
  with patch('gazette_synthetic_cycle_r93.download_batch') as f:
   r=M2_intake(c,self.work,args(self.work,download_policy=policy));self.assertEqual(r['network']['status'],'HOLD_BACKOFF_UNTIL');f.assert_not_called()
  c.close()
 def test_no_network_without_policy(self):
  c=db_open(self.work/'archive.sqlite3');r=M2_intake(c,self.work,args(self.work));self.assertEqual(r['status'],'ACCESS_HOLD');self.assertEqual(r['network']['requests'],0);c.close()
 def test_source_count_and_gate_override_rejected(self):
  c=db_open(self.work/'archive.sqlite3')
  with self.assertRaises(IntegrityHold):M4_audit(c,self.work,args(self.work))
  seed_historical(c,fixture_rows())
  with self.assertRaises(sqlite3.IntegrityError):c.execute('UPDATE issues SET legal_authority=1')
  c.close()
 def test_discovery_unmapped_delta_only_once(self):
  c=db_open(self.work/'archive.sqlite3');d=self.work/'discovery.json'
  url='https://slvesnik.com.mk/Issues/'+'a'*32+'.pdf'
  d.write_text(j({'metadata_sha256':EXPECTED_SHA256,'status':'PRIVATE_HOLD','candidates':[{'url':url,'catalogue_candidates':[],'status':'url_only_unverified'}],'next_queries':[]}))
  with patch('gazette_synthetic_cycle_r93.load_catalog',return_value=fixture_rows()):
   a=M1_discovery(c,args(self.work,discovery=d));b=M1_discovery(c,args(self.work,discovery=d))
  self.assertEqual(a['new_unmapped_url_candidates'],1);self.assertEqual(b['new_unmapped_url_candidates'],0);self.assertEqual(b['catalogue_records'],8638);c.close()
 def test_synthesis_distinguishes_missing_and_unknown_years(self):
  stats={'years':[{'year':2018,'coverage_state':'CATALOGUE_NOT_OBTAINED','catalogue_records':0,'pdf_candidates':0},{'year':2025,'coverage_state':'OBSERVED_NOT_COMPLETE','catalogue_records':2,'pdf_candidates':1}]}
  stages=[{'next_query_ids':['year:1949']},{'status':'ACCESS_HOLD','network':{'status':'http_503'}},{'structural_errors_in_R91_review':15},{'status':'INTEGRITY_HOLD'}]
  result=synthesis(stats,stages);self.assertEqual(result['unknown_annual_catalogues'],[2018]);self.assertEqual(result['incomplete_annual_catalogues'],[2018,2025]);self.assertEqual(result['known_catalogue_records_without_received_pdf_candidate'],1);self.assertEqual(result['prioritized_actions'][0]['priority'],0);self.assertFalse(result['full_archive_complete_claim'])
if __name__=='__main__':unittest.main()
