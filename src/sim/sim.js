import { Rider } from './rider.js';
import { defaultTuning } from './tuning.js';
import { rng, clamp } from './util.js';
import { Traffic } from './traffic.js';
import { toGround } from './route.js';
import { contacts, startSwing } from './fight.js';
import { Rival, CAST } from './rivals.js';
export const DT = 1 / 120;
// The whole game state. No graphics, no clock and no browser in here.
export class Sim {
  constructor(world, tuning = defaultTuning(), seed = 1, { traffic = false } = {}) { this.world = world; this.t = tuning; this.dt = DT; this.rand = rng(seed); this.riders = []; this.events = []; this.time = 0; this.log = []; this.touched = new Map(); this.hits = 0; this.rivals = []; this.finish = 0; this.order = []; this.traffic = traffic ? new Traffic(this) : null; if (!traffic) { world.cars = []; world.dyn.clear(); } }
  addRider() { const r = new Rider(this, this.riders.length); this.riders.push(r); return r; }
  emit(type, rider, power) { if (this.events.length < 64) this.events.push({ type, id: rider.id, power }); }
  // Start a race: rider 0 is the player unless `auto`, the rest are rivals in and around the front row.
  race(rivals, auto = false) {
    this.auto = auto;    const W = this.world, n = rivals + 1; this.time = 0; this.log = []; this.touched.clear(); this.hits = 0; this.finish = W.finishS; this.order = []; if (this.traffic) { this.traffic.cars.length = 0; this.traffic.wait = 3; }
    while (this.riders.length < n) this.addRider(); this.riders.length = n; const cast = CAST.slice(); this.rivals = [];
    this.riders.forEach((r, i) => { r.place(W.startS + (i ? [6, -5, 2, 11, -9, 8, -13][i - 1] : 0), i ? [10.6, 9.6, 5, 7, 5.6, 3.4, 11.6][i - 1] : 7.8, 1, 0); r.boost = 1; r.crashes = 0; r.by = null; r.done = 0; r.trip = -9; if (i || auto) this.rivals.push(new Rival(this, r, cast[(i + 6) % 7])); });
  }
  attack(r) { return startSwing(this, r); }
  // Riders ahead of the pack lose a little top speed, riders behind gain some. Same for everyone.
  together() {
    const R = this.riders, s = R.map(r => r.loc.s), n = R.length; if (n < 2 || !this.finish) return; const K = this.t.catchUp, sorted = s.slice().sort((a, b) => b - a);
    R.forEach((r, i) => { const mid = (s.reduce((a, b) => a + b, 0) - s[i]) / (n - 1), x = clamp((s[i] - mid) / 45, -1, 1) * .7 + (1 - 2 * sorted.indexOf(s[i]) / (n - 1)) * .3 * Math.min(1, Math.abs(s[i] - mid) / 15), far = clamp((mid - s[i] - 40) / 120, 0, 1); r.boost += (1 - K * (x > 0 ? .08 * x : .12 * x - .06 * far) - r.boost) * DT * 2.5; });
    const left = R.filter(r => !r.done).sort((a, b) => b.loc.s - a.loc.s); for (const r of left.slice()) if (r.loc.s >= this.finish && r.state === 'ride') { r.done = this.time; this.order.push(r); left.splice(left.indexOf(r), 1); } this.standing = [...this.order, ...left];
  }
  step() { this.time += DT; this.traffic?.step(DT); this.together(); for (const q of this.rivals) q.step(DT); for (const r of this.riders) r.step(DT); contacts(this, DT); }
  // Where a fallen rider comes back. With others on the road this is just behind the main
  // pack, never further back than the crash. Alone, it is where the rider ended up.
  respawnPoint(r) {
    const W = this.world, dir = r.travel, body = {}, c = r.body.center(); W.route.project(c[0], c[2], body);
    let v = 13, s = clamp(body.s, 40, W.length - 40), side = body.d >= 0 ? 1 : -1;
    const others = this.riders.filter(o => o !== r && o.state === 'ride' && o.travel === dir).map(o => o.loc.s * dir).sort((a, b) => b - a);
    if (others.length) { const pack = others[Math.floor((others.length - 1) * .7)] - 14; v = clamp(this.riders.filter(o => o !== r && o.state === 'ride').reduce((a, o) => a + o.speed, 0) / others.length * .7, 13, 45); s = clamp(Math.max(pack, r.crash.s * dir) * dir, 40, W.length - 40); const near = this.riders.filter(o => o !== r && o.state === 'ride').sort((a, b) => Math.abs(a.loc.s - s) - Math.abs(b.loc.s - s))[0]; side = near.loc.d >= 0 ? 1 : -1; if (this.finish) side = 1;
      // A rival never pops up in front of the player's eyes.
      const me = this.riders[0]; if (r !== me && !this.auto && s > me.loc.s - 6 && s < me.loc.s + 260) s = Math.max(40, Math.max(me.loc.s - 16, r.crash.s > me.loc.s ? me.loc.s + 262 : 0)); }
    if (s * dir > (dir > 0 ? W.length - 45 : -45)) s = dir > 0 ? W.length - 45 : 45;
    const lanes = [7.8, 5, 10.5, 3.4, 12.5], taken = (a, d) => this.riders.some(o => o !== r && o.state === 'ride' && Math.abs(o.loc.s - a) < 5 && Math.abs(o.loc.d - d) < 1.6);
    for (let k = 0; k < 60; k++) for (const e of k ? [-k * 3, k * 3] : [0]) for (const l of lanes) { const a = s + e * dir; const d = toGround(side * l, W.route.at(a).b); if (W.clear(a, d, dir) && !taken(a, d)) return { s: a, d, dir, v }; }
    return { s: clamp(s, 40, W.length - 40), d: toGround(side * 7.8, W.route.at(clamp(s, 40, W.length - 40)).b), dir };
  }
}
