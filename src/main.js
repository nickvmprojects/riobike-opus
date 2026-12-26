import * as THREE from '../vendor/three.module.min.js';
import { VERSION } from './version.js';
import { World } from './sim/world.js';
import { Sim, DT } from './sim/sim.js';
import { TUNING_DEF, defaultTuning } from './sim/tuning.js';
import { buildScene, SKY } from './render/scene.js';
import { RiderView } from './render/riderview.js';
import { TrafficView, Skids } from './render/trafficview.js';
import { CAST } from './sim/rivals.js';
import { ChaseCam } from './render/camera.js';
import { TouchInput } from './input.js';
import { Audio } from './audio.js';
import { load, save } from './store.js';
const $ = s => document.querySelector(s), show = (s, v) => { $(s).hidden = !v; };
const TKEY = 'tuning.' + VERSION, tuning = { ...defaultTuning(), ...load(TKEY, {}) };
let others = [], cars, skids, mode = 'title', world, sim, me, view, cam = new ChaseCam(), stage, acc = 0, last = 0, t = 0, fade = 0;
const audio = new Audio(); audio.vol = load('vol', .7); $('#version').textContent = VERSION;
const input = new TouchInput(document, { gas: () => me?.toggleGas(), wheelie: () => me?.toggleWheelie(), hit: () => me && sim.attack(me) }); input.sens = load('sens', 1);
// --- drawing
// Auto starts light. "Sharper" adds smooth edges, and `safe` stays on after the graphics system has stopped once.
let safe = load('safe', false), lost = false, lostCount = 0, dirty = true, lastError = '';
const renderer = new THREE.WebGLRenderer({ canvas: $('#view'), antialias: load('gfx', 'auto') === 'high' && !safe }); renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap;
const camera = new THREE.PerspectiveCamera(66, 2, .4, 12000); let ratio = 1;
const gfx = () => { const g = load('gfx', 'auto'), d = window.devicePixelRatio || 1; ratio = safe || g === 'low' ? 1 : g === 'high' ? Math.min(d, 2.5) : Math.min(d, 1.5); if (stage) stage.sun.castShadow = g !== 'low' && !safe; dirty = true; };
// Resizing wipes the canvas, so it only ever happens immediately before drawing.
let vw = 0, vh = 0, shift = 0; const fit = () => { const c = renderer.domElement, w = c.clientWidth, h = c.clientHeight; if (!w || !h || (!dirty && w === vw && h === vh)) return; dirty = false; vw = w; vh = h; shift = -1; renderer.setPixelRatio(ratio); renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix(); };
// --- trouble: say what happened, recover when possible
let gpu = '', why = ''; try { const g = renderer.getContext(), x = g.getExtension('WEBGL_debug_renderer_info'); gpu = x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; } catch {}
const info = () => { return `graphics: ${gpu || 'unknown'}, stopped ${lostCount}x (${load('losses', 0)} in total)${why && ' ' + why}, safe ${safe}, canvas ${renderer.domElement.width}x${renderer.domElement.height}, screen ${innerWidth}x${innerHeight} @${devicePixelRatio}${lastError ? '\nerror: ' + lastError : ''}`; };
const trouble = t => { $('#trouble p').textContent = t; $('#trouble small').textContent = `${VERSION} ${info()}`; show('#trouble', true); }; $('#reload').onclick = () => location.reload();
const fail = e => { const s = String(e?.stack || e).slice(0, 300); if (s === lastError) return; lastError = s; console.error(e); trouble('Something broke. Please send me a screenshot of this.'); };
addEventListener('error', e => fail(e.error || e.message)); addEventListener('unhandledrejection', e => fail(e.reason));
$('#view').addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; lostCount++; why = e.statusMessage || ''; save('losses', load('losses', 0) + 1); safe = true; save('safe', true); if (mode === 'ride') go('paused'); setTimeout(() => { if (lost) trouble('The phone stopped the graphics. Reload to continue in lighter graphics.'); }, 2500); });
$('#view').addEventListener('webglcontextrestored', () => { lost = false; gfx(); show('#trouble', false); });
// --- screens
const go = m => { mode = m; show('#title', m === 'title'); show('#paused', m === 'paused'); show('#settings', m === 'settings'); show('#credits', m === 'credits'); show('#results', m === 'results'); show('#hud', m === 'ride'); input.release(); if (m === 'ride' || m === 'results') audio.resume(); else audio.pause(); };
const full = async () => { if (load('losses', 0) >= 2) return; /* fullscreen may be the trigger, so stop asking */ try { if (!document.fullscreenElement) await document.documentElement.requestFullscreen({ navigationUI: 'hide' }); } catch { /* not offered here */ } };
let ended = 0; const restart = () => { sim.race(tuning.rivals); ended = 0; while (others.length < sim.riders.length - 1) others.push(new RiderView(stage.scene, CAST[others.length].look)); cam.snap(me.yaw); sim.events.length = 0; };
$('#ride').onclick = () => { audio.start(); full(); restart(); go('ride'); }; $('#resume').onclick = () => { full(); go('ride'); }; $('#turn').onclick = () => { restart(); go('ride'); }; $('#again').onclick = () => { full(); restart(); go('ride'); }; $('#rTitle').onclick = () => { restart(); go('title'); }; $('#quit').onclick = () => { restart(); go('title'); };
$('#pause').onclick = () => go('paused'); $('#toSettings').onclick = () => go('settings'); $('#toCredits').onclick = () => go('credits'); document.querySelectorAll('.back').forEach(b => b.onclick = () => go('title'));
document.addEventListener('visibilitychange', () => { if (document.hidden && mode === 'ride') go('paused'); }); for (const e of ['contextmenu', 'selectstart', 'gesturestart', 'dblclick']) document.addEventListener(e, x => x.preventDefault());
const bind = (id, key, d, fn) => { const e = $(id); e.value = load(key, d); e.addEventListener('input', () => { const v = e.type === 'range' ? +e.value : e.value; save(key, v); fn(v); }); };
bind('#sens', 'sens', 1, v => input.sens = v); bind('#vol', 'vol', .7, v => audio.volume = v); bind('#gfx', 'gfx', 'auto', () => { safe = false; save('safe', false); save('losses', 0); gfx(); });
// --- hidden tuning panel: tap the version 5 times, tap the speed 3 times, or use the pause menu
const taps = (el, n, fn) => { let c = 0, at = 0; el.addEventListener('click', e => { c = e.timeStamp - at < 1000 ? c + 1 : 1; at = e.timeStamp; if (c >= n) { c = 0; fn(); } }); };
const panel = () => { show('#tuning', true); drawSliders(); }; taps($('#version'), 5, panel); taps($('#speed'), 3, panel); $('#pTuning').onclick = () => { panel(); go('ride'); }; $('#tClose').onclick = () => show('#tuning', false);
function drawSliders() { const box = $('#sliders'), y = box.scrollTop; box.textContent = ''; let g; for (const [k, [d, a, b, st, name, group]] of Object.entries(TUNING_DEF)) { if (group !== g) { const h = document.createElement('h3'); h.textContent = g = group; box.append(h); } const l = document.createElement('label'), i = document.createElement('input'), o = document.createElement('output'); i.type = 'range'; i.min = a; i.max = b; i.step = st; i.value = tuning[k]; const put = () => { o.textContent = +(+tuning[k]).toFixed(2); o.style.color = tuning[k] === d ? '' : '#ffcf2e'; }; put(); i.oninput = () => { tuning[k] = +i.value; put(); save(TKEY, tuning); }; l.append(name, i, o); box.append(l); } box.scrollTop = y; }
// Try the crashes without needing a rival
$('#tKO').onclick = () => { if (mode === 'ride' && me.state === 'ride') { me.protect = 0; me.fall('knockout', 4, [0, 0, 0]); } };
$('#tFlip').onclick = () => { if (mode === 'ride' && me.state === 'ride' && !me.tum) { const k = Math.random() < .5 ? 1 : -1; me.protect = 0; me.flip(7 + Math.random() * 4, Math.cos(me.yaw) * k, -Math.sin(me.yaw) * k, k); } };
$('#tHit').onclick = () => { if (mode === 'ride') me.disturb(.3, Math.random() < .5 ? 1 : -1, true); };
$('#tReset').onclick = () => { Object.assign(tuning, defaultTuning()); save(TKEY, tuning); drawSliders(); };
$('#tCopy').onclick = async () => { const s = `Motoputo ${VERSION} tuning\n` + Object.entries(tuning).map(([k, v]) => `${k}: ${v}${v === TUNING_DEF[k]?.[0] ? '' : ' (changed)'}`).join('\n') + `\nsensitivity: ${input.sens}\nfps: ${Math.round(fps)}\n${info()}`; let ok = false; try { await navigator.clipboard.writeText(s); ok = true; } catch { const a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); try { ok = document.execCommand('copy'); } catch {} a.remove(); } $('#tCopy').textContent = ok ? 'Copied' : 'Copy failed'; setTimeout(() => $('#tCopy').textContent = 'Copy settings', 1500); };
// --- one frame
const L3 = new THREE.Vector3(); let fps = 60, slow = 0, hudV = -1, hudK = '';
let tick = 0;
// Who finished where, and who put whom on the ground
const clock = s => `${Math.floor(s / 60)}:${(s % 60).toFixed(1).padStart(4, '0')}`, HOW = { punch: 'punched', kick: 'kicked', pit: 'spun', shove: 'shoved', ram: 'rammed' }, INTO = { car: 'a car', taxi: 'a taxi', van: 'a van', bus: 'a bus', truck: 'a truck', palm: 'a palm tree', building: 'a building', kiosk: 'a kiosk', rubble: 'rubble', barrier: 'a barrier', lamp: 'a lamp post', sea: 'the sea' };
function drawResults() {
  const st = sim.standing || sim.riders, n = st.indexOf(me) + 1; $('#results h2').textContent = n === 1 ? 'You won!' : `You finished ${n}${['th', 'st', 'nd', 'rd'][n < 4 ? n : 0]}`;
  const li = (t, u) => { const e = document.createElement('li'); e.append(...(u === undefined ? [t] : [t, Object.assign(document.createElement('span'), { textContent: u })])); return e; };
  $('#results ol').replaceChildren(...st.map((r, i) => { const e = li(`${i + 1}. ${r.name}`, r.done ? clock(r.done) : 'riding'); if (r === me) e.className = 'me'; return e; }));
  const mine = sim.log.filter(l => l.by && (l.by === me || l.who === me)).slice(-5); $('#results ul').replaceChildren(...mine.map(l => li(`${l.by.name} ${HOW[l.how] || 'hit'} ${l.who === me ? 'you' : l.who.name}${INTO[l.cause] ? ' into ' + INTO[l.cause] : ''}`)));
}
export function advance(dt) { // simulation, separate from drawing
  acc = Math.min(acc + dt, .1); while (acc >= DT) { me.input.steer = input.steer; me.input.brake = input.brake; if (me.done) { me.input.steer = 0; me.input.brake = true; } const was = me.state; sim.step(); acc -= DT; if (was === 'down' && me.state === 'ride') { cam.snap(me.yaw); fade = 1; } }
  for (const e of sim.events) { const r = sim.riders[e.id], q = r === me ? 1 : 1 - Math.hypot(r.x - me.x, r.z - me.z) / 60; if (q > 0) audio.event({ ...e, power: e.power * q, type: e.type }); } sim.events.length = 0; audio.update(me, tuning.topSpeed / 3.6); let nr = null, nd = 99; for (const r of sim.riders) if (r !== me && r.state === 'ride') { const d = Math.hypot(r.x - me.x, r.z - me.z); if (d < nd) { nd = d; nr = r; } } audio.rival(nd, nr?.speed || 0);
  if (me.done) { ended += dt; if (mode === 'ride' && ended > 2.2) { go('results'); drawResults(); } else if (mode === 'results' && (tick = (tick + 1) % 40) === 0) drawResults(); }
  const c = me.crash; if (c && c.wait - c.t < .12) fade = 1 - Math.max(0, c.wait - c.t) / .12; else fade = Math.max(0, fade - dt * 5);
}
export function draw(dt) {
  t += dt; const down = me.state !== 'ride', p = me.body.p, q = me.body.q; let vx = me.vx, vz = me.vz; if (down) { vx = (p[9] - q[9]) / DT; vz = (p[11] - q[11]) / DT; } const sp = Math.hypot(vx, vz);
  view.update(me.prevPose, me.pose, acc / DT, me.speed * (down ? .3 : 1), dt);
  others.forEach((w, i) => { const r = sim.riders[i + 1]; if (!r) return w.show(false); const dx = r.x - me.x, dz = r.z - me.z, far = Math.hypot(dx, dz), on = far < 480; w.show(on, far < 26); if (on) w.update(r.prevPose, r.pose, acc / DT, r.speed * (r.state === 'ride' ? 1 : .3), dt); });
  cars.update(sim.traffic.cars, acc / DT); skids.update(me, !down && !me.tum && me.r.on && (me.slide > .25 || (me.input.brake && me.speed > 12)));
  if (mode === 'title' || mode === 'settings' || mode === 'credits') { const f = view.focus, a = me.yaw + 2.5 + Math.sin(t * .15) * .35; camera.position.set(f.x + Math.sin(a) * 4.2, f.y + .35, f.z + Math.cos(a) * 4.2); const s = Math.cos(a) * 1.5, z = -Math.sin(a) * 1.5; camera.lookAt(f.x - s, f.y + .15, f.z - z); camera.fov = 55; camera.updateProjectionMatrix(); }
  else { if (dt > 0) cam.update(dt, view.focus, sp, vx, vz, down, tuning, world); camera.position.set(cam.x, cam.y, cam.z); camera.lookAt(cam.lx, cam.ly, cam.lz); { camera.fov = cam.fov; camera.updateProjectionMatrix(); } }
  // Upright phones see a narrow slice, so widen the view until the lanes beside you fit.
  if (vh > vw) { const f = 2 * Math.atan(Math.tan(Math.max(23, camera.fov * .36) * Math.PI / 180) / camera.aspect) * 180 / Math.PI; if (f > camera.fov) { camera.fov = Math.min(92, f); camera.updateProjectionMatrix(); } }
  // Keep the rider clear of the tuning panel, and of the buttons when upright.
  const open = !$('#tuning').hidden, tall = vh > vw, ox = open && !tall ? $('#tuning').offsetWidth / 2 : 0, oy = tall && mode !== 'title' ? (open ? vh * .26 : vh * .07) : 0, key = ox * 1e4 + oy; if (key !== shift) { shift = key; if (key) camera.setViewOffset(vw, vh, ox, oy, vw, vh); else camera.clearViewOffset(); }
  const f = view.focus; stage.sun.target.position.set(f.x, f.y, f.z); stage.sun.position.set(f.x, f.y, f.z).addScaledVector(SKY.sun, 90); stage.tick(t, L3.copy(camera.position), me.loc.s);
  renderer.render(stage.scene, camera);
  const v = Math.round((down ? sp : me.speed) * 3.6); if (v !== hudV) { hudV = v; $('#speed b').textContent = v; } { const n = sim.standing ? sim.standing.indexOf(me) + 1 : 1, m = Math.max(0, sim.finish - me.loc.s), k = n + '/' + sim.riders.length + (m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m'); if (k !== hudK) { hudK = k; $('#race b').textContent = n; $('#race span').textContent = '/' + sim.riders.length; $('#race i').textContent = m >= 1000 ? (m / 1000).toFixed(1) + ' km' : Math.round(m / 10) * 10 + ' m'; } } $('#gas').classList.toggle('on', me.gas); $('#wheelie').classList.toggle('on', me.wheelie); $('#fade').style.opacity = fade;
}
function frame(now) {
  requestAnimationFrame(frame); const raw = Math.max(0, (now - last) / 1000); last = now; if (lost) return; const dt = Math.min(raw, .1);
  try { if (mode === 'ride' || mode === 'results') advance(dt); fit(); draw(mode === 'paused' ? 0 : dt); } catch (e) { fail(e); return; }
  if (raw > 0 && raw < .5) { fps += (1 / raw - fps) * .05; if (!safe && load('gfx', 'auto') === 'auto') { slow = fps < 50 ? slow + raw : 0; if (slow > 2 && ratio > .8) { ratio = Math.max(.8, ratio * .8); slow = 0; dirty = true; } else if (slow > 2 && stage.sun.castShadow) { stage.sun.castShadow = false; slow = 0; } } }
  if (!$('#tuning').hidden && (now | 0) % 12 === 0) $('#fps').textContent = `${Math.round(fps)} fps, ${renderer.info.render.calls} draws, ${Math.round(renderer.info.render.triangles / 1000)}k tris`;
}
// --- start
try {
  const res = await fetch('data/leme_leblon.json'); if (!res.ok) throw new Error('map ' + res.status); world = new World(await res.json()); sim = new Sim(world, tuning, Date.now() & 0xffff, { traffic: true }); me = sim.addRider(); stage = buildScene(world); const s = stage.sun.shadow; stage.sun.castShadow = true; s.mapSize.set(1024, 1024); Object.assign(s.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 10, far: 170 }); s.bias = -.0006; s.normalBias = .03; view = new RiderView(stage.scene); cars = new TrafficView(stage.scene, stage.paint); skids = new Skids(stage.scene);
  gfx(); fit(); restart(); window.__game = { THREE, world, sim, me, cam, stage, renderer, camera, input, tuning, advance, draw, go, restart, others, drawResults, fit: d => { dirty ||= d; fit(); }, get view() { return view; } }; $('#ride').disabled = false; $('#ride').textContent = 'Ride'; if (!new URLSearchParams(location.search).has('hold')) requestAnimationFrame(n => { last = n; frame(n); });
} catch (e) { fail(e); $('#ride').textContent = 'Could not load'; }
