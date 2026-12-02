import {artURL, scenes} from './catalog.js';
import {drawEffects} from './effects.js';

const W = 960, H = 360, ART_FPS = 24, TAU = Math.PI * 2;
const displayInterval = 1000 / 60;
const snap = (value, scale) => Math.round(value * scale) / scale;
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const visible = new Set();
let animationId = 0;
const preferenceKey = 'appalachia.profile.motion';
let savedMotion;
function readMotion() {
  try { savedMotion = localStorage.getItem(preferenceKey); } catch { savedMotion = null; }
}
readMotion();
export function motionEnabled() {
  return savedMotion === null ? !reduced.matches : savedMotion === 'on';
}
export function setMotion(enabled) {
  savedMotion = enabled ? 'on' : 'off';
  try { localStorage.setItem(preferenceKey, savedMotion); } catch {}
  syncMotion();
}
function syncMotion() {
  document.documentElement.toggleAttribute('data-still-wallpaper', !motionEnabled());
  refresh();
}

const planes = new Map();
function loadPlane(id, file) {
  const img = new Image();
  img.decoding = 'async';
  img.src = artURL(id, file);
  return img.decode().then(() => img);
}
function loadArt(id) {
  if (!planes.has(id)) {
    const layers = Promise.all(['distance','foreground','detail'].map(file => loadPlane(id, file)));
    planes.set(id, layers);
    layers.catch(() => { if (planes.get(id) === layers) planes.delete(id); });
    // Live elements retain their own references. Bound the decoded-image cache.
    if (planes.size > 3) planes.delete(planes.keys().next().value);
  }
  return planes.get(id);
}

function makeParticles(id) {
  let seed = 29;
  for (const ch of id) seed = (Math.imul(seed, 31) + ch.charCodeAt(0)) >>> 0;
  const random = () => ((seed = (Math.imul(seed,1664525) + 1013904223) >>> 0) / 4294967296);
  return Array.from({length: 160}, () => [random(), random(), random(), random()]);
}
function fogRibbon(color) {
  const tile = document.createElement('canvas');
  tile.width = 256; tile.height = 32;
  const g = tile.getContext('2d');
  g.fillStyle = color;
  for (let x = 0; x < 256; x += 2) {
    const a = x / 256 * TAU;
    const center = 17 + 4 * Math.sin(a * 2) + 3 * Math.cos(a * 3);
    const span = 4 + 3 * Math.sin(a) + 2 * Math.cos(a * 2);
    for (let y = Math.floor(center-span); y <= center+span; y++) {
      g.globalAlpha = .10 * (1 - Math.min(1, Math.abs(y-center)/span)) * ((x/2+y)%3 ? 1 : .45);
      g.fillRect(x,y,2,1);
    }
  }
  return tile;
}

const counts = {fireflies: 19, rain: 150, snow: 75, leaves: 28, dust: 32, stars: 30, ash: 34};
const leafColors = ['#d58947','#c15e36','#e1ac5b'];

function atmosphere(g, scene, particles, phase, scale) {
  if (!scene.motes) return;
  const kind = scene.motes, a = phase * TAU;
  const amount = counts[kind];
  for (let i=0; i<amount; i++) {
    const [u,v,k,s] = particles[i];
    let x = u * W, y = v * H;
    if (kind === 'rain' || kind === 'snow' || kind === 'leaves' || kind === 'ash') {
      const depth = Math.floor(k * 3);
      const cycles = kind === 'rain' ? 9 + depth*3 : 1 + depth;
      const travel = (v + phase*cycles) % 1;
      const wind = Math.sin(a*2 + s*TAU);
      const drift = kind === 'rain' ? (-60 - 12*Math.sin(a*2 + u*3))*travel + 2*wind
        : (5+7*k)*wind + (3+3*k)*Math.sin(a*(3+depth)+u*TAU) + 24*travel;
      x = snap((x + drift + W) % W, scale);
      y = snap(travel * (H+24) - 12, scale);
      g.globalAlpha = (kind === 'rain' ? .12 + .4*k : .25 + .53*k);
      if (kind === 'rain') {
        g.fillStyle = '#9eafc5';
        const tail = 3 + depth*2;
        g.fillRect(x, y, 1, tail); g.fillRect(x-1, y+tail, 1, 2+depth);
      } else if (kind === 'leaves') {
        g.fillStyle = leafColors[i%3];
        g.fillRect(x,y,Math.cos(a*4+s*TAU)>0?3:1,2);
      } else {
        g.fillStyle = kind === 'snow' ? '#d6e2ef' : '#bcb0a8';
        g.fillRect(x,y,1+(i%3===0),1+(i%4===0));
      }
    } else {
      const star = kind === 'stars', fly = kind === 'fireflies';
      x += star ? 0 : 8 * Math.cos(a+v*TAU);
      y = star ? v * (scene.sky || 90) : H*(.44+v*.54) + 5*Math.sin(a*2+s*TAU);
      g.globalAlpha = Math.max(0, Math.sin(a*(1+i%3)+s*TAU)) * (fly ? .82 : .48);
      g.fillStyle = star ? '#dce7ee' : fly ? '#d7ce80' : '#b5a797';
      g.fillRect(snap(x,scale), snap(y,scale), k>.76?2:1, 1);
    }
  }
  g.globalAlpha = 1;
}

function animateDetail(g, scene, image, angle, scale) {
  const [kind, x, y] = scene.detail;
  const wave = (harmonic, offset = 0) => (1 + Math.sin(angle*harmonic + offset)) / 2;
  if (kind === 'water') {
    for (let row=0; row<image.height; row+=3) {
      const depth = row / image.height;
      const swell = Math.sin(angle*3 + row*.12);
      const ripple = Math.sin(angle*5 - row*.23);
      const shift = snap((.6+1.6*depth)*swell + (.3+.5*depth)*ripple, scale);
      const height = Math.min(3,image.height-row);
      g.drawImage(image,0,row,image.width,height,x+shift,y+row,image.width,height);
    }
    return;
  }
  let dx = 0, dy = 0, strength;
  switch (kind) {
    case 'cloud': dx = 9*Math.sin(angle); dy = 2*Math.sin(angle*2); strength = .66; break;
    case 'smoke': dx = 4*Math.sin(angle*2); dy = -5*wave(2); strength = .75; break;
    case 'aurora': dx = 3*Math.sin(angle); dy = 3*Math.cos(angle); strength = .18+.64*wave(2); break;
    case 'neon': strength = .12+.64*wave(2)+.16*wave(15); break;
    case 'beam': strength = .18+.66*wave(3); break;
    case 'lantern': strength = .14+.48*wave(6)+.22*wave(13); break;
    case 'candle': strength = .22+.38*wave(5)+.22*wave(9); break;
    case 'beacon': strength = .12+.80*Math.pow(wave(4),4); break;
    default: strength = .16+.43*wave(2)+.17*wave(5);
  }
  g.globalAlpha = strength;
  g.drawImage(image,x+snap(dx,scale),y+snap(dy,scale));
  g.globalAlpha = 1;
}

// Gentle wind and water motion on parts of the distance plane. The plane is drawn whole first, then each region is
// painted again with its rows nudged sideways (foliage, moss, crops) or the whole block lifted and lowered (a boat).
// Offsets are sums of whole-number cycles per loop, so a scene still repeats without a seam.
function warpRegions(g, img, regions, a, scale) {
  for (const r of regions) {
    const ph = r.ph || 0;
    if (r.t === 'bob') {
      const dy = snap(r.amp * Math.sin(a * r.cycles + ph), scale), dx = snap((r.sway || 0) * Math.sin(a * r.cycles + ph + 1.3), scale);
      g.drawImage(img, r.x, r.y, r.w, r.h, r.x + dx, r.y + dy, r.w, r.h);
      continue;
    }
    if (r.t === 'flap') { // columns lift and drop in proportion to the distance from the root: a beating wing
      const w = r.cw || 2;
      for (let x = r.x; x < r.x + r.w; x += w) {
        const t = (x - r.x) / r.w, dy = snap(r.amp * Math.pow(r.root === 'right' ? 1 - t : t, 1.3) * (Math.sin(a * r.cycles + ph - t * 1.2) + .3 * Math.sin(a * 2 * r.cycles + ph)), scale);
        g.drawImage(img, x, r.y, Math.min(w, r.x + r.w - x), r.h, x, r.y + dy, Math.min(w, r.x + r.w - x), r.h);
      }
      continue;
    }
    const step = r.step || 2, q = r.w / 4;
    for (let row = r.y; row < r.y + r.h; row += step) {
      const t = (row - r.y) / r.h, hh = Math.min(step, r.y + r.h - row);
      // 'hang' grows toward the free end (moss, hanging leaves); the default is strongest in the middle
      const env = r.env === 'top' ? (1 - t) ** 1.2 : r.env === 'hang' ? Math.min(1, t * 1.4) * (t > .8 ? (1 - t) / .2 : 1) : Math.sin(Math.PI * t) ** .6;
      const gust = r.gust ? 1 + r.gust * Math.sin(a * r.gust2 + ph) : 1;
      const sway = gust * r.amp * env * (Math.sin(a * r.cycles + row * (r.k ?? .06) + ph) + .35 * Math.sin(a * (2 * r.cycles + 1) - row * .11 + ph));
      // the outer quarters move less, so the edges of a region do not tear away from their neighbours
      for (const [x0, x1, w] of [[r.x, r.x + q, .4], [r.x + q, r.x + 3 * q, 1], [r.x + 3 * q, r.x + r.w, .4]]) {
        g.drawImage(img, x0, row, x1 - x0, hh, x0 + snap(sway * w, scale), row, x1 - x0, hh);
      }
    }
  }
}

// The foreground layer with bands of grass that ripple: wind runs along x as a travelling wave; the roots stay put.
function drawGrass(g, img, bands, a, scale) {
  let top = Math.min(...bands.map(b => b.y));
  g.drawImage(img, 0, 0, W, top, 0, 0, W, top);
  const rest = [];
  for (const b of bands) rest.push(b);
  const covered = new Uint8Array(H);
  for (const b of bands) {
    const step = 3, sw = 40;
    for (let row = b.y; row < Math.min(H, b.y + b.h); row += step) {
      const t = (row - b.y) / b.h, env = (1 - t) ** 1.3, hh = Math.min(step, b.y + b.h - row);
      for (let r = 0; r < hh; r++) covered[row + r] = 1;
      for (let x = 0; x < W; x += sw) {
        const inx = x >= b.x && x < b.x + b.w;
        const sway = inx ? b.amp * env * (Math.sin(a * b.cycles - x * .011 + row * .05) + .4 * Math.sin(a * (2 * b.cycles + 1) - x * .02)) : 0;
        g.drawImage(img, x, row, sw, hh, x + snap(sway, scale), row, sw, hh);
      }
    }
  }
  // rows between and below bands that were not drawn above
  let y = top;
  while (y < H) {
    if (covered[y]) { y++; continue; }
    let y2 = y; while (y2 < H && !covered[y2]) y2++;
    g.drawImage(img, 0, y, W, y2 - y, 0, y, W, y2 - y); y = y2;
  }
}

export function drawFrame(g, scene, art, particles, fog, frame, scale = 1) {
  const total = scene.seconds * ART_FPS;
  const phase = (frame % total) / total, a = phase * TAU;
  if (scene.draw) { scene.draw(g, phase, scale); return; }
  const fx = {g, scale, phase, f: frame % total, total, art};
  g.save();
  g.imageSmoothingEnabled = false;
  g.drawImage(art[0],0,0);
  if (scene.warp) warpRegions(g, art[0], scene.warp, a, scale);
  animateDetail(g,scene,art[2],a,scale);
  if (fog) {
    const offset = snap(phase*256,scale);
    const height = scene.mist[0] + snap(1.5*Math.sin(a*2),scale);
    for (let x=offset-256; x<W; x+=256) g.drawImage(fog,x,height);
  }
  if (scene.light) {
    const [x,y,color] = scene.light;
    const brightness = (1+Math.cos(a*3))*.32;
    g.fillStyle = color;
    for (const [radius,alpha] of [[4,.15],[2,.35],[1,.9]]) {
      g.globalAlpha = alpha*brightness;
      g.fillRect(x-radius,y-radius,radius*2+1,radius*2+1);
    }
    g.globalAlpha = 1;
  }
  drawEffects(fx, scene.fx, 'back');
  if (scene.grass) drawGrass(g, art[1], scene.grass, a, scale); else g.drawImage(art[1],0,0);
  atmosphere(g, scene, particles, phase, scale);
  drawEffects(fx, scene.fx, 'front');
  g.restore();
}

function tick(now) {
  animationId = 0;
  if (document.hidden) return;
  let playing = false;
  for (const element of visible) {
    if (!element.art) continue;
    const animate = element.hasAttribute('preview-motion') ? element.getAttribute('preview-motion') === 'on' : motionEnabled();
    element.present(now, animate);
    playing ||= animate;
  }
  if (playing) animationId = requestAnimationFrame(tick);
}
function refresh() {
  if (!document.hidden && !animationId && visible.size) animationId = requestAnimationFrame(tick);
}
const observer = new IntersectionObserver(entries => {
  for (const {target,isIntersecting} of entries) {
    if (isIntersecting && target.isConnected) {
      visible.add(target); target.load();
    } else {
      visible.delete(target);
      target.lastPaintTime = null;
    }
  }
  refresh();
});
const sizes = new ResizeObserver(entries => {
  for (const {target, contentRect} of entries) target.resize(contentRect.width, contentRect.height);
  refresh();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    cancelAnimationFrame(animationId);
    animationId = 0;
    for (const element of visible) element.lastPaintTime = null;
  } else refresh();
});
window.addEventListener('storage', e => { if (e.key === preferenceKey || e.key === null) { readMotion(); syncMotion(); } });
reduced.addEventListener('change', syncMotion);
syncMotion();

export class ProfileScene extends HTMLElement {
  static observedAttributes = ['scene','preview-motion'];
  connectedCallback() { this.setup(); observer.observe(this); sizes.observe(this); }
  disconnectedCallback() {
    observer.unobserve(this); sizes.unobserve(this); visible.delete(this);
    this.pending = null; this.art = null;
  }
  attributeChangedCallback(name) {
    if (name === 'scene' && this.isConnected) this.setup();
    refresh();
  }
  setup() {
    const id = this.getAttribute('scene');
    this.pending = null; this.art = null; this.g = null; this.scale = 0;
    this.frame = 0; this.dirty = true; this.lastPaintTime = null;
    this.scene = scenes.get(id);
    if (!this.scene) { this.replaceChildren(); this.style.backgroundImage = ''; return; }
    this.style.backgroundImage = 'url("' + artURL(id,'preview') + '")';
    this.style.backgroundPosition = this.scene.focus+'% center';
    this.canvas = document.createElement('canvas');
    this.canvas.width = W; this.canvas.height = H;
    this.canvas.style.objectPosition = this.scene.focus+'% center';
    this.canvas.setAttribute('aria-hidden','true');
    this.g = this.canvas.getContext('2d');
    this.replaceChildren(this.canvas);
    this.particles = makeParticles(id);
    this.fog = this.scene.mist ? fogRibbon(this.scene.mist[1]) : null;
    if (visible.has(this)) this.load();
  }
  resize(width, height) {
    if (!this.g || !width || !height) return;
    // Match object-fit: cover, allocating only the visible crop.
    const cover = Math.max(width/W, height/H);
    const density = cover * window.devicePixelRatio;
    const scale = density > 1.25 ? 2 : density <= .5 ? .5 : 1;
    const cw = Math.max(1, Math.round(width/cover*scale));
    const ch = Math.max(1, Math.round(height/cover*scale));
    if (this.scale === scale && this.canvas.width === cw && this.canvas.height === ch) return;
    this.scale = scale;
    this.canvas.width = cw; this.canvas.height = ch;
    const left = Math.round((cw-W*scale)*this.scene.focus/100);
    const top = Math.round((ch-H*scale)/2);
    this.g.setTransform(scale,0,0,scale,left,top);
    this.dirty = true;
  }
  load() {
    if (!this.scene || !this.g || this.art || this.pending) return;
    if (this.scene.draw) { this.art = []; refresh(); return; }
    const promise = this.pending = loadArt(this.getAttribute('scene'));
    promise.then(art => {
      if (this.pending !== promise) return;
      this.art = art; refresh();
    }).catch(() => { if (this.pending === promise) this.pending = null; });
  }
  present(now, animate) {
    if (!this.scale) this.resize(this.clientWidth, this.clientHeight);
    if (!this.scale) return;
    if (animate) {
      if (this.lastPaintTime === null) this.nextPaintTime = now;
      if (!this.dirty && now + .5 < this.nextPaintTime) return;
      const elapsed = this.lastPaintTime === null ? 0 : Math.min(now - this.lastPaintTime, 50);
      this.frame = (this.frame + elapsed*ART_FPS/1000) % (this.scene.seconds*ART_FPS);
      this.lastPaintTime = now;
      this.nextPaintTime += displayInterval;
      if (this.nextPaintTime <= now + .5) this.nextPaintTime = now + displayInterval;
    } else {
      this.lastPaintTime = null;
      if (!this.dirty) return;
    }
    // Fractional art frames interpolate motion between the original 24 Hz poses.
    drawFrame(this.g,this.scene,this.art,this.particles,this.fog,this.frame,Math.max(1,this.scale));
    this.dirty = false;
  }
}
customElements.define('profile-scene', ProfileScene);
