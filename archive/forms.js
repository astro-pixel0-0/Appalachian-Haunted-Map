import {categories, grades} from './catalog.js';
const options = choices => Object.entries(choices).map(([v,label]) => `<option value="${v}">${label}</option>`).join('');

export function submitForm({sheet,closeSheet}, send, category, file) {
  const sources = Array.from({length:3}, (_,i) => `<div class="arc-source-row"><input name="label${i}" aria-label="Source ${i+1} title" maxlength="120" placeholder="Source or field notes" ${i===0?'required':''}><input name="url${i}" aria-label="Source ${i+1} HTTPS link (optional)" type="url" maxlength="800" placeholder="https:// (optional)"></div>`);
  const heading = file ? 'Edit your record' : 'Add an archive record';
  const submitLabel = file?.status === 'rejected' ? 'Resubmit for review' : file ? 'Save changes' : 'Send for review';
  sheet(`<form class="arc-form"><h2>${heading}</h2><p>A moderator checks the sources before a file enters the public catalog.</p>
    ${file?.status === 'rejected' ? '<p class="arc-review-feedback"></p>' : ''}
    <label>File title<input name="title" minlength="3" maxlength="100" required autofocus></label>
    <label>Directory<select name="category">${options(categories)}</select></label>
    <label>Place or region<input name="location" maxlength="100" required></label>
    <label>Research notes<textarea name="summary" minlength="15" maxlength="3000" rows="4" required></textarea></label>
    <fieldset><legend>Sources</legend><p>Name a source, such as a book, recording or your own dated field notes. Add a link if it’s online.</p>${sources[0]}<details><summary>Additional citations</summary>${sources.slice(1).join('')}</details></fieldset>
    <details><summary>Observation chronology and map point</summary>
      <label>Dated observations<textarea name="timeline" maxlength="1800" rows="3" placeholder="YYYY-MM-DD | Observation, one per line"></textarea></label>
      <p>Use a year, year and month, or full date. Leave the date field empty when no dated observation is available.</p>
      <div class="arc-source-row"><label>Latitude<input name="lat" type="number" step="any" min="30" max="45.1"></label><label>Longitude<input name="lon" type="number" step="any" min="-91.7" max="-71.7"></label></div>
      <p>Use a public landmark or an approximate regional point.</p></details>
    <p class="err" role="alert"></p><div class="acts"><button class="b" type="submit">${submitLabel}</button><button class="b s" type="button" data-cancel>Cancel</button></div></form>`);
  const form=document.querySelector('.arc-form');
  if (file) {
    for (const key of ['title','location','summary','timeline']) form.elements.namedItem(key).value = file[key];
    file.sources.forEach(({label,url},i) => {
      form.elements.namedItem('label'+i).value = label;
      form.elements.namedItem('url'+i).value = url;
    });
    form.querySelector('fieldset details').open = file.sources.length > 1;
    form.elements.lat.value = file.point?.lat ?? '';
    form.elements.lon.value = file.point?.lon ?? '';
    form.elements.timeline.closest('details').open = !!(file.timeline || file.point);
    if (file.reason) form.querySelector('.arc-review-feedback').textContent = 'Moderator feedback: '+file.reason;
  }
  if (file || category) form.elements.category.value = file?.category || category;
  form.querySelector('[data-cancel]').onclick=closeSheet;
  form.onsubmit=async e=>{
    e.preventDefault();
    const error=form.querySelector('.err'), button=form.querySelector('[type=submit]');
    const value=name=>form.elements.namedItem(name).value.trim();
    const timeline=value('timeline').split('\n').map(s=>s.trim()).filter(Boolean);
    const citations=[];
    try {
      if(value('title').length<3 || value('summary').length<15 || !value('location')) throw Error('Enter a title, place and at least 15 characters of research notes.');
      for(let i=0;i<3;i++){
        const label=value('label'+i), url=value('url'+i);
        if(!label && !url && i>0) continue;
        let parsed; try { parsed=new URL(url); } catch {}
        if(!label) throw Error('Give each source a name.');
        if(url && (parsed?.protocol!=='https:' || !parsed.hostname)) throw Error('Use an HTTPS link or leave the link blank.');
        citations.push({label,url});
      }
      for(const line of timeline){
        const m=line.match(/^(\d{4}(?:-\d{2}){0,2})\s*\|\s*(\S.*)$/);
        const date=m && (m[1]+'-01-01').slice(0,10), parsed=new Date(date+'T00:00:00Z');
        if(!m || !Number.isFinite(+parsed) || parsed.toISOString().slice(0,10)!==date) throw Error('Use a valid date followed by | and a note on each timeline line.');
      }
      if(Boolean(value('lat'))!==Boolean(value('lon'))) throw Error('Supply both coordinates or leave both empty.');
      const point=value('lat')?{lat:Number(value('lat')),lon:Number(value('lon'))}:null;
      error.textContent='';button.disabled=true;
      await send({title:value('title'),category:value('category'),location:value('location'),summary:value('summary'),sources:citations,timeline:timeline.sort().join('\n'),point});
      if(form.isConnected)closeSheet();
    } catch(e){error.textContent=e.code?'Could not submit the file. Check your connection and account permissions.':e.message;button.disabled=false;}
  };
  form.elements.namedItem('title').focus();
}

export function reviewForm({sheet,closeSheet}, title, approve, send) {
  sheet(`<form class="arc-form"><h2>${approve?'Publish file':'Decline submission'}</h2><p class="arc-review-title"></p>
    ${approve?`<label>Evidence classification<select name="grade">${options(grades)}</select></label>`:'<label>Reason for the author<textarea name="reason" required maxlength="350"></textarea></label>'}
    <p role="alert" class="err"></p><div class="acts"><button class="b" type="submit">${approve?'Publish':'Decline'}</button><button type="button" class="b s" data-cancel>Cancel</button></div></form>`);
  const form=document.querySelector('.arc-form');form.querySelector('p').textContent=title;
  if(approve)form.elements.grade.value='reported';
  form.querySelector('[data-cancel]').onclick=closeSheet;
  form.onsubmit=async e=>{
    e.preventDefault();const button=form.querySelector('[type=submit]'),reason=form.elements.reason?.value.trim()||'';
    if(!approve&&!reason){form.querySelector('.err').textContent='Enter a reason for the author.';return;}
    button.disabled=true;
    try{await send(approve?'published':'rejected',form.elements.grade?.value||'reported',reason);if(form.isConnected)closeSheet();}
    catch(e){form.querySelector('.err').textContent=e.code?'Could not save this decision. Check whether the file is still pending.':e.message;button.disabled=false;}
  };
}
