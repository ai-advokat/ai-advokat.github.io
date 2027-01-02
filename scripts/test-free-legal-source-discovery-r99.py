import json,unittest
from pathlib import Path
from free_legal_source_discovery_r99 import merge,observation,normalized
BASE={'url':'https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=74234','kind':'registry_entry_preview','topic':'parnicna','label':'Тест регистар','observed_on':'2027-01-02'}
class TestR99(unittest.TestCase):
 def test_real_snapshot_counts_and_zero_gates(self):
  p=json.loads(Path('data/free-legal-source-candidates-r99.json').read_text())
  self.assertEqual((p['record_count'],p['registry_records'],p['pdf_candidates'],p['index_records']),(38,23,10,5))
  self.assertEqual(p['cost_mkd'],0);self.assertEqual(p['original_pdf_count_added'],0);self.assertFalse(p['governance']['bulk_reuse_authorized'])
  self.assertTrue(all(not x['original_bytes_verified'] and not x['runtime_eligible'] for x in p['records']))
  self.assertEqual(merge([],p),p)
 def test_unsafe_urls_rejected(self):
  for url in ['http://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=1','https://ldbis.pravda.gov.mk.evil.test/PregledNaZakon.aspx?id=1','https://user@ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=1','https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=1&extra=2','https://ldbis.pravda.gov.mk/account/login','https://ldbis.pravda.gov.mk/PregledNaZakon.aspx?id=../1']:
   self.assertIsNone(normalized(url,'registry_entry_preview'),url)
  self.assertIsNone(normalized('https://ldbis.pravda.gov.mk/pdf.js/web/viewer.html?file=https://other.test/a.pdf','pdf_viewer_preview'))
  self.assertIsNone(normalized('https://ldbis.pravda.gov.mk/pdf.js/web/viewer.html?file=/PdfFiles/../secret.pdf','pdf_viewer_preview'))
  self.assertIsNone(normalized('https://arhiva.pravda.gov.mk/Upload/Documents/%2e%2e/secret.pdf','ministry_pdf_preview'))
  self.assertIsNone(normalized('https://evil.test/Upload/Documents/law.pdf','ministry_pdf_preview'))
 def test_conflicting_metadata_kept_not_promoted(self):
  a=dict(BASE,edition_number='151',edition_date='2026-07-08',edition_evidence='EXPLICIT_REGISTRY_PUBLICATION_FIELDS')
  b=dict(a,edition_number='152')
  ledger=merge([a],None)
  ledger=merge([b],ledger)
  self.assertEqual(ledger['record_count'],1);self.assertTrue(ledger['records'][0]['conflict'])
  self.assertEqual(len(ledger['records'][0]['observations']),2);self.assertFalse(ledger['records'][0]['runtime_eligible'])
 def test_raw_text_and_inferred_dates_rejected(self):
  for bad in [dict(BASE,text='raw content'),dict(BASE,legal_authority_approved=True),dict(BASE,edition_number='151',edition_date='2026-07-08'),dict(BASE,edition_number='151',edition_date='2026-02-31',edition_evidence='EXPLICIT_REGISTRY_PUBLICATION_FIELDS'),dict(BASE,edition_number='151',edition_date='2026-07-08',edition_evidence='EXPLICIT_PDF_PREVIEW_HEADER')]:
   with self.assertRaises(ValueError):observation(bad)
 def test_duplicate_is_idempotent(self):
  x=merge([BASE,BASE]);self.assertEqual(x['record_count'],1);self.assertEqual(x,merge([BASE],x))
if __name__=='__main__':unittest.main()
