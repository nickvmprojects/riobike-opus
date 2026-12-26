import { makeObject } from './objects.js';
import { LANES, toGround, profileHeight } from './route.js';
import { clamp } from './util.js';
export const MAX = 28;
const KINDS = ['car', 'car', 'car', 'car', 'taxi', 'taxi', 'van', 'van', 'bus', 'truck'];
// Vehicles appear far ahead of the first rider and are forgotten once well behind. They keep to the
// right, slow for bends, change lane for things in the way and brake for riders on the ground.
export class Traffic {
  constructor(sim) { this.sim = sim; this.cars = sim.world.cars = []; this.wait = 1.5; this.n = 0; }
  spawn(r, s, dir, u) {
    const W = this.sim.world, kind = KINDS[this.sim.rand() * KINDS.length | 0], o = makeObject(kind, 0, 0, 0, 0, { moving: true });
    o.id = this.n++; o.s = s; o.u = u; o.lane = u; o.dir = dir; o.c = this.sim.rand(); o.cruise = (kind === 'bus' || kind === 'truck' ? 13 : 15) + this.sim.rand() * 6; o.v = o.cruise; o.stun = 0; this.put(o, 0); o.px = o.x; o.pz = o.z; o.py = o.y; o.pyaw = o.yaw; this.cars.push(o); return o;
  }
  put(o, side) {
    const a = this.sim.world.route.at(o.s); o.d = toGround(o.u, a.b); o.x = a.x + a.rx * o.d; o.z = a.z + a.rz * o.d; o.y = profileHeight(o.d, a.y, 240, a.b);
    o.yaw = a.yaw + (o.dir < 0 ? Math.PI : 0) - side; o.sin = Math.sin(o.yaw); o.cos = Math.cos(o.yaw); const k = 1 - this.sim.world.route.curve(o.s) * o.d; o.vx = o.sin * o.v; o.vz = o.cos * o.v; return Math.max(.3, k);
  }
  free(o, u, ahead) { for (const q of this.cars) if (q !== o && Math.abs(q.u - u) < 2.4) { const g = (q.s - o.s) * o.dir; if (g > -14 && g < ahead) return false; } for (const q of this.sim.world.onRoad) if (Math.abs(q.u - u) < 2.6) { const g = (q.s - o.s) * o.dir; if (g > -8 && g < ahead) return false; } return true; }
  step(dt) {
    const sim = this.sim, W = sim.world, T = sim.t, r = sim.riders[0]; if (!r) return; const dir = r.travel, rs = r.loc.s ?? 0;
    this.wait -= dt * clamp((r.state === 'ride' ? r.speed : 45) / 38, .2, 1.15);
    if (this.wait <= 0) {
      this.wait = T.trafficEvery * (.5 + sim.rand()); const n = sim.rand() < .22 ? 2 : 1, on = sim.rand() < T.oncoming;
      for (let k = 0; k < n && this.cars.length < MAX; k++) {
        const d = on ? -dir : dir, s = rs + dir * (430 + k * 22 + sim.rand() * 60); if (s < 30 || s > W.length - 30) break;
        // Copacabana really runs a reversed lane at rush hour: some oncoming traffic uses your inner lane.
        const wrong = on && sim.rand() < .3, u = (wrong ? -d : d) * (wrong ? LANES[0] : LANES[sim.rand() * 3 | 0]), o = { s, dir: d }; // Always leave at least one lane open.
        const near = new Set(this.cars.filter(q => Math.abs(q.s - s) < 34 && q.lane * u > 0).map(q => q.lane)); near.delete(u); if (near.size < 2 && this.free(o, u, 30)) this.spawn(r, s, d, u);
      }
    }
    for (const o of this.cars) {
      o.px = o.x; o.pz = o.z; o.py = o.y; o.pyaw = o.yaw; o.stun = Math.max(0, o.stun - dt);
      let want = Math.min(o.cruise, Math.sqrt(4.5 / (Math.abs(W.route.curve(o.s)) + 1e-4))), hard = 4; if (o.stun > 0) { want = 0; hard = 9; }
      const look = 14 + o.v * 2.2;
      if (!this.free(o, o.lane, look)) { const side = Math.sign(o.lane), opts = LANES.map(l => l * side).filter(l => Math.abs(l - o.lane) < 4.5 && l !== o.lane && this.free(o, l, look + 8)); if (opts.length) o.lane = opts[0]; else want = Math.min(want, this.gapSpeed(o)); }
      for (const q of sim.riders) { const g = (q.loc.s - o.s) * o.dir - o.hl, slow = q.state !== 'ride' || q.speed < 8; if (slow && g > -1 && g < 12 + o.v * 1.6 && Math.abs(q.loc.d - o.d) < 1.9) { want = Math.min(want, g < 5 ? 0 : 5); hard = 10; } }
      o.v += clamp(want - o.v, -hard * dt, 2.5 * dt); const m = clamp(o.lane - o.u, -2.2 * dt, 2.2 * dt) * Math.min(1, o.v / 6); o.u += m;
      const k = this.put(o, o.v > 1 ? Math.atan2(m / dt * o.dir, o.v) : 0); o.s += o.dir * o.v * dt / k;
    }
    this.cars = W.cars = this.cars.filter(o => { const a = (o.s - rs) * dir; return a > -150 && a < 620 && o.s > 20 && o.s < W.length - 20; });
    const c = r.state === 'ride' ? [r.x, 0, r.z] : r.body.center(); W.setMoving(this.cars.filter(o => sim.riders.some(q => Math.abs(o.x - q.x) + Math.abs(o.z - q.z) < 120) || Math.abs(o.x - c[0]) + Math.abs(o.z - c[2]) < 120));
  }
  gapSpeed(o) { let g = 99; const see = q => { if (q !== o && Math.abs(q.u - o.u) < 2.6) { const a = (q.s - o.s) * o.dir - q.hl - o.hl; if (a > -2 && a < g) g = a; } }; this.cars.forEach(see); this.sim.world.onRoad.forEach(see); return Math.max(0, (g - 4) * .6); }
}
