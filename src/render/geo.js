import * as THREE from '../../vendor/three.module.min.js';
const C = new THREE.Color(), V = new THREE.Vector3(), N = new THREE.Matrix3();
// Collects simple shapes into one vertex-coloured geometry.
export class Geo {
  constructor() { this.p = []; this.n = []; this.c = []; }
  add(g, color, m) {
    g = g.index ? g.toNonIndexed() : g; if (m) { g.applyMatrix4(m); } g.computeVertexNormals(); C.set(color);
    const P = g.attributes.position, Q = g.attributes.normal; for (let i = 0; i < P.count; i++) { this.p.push(P.getX(i), P.getY(i), P.getZ(i)); this.n.push(Q.getX(i), Q.getY(i), Q.getZ(i)); this.c.push(C.r, C.g, C.b); }
    return this;
  }
  box(x, y, z, w, h, l, color, rx = 0, ry = 0, rz = 0, taper = 1) {
    const g = new THREE.BoxGeometry(w, h, l); if (taper !== 1) { const P = g.attributes.position; for (let i = 0; i < P.count; i++) if (P.getY(i) > 0) { P.setX(i, P.getX(i) * taper); P.setZ(i, P.getZ(i) * taper); } }
    return this.add(g, color, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z));
  }
  cyl(x, y, z, r0, r1, h, seg, color, rx = 0, ry = 0, rz = 0) { return this.add(new THREE.CylinderGeometry(r1, r0, h, seg), color, new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, rz, 'YXZ')).setPosition(x, y, z)); }
  disc(x, y, z, r, color, side) { return this.add(new THREE.CircleGeometry(r, 6), color, new THREE.Matrix4().makeRotationY(side * Math.PI / 2).setPosition(x, y, z)); }
  // Flat leaf, visible from both sides
  leaf(x, y, z, w, l, color, rx, ry) { const m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, ry, 0, 'YXZ')).setPosition(x, y, z); for (const k of [-1, 1]) this.add(new THREE.PlaneGeometry(w, l), color, m.clone().multiply(new THREE.Matrix4().makeRotationX(k * Math.PI / 2))); return this; }
  outline(prof, y0, w, color, x = 0) { // side outline [z, y] extruded across the width
    const s = new THREE.Shape(); s.moveTo(prof[0][0], y0); prof.forEach(p => s.lineTo(p[0], p[1])); s.lineTo(prof[prof.length - 1][0], y0);
    const g = new THREE.ExtrudeGeometry(s, { depth: w, bevelEnabled: false, steps: 1 }); return this.add(g, color, new THREE.Matrix4().set(0, 0, -1, x + w / 2, 0, 1, 0, 0, 1, 0, 0, 0, 0, 0, 0, 1));
  }
  build() { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(this.c, 3)); return g; }
}
export const canvasTex = (w, h, draw, rep = true) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; if (rep) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.NearestFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.anisotropy = 8; return t; };
