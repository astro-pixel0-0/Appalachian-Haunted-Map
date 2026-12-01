import {artURL, scenes} from './catalog.js';
import {motionEnabled, setMotion} from './renderer.js';

export function wallpaperName(id, patterns) {
  return scenes.get(id)?.name || patterns.find(([key]) => key === id)?.[1] || 'Graphite';
}

export function mountWallpaper(element, id) {
  const own = element.id === 'profile';
  const guestFrame = element.parentElement?.closest('.scene-guest-frame');
  const existing = own ? element.previousElementSibling : guestFrame?.firstElementChild;
  if (existing?.classList.contains('scene-wall')) {
    if (scenes.has(id) && existing.getAttribute('scene') === id) return true;
    existing.remove();
  }
  if (guestFrame && element.classList.contains('pcard')) guestFrame.replaceWith(element);
  element.classList.remove('has-scene');
  if (!scenes.has(id)) return false;
  const wall = document.createElement('profile-scene');
  wall.className = 'scene-wall';
  wall.setAttribute('aria-hidden','true');
  wall.setAttribute('scene',id);
  if (own) {
    element.classList.add('has-scene');
    element.before(wall);
  } else {
    const frame = document.createElement('div');
    frame.className = 'scene-guest-frame';
    element.before(frame);
    frame.append(wall,element);
  }
  return true;
}

export function chooseWallpaper({current, patterns, patternURL, applyPattern, onApply}) {
  if (document.querySelector('.wallpaper-dialog')) return;
  const dialog = document.createElement('dialog');
  dialog.className = 'wallpaper-dialog';
  dialog.setAttribute('aria-labelledby','wall-title');
  dialog.innerHTML = `
    <header class="wall-titlebar"><i class="wall-icon" aria-hidden="true"></i><h2 id="wall-title">Display Properties</h2><button class="wall-close" aria-label="Close">×</button></header>
    <div class="wall-body">
      <div class="wall-categories" role="group" aria-label="Wallpaper collection">
        <button data-collection="scenes">Field scenes</button><button data-collection="patterns">Classic patterns</button>
      </div>
      <div class="wall-panes">
        <fieldset class="wall-library"><legend>Wallpaper</legend><div class="wall-list"></div></fieldset>
        <div class="wall-display">
          <div class="wall-monitor"><div class="wall-screen"></div><i aria-hidden="true"></i></div>
          <h3 class="wall-name"></h3><p class="wall-spec"></p>
        </div>
      </div>
      <label class="wall-motion"><input type="checkbox"> Animate backgrounds on this device</label>
      <p class="wall-error" role="alert"></p>
      <footer><button class="wall-preview" aria-pressed="false">Preview</button><button class="wall-apply">Apply</button><button class="wall-cancel">Cancel</button></footer>
    </div>`;
  const get = s => dialog.querySelector(s);
  const motion = get('.wall-motion input'), screen = get('.wall-screen'), library = get('.wall-list');
  const previewButton = get('.wall-preview'), applyButton = get('.wall-apply');
  let collection = patterns.some(([id]) => id === current) ? 'patterns' : 'scenes';
  const selection = {scenes: scenes.has(current) ? current : 'firewatch', patterns: patterns.some(([id]) => id === current) ? current : 'graphite'};
  let saving = false;
  const opener = document.activeElement;
  motion.checked = motionEnabled();
  function showSelection() {
    const id = selection[collection], scene = scenes.get(id);
    screen.replaceChildren();
    screen.removeAttribute('style');
    if (scene) {
      const live = document.createElement('profile-scene');
      live.setAttribute('preview-motion',motion.checked ? 'on' : 'off');
      live.setAttribute('scene',id);
      screen.append(live);
    } else {
      applyPattern(screen,id);
      screen.style.animationPlayState = motion.checked ? 'running' : 'paused';
    }
    get('.wall-name').textContent = wallpaperName(id,patterns);
    get('.wall-spec').textContent = scene ? '960 × 360  ·  '+scene.seconds+' s loop' : '48 × 48  ·  Tiled pattern';
  }
  function populate() {
    for (const button of dialog.querySelectorAll('[data-collection]')) {
      button.setAttribute('aria-pressed',String(button.dataset.collection === collection));
    }
    const rows = collection === 'scenes' ? Array.from(scenes, ([id,scene]) => [id,scene.name]) : patterns;
    library.replaceChildren();
    for (const [id,name] of rows) {
      const label = document.createElement('label'), radio = document.createElement('input');
      radio.type = 'radio'; radio.name = 'wallpaper-choice'; radio.value = id; radio.checked = selection[collection] === id;
      const thumb = document.createElement('img');
      thumb.alt = ''; thumb.loading = 'lazy';
      thumb.src = collection === 'scenes' ? artURL(id,'preview') : patternURL(id);
      const title = document.createElement('span'); title.textContent = name;
      label.append(radio,thumb,title); library.append(label);
    }
    library.querySelector(':checked')?.parentElement.scrollIntoView({block:'nearest'});
    showSelection();
  }
  function togglePreview() {
    const expanded = dialog.classList.toggle('wall-expanded');
    previewButton.textContent = expanded ? 'Back' : 'Preview';
    previewButton.setAttribute('aria-pressed',String(expanded));
    dialog.setAttribute('aria-label', expanded ? 'Wallpaper preview' : 'Display Properties');
  }
  dialog.addEventListener('keydown', e => {
    if (e.key === 'Escape') {
      e.stopPropagation();
      if (dialog.classList.contains('wall-expanded')) { e.preventDefault(); togglePreview(); previewButton.focus(); }
    }
  });
  dialog.oncancel = e => { if (saving) e.preventDefault(); };
  dialog.onclose = () => { dialog.remove(); if (opener?.isConnected) opener.focus({preventScroll:true}); };
  for (const button of dialog.querySelectorAll('[data-collection]')) {
    button.onclick = () => { collection = button.dataset.collection; populate(); };
  }
  library.onchange = e => {
    selection[collection] = e.target.value;
    e.target.parentElement.scrollIntoView({block:'nearest'});
    showSelection();
  };
  motion.onchange = () => {
    const live = screen.querySelector('profile-scene');
    if (live) live.setAttribute('preview-motion',motion.checked ? 'on' : 'off');
    else screen.style.animationPlayState = motion.checked ? 'running' : 'paused';
  };
  get('.wall-close').onclick = get('.wall-cancel').onclick = () => { if (!saving) dialog.close(); };
  previewButton.onclick = togglePreview;
  applyButton.onclick = async () => {
    if (saving) return;
    saving = true; dialog.setAttribute('aria-busy','true');
    const controls = Array.from(dialog.querySelectorAll('button,input'));
    for (const control of controls) control.disabled = true;
    try {
      await onApply(selection[collection]);
      setMotion(motion.checked);
      dialog.close();
    } catch {
      get('.wall-error').textContent = 'Could not save the wallpaper. Check your connection and try again.';
    } finally {
      for (const control of controls) control.disabled = false;
      dialog.removeAttribute('aria-busy'); saving = false;
    }
  };
  document.body.append(dialog); dialog.showModal(); populate();
  library.querySelector(':checked')?.focus({preventScroll:true});
}
