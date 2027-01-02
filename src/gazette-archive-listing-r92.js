import {listing2026 as data} from '../assets/gazette-2026-listing-r92.mjs';
const months=['','јануари','февруари','март','април','мај','јуни','јули','август','септември','октомври','ноември','декември'];
export function lookupArchive2026(issue){
 const n=Number(issue);if(!Number.isInteger(n)||String(n)!==String(issue)||n<1||n>data.observed_max_number||!data.monthByIssue[n]) return null;
 return {year:2026,issue_number:String(n),publication_type:data.publication_type,issue_month:data.monthByIssue[n],month_label:months[data.monthByIssue[n]],issue_date:null,source_url:data.source_url,source_sha256:data.source_sha256,source_status:'operator_copied_public_listing_not_live_verified',pdf_url:null,original_received:false,legal_text_authority:false,current_law_authority:false,runtime_eligible:false};
}
// Exact issue navigation only; never override substantive legal questions or actual date queries.
export function isArchive2026ListingRequest(query,needles){
 if(needles?.year!=='2026'||needles.issueDate||!lookupArchive2026(needles.issueNumber))return false;
 return /^\s*(?:(?:службен(?:иот)?\s+весник(?:\s+на\s+рсм)?\s+)?(?:бр\.?\s*|број\s*)?\d{1,3}\s*\/\s*2026)\s*[?.]?\s*$/iu.test(query);
}
export function formatArchive2026Listing(row){
 return 'Од доставениот преглед на јавната архива: '+row.publication_type+' бр. '+row.issue_number+'/2026, месец '+row.month_label+'. Точниот датум и директната PDF адреса не се потврдени. Ова е каталошки запис за откривање на изданието, не оригинален PDF, текст на пропис или доказ за важечко право. Официјална архива: '+row.source_url;
}
