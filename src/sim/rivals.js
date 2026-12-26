import { clamp, wrap } from './util.js';
import { toGround, LANES } from './route.js';
import { startSwing } from './fight.js';
// skill: share of top speed; bold: how small a gap they accept; mean: how often they attack.
export const CAST = [
  { name: 'Marreta', skill: 1, bold: .6, mean: 1.3, look: { suit: '#c9302c', trim: '#1d1d22', skin: '#7a4a2c', helmet: '#1d1d22', paint: '#26262c' } },
  { name: 'Dona Neide', skill: .985, bold: .9, mean: .8, look: { suit: '#d85fa8', trim: '#ffffff', skin: '#c98a5e', helmet: '#ffd21f', paint: '#7b3fb0' } },
  { name: 'Pipoca', skill: .995, bold: 1, mean: 1, look: { suit: '#f2b21b', trim: '#e3271f', skin: '#8d5a38', helmet: '#e3271f', paint: '#2aa84a' } },
  { name: 'Careca', skill: .99, bold: .5, mean: .7, look: { suit: '#2aa89a', trim: '#0b2330', skin: '#e0a57e', helmet: '#e0a57e', paint: '#e8e8ea' } },
  { name: 'Faísca', skill: 1.01, bold: .8, mean: 1.1, look: { suit: '#ff7a1a', trim: '#ffe28a', skin: '#5f3a24', helmet: '#ff7a1a', paint: '#1f6fd0' } },
  { name: 'Tainha', skill: .98, bold: .7, mean: .9, look: { suit: '#7fb8e0', trim: '#123', skin: '#b87a50', helmet: '#cfd8df', paint: '#0f7f8f' } },
  { name: 'Bigode', skill: .99, bold: .4, mean: 1.2, look: { suit: '#5a5f3a', trim: '#d8c9a0', skin: '#c08a62', helmet: '#5a5f3a', paint: '#8c2f3a' } },
];
const EVERY = 4; // think 30 times a second
export class Rival {
  constructor(sim, r, who) { this.sim = sim; this.r = r; this.who = who; r.name = who.name; r.skill = who.skill; this.n = r.id; this.plan = null; this.rest = 3 + sim.rand() * 5; this.line = 7.8; this.itch = 0; this.drift = sim.rand() * 6; }
  step(dt) {
    const r = this.r; this.rest -= dt; this.itch -= dt; if (this.plan) this.plan.t += dt; if (this.n++ % EVERY) return;
    if (r.state !== 'ride' || r.tum) { this.plan = null; r.input.steer = 0; r.input.brake = false; return; }
    const sim = this.sim, W = sim.world, L = W.route, s = r.loc.s, d = r.loc.d, v = Math.max(8, r.speed), b = L.at(s + 20).b, far = 3.9 - .4 * this.who.bold, room = 1.05 - .25 * this.who.bold;
    // What is in the way, as [where, half width, seconds until I get there]
    const see = []; for (const o of W.roadside(s - 8, s + v * far + 10)) see.push([o.d, o.hw, (o.s - s - o.hl) / v, 1]);
    for (const c of sim.traffic?.cars || []) { const ah = c.s - s, rel = v - c.v * c.dir; if (ah < -9 || ah > 420) continue; const t = Math.max(0, ah - c.hl - 1) / Math.max(5, rel), later = toGround(clamp(c.lane, c.u - 2.2 * t, c.u + 2.2 * t), b); see.push([c.d, c.hw, t, 1]); if (Math.abs(later - c.d) > .5) see.push([(later + c.d) / 2, c.hw + Math.abs(later - c.d) / 2, t, 1]); }
    for (const q of sim.riders) if (q !== r) { if (q.state === 'down') { for (const p of [q.loose, q.body]) { const c = p.center(p.c ??= [0, 0, 0]), loc = p.at ??= {}; L.project(c[0], c[2], loc); const ah = loc.s - s; if (ah > -2 && ah < 200) see.push([loc.d, .6, ah / v, 1]); } } else if (q !== this.plan?.q) { const ah = q.loc.s - s, rel = v - q.speed; if (ah > 0 && ah < 45) see.push([q.loc.d, .35, Math.max(0, ah - 2) / Math.max(3, rel), .3]); else if (Math.abs(ah) < 3) see.push([q.loc.d, .35, .2, .25]); } }
    // Cost of heading for x: look at where I will really be, sideways, by the time I reach each thing.
    const cost = x => { let c = 0; const far2 = Math.abs(x - d); for (const [od, hw, t, w] of see) if (t < far) {
      if (t < .2) { if (Math.abs(od - x) < Math.abs(od - d) && (Math.abs(od - x) - hw < room || (od - x) * (od - d) < 0)) c += w * 45; continue; }
      const p = d + Math.sign(x - d) * Math.min(far2, 6.5 * Math.max(0, t - .3)), gap = Math.min(Math.abs(od - p), t > 1.2 ? 99 : Math.abs(od - x)) - hw; if (gap < room) c += w * ((far - t) * 14 + 8 + (t < 1 ? 22 : 0)) * (gap < room * .6 ? 1 : .6); } return c; };
    // --- race: the emptiest line, with a small habit of its own
    this.drift += .012; const like = 7.6 + 3 * Math.sin(this.drift); let best = this.line, bs = 1e9, soon = 9; for (const [od, hw, t, w] of see) if (w === 1 && t > .1 && t < soon && Math.abs(od - d) < hw + 2) soon = t;
    const stay = .45 + 5 * clamp(1.9 - soon, 0, 1.2); // the closer it gets, the less they change their mind
    for (let u = 2.9; u <= 12.7; u += .7) { const x = toGround(u, b), c = cost(x) + Math.abs(x - d) * .5 + Math.abs(u - like) * .12 + Math.abs(u - this.line) * stay; if (c < bs) { bs = c; best = u; } }
    this.line = best; let aim = toGround(best, b), gas = true, brake = bs > 55, sharp = 1.1;
    // --- fight, only while the way ahead is clear
    const T = sim.t, corner = Math.abs(L.curve(s + v * .8)) > .004; if (this.plan && (this.plan.q.state !== 'ride' || this.plan.q.tum || this.plan.q.protect > 0 || Math.abs(this.plan.q.loc.s - s) > 24 || this.plan.t > 6 || corner || r.bal < .35)) this.end();
    if (!this.plan && this.rest <= 0 && bs < 14 && !corner && r.bal > .7 && T.aggression > 0) this.pick();
    if (this.plan) {
      const p = this.plan, q = p.q, ds = q.loc.s - s, dd = q.loc.d - d; p.side ??= Math.sign(d - q.loc.d) || 1; let x, at;
      if (p.pit) { at = 1.45; if (Math.abs(ds - at) < .55 && Math.abs(dd) < 1.7) p.go = true; else if (Math.abs(ds - at) > 1.3) p.go = false; x = q.loc.d + p.side * (p.go ? -.5 : 1.15); sharp = 1.7; } else { at = 0; x = q.loc.d + p.side * 1.1; sharp = 1.5; }
      const ax = toGround(2.5, b), bx = toGround(13, b); if (cost(x) > 26 || x < ax || x > bx) { if (x < ax || x > bx) p.side = -p.side; if (cost(x) > 26) this.end(); }
      if (this.plan) { aim = x; const ahead = at - ds, rel = v - q.speed; gas = ahead + rel * .9 < .5; brake = ahead > 5 && rel > 3; if (!p.pit && Math.abs(ds) < 1.35 && Math.abs(dd) < 2.3 && this.itch <= 0) { startSwing(sim, r); this.itch = (.65 + sim.rand() * 1.1) / Math.max(.3, this.who.mean * T.aggression); if (++p.n > 5) this.end(); } }
    } else if (this.itch <= 0 && r.by && sim.time - r.by.t < 1.2 && r.by.r.state === 'ride' && sim.rand() < .5) { startSwing(sim, r); this.itch = 1; } // hit back
    // --- bends
    for (let k = 0; k < 140; k += 10) { const m = 9.5 * T.steer * T.grip / (Math.abs(L.curve(s + k)) + 1e-4); if (v * v > m + 20 * k) brake = true; }
    if (sim.finish && s > sim.finish) { gas = false; brake = v > 14; }
    const a = L.at(s), k = L.curve(s + v * .15), want = clamp((aim - d) * sharp / v, -.17, .17);
    r.input.steer = clamp((want + wrap(r.yaw - a.yaw)) * 9 + k * v * v / 17, -.8, .8); r.input.brake = brake; r.gas = gas;
  }
  end() { this.plan = null; this.rest = (2.5 + this.sim.rand() * 6) / Math.max(.2, this.who.mean * this.sim.t.aggression); }
  pick() {
    const r = this.r, sim = this.sim; let best = null, bw = 0; for (const q of sim.riders) if (q !== r && q.state === 'ride' && !q.tum && q.protect <= 0) { const ds = q.loc.s - r.loc.s, dd = Math.abs(q.loc.d - r.loc.d); if (ds < -9 || ds > 16 || dd > 7) continue; const w = (1 / (3 + Math.abs(ds) + dd)) * (r.by?.r === q && sim.time - r.by.t < 25 ? 2.5 : 1) * (.6 + sim.rand() * .8); if (w > bw) { bw = w; best = q; } }
    if (best) this.plan = { q: best, pit: best.loc.s > r.loc.s - .5 && sim.rand() < .4, t: 0, n: 0, go: false }; else this.rest = .6;
  }
}
