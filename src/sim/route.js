// Road space: s = metres along the avenue axis, d = metres sideways (+ is right of travel, inland).
export class Route {
  constructor(data) {
    this.data = data; this.step = data.step; this.n = data.axis.length; this.length = data.length;
    const A = data.axis, n = this.n; this.x = new Float64Array(n); this.y = new Float64Array(n); this.z = new Float64Array(n);
    this.rx = new Float64Array(n); this.rz = new Float64Array(n);
    A.forEach((p, i) => { this.x[i] = p[0]; this.z[i] = p[1]; this.y[i] = p[2]; });
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1), dx = this.x[b] - this.x[a], dz = this.z[b] - this.z[a], l = Math.hypot(dx, dz);
      this.rx[i] = -dz / l; this.rz[i] = dx / l;
    }
  }
  at(s) { // axis position, right vector, height and heading
    const f = Math.min(Math.max(s / this.step, 0), this.n - 1.0001), i = f | 0, t = f - i, j = i + 1, m = (a) => a[i] + (a[j] - a[i]) * t;
    const rx = m(this.rx), rz = m(this.rz);
    return { x: m(this.x), y: m(this.y), z: m(this.z), rx, rz, yaw: Math.atan2(rz, -rx) };
  }
  pos(s, d) { const a = this.at(s); return { x: a.x + a.rx * d, z: a.z + a.rz * d, yaw: a.yaw, y: a.y }; }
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
    out.sea = this.data.sea[i] + (this.data.sea[i + 1] - this.data.sea[i]) * t;
    return out;
  }
}
// Cross-section, shared by physics and drawing: [d, height above road]
export const EDGE = { median: 5, road: 17, park: 20, cycle: -20, promenade: -34, back: 46 };
export const PROFILE = [[-34.6, -0.5], [-34, 0.15], [-17.15, 0.15], [-17, 0], [-5.15, 0], [-5, 0.15], [5, 0.15], [5.15, 0], [20, 0], [20.15, 0.15], [160, 0.15]];
export const SURF = {
  asphalt: { grip: 1, speed: 1 }, stone: { grip: 0.92, speed: 0.95 }, grass: { grip: 0.75, speed: 0.8 },
  sand: { grip: 0.5, speed: 0.5 }, wet: { grip: 0.45, speed: 1 }, water: { grip: 0.4, speed: 0.2 },
};
export function profileHeight(d, h, sea) { // absolute height
  if (d < -34.6) { const t = (-d - 34.6) / (sea - 34.6); return t < 1 ? (h - 0.5) * (1 - t) : Math.max(-3, -(-d - sea) * 0.08); }
  for (let i = 1; i < PROFILE.length; i++) if (d <= PROFILE[i][0]) { const a = PROFILE[i - 1], b = PROFILE[i]; return h + a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]); }
  return h + 0.15;
}
export function surfaceAt(d, sea) {
  if (d < -sea) return SURF.water; if (d < -34) return SURF.sand;
  if (d < -20 || d > 20) return SURF.stone; if (Math.abs(d) < 5) return SURF.stone; return SURF.asphalt;
}
