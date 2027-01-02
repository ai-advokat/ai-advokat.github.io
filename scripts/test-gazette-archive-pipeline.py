import unittest,tempfile
from pathlib import Path
from unittest.mock import patch,Mock
from gazette_archive_pipeline import *
P='https://slvesnik.com.mk/Issues/'+'a'*32+'.pdf'
Q='https://slvesnik.com.mk/Issues/'+'b'*32+'.pdf'
T=TYPE_2026
def text(*n):return '2026 2025 2024\nЈануари\n'+'\n'.join(T+' '+str(x) for x in n)
class TestPipeline(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.c=db_open(self.root/'index.sqlite3')
 def tearDown(self):self.c.close();self.tmp.cleanup()
 def test_snapshot_no_fabricated_date_or_gaps(self):
  s=parse_text_snapshot(text(1,3),2026);self.assertEqual(s['numeric_gaps'],[2]);self.assertFalse(s['completeness_verified']);self.assertIsNone(s['rows'][0]['issue_date'])
 def test_repeat_incremental_new_label_no_deletion(self):
  s=parse_text_snapshot(text(1,2),2026);self.assertEqual(add_listing(self.c,s,'a'),2);self.assertEqual(add_listing(self.c,s,'a'),0);self.assertEqual(add_listing(self.c,parse_text_snapshot(text(2,3),2026),'b'),1)
  self.assertEqual(self.c.execute('select count(*) from issues').fetchone()[0],3)
  self.assertEqual(self.c.execute("select count(*) from events where event_type='new_listing_label'").fetchone()[0],3)
 def test_conflicting_month_not_overwritten(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'a')
  s=parse_text_snapshot('2026 2025 2024\nФевруари\n'+T+' 1',2026);add_listing(self.c,s,'b')
  r=self.c.execute('select * from issues').fetchone();self.assertEqual((r['issue_month'],r['month_conflict']),(1,1))
 def test_snapshot_cannot_be_reused_as_other_year(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'same')
  with self.assertRaises(ValueError):add_listing(self.c,parse_text_snapshot(text(1),2025),'same')
 def test_historic_not_fabricated(self):
  with self.assertRaises(ValueError):add_listing(self.c,parse_text_snapshot('2017 2016 2015\nЈануари\nСЛУЖБЕН ВЕСНИК НА РМ 1',2017),'a')
 def test_archive_html_links_only_no_js_execution(self):
  add_listing(self.c,parse_text_snapshot(text(1,2),2026),'a')
  html=f'<a href="{P}#page=1">{T} 1</a><a href="/arhivirani-izdanija.nspx?issue=14055">{T} 2</a><a href="https://evil.test/Issues/{"a"*32}.pdf">{T} 1</a><script><a href="{Q}">{T} 1</a></script>'
  self.assertEqual(import_html(self.c,html,2026),2)
  rows=self.c.execute('select url,kind from links order by kind').fetchall();self.assertEqual([tuple(x) for x in rows],[('https://slvesnik.com.mk/arhivirani-izdanija.nspx?issue=14055','detail'),(P,'pdf')])
 def test_no_mapping_from_bare_html(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'a')
  self.assertEqual(import_html(self.c,'<div id="freeIssueModuleId"><free-Issue></free-Issue></div>',2026),0)
 def test_supplemental_preview_exact_and_unknown_not_promotion(self):
  x={'url':P,'cover_issue_number':'1','cover_issue_date':'2027-01-04','cover_publication_type':T,'evidence_kind':'EXPLICIT_OFFICIAL_PDF_COVER_PREVIEW'}
  self.assertEqual(import_supplemental_previews(self.c,[x]),1);self.assertEqual(import_supplemental_previews(self.c,[x]),0)
  r=self.c.execute('select * from issues').fetchone();self.assertEqual(r['metadata_status'],'PUBLIC_COVER_PREVIEW_PENDING_ORIGINAL');self.assertEqual(r['legal_authority'],0)
  self.assertEqual(import_supplemental_previews(self.c,[{**x,'url':Q,'cover_issue_number':'2','evidence_kind':'guess'}]),0)
 def test_preview_cannot_override_month_or_date(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'a')
  x={'url':P,'cover_issue_number':'1','cover_issue_date':'2026-02-03','cover_publication_type':T,'evidence_kind':'EXPLICIT_OFFICIAL_PDF_COVER_PREVIEW'}
  self.assertEqual(import_supplemental_previews(self.c,[x]),0);self.assertEqual(self.c.execute('select date_conflict from issues').fetchone()[0],1)
  self.assertEqual(self.c.execute('select count(*) from links').fetchone()[0],0)
 def test_unknown_approval_zero_requests(self):
  with patch('gazette_archive_pipeline.PublicFetcher') as f:
   self.assertEqual(download_batch(self.c,self.root/'objects',None)['status'],'HOLD_ACCESS_TERMS_NOT_VERIFIED');f.assert_not_called()
 def test_approved_batch_stops_503_once(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'a');k=issue_key(T,2026,'1')
  store_link(self.c,P,'pdf',k,'test','PREVIEW_MATCH_PENDING_PDF');self.c.commit()
  with patch('gazette_archive_pipeline.PublicFetcher') as F:
   f=F.return_value;f.requests=1;f.fetch.side_effect=StopNetwork('http_503')
   r=download_batch(self.c,self.root/'objects',{'allow_private_batch_download':True,'approval_reference':'SYNTHETIC_TEST_ONLY','review_date':'2027-01-02','year_min':2026,'year_max':2026})
   self.assertEqual(r['status'],'http_503');f.fetch.assert_called_once()
 def test_conflicting_link_not_downloaded(self):
  add_listing(self.c,parse_text_snapshot(text(1,2),2026),'a')
  for n in ('1','2'):store_link(self.c,P,'pdf',issue_key(T,2026,n),'test','PREVIEW_MATCH_PENDING_PDF')
  self.c.commit()
  with patch('gazette_archive_pipeline.PublicFetcher') as F:
   f=F.return_value;f.requests=0
   r=download_batch(self.c,self.root/'objects',{'allow_private_batch_download':True,'approval_reference':'SYNTHETIC_TEST_ONLY','review_date':'2027-01-02','year_min':2026,'year_max':2026})
   self.assertEqual(r['downloads'],0);f.fetch.assert_not_called()
 def test_missing_years_not_zero_issues(self):
  add_listing(self.c,parse_text_snapshot(text(1),2026),'a')
  x=summarize(self.c);y=next(r for r in x['years'] if r['year']==2018);self.assertEqual(y['coverage_state'],'CATALOGUE_NOT_OBTAINED');self.assertEqual(x['legal_authority_approved'],0)
 def test_duplicate_pdf_integrity_guard(self):
  p=self.root/'x.pdf';p.write_bytes(b'%PDF-1.4\n');h=sha(p.read_bytes());obj=self.root/'objects';obj.mkdir();(obj/(h+'.pdf')).write_bytes(p.read_bytes())
  self.c.execute('INSERT INTO documents VALUES(?,?,?,?,?,?,?,0)',(h,None,h+'.pdf',1,1,'HOLD',0));self.c.commit()
  self.assertEqual(import_pdf(self.c,p,obj),'duplicate_hash')
  (obj/(h+'.pdf')).write_bytes(b'corrupt');self.assertEqual(import_pdf(self.c,p,obj),'stored_object_mismatch')
if __name__=='__main__':unittest.main()
