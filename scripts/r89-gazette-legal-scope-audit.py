#!/usr/bin/env python3
"""Local source-bound readability and locator review only; no PDF or law text exported.
Only specified Macedonian statutory columns are searched. No personal notices/ads.
"""
import argparse, fitz, hashlib, json, sqlite3, re, unicodedata
from pathlib import Path

def norm(t):
 t=unicodedata.normalize('NFKC',t).replace('\u00ad','')
 t=re.sub(r'(?<=[А-Яа-яЀ-ӿ])-\s*\n\s*(?=[А-Яа-яЀ-ӿ])','',t)
 return ' '.join(t.split())
def audit(files):
 scopes=[{'issue':'151/2026','act':2194,'title':'Закон за парничната постапка','first':2,'first_col':2,'last':59,'last_col':2,'count':519},{'issue':'72/2016','act':2060,'title':'Закон за нотаријатот','first':3,'first_col':1,'last':39,'last_col':1,'count':184},{'issue':'72/2016','act':2061,'title':'Закон за извршување','first':75,'first_col':1,'last':122,'last_col':1,'count':269}]
 expected={'151/2026':'61e5f84906ab586df3bea07d74967f3827c8ef5fc40cd7f3775bef80bdd21fa7','72/2016':'803008db61114ae3aad8513eff73d3142b9e6520df0309bc697b21257be7ed82'}
 for k,v in files.items():assert hashlib.sha256(v.read_bytes()).hexdigest()==expected[k], 'Incorrect source binary'
 docs={k:fitz.open(v) for k,v in files.items()};qdb=sqlite3.connect(':memory:');qdb.execute('CREATE VIRTUAL TABLE scoped_legal_columns USING fts5(issue UNINDEXED, act UNINDEXED, page UNINDEXED, col UNINDEXED, text, tokenize="unicode61")')
 proof={'scope':'PRIVATE_REVIEW_ONLY','source_files':[],'acts':[],'queries':[],'runtime_eligible':False,'current_law_eligible':False,'source_documents_republished':False,'ads_and_pardon_notices_indexed':False,'page_quality':'native text detection; not proof of complete/correct OCR or legal applicability'}
 for issue,f in files.items():
  d=docs[issue];counts=[]
  for p in d:
   s=p.get_text('text');counts.append(sum(c.isalpha() for c in s)>=10);del s
  proof['source_files'].append({'issue':issue,'sha256':expected[issue],'size_bytes':f.stat().st_size,'page_count':len(d),'native_readable_pages':sum(counts),'nonreadable_or_nontext_pages':len(d)-sum(counts)})
 for scope in scopes:
  d=docs[scope['issue']];marks=[];columns=0
  for pno in range(scope['first'],scope['last']+1):
   p=d[pno-1];w=p.rect.width;h=p.rect.height
   for col,(x0,x1) in enumerate([(25,w/2),(w/2,w-25)],1):
    if pno==scope['first'] and col<scope['first_col'] or pno==scope['last'] and col>scope['last_col']:continue
    t=p.get_text('text',clip=fitz.Rect(x0,35,x1,h-20))
    t=re.sub(r'(?m)^\s*(?:Стр\.\s*\d+\s*-\s*Бр\.\s*\d+|Бр\.\s*\d+\s*-\s*Стр\.\s*\d+|\d+\s+(?:јули|април)\s+(?:2026|2016))\s*$','',t)
    qdb.execute('INSERT INTO scoped_legal_columns VALUES(?,?,?,?,?)',(scope['issue'],str(scope['act']),pno,col,norm(t)));columns+=1
    for m in re.finditer(r'(?m)^\s*Член\s*([0-9]+)\s*$',t):marks.append({'article':int(m.group(1)),'pdf_page':pno,'column':col})
  assert [m['article'] for m in marks]==list(range(1,scope['count']+1)), (scope['issue'],scope['act'],len(marks))
  proof['acts'].append({**scope,'columns_indexed_private':columns,'article_heading_count':len(marks),'sequence_verified':True,'article_locators':marks})
 for act,query in [(2194,'"електронски квалификуван потпис"'),(2194,'"првостепена пресуда"'),(2060,'нотар'),(2061,'извршител')]:
  rows=qdb.execute('SELECT page,col FROM scoped_legal_columns WHERE scoped_legal_columns MATCH ? AND act=? ORDER BY page,col',(query,str(act))).fetchall();assert rows,(act,query)
  proof['queries'].append({'act':act,'query':query,'matching_columns':len(rows),'sample_page_column_locations':rows[:12]})
 qdb.close();[d.close() for d in docs.values()];proof['total_locators']=sum(x['article_heading_count'] for x in proof['acts']);proof['total_columns']=sum(x['columns_indexed_private'] for x in proof['acts']);return proof
if __name__=='__main__':
 p=argparse.ArgumentParser();p.add_argument('--pdf151',type=Path,required=True);p.add_argument('--pdf72',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args();b=audit({'151/2026':a.pdf151,'72/2016':a.pdf72});a.output.write_text(json.dumps(b,ensure_ascii=False,indent=2)+'\n');print(json.dumps({k:v if k!='acts' else [{n:x[n] for n in ('issue','act','title','article_heading_count','columns_indexed_private','sequence_verified')} for x in v] for k,v in b.items()},ensure_ascii=False,indent=2))
