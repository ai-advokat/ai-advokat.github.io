import unittest
from gazette_annual_listing_r104 import parse
from gazette_discover import candidate,combine,report
H='https://slvesnik.com.mk/Issues/'+'a'*32+'.pdf';B='https://slvesnik.com.mk/Issues/'+'b'*32+'.pdf';T='СЛУЖБЕН ВЕСНИК НА РМ'
rows=[{'year':2008,'publication_type':T,'issue_number':'1','issue_date':'2008-01-03'},{'year':2008,'publication_type':T,'issue_number':'2','issue_date':'2008-02-06'}]
def raw(url=H):
 return f'2008 2007 2006\n## Јануари\n[{T} 1]({url})\n## Февруари\n[{T} 2]({B})\n'.encode()
class Tests(unittest.TestCase):
 def test_exact_annual_listing_is_not_pdf_verification(self):
  obs,proof=parse(raw(),2008,rows);self.assertEqual(len(obs),2);self.assertTrue(proof['all_catalogue_identities_have_listing_link']);self.assertFalse(proof['all_pdf_originals_received']);self.assertFalse(proof['cover_identity_verified_by_listing'])
  c=combine(rows,obs);self.assertEqual(c[0]['status'],'operator_listing_identity_pending_pdf');self.assertNotIn('cover_issue_date',c[0]);self.assertFalse(c[0]['runtime_eligible'])
  r=report(rows,c);self.assertEqual(r['summary'],{'operator_listing_link_pending_pdf':2});self.assertEqual(r['annual_link_coverage_years'],[2008]);self.assertEqual(r['completed_query_ids'],[]);self.assertEqual(r['next_queries'],[])
 def test_bad_year_month_and_untrusted_url_fail(self):
  for text,year in [(raw(),2007),(raw().replace('Февруари'.encode(),'Март'.encode()),2008),(raw('https://evil.example/Issues/'+'a'*32+'.pdf'),2008),(raw().replace(B.encode(),H.encode()),2008)]:
   with self.assertRaises(ValueError):parse(text,year,rows)
 def test_partial_catalogue_not_full(self):
  obs,proof=parse(raw().split('## Февруари'.encode())[0],2008,rows)
  self.assertFalse(proof['all_catalogue_identities_have_listing_link']);self.assertEqual(len(obs),1)
  self.assertNotIn(2008,report(rows,combine(rows,obs))['annual_link_coverage_years'])
 def test_cover_later_overrides_listing_only_for_same_identity(self):
  obs,_=parse(raw(),2008,rows);p={'url':H,'evidence_url':H,'discovery_method':'public_search_preview','cover_issue_number':'1','cover_issue_date':'2008-01-03','cover_publication_type':T}
  c=combine(rows,obs+[p]);self.assertEqual(c[0]['status'],'preview_identity_pending_pdf')
  bad={**p,'cover_issue_number':'2','cover_issue_date':'2008-02-06'}
  self.assertEqual(combine(rows,obs+[bad])[0]['status'],'conflicting_discovery_hints')
 def test_explicit_partial_review_keeps_unmatched_link_without_claiming_identity(self):
  bad=raw().replace('Февруари'.encode(),'Март'.encode())
  obs,proof=parse(bad,2008,rows,True);self.assertEqual(proof['matched_listing_identities'],1);self.assertEqual(len(proof['held_listing_items']),1);self.assertFalse(proof['all_catalogue_identities_have_listing_link'])
  result=combine(rows,obs);self.assertEqual(result[1]['status'],'url_only_unverified');self.assertEqual(result[1]['catalogue_candidates'],[])
  self.assertNotIn(2008,report(rows,result)['annual_link_coverage_years'])
 def test_manifest_missing_month_not_promoted(self):
  obs,_=parse(raw(),2008,rows);self.assertIsNone(candidate({**obs[0],'observed_month':2},rows))
if __name__=='__main__':unittest.main()
