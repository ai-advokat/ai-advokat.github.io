import tempfile,unittest
from pathlib import Path
from unittest.mock import patch
import sys,types
try:
 import fitz
except ImportError:
 fitz=None
from gazette_archive_pipeline import db_open,import_pdf,store_link,issue_key,sha
class ProtectedIntake(unittest.TestCase):
 def setUp(self):
  self.tmp=tempfile.TemporaryDirectory();self.root=Path(self.tmp.name);self.c=db_open(self.root/'archive.sqlite3')
  self.path=self.root/'protected.pdf'
  if fitz is not None:
   d=fitz.open();page=d.new_page();page.insert_text((30,50),'Synthetic test visual cover')
   d.save(self.path,encryption=fitz.PDF_ENCRYPT_AES_128,owner_pw='fixture-owner-not-secret',user_pw='',permissions=fitz.PDF_PERM_PRINT);d.close()
  else:
   # CI uses the stdlib-only metadata seam; actual protected bytes were
   # exercised locally with PyMuPDF and the independently inspected user PDF.
   self.path.write_bytes(b'%PDF-1.4\nSYNTHETIC METADATA SEAM ONLY')
   class Meta:
    needs_pass=False;is_encrypted=True;permissions=4
    def __enter__(self):return self
    def __exit__(self,*_):pass
    def __len__(self):return 1
   self.addCleanup(patch.stopall)
   patch.dict(sys.modules,{'fitz':types.SimpleNamespace(open=lambda _:Meta(),PDF_PERM_COPY=16)}).start()
  self.digest=sha(self.path.read_bytes());self.typ='СЛУЖБЕН ВЕСНИК НА РМ';self.date='2008-02-06';self.key=issue_key(self.typ,2008,'19',self.date)
  self.url='https://slvesnik.com.mk/Issues/'+'a'*32+'.pdf';self.c.execute("INSERT INTO issues(id,publication_type,issue_number,year,issue_month,issue_date,metadata_status) VALUES(?,?,?,?,?,?,?)",(self.key,self.typ,'19',2008,2,self.date,'TEST_FIXTURE'))
  store_link(self.c,self.url,'pdf',self.key,'test','PREVIEW_MATCH_PENDING_PDF'); self.c.commit()
  self.a={'evidence_kind':'VISUAL_COVER_INSPECTED_NO_TEXT_EXTRACTION','sha256':self.digest,'pages':1,'copy_restricted':True,'publication_type':self.typ,'issue_number':'19','issue_date':self.date,'source_url':self.url,'authority_approved':False,'redistribution_authorized':False}
 def tearDown(self):self.c.close();self.tmp.cleanup()
 def test_deny_default_before_text_extraction(self):
  with patch('gazette_archive_pipeline.cover_scope',side_effect=AssertionError('text extraction called')):
   self.assertEqual(import_pdf(self.c,self.path,self.root/'objects'),'COPY_RESTRICTED_VISUAL_ATTESTATION_REQUIRED')
  self.assertEqual(self.c.execute('SELECT count(*) FROM documents').fetchone()[0],0)
 def test_exact_visual_metadata_only_and_dedup(self):
  with patch('gazette_archive_pipeline.cover_scope',side_effect=AssertionError('text extraction called')):
   self.assertEqual(import_pdf(self.c,self.path,self.root/'objects',visual_attestation=self.a),'PDF_COVER_MATCHED_PENDING_COMPLETENESS')
   self.assertEqual(import_pdf(self.c,self.path,self.root/'objects'),'duplicate_hash')
  row=self.c.execute('SELECT page_count,native_pages,copy_restricted,original_complete_verified FROM documents').fetchone()
  self.assertEqual(tuple(row),(1,None,1,0));self.assertEqual(sha((self.root/'objects'/(self.digest+'.pdf')).read_bytes()),self.digest)
  self.assertEqual(self.c.execute('SELECT count(*) FROM locators').fetchone()[0],0)
 def test_false_identity_or_authority_fails_closed(self):
  with patch('gazette_archive_pipeline.cover_scope',side_effect=AssertionError('text extraction called')):
   for a in [{**self.a,'sha256':'a'*64},{**self.a,'authority_approved':True},{**self.a,'redistribution_authorized':True},{**self.a,'issue_number':'20'},{**self.a,'source_url':'https://slvesnik.com.mk/Issues/'+'b'*32+'.pdf'}]:
    self.assertIn(import_pdf(self.c,self.path,self.root/'objects',visual_attestation=a),['COPY_RESTRICTED_ATTESTATION_MISMATCH','COPY_RESTRICTED_IDENTITY_HOLD'])
   self.assertEqual(import_pdf(self.c,self.path,self.root/'objects',origin='AUTHORIZED_PUBLIC_DOWNLOAD',visual_attestation=self.a),'COPY_RESTRICTED_VISUAL_ATTESTATION_REQUIRED')
  self.assertEqual(self.c.execute('SELECT count(*) FROM documents').fetchone()[0],0)
if __name__=='__main__':unittest.main()
