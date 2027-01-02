"""Zero-cost official LDBIS candidate register, no network, no source text.
Accept only operator or hosted public-index observations. Never promote URLs
into original Gazette issue coverage or legal authority. No automatic mirror.
"""
import argparse, datetime as dt, json, re
from pathlib import Path
from urllib.parse import urlsplit, parse_qsl, urlencode, urlunsplit, unquote
HOST='ldbis.pravda.gov.mk'
TOPICS={'parnicna','notariat','izvrsuvanje','obligacioni','krivicna','rabotni','upravni','javnoobvinitelstvo','vonparnicna','registri','drugo'}
KINDS={'registry_entry_preview','pdf_viewer_preview','pdf_link_preview','registry_index_preview','ministry_pdf_preview','ministry_index_preview'}
MINISTRY_HOSTS={'arhiva.pravda.gov.mk','www.pravda.gov.mk','pravda.gov.mk','portal.mdt.gov.mk'}
STATUS={'review_status':'PRIVATE_HOLD','original_bytes_verified':False,'complete_gazette_issue_verified':False,'legal_authority_approved':False,'current_law_eligible':False,'runtime_eligible':False,'bulk_reuse_authorized':False,'paid_route_used':False}
FILENAME=re.compile(r'/PdfFiles/[a-z0-9]{16,64}\.pdf\Z',re.I)
def normalized(raw,kind):
 try:
  p=urlsplit(raw)
  if p.scheme!='https' or p.username or p.password or p.port:return None
  if kind in ('ministry_pdf_preview','ministry_index_preview'):
   if p.netloc not in MINISTRY_HOSTS or p.query:return None
   decoded=unquote(p.path)
   if any(part in ('..','.') for part in decoded.split('/')) or '\\' in decoded:return None
   if kind=='ministry_index_preview':
    if p.netloc!='arhiva.pravda.gov.mk' or not re.fullmatch(r'/resursi/[0-9]+/[0-9]+',decoded):return None
   else:
    if not re.fullmatch(r'/(?:upload/(?:documents|exams)|post-body-files)/[^/\r\n]+\.pdf',decoded,re.I):return None
   return urlunsplit(('https',p.netloc,p.path,'',''))
  if p.netloc!=HOST:return None
  query=parse_qsl(p.query,keep_blank_values=True,strict_parsing=True) if p.query else []
  if kind=='registry_entry_preview':
   if p.path!='/PregledNaZakon.aspx' or len(query)!=1 or query[0][0]!='id' or not re.fullmatch(r'[1-9][0-9]{0,8}',query[0][1]):return None
   return urlunsplit(('https',HOST,p.path,urlencode(query),''))
  if kind=='registry_index_preview':
   if p.path not in ('/','/Prebaruvanje.aspx','/Revidirani.aspx') or query:return None
   return urlunsplit(('https',HOST,p.path,'',''))
  if kind=='pdf_viewer_preview':
   if p.path!='/pdf.js/web/viewer.html' or len(query)!=1 or query[0][0]!='file' or not FILENAME.fullmatch(query[0][1]):return None
   return urlunsplit(('https',HOST,p.path,urlencode(query),''))
  if kind=='pdf_link_preview':
   if not FILENAME.fullmatch(p.path) or query:return None
   return urlunsplit(('https',HOST,p.path,'',''))
 except (ValueError,TypeError,AttributeError):return None
 return None
def safe_date(s):
 try:return isinstance(s,str) and dt.date.fromisoformat(s).isoformat()==s
 except (ValueError,TypeError):return False
def observation(x):
 if not isinstance(x,dict) or not set(x).issubset({'url','kind','topic','label','observed_on','edition_number','edition_date','edition_evidence','registry_reported_entry_into_force','registry_reported_application','last_direct_http_status'}):raise ValueError('Unexpected observation fields; do not persist raw snippets or text')
 kind=x.get('kind');topic=x.get('topic');url=normalized(x.get('url'),kind);label=x.get('label')
 if kind not in KINDS or topic not in TOPICS or not url or not isinstance(label,str) or not 1<=len(label)<=180 or '\n' in label or not safe_date(x.get('observed_on')):raise ValueError('Untrusted or incomplete observation')
 r={'url':url,'kind':kind,'topic':topic,'label':label,'observed_on':x['observed_on'],'evidence_origin':'hosted_public_search_preview','direct_retrieval_status':'UNVERIFIED_IN_CLOUD',**STATUS}
 if 'edition_number' in x or 'edition_date' in x:
  e=x.get('edition_evidence')
  if e not in ('EXPLICIT_REGISTRY_PUBLICATION_FIELDS','EXPLICIT_PDF_PREVIEW_HEADER') or (kind=='registry_entry_preview')!=(e=='EXPLICIT_REGISTRY_PUBLICATION_FIELDS') or kind in ('registry_index_preview','ministry_index_preview') or not re.fullmatch(r'[1-9][0-9]{0,3}',str(x.get('edition_number',''))) or not safe_date(x.get('edition_date')):raise ValueError('Edition cannot be inferred')
  r.update(edition_number=str(x['edition_number']),edition_date=x['edition_date'],edition_evidence=e)
 for k in ('registry_reported_entry_into_force','registry_reported_application'):
  if k in x:
   if kind!='registry_entry_preview' or not safe_date(x[k]):raise ValueError('Date is not explicit registry metadata')
   r[k]=x[k]
 if 'last_direct_http_status' in x:
  if x['last_direct_http_status'] not in (403,404,429,500,502,503,504):raise ValueError('Unverified HTTP status cannot establish download')
  r['last_direct_http_status']=x['last_direct_http_status']
  r['direct_retrieval_status']='DIRECT_HTTP_FAILURE'
 return r
def merge(observations,previous=None):
 rows={}
 def add(x):
  key=(x['url'],x['topic'])
  row=rows.setdefault(key,{'url':x['url'],'topic':x['topic'],'kind':x['kind'],'observations':[]})
  if x not in row['observations']:row['observations'].append(x)
 if previous:
  if previous.get('schema')!='aiadvokat-ldbis-public-candidates-r99/v1' or previous.get('review_status')!='PRIVATE_HOLD':raise ValueError('Unknown prior ledger')
  for row in previous['records']:
   for x in row['observations']:
    raw={k:v for k,v in x.items() if k in {'url','kind','topic','label','observed_on','edition_number','edition_date','edition_evidence','registry_reported_entry_into_force','registry_reported_application','last_direct_http_status'}}
    add(observation(raw))
 for x in observations:add(observation(x))
 out=[]
 for row in sorted(rows.values(),key=lambda x:(x['topic'],x['url'])):
  obs=row['observations'];ids={(x.get('edition_number'),x.get('edition_date')) for x in obs if x.get('edition_date')}
  dates={(x.get('registry_reported_entry_into_force'),x.get('registry_reported_application')) for x in obs if x.get('registry_reported_entry_into_force') or x.get('registry_reported_application')}
  row.update(conflict=len(ids)>1 or len(dates)>1,**STATUS);out.append(row)
 return {'schema':'aiadvokat-ldbis-public-candidates-r99/v1','review_status':'PRIVATE_HOLD','cost_mkd':0,'network_requests':0,'original_pdf_count_added':0,'complete_gazette_issues_added':0,'registry_records':sum(x['kind']=='registry_entry_preview' for x in out),'pdf_candidates':sum(x['kind'].startswith('pdf_') or x['kind']=='ministry_pdf_preview' for x in out),'index_records':sum(x['kind'] in ('registry_index_preview','ministry_index_preview') for x in out),'record_count':len(out),'unique_urls':len({x['url'] for x in out}),'records':out,'governance':STATUS}
def main():
 p=argparse.ArgumentParser();p.add_argument('--observations',type=Path,required=True);p.add_argument('--previous',type=Path);p.add_argument('--output',type=Path,required=True);p.add_argument('--module-output',type=Path);a=p.parse_args()
 data=merge(json.loads(a.observations.read_text()),json.loads(a.previous.read_text()) if a.previous else None)
 a.output.parent.mkdir(parents=True,exist_ok=True);tmp=a.output.with_suffix(a.output.suffix+'.tmp');tmp.write_text(json.dumps(data,ensure_ascii=False,indent=2)+'\n');tmp.replace(a.output)
 if a.module_output:
  a.module_output.write_text('// Generated from R99 public metadata candidates. No legal texts or current-law claim.\nexport const freeSourceCandidatesR99='+json.dumps(data,ensure_ascii=False,separators=(',',':'))+';\n')
 print(json.dumps({k:v for k,v in data.items() if k!='records'},ensure_ascii=False))
if __name__=='__main__':main()
