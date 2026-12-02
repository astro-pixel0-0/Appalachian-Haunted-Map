// Small hand-placed animated details drawn over the scene art (lights, creatures, water, weather).
// Every effect is a pure function of the loop phase, so a scene repeats without a visible seam:
// anything periodic uses a whole number of cycles per loop.
const TAU = Math.PI * 2;

const hash = (a, b = 0) => {
  let n = Math.imul(a | 0, 73856093) ^ Math.imul((b | 0) + 1, 19349663);
  n = Math.imul(n ^ (n >>> 16), 0x45d9f3b); n ^= n >>> 16;
  n = Math.imul(n, 0x27d4eb2d); n ^= n >>> 15;
  return (n >>> 0) / 4294967296;
};
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (v, lo = 0, hi = 1) => v < lo ? lo : v > hi ? hi : v;
const cyc = (c, n, off = 0) => { const u = (c.phase * n + off) % 1; return u < 0 ? u + 1 : u; };
const dot = (c, x, y, w = 1, h = 1) => c.g.fillRect(Math.round(x * c.scale) / c.scale, Math.round(y * c.scale) / c.scale, w, h);
const along = (path, t) => {
  const len = [0];
  for (let i = 1; i < path.length; i++) len[i] = len[i - 1] + Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1]);
  const at = t * len[len.length - 1];
  let i = 1; while (i < path.length - 1 && len[i] < at) i++;
  const k = clamp((at - len[i - 1]) / ((len[i] - len[i - 1]) || 1));
  return [mix(path[i - 1][0], path[i][0], k), mix(path[i - 1][1], path[i][1], k)];
};
const glow = c => { c.g.globalCompositeOperation = 'lighter'; };
const normal = c => { c.g.globalCompositeOperation = 'source-over'; c.g.globalAlpha = 1; };

// brighten (d > 0) or darken (d < 0) a rectangle
function lit(c, e, d) {
  const g = c.g;
  if (d > .02) {
    const a = Math.min(1, d * (e.gain ?? .6));
    glow(c); g.fillStyle = e.color;
    const inset = Math.min(4, Math.floor(Math.min(e.w, e.h) / 6));
    if (inset >= 1) {          // big lit areas (windows, lamps) fade in from the edge instead of showing a hard rectangle
      g.globalAlpha = a * .35; g.fillRect(e.x, e.y, e.w, e.h);
      const m = Math.max(1, Math.round(inset / 2));
      g.fillRect(e.x + m, e.y + m, e.w - m * 2, e.h - m * 2);
      g.globalAlpha = a * .3; g.fillRect(e.x + inset, e.y + inset, e.w - inset * 2, e.h - inset * 2);
    } else { g.globalAlpha = a; g.fillRect(e.x, e.y, e.w, e.h); }
    // bloom: three wider, fainter rings so the light fades out in steps instead of ending on a hard edge
    if (e.halo) for (let k = 1; k <= 3; k++) { const r = Math.round(e.halo * k * 1.2); g.globalAlpha = a * .16 / k; g.fillRect(e.x - r, e.y - r, e.w + r * 2, e.h + r * 2); }
    // a pool of light on the ground under a lamp: [centre x, centre y, radius x, radius y]
    if (e.pool) {
      const [px, py, rx, ry] = e.pool;
      for (let k = 1; k <= 3; k++) {
        g.globalAlpha = a * .09;
        for (let row = -Math.round(ry * k / 3); row <= Math.round(ry * k / 3); row++) {
          const hw = rx * k / 3 * Math.sqrt(Math.max(0, 1 - (row / Math.max(1, ry * k / 3)) ** 2));
          g.fillRect(Math.round(px - hw), py + row, Math.round(hw * 2), 1);
        }
      }
    }
  } else if (d < -.02) {
    g.fillStyle = '#05070b'; g.globalAlpha = Math.min(1, -d * (e.dim ?? .5));
    g.fillRect(e.x, e.y, e.w, e.h);
  }
  normal(c);
}

// one moth on a loop of waypoints: it darts to the next point, hovers there and every fifth point taps the lamp
function mothFlight(c, e) {
  const count = e.count || 3, N = 10, g = c.g, ease = t => t * t * (3 - 2 * t);
  for (let i = 0; i < count; i++) {
    const seg = c.phase * N + i * 1.7, k = Math.floor(seg), u = seg - k, m = ((k % N) + N) % N;
    const wp = j => { j = (j + N) % N; return j % 5 === 0 ? [e.cx + (hash(i * 31 + j, 7) - .5) * 3, e.cy + (hash(i * 31 + j, 8) - .5) * 3]
      : [e.cx + (hash(i * 31 + j, 1) * 2 - 1) * e.rx, e.cy + (hash(i * 31 + j, 2) * 2 - 1) * e.ry]; };
    const [ax, ay] = wp(m), [bx, by] = wp(m + 1), t = ease(Math.min(1, u / .38));
    const hover = u > .38 ? 1 : 0.35;
    const x = mix(ax, bx, t) + hover * 1.4 * Math.sin(c.phase * TAU * (7 + i) + i), y = mix(ay, by, t) + hover * 1.1 * Math.sin(c.phase * TAU * (9 + i) + i * 2);
    const tick = Math.floor(c.f) + i, up = tick & 1;
    glow(c); g.fillStyle = e.color || '#efe6c4'; g.globalAlpha = .1; dot(c, x - 2, y - 2, 5, 5);
    normal(c);
    g.fillStyle = e.color || '#efe6c4'; g.globalAlpha = .92;
    if (up) { dot(c, x - 2, y - 1, 2, 1); dot(c, x + 1, y - 1, 2, 1); dot(c, x - 1, y); dot(c, x + 1, y); }
    else { dot(c, x - 2, y, 2, 1); dot(c, x + 1, y, 2, 1); }
    g.fillStyle = '#9d8f6a'; dot(c, x, y, 1, 2);
    if ((m + 1) % 5 === 0 && u > .38 && u < .5) { glow(c); g.fillStyle = e.lamp || '#fff2c0'; g.globalAlpha = .55; dot(c, e.cx - 1, e.cy - 1, 3, 3); normal(c); }
  }
  normal(c);
}

function wings(c, x, y, kind, tick, color, s = 1) {
  const g = c.g, pose = tick & 1;
  g.fillStyle = color;
  const d = (dx, dy) => dot(c, x + dx * s, y + dy * s, s, s);
  if (kind === 'moth') {
    d(0, 0); if (pose) { d(-1, -1); d(1, -1); } else { d(-1, 0); d(1, 0); }
  } else if (kind === 'bat') {
    d(-1, 0); d(0, 0); d(1, 0);
    if (pose) { d(-2, 1); d(2, 1); d(-3, 1); d(3, 1); } else { d(-2, -1); d(2, -1); d(-3, -2); d(3, -2); }
  } else { // bird
    d(0, 0);
    if ((tick >> 2) % 4 === 0) { d(-2, 0); d(-1, 0); d(1, 0); d(2, 0); }
    else if (pose) { d(-1, 0); d(-2, 1); d(1, 0); d(2, 1); }
    else { d(-1, -1); d(-2, -1); d(1, -1); d(2, -1); }
  }
}

const FX = {
  // window / lamp / sign flicker: mode candle | tv | neon | pulse | blink
  flick(c, e) {
    const rate = e.rate || 2, steps = Math.round(c.total / rate), s = Math.floor(c.f / rate) % steps, seed = e.seed || 1, amp = e.amp ?? .5;
    const n = i => hash(seed, (i + steps) % steps);
    let d = 0;
    switch (e.mode || 'candle') {
      case 'candle': { // a few drafts per loop make the flame duck and recover
        d = ((n(s) + n(s - 1)) / 2 - .5) * 2 * amp;
        const gu = cyc(c, e.gusts ?? 2, hash(seed)); if (gu < .09) d -= amp * 1.3 * Math.sin(gu / .09 * Math.PI);
        break; }
      case 'buzz': { // a tired tube light that stutters in short bursts
        const bu = cyc(c, e.n || 2, hash(seed, 9));
        d = bu < .05 ? (hash(Math.floor(c.f), seed) > .5 ? -1 : .3) * amp : .25 * amp + (n(s) - .5) * .12 * amp; break; }
      case 'tv': d = (n(s) - .5) * 2 * amp; break;
      case 'neon': d = n(Math.floor(s / 3)) < (e.drop ?? .07) ? -1 : .2 * amp + (n(s) - .5) * .3 * amp; break;
      case 'pulse': d = Math.sin(c.phase * TAU * (e.n || 2) + seed) * amp; break;
      case 'blink': d = cyc(c, e.n || 6, e.off || 0) < (e.duty ?? .2) ? amp : -amp * .8; break;
    }
    lit(c, e.color2 && n(s + 7) > .5 ? {...e, color: e.color2} : e, d);
  },
  // windows of a building that switch on and off
  twink(c, e) {
    const rate = e.rate || 6, steps = Math.round(c.total / rate), s = Math.floor(c.f / rate) % steps, seed = e.seed || 1;
    glow(c); c.g.fillStyle = e.color || '#ffd890';
    e.pts.forEach(([x, y], i) => {
      const on = hash(seed + i * 17, s) < (e.p ?? .7);
      c.g.globalAlpha = on ? .35 + .65 * hash(i, s + 50) : .12;
      dot(c, x, y, e.w || 1, e.h || 1);
    });
    normal(c);
  },
  // creatures circling a point (moths at a lamp, bats at a steeple)
  orbit(c, e) {
    const count = e.count || 3, kind = e.kind || 'moth';
    if (kind === 'moth') return mothFlight(c, e);
    c.g.globalAlpha = kind === 'moth' ? .9 : 1;
    for (let i = 0; i < count; i++) {
      const dir = i % 2 ? -1 : 1, k = (e.spin || 2) + i, ang = (c.phase * k * dir + i / count) * TAU, wob = e.wobble ?? 2;
      const rx = e.rx * (.65 + .35 * hash(i, 3)) + wob * Math.sin(c.phase * TAU * (3 + i) + i);
      const ry = e.ry * (.65 + .35 * hash(i, 5)) + wob * .6 * Math.cos(c.phase * TAU * (4 + i));
      wings(c, e.cx + Math.cos(ang) * rx, e.cy + Math.sin(ang * (kind === 'moth' ? 2 : 1)) * ry, kind, Math.floor(c.f / (kind === 'bat' ? 2 : 1)) + i, e.color || (kind === 'moth' ? '#efe6c4' : '#0b0d14'), e.size || 1);
    }
    normal(c);
  },
  // a creature crossing the picture once per cycle
  fly(c, e) {
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .5;
    if (u > span) return;
    const t = u / span;
    wings(c, mix(e.x0, e.x1, t), mix(e.y0, e.y1, t) + (e.wob || 0) * Math.sin(t * TAU * 2) + (e.kind === 'bat' ? (hash(Math.floor(c.f / 2)) - .5) * 2 : 0),
      e.kind || 'bird', Math.floor(c.f / (e.flap || 3)), e.color || '#0b0d14', e.size || 1);
  },
  flutter(c, e) { // butterflies
    for (let i = 0; i < (e.n || 3); i++) {
      const ang = (c.phase * (2 + i) * (i % 2 ? -1 : 1) + i / e.n) * TAU;
      const x = e.cx + Math.cos(ang) * e.rx * (.6 + .4 * hash(i, 2)) + 2 * Math.sin(c.phase * TAU * 9 + i);
      const y = e.cy + Math.sin(ang * 2) * e.ry + 2 * Math.sin(c.phase * TAU * 11 + i * 2);
      const up = (Math.floor(c.f / 2) + i) & 1, col = e.colors[i % e.colors.length];
      c.g.fillStyle = col;
      dot(c, x - 1, y - up); dot(c, x + 1, y - up);
      c.g.fillStyle = '#2a1c10'; dot(c, x, y);
    }
  },
  wisp(c, e) { // drifting ghost lights / fireflies
    glow(c); c.g.fillStyle = e.color || '#bfe6d0';
    for (let i = 0; i < (e.n || 3); i++) {
      const ang = (c.phase * (1 + i % 2) * (i % 3 ? 1 : -1) + i / e.n) * TAU;
      const x = e.cx + Math.cos(ang) * e.rx * (.6 + .4 * hash(i, 2));
      const y = e.cy + Math.sin(ang * 2) * e.ry * (.6 + .4 * hash(i, 4)) + 2 * Math.sin(c.phase * TAU * 3 + i);
      const a = .5 + .5 * Math.sin(c.phase * TAU * (3 + i) + i);
      c.g.globalAlpha = .14 * a; dot(c, x - 1, y - 1, 3, 3);
      c.g.globalAlpha = .35 + .6 * a; dot(c, x, y);
    }
    normal(c);
  },
  smoke(c, e) {
    const n = e.n || 7, cy = e.cycles || 2;
    c.g.fillStyle = e.color || '#cfc8cf';
    for (let i = 0; i < n; i++) {
      const u = (c.phase * cy + i / n) % 1, size = 1 + Math.floor(u * 3);
      c.g.globalAlpha = (u < .12 ? u / .12 : (1 - u) / .88) * (e.alpha ?? .55);
      dot(c, e.x + (e.drift ?? 8) * u + Math.sin(u * TAU * 1.5 + i * 2) * 2.5, e.y - u * (e.rise || 26), size, size);
    }
    normal(c);
  },
  ripple(c, e) { // two concentric rings that widen and fade
    const u = cyc(c, e.n || 2, e.off || 0);
    c.g.fillStyle = e.color || '#b4c4d6';
    for (const [lag, str] of [[0, .75], [.22, .45]]) {
      const v = (u - lag) / (1 - lag); if (v <= 0) continue;
      const rx = v * (e.rx || 14), ry = v * (e.ry || 4);
      c.g.globalAlpha = (1 - v) * str;
      const steps = Math.max(8, Math.round(rx * 2.2));
      for (let i = 0; i < steps; i++) { const a = i / steps * TAU; dot(c, e.x + Math.cos(a) * rx, e.y + Math.sin(a) * ry); }
    }
    normal(c);
  },
  rainpuddle(c, e) { // raindrops landing on a puddle: a tiny splash, then double rings; each landing spot changes
    const [ax, ay, aw, ah] = e.area, cycles = e.cycles || 3, n = e.n || 6;
    for (let i = 0; i < n; i++) {
      const t = c.phase * cycles + i / n, k = Math.floor(t) % cycles, u = t - Math.floor(t);
      const x = ax + hash(i * 7 + 1, k) * aw, y = ay + hash(i * 7 + 2, k) * ah;
      const rmax = (e.r || 9) * (.6 + .6 * hash(i * 7 + 3, k));
      c.g.fillStyle = e.color || '#c4d2e2';
      if (u < .16) { c.g.globalAlpha = .9 * (1 - u / .16); const h = Math.sin(u / .16 * Math.PI) * 3; dot(c, x, y - h); dot(c, x - 1 - u * 6, y - h * .5); dot(c, x + 1 + u * 6, y - h * .5); }
      for (const [lag, str] of [[.04, .8], [.2, .5]]) {
        const v = (u - lag) / (1 - lag); if (v <= 0) continue;
        const rx = v * rmax, ry = rx * .3; c.g.globalAlpha = (1 - v) * (1 - v) * str;
        const steps = Math.max(6, Math.round(rx * 2.4));
        for (let j = 0; j < steps; j++) { const a = j / steps * TAU; dot(c, x + Math.cos(a) * rx, y + Math.sin(a) * ry); }
      }
    }
    normal(c);
  },
  cloud(c, e) { // soft pixel clouds drifting across the sky, one pass per loop (they wrap off-screen, so it loops)
    const n = e.n || 3;
    for (let i = 0; i < n; i++) {
      const w = e.w ? e.w[0] + hash(i, 5) * (e.w[1] - e.w[0]) : 130 + hash(i, 5) * 110;
      const span = 960 + 2 * w, dir = e.dir || 1;
      const x = ((hash(i, 1) * span + c.phase * span * dir) % span + span) % span - w;
      const y = e.y0 + (e.y1 - e.y0) * (n > 1 ? (i + hash(i, 2) * .5) / n : .5);
      c.g.fillStyle = e.color || '#9a8fb8';
      for (let p = 0; p < 6; p++) {
        const pr = w * (.1 + .09 * hash(i * 9 + p, 6)), px = x + w * (.14 + .72 * (p + hash(i * 9 + p, 7) * .6) / 6.6), ry = pr * .42;
        const py = y - Math.sin(Math.PI * (px - x) / w) * w * .035;
        for (let j = -Math.floor(ry); j <= ry; j += 2) {
          const hw = pr * Math.sqrt(1 - (j / ry) ** 2);
          for (const [grow, str] of [[0, .5], [4, .5]]) {
            const ww = Math.max(2, 2 * hw - grow * 2);
            c.g.globalAlpha = (e.alpha || .22) * str * (j > ry * .3 ? .55 : 1);
            c.g.fillRect(Math.round(px - ww / 2), Math.round(py + j), Math.round(ww), 2);
          }
        }
      }
    }
    normal(c);
  },
  bolt(c, e) { // a forked lightning stroke that strikes twice; it lands somewhere new each cycle
    const n = e.n || 1, t = c.phase * n + (e.off || 0), k = Math.floor(t) % n, cf = (t - Math.floor(t)) * (c.total / n);
    if (!(cf < 2 || (cf >= 4 && cf < 6))) return;
    const seed = k * 13 + (e.seed || 0);
    const [xa, xb] = e.x || [200, 700], y0 = e.y0 || 0, y1 = e.y1 || 150;
    let x = xa + hash(seed, 1) * (xb - xa);
    const segs = [], branches = [];
    for (let y = y0, i = 0; y < y1; y += 5, i++) {
      const nx = x + (hash(seed + i, 4) - .5) * 9;
      segs.push([x, y, nx, y + 5]);
      if (i > 3 && hash(seed + i, 7) > .86) branches.push([nx, y + 5, hash(seed + i, 8) > .5 ? 1 : -1, i]);
      x = nx;
    }
    for (const [bx, by, dir, i] of branches) { let px = bx, py = by; for (let s = 0; s < 6; s++) { const nx = px + dir * (2 + hash(seed + i + s, 9) * 4), ny = py + 4; segs.push([px, py, nx, ny, 1]); px = nx; py = ny; } }
    glow(c); c.g.fillStyle = e.color || '#d8e4ff';
    const flick = cf < 2 ? 1 : .7;
    for (const [x0, yy, x1, y2, thin] of segs) {
      c.g.globalAlpha = .16 * flick * (thin ? .6 : 1); c.g.fillRect(Math.round(Math.min(x0, x1)) - 2, yy, Math.abs(x1 - x0) + 5, y2 - yy);
      c.g.globalAlpha = .9 * flick * (thin ? .6 : 1); c.g.fillRect(Math.round(x0), yy, 1, 1); c.g.fillRect(Math.round(x1), yy + 2, 1, 3);
    }
    normal(c);
  },
  lamps(c, e) { // the portholes of a ship: each lamp swells and fades in a chase around the hull
    const len = e.pts.length, m = e.m || 1, k = e.k || 1;
    glow(c);
    e.pts.forEach(([x, y, w], i) => {
      const s = Math.max(0, Math.sin(TAU * (c.phase * k - i / len * m)));
      const b = .3 + .7 * s * s, ww = w || 6;
      c.g.fillStyle = e.halo || '#ffb060'; c.g.globalAlpha = .18 * b; c.g.fillRect(x - ww / 2 - 2, y - 3, ww + 4, 6);
      c.g.globalAlpha = .26 * b; c.g.fillRect(x - ww / 2 - 1, y - 2, ww + 2, 4);
      c.g.fillStyle = e.color || '#fff0b8'; c.g.globalAlpha = .85 * b; c.g.fillRect(x - ww / 2 + 1, y - 1, Math.max(1, ww - 2), 2);
    });
    normal(c);
  },
  aurora(c, e) { // travelling green shimmer through the curtains
    const [ax, ay, aw, ah] = e.area; glow(c);
    for (let x = ax; x < ax + aw; x += 4) {
      const w = Math.sin(TAU * (c.phase * (e.cycles || 2) - (x - ax) / aw * (e.waves || 3)));
      const b = Math.max(0, w) ** 1.5; if (b < .03) continue;
      const gr = c.g.createLinearGradient(0, ay, 0, ay + ah);
      gr.addColorStop(0, 'rgba(90,255,170,0)'); gr.addColorStop(.35, e.color || 'rgba(90,255,170,1)'); gr.addColorStop(1, 'rgba(90,255,170,0)');
      c.g.fillStyle = gr; c.g.globalAlpha = b * (e.str ?? .2); c.g.fillRect(x, ay, 4, ah);
    }
    normal(c);
  },
  yagi(c, e) { // a rooftop TV antenna turning on its mast: the boom foreshortens and the elements slide past
    const a = c.phase * TAU * (e.cycles || 2), cs = Math.cos(a), sn = Math.sin(a);
    // cover the painted antenna with a patch of sky (antenna pixels filled in from their neighbours)
    if (!e._img) { e._img = new Image(); e._img.src = e.patch; }
    if (e._img.complete && e._img.naturalWidth) c.g.drawImage(e._img, e.x0, e.y0);
    const cx = e.mx, cy = e.cy, S = e.s;
    c.g.fillStyle = '#9d8f7c'; const bx0 = Math.round(cx + S[0] * cs), bx1 = Math.round(cx + S[S.length - 1] * cs);
    c.g.fillRect(Math.min(bx0, bx1), cy, Math.abs(bx1 - bx0) + 1, 1);
    S.forEach((s, i) => {
      const z = s * sn, near = z > 0, len = Math.round((e.len || 14) * (1 - i / S.length * .35) * (1 + z * .004));
      c.g.fillStyle = near ? '#d9c9ae' : '#7a6f66';
      c.g.fillRect(Math.round(cx + s * cs), cy - (len >> 1), 1, len);
    });
    c.g.fillStyle = '#d9c9ae'; c.g.fillRect(e.mx, cy - 8, 1, 6);
  },
  drip(c, e) {
    const u = cyc(c, e.n || 3, e.off || 0);
    c.g.fillStyle = e.color || '#9fb4c8';
    if (u < .55) { const t = u / .55; c.g.globalAlpha = .9; dot(c, e.x, mix(e.y0, e.y1, t * t), 1, 2); }
    else if (u < .72) { const k = (u - .55) / .17; c.g.globalAlpha = (1 - k) * .8; dot(c, e.x - 1 - k * 2, e.y1 - k * 2); dot(c, e.x + 1 + k * 2, e.y1 - k * 2); }
    normal(c);
  },
  glint(c, e) { // sparkles on snow, water, wet stone
    const [ax, ay, aw, ah] = e.area, cy = e.cycles || 5;
    c.g.fillStyle = e.color || '#ffffff';
    for (let i = 0; i < (e.n || 20); i++) {
      const t = (c.phase * cy + hash(i, 7)) % 1;
      if (t > .07) continue;
      const x = ax + hash(i, 1) * aw, y = ay + hash(i, 2) * ah;
      c.g.globalAlpha = t < .035 ? 1 : .6; dot(c, x, y);
      if (t > .012 && t < .05) { c.g.globalAlpha = .5; dot(c, x - 1, y); dot(c, x + 1, y); dot(c, x, y - 1); dot(c, x, y + 1); }
    }
    normal(c);
  },
  sparks(c, e) { // embers, dust or glitter rising through a patch of light
    const [ax, ay, aw, ah] = e.area, cy = e.cycles || 3;
    c.g.fillStyle = e.color || '#ffcf80';
    for (let i = 0; i < (e.n || 8); i++) {
      const u = (c.phase * cy + hash(i, 1)) % 1;
      c.g.globalAlpha = (1 - u) * (.35 + .6 * hash(i, 4));
      dot(c, ax + hash(i, 2) * aw + Math.sin(u * TAU * 2 + hash(i, 3) * TAU) * (e.sway ?? 1.5), ay + ah - u * ah);
    }
    normal(c);
  },
  eyes(c, e) { // a pair of eyes that open, blink and close again
    const u = cyc(c, e.n || 1, e.off || 0);
    if (u < .2 || u > .85) return;
    const a = Math.min(1, (u - .2) / .08, (.85 - u) / .08);
    if (u > .5 && u < .53) return;
    glow(c); c.g.fillStyle = e.color || '#e0453a';
    c.g.globalAlpha = a * .2; dot(c, e.x - 1, e.y - 1, 4, 3); dot(c, e.x + e.gap - 1, e.y - 1, 4, 3);
    c.g.globalAlpha = a; dot(c, e.x, e.y, 2, 1); dot(c, e.x + e.gap, e.y, 2, 1);
    normal(c);
  },
  flash(c, e) { // lightning: a few quick pulses once per cycle
    const cf = cyc(c, e.n || 1, e.off || 0) * (c.total / (e.n || 1));
    const k = cf < 2 ? 1 : cf < 4 ? .2 : cf < 6 ? .9 : cf < 9 ? .35 : cf < 14 ? .1 : 0;
    if (!k) return;
    glow(c);
    const [x, y, w, h] = e.area, gr = c.g.createLinearGradient(0, y, 0, y + h);
    gr.addColorStop(0, e.color || '#cfe0ff'); gr.addColorStop(.55, e.color || '#cfe0ff'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    c.g.fillStyle = gr; c.g.globalAlpha = k * (e.str ?? .35); c.g.fillRect(x, y, w, h);
    normal(c);
  },
  // a tiny person: walks with a four-pose stride and swinging arms, can stop to glance around, carry a lantern,
  // or (mode: 'idle') stand behind a window shifting, looking about and sipping from a cup
  figure(c, e) {
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .8;
    if (u > span) return;
    const t = u / span, k = e.u || 1, g = c.g, idle = e.mode === 'idle', f = c.f;
    let x = e.x0, moving = !idle;
    if (!idle) {
      const [at, dur] = e.stop || [2, 0];
      const p = dur ? (t < at ? t / (1 - dur) : t < at + dur ? at / (1 - dur) : (t - dur) / (1 - dur)) : t;
      moving = !(dur && t >= at && t < at + dur);
      x = mix(e.x0, e.x1, p);
    }
    const dir = e.x1 >= e.x0 ? 1 : -1, y = e.y, edge = Math.min(1, t / .06, (1 - t) / .06);
    const step = Math.floor(f / 3) & 3, together = !(step & 1);
    const look = !moving && Math.sin(c.phase * TAU * 3 + (e.off || 0) * 9) > .55 ? dir : 0;      // head turns while standing
    const shuffle = idle && Math.sin(c.phase * TAU * 2 + (e.off || 0) * 5) > .8 ? k : 0;         // weight shifts now and then
    const sip = idle && e.cup && cyc(c, 3, .2 + (e.off || 0)) < .22;                              // raises a cup
    const by = moving && together ? -k : 0, X = x + shuffle;
    g.save();
    if (e.clip) { g.beginPath(); g.rect(...e.clip); g.clip(); }
    g.fillStyle = e.color || '#07090d'; g.globalAlpha = (e.clip ? 1 : .9) * edge;
    const r = (dx, dy, w, h) => dot(c, X + dx * k, y + (dy * k) + by, w * k, h * k);          // body units: head and torso scale with size
    const arm = (dx, dy, h) => dot(c, X + dx, y + dy * k + by, 1, h * k);                        // arms stay one pixel wide at any size
    const hx = X + look * k, hy = y - 8 * k + by;
    if (k >= 2) { dot(c, hx + 1, hy, 2 * k - 2, 1); dot(c, hx, hy + 1, 2 * k, 2 * k - 2); dot(c, hx + 1, hy + 2 * k - 1, 2 * k - 2, 1); } // rounded head
    else r(look, -8, 2, 2);
    r(0, -6, 2, 3);                                                     // torso
    if (sip) { arm(-1, -6, 3); arm(2 * k, -7, 3); dot(c, X + 2 * k, y - 8 * k + by, Math.max(1, k - 1), Math.max(1, k - 1)); }
    else { arm(-1, -6 + (step === 1 ? 1 : 0), 3); arm(2 * k, -6 + (step === 3 ? 1 : 0), 3); }   // arms swing opposite to the legs
    if (moving) {                                                       // legs
      if (together) { r(0, -3, 1, 3); r(1, -3, 1, 3); }
      else if (step === 1) { r(0, -3, 1, 3); r(1, -3, 1, 2); r(2, -1, 1, 1); }
      else { r(1, -3, 1, 3); r(0, -3, 1, 2); r(-1, -1, 1, 1); }
    } else { r(0, -3, 1, 3); r(1, -3, 1, 3); }
    if (e.lamp) {                                                       // a swinging lantern with a warm halo
      const lx = X + (dir > 0 ? 3 : -2) * k, ly = y + (-4 + (moving ? (step & 1 ? 1 : 0) : 0)) * k;
      g.fillStyle = '#2a2016'; dot(c, lx, ly, k, 2 * k);
      glow(c); g.fillStyle = e.lamp;
      g.globalAlpha = .95 * edge; dot(c, lx, ly + k * .5, k, k);
      for (let q = 1; q <= 3; q++) { g.globalAlpha = .11 * edge / q; dot(c, lx - q * 2 * k, ly + k * .5 - q * 2 * k, k + q * 4 * k, k + q * 4 * k); }
    }
    if (sip) { glow(c); g.fillStyle = '#ffd890'; g.globalAlpha = .7 * edge; dot(c, X + 2 * k, y - 8 * k + by, Math.max(1, k - 1), Math.max(1, k - 1)); }
    g.restore(); normal(c);
  },
  leap(c, e) { // a fish breaks the surface, arcs over the water and lands with a splash
    const u = cyc(c, e.n || 1, e.off || 0), air = e.span ?? .06;
    c.g.fillStyle = e.color || '#c9d8e8';
    if (u < air) {
      const t = u / air, x = mix(e.x0, e.x1, t), y = e.y - (e.h || 14) * 4 * t * (1 - t), up = t < .5;
      c.g.globalAlpha = .95; dot(c, x, y, 3, 1); dot(c, x + (up ? 2 : -2), y + (up ? -1 : 1));
      if (t < .2 || t > .8) { c.g.globalAlpha = .7; dot(c, x - 2, y + 2); dot(c, x + 3, y + 2); }   // droplets at take-off and landing
    } else if (u < air + .09) {
      const k = (u - air) / .09, rx = k * (e.rx || 12), ry = k * 2.5;
      c.g.globalAlpha = (1 - k) * .7;
      for (let i = 0; i < 16; i++) { const a = i / 16 * TAU; dot(c, e.x1 + Math.cos(a) * rx, e.y + Math.sin(a) * ry); }
    }
    normal(c);
  },
  rings(c, e) { // radio waves leaving an antenna
    const cnt = e.count || 3, cy = e.cycles || 3;
    c.g.fillStyle = e.color || '#ff7060';
    for (let k = 0; k < cnt; k++) {
      const u = (c.phase * cy + k / cnt) % 1, r = 3 + u * (e.maxr || 70);
      c.g.globalAlpha = (1 - u) * (e.alpha ?? .55);
      const a0 = e.a0 ?? -Math.PI * .95, a1 = e.a1 ?? -Math.PI * .05, step = Math.max(.02, 1.6 / r);
      let i = 0;
      for (let a = a0; a <= a1; a += step, i++) if (!(i & 1)) dot(c, e.x + Math.cos(a) * r, e.y + Math.sin(a) * r * (e.squash ?? 1));
    }
    normal(c);
  },
  sweep(c, e) { // a searchlight swinging back and forth
    const a = mix(e.a0, e.a1, .5 + .5 * Math.sin(c.phase * TAU * (e.n || 1))), sp = e.spread || .04, g = c.g;
    glow(c); g.fillStyle = e.color || '#d8e8c0';
    for (const [k, alpha] of [[1, .07], [.45, .08]]) {
      g.globalAlpha = alpha; g.beginPath(); g.moveTo(e.x, e.y);
      g.lineTo(e.x + Math.cos(a - sp * k) * e.len, e.y + Math.sin(a - sp * k) * e.len);
      g.lineTo(e.x + Math.cos(a + sp * k) * e.len, e.y + Math.sin(a + sp * k) * e.len);
      g.closePath(); g.fill();
    }
    normal(c);
  },
  rim(c, e) { // chasing lights around a ship
    const len = e.pts.length, k = e.k || 3, step = Math.floor(c.phase * k * len * (e.m || 1));
    glow(c); c.g.fillStyle = e.color || '#ffd890';
    e.pts.forEach(([x, y], i) => {
      c.g.globalAlpha = ((i - step) % k + k) % k === 0 ? .95 : .2;
      dot(c, x, y, e.size || 2, e.size || 2);
    });
    normal(c);
  },
  rise(c, e) { // a cow taken up the beam
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .45;
    if (u > span) return;
    const t = u / span, x = e.x + Math.sin(t * TAU * 2) * 2, y = mix(e.y0, e.y1, t), tilt = Math.floor(c.f / 4) & 1;
    c.g.fillStyle = e.color || '#0a1612'; c.g.globalAlpha = t > .85 ? (1 - t) / .15 : 1;
    dot(c, x - 3, y + tilt, 6, 3); dot(c, x + 3, y - 1 + tilt, 2, 2);
    dot(c, x - 2, y + 3 + tilt, 1, 2); dot(c, x + 1, y + 3 + tilt, 1, 2);
    normal(c);
  },
  car(c, e) { // headlights coming down a road
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .4;
    if (u > span) return;
    const t = u / span, [x, y] = along(e.path, t), gap = 2 + t * (e.gap || 14), size = 1 + Math.floor(t * 2.2);
    const a = Math.min(1, t / .12, (1 - t) / .1);
    glow(c); c.g.fillStyle = e.color || '#fff6d0';
    c.g.globalAlpha = .12 * a; dot(c, x - gap, y - 1, gap * 2 + size, size + 2);
    c.g.globalAlpha = a; dot(c, x - gap / 2, y, size, size); dot(c, x + gap / 2, y, size, size);
    normal(c);
  },
  drift(c, e) { // a leaf floating downstream
    const u = cyc(c, e.n || 1, e.off || 0), [x, y] = along(e.path, u);
    c.g.fillStyle = e.color || '#d9772f'; c.g.globalAlpha = Math.min(1, u / .05, (1 - u) / .05);
    dot(c, x, y + Math.sin(u * TAU * 14) * .6, 2, 1);
    normal(c);
  },
  roll(c, e) { // tumbleweed
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .6;
    if (u > span) return;
    const t = u / span, x = mix(e.x0, e.x1, t), r = e.r || 4, bounce = Math.abs(Math.sin(t * TAU * 5)) * 3, rot = t * TAU * 6;
    c.g.fillStyle = e.color || '#7a5a38';
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + rot; dot(c, x + Math.cos(a) * r, e.y - r - bounce + Math.sin(a) * r); }
    dot(c, x - 1, e.y - r - bounce); dot(c, x + 1, e.y - r - bounce - 1);
    normal(c);
  },
  shoot(c, e) { // shooting star
    const u = cyc(c, e.n || 1, e.off || 0), span = e.span ?? .05;
    if (u > span) return;
    const t = u / span; c.g.fillStyle = e.color || '#eaf2ff';
    for (let i = 0; i < 9; i++) {
      const q = clamp(t - i * .025);
      c.g.globalAlpha = (1 - i / 9) * (1 - t * .5);
      dot(c, mix(e.x0, e.x1, q), mix(e.y0, e.y1, q));
    }
    normal(c);
  },
};

const FRONT = new Set(['orbit', 'fly', 'flutter', 'wisp', 'rings', 'roll', 'leap']);
export function drawEffects(c, list, layer) {
  if (!list) return;
  c.g.save();
  for (const e of list) if ((e.layer || (FRONT.has(e.t) ? 'front' : 'back')) === layer) FX[e.t](c, e);
  c.g.restore();
}
