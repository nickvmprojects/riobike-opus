import { Route, profileHeight, surfaceAt, toGround, SURF, LANES } from './route.js';
import { makeObject, topAt } from './objects.js';
import { rng } from './util.js';
const CELL = 12;
export class World {
  constructor(data, { seed = 7, objects = true } = {}) {
    this.route = new Route(data); this.data = data; this.length = data.length; this.objects = []; this.grid = new Map(); this.wet = []; this.dyn = new Map(); this.cars = []; this.onRoad = [];
    this.sMin = 14; this.sMax = data.length - 14; this.startS = 60;
    this.addWalls(); if (objects) this.populate(rng(seed));
    this.finishS = this.length - 190; if (objects) for (const s of [this.startS + 24, this.finishS]) for (const u of [0, 17.6]) this.addU('gantry', s, u, 0, { hw: .15, hl: .15, prof: [[-.15, 6], [.15, 6]] });
  }
  add(type, s, d, turn = 0, extra) {
    const p = this.route.pos(s, d), h = extra?.y ?? profileHeight(d, p.y, 240, this.route.at(s).b);
    const o = makeObject(type, p.x, h, p.z, p.yaw + turn, extra); o.s = s; o.d = d; o.u = extra?.u ?? d; this.objects.push(o); this.index(o); return o;
  }
  addU(type, s, u, turn = 0, extra) { return this.add(type, s, toGround(u, this.route.at(s).b), turn, { u, ...extra }); }
  index(o) {
    const c = Math.abs(o.cos), n = Math.abs(o.sin), ex = o.hw * c + o.hl * n + 1.2, ez = o.hw * n + o.hl * c + 1.2;
    for (let i = Math.floor((o.x - ex) / CELL); i <= Math.floor((o.x + ex) / CELL); i++) for (let j = Math.floor((o.z - ez) / CELL); j <= Math.floor((o.z + ez) / CELL); j++) {
      const k = i * 4096 + j; let g = this.grid.get(k); if (!g) this.grid.set(k, g = []); g.push(o); }
  }
  // Moving things live in a second grid that traffic rebuilds; it holds the still ones too.
  near(x, z) { const k = Math.floor(x / CELL) * 4096 + Math.floor(z / CELL); return this.dyn.get(k) || this.grid.get(k) || NONE; }
  setMoving(list) { this.dyn.clear(); for (const o of list) { const e = o.hl + 1.4; for (let i = Math.floor((o.x - e) / CELL); i <= Math.floor((o.x + e) / CELL); i++) for (let j = Math.floor((o.z - e) / CELL); j <= Math.floor((o.z + e) / CELL); j++) { const k = i * 4096 + j; let g = this.dyn.get(k); if (!g) this.dyn.set(k, g = (this.grid.get(k) || NONE).slice()); g.push(o); } } }
  near0(x, z) { return this.grid.get(Math.floor(x / CELL) * 4096 + Math.floor(z / CELL)) || NONE; }
  // Ground without objects. `loc` caches the road position between calls.
  ground(x, z, loc) { this.route.project(x, z, loc); return profileHeight(loc.d, loc.h, loc.sea, loc.b); }
  surface(loc) {
    for (const w of this.wet) if (Math.abs(loc.s - w.s) < w.r && (loc.s - w.s) ** 2 / (w.r * w.r) + (loc.u - w.d) ** 2 / (w.w * w.w) < 1) return SURF.wet;
    return surfaceAt(loc);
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
    this.buildings = this.data.buildings.map((b, i) => ({ i, s0: b[0], s1: b[1], f: b[2], k: b[3], h: b[4], side: b[6] })).filter(b => b.s1 > 6 && b.s0 < this.length - 6);
    // On the inside of a bend the same stretch of road covers less ground.
    const bend = (s, d) => Math.max(.25, 1 - r.curve(s) * d), wall = (s0, s1, f, k, side, h, kind, meta) => { const s = (s0 + s1) / 2, hl = (s1 - s0) / 2 * bend(s, side * f), hw = (k - f) / 2; this.add(kind, s, side * (f + k) / 2, 0, { hw, hl, prof: [[-hl, h], [hl, h]], ...meta }); };
    for (const b of this.buildings) if (b.f < 75) for (let a = b.s0, n = Math.ceil((b.s1 - b.s0) / 25), w = (b.s1 - b.s0) / n, k = 0; k < n; k++, a += w) wall(a, a + w, b.f, b.k, b.side, b.h, 'building', { b: b.i });
    // Side streets and gaps: close whatever the real buildings leave open.
    this.gaps = [];
    for (const side of [1, -1]) { let from = null; const line = s => side > 0 ? 46 - 30 * r.at(s).b : 34 - 18 * r.at(s).b, need = s => side > 0 || r.at(s).b > .3;
      for (let s = 0; s <= this.length; s += 2) { const c = !need(s) || this.buildings.some(b => b.side === side && b.s0 <= s && b.s1 >= s && b.f <= line(s) + 1); if (!c && from === null) from = s; if ((c || s + 2 > this.length) && from !== null) { const a = from - 1, e = s + 1, n = Math.ceil((e - a) / 10), w = (e - a) / n; for (let k = 0; k < n; k++) { const m = a + (k + .5) * w, f = line(m); wall(m - w / 2, m + w / 2 + .4, f, f + .6, side, 2.3, 'hoarding', {}); this.gaps.push(m); } from = null; } } }
    // Both ends of the seafront
    for (const s of [7, this.length - 7]) for (let d = -160; d < 60; d += 10) box(s - .6, s + .6, d, d + 10, d < -31 ? 3.4 : 2.6, d < -31 ? 'rock' : 'hoarding', {});
  }
  populate(rand) {
    const L = this.length, R = this.route, pick = a => a[rand() * a.length | 0], col = () => rand(), b = s => R.at(s).b;
    const car = () => rand() < .22 ? 'taxi' : 'car', streets = this.data.streets.map(s => s[0]), clearOfStreet = s => !streets.some(t => Math.abs(t - s) < 7);
    for (let s = 40; s < L - 40; s += 5.6) if (rand() < .42 && clearOfStreet(s)) this.addU(rand() < .1 ? 'van' : car(), s, 15 + rand() * .2, rand() < .1 ? Math.PI : 0, { c: col() });
    for (let s = 34; s < L - 30; s += 26) { if (b(s) < .1) this.add('palm', s, 0, rand() * 6); if (b(s + 9) < .1 && rand() < .75) this.add('palm', s + 9, -29.6 + rand(), rand() * 6); }
    for (let s = 45; s < L - 30; s += 50) { if (b(s) < .1) this.add('lamp', s, -17.1); this.addU('lamp', s + 25, 17.4, Math.PI); }
    for (const s of this.data.kiosks) if (s > 30 && s < L - 30 && b(s) < .05) this.add('kiosk', s, -27, 0, { c: col() });
    for (let s = 40; s < L - 40; s += 11) { const a = this.data.sea[Math.round(s / 5)]; if (a > 62 && a < 200) for (let k = 0; k < 2; k++) if (rand() < .5) this.add('umbrella', s + rand() * 7, -(40 + rand() * Math.min(60, a - 54)), 0, { c: col(), y: 0 }); }
    for (const o of this.objects) if (o.type === 'umbrella') o.y = this.ground(o.x, o.z, {});
    // Few things stand on the road itself: about one group every 350 m on each side.
    for (const side of [1, -1]) {
      const t = side > 0 ? 0 : Math.PI, put = (ty, s, u, e = {}) => this.onRoad.push(this.addU(ty, s, side * u, t, { c: col(), ...e })); let last = '';
      for (let s = 240 + rand() * 120; s < L - 160; s += 260 + rand() * 180) {
        if (b(s) > 0 || Math.abs(R.curve(s)) > .004) continue; let g; do g = pick(['carrier', 'works', 'works', 'sand', 'truck', 'rubble', 'broken']); while (g === last); last = g; const u = pick(LANES);
        if (g === 'truck') put('truck', s, 11.9); else if (g === 'carrier') put('carrier', s, pick([LANES[0], LANES[2]])); else if (g === 'works') { put('plank', s, u); put('barrier', s + side * 5.5, u); }
        else if (g === 'rubble') put('rubble', s, u); else if (g === 'sand') put('sandpile', s, u); else put(car(), s, LANES[2]);
      }
    }
    for (let s = 260; s < L - 200; s += 330 + rand() * 120) if (b(s) < .05) { const o = this.add('sandpile', s, -47 - rand() * 8, rand() < .5 ? 0 : Math.PI); o.y = this.ground(o.x, o.z, {}) - .03; }
    for (let k = 0; k < 26; k++) this.wet.push({ s: 200 + rand() * (L - 400), d: (rand() < .5 ? 1 : -1) * (4 + rand() * 7), r: 4 + rand() * 5, w: 1.5 + rand() * 1.5 });
  }
  // Is a lane position free of anything solid from `back` behind to `ahead` in front?
  // Still things on or beside the driving lanes between two distances, for rivals to steer around.
  roadside(a, b) {
    if (!this.strips) { this.strips = []; for (const o of this.objects) if (!/building|hoarding|rock|umbrella/.test(o.type) && Math.abs(o.d) < 14.6 && (o.u > 0 || o.type === 'palm')) (this.strips[Math.floor(o.s / 25)] ??= []).push(o); }
    const out = []; for (let i = Math.max(0, Math.floor(a / 25)); i <= Math.floor(b / 25); i++) if (this.strips[i]) for (const o of this.strips[i]) if (o.s > a && o.s < b) out.push(o); return out;
  }
  clear(s, d, dir, back = 6, ahead = 32, half = 1.7) {
    for (const o of this.cars) { const a = (o.s - s) * dir, on = o.dir !== dir; if (a > -25 && a < (on ? 130 : 45) && Math.abs(o.d - d) < 2.6) return false; }
    if (s < 25 || s > this.length - 25) return false;
    for (const o of this.objects) if (Math.abs(o.s - s) < ahead + 8) { const a = (o.s - s) * dir, e = o.hl > 3 ? o.hl : 2.4; if (a + e > -back && a - e < ahead && Math.abs(o.d - d) < half + (o.type === 'car' ? 1.4 : o.hw)) return false; }
    return true;
  }
}
const NONE = [];
