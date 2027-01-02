import importlib.util,json,sqlite3,tempfile,unittest,sys
from pathlib import Path
sys.path.insert(0,str(Path(__file__).resolve().parent))
spec=importlib.util.spec_from_file_location('r101',Path(__file__).with_name('build-legal-products-r101.py'));m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m)
from gazette_synthetic_cycle_r93 import GATES,append_history,IntegrityHold
def fixture(work):
 c=sqlite3.connect(work/'cycle-control.sqlite3');c.row_factory=sqlite3.Row
 c.execute('CREATE TABLE history(sequence INTEGER PRIMARY KEY,run_id TEXT UNIQUE,prev_hash TEXT,event_hash TEXT,payload TEXT)')
 report={'run_id':'synthetic-fixture','completed_at':'2027-01-02T00:00:00Z','motor_results':[
 {'motor':'M1_DISCOVERY','status':'PASS_LOCAL','catalogue_records':5},
 {'motor':'M2_INTAKE','status':'ACCESS_HOLD','document_candidates':1,'verified_complete_issues':0},
 {'motor':'M3_EVIDENCE','status':'REVIEW_HOLD','article_heading_locators':2},
 {'motor':'M4_AUDIT','status':'PASS_LOCAL','article_locators_from_nonheld_objects':2,'objects_checked_this_cycle':1,'held_document_candidates':0}],**GATES}
 append_history(c,report);c.commit();c.close()
class Tests(unittest.TestCase):
 def test_real_registry_mapping_and_no_duplicates(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);fixture(p);r=m.build(p);self.assertEqual(r['source_count'],51);self.assertEqual(sum(x['source_count'] for x in r['products']),51)
   self.assertEqual(len({x['url'] for x in r['source_records']}),51);self.assertTrue(all(not x['bulk_reuse_authorized'] and not x['current_law_authority'] for x in r['source_records']))
   self.assertNotIn('paragraf-mk',[x['id'] for x in r['source_records']]);self.assertEqual(r['eu_direct_originals_obtained'],0);self.assertEqual(r['archive_cycle']['catalogue_records'],5)
   self.assertEqual(r,m.build(p));self.assertTrue(r['no_duplicate_motor_execution'])
 def test_tampered_chain_fails_closed(self):
  with tempfile.TemporaryDirectory() as d:
   p=Path(d);fixture(p);c=sqlite3.connect(p/'cycle-control.sqlite3');c.execute("UPDATE history SET event_hash=?",('f'*64,));c.commit();c.close()
   with self.assertRaises(IntegrityHold):m.build(p)
 def test_missing_archive_does_not_invent_numbers(self):
  with tempfile.TemporaryDirectory() as d:
   with self.assertRaises(IntegrityHold):m.build(Path(d))
 def test_source_alias_does_not_merge_different_jurisdictions(self):
  a={k:{'sources':[]} for k in ('open','navigation','international','cases')}
  a['open']['sources']=[{'id':'mk-official-gazette','jurisdiction':'MK','canonical_url':'https://example.org/'}]
  a['navigation']['sources']=[{'id':'mk-gazette','jurisdiction':'RS','url':'https://example.org/'}]
  with self.assertRaises(IntegrityHold):m.catalogue(a)
if __name__=='__main__':unittest.main()
