import * as THREE from '../../vendor/three.module.min.js';
import { MODELS } from './models.js';
const PAINT = ['#f4f4f0', '#c9ced3', '#2f3338', '#d23b2f', '#2d62b8', '#7e858c', '#3d8f63', '#e8b33a', '#8c2f3a'], CAP = 28;
// Moving vehicles: one instanced mesh per kind, plus one shared soft shadow.
export class TrafficView {
  constructor(scene, mat) {
    this.m = {}; for (const k of ['car', 'taxi', 'van', 'bus', 'truck']) { const m = this.m[k] = new THREE.InstancedMesh(MODELS[k](), mat, CAP); m.count = 0; m.castShadow = true; m.frustumCulled = false; m.setColorAt(0, new THREE.Color()); scene.add(m); }
    const g = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); this.sh = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: .4, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }), CAP); this.sh.frustumCulled = false; scene.add(this.sh);
    this.a = new THREE.Matrix4(); this.p = new THREE.Vector3(); this.q = new THREE.Quaternion(); this.s = new THREE.Vector3(1, 1, 1); this.up = new THREE.Vector3(0, 1, 0); this.c = new THREE.Color();
  }
  update(cars, t) {
    for (const k in this.m) this.m[k].count = 0; let n = 0;
    for (const o of cars) { const m = this.m[o.type]; if (!m || n >= CAP) continue; const d = Math.atan2(Math.sin(o.yaw - o.pyaw), Math.cos(o.yaw - o.pyaw)); this.p.set(o.px + (o.x - o.px) * t, o.py + (o.y - o.py) * t, o.pz + (o.z - o.pz) * t); this.q.setFromAxisAngle(this.up, o.pyaw + d * t); this.s.set(1, 1, 1);
      const i = m.count++; m.setMatrixAt(i, this.a.compose(this.p, this.q, this.s)); m.setColorAt(i, this.c.set(o.type === 'taxi' ? '#ffd428' : o.type === 'bus' ? ['#e9efe9', '#d8503a', '#3b7ed0'][o.id % 3] : o.type === 'truck' ? '#ffffff' : PAINT[o.id * 7 % PAINT.length])); this.p.y += .03; this.s.set(o.hw * 2 + .5, 1, o.hl * 2 + .4); this.sh.setMatrixAt(n++, this.a.compose(this.p, this.q, this.s)); }
    this.sh.count = n; this.sh.instanceMatrix.needsUpdate = true; for (const k in this.m) { this.m[k].instanceMatrix.needsUpdate = true; this.m[k].instanceColor.needsUpdate = true; }
  }
}
// Dark tyre marks left by slides and hard braking.
export class Skids {
  constructor(scene, n = 260) { this.n = n; this.i = 0; this.P = new Float32Array(n * 18); const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.P, 3)); this.g = g; const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: '#17171a', transparent: true, opacity: .55, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.frustumCulled = false; scene.add(m); this.last = null; }
  update(r, on) {
    if (!on) { this.last = null; return; } const yaw = r.yaw, x = r.x - Math.sin(yaw) * .72, z = r.z - Math.cos(yaw) * .72, y = r.r.y + .02, w = .08 + .09 * r.slide, c = Math.cos(yaw) * w, s = Math.sin(yaw) * w, now = [x + c, y, z - s, x - c, y, z + s];
    if (this.last && Math.hypot(this.last[0] - now[0], this.last[2] - now[2]) < 6) { const a = this.last, q = [...a.slice(0, 3), ...a.slice(3), ...now.slice(0, 3), ...a.slice(3), ...now.slice(3), ...now.slice(0, 3)]; this.P.set(q, this.i * 18); this.i = (this.i + 1) % this.n; this.g.attributes.position.needsUpdate = true; } this.last = now;
  }
}
