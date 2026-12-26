import test from 'node:test'; import assert from 'node:assert/strict';
import { data, empty, full, solo, run, rail, hitObject, bot } from './helpers.mjs';
import { Sim } from '../src/sim/sim.js'; import { ChaseCam } from '../src/render/camera.js'; import { topAt } from '../src/sim/objects.js';
const PI = Math.PI, speeds = [8, 15, 25, 37];
test('route is close to the real length and flat', () => { assert.ok(Math.abs(data.length - data.sourceLength) < 80); const y = data.axis.map(p => p[2]); assert.ok(Math.max(...y) - Math.min(...y) <= 2.01); });
test('bot rides the whole avenue both ways and never sticks', () => {
  for (const dir of [1, -1]) { const { sim, r } = solo(full, dir > 0 ? 60 : data.length - 60, 11 * dir, dir, 0); let crashes = 0, was = 'ride'; const end = dir > 0 ? data.length - 80 : 80;
    const t = run(sim, 300, () => { if (r.state === 'ride') { bot(full, r); if (dir * (r.loc.s - end) > 0) return false; } if (was === 'ride' && r.state === 'down') crashes++; was = r.state; });
    console.log(`  dir ${dir}: ${t.toFixed(0)} s, ${crashes} crashes`); assert.ok(t < 240, 'finished'); assert.ok(crashes <= 6); }
});
test('wheelie turns bonnets, boots and low things into ramps', () => { for (const v of speeds) for (const [t, a] of [['car', 0], ['car', PI], ['taxi', 0], ['barrier', 0], ['rubble', 0], ['plank', 0], ['carrier', 0], ['sandpile', 0]]) { const h = hitObject(t, a, v, true); assert.ok(!h.crashed && h.top > .6, `${t} ${v} ${JSON.stringify(h)}`); } });
test('trucks, buses, vans and car sides crash even with a wheelie', () => { for (const v of speeds) for (const [t, a] of [['truck', 0], ['truck', PI], ['bus', 0], ['bus', PI], ['van', 0], ['van', PI], ['car', PI / 2], ['kiosk', 0]]) assert.ok(hitObject(t, a, v, true).crashed, `${t} ${v}`); });
test('without a wheelie cars crash but real ramps are safe', () => { for (const v of speeds) { for (const t of ['car', 'barrier', 'rubble']) assert.ok(hitObject(t, 0, v, false).crashed, `${t} ${v}`); for (const t of ['plank', 'carrier', 'sandpile']) assert.ok(!hitObject(t, 0, v, false).crashed, `${t} ${v}`); } });
test('wheelie rises gradually, then tips over if left on', () => {
  const { sim, r } = solo(empty, 900, 11, 1, 20); r.toggleWheelie(); const at = {}; const t = run(sim, 8, s => { rail(empty, r, 11, 25); at[s.toFixed(1)] = r.w; if (r.state !== 'ride') return false; });
  assert.ok(at['0.2'] < 8 && at['0.5'] < 20 && at['1.1'] > 25, JSON.stringify(at)); assert.equal(r.crash.cause, 'looped'); assert.ok(t > 2.5 && t < 5, t);
  const b = solo(empty, 900, 11, 1, 20); b.r.toggleWheelie(); run(b.sim, 2); b.r.toggleWheelie(); run(b.sim, 1); assert.equal(b.r.state, 'ride'); assert.ok(b.r.w < 1 && b.r.f.on);
});
test('balance recovers fully, and only quick repeats add up', () => {
  const { sim, r } = solo(empty, 900, 11, 1, 20); r.disturb(.9); assert.equal(r.state, 'ride'); run(sim, 1.6, () => rail(empty, r, 11, 20)); assert.equal(r.bal, 1);
  for (let i = 0; i < 12; i++) { r.disturb(.6); run(sim, 1.2, () => rail(empty, r, 11, 20)); } assert.equal(r.state, 'ride'); r.disturb(.6); r.disturb(.6); assert.equal(r.state, 'down');
});
test('kerbs, wet patches, hard steering and braking never cause a fall', () => {
  for (const v of [5, 15, 28, 39]) for (const st of [-1, 1, -.4, .4]) { const { sim, r } = solo(empty, 900, 5.6, 1, v); r.input.steer = st; run(sim, .9); r.input.steer = -st; run(sim, .9); r.input.brake = true; run(sim, 1); assert.equal(r.state, 'ride', `${v} ${st} ${r.crash?.cause}`); }
  const { sim, r } = solo(empty, 900, 11, 1, 38); const s0 = r.loc.s; r.input.brake = true; run(sim, 6); assert.ok(r.speed < .2 && r.loc.s - s0 < 90 && Math.abs(r.lean) < .02);
});
test('300 crashes: 2 to 5 s, sensible flight, safe respawn', () => {
  const { sim, r } = solo(full, 900, 11, 1, 30); let x = 1; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647; let far = 0, high = 0;
  for (let i = 0; i < 300; i++) {
    const s = 60 + rnd() * (data.length - 120), d = (rnd() < .5 ? 1 : -1) * (6 + rnd() * 10), dir = rnd() < .5 ? 1 : -1; if (!full.clear(s, d, dir, 3, 4)) { i--; continue; } r.place(s, d, dir, 5 + rnd() * 34); r.protect = 0; const hit = rnd() < .7; r.fall('test', hit ? 5 + rnd() * 32 : 4, hit ? [-Math.sin(r.yaw), 0, -Math.cos(r.yaw)] : [0, 0, 0]); const a = r.body.center();
    const t = run(sim, 6, () => { if (r.state === 'ride') return false; const c = r.body.center(); assert.ok(c.every(Number.isFinite)); high = Math.max(high, c[1]); far = Math.max(far, Math.hypot(c[0] - a[0], c[2] - a[2])); assert.ok(c[1] > -4 && c[1] < 40, 'height ' + c[1]); });
    assert.ok(t >= 1.98 && t <= 5.05, 'wait ' + t); assert.equal(r.travel, dir); assert.ok(r.speed > 10 && r.protect > 1.4 && r.gas && !r.wheelie); const ad = Math.abs(r.loc.d); assert.ok(ad > 5 && ad < 17, 'on road ' + r.loc.d); assert.ok(full.clear(r.loc.s, r.loc.d, dir, 5, 28), 'clear');
    run(sim, .6); assert.equal(r.state, 'ride');
  } console.log(`  longest throw ${far.toFixed(0)} m, highest ${high.toFixed(1)} m`); assert.ok(far > 40);
});
test('respawn joins the pack, and never sends anyone backwards', () => {
  const sim = new Sim(empty), rs = Array.from({ length: 8 }, () => sim.addRider()); rs.forEach((r, i) => r.place(1500 + i * 9, 8 + (i % 3) * 3, 1, 30));
  const me = rs[0]; me.place(1000, 11, 1, 20); me.protect = 0; me.fall('test', 10, [0, 0, 0]); let p = sim.respawnPoint(me); assert.ok(p.s > 1460 && p.s < 1565, 'tail rider moves up to ' + p.s); assert.ok(p.s < 1555, 'but not ahead of the pack');
  const lead = rs[7]; lead.place(1900, 11, 1, 30); lead.protect = 0; lead.fall('test', 10, [0, 0, 0]); p = sim.respawnPoint(lead); assert.ok(p.s >= 1895, 'leader keeps the distance ridden: ' + p.s);
});
test('wild input for 20 minutes never escapes the map or gets trapped', () => {
  let x = 5; const rnd = () => (x = x * 48271 % 2147483647) / 2147483647; for (let k = 0; k < 10; k++) { const { sim, r } = solo(full, 300 + k * 350, 11, 1, 0, k + 1); let hold = 0, stuck = 0, ps = 0, worst = 0;
    run(sim, 120, t => { if (--hold < 0) { hold = 30 + rnd() * 120; r.input.steer = rnd() < .3 ? 0 : rnd() * 2 - 1; r.input.brake = rnd() < .08; if (rnd() < .2) r.toggleWheelie(); if (r.state === 'ride' && !r.gas) r.toggleGas(); }
      assert.ok(Number.isFinite(r.x + r.z + r.f.y + r.r.y)); assert.ok(r.loc.s > 4 && r.loc.s < data.length - 4 && r.loc.d < 75 && r.loc.d > -260, `at ${r.loc.s} ${r.loc.d}`); assert.ok(r.r.y < 30 && r.r.y > -4); stuck = r.state === 'ride' && r.speed < .5 && !r.input.brake ? stuck + 1 : 0; worst = Math.max(worst, stuck / 120); }); assert.ok(worst < 6, 'stuck ' + worst); }
});
test('same input gives the same ride', () => { const f = () => { const { sim, r } = solo(full, 400, 11, 1, 20, 3); run(sim, 40, t => { r.input.steer = Math.sin(t * 1.3); }); return [r.x, r.z, r.state]; }; assert.deepEqual(f(), f()); });
test('camera stays out of buildings while the rider tumbles', () => { let bad = 0, n = 0; for (let k = 0; k < 25; k++) { const { sim, r } = solo(full, 300 + k * 130, 36, 1, 25); r.yaw -= .5; r.vx = Math.sin(r.yaw) * 25; r.vz = Math.cos(r.yaw) * 25; const cam = new ChaseCam(); cam.snap(r.yaw);
  run(sim, 5, t => { if ((t * 120 | 0) % 2) return; const c = r.body.center(), f = r.state === 'ride' ? { x: r.x, y: r.r.y + 1.1, z: r.z, yaw: r.yaw } : { x: c[0], y: c[1], z: c[2], yaw: null }; cam.update(1 / 60, f, r.speed, r.vx, r.vz, r.state !== 'ride', sim.t, full); n++; for (const o of full.near(cam.x, cam.z)) if (o.type === 'building') { const dx = cam.x - o.x, dz = cam.z - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; if (Math.abs(lx) < o.hw && Math.abs(lz) < o.hl && cam.y < o.y + topAt(o, lz)) { bad++; break; } } }); } console.log(`  inside a building ${bad} of ${n} frames`); assert.ok(bad / n < .01); });
test('simulation is cheap', () => { const { sim, r } = solo(full, 400, 11, 1, 20); const t = performance.now(); run(sim, 60, () => bot(full, r)); const ride = performance.now() - t; console.log(`  60 s of riding took ${ride.toFixed(0)} ms`); assert.ok(ride < 6000); });
test('no two buildings share the same space', () => { const b = empty.buildings; let n = 0; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.min(b[i].s1, b[j].s1) - Math.max(b[i].s0, b[j].s0) > .2 && Math.min(b[i].d1, b[j].d1) - Math.max(b[i].d0, b[j].d0) > .2) n++; assert.equal(n, 0); });
