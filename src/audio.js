// All sounds are generated here.
export class Audio {
  constructor() { this.vol = .7; }
  start() {
    if (this.c) { this.c.resume(); return; } const C = window.AudioContext || window.webkitAudioContext; if (!C) return; const c = this.c = new C(); this.out = c.createGain(); this.out.gain.value = this.vol; const cp = c.createDynamicsCompressor(); this.out.connect(cp).connect(c.destination);
    const n = this.noise = c.createBuffer(1, c.sampleRate * 2, c.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.eng = c.createGain(); this.eng.gain.value = 0; const lp = this.lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 600; this.osc = [['sawtooth', 1, .5], ['square', .5, .35], ['sawtooth', 1.503, .18]].map(([t, m, g]) => { const o = c.createOscillator(), a = c.createGain(); o.type = t; a.gain.value = g; o.connect(a).connect(lp); o.start(); return { o, m }; }); lp.connect(this.eng).connect(this.out);
    const loop = (type, f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = n; s.loop = true; b.type = type; b.frequency.value = f; b.Q.value = q; g.gain.value = 0; s.connect(b).connect(g).connect(this.out); s.start(); return { b, g }; }; this.wind = loop('bandpass', 700, .5); this.skid = loop('bandpass', 1900, 5); this.sea = loop('lowpass', 420, .3); this.last = {};
  }
  set volume(v) { this.vol = v; if (this.out) this.out.gain.value = v; }
  pause() { this.c?.suspend(); } resume() { this.c?.resume(); }
  update(r, vmax) {
    if (!this.c) return; const t = this.c.currentTime, v = r.speed, on = r.state === 'ride', k = v / vmax, gear = Math.min(5, Math.floor(k * 5.6)), rev = on ? .32 + .68 * Math.min(1.1, (k * 5.6 - gear) * .75 + gear * .05 + .08) : .1, f = 45 + 135 * rev + (r.w > 5 ? 8 : 0);
    for (const { o, m } of this.osc) o.frequency.setTargetAtTime(f * m, t, .05); this.lp.frequency.setTargetAtTime((r.gas ? 500 : 260) + rev * 900, t, .08); this.eng.gain.setTargetAtTime(on ? (r.gas ? .17 : .09) : .03, t, .08);
    this.wind.g.gain.setTargetAtTime(Math.min(.3, k * k * .26), t, .1); this.wind.b.frequency.setTargetAtTime(400 + k * 900, t, .1); this.skid.g.gain.setTargetAtTime(on && (r.f.on || r.r.on) ? Math.min(.12, Math.max(0, r.slip - 1.6) * .05 + r.slide * .1 + (r.input.brake && v > 8 ? .035 : 0)) : 0, t, .05); this.sea.g.gain.setTargetAtTime(Math.max(0, .1 - Math.abs(r.loc.d + 90) * .0008), t, .3);
  }
  hit(freq, dur, gain, tone) { if (!this.c) return; const c = this.c, t = c.currentTime, s = c.createBufferSource(), b = c.createBiquadFilter(), g = c.createGain(); s.buffer = this.noise; b.type = 'lowpass'; b.frequency.setValueAtTime(freq, t); b.frequency.exponentialRampToValueAtTime(80, t + dur); g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(g).connect(this.out); s.start(t, Math.random()); s.stop(t + dur); if (tone) { const o = c.createOscillator(), a = c.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(tone, t); o.frequency.exponentialRampToValueAtTime(tone * .4, t + dur); a.gain.setValueAtTime(gain * .5, t); a.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(a).connect(this.out); o.start(t); o.stop(t + dur); } }
  event(e) { if (!this.c) return; const t = this.c.currentTime, p = Math.min(1, e.power / 25); if (t - (this.last[e.type] ?? -1) < .09) return; this.last[e.type] = t;
    if (e.type === 'flip') this.hit(2200, .4, .35, 120); else if (e.type === 'crash') this.hit(2600, .7, .5 + p * .4, 90); else if (e.type === 'clank') this.hit(3800, .2, .1 + p * .3, 420 + Math.random() * 300); else if (e.type === 'thud') this.hit(500, .16, .12 + p * .4, 70); else if (e.type === 'land') this.hit(700, .2, .1 + p * .4, 60); else if (e.type === 'scrape') this.hit(3000, .15, .2); }
}
