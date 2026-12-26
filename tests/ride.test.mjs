import test from 'node:test'; import assert from 'node:assert/strict';
import { data, empty, full, solo, run, rail, hitObject, bot } from './helpers.mjs';
import { Sim } from '../src/sim/sim.js'; import { ChaseCam } from '../src/render/camera.js'; import { topAt } from '../src/sim/objects.js';
const PI = Math.PI, speeds = [8, 15, 25, 37, 58];
test('route is close to the real length and flat', () => { assert.ok(Math.abs(data.length - data.sourceLength) < 150); assert.ok(data.length > 7800); const y = data.axis.map(p => p[2]); assert.ok(Math.max(...y) - Math.min(...y) <= 2.01); });
test('bot rides Leme to Leblon and back through traffic', () => {
  for (const [dir, seed] of [[1, 1], [-1, 2]]) { const sim = new Sim(full, undefined, seed, { traffic: true }), r = sim.addRider(); r.place(dir > 0 ? 60 : data.length - 60, 7.8 * dir, dir, 0); let crashes = 0, was = 'ride'; const end = dir > 0 ? data.length - 80 : 80, met = new Set();
    const t = run(sim, 400, () => { if (r.state === 'ride') { bot(full, r); if (dir * (r.loc.s - end) > 0) return false; } if (was === 'ride' && r.state === 'down') crashes++; was = r.state; for (const c of sim.traffic.cars) { assert.ok(Number.isFinite(c.x) && Math.abs(c.d) < 13.6); if ((c.s - r.loc.s) * dir < 0) met.add(c.id); } });
    console.log(`  dir ${dir}: ${t.toFixed(0)} s, ${crashes} crashes, ${met.size} vehicles, one every ${(t / met.size).toFixed(1)} s`); assert.ok(t > 120 && t < 240, 'race time ' + t); assert.ok(crashes <= 6); assert.ok(t / met.size > 3.5 && t / met.size < 11); }
});
test('traffic slider works, and vehicles do not drive through each other', () => {
  for (const every of [2, 25]) { const sim = new Sim(full, undefined, 4, { traffic: true }), r = sim.addRider(); sim.t.trafficEvery = every; r.place(300, 7.8, 1, 60); let n = 0, over = 0; run(sim, 90, t => { r.protect = 9; if (r.state === 'ride' && !r.tum) { rail(full, r, 7.8, 55); r.x = r.x; } if (r.loc.s > data.length - 300) return false; if ((t * 120 | 0) % 12) return; const c = sim.traffic.cars; n = Math.max(n, sim.traffic.n); for (let i = 0; i < c.length; i++) for (let j = i + 1; j < c.length; j++) if (Math.abs(c[i].s - c[j].s) < 3 && Math.abs(c[i].d - c[j].d) < 1.2) over++; }); console.log(`  every ${every} s: ${n} vehicles, overlaps ${over}`); assert.ok(every < 5 ? n > 25 : n < 16); assert.ok(over < 12); }
});
test('wheelie turns bonnets, boots and low things into ramps', () => { for (const v of speeds) for (const [t, a] of [['car', 0], ['car', PI], ['taxi', 0], ['barrier', 0], ['rubble', 0], ['plank', 0], ['carrier', 0], ['sandpile', 0]]) { const h = hitObject(t, a, v, true); assert.ok(!h.crashed && h.top > .6, `${t} ${v} ${JSON.stringify(h)}`); } });
test('trucks, buses, vans and car sides crash even with a wheelie', () => { for (const v of speeds) for (const [t, a] of [['truck', 0], ['truck', PI], ['bus', 0], ['bus', PI], ['van', 0], ['van', PI], ['car', PI / 2], ['kiosk', 0]]) assert.ok(hitObject(t, a, v, true).crashed, `${t} ${v}`); });
test('without a wheelie cars crash but real ramps are safe', () => { for (const v of speeds) { for (const t of ['car', 'barrier', 'rubble']) assert.ok(hitObject(t, 0, v, false).crashed, `${t} ${v}`); for (const t of ['plank', 'carrier', 'sandpile']) assert.ok(!hitObject(t, 0, v, false).crashed, `${t} ${v}`); } });
test('wheelie rises gradually, then tips over if left on', () => {
  const { sim, r } = solo(empty, 900, 7.8, 1, 20); r.toggleWheelie(); const at = {}; const t = run(sim, 8, s => { rail(empty, r, 7.8, 25); at[s.toFixed(1)] = r.w; if (r.state !== 'ride') return false; });
  assert.ok(at['0.2'] < 8 && at['0.5'] < 20 && at['1.1'] > 25, JSON.stringify(at)); assert.equal(r.crash.cause, 'looped'); assert.ok(t > 2.5 && t < 5, t);
  const b = solo(empty, 900, 7.8, 1, 20); b.r.toggleWheelie(); run(b.sim, 2); b.r.toggleWheelie(); run(b.sim, 1); assert.equal(b.r.state, 'ride'); assert.ok(b.r.w < 1 && b.r.f.on);
});
test('balance: one hit never fells you, several quick ones knock you out', () => {
  const { sim, r } = solo(empty, 900, 7.8, 1, 50); const still = () => rail(empty, r, 7.8, 50); r.disturb(.3, 1, true); const v = r.speed; run(sim, .5, still); assert.equal(r.state, 'ride'); assert.ok(r.speed > v * .95); run(sim, 4, still); assert.equal(r.bal, 1);
  let hits = 0; while (r.state === 'ride' && hits < 20) { r.disturb(.3, 1, true); hits++; run(sim, .6, still); } console.log(`  knocked out after ${hits} hits, 0.6 s apart`); assert.ok(hits >= 4 && hits <= 7); assert.equal(r.crash.cause, 'knockout');
});
test('crash sizes match the reference clips', () => {
  const go = (cause, impact) => { const { sim, r } = solo(empty, 1500, 7.8, 1, 56), n = impact > 5 ? [-Math.sin(r.yaw), 0, -Math.cos(r.yaw)] : [0, 0, 0]; r.fall(cause, impact, n); const a = r.body.center(), b = r.loose.center(); let up = 0, bike = 0, far = 0; const t = run(sim, 6, () => { if (r.state === 'ride') return false; const c = r.body.center(); up = Math.max(up, c[1] - a[1]); bike = Math.max(bike, r.loose.center()[1] - b[1]); far = Math.hypot(c[0] - a[0], c[2] - a[2]); }); return { up, bike, far, t }; };
  const ko = go('knockout', 4), own = go('balance', 4), hit = go('car', 56); console.log('  ', JSON.stringify({ ko, own, hit })); assert.ok(ko.up > 2 && ko.up < 3.5 && ko.far > 90 && ko.far < 200); assert.ok(own.up < 1); assert.ok(hit.up > 2 && hit.bike > 3.5); for (const c of [ko, own, hit]) assert.ok(Math.abs(c.t - 5) < .05);
});
test('flips can be landed, but not always', () => { let ok = 0; for (let i = 0; i < 200; i++) { const { sim, r } = solo(empty, 1500, 7.8, 1, 45, i + 1); r.flip(6.5 + i % 6, Math.cos(r.yaw), -Math.sin(r.yaw), 1); run(sim, 3, () => !!r.tum); if (r.state === 'ride') { ok++; run(sim, 1); assert.ok(r.r.y < r.loc.h + 1); } } console.log(`  landed ${ok / 2}%`); assert.ok(ok > 50 && ok < 150); });
test('holding full lock at speed slides and scrubs speed, easing off saves it', () => { const { sim, r } = solo(empty, 900, -9, 1, 58); r.input.steer = 1; run(sim, 1.6); assert.ok(r.slide > .6); const v = r.speed; assert.ok(v < 50, v); r.input.steer = -.2; run(sim, 1); assert.ok(r.slide < .05); assert.equal(r.state, 'ride'); });
test('kerbs, wet patches, hard steering and braking never cause a fall', () => {
  for (const v of [5, 15, 28, 39, 60]) for (const st of [-1, 1, -.4, .4]) { const { sim, r } = solo(empty, 900, 0, 1, v); r.input.steer = st; run(sim, .7); r.input.steer = -st; run(sim, .9); r.input.brake = true; run(sim, 1); assert.equal(r.state, 'ride', `${v} ${st} ${r.crash?.cause}`); }
  const { sim, r } = solo(empty, 900, 7.8, 1, 60); const s0 = r.loc.s; r.input.brake = true; run(sim, 6); assert.ok(r.speed < .2 && r.loc.s - s0 < 160 && Math.abs(r.lean) < .02);
});
test('300 crashes: 5 s each, sensible flight, safe respawn', () => {
  const { sim, r } = solo(full, 900, 7.8, 1, 30); let x = 1; const rnd = () => (x = x * 16807 % 2147483647) / 2147483647; let far = 0, high = 0;
  for (let i = 0; i < 300; i++) {
    const s = 60 + rnd() * (data.length - 120), d = (rnd() < .5 ? 1 : -1) * (2.5 + rnd() * 9), dir = rnd() < .5 ? 1 : -1; if (!full.clear(s, d, dir, 3, 4) || full.route.at(s).b > 0) { i--; continue; } r.place(s, d, dir, 5 + rnd() * 57); r.protect = 0; const hit = rnd() < .7; r.fall('test', hit ? 5 + rnd() * 70 : 4, hit ? [-Math.sin(r.yaw), 0, -Math.cos(r.yaw)] : [0, 0, 0]); const a = r.body.center();
    const t = run(sim, 6, () => { if (r.state === 'ride') return false; const c = r.body.center(); assert.ok(c.every(Number.isFinite)); high = Math.max(high, c[1]); far = Math.max(far, Math.hypot(c[0] - a[0], c[2] - a[2])); assert.ok(c[1] > -4 && c[1] < 40, 'height ' + c[1]); });
    assert.ok(t >= 4.95 && t <= 5.05, 'wait ' + t); assert.equal(r.travel, dir); assert.ok(r.speed > 10 && r.protect > 1.4 && r.gas && !r.wheelie); const ad = Math.abs(r.loc.d); assert.ok(ad > .5 && ad < 13.5, 'on road ' + r.loc.d); assert.ok(full.clear(r.loc.s, r.loc.d, dir, 5, 28), 'clear');
    run(sim, .6); assert.equal(r.state, 'ride');
  } console.log(`  longest throw ${far.toFixed(0)} m, highest ${high.toFixed(1)} m`); assert.ok(far > 40);
});
test('respawn joins the pack, and never sends anyone backwards', () => {
  const sim = new Sim(empty), rs = Array.from({ length: 8 }, () => sim.addRider()); rs.forEach((r, i) => r.place(1500 + i * 9, 4 + (i % 3) * 3.5, 1, 30));
  const me = rs[0]; me.place(1000, 7.8, 1, 20); me.protect = 0; me.fall('test', 10, [0, 0, 0]); let p = sim.respawnPoint(me); assert.ok(p.s > 1460 && p.s < 1565, 'tail rider moves up to ' + p.s); assert.ok(p.s < 1555, 'but not ahead of the pack');
  const lead = rs[7]; lead.place(1900, 7.8, 1, 30); lead.protect = 0; lead.fall('test', 10, [0, 0, 0]); p = sim.respawnPoint(lead); assert.ok(p.s >= 1895, 'leader keeps the distance ridden: ' + p.s);
});
test('wild input for 20 minutes never escapes the map or gets trapped', () => {
  let x = 5; const rnd = () => (x = x * 48271 % 2147483647) / 2147483647; for (let k = 0; k < 10; k++) { const { sim, r } = solo(full, 300 + k * 700, 7.8, 1, 0, k + 1); let hold = 0, stuck = 0, ps = 0, worst = 0;
    run(sim, 120, t => { if (--hold < 0) { hold = 30 + rnd() * 120; r.input.steer = rnd() < .3 ? 0 : rnd() * 2 - 1; r.input.brake = rnd() < .08; if (rnd() < .2) r.toggleWheelie(); if (r.state === 'ride' && !r.gas) r.toggleGas(); }
      assert.ok(Number.isFinite(r.x + r.z + r.f.y + r.r.y)); assert.ok(r.loc.s > 4 && r.loc.s < data.length - 4 && r.loc.d < 78 && r.loc.d > -300, `at ${r.loc.s} ${r.loc.d}`); assert.ok(r.r.y < 30 && r.r.y > -4); stuck = r.state === 'ride' && r.speed < .5 && !r.input.brake ? stuck + 1 : 0; worst = Math.max(worst, stuck / 120); }); assert.ok(worst < 6, 'stuck ' + worst); }
});
test('same input gives the same ride', () => { const f = () => { const { sim, r } = solo(full, 400, 7.8, 1, 20, 3); run(sim, 40, t => { r.input.steer = Math.sin(t * 1.3); }); return [r.x, r.z, r.state]; }; assert.deepEqual(f(), f()); });
test('camera stays out of buildings while the rider tumbles', () => { let bad = 0, n = 0; for (let k = 0; k < 25; k++) { const { sim, r } = solo(full, 300 + k * 300, full.route.at(300 + k * 300).b > .2 ? 10 : 22, 1, 25); r.yaw -= .5; r.vx = Math.sin(r.yaw) * 25; r.vz = Math.cos(r.yaw) * 25; const cam = new ChaseCam(); cam.snap(r.yaw);
  run(sim, 5, t => { if ((t * 120 | 0) % 2) return; const c = r.body.center(), f = r.state === 'ride' ? { x: r.x, y: r.r.y + 1.1, z: r.z, yaw: r.yaw } : { x: c[0], y: c[1], z: c[2], yaw: null }; cam.update(1 / 60, f, r.speed, r.vx, r.vz, r.state !== 'ride', sim.t, full); n++; for (const o of full.near(cam.x, cam.z)) if (o.type === 'building') { const dx = cam.x - o.x, dz = cam.z - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; if (Math.abs(lx) < o.hw && Math.abs(lz) < o.hl && cam.y < o.y + topAt(o, lz)) { bad++; break; } } }); } console.log(`  inside a building ${bad} of ${n} frames`); assert.ok(bad / n < .01); });
test('simulation is cheap', () => { const { sim, r } = solo(full, 400, 7.8, 1, 20); const t = performance.now(); run(sim, 60, () => bot(full, r)); const ride = performance.now() - t; console.log(`  60 s of riding took ${ride.toFixed(0)} ms`); assert.ok(ride < 6000); });
test('no two buildings share the same space', () => { const b = empty.buildings; let n = 0; for (let i = 0; i < b.length; i++) for (let j = i + 1; j < b.length; j++) if (Math.min(b[i].s1, b[j].s1) - Math.max(b[i].s0, b[j].s0) > .2 && b[i].side === b[j].side && Math.min(b[i].k, b[j].k) - Math.max(b[i].f, b[j].f) > .2) n++; assert.equal(n, 0); });
