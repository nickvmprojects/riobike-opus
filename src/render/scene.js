import * as THREE from '../../vendor/three.module.min.js';
import { Geo, canvasTex } from './geo.js';
import { MODELS } from './models.js';
import { profileHeight, toGround } from '../sim/route.js';
const rnd = i => { const v = Math.sin(i * 127.1 + 11.7) * 43758.5453; return v - Math.floor(v); };
export const SKY = { top: '#2f86d8', low: '#cfe8f2', sun: new THREE.Vector3(.62, .55, .42).normalize() };
const PAINT = ['#f4f4f0', '#c9ced3', '#2f3338', '#d23b2f', '#2d62b8', '#f0efe8', '#7e858c', '#3d8f63', '#e8b33a', '#8c2f3a'], BUSES = ['#e9efe9', '#d8503a', '#3b7ed0', '#4aa564'], SHADE = ['#e8412f', '#ffcf2e', '#2f9be0', '#f27fb1', '#3fb56b', '#ffffff', '#ff8b2b'];
export function buildScene(world) {
  const scene = new THREE.Scene(), R = world.route, D = world.data, L = world.length; scene.background = new THREE.Color(SKY.low); scene.fog = new THREE.Fog(SKY.low, 700, 2600); const near = []; // things hidden when far along the road
  // --- light and sky
  scene.add(new THREE.HemisphereLight('#dff0ff', '#c9b48e', 1.75)); const sun = new THREE.DirectionalLight('#fff0cf', 2.6); sun.position.copy(SKY.sun).multiplyScalar(80); scene.add(sun, sun.target);
  const sky = new THREE.Mesh(new THREE.SphereGeometry(9500, 20, 10), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { a: { value: new THREE.Color(SKY.top) }, b: { value: new THREE.Color(SKY.low) }, s: { value: SKY.sun } },
    vertexShader: 'varying vec3 v;void main(){v=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 v;uniform vec3 a,b,s;void main(){vec3 n=normalize(v);float t=pow(clamp(n.y*1.7,0.,1.),.6);vec3 c=mix(b,a,t);float d=max(dot(n,s),0.);c+=vec3(1.,.85,.55)*(pow(d,900.)*2.+pow(d,18.)*.22);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' }));
  sky.renderOrder = -1; scene.add(sky);
  const lam = o => new THREE.MeshLambertMaterial(o), paint = lam({ vertexColors: true });
  // --- textures
  const speck = (x, w, h, base, cols, n) => { x.fillStyle = base; x.fillRect(0, 0, w, h); for (let i = 0; i < n; i++) { x.fillStyle = cols[i % cols.length]; x.fillRect(rnd(i) * w | 0, rnd(i + 999) * h | 0, 1 + rnd(i + 5) * 2, 1 + rnd(i + 7) * 2); } };
  const T = {
    road: canvasTex(128, 128, (x, w, h) => { speck(x, w, h, '#5d6066', ['#555860', '#666a70', '#585b61', '#6d7076'], 900); x.fillStyle = '#f3f1e6'; for (const u of [1 / 3, 2 / 3]) x.fillRect(u * w - 1, 0, 2, h * .36); x.fillRect(3, 0, 2, h); x.fillRect(w - 5, 0, 2, h); }),
    park: canvasTex(32, 64, (x, w, h) => { speck(x, w, h, '#6b6c6e', ['#626365', '#747577'], 120); x.fillStyle = '#e9e7dc'; x.fillRect(0, 0, w, 1); }),
    wave: canvasTex(128, 128, (x, w, h) => { x.fillStyle = '#f1ece0'; x.fillRect(0, 0, w, h); x.fillStyle = '#26262a'; for (let j = 0; j < h; j++) { const o = Math.sin(j / h * 6.2832) * 15; for (let k = -1; k < 3; k++) x.fillRect(Math.round(k * 64 + o), j, 32, 1); } x.globalAlpha = .1; for (let i = 0; i < 700; i++) { x.fillStyle = i % 2 ? '#fff' : '#000'; x.fillRect(rnd(i) * w | 0, rnd(i + 40) * h | 0, 2, 1); } }),
    stone: canvasTex(64, 64, (x, w, h) => { speck(x, w, h, '#d8d0bf', ['#cfc6b3', '#e2dccd', '#c5bba6'], 420); x.fillStyle = '#a89c88'; x.fillRect(0, 0, w, 3); x.fillRect(0, 0, 3, h); }),
    median: canvasTex(64, 64, (x, w, h) => { speck(x, w, h, '#ded6c6', ['#d2c9b6', '#e8e1d3'], 300); x.fillStyle = '#b5503c'; x.fillRect(0, 24, w, 16); x.fillStyle = '#3a3a3e'; x.beginPath(); x.moveTo(8, 32); x.lineTo(32, 10); x.lineTo(56, 32); x.lineTo(32, 54); x.fill(); x.fillStyle = '#ded6c6'; x.fillRect(26, 26, 12, 12); }),
    sand: canvasTex(64, 64, (x, w, h) => speck(x, w, h, '#efd9a5', ['#e6cd94', '#f6e4b8', '#dfc588'], 500)),
    sea: canvasTex(64, 64, (x, w, h) => { speck(x, w, h, '#1f8fb8', ['#2a9dc4', '#1a84ad', '#36aacd'], 160); x.fillStyle = '#7fd0e2'; for (let i = 0; i < 9; i++) x.fillRect(rnd(i) * w | 0, rnd(i + 60) * h | 0, 7, 1); }),
  };
  // --- the avenue: ribbons that follow the axis
  const rows = Math.round(L / D.step), ribbon = (cols, mat, uv, rec = true) => { // cols: avenue positions, or functions giving [d, y]
    const chunk = 80; for (let c = 0; c < rows; c += chunk) {
      const P = [], U = [], I = [], e = Math.min(rows, c + chunk), n = cols.length;
      for (let i = c; i <= e; i++) { const s = i * D.step, a = R.at(s), sea = D.sea[Math.min(i, D.sea.length - 1)]; for (const q of cols) { let u = q, y = null, d; if (typeof q === 'function') { [d, y] = q(sea, a.y, i, a.b); u = d; } else d = toGround(q, a.b); P.push(a.x + a.rx * d, y ?? profileHeight(d, a.y, sea, a.b), a.z + a.rz * d); U.push(...uv(u, s)); } }
      for (let i = 0; i < e - c; i++) for (let k = 0; k < n - 1; k++) { const p = i * n + k; I.push(p, p + 1, p + n, p + 1, p + n + 1, p + n); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = rec; m.userData = { s: (c + chunk / 2) * D.step, far: 2300 }; near.push(m); scene.add(m);
    } };
  const kerb = lam({ color: '#efece2' });
  const tar = lam({ map: T.road }); ribbon([2.15, 13.5], tar, (d, s) => [(d - 2.15) / 11.35, s / 12]); ribbon([-13.5, -2.15], tar, (d, s) => [(d + 13.5) / 11.35, s / 12]);
  ribbon([13.5, 16.5], lam({ map: T.park }), (d, s) => [(d - 13.5) / 3, s / 5.6]); ribbon([-2, 2], lam({ map: T.median }), (d, s) => [(d + 2) / 4, s / 4]);
  for (const k of [[-2.15, -2], [2, 2.15], [16.5, 16.65], [-13.65, -13.5]]) ribbon(k, kerb, () => [0, 0]);
  ribbon([-16.5, -13.65], lam({ color: '#c0563f' }), () => [0, 0]); ribbon([-30.5, -16.5], lam({ map: T.wave }), (d, s) => [(d + 30.5) / 7, s / 7]); ribbon([-31.1, -30.5], kerb, () => [0, 0]);
  ribbon([16.65, 46, 130], lam({ map: T.stone }), (d, s) => [d / 4, s / 4]);
  ribbon([q => [-q - 40, -3.2], q => [-q, 0], (q, h, i, b) => [-(q - toGround(-31.1, b)) / 2, null], -31.1], lam({ map: T.sand }), (d, s) => [d / 6, s / 6]);
  const foam = lam({ color: '#ffffff', transparent: true, opacity: .75 }); ribbon([(q, h, i) => [-q - 3 - rnd(i >> 1) * 2.5, .05], (q, h, i) => [-q + 2 + rnd(i + 50) * 2, .16]], foam, () => [0, 0], false);
  const surf = foam.clone(); surf.opacity = .5; ribbon([(q, h, i) => [-q - 21 - rnd(i >> 1) * 3, .06], (q, h, i) => [-q - 17 - rnd(i >> 2) * 3, .06]], surf, () => [0, 0], false);
  for (const w of world.wet) { const p = R.posU(w.s, w.d), m = new THREE.Mesh(new THREE.CircleGeometry(1, 12), WET); m.rotation.set(-Math.PI / 2, 0, p.yaw); m.scale.set(w.w, w.r, 1); m.position.set(p.x, p.y + .025, p.z); scene.add(m); }
  // zebra crossings at the real side streets
  { const P = [], I = []; for (const [s] of D.streets) for (const side of [1, -1]) for (let d = 2.6; d < 13; d += 1.2) { const c = [[s - 1.6, d], [s - 1.6, d + .6], [s + 1.6, d], [s + 1.6, d + .6]], b = P.length / 3; for (const [a, e] of c) { const p = R.posU(a, e * side); P.push(p.x, p.y + .02, p.z); } I.push(...(side > 0 ? [b, b + 1, b + 2, b + 1, b + 3, b + 2] : [b, b + 2, b + 1, b + 1, b + 2, b + 3])); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, lam({ color: '#f3f1e6', polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })); m.receiveShadow = true; scene.add(m); }
  // --- sea
  T.sea.repeat.set(1400, 1400); const sea = new THREE.Mesh(new THREE.PlaneGeometry(20000, 20000), lam({ map: T.sea })); sea.rotation.x = -Math.PI / 2; sea.position.y = 0; scene.add(sea);
  // --- buildings, one merged mesh per wall style
  const facade = v => canvasTex(64, 64, (x, w, h) => {
    x.fillStyle = '#ffffff'; x.fillRect(0, 0, w, h); const glass = ['#3d5668', '#4b6a7d', '#35495a'];
    if (v === 0) { x.fillStyle = glass[0]; x.fillRect(6, 14, 22, 30); x.fillStyle = glass[1]; x.fillRect(36, 14, 22, 30); x.fillStyle = '#c8c8c4'; x.fillRect(0, 46, w, 5); x.fillStyle = '#8fb0c0'; x.fillRect(8, 16, 6, 10); x.fillRect(38, 16, 6, 10); }
    if (v === 1) { x.fillStyle = '#9ba3a6'; x.fillRect(0, 8, w, 30); x.fillStyle = glass[2]; x.fillRect(4, 10, 56, 26); x.fillStyle = '#e9e9e4'; x.fillRect(0, 38, w, 16); x.fillStyle = '#7e8a90'; x.fillRect(30, 10, 3, 26); x.fillStyle = '#b4b4ae'; x.fillRect(0, 54, w, 3); }
    if (v === 2) { for (const u of [6, 25, 44]) { x.fillStyle = glass[1]; x.fillRect(u, 14, 13, 28); x.fillStyle = '#efefe9'; x.fillRect(u - 2, 43, 17, 3); x.fillStyle = '#d2d2cc'; x.fillRect(u - 2, 11, 17, 3); } }
  });
  const walls = [0, 1, 2].map(v => ({ v, P: [], N: [], U: [], C: [], m: lam({ map: facade(v), vertexColors: true }) })), pal = ['#fbf3e2', '#f3e3c7', '#e9ecec', '#f5d9c3', '#dfe8ea', '#fff8ec', '#efd6b4', '#e6ddd0'].map(c => new THREE.Color(c)), shops = ['#c8553d', '#2f6f8f', '#3f7f55', '#d99a2b', '#6b4a7f', '#444a52'];
  // Split along the road so that only the nearby part is drawn.
  const BLOCK = 800, blocks = Array.from({ length: Math.ceil(L / BLOCK) }, () => ({ walls: walls.map(() => ({ P: [], N: [], U: [], C: [] })), roof: new Geo() })), blockAt = s => blocks[Math.max(0, Math.min(blocks.length - 1, Math.floor(s / BLOCK)))];
  for (const b of world.buildings) {
    const kind = Math.floor(rnd(b.i) * 3), B = blockAt((b.s0 + b.s1) / 2), W = B.walls[kind], roof = B.roof, c = pal[Math.floor(rnd(b.i + 31) * pal.length)], n = Math.max(1, Math.round((b.s1 - b.s0) / 25)), sd = b.side;
    for (let k = 0; k < n; k++) {
      const s0 = b.s0 + (b.s1 - b.s0) * k / n, s1 = b.s0 + (b.s1 - b.s0) * (k + 1) / n, sm = (s0 + s1) / 2, y0 = R.at(b.s0).y - .4, y1 = y0 + b.h + .4, q = [[s0, b.f], [s1, b.f], [s1, b.k], [s0, b.k]].map(([s, d]) => R.pos(s, d * sd)), wide = d => (s1 - s0) * Math.max(.25, 1 - R.curve(sm) * d * sd);
      for (let e = 0; e < 4; e++) { if ((e === 1 && k < n - 1) || (e === 3 && k > 0) || e === 2) continue; const a = q[e], z = q[(e + 1) % 4], l = Math.hypot(z.x - a.x, z.z - a.z), nx = (z.z - a.z) / l * sd, nz = -(z.x - a.x) / l * sd, u = Math.max(1, Math.round(l / 4)), h = Math.max(1, Math.round(b.h / 3.1));
        const v = sd > 0 ? [[a, y0, 0, 0], [a, y1, 0, h], [z, y1, u, h], [a, y0, 0, 0], [z, y1, u, h], [z, y0, u, 0]] : [[a, y0, 0, 0], [z, y1, u, h], [a, y1, 0, h], [a, y0, 0, 0], [z, y0, u, 0], [z, y1, u, h]]; for (const [p, y, uu, vv] of v) { W.P.push(p.x, y, p.z); W.N.push(nx, 0, nz); W.U.push(uu, vv); W.C.push(c.r, c.g, c.b); } }
      const mid = (b.f + b.k) / 2, dp = b.k - b.f, m = R.pos(sm, mid * sd); roof.box(m.x, y1 + .1, m.z, dp + .8, .5, wide(mid) + .8, '#d5cfc4', 0, m.yaw); if (b.h > 20) roof.box(m.x, y1 + 1.6, m.z, Math.min(8, dp * .4), 3, Math.min(7, (s1 - s0) * .4), '#c5beb2', 0, m.yaw);
      if (b.f < 62) { const f = R.pos(sm, (b.f - .12) * sd); roof.box(f.x, f.y + 2, f.z, .3, 3.9, wide(b.f) - .4, '#3b4248', 0, f.yaw); const a = R.pos(sm, (b.f - 1.1) * sd); roof.box(a.x, a.y + 3.7, a.z, 2, .16, wide(b.f) * .86, shops[Math.floor(rnd(b.i + k * 7 + 3) * shops.length)], 0, a.yaw, .12 * sd); }
    }
  }
  blocks.forEach((B, i) => B.walls.forEach((W, v) => { if (!W.P.length) return; const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(W.P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(W.N, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(W.U, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(W.C, 3)); walls[v].m.side = THREE.DoubleSide; const m = new THREE.Mesh(g, walls[v].m); m.userData = { s: (i + .5) * BLOCK, far: 2400 }; near.push(m); scene.add(m); }));
  // side-street closures and avenue ends
  world.objects.forEach((o, i) => { const roof = blockAt(o.s).roof; if (o.type === 'hoarding') { const n = Math.max(1, Math.round(o.hl / 1.5)), end = o.hw > o.hl; if (end) for (let k = -2; k <= 2; k++) roof.box(o.x + o.cos * k * 2, o.y + 1.3, o.z - o.sin * k * 2, 1.98, 2.6, .5, k % 2 ? '#f4f1e8' : '#e4481f', 0, o.yaw); else for (let k = 0; k < n; k++) { const t = ((k + .5) / n - .5) * 2 * o.hl; roof.box(o.x + o.sin * t, o.y + 1.15, o.z + o.cos * t, .3, 2.3, 2 * o.hl / n - .06, (k + i) % 2 ? '#3f86b5' : '#e9e6db', 0, o.yaw); } } if (o.type === 'rock') roof.box(o.x, o.y + 1.2, o.z, 10.5, 4.6, 5, '#8b8378', .1, o.yaw + rnd(i) * .3, 0, .7); });
  blocks.forEach((B, i) => { const m = new THREE.Mesh(B.roof.build(), paint); m.receiveShadow = true; m.userData = { s: (i + .5) * BLOCK, far: 2400 }; near.push(m); scene.add(m); });
  // --- street name signs
  { const n = D.streets.length, tex = canvasTex(512, 2048, (x) => { D.streets.forEach(([, name], i) => { const u = (i % 2) * 256, v = (i >> 1) * 64; x.fillStyle = '#1d4f9e'; x.fillRect(u, v, 256, 64); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(u + 4, v + 4, 248, 56); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 30; do x.font = `bold ${f--}px sans-serif`; while (x.measureText(name).width > 232); x.fillText(name, u + 128, v + 33); }); }, false); tex.magFilter = THREE.LinearFilter;
    const P = [], U = [], posts = new Geo(); D.streets.forEach(([s], i) => { const p = R.posU(s - 6, 18.6), a = R.at(s - 6), y = p.y + 2.9, w = 1.3, u = (i % 2) / 2, v = 1 - ((i >> 1) + 1) / 32; posts.cyl(p.x, p.y + 1.7, p.z, .05, .05, 3.4, 5, '#8a9298');
      const c = (k, h) => [p.x + a.rx * k * w, y + h * .33, p.z + a.rz * k * w], f = Math.sin(p.yaw) * .03, g = Math.cos(p.yaw) * .03; for (const sg of [1, -1]) { const q = [[-sg, -1, u, v], [sg, -1, u + .5, v], [sg, 1, u + .5, v + 1 / 32], [-sg, 1, u, v + 1 / 32]]; for (const k of [0, 1, 2, 0, 2, 3]) { const e = c(q[k][0], q[k][1]); P.push(e[0] - f * sg, e[1], e[2] - g * sg); U.push(q[k][2], q[k][3]); } } });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); if (n) scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })), new THREE.Mesh(posts.build(), paint)); }
  // --- start and finish arches with a chequered line
  for (const [s, word] of [[world.startS + 24, 'LARGADA'], [world.finishS, 'CHEGADA']]) {
    const a = R.pos(s, 0), b = R.posU(s, 17.6), g = new Geo(), w = Math.hypot(b.x - a.x, b.z - a.z), m = [(a.x + b.x) / 2, (a.z + b.z) / 2]; for (const p of [a, b]) g.box(p.x, a.y + 3, p.z, .3, 6, .3, '#e4481f', 0, a.yaw); g.box(m[0], a.y + 6.2, m[1], w + .6, 1.7, .25, '#12344a', 0, a.yaw); scene.add(new THREE.Mesh(g.build(), paint));
    const tex = canvasTex(512, 64, x => { x.fillStyle = '#12344a'; x.fillRect(0, 0, 512, 64); for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) { x.fillStyle = (i + j) % 2 ? '#fff' : '#111'; x.fillRect(i * 16, j * 16, 16, 16); x.fillRect(416 + i * 16, j * 16, 16, 16); } x.fillStyle = '#ffcf2e'; x.font = 'italic 900 50px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(word, 256, 34); }, false);
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(w, 1.5), new THREE.MeshBasicMaterial({ map: tex })); sign.position.set(m[0] - Math.sin(a.yaw) * .16, a.y + 6.2, m[1] - Math.cos(a.yaw) * .16); sign.rotation.y = a.yaw + Math.PI; scene.add(sign);
    const q = new Geo(); for (let i = 0; i < 14; i++) for (let j = 0; j < 3; j++) if ((i + j) % 2) { const p = R.pos(s + j * .8, 2.6 + i * .8); q.add(new THREE.PlaneGeometry(.8, .8), '#ffffff', new THREE.Matrix4().makeRotationY(p.yaw).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).setPosition(p.x, p.y + .025, p.z)); } scene.add(new THREE.Mesh(q.build(), new THREE.MeshLambertMaterial({ vertexColors: true, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })));
  }
  // --- instanced objects in 400 m blocks
  const groups = new Map(); for (const o of world.objects) if (MODELS[o.type]) { const k = o.type + ':' + Math.floor(o.s / 400); (groups.get(k) || groups.set(k, []).get(k)).push(o); }
  const geos = {}, M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), POS = new THREE.Vector3(), COL = new THREE.Color(), blob = [];
  for (const [k, list] of groups) { const type = k.split(':')[0], g = geos[type] ??= MODELS[type](), m = new THREE.InstancedMesh(g, paint, list.length);
    list.forEach((o, i) => { m.setMatrixAt(i, M4.compose(POS.set(o.x, o.y, o.z), Q.setFromAxisAngle(UP, o.yaw), ONE)); const c = o.c ?? 0, pick = a => a[Math.floor(c * a.length) % a.length]; m.setColorAt(i, COL.set(type === 'taxi' ? '#ffd428' : type === 'car' || type === 'van' ? pick(PAINT) : type === 'bus' ? pick(BUSES) : type === 'umbrella' || type === 'kiosk' ? pick(SHADE) : '#ffffff')); if (/car|taxi|van|truck|bus/.test(type)) blob.push(o); });
    m.castShadow = type !== 'kiosk'; m.receiveShadow = false; m.computeBoundingSphere(); m.userData.far = { umbrella: 700, kiosk: 1300, palm: 1500, lamp: 1000 }[type] ?? 1000; m.userData.s = (+k.split(':')[1] + .5) * 400; near.push(m); scene.add(m); }
  { const g = new Geo(); for (const o of blob) g.add(new THREE.PlaneGeometry(o.hw * 2 + .5, o.hl * 2 + .4), '#000000', new THREE.Matrix4().makeRotationY(o.yaw).multiply(new THREE.Matrix4().makeRotationX(-Math.PI / 2)).setPosition(o.x, o.y + .03, o.z)); if (blob.length) scene.add(new THREE.Mesh(g.build(), new THREE.MeshBasicMaterial({ transparent: true, opacity: .38, color: 0, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1, depthWrite: false }))); }
  // --- hills from the elevation data, plus hand-built landmarks
  const far = new THREE.MeshLambertMaterial({ vertexColors: true, fog: false }); { const H = D.hills, P = [], C = [], I = [], c = new THREE.Color(), haze = new THREE.Color('#bcd8ea'); for (let j = 0; j < H.nz; j++) for (let i = 0; i < H.nx; i++) { const h = H.h[j * H.nx + i], jx = (rnd(i * 7 + j * 131) - .5) * 40; P.push(H.x0 + i * H.cell + jx, h, H.z0 - j * H.cell + jx); c.set(h < 4 ? '#c9c4b2' : h < 35 ? '#a9b38c' : h > 330 ? '#5d7f5a' : '#4f9150').offsetHSL(0, 0, (rnd(i + j * 57) - .5) * .06).lerp(haze, .28); C.push(c.r, c.g, c.b); }
    for (let j = 0; j < H.nz - 1; j++) for (let i = 0; i < H.nx - 1; i++) { const a = j * H.nx + i, q = [a, a + 1, a + H.nx, a + H.nx + 1]; if (q.every(k => H.h[k] < 0)) continue; I.push(q[0], q[1], q[2], q[1], q[3], q[2]); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I); const f = g.toNonIndexed(); f.computeVertexNormals(); scene.add(new THREE.Mesh(f, far));
    const lm = new Geo(), sl = D.peaks.find(p => /A..car/.test(p[0])), lathe = (x, z, pts, col) => { const L2 = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), 11); lm.add(L2, col, new THREE.Matrix4().makeTranslation(x, 0, z)); };
    if (sl) { lathe(sl[1], sl[2], [[330, -5], [265, 90], [215, 210], [165, 310], [95, 375], [0, 396]], '#8d8577'); lathe(sl[1] - 620, sl[2] + 130, [[330, -5], [230, 120], [150, 200], [0, 222]], '#5f8f58'); }
    const cx = -1439, cz = -2643; lathe(cx, cz, [[420, 330], [200, 560], [70, 690], [0, 706]], '#57805a'); lm.box(cx, 740, cz, 12, 70, 12, '#f3f1ea', 0, .9); lm.box(cx, 758, cz, 74, 10, 10, '#f3f1ea', 0, .9); lm.box(cx, 782, cz, 9, 12, 9, '#f3f1ea', 0, .9);
    scene.add(new THREE.Mesh(lm.build(), far)); }
  return { scene, sun, sky, paint, tick(t, focus, s) { for (const m of near) m.visible = Math.abs(m.userData.s - s) < m.userData.far + 200; T.sea.offset.set(t * .015, t * .01); foam.opacity = .6 + .25 * Math.sin(t * .9); sky.position.copy(focus); } };
}
const WET = new THREE.MeshLambertMaterial({ color: '#3b4a57', transparent: true, opacity: .62, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 });
