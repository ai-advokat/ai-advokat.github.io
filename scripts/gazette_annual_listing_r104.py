#!/usr/bin/env python3
"""Parse user-provided public archive Markdown links, never fetch or execute them."""
import argparse,hashlib,json,re
from pathlib import Path
from gazette_discover import load_catalog,normal_url
MONTHS={x:i for i,x in enumerate(('јануари','февруари','март','април','мај','јуни','јули','август','септември','октомври','ноември','декември'),1)}
LINE=re.compile(r'^\[(СЛУЖБЕН\s+(?:ВЕСНИК|ЛИСТ)\s+НА\s+[^\[\]\d]+?)\s+(\d{1,4})\]\((https://[^\s)]+)\)$',re.I)
def parse(raw,year,rows,allow_catalogue_mismatch_hold=False):
 if not 1944<=year<=2017:raise ValueError('Historical pinned catalogue only; later years need separate operator listing')
 sha=hashlib.sha256(raw).hexdigest();month=None;out=[];seen_urls=set();seen_issues=set();matched_issues=set();held=[]
 for line in raw.decode('utf-8-sig').splitlines():
  line=line.strip()
  if line.startswith('## '):
   month=MONTHS.get(line[3:].strip().casefold())
   if not month:raise ValueError('Unknown month')
   continue
  if not line.startswith('['):continue
  m=LINE.fullmatch(line)
  if not m or month is None:raise ValueError('Malformed or unscoped archive link')
  typ=' '.join(m[1].upper().split());num=str(int(m[2]));url=normal_url(m[3])
  if not url or url in seen_urls or (typ,num) in seen_issues:raise ValueError('Invalid or duplicate archive link/issue')
  matches=[r for r in rows if r['year']==year and r['publication_type']==typ and str(r['issue_number'])==num and int(r['issue_date'][5:7])==month]
  seen_urls.add(url);seen_issues.add((typ,num))
  if len(matches)!=1:
   if not allow_catalogue_mismatch_hold:raise ValueError(f'Pinned catalogue mismatch: {year}/{num}/{month} {typ}')
   held.append({'url':url,'observed_year':year,'observed_month':month,'observed_issue_number':num,'observed_publication_type':typ,'reason':'PINNED_CATALOGUE_NO_UNIQUE_MATCH'})
   out.append({'url':url,'evidence_url':url,'discovery_method':'operator_public_url'})
   continue
  matched_issues.add((typ,num))
  out.append({'url':url,'evidence_url':url,'discovery_method':'operator_public_url','listing_sha256':sha,'observed_year':year,'observed_month':month,'observed_issue_number':num,'observed_publication_type':typ})
 if not out:raise ValueError('No scoped links')
 expected={(r['publication_type'],str(r['issue_number'])) for r in rows if r['year']==year}
 return out,{'year':year,'source_sha256':sha,'observed_unique_links':len(out),'expected_issue_count':len(expected),'all_catalogue_identities_have_listing_link':matched_issues==expected and not held,'all_months_match_pinned_index':not held,'matched_listing_identities':len(matched_issues),'held_listing_items':held,'cover_identity_verified_by_listing':False,'all_pdf_originals_received':False,'bulk_download_authorized':False}
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--listing',type=Path,required=True);p.add_argument('--year',type=int,required=True);p.add_argument('--index',type=Path,required=True);p.add_argument('--observations',type=Path,required=True);p.add_argument('--report',type=Path,required=True);p.add_argument('--allow-catalogue-mismatch-hold',action='store_true');a=p.parse_args()
 data,report=parse(a.listing.read_bytes(),a.year,load_catalog(a.index),a.allow_catalogue_mismatch_hold);a.observations.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');a.report.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n');print(json.dumps(report,ensure_ascii=False))
