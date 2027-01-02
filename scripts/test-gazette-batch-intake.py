import unittest
from gazette_batch_intake import header_identity,match_header
class TestBatchIntake(unittest.TestCase):
 def test_dates(self):
  self.assertEqual(header_identity('Број 72 12 април 2016, вторник година LXXII'),({'72'},{'2016-04-12'}))
  self.assertEqual(header_identity('Broj 7 20 januar 2011'),({'7'},{'2011-01-20'}))
  self.assertEqual(header_identity('Бр. 151 08.07.2026'),({'151'},{'2026-07-08'}))
  self.assertEqual(header_identity('Број 2 31 февруари 2016'),({'2'},set()))
 def test_match_ambiguous_and_wrong(self):
  a={'issue_number':'7','issue_date':'1971-02-19','publication_type':'СЛУЖБЕН ЛИСТ НА СФРЈ'};b={**a,'publication_type':'СЛУЖБЕН ВЕСНИК НА СРМ'};m={('7','1971-02-19'):[a,b]}
  self.assertEqual(match_header('Бр. 7 19 февруари 1971',m),(None,'ambiguous'))
  self.assertEqual(match_header('СЛУЖБЕН ЛИСТ НА СФРЈ Бр. 7 19 февруари 1971',m),(a,'explicit_type_catalogue_candidate'))
  self.assertEqual(match_header('Бр. 7 20 февруари 1971',m),(None,'no_catalogue_match'))
  self.assertEqual(match_header('Бр. 7 19 февруари 1971',{('7','1971-02-19'):[a]}),(a,'unique_catalogue_candidate'))
if __name__=='__main__':unittest.main()
