import {categories, grades, gradeNotes, referenceFiles} from './catalog.js';
import {archiveStore} from './store.js';
import {submitForm,reviewForm} from './forms.js';

const artById = new Map(referenceFiles.filter(f=>f.art).map(f=>[f.id,f.art]));
const ids = new Map(referenceFiles.map((f,i)=>[f.id,'ARD–'+String(i+1).padStart(3,'0')]));
const fileCode = f => ids.get(f.id) || 'USR–'+f.id.slice(0,7);
const icons = {
  terminal:0, cryptids:1, legends:2, haunted:3, disappearances:4, history:5, unexplained:6, unsolved:7,
  media:8, file:9, map:10, search:11, cabinet:12, write:13, revise:14, star:15,
  sources:16, timeline:17, help:18, discussion:19, contributors:20, filter:21
};
const icon = (name,size=24) => `<i class="arc-icon" aria-hidden="true" style="--s:${size}px;--column:${icons[name]}"></i>`;
const groups = {catalog:'All files',favorites:'Favorites',mine:'My submissions',queue:'Review queue'};
const statusNames={pending:'Awaiting review',published:'Published',rejected:'Declined'};
const fold=s=>String(s).normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase();
const byTitle=(a,b)=>a.title.localeCompare(b.title,'en');
const httpLink=s=>{try{const u=new URL(s);return u.protocol==='https:'?u.href:null;}catch{return null;}};

export function mountArchive(root,ctx,initialId='') {
  const {uid,admin,esc}=ctx, store=archiveStore(ctx.db,uid);
  const el=s=>root.querySelector(s), own=new AbortController(), ready=new Set(), errors=new Set();
  const data={catalog:[],mine:[],queue:[],favorites:[]};
  let active=true, scope='catalog', category='', grade='', term='', selected=initialId||'ref-mothman', requested=initialId;
  let page=1, selectedFile, matches=[], saved=new Set(), changingFavorite=false, message='';
  const pageSize=30;
  const btn=(action,label,glyph)=>`<button type="button" data-do="${action}">${glyph?icon(glyph):''}${label}</button>`;
  const menus=[
    ['File',[['submit','Add record','write'],...(admin?[['install','Install reference files','cabinet']]:[])]],
    ['Edit',[['favorite','Toggle favorite','star']]],
    ['View',[['catalog','All files','cabinet'],['favorites','Favorites','star'],['mine','My submissions','contributors'],...(admin?[['queue','Review queue','file']]:[])]],
    ['Search',[['find','Find files…','search'],['clear','Clear filters']]],
    ['Help',[['guide','Archive guide','help']]]
  ];
  root.innerHTML=`<div class="arc-window${admin?' is-admin':''}"><header class="arc-titlebar">${icon('terminal')}<strong>ARCHIVE.EXE</strong><span>Appalachia Anomalies</span></header>
  <nav class="arc-menu" aria-label="Archive menu">${menus.map(([name,items])=>`<details><summary>${name}</summary><div>${items.map(args=>btn(...args)).join('')}</div></details>`).join('')}</nav>
  <header class="arc-mast"><div class="arc-emblem">${icon('terminal',48)}</div><div><h1>Appalachian Research Database</h1><p>Field records &amp; regional folklore</p></div></header>
  <div class="arc-tools"><label class="arc-find">${icon('search')}<input type="search" aria-label="Search archive files" placeholder="${matchMedia('(max-width:760px)').matches?'Search the archive…':'Search files, places, sources…'}" autocomplete="off"></label>
  <label class="arc-filter">${icon('filter')}<select aria-label="Filter by classification"><option value="">All classifications</option>${Object.entries(grades).map(([v,n])=>`<option value="${v}">${n}</option>`).join('')}</select></label>
  ${btn('submit','Add record','write')}</div>
  <nav class="arc-chips" aria-label="Archive sections"><button data-dir="catalog">${icon('cabinet',22)}All files</button>${btn('favorites','Favorites','star')}${btn('mine','Mine','contributors')}${admin?btn('queue','Queue','file'):''}<span class="sep"></span>${Object.entries(categories).map(([k,n])=>`<button data-cat="${k}">${icon(k,22)}${n}</button>`).join('')}${btn('guide','Guide','help')}</nav>
  <nav class="arc-mobile" aria-label="Archive panes">${['Directory','Records','Dossier'].map(n=>`<button data-pane="${n.toLowerCase()}">${n}</button>`).join('')}</nav>
  <div class="arc-work"><aside class="arc-tree"><h2>Directory</h2><div class="arc-tree-inner"><details open><summary>${icon('cabinet')}Research archive</summary><div class="arc-branches">
    <button data-dir="catalog">${icon('cabinet')}All files</button>${Object.entries(categories).map(([k,n])=>`<button data-cat="${k}">${icon(k,32)}${n}</button>`).join('')}</div></details>
    <div class="arc-personal">${btn('favorites','Favorites','star')}${btn('mine','My submissions','contributors')}${admin?btn('queue','Review queue','file'):''}</div></div></aside>
    <section class="arc-index"><h2 id="arc-list-title">File index</h2><div class="arc-list-scroll"><table aria-labelledby="arc-list-title"><thead><tr><th>Record</th><th>Class</th></tr></thead><tbody></tbody></table><p class="arc-empty" hidden></p></div><div class="arc-pages" hidden>${btn('prev','Previous')}<span></span>${btn('next','Next')}</div></section>
    <article class="arc-dossier" aria-label="Selected dossier"><button type="button" class="arc-back" data-back>Back to files</button><h2>Dossier</h2><div class="arc-file-body"></div></article></div>
  <footer class="arc-status"><span role="status"></span><span class="arc-status-count"></span></footer></div>`;
  let listScroll=0;
  const pane=name=>{if(root.dataset.pane==='records'&&name==='dossier')listScroll=el('.arc-list-scroll').scrollTop;root.dataset.pane=name;if(name==='records')requestAnimationFrame(()=>{if(active)el('.arc-list-scroll').scrollTop=listScroll;});root.querySelectorAll('[data-pane]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.pane===name)));};
  pane(initialId?'dossier':'records');
  function closeMenus(){root.querySelectorAll('.arc-menu details[open]').forEach(d=>d.open=false);}
  document.addEventListener('pointerdown',e=>{if(!e.target.closest?.('.arc-menu'))closeMenus();},{signal:own.signal});
  root.addEventListener('keydown',e=>{if(e.key==='Escape'){const open=el('.arc-menu details[open]');if(open){closeMenus();open.querySelector('summary').focus();}}},{signal:own.signal});

  function recordSet(){
    const published=new Map(referenceFiles.map(f=>[f.id,f]));
    for(const f of data.catalog)published.set(f.id,f);
    if(scope==='mine'||scope==='queue')return data[scope];
    return [...published.values()].filter(f=>(scope!=='favorites'||saved.has(f.id))&&ctx.visible(f));
  }
  function drawDossier(f) {
    const out=el('.arc-file-body');
    if(!f){out.innerHTML=`<p class="arc-empty">${requested?'This file is unavailable.':'Select a file to read its dossier.'}</p>`;return;}
    const art=artById.get(f.id), times=f.timeline.split('\n').filter(Boolean).map(line=>{
      const split=line.indexOf('|');
      return split<0?['',line]:[line.slice(0,split).trim(),line.slice(split+1).trim()];
    }).sort(([a],[b])=>a.localeCompare(b));
    out.innerHTML=`<div class="arc-paper">
    <div class="arc-file-id">${icon(f.category)} ${esc(fileCode(f))}<span>${esc(categories[f.category])}</span></div>
    <h3>${esc(f.title)}</h3><div class="arc-place">${esc(f.location)}</div>
    ${art?`<figure><img src="./profile-scenes/art/${art}/preview.png" alt=""><figcaption>Archive illustration</figcaption></figure>`:''}
    <div class="arc-class"><b>${esc(grades[f.grade])}</b><span>${esc(gradeNotes[f.grade])}</span></div>
    <h4>Field notes</h4><p class="arc-notes">${esc(f.summary)}</p>
    <h4>${icon('timeline')} Chronology</h4>${times.length?`<ol class="arc-timeline">${times.map(([date,l])=>`<li><time>${esc(date)}</time><span>${esc(l)}</span></li>`).join('')}</ol>`:'<p>No dated observations on file.</p>'}
    <h4>${icon('sources')} Sources</h4><ul class="arc-sources">${f.sources.map(s=>{const url=httpLink(s.url);return `<li>${url?`<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${esc(s.label)}</a>`:esc(s.label)}</li>`;}).join('')}</ul>
    ${f.status!=='published'?`<p class="arc-review-status">${esc(statusNames[f.status])}${f.reason?' · '+esc(f.reason):''}</p>`:''}
    <div class="arc-actions">${f.point?btn('map','Show on map','map'):''}${f.status==='published'?btn('discussion','Campfire Talk','discussion')+btn('favorite',saved.has(f.id)?'Remove favorite':'Save favorite','star'):''}
    ${f.authorID===uid && ['pending','rejected'].includes(f.status)?btn('revise',f.status==='rejected'?'Revise and resubmit':'Edit my record','revise'):''}
    ${admin&&f.status==='pending'?btn('approve','Publish','file')+btn('reject','Decline'):''}</div></div>`;
  }
  function draw() {
    if(!active)return;
    const tokens=fold(term).trim().split(/\s+/).filter(Boolean);
    matches=recordSet().filter(f=>{
      if((category && f.category!==category)||(grade && f.grade!==grade))return false;
      const text=fold([fileCode(f),f.title,f.location,f.summary,categories[f.category],grades[f.grade],f.timeline,...f.sources.flatMap(s=>[s.label,s.url])].join(' '));
      return tokens.every(t=>text.includes(t));
    }).sort(byTitle);
    const totalPages=Math.max(1,Math.ceil(matches.length/pageSize));
    if(requested){
      const index=matches.findIndex(f=>f.id===requested);
      if(index>=0){selected=requested;requested='';page=1+Math.floor(index/pageSize);}
    }
    page=Math.min(page,totalPages);
    const shown=matches.slice((page-1)*pageSize,page*pageSize);
    selectedFile=shown.find(f=>f.id===selected)||(requested?null:shown[0]);
    selected=selectedFile?.id||'';
    const currentScope=scope==='favorites'?'catalog':scope, pending=!ready.has(currentScope)&&!errors.has(currentScope);
    const group=category?categories[category]:groups[scope];
    el('#arc-list-title').textContent=group;
    el('.arc-index th:last-child').textContent=scope==='mine'||scope==='queue'?'Status':'Class';
    el('tbody').innerHTML=shown.map(f=>`<tr data-row="${esc(f.id)}" class="${selected===f.id?'arc-selected':''}"><td><button data-file="${esc(f.id)}" aria-pressed="${selected===f.id}">${icon(f.category,32)}<span><small>${esc(fileCode(f))}</small>${esc(f.title)}</span></button></td><td><span class="arc-chip" data-grade="${esc(f.grade)}">${esc(f.status==='published'?grades[f.grade]:statusNames[f.status])}</span></td></tr>`).join('');
    const empty=el('.arc-index .arc-empty');empty.hidden=!!shown.length;
    empty.textContent=pending?'Reading files…':errors.has(currentScope)?'Files unavailable. Use Retry below.':scope==='favorites'&&!term?'No saved files in this selection.':'No files match this selection.';
    root.querySelectorAll('[data-cat],[data-dir],.arc-personal button,.arc-chips [data-do]:not([data-do=guide])').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.cat?category===b.dataset.cat:!category&&scope===(b.dataset.dir||b.dataset.do))));
    el('.arc-pages').hidden=totalPages<=1;el('.arc-pages span').textContent=page+' / '+totalPages;
    el('[data-do=prev]').disabled=page===1;el('[data-do=next]').disabled=page>=totalPages;
    drawDossier(selectedFile);
    {const bar=el('.arc-chips'),on=bar.querySelector('[aria-pressed=true]');if(on&&bar.clientWidth&&bar.dataset.on!==on.textContent){bar.dataset.on=on.textContent;bar.scrollTo({left:on.offsetLeft-(bar.clientWidth-on.offsetWidth)/2,behavior:'smooth'});}}
    root.querySelectorAll('[data-do=favorite]').forEach(b=>b.disabled=changingFavorite||!ready.has('favorites')||selectedFile?.status!=='published');
    el('.arc-status [role=status]').innerHTML=errors.size?`Connection error · ${esc([...errors].map(k=>groups[k]||k).join(', '))} ${btn('retry','Retry','revise')}`:pending?'Reading database…':esc(message||'Ready');
    el('.arc-status-count').textContent=`${matches.length} ${matches.length===1?'file':'files'}`;
  }
  const watched=new Map();
  let checkedReferences=false, installing=null;
  function installReferences(){
    if(!installing)installing=store.installReferences().finally(()=>{installing=null;});
    return installing;
  }
  function watch(key) {
    if(watched.has(key))return;
    const stop=store.listen(key,(rows,fromServer)=>{
      if(!active)return;
      data[key]=rows;ready.add(key);errors.delete(key);
      if(key==='favorites')saved=new Set(rows.map(f=>f.id));
      if(key==='catalog'&&admin&&fromServer&&!checkedReferences){
        checkedReferences=true;
        const installed=new Set(rows.map(f=>f.id));
        if(referenceFiles.some(f=>!installed.has(f.id)))installReferences().catch(()=>{
          message='Reference sync failed. Retry from the File menu.';draw();
        });
      }
      draw();
    },()=>{if(active){errors.add(key);ready.delete(key);draw();}});
    watched.set(key,stop);
  }
  function changeScope(next,cat=''){
    if(scope!==next&&(scope==='mine'||scope==='queue')){
      watched.get(scope)?.();watched.delete(scope);ready.delete(scope);errors.delete(scope);data[scope]=[];
    }
    scope=next;category=cat;requested='';selected='';page=1;
    if(next==='mine'||next==='queue')watch(next);
    pane('records');draw();
  }
  function runSubmit(file){
    if(!ctx.canPost())return;
    const id=file?.id || store.newId();
    submitForm(ctx,async values=>{
      if(file)await store.revise(file,values);
      else await store.submit(id,values);
      if(!active)return;
      resetFilters();changeScope('mine');requested=id;
      message=file?.status==='pending'?'Changes saved for review.':'Submitted for review.';
      draw();
    },category,file);
  }
  function resetFilters(){
    term='';grade='';category='';requested='';page=1;el('input[type=search]').value='';el('.arc-tools select').value='';
  }
  async function talk(f){
    ctx.sheet(`<div class="arc-talk"><h2>Campfire Talk</h2><p>${esc(f.title)}</p><div role="status">Finding discussions…</div><div class="acts">${btn('compose','Start a discussion','write')}</div></div>`);
    const box=document.querySelector('.arc-talk');
    box.querySelector('button').onclick=()=>ctx.newDiscussion(f);
    try{
      const topics=(await store.discussions(f.id)).filter(ctx.visible).sort((a,b)=>(b.createdAt?.seconds||0)-(a.createdAt?.seconds||0));
      if(!active||!box.isConnected)return;
      box.querySelector('[role=status]').innerHTML=topics.length?topics.map((t,i)=>`<button data-topic="${i}">${esc(t.title)}</button>`).join(''):'No discussions linked to this file yet.';
      box.onclick=e=>{const b=e.target.closest('[data-topic]');if(b)ctx.openDiscussion(topics[Number(b.dataset.topic)]);};
    }catch{if(box.isConnected)box.querySelector('[role=status]').textContent='Could not load discussions. Reopen to retry.';}
  }
  function guide(){
    ctx.sheet(`<div class="arc-talk"><h2>Archive guide</h2><p>Choose a directory, then open a record. Search matches words across titles, places, research notes, dated events and citations.</p>
    <h3>Reading the evidence</h3>${Object.entries(grades).map(([k,n])=>`<p><b>${n}.</b> ${gradeNotes[k]}</p>`).join('')}
    <p>Map markers indicate a regional reference point. Favorites are private to your account. Follow a submission in My submissions until the archive moderator has reviewed it.</p><button class="b" data-close>Close</button></div>`);
    document.querySelector('.arc-talk [data-close]').onclick=ctx.closeSheet;
  }
  root.addEventListener('click',async e=>{
    message='';
    const summary=e.target.closest('.arc-menu summary');
    if(summary){root.querySelectorAll('.arc-menu details').forEach(d=>{if(d!==summary.parentElement)d.open=false;});return;}
    const b=e.target.closest('button'),row=e.target.closest('[data-row]');if(!b&&!row)return;
    closeMenus();
    if(row){requested='';selected=row.dataset.row;pane('dossier');draw();el('.arc-file-body').scrollTop=0;
      if(matchMedia('(max-width:760px)').matches)el('.arc-dossier h2').focus();else root.querySelector('[aria-pressed=true][data-file]')?.focus({preventScroll:true});return;}
    if(b.hasAttribute('data-back')){pane('records');return;}
    if(b.dataset.pane){pane(b.dataset.pane);return;}
    if(b.dataset.cat||b.dataset.dir){changeScope('catalog',b.dataset.cat);return;}
    const action=b.dataset.do,f=selectedFile;
    try{
      switch(action){
        case 'catalog':case 'favorites':case 'mine':case 'queue':changeScope(action);break;
        case 'submit':runSubmit();break;
        case 'revise':if(f?.authorID===uid && ['pending','rejected'].includes(f.status))runSubmit(f);break;
        case 'guide':guide();break;
        case 'prev':case 'next':page+=action==='next'?1:-1;selected='';draw();el('.arc-list-scroll').scrollTop=0;break;
        case 'find':pane('records');el('input[type=search]').focus();break;
        case 'clear':resetFilters();changeScope('catalog');break;
        case 'retry':for(const key of [...errors]){watched.get(key)?.();watched.delete(key);errors.delete(key);watch(key);}draw();break;
        case 'favorite':
          if(!f||changingFavorite||!ctx.canPost())break;
          changingFavorite=true;draw();
          try{await store.favorite(f.id,!saved.has(f.id));}finally{changingFavorite=false;draw();}break;
        case 'map':if(f?.point)ctx.onMap(f);break;
        case 'discussion':if(f?.status==='published')talk(f);break;
        case 'approve':case 'reject':
          if(f&&admin&&ctx.canPost())reviewForm(ctx,f.title,action==='approve',async(...args)=>{await store.review(f,...args);message=args[0]==='published'?'File published.':'Submission declined.';draw();});break;
        case 'install':if(admin&&ctx.canPost()){b.disabled=true;try{const n=await installReferences();message=n?`Installed ${n} reference files.`:'Reference files are up to date.';draw();}finally{b.disabled=false;}}break;
      }
    }catch{if(active)ctx.toast('Could not complete the archive action. Check your connection and permissions.');}
  },{signal:own.signal});
  el('.arc-dossier h2').tabIndex=-1;
  // phones: swipe sideways to go between the list and the dossier
  {const order=['records','dossier'];let sx=0,sy=0,t0=0,track=false;
    const work=el('.arc-work');
    work.addEventListener('touchstart',e=>{const t=e.touches[0];sx=t.clientX;sy=t.clientY;t0=Date.now();
      track=e.touches.length===1&&matchMedia('(max-width:760px)').matches&&!e.target.closest('input,select,textarea,.arc-source-row');},{passive:true,signal:own.signal});
    work.addEventListener('touchend',e=>{if(!track)return;track=false;const t=e.changedTouches[0],dx=t.clientX-sx,dy=t.clientY-sy;
      if(Math.abs(dx)<70||Math.abs(dy)>Math.abs(dx)*.5||Date.now()-t0>700)return;
      const i=order.indexOf(root.dataset.pane),n=i+(dx<0?1:-1);if(i>=0&&n>=0&&n<order.length)pane(order[n]);},{passive:true,signal:own.signal});}
  el('input[type=search]').oninput=e=>{term=e.target.value;page=1;requested='';pane('records');draw();};
  el('.arc-tools select').onchange=e=>{grade=e.target.value;page=1;requested='';pane('records');draw();};
  draw();watch('catalog');watch('favorites');
  return ()=>{
    active=false;own.abort();watched.forEach(stop=>stop());root.replaceChildren();
    if(document.querySelector('#sheet.open .arc-form,#sheet.open .arc-talk'))ctx.closeSheet();
  };
}
