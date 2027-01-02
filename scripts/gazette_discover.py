#!/usr/bin/env python3
"""Discover official Gazette PDF candidates, not legal authority.

Default mode is offline. Search-engine results come from an authorized search
provider; never automate a search provider's HTML or bypass access restrictions.
Optional public archive crawl and PDF validation are bounded, robots-aware,
TLS-verified, and halt at a rate-limit/access/server failure.
"""
import argparse
import datetime as dt
import hashlib
import json
import re
import ssl
import tempfile
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
from collections import defaultdict
from html.parser import HTMLParser
from pathlib import Path
from gazette_open_data_backfill import EXPECTED_SHA256, canonicalize, read_rows

HOSTS = {"slvesnik.com.mk", "www.slvesnik.com.mk"}
ARCHIVE = "https://www.slvesnik.com.mk/besplaten-pristap-do-izdanija.nspx"
PDF_PATH = re.compile(r"/Issues/[0-9a-fA-F]{32}\.pdf\Z", re.I)
UA = "AIAdvokatGazetteDiscovery/1.0"
MAX_HTML = 2 * 1024 * 1024
MAX_PDF = 40 * 1024 * 1024
GATES = {"runtime_eligible": False, "current_law_eligible": False, "pdf_redistribution_authorized": False, "complete_issue_verified": False}


def normal_url(raw, kind="pdf"):
    try:
        p = urllib.parse.urlsplit(raw)
        if p.scheme != "https" or p.hostname not in HOSTS or p.netloc.lower() not in HOSTS:
            return None
        if kind == "pdf":
            if not PDF_PATH.fullmatch(p.path) or p.query:
                return None
        elif kind == "archive":
            if p.path.lower() != "/besplaten-pristap-do-izdanija.nspx":
                return None
            if p.query and not re.fullmatch(r"(?:year|godina)=\d{4}", p.query, re.I):
                return None
        elif kind == "robots":
            if p.path != "/robots.txt" or p.query:
                return None
        else:
            return None
        # Aliases are distinct fetch endpoints; case of path matters. Fragment
        # is a browser page locator, not a distinct PDF.
        return urllib.parse.urlunsplit(("https", p.hostname, p.path, p.query, ""))
    except (ValueError, AttributeError, TypeError):
        return None


def identity(row):
    return [row["publication_type"], str(row["issue_number"]), row["issue_date"]]


def key(row):
    return "|".join(identity(row))


def load_catalog(path):
    data = path.read_bytes()
    if hashlib.sha256(data).hexdigest() != EXPECTED_SHA256:
        raise ValueError("Unverified XLSX")
    rows = canonicalize(read_rows(path))
    if len(rows) != 8638:
        raise ValueError("Unexpected unique count")
    return rows


def candidate(raw, rows):
    url = normal_url(raw.get("url"), "pdf")
    if not url:
        return None
    kind = raw.get("discovery_method")
    if kind not in {"public_search_preview", "public_archive_link", "operator_public_url"}:
        return None
    evidence = raw.get("evidence_url")
    if kind == "public_archive_link":
        evidence = normal_url(evidence, "archive")
    else:
        evidence = normal_url(evidence, "pdf")
        if evidence != url:
            return None
    if not evidence:
        return None
    out = {"url": url, "discovery_method": kind, "evidence_url": evidence,
           "status": "url_only_unverified", "catalogue_candidates": [], **GATES}
    if kind=="operator_public_url" and raw.get("listing_sha256"):
        year=raw.get("observed_year");month=raw.get("observed_month");number=str(raw.get("observed_issue_number",""));typ=raw.get("observed_publication_type")
        if not re.fullmatch(r"[a-f0-9]{64}",str(raw.get("listing_sha256",""))) or type(year)!=int or type(month)!=int or not 1944<=year<=2017 or not 1<=month<=12 or not re.fullmatch(r"[0-9]{1,4}",number):
            return None
        matches=[r for r in rows if r["year"]==year and str(r["issue_number"])==str(int(number)) and r["publication_type"]==typ and int(r["issue_date"][5:7])==month]
        if len(matches)!=1:return None
        out.update(listing_sha256=raw["listing_sha256"],observed_year=year,observed_month=month,observed_issue_number=str(int(number)),observed_publication_type=typ,catalogue_candidates=[identity(matches[0])],status="operator_listing_identity_pending_pdf")
        return out
    number, date = str(raw.get("cover_issue_number", "")), raw.get("cover_issue_date")
    if re.fullmatch(r"[0-9]{1,4}", number):
        try:
            if not isinstance(date, str) or dt.date.fromisoformat(date).isoformat() != date:
                raise ValueError()
        except (ValueError, TypeError):
            return out
        matches = [r for r in rows if str(r["issue_number"]) == str(int(number)) and r["issue_date"] == date]
        typ = raw.get("cover_publication_type")
        if typ and any(r["publication_type"] == typ for r in matches):
            matches = [r for r in matches if r["publication_type"] == typ]
        out.update(cover_issue_number=str(int(number)), cover_issue_date=date,
                   catalogue_candidates=[identity(r) for r in matches],
                   status="preview_identity_pending_pdf" if len(matches)==1 else
                          "ambiguous_preview" if matches else "preview_outside_catalogue")
    return out


class Links(HTMLParser):
    def __init__(self, page):
        super().__init__()
        self.page=page; self.pdfs=set(); self.archives=set()
    def handle_starttag(self, tag, attrs):
        if tag.lower() != "a":
            return
        href=dict(attrs).get("href")
        if not href:
            return
        url=urllib.parse.urljoin(self.page,href)
        p=normal_url(url,"pdf"); a=normal_url(url,"archive")
        if p: self.pdfs.add(p)
        if a: self.archives.add(a)


class StopNetwork(Exception): pass


class NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req, fp, code, msg, headers, newurl):
        # No redirect is followed blindly. A new evidenced URL can be checked
        # in a later explicit run; no login redirects or origin alias retries.
        raise StopNetwork(f"redirect_{code}")


class PublicFetcher:
    def __init__(self, max_requests=8, delay=3.0):
        self.limit=max_requests; self.delay=max(delay, 3.0)
        self.requests=0; self.last=0; self.robots={}
        self.opener=urllib.request.build_opener(
            urllib.request.HTTPSHandler(context=ssl.create_default_context()), NoRedirect())
    def raw(self, url, kind, cap):
        if normal_url(url,kind)!=url:
            raise StopNetwork("unapproved_url")
        if self.requests>=self.limit:
            raise StopNetwork("request_budget")
        time.sleep(max(0,self.delay-(time.monotonic()-self.last)))
        self.requests+=1; self.last=time.monotonic()
        req=urllib.request.Request(url,headers={"User-Agent":UA,"Accept":"application/pdf" if kind=="pdf" else "text/plain,text/html"})
        try:
            with self.opener.open(req,timeout=20) as response:
                if response.status!=200:
                    raise StopNetwork(f"http_{response.status}")
                if int(response.headers.get("Content-Length","0"))>cap:
                    raise StopNetwork("size_limit")
                data=response.read(cap+1)
                if len(data)>cap: raise StopNetwork("size_limit")
                return data
        except urllib.error.HTTPError as e:
            raise StopNetwork(f"http_{e.code}") from None
        except (urllib.error.URLError, TimeoutError, OSError, ValueError):
            raise StopNetwork("connection_or_tls_failure") from None
    def fetch(self, url, kind):
        host=urllib.parse.urlsplit(url).hostname
        if host not in self.robots:
            robots_url=f"https://{host}/robots.txt"
            raw=self.raw(robots_url,"robots",MAX_HTML)
            # A login page/challenge isn't a valid robots file.
            txt=raw.decode("utf8","replace")
            if "<html" in txt.lower() or "<!doctype" in txt.lower():
                raise StopNetwork("robots_unverified")
            parser=urllib.robotparser.RobotFileParser()
            parser.parse(txt.splitlines()); self.robots[host]=parser
        rp=self.robots[host]
        if not rp.can_fetch(UA,url):
            raise StopNetwork("robots_disallow")
        delay=rp.crawl_delay(UA)
        rate=rp.request_rate(UA)
        if delay: self.delay=max(self.delay,delay)
        if rate and rate.requests>0: self.delay=max(self.delay,rate.seconds/rate.requests)
        return self.raw(url,kind,MAX_PDF if kind=="pdf" else MAX_HTML)


def network_crawl(fetcher, pages, previous=None):
    old=(previous or {}).get("archive_cursor",{})
    pending=[x for x in old.get("pending",[ARCHIVE]) if normal_url(x,"archive")==x]
    seen={x for x in old.get("seen",[]) if normal_url(x,"archive")==x}; found=[]; newly_seen=0
    try:
        while pending and newly_seen<pages:
            page=pending[0]
            if page in seen: pending.pop(0);continue
            body=fetcher.fetch(page,"archive")
            pending.pop(0);seen.add(page);newly_seen+=1
            parser=Links(page); parser.feed(body.decode("utf8","replace"))
            for url in sorted(parser.pdfs):
                found.append({"url":url,"discovery_method":"public_archive_link","evidence_url":page})
            pending.extend(sorted(parser.archives-seen-set(pending)))
        return found, "archive_links_read", {"pending":pending,"seen":sorted(seen)}
    except StopNetwork as e:
        return found, str(e), {"pending":pending,"seen":sorted(seen)}


def verify_candidates(candidates, rows, fetcher, output_dir, limit):
    # This is not an ingestion permission. It keeps only matching candidate PDF
    # bytes locally for controlled R89 review. No text or PDFs in GitHub.
    from gazette_batch_intake import read_pdf
    pairs=defaultdict(list)
    for r in rows: pairs[(str(r["issue_number"]),r["issue_date"])].append({**r,"scope":"historical_1944_2017"})
    output_dir.mkdir(parents=True,exist_ok=True)
    checked=0
    for c in candidates:
        if checked>=limit: break
        if c.get("download_verification",{}).get("status")=="header_match_pending_review": continue
        try:
            raw=fetcher.fetch(c["url"],"pdf")
        except StopNetwork as e:
            return checked,str(e)
        checked+=1
        if not raw.startswith(b"%PDF-"):
            c["download_verification"]={"status":"not_pdf"};continue
        digest=hashlib.sha256(raw).hexdigest()
        with tempfile.TemporaryDirectory() as t:
            path=Path(t)/"candidate.pdf";path.write_bytes(raw)
            result=read_pdf(path,pairs)
        # Full-issue completeness is separate from a readable cover. Act-only
        # copies can have the same issue/date; no automatic full-issue claim.
        expected=c.get("catalogue_candidates",[])
        if not result.get("identity"):
            c["download_verification"]={"status":result["status"],"sha256":digest};continue
        actual=identity(result["identity"])
        if expected and actual not in expected:
            c["download_verification"]={"status":"identity_conflict","sha256":digest};continue
        c["download_verification"]={k:v for k,v in result.items() if k!="error_category"}
        c["catalogue_candidates"]=[actual]
        c["status"]="pdf_cover_matched_pending_review"
        (output_dir/f"{digest}.pdf").write_bytes(raw)
    return checked,"bounded_complete"


def extract_search_urls(text):
    """Parse authorized search output; only URLs, never search snippets, are retained."""
    urls=set()
    for raw in re.findall(r"https://[^\s<>\)\]\"']+",text):
        url=normal_url(raw.rstrip(".,;"),"pdf")
        if url: urls.add(url)
    return [{"url":x,"evidence_url":x,"discovery_method":"public_search_preview"} for x in sorted(urls)]


def combine(rows, inputs, previous=None):
    pool={}
    if previous:
        if previous.get("metadata_sha256")!=EXPECTED_SHA256: raise ValueError("Wrong previous snapshot")
        for x in previous.get("candidates",[]):
            if normal_url(x.get("url"))==x.get("url"):
                pool[x["url"]]=x
    for item in inputs:
        x=candidate(item,rows)
        if not x: continue
        existing=pool.get(x["url"])
        if not existing:
            pool[x["url"]]=x
        elif existing.get("status")=="url_only_unverified" and x.get("catalogue_candidates"):
            pool[x["url"]]=x
        elif existing.get("status")=="operator_listing_identity_pending_pdf" and x.get("status")=="preview_identity_pending_pdf" and existing.get("catalogue_candidates")==x.get("catalogue_candidates"):
            pool[x["url"]]=x
        elif existing.get("catalogue_candidates") and x.get("catalogue_candidates") and existing["catalogue_candidates"]!=x["catalogue_candidates"]:
            # Never replace conflicting evidence or promote a preview.
            existing["status"]="conflicting_discovery_hints"
            existing["catalogue_candidates"]=sorted({tuple(y) for y in existing["catalogue_candidates"]+x["catalogue_candidates"]})
    for x in pool.values(): x.update(GATES)
    return sorted(pool.values(),key=lambda x:x["url"])


def report(rows,candidates,previous=None,completed=(),received=()):
    byid=defaultdict(list)
    for c in candidates:
        for i in c.get("catalogue_candidates",[]): byid["|".join(i)].append(c)
    received=set(received) | {"|".join(x["identity"]) for x in (previous or {}).get("coverage",[]) if x.get("status")=="original_received_separately"}
    searched=set(previous.get("completed_query_ids",[]) if previous else [])|set(completed)
    coverage=[]; queries=[]
    for r in sorted(rows,key=lambda x:(x["issue_date"],int(x["issue_number"]),x["publication_type"])):
        i=key(r); matched=byid[i]
        if i in received: status="original_received_separately"
        elif any(x.get("status")=="pdf_cover_matched_pending_review" for x in matched): status="pdf_cover_matched_pending_review"
        elif any(x.get("status")=="preview_identity_pending_pdf" for x in matched): status="preview_link_pending_pdf"
        elif any(x.get("status")=="operator_listing_identity_pending_pdf" for x in matched): status="operator_listing_link_pending_pdf"
        elif matched: status="ambiguous_or_conflicting_link"
        else: status="missing_link"
        coverage.append({"identity":identity(r),"status":status,"candidate_urls":sorted(x["url"] for x in matched),**GATES})
        if status in {"missing_link","ambiguous_or_conflicting_link"} and i not in searched:
            date=dt.date.fromisoformat(r["issue_date"])
            queries.append({"id":i,"query":f'site:slvesnik.com.mk/Issues/ filetype:pdf "Број {r["issue_number"]}" "{date.year}"', "expected_identity":identity(r)})
    # Round-robin year-wide searches expose many URLs, then exact issue work.
    # A year with every pinned identity linked does not need another broad
    # search. Preserve completed search IDs separately from listing coverage.
    fully_linked_years=[]
    for y in sorted({r["year"] for r in rows}):
        scope=[x for x in coverage if int(x["identity"][2][:4])==y]
        if scope and all(x["status"] in {"operator_listing_link_pending_pdf","preview_link_pending_pdf","pdf_cover_matched_pending_review","original_received_separately"} for x in scope):fully_linked_years.append(y)
    annual=[{"id":f"year:{y}","query":f'site:slvesnik.com.mk/Issues/ filetype:pdf "СЛУЖБЕН ВЕСНИК" "{y}" "Број"', "expected_year":y} for y in sorted({r["year"] for r in rows}) if f"year:{y}" not in searched and y not in fully_linked_years]
    counts=defaultdict(int)
    for x in coverage: counts[x["status"]]+=1
    return {"status":"PRIVATE_HOLD","metadata_sha256":EXPECTED_SHA256,"historical_total":len(rows),
            "summary":dict(counts),"candidate_url_count":len(candidates),"candidates":candidates,
            "completed_query_ids":sorted(searched),"annual_link_coverage_years":fully_linked_years,"next_queries":(annual+queries)[:20],
            "unattempted_query_count":len(annual)+len(queries),"coverage":coverage,
            "legal_authority_approved":0,"production_changed":False}


def main():
    p=argparse.ArgumentParser(description=__doc__)
    p.add_argument("--index",type=Path,required=True);p.add_argument("--observations",type=Path,action="append",default=[])
    p.add_argument("--search-text",type=Path,action="append",default=[],help="Authorized search result output; snippets never retained")
    p.add_argument("--previous",type=Path);p.add_argument("--intake-ledger",type=Path)
    p.add_argument("--completed-query",action="append",default=[])
    p.add_argument("--crawl-public",action="store_true");p.add_argument("--verify-pdfs",type=Path)
    p.add_argument("--max-requests",type=int,default=6);p.add_argument("--max-pages",type=int,default=3);p.add_argument("--max-pdfs",type=int,default=2)
    p.add_argument("--output",type=Path,required=True)
    a=p.parse_args()
    if not 1<=a.max_requests<=20 or not 1<=a.max_pages<=10 or not 1<=a.max_pdfs<=5:p.error("Bounded network limits exceeded")
    rows=load_catalog(a.index)
    inputs=[]
    for f in a.observations: inputs.extend(json.loads(f.read_text(encoding="utf-8")))
    for f in a.search_text: inputs.extend(extract_search_urls(f.read_text(encoding="utf-8")))
    prev=json.loads(a.previous.read_text(encoding="utf-8")) if a.previous else None
    received=[]
    if a.intake_ledger:
        ledger=json.loads(a.intake_ledger.read_text(encoding="utf-8"))
        if ledger["metadata_sha256"]!=EXPECTED_SHA256:p.error("Wrong intake ledger")
        received=[key(r) for r in ledger["coverage"] if r.get("scope")=="historical_1944_2017" and r.get("candidate_hashes") and r.get("status")=="received_candidate"]
    fetcher=PublicFetcher(a.max_requests); network_status="offline"; verified=0
    cursor=(prev or {}).get("archive_cursor",{"pending":[ARCHIVE],"seen":[]})
    if a.crawl_public:
        found,network_status,cursor=network_crawl(fetcher,a.max_pages,prev);inputs.extend(found)
    candidates=combine(rows,inputs,prev)
    if a.verify_pdfs and network_status in {"offline","archive_links_read"}:
        verified,network_status=verify_candidates(candidates,rows,fetcher,a.verify_pdfs,a.max_pdfs)
    out=report(rows,candidates,prev,a.completed_query,received)
    out["archive_cursor"]=cursor
    out["network"]={"status":network_status,"requests":fetcher.requests,"pdfs_checked_this_run":verified}
    a.output.parent.mkdir(parents=True,exist_ok=True)
    tmp=a.output.with_suffix(a.output.suffix+".tmp")
    tmp.write_text(json.dumps(out,ensure_ascii=False,indent=2)+"\n",encoding="utf-8");tmp.replace(a.output)
    print(json.dumps({k:out[k] for k in ("status","historical_total","summary","candidate_url_count","unattempted_query_count","network")},ensure_ascii=False))

if __name__=="__main__": main()
