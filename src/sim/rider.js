import { clamp, wrap } from './util.js';
import { topAt } from './objects.js';
import { VerletBody, RIDER_POSE, KNOCKED_POSE, RIDER_STICKS, BIKE_POSE, BIKE_STICKS } from './verlet.js';
const WB = 1.44, HALF = WB / 2, R = .3, KERB = .3, D2R = Math.PI / 180;
export class Rider {
  constructor(sim, id) {
    this.sim = sim; this.id = id; this.input = { steer: 0, brake: false }; this.gas = true; this.wheelie = false;
    this.body = new VerletBody(RIDER_POSE, RIDER_STICKS, { radius: .11, bounce: .32, friction: .5 });
    this.loose = new VerletBody(BIKE_POSE, BIKE_STICKS, { radius: .16, bounce: .38, friction: .42 });
    this.f = { y: 0, vy: 0, on: true, surf: 0, climb: 0, loc: {} }; this.r = { y: 0, vy: 0, on: true, surf: 0, climb: 0, loc: {} };
    this.loc = {}; this.rand = sim.rand; this.boost = 1; this.skill = 1; this.name = 'You'; this.pose = {}; this.prevPose = {}; this.place(sim.world.startS, 7.8, 1, 0);
  }
  place(s, d, dir, speed) {
    const w = this.sim.world, p = w.route.pos(s, d); this.x = p.x; this.z = p.z; this.yaw = dir > 0 ? p.yaw : wrap(p.yaw + Math.PI);
    this.vx = Math.sin(this.yaw) * speed; this.vz = Math.cos(this.yaw) * speed; this.lean = 0; this.steer = 0; this.w = 0; this.bal = 1; this.wob = 0; this.wobT = 0; this.air = 0; this.slip = 0; this.slide = 0; this.hold = 0; this.tum = null; this.kick = 0; this.loosen = 0; this.swing = null; this.swingWait = 0;
    this.gas = true; this.wheelie = false; this.state = 'ride'; this.protect = speed ? 1.5 : 0; this.loc = {}; this.crash = null; this.travel = dir;
    for (const [q, k] of [[this.f, HALF], [this.r, -HALF]]) { q.loc = {}; q.y = q.surf = w.ground(p.x + Math.sin(this.yaw) * k, p.z + Math.cos(this.yaw) * k, q.loc); q.vy = 0; q.on = true; q.climb = 0; }
    w.route.project(this.x, this.z, this.loc); this.savePose(this.pose); this.savePose(this.prevPose);
  }
  toggleGas() { if (this.state === 'ride') this.gas = !this.gas; }
  toggleWheelie() { if (this.state === 'ride') this.wheelie = !this.wheelie; }
  get speed() { return Math.hypot(this.vx, this.vz); }
  // Knock the bike off balance. It always comes back unless it runs out.
  // `hit` marks blows from others: if one of those is the last straw it is a knockout.
  disturb(a, side = 0, hit = false) {
    if (this.protect > 0 || a <= 0) return; const wh = 1 + clamp(this.w / 35, 0, 1);
    this.bal -= a * wh / this.sim.t.toughness; this.wob = clamp(this.wob + side * a, -1, 1); if (a > .12) this.sim.emit('wobble', this, a);
    if (this.bal <= 0) this.fall(hit === 'pit' ? 'pit' : hit ? 'knockout' : 'balance', 4, [0, 0, 0]);
  }
  step(dt) {
    this.savePose(this.prevPose);
    if (this.state === 'ride') this.ride(dt); else this.down(dt);
    this.savePose(this.pose);
  }
  ride(dt) {
    if (this.tum) return this.tumble(dt);
    const T = this.sim.t, W = this.sim.world, G = T.gravity, F = this.f, B = this.r; this.protect = Math.max(0, this.protect - dt);
    const vmax = T.topSpeed / 3.6 * this.boost * this.skill, ground = F.on || B.on, wf = clamp(this.w / 35, 0, 1);
    W.route.project(this.x, this.z, this.loc); const S = W.surface(this.loc), grip = S.grip * T.grip;
    // --- steering and lean
    let sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), v = this.vx * sn + this.vz * cs, lat = this.vx * cs - this.vz * sn;
    const fast = clamp(v / vmax, 0, 1.2), want = clamp(this.input.steer, -1, 1);
    this.steer += (want - this.steer) * (1 - Math.exp(-dt * (13 - 4 * fast)));
    this.bal = Math.min(1, this.bal + dt / T.recovery); if (this.bal >= 1) this.wob *= Math.exp(-dt * 6); this.wobT += dt * 21; this.kick *= Math.exp(-dt * 2.6); const shake = (1 - this.bal) * Math.sin(this.wobT) * .3 + this.wob * (1 - this.bal) * .35;
    const maxLean = (50 - 10 * Math.min(1, fast)) * D2R * (1 - .5 * wf), lt = this.steer * maxLean * clamp(v / 6, .15, 1);
    this.lean += (lt - this.lean) * (1 - Math.exp(-dt * T.leanSpeed));
    const eff = this.lean + shake * .5;
    if (ground) {
      // Leaning hard for long enough at speed lets the rear step out. It scrubs speed and swings
      // the bike sideways, but easing off always brings it back.
      const hard = Math.abs(this.steer) > .82 && v > 24 && this.bal > 0; this.hold = hard ? Math.min(1.2, this.hold + dt * (1.6 - .6 * grip)) : Math.max(0, this.hold - dt * 2.5);
      const go = this.hold > .42 ? 1 : 0; this.slide += (go - this.slide) * (1 - Math.exp(-dt * (go ? 4 : 4.5))); if (this.slide < .01) this.slide = 0;
      let yr = 2.1 * (1 + .2 * this.slide) * T.steer * 9.81 * Math.tan(eff) / Math.max(v, 6) * clamp(Math.abs(v) / 4, .3, 1) * Math.min(1, .35 + .65 * grip);
      yr = clamp(yr, -2.6, 2.6); this.yaw -= yr * dt; lat -= v * yr * dt * (1 - Math.min(.94, .9 * grip)); // + steer = right = yaw down
      this.loosen = Math.max(0, this.loosen - dt); lat *= Math.exp(-dt * (this.loosen > 0 ? 2.2 : 7) * grip); this.slip = Math.abs(lat);
      // --- speed
      const top = vmax * S.speed * (1 - .05 * wf); let a = this.gas ? T.accel * (1 - (v / top) * Math.abs(v / top)) : -1.6 - v * .02;
      if (v > top) a = Math.max(-14, -1 - (v - top) * (S.speed < .6 ? 1 : .6)) + (this.gas ? 0 : -1.6);
      if (this.input.brake) a = -T.brake * Math.min(1, .5 + .5 * grip); a -= 23 * this.slide * T.slide * clamp((v - 14) / 12, 0, 1); a -= G * clamp((F.surf - B.surf) / WB, -.5, .5) * .5;
      v += a * dt; if (v < 0 && (this.input.brake || !this.gas || v > -.05)) v = 0;
      sn = Math.sin(this.yaw); cs = Math.cos(this.yaw); this.vx = sn * v + cs * lat; this.vz = cs * v - sn * lat; this.air = 0;
    } else { this.air += dt; if (this.air > .2) { this.slide *= Math.exp(-dt * 3); this.hold = 0; } this.yaw = wrap(this.yaw - this.steer * .8 * dt); sn = Math.sin(this.yaw); cs = Math.cos(this.yaw); }
    // --- wheelie: keeps rising while held on, and goes over the back in the end
    const lifted = Math.asin(clamp((T.climb - KERB) / WB, .02, .95)) / D2R; this.liftAngle = lifted;
    if (this.wheelie && v > 2.5) { if (B.on) {
      const rate = this.w < lifted ? lifted / T.wheelieRise * (.45 + 1.1 * Math.min(1, this.w / lifted + .25)) : (62 - lifted) / T.wheelieHold * (this.w > 62 ? 4 : 1);
      this.w += dt * (this.input.brake ? -70 : rate * (this.gas ? 1 : .35)); } }
    else this.w -= dt * (60 + this.w * 3); this.w = Math.max(0, this.w);
    if (this.w > 80) { if (this.protect > 0) this.w = 80; else return this.fall('looped', 3 + v * .12, [0, 0, 0]); }
    // --- move
    this.x += this.vx * dt; this.z += this.vz * dt; W.route.project(this.x, this.z, this.loc);
    if (this.solids(dt, v)) return;
    // --- wheels
    this.wheel(B, -HALF, dt, G, v); this.wheel(F, HALF, dt, G, v);
    if (B.on) { const y = B.y + Math.sin(Math.min(this.w, 80) * D2R) * WB ; if (this.w > .5 && F.y < y) { F.y = Math.min(y, F.y + 7 * dt); F.vy = Math.max(F.vy, B.vy); F.on = F.y <= F.surf + .02; } }
    if (!B.on && !F.on) { const m = (F.vy + B.vy) / 2, d = (F.vy - B.vy) / 2 * Math.exp(-dt * 5) - clamp((F.y - B.y) - (this.wheelie ? .35 : .1), -.6, .6) * dt * 5; F.vy = m + d; B.vy = m - d; }
    const gap = F.y - B.y; if (gap > 1.4) { F.y = B.y + 1.4; F.vy = Math.min(F.vy, B.vy); } else if (gap < -1.05) { if (F.on && this.speed > 6 && this.protect <= 0) return this.fall('nose dive', 6 + v * .2, [0, 0, 0]); if (F.on) B.y = F.y + 1.05; else F.y = B.y - 1.05; }
    if (this.loc.d < -this.loc.sea - 2 && B.y < -.15) return this.fall('sea', 3, [0, 0, 0]);
  }
  wheel(q, k, dt, G, v) {
    const W = this.sim.world, x = this.x + Math.sin(this.yaw) * k, z = this.z + Math.cos(this.yaw) * k;
    const reach = q === this.r ? Math.max(KERB + .1, this.f.y - q.y + .25) : KERB + .1, surf = W.floor(x, z, q.y + reach + Math.abs(v) * dt, q.loc), was = q.on;
    q.vy -= G * dt; q.y += q.vy * dt; const rise = surf - q.surf, T = this.sim.t;
    if (q.y <= surf + (was && q.climb < .2 ? .035 : 0)) {
      if (rise > 0) q.climb += rise; else q.climb *= Math.exp(-dt * 5);
      // A climb can only throw the bike as hard as its height allows, so kerbs never launch it.
      const cap = q.climb < .28 ? .4 : Math.min(7.5, 1.25 * Math.sqrt(2 * G * q.climb)) * T.jump, track = clamp(rise / dt, -6, cap), hit = track - q.vy;
      q.y = surf - q.y > .14 ? q.y + Math.min(surf - q.y, 10 * dt) : surf; q.vy = Math.max(q.vy, track); q.on = true;
      if (!was && this.air > .12) this.land(hit);
    } else { q.on = false; q.climb *= Math.exp(-dt * 5); }
    q.surf = surf;
  }
  land(hit) {
    const air = this.air; this.air = 0; const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), v = this.vx * sn + this.vz * cs, lat = this.vx * cs - this.vz * sn, ang = Math.abs(Math.atan2(lat, Math.max(.1, v))) / D2R;
    if (hit > 1.5) this.sim.emit('land', this, hit);
    if (this.speed > 5) this.disturb(clamp((ang - 9) / 30, 0, 1.4) + (hit > 13 ? .25 : 0), Math.sign(lat));
  }
  solids(dt, v) {
    const W = this.sim.world, T = this.sim.t, sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), own = this.speed * dt;
    for (const [k, y, up] of [[HALF, this.f.y, 0], [0, (this.f.y + this.r.y) / 2, .2], [-HALF, this.r.y, 0]]) {
      const x = this.x + sn * k, z = this.z + cs * k;
      for (const o of W.near(x, z)) {
        const ex = x - o.x, ez = z - o.z, lx = ex * o.cos - ez * o.sin, lz = ex * o.sin + ez * o.cos, qx = clamp(lx, -o.hw, o.hw), qz = clamp(lz, -o.hl, o.hl), px = lx - qx, pz = lz - qz, d = Math.hypot(px, pz);
        if (d >= R || y > o.y + o.top + .01) continue;
        const rx = this.vx - o.vx, rz = this.vz - o.vz, sp = Math.hypot(rx, rz) || 1, dx1 = Math.max(own, sp * dt), lvz = (rx * o.sin + rz * o.cos) / sp, h0 = o.y + topAt(o, qz), h1 = o.y + topAt(o, clamp(qz + lvz * .35, -o.hl, o.hl));
        const allow = k === HALF ? KERB : Math.max(KERB, this.f.y - y + .2) + (k ? 0 : .3), bz = clamp(lz - lvz * dx1, -o.hl, o.hl), hb = o.y + topAt(o, d === 0 ? bz : qz);
        if (hb - y <= allow && h0 - hb <= dx1 + .02 && (h1 - Math.max(y, h0) <= KERB + .1 || h1 - y <= allow)) continue; // rideable from here
        let nx, nz, depth;
        if (d > 1e-6) { nx = px / d; nz = pz / d; depth = R - d; } else { const ax = o.hw - Math.abs(lx), az = o.hl - Math.abs(lz), lvx = rx * o.cos - rz * o.sin, was = Math.abs(lz - lvz * dx1 * 1.05) > o.hl, wasX = Math.abs(lx - lvx * dt * 1.05) > o.hw; if (was !== wasX ? wasX : ax < az) { nx = Math.sign(lx) || 1; nz = 0; depth = ax + R; } else { nx = 0; nz = Math.sign(lz) || 1; depth = az + R; } }
        const wx = nx * o.cos + nz * o.sin, wz = -nx * o.sin + nz * o.cos, vn = -(rx * wx + rz * wz);
        this.x += wx * depth; this.z += wz * depth;
        if (vn <= 0) continue;
        if (this.protect <= 0 && vn > T.crashSpeed) { if (o.moving) o.stun = 1.2; if (vn < T.crashSpeed * (1 + 1.1 * T.flips) && this.speed > 13 && T.flips > 0) this.flip(vn, wx, wz, Math.sign(wx * cs - wz * sn)); else this.fall(o.type, vn, [wx, 0, wz], o); return true; }
        this.vx += wx * vn * 1.05; this.vz += wz * vn * 1.05; if (vn > .6) { this.sim.emit('scrape', this, vn); this.disturb(.7 * vn / T.crashSpeed, Math.sign(wx * cs - wz * sn)); if (this.state !== 'ride') return true; }
        return false;
      }
    }
    return false;
  }
  toWorld(pose, out) {
    if (this.tum) { const m = this.tum, s = Math.sin(this.yaw), c = Math.cos(this.yaw), cp = Math.cos(m.pitch), sp = Math.sin(m.pitch), cl = Math.cos(m.roll), sl = Math.sin(m.roll); pose.forEach((p, i) => { const py = p[1] - .7, lx = p[0] * cl - py * sl, ly = p[0] * sl + py * cl, y = ly * cp + p[2] * sp, f = p[2] * cp - ly * sp; out[i * 3] = this.x + c * lx + s * f; out[i * 3 + 1] = m.y + y; out[i * 3 + 2] = this.z - s * lx + c * f; }); return out; }
    // bike-space points to world, using yaw, pitch and lean about the rear contact
    const sn = Math.sin(this.yaw), cs = Math.cos(this.yaw), bx = this.x - sn * HALF, bz = this.z - cs * HALF, by = this.r.y, pt = Math.asin(clamp((this.f.y - this.r.y) / WB, -.98, .98)), cp = Math.cos(pt), sp = Math.sin(pt), ln = this.lean + (1 - this.bal) * Math.sin(this.wobT) * .3, cl = Math.cos(ln), sl = Math.sin(ln);
    pose.forEach((p, i) => { const lx = p[0] * cl - p[1] * sl, ly = p[0] * sl + p[1] * cl, fz = p[2] + HALF, y = ly * cp + fz * sp, f = fz * cp - ly * sp; out[i * 3] = bx + cs * lx + sn * f; out[i * 3 + 1] = by + y; out[i * 3 + 2] = bz - sn * lx + cs * f; });
    return out;
  }
  // A hard clip throws bike and rider up together, turning. Come down the right way up and you ride on.
  flip(vn, wx, wz, side) {
    const L = this.sim.t.launch, up = (4.2 + vn * .42) * Math.max(.3, L), air = 2 * up / this.sim.t.gravity, r = this.sim.rand, turns = (r() < .6 ? 1 : r() < .5 ? .5 : 2) * (.86 + r() * .28), roll = r() < .6;
    this.vx += wx * vn * 1.25; this.vz += wz * vn * 1.25; const spin = turns * 6.2832 / air;
    this.tum = { y: (this.f.y + this.r.y) / 2 + .7, vy: up, roll: this.lean, pitch: 0, wr: roll ? -side * spin : side * -.15, wp: roll ? .12 : (r() < .6 ? 1 : -1) * spin, t: 0, turned: 0 };
    this.wheelie = false; this.w = 0; this.slide = 0; this.sim.emit('flip', this, vn + 8);
  }
  tumble(dt) {
    const m = this.tum, W = this.sim.world, T = this.sim.t; m.t += dt; m.vy -= T.gravity * dt; m.y += m.vy * dt; m.wr += this.input.steer * 3.2 * dt; m.roll += m.wr * dt; m.pitch += m.wp * dt; m.turned += Math.max(Math.abs(m.wr), Math.abs(m.wp)) * dt; this.steer *= Math.exp(-dt * 6);
    this.x += this.vx * dt; this.z += this.vz * dt; W.route.project(this.x, this.z, this.loc); this.protect = Math.max(0, this.protect - dt);
    const fl = W.floor(this.x, this.z, m.y + .1, this.f.loc);
    for (const o of W.near(this.x, this.z)) { const dx = this.x - o.x, dz = this.z - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; if (Math.abs(lx) < o.hw + .3 && Math.abs(lz) < o.hl + .3 && o.y + topAt(o, clamp(lz, -o.hl, o.hl)) > m.y + .1 && m.t > .15) { const px = o.hw - Math.abs(lx), pz = o.hl - Math.abs(lz), nx = px < pz ? Math.sign(lx) : 0, nz = px < pz ? 0 : Math.sign(lz), wx = nx * o.cos + nz * o.sin, wz = -nx * o.sin + nz * o.cos, vn = -((this.vx - o.vx) * wx + (this.vz - o.vz) * wz); if (vn > 1) { this.x += wx * .4; this.z += wz * .4; return this.fall(o.type, vn, [wx, 0, wz], o); } } }
    if (m.vy < 0 && m.y <= fl + .7) {
      const up = Math.cos(m.roll) * Math.cos(m.pitch), f = this.f, b = this.r; f.y = b.y = f.surf = b.surf = fl; f.vy = b.vy = 0; f.on = b.on = true; f.climb = b.climb = 0;
      if (up > .8) { this.lean = Math.atan2(Math.sin(m.roll), Math.cos(m.roll)); this.sim.emit('land', this, -m.vy + 4); this.tum = null; this.bal = Math.min(this.bal, .4); this.wob = Math.sign(this.lean); this.vx *= .93; this.vz *= .93; this.saves = (this.saves || 0) + 1; }
      else this.fall('tumble', 8, [0, 0, 0]);
    } else { this.f.y = this.r.y = m.y - .7; }
    if (this.loc.d < -this.loc.sea - 2 && m.y < .5 && this.tum) this.fall('sea', 3, [0, 0, 0]);
  }
  // The one way down. `impact` is how hard, n points away from what was hit.
  fall(cause, impact, n, obj) {
    if (this.state !== 'ride') return; const T = this.sim.t, dt = this.sim.dt, sp = this.speed, r = this.rand, L = T.launch, hit = n[0] || n[2];
    const tm = this.tum, ko = cause === 'knockout', pit = cause === 'pit', vy = tm ? Math.max(-3, tm.vy) : Math.max(0, (this.f.vy + this.r.vy) / 2), keep = hit ? .82 : ko ? 1 : .94;
    // Knockouts go high, solid hits go forward and up, and losing it by yourself stays low.
    const up = tm && !hit ? 2.2 * L : ko ? Math.sqrt(2 * T.gravity * T.knockout) * L : pit ? (4 + r() * 2.5) * L : vy + L * (hit ? Math.min(8.5, 1.8 + impact * .16) : 1.4 + sp * .02);
    const pts = this.toWorld(ko ? KNOCKED_POSE : RIDER_POSE, new Float64Array(39)), bk = this.toWorld(BIKE_POSE, new Float64Array(18)), fx = Math.sin(this.yaw), fz = Math.cos(this.yaw), lx = fz, lz = -fx, j = () => r() - .5;
    const back = cause === 'looped' ? .72 : 1, spin = (ko ? .9 : hit ? Math.min(9, 2 + impact * .11) : cause === 'looped' ? -4 : 1.5) * Math.min(1.6, L + .2), side = ko ? j() * 2 : pit ? Math.sign(this.kick || 1) * (4 + r() * 3) : tm ? clamp(tm.wr, -7, 7) : this.wob * 2 + this.lean * 2 + j() * 2;
    // Forward tumble is rotation about the left axis; add a little of everything else.
    this.body.launch(pts, [this.vx * keep * back + lx * j() * 3, up, this.vz * keep * back + lz * j() * 3], [lx * spin + fx * side + j(), j() * 5, lz * spin + fz * side + j()], dt);
    const vn = hit ? impact : 0, b = 1.2, F = T.bikeFly, kick = hit ? Math.min(11, 2.5 + impact * .15) * F : ko ? 3 : pit ? (6 + r() * 4) * F : (1 + r() * 1.5) * F;
    this.loose.launch(bk, [this.vx * .85 + n[0] * vn * b, Math.max(0, vy) + kick, this.vz * .85 + n[2] * vn * b], [lx * (hit ? 3 + kick * .7 : .5) + fx * side * 1.8, j() * 6, lz * (hit ? 3 + kick * .7 : .5) + fz * side * 1.8], dt);
    const sev = clamp((impact - 5) / 25, 0, 1); this.state = 'down'; this.wheelie = false; this.gas = false; this.w = 0; this.tum = null; this.slide = 0; this.body.mu = T.roadDrag; this.loose.mu = T.roadDrag * .85;
    const by = this.by && this.sim.time - this.by.t < 4 ? this.by : null; this.crash = { by, cause, impact, sev, t: 0, wait: T.crashTime, s: this.loc.s, d: this.loc.d, speed: sp, obj }; this.travel = Math.sin(this.yaw - this.sim.world.route.at(this.loc.s).yaw + Math.PI / 2) >= 0 ? 1 : -1; if (this.sim.finish) this.travel = 1;
    this.crashes = (this.crashes || 0) + 1; this.sim.log.push({ who: this, by: by?.r, how: by?.how, cause, t: this.sim.time }); this.swing = null; this.by = null;
    this.sim.emit('crash', this, impact);
  }
  down(dt) {
    const c = this.crash, T = this.sim.t; c.t += dt; this.body.step(this.sim.world, dt, T.gravity); this.loose.step(this.sim.world, dt, T.gravity);
    if (this.body.maxHit > 3) this.sim.emit('thud', this, this.body.maxHit); if (this.loose.maxHit > 3) this.sim.emit('clank', this, this.loose.maxHit);
    if (c.t >= c.wait - 1e-9) { const p = this.sim.respawnPoint(this); this.place(p.s, p.d, p.dir, p.v ?? 13); this.lastWait = c.t; this.sim.emit('respawn', this, 0); }
  }
  savePose(o) {
    o.state = this.state; o.x = this.x; o.z = this.z; o.yaw = this.yaw; o.lean = this.lean + (1 - this.bal) * Math.sin(this.wobT) * .3; o.fy = this.f.y; o.ry = this.r.y; o.steer = this.steer; o.slide = this.slide * Math.sign(this.steer) * this.sim.t.slide + this.kick; o.swing = this.swing ? { side: this.swing.side, kind: this.swing.kind, t: this.swing.t } : null; o.tum = this.tum ? { y: this.tum.y, roll: this.tum.roll, pitch: this.tum.pitch } : null;
    if (this.state !== 'ride') { (o.pts ??= new Float64Array(39)).set(this.body.p); (o.bike ??= new Float64Array(18)).set(this.loose.p); }
  }
}
export { WB };
