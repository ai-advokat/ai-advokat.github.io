#!/usr/bin/env python3
"""Read-only synthesis of existing R93 motors, legal-source registries and R101 observations.
Private output only; never executes network requests or mutates the original registries/DB.
"""
import argparse,json,sqlite3,hashlib
from pathlib import Path
from urllib.parse import urlsplit,urlunsplit
from gazette_synthetic_cycle_r93 import verify_history, GATES, IntegrityHold
from gazette_archive_pipeline import atomic_json
ROOT=Path(__file__).resolve().parents[1]
FILES={'open':'open-legal-sources-registry-2026.json','international':'international-legal-source-registry-2026.json','cases':'case-law-source-registry-2026.json','navigation':'independent-legal-portals-r100.json','eu_evidence':'eu-association-source-observations-r101.json'}
ALIASES={'mk-gazette':'mk-official-gazette','mk-court':'mk-constitutional-court','mk-echr':'mk-echr-representation-bureau','eu-oj':'eu-eurlex','rs-pis':'rs-pravno-informacioni-sistem','cjeu-infocuria':'eu-curia','mk-supreme-court-publication-archive':'mk-supreme-court','mk-supreme-collection-v-1990-1996':'mk-supreme-court'}
BALKAN={'RS','SI','HR','ME','BA','AL','XK','BG'}
REGION={'EU','ECHR','COE','OSCE'}
LABELS={
 'mk-echr-representation-bureau':('Биро за застапување пред ЕСЧП','ECHR representation bureau'),
 'mk-appellate-stip-bulletins':('Апелационен суд Штип — публикации','Štip Court of Appeal — publications'),
 'mk-ministry-court-directory':('Министерство за правда — судски именик','Ministry of Justice — court directory'),
 'mk-appellate-skopje-bulletins':('Апелационен суд Скопје — публикации','Skopje Court of Appeal — publications'),
 'mk-appellate-bitola-bulletins':('Апелационен суд Битола — публикации','Bitola Court of Appeal — publications'),
 'mk-appellate-gostivar-bulletins':('Апелационен суд Гостивар — публикации','Gostivar Court of Appeal — publications'),
 'icsid-cases':('ICSID — регистар на предмети','ICSID — case registry'),
 'icsid-convention-rules-2022':('ICSID — конвенциски правила','ICSID — Convention rules'),
 'icsid-additional-facility-rules-2022':('ICSID — дополнителни правила','ICSID — Additional Facility rules'),
 'icsid-mediation-rules-2022':('ICSID — медијација','ICSID — mediation rules'),
 'icsid-fact-finding-rules-2022':('ICSID — утврдување факти','ICSID — fact-finding rules'),
 'ohchr-uhri':('ОН — универзален индекс за човекови права','UN — Universal Human Rights Index'),
 'ohchr-treaty-body-database':('ОН — договорни тела','UN — treaty body database'),
 'eu-eurlex-case-law':('EUR-Lex — судска практика','EUR-Lex — case law'),
 'icj-official':('Меѓународен суд на правдата — одлуки','ICJ — decisions'),
 'itlos-official':('Меѓународен трибунал за морско право — предмети','ITLOS — cases'),
 'iacthr-official':('Интерамерикански суд за човекови права','Inter-American Court of Human Rights'),
 'icc-official':('Меѓународен кривичен суд — предмети','ICC — cases'),
 'un-dag-legal-research':('ОН — правноистражувачки именик','UN — legal research directory'),
 'crossref':('Crossref — научни метаподатоци','Crossref — scholarly metadata'),
 'zenodo':('Zenodo — научен репозиториум','Zenodo — research repository'),
}
SKIP={'paragraf-mk','worldcourts','worldlii','bailii','echr-aire-macedonia-2015-review','mk-notary-chamber-publications','mk-judicial-portal-echr-legacy'}
def jload(p):return json.loads(p.read_text(encoding='utf8'))
def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def scope(j):
 if j in {'MK','MK-HIST','MK/ECHR','ECHR/MK'}:return 'mk'
 if j in BALKAN:return 'balkan'
 if j in REGION:return 'region'
 return 'world'
def normalized(url):
 p=urlsplit(url)
 if p.scheme!='https' or not p.hostname or p.username or p.password:return None
 return urlunsplit(('https',p.netloc.lower(),p.path.rstrip('/') or '/',p.query,''))
def catalogue(inputs):
 records={};by_url={};excluded=[]
 for kind in ('open','navigation','international','cases'):
  for x in inputs[kind].get('sources',inputs[kind].get('records',[])):
   id=x['id'];url=x.get('canonical_url') or x.get('url');u=normalized(url) if url else None
   auth=x.get('authority_class','')
   if not u or id in SKIP or 'secondary_' in auth or 'licensed_secondary' in auth or 'professional_' in auth:
    excluded.append({'registry':kind,'id':id,'reason':'non_https_or_secondary_or_unbound'});continue
   canonical=ALIASES.get(id,id);canonical=by_url.get(u,canonical)
   j=x.get('jurisdiction') or x.get('family') or 'GLOBAL'
   if canonical not in records:
    labels=LABELS.get(canonical)
    title=labels[0] if labels else x.get('title_mk') or x.get('name') or id
    en=labels[1] if labels else x.get('title_en') or title
    source_type='scholarly_metadata_or_repository' if canonical in {'crossref','zenodo'} else 'institutional_navigation'
    records[canonical]={'id':canonical,'jurisdiction':j,'scope':scope(j),'title_mk':title,'title_en':en,'source_type':source_type,'url':url,'alternates':[],'memberships':[],'access':'navigation_only','bulk_reuse_authorized':False,'current_law_authority':False,'original_bytes_verified':False}
   rec=records[canonical]
   if rec['scope']!=scope(j) and not (canonical=='mk-echr-representation-bureau' and scope(j) in {'mk','region'}):raise IntegrityHold('Jurisdiction conflicting alias: '+canonical)
   if url!=rec['url'] and url not in rec['alternates']:rec['alternates'].append(url)
   rec['memberships'].append({'registry':kind,'source_id':id})
   by_url[u]=canonical
 return list(records.values()),excluded
def authenticated_archive(work):
 # Read only, consistent committed chain; never trust a standalone mutable report.
 p=work/'cycle-control.sqlite3'
 if p.is_symlink() or not p.is_file():raise IntegrityHold('Missing durable R93 evidence')
 con=sqlite3.connect(p.resolve().as_uri()+'?mode=ro',uri=True)
 con.row_factory=sqlite3.Row
 try:
  con.execute('BEGIN')
  seq,last=verify_history(con)
  row=con.execute('SELECT payload,event_hash FROM history ORDER BY sequence DESC LIMIT 1').fetchone()
  if not row or row['event_hash']!=last:raise IntegrityHold('No committed latest R93 cycle')
  r=json.loads(row['payload']);m=r['motor_results']
  if [x['motor'] for x in m]!=['M1_DISCOVERY','M2_INTAKE','M3_EVIDENCE','M4_AUDIT']:raise IntegrityHold('Missing four motors')
  return {'sequence':seq,'event_sha256':last,'completed_at':r['completed_at'],'motors':[{'motor':s['motor'],'status':s['status']} for s in m],
   'catalogue_records':m[0]['catalogue_records'],'pdf_candidates':m[1]['document_candidates'],'verified_complete_issues':m[1]['verified_complete_issues'],'heading_locators':m[2]['article_heading_locators'],'nonheld_heading_locators':m[3]['article_locators_from_nonheld_objects'],'objects_checked':m[3]['objects_checked_this_cycle'],'held_document_candidates':m[3]['held_document_candidates']}
 finally:con.close()
def build(work,root=ROOT):
 inputs={k:jload(root/'data'/v) for k,v in FILES.items()}
 records,excluded=catalogue(inputs);arch=authenticated_archive(work)
 eu=inputs['eu_evidence'];ids=[x['celex'] for x in eu['records']]
 if len(set(ids))!=3 or [x['role'] for x in eu['records']]!=['original_agreement','dated_informational_consolidation','entry_into_force_notice'] or any(x['direct_cellar_http_status']!=404 for x in eu['records']):raise IntegrityHold('Unexpected EU observation set; independent review required')
 if any(eu.get(k) is not False for k in ('original_bytes_verified','current_law_authority','domestic_gazette_authority','bulk_reuse_authorized')):raise IntegrityHold('EU evidence promotion denied')
 products=[]
 for s,title in [('mk','Македонска правна карта'),('balkan','Балканска споредбена карта'),('region','Европска и регионална правна карта'),('world','Светска правна карта')]:
  rs=[x for x in records if x['scope']==s]
  products.append({'scope':s,'title_mk':title,'source_count':len(rs),'source_ids':[x['id'] for x in rs],'status':'RESEARCH_DOSSIER_ONLY','current_law_authority':False,'document_level_review_required':True})
 actions=[{'priority':0,'action':'resolve_gazette_integrity','when':'M4 not PASS_LOCAL'},{'priority':1,'action':'continue_existing_R93_bounded_discovery','when':'missing_originals_or_access_hold'},{'priority':2,'action':'validate_eu_document_identity_and_conditions','when':'CELLAR_404; no automatic retry'},{'priority':3,'action':'verify_jurisdiction_version_and_review','when':'before any case-specific output'},{'priority':4,'action':'verify_real_free_AI_and_Zoki_consolidator','when':'before operational delivery'}]
 return {'schema':'aiadvokat-four-motor-products-r101/v1','review_status':'PRIVATE_HOLD','release_status':'RESEARCH_DOSSIERS_ONLY','paid_cost_mkd':0,'source_registry_inputs':{k:{'file':v,'sha256':digest(root/'data'/v)} for k,v in FILES.items()},'source_count':len(records),'source_records':records,'excluded_reference_count':len(excluded),'excluded_references':excluded,'product_count':len(products),'products':products,'archive_cycle':arch,'eu_source_observations':eu['records'],'eu_direct_originals_obtained':0,'legal_products_current_authority':False,'new_network_requests':0,'no_duplicate_motor_execution':True,'synthetic_algorithm':{'mode':'REUSE_EXISTING_FOUR_MOTOR_OUTPUTS','prioritized_actions':actions},**GATES}
if __name__=='__main__':
 p=argparse.ArgumentParser(description=__doc__);p.add_argument('--archive-work',type=Path,required=True);p.add_argument('--output',type=Path,required=True);a=p.parse_args()
 # Report is derived data, not a source document; never overwrite the repository or original ledger.
 out=a.output.resolve()
 if ROOT in out.parents or out.parent==a.archive_work.resolve():raise SystemExit('Output must be a separate private directory')
 out.parent.mkdir(parents=True,exist_ok=True)
 r=build(a.archive_work);atomic_json(out,r)
 print(json.dumps({'source_count':r['source_count'],'products':r['products'],'archive_cycle':r['archive_cycle'],'eu_direct_originals_obtained':0,'paid_cost_mkd':0},ensure_ascii=False))
