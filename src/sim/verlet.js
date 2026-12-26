// Points joined by sticks: used for the thrown rider and for the loose bike.
import { topAt } from './objects.js';
export class VerletBody {
  constructor(points, sticks, { radius = .12, bounce = .3, friction = .55 } = {}) {
    this.n = points.length; this.local = points; this.sticks = sticks.map(([i, j, min]) => [i, j, dist(points[i], points[j]) * (min || 1), !!min]);
    this.p = new Float64Array(this.n * 3); this.q = new Float64Array(this.n * 3); this.prev = new Float64Array(this.n * 3);
    this.r = radius; this.bounce = bounce; this.mu = friction; this.loc = {}; this.maxHit = 0;
  }
  // Start from world positions with a velocity plus spin (rad/s) about the centre.
  launch(world, v, w, dt) {
    const c = [0, 0, 0]; for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) c[k] += world[i * 3 + k] / this.n;
    for (let i = 0; i < this.n; i++) { const x = world[i * 3] - c[0], y = world[i * 3 + 1] - c[1], z = world[i * 3 + 2] - c[2];
      const u = [v[0] + w[1] * z - w[2] * y, v[1] + w[2] * x - w[0] * z, v[2] + w[0] * y - w[1] * x];
      for (let k = 0; k < 3; k++) { this.p[i * 3 + k] = this.prev[i * 3 + k] = world[i * 3 + k]; this.q[i * 3 + k] = world[i * 3 + k] - u[k] * dt; } }
    this.loc = {}; this.maxHit = 0;
  }
  center(out = [0, 0, 0], a = this.p) { out[0] = out[1] = out[2] = 0; for (let i = 0; i < this.n; i++) for (let k = 0; k < 3; k++) out[k] += a[i * 3 + k] / this.n; return out; }
  step(world, dt, G) {
    const { p, q, prev, n, r } = this; prev.set(p); this.maxHit = 0; const g = G * dt * dt, vmax = 85 * dt;
    for (let i = 0; i < n * 3; i++) { let v = p[i] - q[i]; if (v > vmax) v = vmax; else if (v < -vmax) v = -vmax; q[i] = p[i]; p[i] += v * .9995 - (i % 3 === 1 ? g : 0); }
    for (let it = 0; it < 5; it++) for (const [i, j, len, min] of this.sticks) {
      const a = i * 3, b = j * 3, dx = p[b] - p[a], dy = p[b + 1] - p[a + 1], dz = p[b + 2] - p[a + 2], d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6;
      if (min && d >= len) continue; const f = .5 * (d - len) / d;
      p[a] += dx * f; p[a + 1] += dy * f; p[a + 2] += dz * f; p[b] -= dx * f; p[b + 1] -= dy * f; p[b + 2] -= dz * f;
    }
    for (let i = 0; i < n; i++) {
      const a = i * 3; let y = world.ground(p[a], p[a + 2], this.loc);
      if (this.loc.d < -this.loc.sea) { // water: float and drag
        if (p[a + 1] < .05) { for (let k = 0; k < 3; k++) q[a + k] += (p[a + k] - q[a + k]) * .06; p[a + 1] += (0.05 - p[a + 1]) * .02; } y = Math.min(y, -1.2); }
      if (p[a + 1] < y + r) this.contact(a, 0, y + r - p[a + 1], 0, 1, dt, G);
      if (this.loc.s < 8 || this.loc.s > world.length - 8) { const at = world.route.at(this.loc.s), m = this.loc.s < 8 ? 1 : -1, over = m > 0 ? 8 - this.loc.s : this.loc.s - world.length + 8; this.contact(a, Math.sin(at.yaw) * m * over, 0, Math.cos(at.yaw) * m * over, over, dt, G); }
      for (const o of world.near(p[a], p[a + 2])) {
        const dx = p[a] - o.x, dz = p[a + 2] - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos, px = o.hw + r - Math.abs(lx), pz = o.hl + r - Math.abs(lz);
        if (px <= 0 || pz <= 0) continue; const top = o.y + topAt(o, lz) + r - p[a + 1]; if (top <= 0) continue;
        const was = o.y + topAt(o, lz) + r - q[a + 1];
        if (was < .12 || (top < px && top < pz)) this.contact(a, 0, top, 0, top, dt, G, o);
        else if (px < pz) { const m = Math.sign(lx) * px; this.contact(a, o.cos * m, 0, -o.sin * m, px, dt, G, o); }
        else { const m = Math.sign(lz) * pz; this.contact(a, o.sin * m, 0, o.cos * m, pz, dt, G, o); }
      }
    }
  }
  contact(a, cx, cy, cz, depth, dt, G, o) {
    const mx = o ? o.vx * dt : 0, mz = o ? o.vz * dt : 0;
    const { p, q } = this, up = depth === 1 && cx === 0 && cz === 0; if (up) depth = cy;
    if (depth <= 0) return; const nx = cx / depth, ny = cy / depth, nz = cz / depth;
    let vx = p[a] - q[a] - mx, vy = p[a + 1] - q[a + 1], vz = p[a + 2] - q[a + 2] - mz; const vn = vx * nx + vy * ny + vz * nz;
    p[a] += cx; p[a + 1] += cy; p[a + 2] += cz; if (vn > 0) { q[a] += cx; q[a + 1] += cy; q[a + 2] += cz; return; }
    const hit = -vn / dt; if (hit > this.maxHit) this.maxHit = hit;
    let tx = vx - vn * nx, ty = vy - vn * ny, tz = vz - vn * nz; const t = Math.sqrt(tx * tx + ty * ty + tz * tz), loss = this.mu * (G * dt * dt * Math.abs(ny) + -vn * .25), k = t > loss ? (t - loss) / t : 0;
    const b = hit > 1.2 ? this.bounce * -vn : 0; tx *= k; ty *= k; tz *= k;
    q[a] = p[a] - tx - nx * b - mx; q[a + 1] = p[a + 1] - ty - ny * b; q[a + 2] = p[a + 2] - tz - nz * b - mz;
  }
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// Joints in bike space: [left, up, forward]
export const J = { HEAD: 0, SL: 1, SR: 2, HL: 3, HR: 4, EL: 5, ER: 6, WL: 7, WR: 8, KL: 9, KR: 10, FL: 11, FR: 12 };
export const RIDER_POSE = [[0, 1.6, .2], [.2, 1.36, .06], [-.2, 1.36, .06], [.13, .88, -.3], [-.13, .88, -.3], [.38, 1.1, .2], [-.38, 1.1, .2], [.34, 1.02, .5], [-.34, 1.02, .5], [.22, .68, .14], [-.22, .68, .14], [.2, .32, -.2], [-.2, .32, -.2]];
export const KNOCKED_POSE = RIDER_POSE.map((p, i) => i === 5 || i === 6 ? [Math.sign(p[0]) * .46, 1.5, .02] : i === 7 || i === 8 ? [Math.sign(p[0]) * .68, 1.78, 0] : p); // arms flung out
export const RIDER_STICKS = [[1, 2], [3, 4], [1, 3], [2, 4], [1, 4], [2, 3], [0, 1], [0, 2], [0, 3, .8], [0, 4, .8], [1, 5], [5, 7], [2, 6], [6, 8], [3, 9], [9, 11], [4, 10], [10, 12], [9, 10, .5], [7, 1, .5], [8, 2, .5], [11, 3, .8], [12, 4, .8], [9, 1, .6], [10, 2, .6]];
export const BIKE_POSE = [[0, .32, .72], [0, .32, -.72], [.34, 1.02, .42], [-.34, 1.02, .42], [0, .95, -.75], [0, .25, 0]];
export const BIKE_STICKS = []; for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) BIKE_STICKS.push([i, j]);
