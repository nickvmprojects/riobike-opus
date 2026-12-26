import { Rider } from './rider.js';
import { defaultTuning } from './tuning.js';
import { rng, clamp } from './util.js';
export const DT = 1 / 120;
// The whole game state. No graphics, no clock and no browser in here.
export class Sim {
  constructor(world, tuning = defaultTuning(), seed = 1) { this.world = world; this.t = tuning; this.dt = DT; this.rand = rng(seed); this.riders = []; this.events = []; this.time = 0; }
  addRider() { const r = new Rider(this, this.riders.length); this.riders.push(r); return r; }
  emit(type, rider, power) { if (this.events.length < 64) this.events.push({ type, id: rider.id, power }); }
  step() { this.time += DT; for (const r of this.riders) r.step(DT); }
  // Where a fallen rider comes back. With others on the road this is just behind the main
  // pack, never further back than the crash. Alone, it is where the rider ended up.
  respawnPoint(r) {
    const W = this.world, dir = r.travel, body = {}, c = r.body.center(); W.route.project(c[0], c[2], body);
    let s = clamp(body.s, 40, W.length - 40), side = body.d >= 0 ? 1 : -1;
    const others = this.riders.filter(o => o !== r && o.state === 'ride' && o.travel === dir).map(o => o.loc.s * dir).sort((a, b) => b - a);
    if (others.length) { const pack = others[Math.floor((others.length - 1) * .7)] - 18; s = clamp(Math.max(pack, r.crash.s * dir) * dir, 40, W.length - 40); const near = this.riders.filter(o => o !== r && o.state === 'ride').sort((a, b) => Math.abs(a.loc.s - s) - Math.abs(b.loc.s - s))[0]; side = near.loc.d >= 0 ? 1 : -1; }
    if (s * dir > (dir > 0 ? W.length - 45 : -45)) s = dir > 0 ? W.length - 45 : 45;
    const lanes = [11, 8, 14, 7, 15.5], taken = (a, d) => this.riders.some(o => o !== r && o.state === 'ride' && Math.abs(o.loc.s - a) < 5 && Math.abs(o.loc.d - d) < 1.6);
    for (let k = 0; k < 60; k++) for (const e of k ? [-k * 3, k * 3] : [0]) for (const l of lanes) { const a = s + e * dir; if (W.clear(a, side * l, dir) && !taken(a, side * l)) return { s: a, d: side * l, dir }; }
    return { s: clamp(s, 40, W.length - 40), d: side * 11, dir };
  }
}
