/* R34: presentation only. Original answer, sources, and review status remain unchanged. */
(function(root){
  'use strict';
  const textOf=value=>String(value??'');
  function inline(doc,host,value){
    const text=textOf(value);
    // Only matched bold delimiters, including escaped model delimiters. Never parse HTML or URLs.
    const rx=/\\\*\\\*([^\n*]+)\\\*\\\*|\*\*([^\n*]+)\*\*/g;
    let end=0,m;
    while((m=rx.exec(text))){
      if(m.index>end)host.append(doc.createTextNode(text.slice(end,m.index)));
      const b=doc.createElement('strong');b.textContent=m[1]??m[2];host.append(b);end=rx.lastIndex;
    }
    if(end<text.length)host.append(doc.createTextNode(text.slice(end)));
  }
  const cells=line=>/^\s*\|.*\|\s*$/.test(line)?line.trim().slice(1,-1).split('|').map(x=>x.trim()):null;
  const delimiter=row=>Array.isArray(row)&&row.length>=2&&row.every(x=>/^:?-{3,}:?$/.test(x));
  function render(host,value){
    if(!host)return false;
    const original=textOf(value);
    // Existing structured legal markers have their own navigation renderer.
    if(/\{\{(?:LAW|CASE):/.test(original))return false;
    const doc=host.ownerDocument;
    try{
      const fragment=doc.createDocumentFragment();
      const lines=original.replace(/\r\n?/g,'\n').split('\n');
      const block=(tag,line)=>{const n=doc.createElement(tag);inline(doc,n,line);fragment.append(n);};
      for(let i=0;i<lines.length;){
        const line=lines[i];
        if(/^\s*```/.test(line)){
          const start=i++;while(i<lines.length&&!/^\s*```\s*$/.test(lines[i]))i++;
          if(i<lines.length)i++;
          const pre=doc.createElement('pre');pre.textContent=lines.slice(start,i).join('\n');fragment.append(pre);continue;
        }
        const header=cells(line),sep=cells(lines[i+1]||'');
        if(header&&header.length<=12&&delimiter(sep)&&header.length===sep.length){
          const rows=[];let j=i+2,row;
          while(j<lines.length&&(row=cells(lines[j]))&&row.length===header.length){rows.push(row);j++;}
          if(rows.length){
            const wrap=doc.createElement('div');wrap.className='ai-answer-table-wrap';wrap.setAttribute('role','region');wrap.setAttribute('aria-label','Табела');wrap.tabIndex=0;
            const table=doc.createElement('table'),thead=doc.createElement('thead'),tbody=doc.createElement('tbody');
            const add=(parent,values,tag)=>{const tr=doc.createElement('tr');for(const item of values){const td=doc.createElement(tag);if(tag==='th')td.setAttribute('scope','col');inline(doc,td,item);tr.append(td);}parent.append(tr);};
            add(thead,header,'th');for(const r of rows)add(tbody,r,'td');table.append(thead,tbody);wrap.append(table);fragment.append(wrap);i=j;continue;
          }
        }
        const title=line.match(/^\s*#{1,6}\s+(.+)$/);
        if(title){block('h4',title[1]);i++;continue;}
        // Preserve numbering and legal article layout verbatim. Do not renumber list items.
        if(line.trim()===''){fragment.append(doc.createElement('br'));i++;continue;}
        block('div',line);i++;
      }
      host.replaceChildren(fragment);host.classList.add('ai-answer-formatted');return true;
    }catch{if(host.textContent!==original)host.textContent=original;return false;}
  }
  root.AIAdvokatAnswerFormat=Object.freeze({render});
})(typeof window!=='undefined'?window:globalThis);
