#!/usr/bin/env python3
"""Local-only statute extraction from the exact R89 three scoped acts.
No full issue, personal notices, PDFs or text are written to the repository.
The private JSON is working extraction, not a certified statutory text.
"""
import argparse, hashlib, json, re, sys
from pathlib import Path
import fitz

EXPECTED={
 '151/2026':'61e5f84906ab586df3bea07d74967f3827c8ef5fc40cd7f3775bef80bdd21fa7',
 '72/2016':'803008db61114ae3aad8513eff73d3142b9e6520df0309bc697b21257be7ed82',
}
ID_RE=re.compile(r'(?m)^\s*Член\s*([0-9]+)\s*$')
TITLE=re.compile(r'(?m)^\s*З\s+А\s+К\s+О\s+Н\s*$')
HEAD=re.compile(r'(?m)^\s*(?:Стр\.\s*\d+\s*-\s*Бр\.\s*\d+|Бр\.\s*\d+\s*-\s*Стр\.\s*\d+|\d+\s+(?:јули|април)\s+(?:2026|2016))\s*$')
SCOPES=[
 ('151/2026',2194,2,2,59,2,519),
 ('72/2016',2060,3,1,39,1,184),
 ('72/2016',2061,75,1,122,1,269),
]
def sha_bytes(b):return hashlib.sha256(b).hexdigest()
def extract(doc,scope):
 issue,act,first,first_col,last,last_col,count=scope
 if doc.needs_pass or not (doc.permissions & fitz.PDF_PERM_COPY):
  raise ValueError('Document copy restriction; no extraction')
 chunks=[];locators=[]
 for page_no in range(first,last+1):
  p=doc[page_no-1];w,h=p.rect.width,p.rect.height
  for col,(x0,x1) in enumerate([(25,w/2),(w/2,w-25)],1):
   if (page_no==first and col<first_col) or (page_no==last and col>last_col):continue
   t=p.get_text('text',clip=fitz.Rect(x0,35,x1,h-20))
   t=HEAD.sub('',t)
   if page_no==first and col==first_col:
    m=TITLE.search(t)
    if not m:raise ValueError('Statute title boundary missing')
    t=t[m.start():]
   for m in ID_RE.finditer(t):
    locators.append({'article':int(m.group(1)),'pdf_page':page_no,'column':col})
   chunks.append(t.strip())
 text='\n'.join(chunks)+'\n'
 if [m['article'] for m in locators]!=list(range(1,count+1)):raise ValueError('Unexpected article sequence')
 if not text.rstrip().endswith('сила.') and not text.rstrip().endswith('овој закон.'):raise ValueError('Unexpected final statute boundary')
 return text,locators

def main():
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--pdf151',type=Path,required=True);p.add_argument('--pdf72',type=Path,required=True);p.add_argument('--output',type=Path,required=True);p.add_argument('--manifest',type=Path);p.add_argument('--bootstrap-pins',action='store_true',help='Generate candidate hashes for human review; do not use on another source')
 a=p.parse_args()
 if bool(a.manifest)==a.bootstrap_pins:p.error('Choose exactly one manifest validation or initial pin review')
 # Never write text bundles inside source checkout by default. Require output to be outside repository.
 root=Path(__file__).resolve().parents[1]
 out=a.output.resolve()
 if out==root or root in out.parents:p.error('Private extraction output must be outside source checkout')
 files={'151/2026':a.pdf151,'72/2016':a.pdf72}
 for issue,source in files.items():
  if sha_bytes(source.read_bytes())!=EXPECTED[issue]:p.error('Exact source PDF hash mismatch')
 manifest=json.loads(a.manifest.read_text(encoding='utf8')) if a.manifest else None
 if manifest and (manifest.get('schema')!='aiadvokat-gazette-consolidator-bridge-r91/v1' or manifest.get('review_status')!='PRIVATE_HOLD'):p.error('Wrong review manifest')
 out.mkdir(parents=True,exist_ok=True);pins=[]
 docs={k:fitz.open(v) for k,v in files.items()}
 try:
  for scope in SCOPES:
   issue,act,*_=scope;source_sha=EXPECTED[issue]
   source_id='sv-'+issue.replace('/','-')+'-'+source_sha[:16];act_id=source_id+'-act-'+str(act)
   text,locators=extract(docs[issue],scope)
   pin={'act_id':act_id,'source_sha256':source_sha,'text_sha256':sha_bytes(text.encode('utf8')),'text_chars':len(text),'article_count':len(locators)}
   if manifest:
    actrow=next((x for x in manifest['acts'] if x['act_id']==act_id),None)
    if not actrow or any(actrow[k]!=pin[k] for k in ('text_sha256','text_chars','article_count')) or actrow['article_locators']!=locators:raise ValueError('Manifest pin or locator mismatch')
   pins.append(pin)
   if manifest:
    bundle={'schema':'aiadvokat-gazette-private-act-r91/v1','review_status':'PRIVATE_HOLD',**pin,'source_id':source_id,'article_locators':locators,'extraction_profile':'R91_NATIVE_SCOPED_COLUMNS_V1','text':text,'legal_applicability_verified':False,'current_law_eligible':False,'publishable':False}
    (out/(act_id+'.private.json')).write_text(json.dumps(bundle,ensure_ascii=False,indent=2)+'\n',encoding='utf8')
 finally:
  for d in docs.values():d.close()
 (out/'extraction-pins.json').write_text(json.dumps(pins,indent=2)+'\n',encoding='utf8')
 print(json.dumps({'status':'PRIVATE_HOLD','source_documents':len(files),'article_count':sum(x['article_count'] for x in pins),'act_count':len(pins),'pins':pins},ensure_ascii=False))
if __name__=='__main__':main()
