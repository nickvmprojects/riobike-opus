import { clamp } from './util.js';
// Everything riders do to each other: bikes touching, punches and kicks, and wreckage on the road.
const K = [.72, 0, -.72], WIDTH = .66;
export const REACH = { punch: 1.75, kick: 2.5 }, SWING = { time: .42, land: .15, wait: .55 };
const facing = r => [Math.sin(r.yaw), Math.cos(r.yaw)];
// b as seen from a: [metres to the left, metres ahead]
export const seen = (a, b) => { const [s, c] = facing(a), x = b.x - a.x, z = b.z - a.z; return [x * c - z * s, x * s + z * c]; };
export function contacts(sim, dt) {
  const R = sim.riders;
  for (let i = 0; i < R.length; i++) for (let j = i + 1; j < R.length; j++) { const a = R[i], b = R[j]; if (a.state === 'ride' && b.state === 'ride' && !a.tum && !b.tum && Math.abs(a.x - b.x) + Math.abs(a.z - b.z) < 5 && Math.abs(a.r.y - b.r.y) < 1.2) touch(sim, a, b); }
  // Fallen bikes and riders are hazards until they are back on the road.
  for (const q of R) if (q.state === 'down' && q.crash.t > .25) for (const r of R) if (r.state === 'ride' && !r.tum && r.protect <= 0 && Math.abs(q.x - r.x) + Math.abs(q.z - r.z) < 260) for (const [v, big] of [[q.loose, true], [q.body, false]]) {
    const c = v.center(v.c ??= [0, 0, 0]), x = c[0] - r.x, z = c[2] - r.z; if (Math.abs(x) + Math.abs(z) > 3 || c[1] - r.r.y > 1.1) continue; const [s, k] = facing(r), ahead = x * s + z * k, left = x * k - z * s;
    if (Math.abs(ahead) < 1.2 && Math.abs(left) < (big ? .75 : .5) && sim.time - (r.trip || -9) > .8) { r.trip = sim.time; for (let i = 0; i < v.n; i++) { v.q[i * 3] -= r.vx * .35 * dt; v.q[i * 3 + 2] -= r.vz * .35 * dt; v.q[i * 3 + 1] -= 2.5 * dt; } r.f.vy = Math.max(r.f.vy, big ? 3 : 1.6); sim.emit('bump', r, 12); r.disturb(big ? .6 : .3, Math.sign(left) || 1); }
  }
  for (const r of R) swing(sim, r, dt);
}
function touch(sim, a, b) {
  const [as, ac] = facing(a), [bs, bc] = facing(b); let best = WIDTH, ka = 0, kb = 0, nx = 0, nz = 0;
  for (const p of K) for (const q of K) { const x = a.x + as * p - b.x - bs * q, z = a.z + ac * p - b.z - bc * q, d = Math.hypot(x, z); if (d < best - 1e-9) { best = d; ka = p; kb = q; nx = x / (d || 1); nz = z / (d || 1); } }
  if (best >= WIDTH) return; if (!nx && !nz) nx = 1; const push = (WIDTH - best) / 2;
  a.x += nx * push; a.z += nz * push; b.x -= nx * push; b.z -= nz * push;
  const vn = -((a.vx - b.vx) * nx + (a.vz - b.vz) * nz); if (vn > 0) { a.vx += nx * vn * .6; a.vz += nz * vn * .6; b.vx -= nx * vn * .6; b.vz -= nz * vn * .6; }
  a.loosen = Math.max(a.loosen, .2); b.loosen = Math.max(b.loosen, .2);
  const key = a.id * 64 + b.id; if (vn < .3 || sim.time - (sim.touched.get(key) ?? -9) < .3) return; sim.touched.set(key, sim.time); sim.emit('bump', a, 3 + vn * 2);
  effect(sim, a, b, ka, kb, nx, nz, vn); effect(sim, b, a, kb, ka, -nx, -nz, vn);
}
// What a touch does to `v`. Only where it lands and how fast the bikes differ matter.
function effect(sim, v, o, kv, ko, nx, nz, vn) {
  const [s, c] = facing(v), left = nx * c - nz * s, ahead = nx * s + nz * c, T = sim.t, dv = (v.vx - o.vx) * s + (v.vz - o.vz) * c;
  if (Math.abs(ahead) > .85) { v.by = { r: o, t: sim.time, how: 'ram' }; if (ahead < 0 && vn > 13) { if (v.protect <= 0) v.fall('rider', vn * .7, [nx, 0, nz]); return; } return v.disturb(Math.min(.8, vn * (ahead < 0 ? .055 : .045)), Math.sign(left), true); }
  if (kv < 0 && ko >= 0) { // a sideways push on the back wheel: the tail steps out
    const same = Math.exp(-((dv / 14) ** 2)), p = (.62 + .15 * Math.min(vn, 4) + sim.rand() * .4) * (ko > 0 ? 1 : .6) * same * T.pitStrength; v.by = { r: o, t: sim.time, how: 'pit' };
    if (v.protect <= 0) { v.kick = clamp(v.kick - left * 1.1 * p, -1.3, 1.3); v.yaw -= left * .05 * Math.min(1.5, p); } v.disturb(p, left, 'pit'); return;
  }
  if (vn > 1) v.by = { r: o, t: sim.time, how: 'shove' }; v.disturb(Math.min(.35, .05 * vn + (ko > 0 && kv < 0 ? 0 : .02)), Math.sign(left), true);
}
export function startSwing(sim, r) {
  if (r.state !== 'ride' || r.tum || r.swingWait > 0) return false; let best = null, bd = 1e9;
  for (const q of sim.riders) if (q !== r && q.state === 'ride' && !q.tum) { const [l, f] = seen(r, q), d = Math.hypot(l, f); if (Math.abs(f) < 2.6 && Math.abs(l) < 3.4 && d < bd) { bd = d; best = l; } }
  const side = best === null ? (r.swingSide = -(r.swingSide || 1)) : Math.sign(best) || 1; r.swing = { side, kind: best !== null && Math.abs(best) > 1.45 ? 'kick' : 'punch', t: 0, done: false }; r.swingWait = SWING.wait; sim.emit('swing', r, 4); return true;
}
function swing(sim, r, dt) {
  r.swingWait = Math.max(0, r.swingWait - dt); const w = r.swing; if (!w) return; w.t += dt;
  if (!w.done && w.t >= SWING.land) { w.done = true; let hit = null, bd = 9;
    for (const q of sim.riders) if (q !== r && q.state === 'ride' && !q.tum) { const [l, f] = seen(r, q); if (Math.sign(l) === w.side && Math.abs(l) < REACH[w.kind] && Math.abs(f) < 1.45 && Math.abs(q.r.y - r.r.y) < 1 && Math.abs(l) < bd) { bd = Math.abs(l); hit = q; } }
    if (hit) { const [s, c] = facing(r), H = sim.t.hitStrength, p = (w.kind === 'kick' ? 3.6 : 2.2) * w.side * H; hit.vx += c * p; hit.vz -= s * p; hit.loosen = .5; hit.by = { r, t: sim.time, how: w.kind }; const [hs, hc] = facing(hit); sim.emit('punch', hit, w.kind === 'kick' ? 16 : 12); sim.hits++; hit.disturb((w.kind === 'kick' ? .23 : .3) * H, Math.sign(c * w.side * hc + s * w.side * hs), true); }
  }
  if (w.t > SWING.time) r.swing = null;
}
