#!/usr/bin/env python3
"""Build only the canonical issue metadata snapshot from the pinned XLSX and the
current official CKAN package_show response that explicitly identifies CC0.
Never package the original XLSX, Gazette PDFs, legal text, or claim current law.
"""
import argparse, hashlib, json
from pathlib import Path
from gazette_open_data_backfill import EXPECTED_SHA256, DATASET_ID, RESOURCE_ID, RESOURCE_URL, DATASET_URL, canonicalize, read_rows

def main():
 p=argparse.ArgumentParser();p.add_argument('--input',type=Path,required=True);p.add_argument('--package-show',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
 if hashlib.sha256(a.input.read_bytes()).hexdigest()!=EXPECTED_SHA256: raise ValueError('XLSX hash mismatch')
 meta=json.loads(a.package_show.read_text());r=meta.get('result',{});assert meta.get('success') is True and r.get('id')==DATASET_ID and r.get('license_id')=='cc-zero' and r.get('isopen') is True,'CC0 licence not confirmed'
 assert any(x.get('id')==RESOURCE_ID and x.get('url')==RESOURCE_URL and x.get('size')==a.input.stat().st_size for x in r.get('resources',[])),'resource mismatch'
 rows=canonicalize(read_rows(a.input));types=sorted({x['publication_type'] for x in rows});packed=[[types.index(x['publication_type']),x['issue_number'],x['issue_date'],x['source_row'],x['source_occurrences']] for x in rows];packed.sort(key=lambda a:(a[2],-a[0],int(a[1]),a[1]),reverse=True)
 data={'source':'ЈП Службен весник на РСМ','datasetId':DATASET_ID,'resourceId':RESOURCE_ID,'datasetUrl':DATASET_URL,'resourceUrl':RESOURCE_URL,'sourceSha256':EXPECTED_SHA256,'license':'CC0','licenseId':'cc-zero','licenseMetadataModified':r.get('metadata_modified'),'rightsCheckedOn':'2027-01-02','sourceRows':8651,'uniqueRows':8638,'types':types,'rows':packed}
 payload=json.dumps(data,ensure_ascii=False,separators=(',',':'))
 a.output.write_text('// GENERATED METADATA ONLY; exact official XLSX, CC0 catalogue. NO LAW TEXT.\nexport const gazetteSnapshot='+payload+';\n',encoding='utf-8')
 print(json.dumps({'rows':len(packed),'snapshot_sha256':hashlib.sha256(a.output.read_bytes()).hexdigest(),'size':a.output.stat().st_size},ensure_ascii=False))
if __name__=='__main__':main()
