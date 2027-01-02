import {listing2026 as d} from './gazette-2026-listing-r92.mjs';
const months=['','Јануари','Февруари','Март','Април','Мај','Јуни','Јули','Август','Септември','Октомври','Ноември','Декември'];
const $=id=>document.getElementById(id);
const q=$('r92ArchiveFilter'),m=$('r92ArchiveMonth'),out=$('r92ArchiveRows'),status=$('r92ArchiveMatch');
function draw(){
 const filter=q.value.trim(),month=Number(m.value||0);out.replaceChildren();let count=0;
 for(let n=1;n<=d.observed_max_number;n++){
  if(!d.monthByIssue[n]||(filter&&String(n)!==filter)||(month&&month!==d.monthByIssue[n]))continue;
  count++;const li=document.createElement('li');li.textContent='Бр. '+n+'/2026 · '+months[d.monthByIssue[n]]+(n===151?' · доставен PDF кандидат; види доказен запис подолу':' · оригиналниот PDF и точниот датум не се потврдени');out.append(li);
 }
 status.textContent=count+' видливи од '+d.observed_count+' доставени каталошки ознаки.';
}
for(let i=1;i<=12;i++){const o=document.createElement('option');o.value=String(i);o.textContent=months[i];m.append(o)}
q.addEventListener('input',draw);m.addEventListener('change',draw);draw();
