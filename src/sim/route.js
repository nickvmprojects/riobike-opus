// Road space: s = metres along the avenue axis, d = metres sideways (+ is right of travel, inland).
export class Route {
  constructor(data) {
    this.data = data; this.step = data.step; this.n = data.axis.length; this.length = data.length;
    const A = data.axis, n = this.n; this.x = new Float64Array(n); this.y = new Float64Array(n); this.z = new Float64Array(n);
    this.b = Float64Array.from(data.blend); this.k = new Float64Array(n); this.rx = new Float64Array(n); this.rz = new Float64Array(n);
    A.forEach((p, i) => { this.x[i] = p[0]; this.z[i] = p[1]; this.y[i] = p[2]; });
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz);
      this.rx[i] = -dz / l; this.rz[i] = dx / l;
    }
    for (let i = 3; i < n - 3; i++) { const h = j => Math.atan2(this.rx[j], this.rz[j]), t = h(i + 3) - h(i - 3); this.k[i] = -Math.atan2(Math.sin(t), Math.cos(t)) / (6 * this.step); }
  }
  curve(s) { return this.k[Math.max(0, Math.min(this.n - 1, Math.round(s / this.step)))]; } // 1/radius, + turns right
  at(s) { // axis position, right vector, height and heading
    const f = Math.min(Math.max(s / this.step, 0), this.n - 1.0001), i = f | 0, t = f - i, j = i + 1, m = (a) => a[i] + (a[j] - a[i]) * t;
    const rx = m(this.rx), rz = m(this.rz);
    return { x: m(this.x), y: m(this.y), z: m(this.z), b: m(this.b), rx, rz, yaw: Math.atan2(rz, -rx) };
  }
  pos(s, d) { const a = this.at(s); return { x: a.x + a.rx * d, z: a.z + a.rz * d, yaw: a.yaw, y: a.y }; }
  posU(s, u) { return this.pos(s, toGround(u, this.at(s).b)); }
  // Nearest road coordinates. `hint` is the last known index and keeps this cheap.
  project(x, z, out) {
    let i = out.i ?? -1; const X = this.x, Z = this.z, n = this.n;
    if (i < 0) { let b = 1e18; for (let k = 0; k < n; k += 4) { const e = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (e < b) { b = e; i = k; } } i = Math.min(i, n - 2); }
    const along = k => { const dx = X[k + 1] - X[k], dz = Z[k + 1] - Z[k]; return ((x - X[k]) * dx + (z - Z[k]) * dz) / (dx * dx + dz * dz); };
    let t = along(i);
    if (t < 0) while (t < 0 && i > 0) t = along(--i);
    else while (t > 1 && i < n - 2) { const u = along(i + 1); if (u < 0) break; t = u; i++; }
    t = Math.min(1, Math.max(0, t)); const rx = this.rx[i] + (this.rx[i + 1] - this.rx[i]) * t, rz = this.rz[i] + (this.rz[i + 1] - this.rz[i]) * t;
    const px = X[i] + (X[i + 1] - X[i]) * t, pz = Z[i] + (Z[i + 1] - Z[i]) * t;
    out.i = i; out.s = (i + t) * this.step; out.d = (x - px) * rx + (z - pz) * rz; out.h = this.y[i] + (this.y[i + 1] - this.y[i]) * t;
    out.b = this.b[i] + (this.b[i + 1] - this.b[i]) * t; out.u = toAvenue(out.d, out.b);
    out.sea = this.data.sea[i] + (this.data.sea[i + 1] - this.data.sea[i]) * t;
    return out;
  }
}
// Cross-section edges. The avenue narrows to a street between the beaches, so positions come in two
// sets. `u` is the avenue position (what a place *is*); `d` is where it lies on the ground.
export const AVENUE = [-31.1, -30.5, -16.5, -13.65, -13.5, -2.15, -2, 2, 2.15, 13.5, 16.5, 16.65];
const STREET = [-13.6, -13.3, -9.5, -7.15, -7, -.15, -.1, .1, .15, 7, 9, 9.15], N = AVENUE.length;
const HEIGHT = [-.5, .15, .15, .15, 0, 0, .15, .15, 0, 0, 0, .15];
const edge = (i, b) => AVENUE[i] + (STREET[i] - AVENUE[i]) * b;
const rise = (i, b) => i === 0 ? -.5 + .65 * b : i === 6 || i === 7 ? .15 * (1 - b) : HEIGHT[i];
export function toGround(u, b) { // u -> d
  if (u <= AVENUE[0]) return edge(0, b) + u - AVENUE[0]; if (u >= AVENUE[N - 1]) return edge(N - 1, b) + u - AVENUE[N - 1];
  for (let i = 1; i < N; i++) if (u <= AVENUE[i]) return edge(i - 1, b) + (edge(i, b) - edge(i - 1, b)) * (u - AVENUE[i - 1]) / (AVENUE[i] - AVENUE[i - 1]);
}
export function toAvenue(d, b) { // d -> u
  if (b <= 0) return d; if (d <= edge(0, b)) return AVENUE[0] + d - edge(0, b); if (d >= edge(N - 1, b)) return AVENUE[N - 1] + d - edge(N - 1, b);
  for (let i = 1; i < N; i++) { const e = edge(i, b); if (d <= e) { const a = edge(i - 1, b); return AVENUE[i - 1] + (AVENUE[i] - AVENUE[i - 1]) * (d - a) / (e - a); } }
}
export const LANES = [4.1, 7.8, 11.5]; // u, either side of the median
export const SURF = {
  asphalt: { grip: 1, speed: 1 }, stone: { grip: .92, speed: .95 },
  sand: { grip: .55, speed: .5 }, wet: { grip: .5, speed: 1 }, water: { grip: .4, speed: .2 },
};
export function profileHeight(d, h, sea, b = 0) { // absolute height
  const e0 = edge(0, b); if (d < e0) { const t = (e0 - d) / (sea + e0), top = h + rise(0, b); return t < 1 ? top * (1 - (b > .5 ? t * t * t : t)) : Math.max(-3, -(-d - sea) * .08); }
  for (let i = 1; i < N; i++) { const e = edge(i, b); if (d <= e) { const a = edge(i - 1, b), y = rise(i - 1, b); return h + y + (rise(i, b) - y) * (d - a) / (e - a); } }
  return h + .15;
}
export function surfaceAt(loc) {
  const u = loc.u; if (loc.d < -loc.sea) return SURF.water; if (u < -30.5) return loc.b > .5 ? SURF.stone : SURF.sand;
  return u < -16.5 || u > 16.5 || (Math.abs(u) < 2 && loc.b < .5) ? SURF.stone : SURF.asphalt;
}
