// "Mothman" redrawn entirely in code: a 240 × 90 grid of chunky cells (4 art pixels each), every layer separate so
// every layer can move. All motion uses whole-number cycles per loop, so the 20 s loop has no seam.
const U = 4, GW = 240, GH = 90, TAU = Math.PI * 2;
const hs = (i, j = 0) => { const v = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return v - Math.floor(v); };

export function drawMothmanLite(g, phase) {
  const a = phase * TAU;
  g.save();
  g.imageSmoothingEnabled = false;
  const R = (x, y, w, h, c, al = 1) => { g.globalAlpha = al; g.fillStyle = c; g.fillRect(Math.round(x) * U, Math.round(y) * U, w * U, h * U); };
  const disc = (cx, cy, r, c, al = 1) => { for (let y = -r; y <= r; y++) { const w = Math.floor(Math.sqrt(r * r - y * y + .5)); R(cx - w, cy + y, w * 2 + 1, 1, c, al); } };
  const line = (x0, y0, x1, y1, c, t = 1, al = 1) => { // pixel line, t cells thick
    x0 = Math.round(x0); y0 = Math.round(y0); x1 = Math.round(x1); y1 = Math.round(y1);
    const dx = Math.abs(x1 - x0), dy = -Math.abs(y1 - y0), sx = x0 < x1 ? 1 : -1, sy = y0 < y1 ? 1 : -1;
    let err = dx + dy;
    for (;;) { R(x0, y0, t, t, c, al); if (x0 === x1 && y0 === y1) break; const e2 = 2 * err; if (e2 >= dy) { err += dy; x0 += sx; } if (e2 <= dx) { err += dx; y0 += sy; } }
  };

  // ---- sky: dithered colour bands
  const sky = ['#150c2e', '#1d1040', '#2a1650', '#3a1c60', '#4d2570', '#663178', '#85417c', '#a5547f'];
  sky.forEach((c, b) => {
    R(0, b * 8, GW, 8, c);
    if (b < sky.length - 1) for (let x = b % 2; x < GW; x += 2) R(x, b * 8 + 7, 1, 1, sky[b + 1]);
  });
  // stars
  for (let i = 0; i < 46; i++) {
    const x = Math.floor(hs(i, 1) * GW), y = Math.floor(hs(i, 2) * 30), al = .25 + .75 * Math.max(0, Math.sin(a * (1 + i % 3) + i * 1.7));
    R(x, y, 1, 1, '#efe4ff', al);
    if (i % 7 === 0) { R(x - 1, y, 3, 1, '#efe4ff', al * .5); R(x, y - 1, 1, 3, '#efe4ff', al * .5); }
  }
  // moon with a breathing halo
  const mx = 100, my = 14, pulse = .5 + .5 * Math.sin(a * 2);
  disc(mx, my, 15, '#e9c9a0', .05 + .04 * pulse); disc(mx, my, 11, '#f0d9b0', .09 + .05 * pulse);
  disc(mx, my, 7, '#f4e8c6');
  for (const [cx, cy, r] of [[-2, -2, 1], [2, 2, 1], [-3, 3, 0], [3, -3, 0]]) disc(mx + cx, my + cy, r, '#d9c8a2');

  // ---- clouds (three depths, each a soft lumpy blob that wraps around the edge)
  const cloud = (i, y, w, h, k, body, hi, lo) => {
    const span = GW + w, x = ((hs(i, 4) * span + phase * k * span) % span + span) % span - w;
    for (let j = 0; j < h; j++) {
      const f = Math.pow(Math.sin(Math.PI * (j + .6) / (h + .2)), .55), ww = Math.max(3, Math.round(w * f * (.82 + .18 * Math.sin(j * 1.9 + i * 2.3))));
      const off = Math.round((w - ww) / 2 + 1.4 * Math.sin(j * 1.3 + i));
      R(x + off, y + j, ww, 1, j === 0 ? hi : j >= h - 2 ? lo : body);
    }
    for (let b = 0; b < 3; b++) { const bw = Math.round(w * (.18 + hs(i, b + 7) * .12)); disc(Math.round(x + w * (.22 + b * .28)), y + 1, Math.max(2, Math.round(bw / 3)), body); }
  };
  cloud(1, 9, 46, 6, 1, '#5b3377', '#a07ab8', '#47285f');
  cloud(2, 21, 64, 7, 1, '#6a3d84', '#b48cc0', '#52306c');
  cloud(3, 5, 30, 4, 1, '#50306c', '#8a68a6', '#412858');
  cloud(4, 30, 52, 6, 2, '#7a4688', '#c29bc4', '#5e3874');
  cloud(5, 15, 38, 5, 2, '#6a3d84', '#b48cc0', '#52306c');

  // ---- hills and drifting mist
  for (let x = 0; x < GW; x++) {
    const y1 = Math.round(48 + 4 * Math.sin(x * .05) + 3 * Math.sin(x * .13 + 1)), y2 = Math.round(55 + 3 * Math.sin(x * .07 + 2) + 2 * Math.sin(x * .2));
    R(x, y1, 1, 62 - y1, '#2b1a4a'); R(x, y2, 1, 62 - y2, '#1f1238');
  }
  for (let x = 0; x < GW; x += 2) R(x, 52 + Math.round(Math.sin(x * .09 + a * 2)), 2, 4, '#b9a6d9', .08 + .07 * Math.sin(x * .07 - a * 2) ** 2);

  // ---- town on the far bank
  const bld = [[18, 7, 6], [26, 6, 8], [33, 9, 5], [43, 7, 7], [51, 8, 6], [76, 8, 7], [85, 10, 5], [96, 6, 8], [104, 7, 5]];
  bld.forEach(([x, w, h], i) => {
    R(x, 60 - h, w, h, '#170d2a'); R(x, 60 - h - 1, w, 1, '#170d2a');
    for (let wx = x + 1; wx < x + w - 1; wx += 2) for (let wy = 60 - h + 1; wy < 59; wy += 2) {
      const on = Math.floor(phase * 6 + hs(wx, wy) * 6) % 6 !== 0 && hs(wx, wy + 3) > .35;
      if (on) R(wx, wy, 1, 1, '#ffd28a');
    }
  });
  R(59, 52, 11, 8, '#170d2a'); disc(64, 52, 4, '#170d2a'); R(64, 44, 1, 4, '#170d2a'); R(60, 53, 9, 1, '#ffd28a', .8);
  R(61, 55, 1, 2, '#ffd28a'); R(64, 55, 1, 2, '#ffd28a'); R(67, 55, 1, 2, '#ffd28a');
  R(112, 44, 1, 16, '#170d2a'); R(118, 44, 1, 16, '#170d2a'); disc(115, 41, 4, '#170d2a'); R(111, 38, 9, 1, '#170d2a');
  for (let x = 14; x < 126; x += 7) { const f = .75 + .25 * Math.sin(a * 6 + x); R(x, 59, 1, 1, '#ffb84a', f); R(x - 1, 58, 3, 1, '#ffb84a', .15 * f); }

  // ---- river: banded water, ripple streaks that slide, shimmering reflections
  ['#2a1f5a', '#241a50', '#1e1545', '#181038'].forEach((c, i) => R(0, 62 + i * 7, GW, 7, c));
  for (let i = 0; i < 70; i++) {
    const d = hs(i, 11), y = 63 + Math.floor(d * 26), cyc = 1 + Math.floor(d * 3), dir = i % 2 ? 1 : -1;
    const x = ((hs(i, 12) * GW + phase * cyc * dir * GW) % GW + GW) % GW, len = 3 + Math.floor(hs(i, 13) * 6 * (.5 + d));
    R(x, y + Math.round(Math.sin(a * 2 + i)), len, 1, '#5d4a9c', .22 + .3 * d);
  }
  for (let y = 63; y < 90; y += 2) {
    const d = (y - 62) / 28, w = 2 + Math.round(3 * Math.abs(Math.sin(a * 2 + y * .7)) * (1 - d * .5)), cx = mx + Math.round(2 * Math.sin(a * 3 + y * .5));
    R(cx - (w >> 1), y, w, 1, '#f0dcab', .6 * (1 - d * .6));
  }
  bld.forEach(([x, w], i) => { if (i % 2) for (let y = 63; y < 74; y += 2) R(x + 2 + Math.round(Math.sin(a * 3 + y)), y, 1, 1, '#ffb84a', .3 * (1 - (y - 63) / 11)); });
  for (const px of [131, 150]) { R(px, 56, 8, 12, '#150c26'); R(px - 1, 56, 10, 1, '#2a1c42'); R(px, 68, 8, 1, '#8a7ac8', .25 + .1 * Math.sin(a * 2 + px)); }

  // ---- far bridge: dark truss with blinking lamps
  line(112, 50, 192, 50, '#150c26', 2);
  line(112, 44, 150, 38, '#150c26', 1); line(150, 38, 192, 38, '#150c26', 1);
  for (let x = 114; x <= 190; x += 8) { R(x, x < 150 ? 44 - Math.round((x - 112) / 38 * 6) : 38, 1, 12, '#150c26'); line(x, 50, x + 8, x < 150 ? 44 - Math.round((x - 104) / 38 * 6) : 38, '#150c26'); }
  for (let x = 118; x < 192; x += 14) { const f = .6 + .4 * Math.sin(a * 5 + x); R(x, 40, 2, 2, '#ffd890', f); R(x - 1, 39, 4, 4, '#ffb060', .15 * f); }

  // ---- near rusted girders with the moth-man perched on a beam
  line(176, 90, 218, 2, '#4a2224', 5); line(178, 90, 220, 2, '#7a3a30', 1);
  R(226, 0, 7, 90, '#3a1a1e'); R(226, 0, 1, 90, '#6a3028');
  R(178, 41, 62, 3, '#5a2a28'); R(178, 41, 62, 1, '#8a4a3a');
  for (let x = 180; x < 240; x += 6) R(x, 42, 1, 2, '#2a1214');

  // Mothman: breathing body, fan-shaped wings that beat with a pause, glowing eyes, twitching antennae
  const bob = Math.round(.6 * Math.sin(a * 4)), cx = 201, base = 43;
  const beat = Math.sin(a * 4) * (.55 + .45 * Math.sin(a)), tw = Math.sin(a * 6);
  const fill = (pts, c) => { // scanline polygon fill, one cell row at a time
    let lo = 1e9, hi = -1e9; for (const p of pts) { lo = Math.min(lo, p[1]); hi = Math.max(hi, p[1]); }
    for (let y = Math.floor(lo); y <= hi; y++) {
      const xs = [];
      for (let i = 0; i < pts.length; i++) { const p = pts[i], q = pts[(i + 1) % pts.length]; if ((p[1] <= y + .5) !== (q[1] <= y + .5)) xs.push(p[0] + (y + .5 - p[1]) / (q[1] - p[1]) * (q[0] - p[0])); }
      xs.sort((u, v) => u - v);
      for (let i = 0; i + 1 < xs.length; i += 2) R(Math.round(xs[i]), y, Math.max(1, Math.round(xs[i + 1]) - Math.round(xs[i])), 1, c);
    }
  };
  // a wing is a filled shape with scalloped tips; mirror = -1 draws the left one. Both lift and drop together.
  const wing = (S, H, mirror, th1, th0, L, f, n, col, rib) => {
    const ang = th => mirror < 0 ? Math.PI - th : th, pts = [S], tips = [];
    for (let k = 0; k <= n; k++) {
      const t = k / n, th = ang(th1 + (th0 - th1) * t - f * (1 - .4 * t)), len = L * (1 - .22 * t) * (k % 2 ? .72 : 1);
      const p = [S[0] + Math.cos(th) * len, S[1] + Math.sin(th) * len]; pts.push(p); if (!(k % 2)) tips.push(p);
    }
    pts.push(H); fill(pts, col);
    tips.forEach((p, i) => line(S[0], S[1], p[0], p[1], rib, 1, .7));
    line(S[0], S[1], tips[0][0], tips[0][1], '#5a4a7c', 1);
  };
  const sh = [cx + 2, base - 13 + bob];
  R(cx - 3, base - 14 + bob, 8, 13, '#17111f'); R(cx - 2, base - 13 + bob, 4, 8, '#2a2036');
  R(cx - 2, base - 2, 2, 2, '#17111f'); R(cx + 1, base - 2, 2, 2, '#17111f');
  wing([cx - 1, sh[1]], [cx - 2, base - 3], -1, -1.55, -.3, 24, beat * .6, 6, '#1d1632', '#2e2446');
  wing(sh, [cx + 4, base - 3], 1, -1.55, -.3, 26, beat * .6, 6, '#241b3a', '#34294e');
  disc(cx + 1, base - 18 + bob, 4, '#1c1528');
  const eye = .75 + .25 * Math.sin(a * 3), look = Math.round(Math.sin(a * 2) > .7 ? 1 : 0);
  R(cx - 2 + look, base - 19 + bob, 2, 2, '#ff3a2a'); R(cx + 2 + look, base - 19 + bob, 2, 2, '#ff3a2a');
  R(cx - 4 + look, base - 20 + bob, 9, 5, '#ff3a2a', .13 * eye); R(cx - 3 + look, base - 19 + bob, 7, 3, '#ff6a4a', .2 * eye);
  line(cx - 1, base - 20 + bob, cx - 5 + Math.round(tw), base - 27 + bob, '#1c1528'); line(cx + 1, base - 20 + bob, cx + 5 - Math.round(tw), base - 27 + bob, '#1c1528');
  R(cx - 6 + Math.round(tw), base - 28 + bob, 2, 1, '#1c1528'); R(cx + 5 - Math.round(tw), base - 28 + bob, 2, 1, '#1c1528');

  // a bat crossing the sky
  { const bx = phase * 250 - 8, by = 30 + 8 * Math.sin(a * 3), up = Math.sin(a * 40) > 0;
    R(bx, by, 2, 1, '#10091e'); if (up) { line(bx - 1, by, bx - 4, by - 2, '#10091e'); line(bx + 2, by, bx + 5, by - 2, '#10091e'); } else { line(bx - 1, by, bx - 4, by + 1, '#10091e'); line(bx + 2, by, bx + 5, by + 1, '#10091e'); } }

  // ---- foreground tree on the left, its branches and leaves swaying with the wind
  for (let y = 0; y < GH; y++) { const w = 7 + Math.round(y / GH * 9 + 1.5 * Math.sin(y * .22)); R(0, y, w, 1, '#0d0716'); R(w - 1, y, 1, 1, '#1d1230'); }
  const gust = 1 + .4 * Math.sin(a);
  const branches = [[[7, 10], [22, 13], [40, 5], [60, 4]], [[6, 24], [24, 20], [46, 25]], [[5, 38], [18, 40], [34, 49]], [[9, 3], [30, 7], [56, 1]]];
  const leafCols = ['#7a2a2a', '#a8402e', '#c46a38', '#5a1e2a'];
  branches.forEach((pts, bi) => {
    const P = pts.map(([x, y], k) => [x + gust * 1.4 * k * Math.sin(a * 2 + bi) * .7, y + gust * .9 * k * Math.sin(a * 3 + bi * 1.7) * .6]);
    for (let k = 0; k < P.length - 1; k++) line(P[k][0], P[k][1], P[k + 1][0], P[k + 1][1], '#0d0716', k ? 1 : 2);
    P.forEach(([x, y], k) => { if (!k) return; for (let l = 0; l < 11; l++) { const lx = x + (hs(bi * 9 + k, l) - .5) * 14 + Math.round(Math.sin(a * 3 + l + k)), ly = y + (hs(bi * 9 + k, l + 20) - .2) * 9 + Math.round(Math.sin(a * 4 + l * 1.3)); R(lx, ly, 3, 2, leafCols[(l + k + bi) % 4], .95); R(lx + 1, ly + 2, 1, 1, '#0d0716', .8); } });
  });
  for (let i = 0; i < 6; i++) { const t = (phase + i / 6) % 1, x = 14 + hs(i, 31) * 70 + 8 * Math.sin(t * TAU * 2 + i) + t * 12, y = t * 95 - 3; R(x, y, 2, 1, leafCols[i % 3]); }

  // ---- grass and cattails along the bottom edge
  for (let x = 0; x < 160; x += 2) {
    const h = 3 + Math.floor(hs(x, 41) * 5), s = 1.6 * Math.sin(a * 3 - x * .12 + hs(x, 42) * 2) + .5 * Math.sin(a * 6 - x * .2), col = ['#1c1a2e', '#2a2440', '#3b2f55'][x % 3];
    R(x, 90 - h, 1, h, col); R(x + Math.round(s * .5), 90 - h - 1, 1, 2, col); R(x + Math.round(s), 90 - h - 3, 1, 2, x % 7 ? '#4d3b6a' : '#8a5a3a');
  }
  for (const x of [40, 75, 104, 130]) { const s = Math.sin(a * 2 + x * .1) * 1.5; line(x, 90, x + s, 74, '#241c36'); R(x + s - 1, 70, 2, 5, '#5a3a2a'); }
  line(150, 90, 196, 78, '#3a2420', 1); line(150, 91, 196, 79, '#1c1210', 1);
  g.restore();
}
