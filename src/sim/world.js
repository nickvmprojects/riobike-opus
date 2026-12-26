import { Route, profileHeight, surfaceAt, SURF, EDGE } from './route.js';
import { makeObject, topAt } from './objects.js';
import { rng } from './util.js';
const CELL = 12;
export class World {
  constructor(data, { seed = 7, objects = true } = {}) {
    this.route = new Route(data); this.data = data; this.length = data.length; this.objects = []; this.grid = new Map(); this.wet = [];
    this.sMin = 14; this.sMax = data.length - 14; this.startS = 60;
    this.addWalls(); if (objects) this.populate(rng(seed));
  }
  add(type, s, d, turn = 0, extra) {
    const p = this.route.pos(s, d), h = extra?.y ?? profileHeight(d, p.y, 200);
    const o = makeObject(type, p.x, h, p.z, p.yaw + turn, extra); o.s = s; o.d = d; this.objects.push(o); this.index(o); return o;
  }
  index(o) {
    const c = Math.abs(o.cos), n = Math.abs(o.sin), ex = o.hw * c + o.hl * n + 1.2, ez = o.hw * n + o.hl * c + 1.2;
    for (let i = Math.floor((o.x - ex) / CELL); i <= Math.floor((o.x + ex) / CELL); i++) for (let j = Math.floor((o.z - ez) / CELL); j <= Math.floor((o.z + ez) / CELL); j++) {
      const k = i * 4096 + j; let g = this.grid.get(k); if (!g) this.grid.set(k, g = []); g.push(o); }
  }
  near(x, z) { return this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE; }
  // Ground without objects. `loc` caches the road position between calls.
  ground(x, z, loc) { this.route.project(x, z, loc); return profileHeight(loc.d, loc.h, loc.sea); }
  surface(loc) {
    for (const w of this.wet) if (Math.abs(loc.s - w.s) < w.r && (loc.s - w.s) ** 2 / (w.r * w.r) + (loc.d - w.d) ** 2 / (w.w * w.w) < 1) return SURF.wet;
    return surfaceAt(loc.d, loc.sea);
  }
  // Highest thing under a point, ignoring anything taller than `below`.
  floor(x, z, below, loc) {
    let h = this.ground(x, z, loc);
    for (const o of this.near(x, z)) { const dx = x - o.x, dz = z - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos;
      if (Math.abs(lx) <= o.hw && Math.abs(lz) <= o.hl) { const t = o.y + topAt(o, lz); if (t > h && t <= below) h = t; } }
    return h;
  }
  addWalls() {
    const r = this.route, box = (s0, s1, d0, d1, h, kind, meta) => {
      const s = (s0 + s1) / 2, d = (d0 + d1) / 2, hl = (s1 - s0) / 2, hw = (d1 - d0) / 2;
      this.add(kind, s, d, 0, { hw, hl, prof: [[-hl, h], [hl, h]], ...meta });
    };
    this.buildings = this.data.buildings.map((b, i) => ({ i, s0: b[0], s1: b[1], d0: Math.max(b[2], 26), d1: Math.max(b[3], b[2] + 6, 34), h: b[4] })).filter(b => b.s1 > 6 && b.s0 < this.length - 6);
    for (const b of this.buildings) if (b.d0 < 75) for (let a = b.s0, n = Math.ceil((b.s1 - b.s0) / 40), w = (b.s1 - b.s0) / n, k = 0; k < n; k++, a += w) box(a, a + w, b.d0, b.d1, b.h, 'building', { b: b.i });
    // Side streets and gaps: close whatever the real buildings leave open.
    const open = []; let from = null;
    for (let s = 0; s <= this.length; s += 2) { const c = this.buildings.some(b => b.s0 <= s && b.s1 >= s && b.d0 <= EDGE.back + 1); if (!c && from === null) from = s; if ((c || s + 2 > this.length) && from !== null) { open.push([from - 1, s + 1]); from = null; } }
    this.gaps = [];
    for (const [a, b] of open) { const n = Math.ceil((b - a) / 12), w = (b - a) / n; for (let k = 0; k < n; k++) { box(a + k * w, a + (k + 1) * w, EDGE.back, EDGE.back + .6, 2.3, 'hoarding', {}); this.gaps.push(a + (k + .5) * w); } }
    // Both ends of the avenue
    for (const s of [7, this.length - 7]) for (let d = -160; d < 60; d += 10) box(s - .6, s + .6, d, d + 10, d < -34 ? 3.4 : 2.6, d < -34 ? 'rock' : 'hoarding', {});
  }
  populate(rand) {
    const L = this.length, pick = a => a[rand() * a.length | 0], col = () => rand();
    const car = () => rand() < .22 ? 'taxi' : 'car', streets = this.data.streets.map(s => s[0]);
    const clearOfStreet = s => !streets.some(t => Math.abs(t - s) < 7);
    // Parking bay along the buildings
    for (let s = 40; s < L - 40; s += 5.6) if (rand() < .5 && clearOfStreet(s)) this.add(rand() < .1 ? 'van' : car(), s, 18.5 + rand() * .2, rand() < .1 ? Math.PI : 0, { c: col() });
    // Palms and lamps
    for (let s = 34; s < L - 30; s += 22) { this.add('palm', s, 0, rand() * 6); if (rand() < .8) this.add('palm', s + 9, -33 + rand(), rand() * 6); }
    for (let s = 45; s < L - 30; s += 44) { this.add('lamp', s, -20.6); this.add('lamp', s + 22, 20.8, Math.PI); }
    for (const s of this.data.kiosks) if (s > 30 && s < L - 30) this.add('kiosk', s, -30.4, 0, { c: col() });
    for (let s = 40; s < L - 40; s += 9) { const a = this.route.data.sea[Math.round(s / 5)]; if (a > 60) for (let k = 0; k < 2; k++) if (rand() < .6) this.add('umbrella', s + rand() * 7, -(42 + rand() * (a - 56)), 0, { c: col(), y: this.sandY(s, 0) }); }
    for (const o of this.objects) if (o.type === 'umbrella') o.y = this.ground(o.x, o.z, {});
    // Things on the road. Each group leaves at least one gap of 4.5 m or more in a 12 m carriageway.
    for (const side of [1, -1]) { // +1 inland (toward the fort), -1 beach side (toward Leme)
      const t = side > 0 ? 0 : Math.PI, put = (ty, s, off, turn = 0, e = {}) => this.add(ty, s, side * off, t + turn, { c: col(), ...e });
      let last = '';
      for (let s = 150 + rand() * 30; s < L - 130; s += 58 + rand() * 46) {
        let g; do g = pick(['truck', 'carrier', 'works', 'queue', 'taxi', 'rubble', 'bus', 'barriers', 'broken', 'sand', 'van']); while (g === last); last = g;
        const f = side; // forward along travel in s
        if (g === 'truck') put('truck', s, 15.6);
        else if (g === 'bus') put('bus', s, 15.6);
        else if (g === 'van') put('van', s, pick([7, 15.6]));
        else if (g === 'carrier') put('carrier', s, pick([6.8, 15.4]));
        else if (g === 'works') { const d = pick([7, 11, 15]); put('plank', s, d); put('barrier', s + f * 5.5, d); }
        else if (g === 'queue') { const d = pick([7, 15.4]); for (let k = 0; k < 3; k++) put(car(), s + k * 6, d); }
        else if (g === 'taxi') { put('taxi', s, 15.4); put('car', s + 26, 7.2); }
        else if (g === 'rubble') put('rubble', s, 6.5 + rand() * 9);
        else if (g === 'sand') put('sandpile', s, pick([7, 15]));
        else if (g === 'barriers') { const d = pick([6.6, 11]); put('barrier', s, d); put('barrier', s + f * 14, d + 3.6); }
        else put('car', s, 9 + rand() * 4, (rand() - .5) * .7);
      }
    }
    // A few ramps for people who leave the road
    for (let s = 260; s < L - 200; s += 330 + rand() * 120) { this.add('sandpile', s, -52 - rand() * 12, rand() < .5 ? 0 : Math.PI, { y: undefined }); }
    for (const o of this.objects) if (o.type === 'sandpile') o.y = this.ground(o.x, o.z, {}) - .03;
    for (let k = 0; k < 16; k++) this.wet.push({ s: 200 + rand() * (L - 400), d: (rand() < .5 ? 1 : -1) * (7 + rand() * 8), r: 4 + rand() * 5, w: 1.5 + rand() * 1.5 });
  }
  sandY() { return 0; }
  // Is a lane position free of anything solid from `back` behind to `ahead` in front?
  clear(s, d, dir, back = 6, ahead = 32, half = 1.7) {
    if (s < 25 || s > this.length - 25) return false;
    for (const o of this.objects) if (Math.abs(o.s - s) < ahead + 8) { const a = (o.s - s) * dir, e = o.hl > 3 ? o.hl : 2.4; if (a + e > -back && a - e < ahead && Math.abs(o.d - d) < half + (o.type === 'car' ? 1.4 : o.hw)) return false; }
    return true;
  }
}
const NONE = [];
