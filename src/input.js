// Touch controls. Produces plain intents, so other devices can feed the same object later.
export class TouchInput {
  constructor(root, handlers) {
    this.steer = 0; this.brake = false; this.sens = 1; this.id = null; const zone = root.querySelector('#steer'), knob = root.querySelector('#knob');
    zone.addEventListener('pointerdown', e => { if (this.id !== null) return; e.preventDefault(); this.id = e.pointerId; this.x0 = e.clientX; try { zone.setPointerCapture(e.pointerId); } catch {} knob.style.left = e.clientX + 'px'; knob.style.top = e.clientY + 'px'; knob.classList.add('on'); this.move(0, knob); });
    zone.addEventListener('pointermove', e => { if (e.pointerId !== this.id) return; const r = this.range(); let dx = e.clientX - this.x0; if (Math.abs(dx) > r) { this.x0 = e.clientX - Math.sign(dx) * r; dx = Math.sign(dx) * r; } this.move(dx / r, knob); });
    const end = e => { if (e.pointerId !== this.id) return; this.id = null; this.steer = 0; knob.classList.remove('on'); }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(n, end);
    const tap = (id, fn) => { const b = root.querySelector(id); b.addEventListener('pointerdown', e => { e.preventDefault(); b.classList.add('press'); fn(); }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(n, () => b.classList.remove('press')); };
    tap('#gas', handlers.gas); tap('#wheelie', handlers.wheelie); tap('#hit', handlers.hit);
    const b = root.querySelector('#brake'); this.bid = null; b.addEventListener('pointerdown', e => { e.preventDefault(); this.bid = e.pointerId; try { b.setPointerCapture(e.pointerId); } catch {} this.brake = true; b.classList.add('press'); }); const off = e => { if (e.pointerId === this.bid) { this.brake = false; this.bid = null; b.classList.remove('press'); } }; for (const n of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(n, off);
  }
  range() { return Math.min(110, Math.max(48, Math.max(innerWidth, innerHeight) * .085)) / this.sens; }
  move(v, knob) { this.steer = Math.sign(v) * Math.pow(Math.abs(v), 1.35); knob.firstElementChild.style.transform = `translateX(${v * 34}px)`; }
  release() { this.steer = 0; this.brake = false; this.id = null; this.bid = null; document.querySelectorAll('.press,#knob.on').forEach(e => e.classList.remove('press', 'on')); }
}
