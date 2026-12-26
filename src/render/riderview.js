import * as THREE from '../../vendor/three.module.min.js';
import { Geo } from './geo.js';
import { bikeGeo, forkGeo, wheelGeo } from './models.js';
import { J, RIDER_POSE } from '../sim/verlet.js';
import { WB } from '../sim/rider.js';
const A = new THREE.Vector3(), B = new THREE.Vector3(), X = new THREE.Vector3(), Y = new THREE.Vector3(), Z = new THREE.Vector3(), M = new THREE.Matrix4();
// Arm or leg thrown out to one side (+1 is left)
const SWINGS = { punch: [[5, [.56, 1.28, .08]], [7, [.98, 1.34, .02]]], kick: [[9, [.5, .8, 0]], [11, [1.02, .74, -.05]]] };
const swung = w => { const P = RIDER_POSE.slice(), k = Math.sin(Math.PI * Math.min(1, w.t / .42)) ** .6; for (const [j, to] of SWINGS[w.kind]) { const i = w.side > 0 ? j : j + 1, a = RIDER_POSE[i]; P[i] = [a[0] + (to[0] * w.side - a[0]) * k, a[1] + (to[1] - a[1]) * k, a[2] + (to[2] - a[2]) * k]; } return P; };
// Draws one rider and bike. The body is always drawn from the 13 joints, riding or falling.
export class RiderView {
  constructor(scene, look = { suit: '#1f6fd0', trim: '#ffd21f', skin: '#a9673f', helmet: '#f5f5f0', paint: '#e3271f' }) {
    this.mat = new THREE.MeshLambertMaterial({ vertexColors: true }); this.bike = new THREE.Group(); const mk = (g, p) => { const m = new THREE.Mesh(g, this.mat); m.castShadow = true; p.add(m); return m; };
    mk(bikeGeo(look.paint, look.trim), this.bike); this.fork = new THREE.Group(); this.fork.position.set(0, .32, WB); this.bike.add(this.fork); mk(forkGeo(look.paint), this.fork);
    this.fw = mk(wheelGeo(), this.fork); this.rw = mk(wheelGeo(), this.bike); this.rw.position.y = .32; scene.add(this.bike); this.joints = new Float64Array(39); this.spin = 0;
    const limb = (w, col, end, ec) => { const g = new Geo(); g.box(0, 0, .5, w, w, 1, col); if (end) g.box(0, 0, 1, w * 1.25, w * 1.25, end, ec); return g.build(); }; const jeans = '#2b3550';
    const torso = new Geo(); torso.box(0, .25, 0, .4, .56, .25, look.suit, 0, 0, 0, 1.15); torso.box(0, .3, -.135, .2, .3, .03, look.trim); torso.box(0, -.04, 0, .34, .16, .24, jeans);
    const head = new Geo(); head.add(new THREE.SphereGeometry(.185, 8, 6), look.helmet, new THREE.Matrix4().makeScale(.9, 1, 1.05).setPosition(0, .03, 0)); head.box(0, .05, .13, .27, .11, .12, '#20262e'); head.box(0, -.08, .13, .18, .1, .12, look.helmet); head.box(0, .2, -.02, .05, .05, .26, look.trim);
    this.parts = [mk(torso.build(), scene), mk(head.build(), scene)]; this.limbs = [[J.SL, J.EL, .13, look.suit], [J.SR, J.ER, .13, look.suit], [J.EL, J.WL, .11, look.skin, .3, '#222'], [J.ER, J.WR, .11, look.skin, .3, '#222'], [J.HL, J.KL, .17, jeans], [J.HR, J.KR, .17, jeans], [J.KL, J.FL, .13, jeans, .3, '#e9e9e4'], [J.KR, J.FR, .13, jeans, .3, '#e9e9e4']].map(([a, b, w, c, e, ec]) => ({ a, b, m: mk(limb(w, c, e, ec), scene) }));
    for (const m of [...this.parts, ...this.limbs.map(l => l.m)]) { m.matrixAutoUpdate = false; m.frustumCulled = false; }
  }
  show(on, shadow = true) { if (this.on === on && this.sh === shadow) return; this.on = on; this.sh = shadow; this.bike.visible = on; this.bike.traverse(m => { if (m.isMesh) m.castShadow = shadow; }); for (const m of [...this.parts, ...this.limbs.map(l => l.m)]) { m.visible = on; m.castShadow = shadow; } }
  v(i, o) { return o.set(this.joints[i * 3], this.joints[i * 3 + 1], this.joints[i * 3 + 2]); }
  update(p, q, t, speed, dt) { // p previous pose, q current pose, t blend
    const same = p.state === q.state, mix = (a, b) => same ? a + (b - a) * t : b, K = this.joints;
    this.spin += speed * dt / .32; this.fw.rotation.x = this.rw.rotation.x = this.spin;
    if (q.state === 'ride') {
      const d = Math.atan2(Math.sin(q.yaw - p.yaw), Math.cos(q.yaw - p.yaw)), yaw = same ? p.yaw + d * t : q.yaw, x = mix(p.x, q.x), z = mix(p.z, q.z), ry = mix(p.ry, q.ry), fy = mix(p.fy, q.fy), lean = mix(p.lean, q.lean), steer = mix(p.steer, q.steer), pitch = Math.asin(Math.max(-.98, Math.min(.98, (fy - ry) / WB)));
      const s = Math.sin(yaw), c = Math.cos(yaw), b = this.bike; b.position.set(x - s * WB / 2, ry, z - c * WB / 2); b.rotation.set(-pitch, yaw, lean, 'YXZ'); this.fork.rotation.y = -steer * .22;
      const slip = mix(p.slide || 0, q.slide || 0); if (slip) { b.rotation.y = yaw - slip * .62; this.fork.rotation.y = slip * .45; }
      if (q.tum) { const u = p.tum || q.tum, m = q.tum, cy = u.y + (m.y - u.y) * t; b.rotation.set(-(u.pitch + (m.pitch - u.pitch) * t), yaw, u.roll + (m.roll - u.roll) * t, 'YXZ'); b.position.set(x, cy, z).sub(A.set(0, .7, WB / 2).applyEuler(b.rotation)); }
      b.updateMatrixWorld();
      this.focus = { x, y: (ry + fy) / 2 + 1.15, z, yaw };
      const hang = lean * .32; (q.swing ? swung(q.swing) : RIDER_POSE).forEach((o, i) => { const up = Math.max(0, o[1] - .6), k = i > 8 ? 0 : 1; A.set(o[0] - hang * up * k * .7, o[1] - Math.abs(hang) * up * .15 * k, o[2] + WB / 2 + (i < 3 && !q.tum ? pitch * .22 : 0)).applyMatrix4(b.matrixWorld); K[i * 3] = A.x; K[i * 3 + 1] = A.y; K[i * 3 + 2] = A.z; });
    } else {
      for (let i = 0; i < 39; i++) K[i] = p.pts && same ? p.pts[i] + (q.pts[i] - p.pts[i]) * t : q.pts[i];
      const k = this.bk ??= new Float64Array(18); for (let i = 0; i < 18; i++) k[i] = p.bike && same ? p.bike[i] + (q.bike[i] - p.bike[i]) * t : q.bike[i];
      Z.set(k[0] - k[3], k[1] - k[4], k[2] - k[5]).normalize(); X.set(k[6] - k[9], k[7] - k[10], k[8] - k[11]).normalize(); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z); M.makeBasis(X, Y, Z); this.bike.quaternion.setFromRotationMatrix(M); this.bike.position.set(k[3], k[4], k[5]).addScaledVector(Y, -.32); this.fork.rotation.y = .5;
      let x = 0, y = 0, z = 0; for (let i = 0; i < 13; i++) { x += K[i * 3] / 13; y += K[i * 3 + 1] / 13; z += K[i * 3 + 2] / 13; } this.focus = { x, y: y + .25, z, yaw: null };
    }
    // torso from hips to shoulders, head above it
    const put = (m, x, y, z, o, l = 1) => { M.makeBasis(x, y, z); if (l !== 1) M.scale(A.set(1, 1, l)); M.setPosition(o); m.matrix.copy(M); m.matrixWorldNeedsUpdate = true; };
    const sl = this.v(J.SL, new THREE.Vector3()), sr = this.v(J.SR, new THREE.Vector3()), hl = this.v(J.HL, new THREE.Vector3()), hr = this.v(J.HR, new THREE.Vector3()), hip = hl.clone().add(hr).multiplyScalar(.5), sh = sl.clone().add(sr).multiplyScalar(.5);
    Y.subVectors(sh, hip).normalize(); X.subVectors(sl, sr).normalize(); Z.crossVectors(X, Y).normalize(); X.crossVectors(Y, Z); put(this.parts[0], X, Y, Z, hip);
    const hd = this.v(J.HEAD, new THREE.Vector3()), f = Z.clone(); Y.subVectors(hd, sh).normalize(); if (q.state === 'ride') Y.set(0, 1, 0).applyQuaternion(this.bike.quaternion); Z.copy(f).addScaledVector(Y, -f.dot(Y)).normalize(); X.crossVectors(Y, Z); put(this.parts[1], X, Y, Z, hd);
    for (const l of this.limbs) { this.v(l.a, B); const a = B.clone(); this.v(l.b, B); Z.subVectors(B, a); const n = Z.length() || 1; Z.divideScalar(n); X.set(Math.abs(Z.y) > .95 ? 1 : 0, Math.abs(Z.y) > .95 ? 0 : 1, 0); Y.crossVectors(Z, X).normalize(); X.crossVectors(Y, Z); put(l.m, X, Y, Z, a, n); }
  }
}
