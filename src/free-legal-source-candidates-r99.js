import {freeSourceCandidatesR99 as seed} from "./free-legal-source-candidates-r99-snapshot.js";
const labels=Object.freeze({parnicna:"парнична постапка",notariat:"нотаријат",izvrsuvanje:"извршување",obligacioni:"облигациони односи",krivicna:"кривична постапка",rabotni:"работни односи",upravni:"управни спорови",javnoobvinitelstvo:"јавно обвинителство",vonparnicna:"вонпарнична постапка",registri:"регистри"});
const aliases=Object.freeze({"парнична постапка":"parnicna","парнична":"parnicna","нотаријат":"notariat","нотаријатот":"notariat","извршување":"izvrsuvanje","облигациони односи":"obligacioni","облигациони":"obligacioni","кривична постапка":"krivicna","кривична":"krivicna","работни односи":"rabotni","работни":"rabotni","управни спорови":"upravni","јавно обвинителство":"javnoobvinitelstvo","јавнообвинителска служба":"javnoobvinitelstvo","регистри":"registri","civil procedure":"parnicna","notary":"notariat","enforcement":"izvrsuvanje","obligations":"obligacioni","criminal procedure":"krivicna","labour":"rabotni","administrative disputes":"upravni","registers":"registri"});
export function parseFreeSourceRequest(query){
 const q=String(query??"").normalize("NFKC").toLowerCase().trim().replace(/\s+/gu," ").replace(/[?.]$/,"");
 const m=q.match(/^(слободни извори|бесплатни извори|free sources)(?:\s+(.+))?$/u);
 if(!m)return null;
 if(!m[2])return {topic:"all",english:m[1]==="free sources"};
 return aliases[m[2]]?{topic:aliases[m[2]],english:m[1]==="free sources"}:null;
}
export function freeSourceCandidates(req){
 if(!req)return null;
 const summary=Object.entries(labels).map(([key,label])=>({topic:key,label,count:seed.records.filter(x=>x.topic===key).length}));
 const rows=seed.records.filter(x=>x.topic===(req.topic==="all"?"registri":req.topic));
 // Metadata links only. Never use candidate links to infer complete PDF,
 // authorize corpus ingestion or select a version applicable today.
 return {review_status:"PRIVATE_HOLD",topic:req.topic,cost_mkd:0,record_count:seed.record_count,registry_records:seed.registry_records,pdf_candidates:seed.pdf_candidates,index_records:seed.index_records,topic_counts:summary,records:rows.map(x=>({url:x.url,kind:x.kind,topic:x.topic,label:x.observations[0].label,edition_number:x.conflict?null:x.observations[0].edition_number??null,edition_date:x.conflict?null:x.observations[0].edition_date??null,evidence_origin:"hosted_public_search_preview",direct_retrieval_status:x.observations[0].direct_retrieval_status,last_direct_http_status:x.observations[0].last_direct_http_status??null,conflict:x.conflict,original_bytes_verified:false,complete_gazette_issue_verified:false,legal_authority_approved:false,current_law_eligible:false,runtime_eligible:false,bulk_reuse_authorized:false,paid_route_used:false})),complete_archive:false,original_pdf_count_added:0,current_law_authority:false,human_gate_required:true,publishable:false};
}
export function formatFreeSourceCandidates(b,english=false){
 const lines=[english?"Free public official-source candidates (no paid access).":"Бесплатна патека до кандидат-извори од официјалниот јавен регистар (без платен пристап)."];
 if(b.topic==="all")lines.push(english?`${b.registry_records} registry entries, ${b.pdf_candidates} PDF-viewer candidates, ${b.index_records} registry navigation links.`:`${b.registry_records} регистарски записи, ${b.pdf_candidates} PDF-кандидати, ${b.index_records} регистарски врски.`,english?"Choose a topic with “free sources civil procedure”, “free sources enforcement”, or “free sources obligations”. For independent international portals: “open portals”.":"Избери тема, на пример „слободни извори нотаријат“, „слободни извори извршување“ или „слободни извори облигациони односи“. За независни меѓународни портали: „отворени портали“.");
 for(const r of b.records)lines.push("• "+r.label+(r.edition_date?" · "+r.edition_number+"/"+r.edition_date.slice(0,4)+" · "+r.edition_date:""));
 if(!b.records.length)lines.push(english?"No recorded candidate in this limited register.":"Нема евидентиран кандидат во овој ограничен регистар.");
 lines.push(english?"Public search previews identify links; direct cloud retrieval has not been verified. No complete original Gazette, current-law status, or bulk reuse is established.":"Врските се пронајдени преку јавни индексирани прегледи. Директната достапност од облак не е потврдена; ниту едно целосно PDF издание, важечко право или право за масовна повторна употреба не се потврдени.");
 return lines.join("\n");
}
