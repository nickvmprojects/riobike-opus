// Turns map/ (read only) into data/copacabana.json. Run: node tools/build_route.mjs
// Game space is Three.js style: x east, y up, z = -north, shifted so numbers stay small.
import fs from 'node:fs';
const M = new URL('../map/', import.meta.url), OUT = new URL('../data/', import.meta.url);
const J = f => JSON.parse(fs.readFileSync(new URL(f, M)));
const route = J('routes/1_copacabana.json'), roads = J('roads.json'), blds = J('buildings.json'), nat = J('nature.json'), meta = J('meta.json');
const OX = 3700, OZ = 2000, HALF = 11, STEP = 5;
const W = (x, y) => [x - OX, -y - OZ];

// 1. Avenue axis = middle of the median. The route rides the inland side until 3.83 km,
//    then hooks to the beach side; both are 11 m from the axis, so the hook disappears.
const rp = route.points, axis = [];
for (let i = 0; i < rp.length; i++) {
  const s = rp[i][3]; if (s > 3805 && s < 3885) continue;
  const a = rp[Math.max(0, i - 2)], b = rp[Math.min(rp.length - 1, i + 2)];
  const [ax, az] = W(a[0], a[1]), [bx, bz] = W(b[0], b[1]), l = Math.hypot(bx - ax, bz - az);
  const rx = -(bz - az) / l, rz = (bx - ax) / l, k = s < 3850 ? -HALF : HALF, [x, z] = W(rp[i][0], rp[i][1]);
  axis.push([x + rx * k, z + rz * k, rp[i][2]]);
}
const resample = (p, step) => {
  const out = [p[0].slice()]; let need = step;
  for (let i = 1; i < p.length; i++) {
    let a = p[i - 1]; const b = p[i]; let l = Math.hypot(b[0] - a[0], b[1] - a[1]);
    while (l >= need) { const t = need / l; a = a.map((v, k) => v + (b[k] - v) * t); out.push(a); l -= need; need = step; }
    need -= l;
  }
  return out;
};
const smooth = (p, sig) => p.map((_, i) => {
  const w = Math.min(i, p.length - 1 - i, Math.ceil(sig * 2.5)); let sw = 0; const o = p[0].map(() => 0);
  for (let k = -w; k <= w; k++) { const g = Math.exp(-k * k / (2 * sig * sig)); sw += g; p[i + k].forEach((v, j) => o[j] += v * g); }
  return o.map(v => v / sw);
});
let ax = resample(smooth(resample(axis, STEP), 12), STEP);
// 2. Heights: keep where the rises are, flatten them to a gentle 2 m range (the source reads roofs and trees).
const hs = smooth(ax.map(p => [p[2]]), 14).map(p => p[0]), lo = Math.min(...hs), hi = Math.max(...hs);
ax.forEach((p, i) => p[2] = 4.6 + 2 * (hs[i] - lo) / (hi - lo));
const L = (ax.length - 1) * STEP;
const proj = (x, z) => {
  let b = [1e9];
  for (let i = 0; i < ax.length - 1; i++) {
    const p = ax[i], q = ax[i + 1], dx = q[0] - p[0], dz = q[1] - p[1], l2 = dx * dx + dz * dz;
    const t = Math.max(0, Math.min(1, ((x - p[0]) * dx + (z - p[1]) * dz) / l2)), ex = x - p[0] - t * dx, ez = z - p[1] - t * dz, D = Math.hypot(ex, ez);
    if (D < b[0]) b = [D, (i + t) * STEP, Math.sign(-dz * ex + dx * ez) * D];
  }
  return [b[1], b[2]];
};
const near = (x, z, r) => { for (let i = 0; i < ax.length; i += 8) if (Math.hypot(ax[i][0] - x, ax[i][1] - z) < r) return true; return false; };
const r1 = v => Math.round(v * 10) / 10;
// 3. Buildings as boxes in road space [s0, s1, d0, d1, height, tagged]
const buildings = [], kiosks = []; let palace = null;
for (const b of blds) {
  const p = b.pts.map(q => W(q[0], q[1])); if (!near(p[0][0], p[0][1], 190)) continue;
  const o = p.map(q => proj(q[0], q[1])), S = o.map(q => q[0]), D = o.map(q => q[1]);
  const s0 = Math.min(...S), s1 = Math.max(...S), d0 = Math.min(...D), d1 = Math.max(...D);
  if (s1 < 6 || s0 > L - 6) continue;
  if (d1 < 0) { if (d0 < -22 && d1 > -36) { const s = (s0 + s1) / 2; if (!kiosks.some(k => Math.abs(k - s) < 14)) kiosks.push(r1(s)); } continue; }
  if (d0 < 22 || d0 > 150 || s1 - s0 < 5 || d1 - d0 < 5) continue;
  let h = parseFloat(b.height) || (parseFloat(b.levels) || 0) * 3.1; const tagged = h > 0 ? 1 : 0;
  const n = (Math.abs(Math.sin(s0 * 12.9898 + d0 * 78.233)) * 43758.5453) % 1;
  if (!tagged) h = (d0 < 60 ? 10 + Math.floor(n * 4) : 6 + Math.floor(n * 7)) * 3.1;
  if (/copacabana palace/i.test(b.name || '')) { palace = r1((s0 + s1) / 2); h = 26; }
  buildings.push([r1(s0), r1(s1), r1(d0), r1(Math.min(d1, d0 + 45)), r1(h), tagged]);
}
// Real footprints become boxes, which can overlap. Trim the ones behind so no two walls share a space.
buildings.sort((a, b) => a[2] - b[2] || (b[1] - b[0]) - (a[1] - a[0])); const kept = [];
for (const b of buildings) {
  let ok = true;
  for (let pass = 0; pass < 4 && ok; pass++) for (const k of kept) {
    const s = Math.min(b[1], k[1]) - Math.max(b[0], k[0]), d = Math.min(b[3], k[3]) - Math.max(b[2], k[2]); if (s <= 0.05 || d <= 0.05) continue;
    const cuts = [[k[0] - b[0], 1, k[0]], [b[1] - k[1], 0, k[1]], [b[3] - k[3], 2, k[3]]].sort((x, y) => y[0] - x[0])[0];
    if (cuts[0] < 5) { ok = false; break; } b[cuts[1]] = cuts[2];
  }
  if (ok && b[1] - b[0] >= 5 && b[3] - b[2] >= 5) kept.push(b);
}
const dropped = buildings.length - kept.length; buildings.length = 0; buildings.push(...kept);
// 4. Coastline distance for every sample
const coast = []; for (const l of nat.lines) if (/coastline/.test(l.kind)) for (let i = 1; i < l.pts.length; i++) {
  const a = W(...l.pts[i - 1]), b = W(...l.pts[i]); if (near(a[0], a[1], 700)) coast.push([a, b]); }
let sea = ax.map((p, i) => {
  const a = ax[Math.max(0, i - 1)], b = ax[Math.min(ax.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const lx = (b[1] - a[1]) / l, lz = -(b[0] - a[0]) / l; let best = 240;
  for (const [u, v] of coast) { // ray (p + t*left) against segment
    const ex = v[0] - u[0], ez = v[1] - u[1], den = lx * ez - lz * ex; if (Math.abs(den) < 1e-9) continue;
    const wx = u[0] - p[0], wz = u[1] - p[1], t = (wx * ez - wz * ex) / den, k = (wx * lz - wz * lx) / den;
    if (t > 40 && k >= 0 && k <= 1 && t < best) best = t;
  }
  return [best];
});
const seaRaw = sea.filter((_, i) => i % 100 === 0).map(v => Math.round(v[0]));
sea = smooth(sea, 10).map(v => r1(Math.max(55, v[0])));
// 5. Cross streets on the inland side
const streets = [];
for (const w of roads) { if (!w.name || /Atl.ntica/.test(w.name)) continue;
  for (const q of w.pts) { const [x, z] = W(q[0], q[1]); if (!near(x, z, 80)) continue; const [s, d] = proj(x, z);
    if (d > 8 && d < 50 && s > 10 && s < L - 10 && !streets.some(t => t[1] === w.name || Math.abs(t[0] - s) < 18)) streets.push([r1(s), w.name]); } }
streets.sort((a, b) => a[0] - b[0]);
// 6. Hills from the elevation grid, coarse, away from the avenue
const e = meta.elevation, raw = fs.readFileSync(new URL(e.file, M)), C = 5, cell = C * e.spacing_m;
// The elevation source marks parts of the bay as land, so the coastline decides what is sea.
// OpenStreetMap draws coastlines with land on the left.
const shore = []; for (const l of nat.lines) if (/coastline/.test(l.kind)) for (let i = 1; i < l.pts.length; i++) shore.push([...W(...l.pts[i - 1]), ...W(...l.pts[i])]);
const isSea = (x, z) => {
  let b = 1e12, side = 0;
  for (const [ax, az, bx, bz] of shore) {
    const dx = bx - ax, dz = bz - az, l2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / l2)), ex = x - ax - t * dx, ez = z - az - t * dz, d = ex * ex + ez * ez;
    const c = (dx * ez - dz * ex) / Math.sqrt(l2 * (d || 1)); if (d < b - 1e-6 || (d < b + 1e-6 && Math.abs(c) > Math.abs(side))) { b = d; side = c; } // z points south, so the sign is mirrored
  }
  return side > 0;
};
const nx = Math.floor(e.width / C), nz = Math.floor(e.height / C), H = [];
for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
  let m = 0; for (let b = 0; b < C; b++) for (let a = 0; a < C; a++) m += raw.readInt16LE(2 * ((j * C + b) * e.width + i * C + a)) / 10; m /= C * C;
  const [x, z] = W(e.x0_m + (i + .5) * cell - e.spacing_m / 2, e.y0_m + (j + .5) * cell - e.spacing_m / 2);
  // -4 = sea, 3 = flat city; the strip around the avenue is drawn by the game itself
  if (m < 0.3 || isSea(x, z)) H.push(-4); else if (near(x, z, 230)) H.push(proj(x, z)[1] > 70 ? 2 : -4); else H.push(m < 14 ? 3 : Math.round(m));
}
const [hx, hz] = W(e.x0_m + cell / 2 - 10, e.y0_m + cell / 2 - 10);
const peaks = nat.points.filter(p => /peak/.test(p.kind) && p.name).map(p => [p.name, ...W(p.x, p.y).map(Math.round)]);
const out = { id: '1_copacabana', title: 'Copacabana', length: L, step: STEP, sourceLength: route.length_m,
  axis: ax.map(p => [+p[0].toFixed(2), +p[1].toFixed(2), +p[2].toFixed(3)]), sea, buildings, kiosks: kiosks.sort((a, b) => a - b), palace, streets,
  hills: { nx, nz, x0: Math.round(hx), z0: Math.round(hz), cell, h: H }, peaks };
fs.writeFileSync(new URL('copacabana.json', OUT), JSON.stringify(out));
let minR = 1e9, at = 0; for (let i = 2; i < ax.length - 2; i++) { const h = (a, b) => Math.atan2(b[1] - a[1], b[0] - a[0]); let t = h(ax[i], ax[i + 2]) - h(ax[i - 2], ax[i]); t = Math.abs(Math.atan2(Math.sin(t), Math.cos(t))); if (10 / t < minR) { minR = 10 / t; at = i * 5; } }
console.log({ L, minR: Math.round(minR), at, buildings: buildings.length, dropped, tagged: buildings.filter(b => b[5]).length, kiosks: kiosks.length, palace, seaRaw, hillCells: H.filter(h => h > 3).length });
console.log(streets.map(s => s.join(' ')).join(' | ')); console.log(peaks.filter(p => /A..car|Corcovado|Irm|Leme|Urca|Cantagalo/.test(p[0])));
console.log('front', buildings.filter(b => b[2] < 60).length, 'd0', buildings.map(b => b[2]).filter(d => d < 60).sort((a, b) => a - b).filter((_, i) => i % 15 === 0).join(' '), 'max frontage', Math.max(...buildings.map(b => b[1] - b[0])));
