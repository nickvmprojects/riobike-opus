import fs from 'node:fs';
import { World } from '../src/sim/world.js';
import { Sim } from '../src/sim/sim.js';
import { wrap, clamp } from '../src/sim/util.js';
export const data = JSON.parse(fs.readFileSync(new URL('../data/leme_leblon.json', import.meta.url)));
export const empty = new World(data, { objects: false }), full = new World(data);
export const solo = (world, s, d, dir, v, seed) => { const sim = new Sim(world, undefined, seed), r = sim.addRider(); r.place(s, d, dir, v); r.protect = 0; return { sim, r }; };
export const run = (sim, sec, fn) => { for (let i = 0, n = Math.round(sec * 120); i < n; i++) { if (fn && fn(i / 120) === false) return i / 120; sim.step(); } return sec; };
// Holds a line so that only the thing under test differs.
export const rail = (world, r, d, v) => { const a = world.route.at(r.loc.s), k = r.travel; r.x += a.rx * (d - r.loc.d); r.z += a.rz * (d - r.loc.d); r.yaw = k > 0 ? a.yaw : wrap(a.yaw + Math.PI); r.vx = Math.sin(r.yaw) * v; r.vz = Math.cos(r.yaw) * v; };
export const hitObject = (type, turn, v, wheelie) => {
  const w = new World(data, { objects: false }); w.add(type, 1300, 7.8, turn); const { sim, r } = solo(w, 1300 - (wheelie ? v * 1.3 + 7 : 30), 7.8, 1, v); if (wheelie) r.toggleWheelie(); let top = 0;
  r.sim.t.flips = 0; run(sim, 7, () => { if (r.state !== 'ride' || r.loc.s > 1330) return false; rail(w, r, 7.8, v); if (r.loc.s > 1307 && r.wheelie) r.toggleWheelie(); top = Math.max(top, r.r.y - r.loc.h); }); return { crashed: r.state !== 'ride', cause: r.crash?.cause, top };
};
// A simple rider that looks ahead, picks the emptiest line and brakes for bends. Test use only, normal controls.
export const bot = (world, r) => {
  const dir = r.travel, L = world.route, v = Math.max(10, r.speed); if (r.tum) { r.input.steer = 0; return; } let best = null, bs = 1e9, slow = false; const here = L.at(r.loc.s).b;
  const things = [...world.objects.filter(o => Math.abs(o.s - r.loc.s) < 150 && o.type !== 'building' && o.type !== 'hoarding'), ...world.cars];
  const lines = []; for (let u = 2.9; u <= 12.6; u += .7) lines.push(u * dir);
  for (const u of lines) { const d = u * (1 - here) + here * (dir * (1 + (Math.abs(u) - 2.9) * .52)); let c = Math.abs(d - r.loc.d) * .5 + Math.abs(Math.abs(u) - 8) * .1;
    for (const o of things) { const rel = v - (o.moving ? o.v * o.dir * dir : 0), ah = (o.s - r.loc.s) * dir, t = ah / Math.max(6, rel); if (ah < -6 || t > 3.2) continue; const gap = Math.abs(o.d - d) - o.hw; if (gap < 1) { c += (3.2 - t) * 14 + 6; if (t < .9) c += 20; } } if (c < bs) { bs = c; best = d; } }
  if (bs > 40) slow = true; const a = L.at(r.loc.s), h = dir > 0 ? a.yaw : a.yaw + Math.PI; let k = 0; for (let q = 0; q < 130; q += 10) { const lim = Math.sqrt(9 / (Math.abs(L.curve(r.loc.s + dir * q)) + 1e-4)); if (v > Math.sqrt(lim * lim + 2 * 11 * q)) slow = true; } k = L.curve(r.loc.s + dir * v * .15) * dir;
  const want = Math.max(-.2, Math.min(.2, (best - r.loc.d) * dir * 1.7 / v)); r.input.steer = Math.max(-1, Math.min(1, (want + wrap(r.yaw - h)) * 4 + k * v * v / 17)); r.input.brake = slow;
};
