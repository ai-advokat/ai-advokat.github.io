#!/usr/bin/env python3
"""Private, local issue readability audit. No network or D1 writes, no text export.
A matched catalogue row + PDF header does not establish legal status or republication rights.
OCR (optional) is a draft observation only and requires locally installed Macedonian data.
"""
import argparse, hashlib, json, re, subprocess, tempfile, unicodedata
from pathlib import Path
from gazette_open_data_backfill import EXPECTED_SHA256, read_rows, canonicalize

MONTHS=('јануари','февруари','март','април','мај','јуни','јули','август','септември','октомври','ноември','декември')
def normalized(s): return ' '.join(unicodedata.normalize('NFKC',s).casefold().split())
def digest(b): return hashlib.sha256(b).hexdigest()
def run(args, timeout=60): return subprocess.run(args, check=True, capture_output=True, timeout=timeout).stdout

def audit(pdf, xlsx, number, date, publication_type, query='', ocr=False, tessdata=None):
    if digest(xlsx.read_bytes())!=EXPECTED_SHA256: raise ValueError('Unverified official metadata snapshot')
    rows=[r for r in canonicalize(read_rows(xlsx)) if (r['issue_number'],r['issue_date'],r['publication_type'])==(number,date,publication_type)]
    if len(rows)!=1: raise ValueError('Exact metadata identity not found')
    with pdf.open('rb') as f:
        if f.read(5)!=b'%PDF-': raise ValueError('Not a PDF')
    info=run(['pdfinfo',str(pdf)]).decode('utf-8','replace')
    count=int(re.search(r'^Pages:\s+(\d+)',info,re.M).group(1))
    if not 1<=count<=1500: raise ValueError('PDF page limit exceeded (1500)')
    if pdf.stat().st_size>150*1024*1024: raise ValueError('PDF size limit exceeded')
    copy_restricted=bool(re.search(r'copy:no',info,re.I))
    # Use existing text layer only. Do not alter source PDF or export extracted text.
    text=run(['pdftotext','-layout',str(pdf),'-'], timeout=180).decode('utf-8','replace')
    pages=text.split('\f'); pages=pages[:-1] if pages[-1]=='' else pages
    if len(pages)!=count: raise ValueError('Physical page mapping mismatch')
    lang_args=['--tessdata-dir',str(tessdata)] if tessdata else []
    if ocr and not copy_restricted:
        langs=run(['tesseract','--list-langs',*lang_args]).decode('utf-8','replace').splitlines()
        if 'mkd' not in langs: raise ValueError('Macedonian OCR language mkd is unavailable')
    records=[]; header=''; q=normalized(query)
    for i,t in enumerate(pages,1):
        method='native_text' if len(normalized(t))>=20 and sum(c.isalpha() for c in t)>=10 else 'no_readable_text'
        if method=='no_readable_text' and ocr and not copy_restricted:
            with tempfile.TemporaryDirectory() as tmp:
                base=Path(tmp)/'page'
                run(['pdftoppm','-f',str(i),'-l',str(i),'-r','220','-png','-singlefile',str(pdf),str(base)],timeout=60)
                t=run(['tesseract',str(base)+'.png','stdout','-l','mkd',*lang_args],timeout=90).decode('utf-8','replace')
            if len(normalized(t))>=20 and sum(c.isalpha() for c in t)>=10: method='ocr_pending_review'
        if i<=2: header+=' '+t
        canonical=normalized(t)
        records.append({'pdf_page':i,'method':method,'readable_characters':len(canonical),'text_sha256':digest(t.encode()) if canonical else None,'query_hits':canonical.count(q) if q and method!='no_readable_text' else 0})
    y,m,d=map(int,date.split('-')); cover=normalized(header)
    header_number=bool(re.search(r'\b(?:број|бр\.)\s*'+re.escape(number)+r'\b',cover))
    header_date=(f'{d} {MONTHS[m-1]} {y}' in cover or date in cover or f'{d:02d}.{m:02d}.{y}' in cover)
    native=sum(x['method']=='native_text' for x in records); draft=sum(x['method']=='ocr_pending_review' for x in records)
    return {'status':'PRIVATE_HOLD','source_origin':'operator_supplied_pdf','metadata_snapshot_sha256':EXPECTED_SHA256,'metadata_identity':{'publication_type':publication_type,'issue_number':number,'issue_date':date,'metadata_source_row':rows[0]['source_row']},'header_number_matches':header_number,'header_date_matches':header_date,'source_pdf_sha256':digest(pdf.read_bytes()),'pdf_pages':count,'native_readable_pages':native,'ocr_pending_pages':draft,'unreadable_pages':count-native-draft,'copy_restricted':copy_restricted,'physical_pdf_page_not_legal_article':True,'public_pdf_redistribution_authorized':False,'runtime_eligible':False,'current_law_eligible':False,'document_authenticity_requires_review':True,'query':query,'matched_pages':[{'pdf_page':r['pdf_page'],'hits':r['query_hits'],'method':r['method']} for r in records if r['query_hits']], 'pages':records}

def main():
    p=argparse.ArgumentParser(description=__doc__); p.add_argument('--pdf',type=Path,required=True);p.add_argument('--index',type=Path,required=True);p.add_argument('--issue',required=True);p.add_argument('--date',required=True);p.add_argument('--type',required=True);p.add_argument('--query',default='');p.add_argument('--ocr',action='store_true');p.add_argument('--tessdata',type=Path);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
    if len(a.query)>200: p.error('Query limited to 200 characters')
    report=audit(a.pdf,a.index,a.issue,a.date,a.type,a.query,a.ocr,a.tessdata)
    # No source text or original PDF copied into the report. The reviewed operator
    # opens the retained original at a physical page and verifies against official law.
    a.output.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    print(json.dumps({k:v for k,v in report.items() if k!='pages'},ensure_ascii=False))
if __name__=='__main__': main()
