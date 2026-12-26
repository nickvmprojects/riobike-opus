import { topAt } from '../sim/objects.js';
import { wrap, clamp } from '../sim/util.js';
// Chase camera. It follows the rider's body, on or off the bike, and knows nothing about graphics.
export class ChaseCam {
  constructor() { this.x = this.y = this.z = 0; this.lx = this.ly = this.lz = 0; this.yaw = 0; this.dist = 5; this.fov = 66; this.h = 2; this.first = true; this.roll = 0; }
  snap(yaw) { this.yaw = yaw; this.first = true; }
  update(dt, f, speed, vx, vz, down, T, world, air = 0) {
    if (this.first) { this.fx = f.x; this.fy = f.y; this.fz = f.z; this.dist = T.camDist; }
    // Smooth height more than plan position so bumps do not shake the view.
    const k = down ? 1 - Math.exp(-dt * 14) : 1; this.fx += (f.x - this.fx) * k; this.fz += (f.z - this.fz) * k; this.fy += (f.y - this.fy) * (1 - Math.exp(-dt * (down ? 9 : 11)));
    if (f.yaw !== null) this.yaw = wrap(this.yaw + wrap(f.yaw - this.yaw) * (1 - Math.exp(-dt * 7))); else if (Math.hypot(vx, vz) > 6) this.yaw = wrap(this.yaw + wrap(Math.atan2(vx, vz) - this.yaw) * (1 - Math.exp(-dt * 1.2)));
    const q = clamp(speed / 40, 0, 1.3), want = T.camDist + (down ? .5 + q * .4 : q * 1.5), hWant = T.camHeight + (down ? .9 : -.15 * q), s = Math.sin(this.yaw), c = Math.cos(this.yaw); this.h += (hWant - this.h) * (1 - Math.exp(-dt * 3));
    let free = want; for (let i = 1; i <= 14; i++) { const t = i / 14, x = this.fx - s * want * t, z = this.fz - c * want * t, y = this.fy + this.h * t * .75; if (this.blocked(world, x, y, z)) { free = Math.max(1.3, want * (i - 1.6) / 14); break; } }
    this.dist += (free - this.dist) * (1 - Math.exp(-dt * (free < this.dist ? 22 : 2.5))); const r = this.dist / want;
    this.x = this.fx - s * this.dist; this.z = this.fz - c * this.dist; this.y = this.fy + this.h * (.75 * r) + (1 - r) * .5; const g = world.ground(this.x, this.z, this.loc ??= {}); this.y = Math.max(this.y, Math.max(g, 0) + .6);
    const a = down ? 0 : 5; this.lx = this.fx + s * a; this.ly = this.fy + (down ? .1 : .35); this.lz = this.fz + c * a; const fw = T.camFov + Math.min(1.1, q) * 14; this.fov += (fw - this.fov) * (1 - Math.exp(-dt * 4)); this.first = false;
  }
  blocked(world, x, y, z) { for (const o of world.near(x, z)) { if (o.hw < .3 && o.hl < .3) continue; const dx = x - o.x, dz = z - o.z, lx = dx * o.cos - dz * o.sin, lz = dx * o.sin + dz * o.cos; if (Math.abs(lx) < o.hw + .35 && Math.abs(lz) < o.hl + .35 && y < o.y + topAt(o, lz) + .3) return true; } return false; }
}
