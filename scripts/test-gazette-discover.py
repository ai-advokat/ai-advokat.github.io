import unittest, json
from unittest.mock import Mock
from gazette_discover import *
H="https://slvesnik.com.mk/Issues/"+"a"*32+".pdf"
B="https://slvesnik.com.mk/Issues/"+"b"*32+".pdf"
R=[{"publication_type":"A","issue_number":"7","issue_date":"1991-02-01","year":1991},
   {"publication_type":"B","issue_number":"7","issue_date":"1991-02-01","year":1991},
   {"publication_type":"B","issue_number":"8","issue_date":"1991-02-02","year":1991}]
def observation(url=H,**kw):return {"url":url,"evidence_url":url,"discovery_method":"public_search_preview",**kw}
class TestFinder(unittest.TestCase):
 def test_url_exact(self):
  self.assertEqual(normal_url(H+"#page=42"),H)
  self.assertEqual(normal_url(H.replace("slvesnik.com.mk","www.slvesnik.com.mk")),H.replace("slvesnik.com.mk","www.slvesnik.com.mk"))
 def test_reject_domains_and_credentials(self):
  for u in [H.replace("https","http"),H.replace("slvesnik.com.mk","evil.test"),H.replace("slvesnik.com.mk","slvesnik.com.mk.evil.test"),H.replace("slvesnik.com.mk","x@slvesnik.com.mk"),H.replace("slvesnik.com.mk","slvesnik.com.mk:443"),H+"?secret=1",H.replace("/Issues/","/Issues/../"),H.replace(".pdf",".html")]:
   self.assertIsNone(normal_url(u),u)
 def test_preview_ambiguous(self):
  c=candidate(observation(cover_issue_number="7",cover_issue_date="1991-02-01"),R)
  self.assertEqual(c["status"],"ambiguous_preview");self.assertEqual(len(c["catalogue_candidates"]),2)
 def test_exact_preview_never_authority(self):
  c=candidate(observation(cover_issue_number="8",cover_issue_date="1991-02-02"),R)
  self.assertEqual(c["status"],"preview_identity_pending_pdf")
  self.assertFalse(c["runtime_eligible"]);self.assertFalse(c["complete_issue_verified"])
 def test_missing_source_evidence(self):
  self.assertIsNone(candidate(dict(observation(),evidence_url=B),R))
 def test_wrong_date(self):
  c=candidate(observation(cover_issue_number="8",cover_issue_date="1991-02-03"),R)
  self.assertEqual(c["status"],"preview_outside_catalogue")
 def test_merge_duplicate(self):
  self.assertEqual(len(combine(R,[observation(),observation(H+"#page=2")])),1)
 def test_conflicting_identity(self):
  a=observation(cover_issue_number="8",cover_issue_date="1991-02-02")
  b=observation(cover_issue_number="7",cover_issue_date="1991-02-01")
  c=combine(R,[a,b])[0]
  self.assertEqual(c["status"],"conflicting_discovery_hints")
 def test_search_text_only_links(self):
  out=extract_search_urls(f"some sensitive irrelevant snippet ({H}#page=1) ({B}) https://evil.test/Issues/{'e'*32}.pdf")
  self.assertEqual(len(out),2);self.assertNotIn("sensitive",json.dumps(out));self.assertFalse(any("cover_issue_number" in x for x in out))
 def test_html_only_known_links(self):
  p=Links(ARCHIVE);p.feed(f'<a href="{H}#page=3">PDF</a><a href="https://evil.test">bad</a><a href="?year=1991">year</a><script>fetch("{B}")</script><a href="?logout=1">bad</a>')
  self.assertEqual(p.pdfs,{H});self.assertEqual(p.archives,{ARCHIVE+"?year=1991"})
 def test_network_failure_stops_no_retry(self):
  f=Mock();f.fetch.side_effect=StopNetwork("http_503")
  items,state,cursor=network_crawl(f,3)
  self.assertEqual((items,state,f.fetch.call_count),([],"http_503",1));self.assertEqual(cursor["pending"],[ARCHIVE])
 def test_archive_cursor_resume(self):
  f=Mock();f.fetch.return_value=f'<a href="?year=1991">year</a><a href="{H}">pdf</a>'.encode()
  items,state,cur=network_crawl(f,1)
  self.assertEqual(len(items),1);self.assertEqual(cur["pending"],[ARCHIVE+"?year=1991"])
  f.fetch.return_value=f'<a href="{B}">pdf</a>'.encode();items,state,cur=network_crawl(f,1,{"archive_cursor":cur})
  self.assertEqual(items[0]["url"],B);self.assertEqual(cur["pending"],[])
 def test_redirect_not_followed(self):
  handler=NoRedirect()
  with self.assertRaisesRegex(StopNetwork,"redirect_302"):handler.redirect_request(None,None,302,"",{}, "https://evil.test/")
 def test_robots_denied(self):
  f=PublicFetcher();f.raw=Mock(return_value=b"User-agent: *\nDisallow: /Issues/\n")
  with self.assertRaisesRegex(StopNetwork,"robots_disallow"):f.fetch(H,"pdf")
  self.assertEqual(f.raw.call_count,1)
 def test_robots_503_stops(self):
  f=PublicFetcher();f.raw=Mock(side_effect=StopNetwork("http_503"))
  with self.assertRaisesRegex(StopNetwork,"http_503"):f.fetch(H,"pdf")
  self.assertEqual(f.raw.call_count,1)
 def test_report_received_resume(self):
  c=combine(R,[observation(cover_issue_number="8",cover_issue_date="1991-02-02")])
  out=report(R,c,received=[key(R[0])],completed=["year:1991"])
  self.assertEqual(out["summary"],{"original_received_separately":1,"missing_link":1,"preview_link_pending_pdf":1})
  out=report(R,c,out);self.assertEqual(out["summary"]["original_received_separately"],1);self.assertEqual(len(out["next_queries"]),1)
 def test_wrong_snapshot(self):
  with self.assertRaisesRegex(ValueError,"Wrong previous snapshot"):combine(R,[],{"metadata_sha256":"wrong"})
if __name__=="__main__":unittest.main()
