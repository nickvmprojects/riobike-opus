import fs from 'node:fs';
import { World } from '../src/sim/world.js';
import { Sim } from '../src/sim/sim.js';
import { wrap, clamp } from '../src/sim/util.js';
export const data = JSON.parse(fs.readFileSync(new URL('../data/copacabana.json', import.meta.url)));
export const empty = new World(data, { objects: false }), full = new World(data);
export const solo = (world, s, d, dir, v, seed) => { const sim = new Sim(world, undefined, seed), r = sim.addRider(); r.place(s, d, dir, v); r.protect = 0; return { sim, r }; };
export const run = (sim, sec, fn) => { for (let i = 0, n = Math.round(sec * 120); i < n; i++) { if (fn && fn(i / 120) === false) return i / 120; sim.step(); } return sec; };
// Holds a line so that only the thing under test differs.
export const rail = (world, r, d, v) => { const a = world.route.at(r.loc.s), k = r.travel; r.x += a.rx * (d - r.loc.d); r.z += a.rz * (d - r.loc.d); r.yaw = k > 0 ? a.yaw : wrap(a.yaw + Math.PI); r.vx = Math.sin(r.yaw) * v; r.vz = Math.cos(r.yaw) * v; };
export const hitObject = (type, turn, v, wheelie) => {
  const w = new World(data, { objects: false }); w.add(type, 1300, 11, turn); const { sim, r } = solo(w, 1300 - (wheelie ? v * 1.3 + 7 : 30), 11, 1, v); if (wheelie) r.toggleWheelie(); let top = 0;
  run(sim, 7, () => { if (r.state !== 'ride' || r.loc.s > 1330) return false; rail(w, r, 11, v); if (r.loc.s > 1307 && r.wheelie) r.toggleWheelie(); top = Math.max(top, r.r.y - r.loc.h); }); return { crashed: r.state !== 'ride', cause: r.crash?.cause, top };
};
// A simple rider that looks ahead and picks the emptiest line. Test use only, using normal steering.
export const bot = (world, r) => {
  const dir = r.travel, side = r.loc.d >= 0 ? 1 : -1; let best = null, bs = 1e9;
  for (let a = 6.4; a <= 16; a += .8) { const d = a * side; let c = Math.abs(d - r.loc.d) * .35 + Math.abs(a - 11) * .08; for (const o of world.objects) { const ah = (o.s - r.loc.s) * dir; if (ah < -3 || ah > 62) continue; const gap = Math.abs(o.d - d) - (o.type === 'car' || o.type === 'taxi' ? 1.2 : o.hw); if (gap < 1.1) c += (62 - ah) * .4 + 8; } if (c < bs) { bs = c; best = d; } }
  const a = world.route.at(r.loc.s), h = dir > 0 ? a.yaw : a.yaw + Math.PI, want = clamp((best - r.loc.d) * dir * .055, -.32, .32); r.input.steer = clamp((want + wrap(r.yaw - h)) * 3.2, -1, 1);
};
