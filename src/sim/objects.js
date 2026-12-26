// Solid things. `prof` is the top outline along the length: [z, height], front at +z.
// Nothing says "ramp" or "not ramp": the bike only ever reads this shape.
export const TYPES = {
  car:     { hw: .88, hl: 2.15, prof: [[-2.15, .78], [-1.9, .9], [-1.3, .96], [-.65, 1.44], [.45, 1.44], [1.15, .94], [1.95, .78], [2.15, .6]] },
  taxi:    { hw: .88, hl: 2.15, prof: [[-2.15, .78], [-1.9, .9], [-1.3, .96], [-.65, 1.44], [.45, 1.44], [1.15, .94], [1.95, .78], [2.15, .6]] },
  van:     { hw: .98, hl: 2.5, prof: [[-2.5, 2.05], [1.35, 2.05], [1.95, 1.05], [2.5, .85]] },
  truck:   { hw: 1.2, hl: 4, prof: [[-4, 3.3], [1.9, 3.3], [2, 2.5], [4, 2.5]] },
  bus:     { hw: 1.25, hl: 6, prof: [[-6, 3.1], [6, 3.1]] },
  carrier: { hw: 1.3, hl: 6, prof: [[-6, .03], [-1.8, 1.4], [3, 2.35], [6, 2.35]] },
  plank:   { hw: 1.1, hl: 1.9, prof: [[-1.9, .03], [1.9, 1.05]] },
  sandpile:{ hw: 1.6, hl: 2.4, prof: [[-2.4, .05], [.9, 1.15], [1.4, 1.15], [2.4, .3]] },
  barrier: { hw: 1.5, hl: .28, prof: [[-.28, .8], [.28, .8]] },
  rubble:  { hw: 1.4, hl: 1.5, prof: [[-1.5, .36], [-.4, .8], [.4, .8], [1.5, .36]] },
  palm:    { hw: .17, hl: .17, prof: [[-.17, 7], [.17, 7]] },
  lamp:    { hw: .12, hl: .12, prof: [[-.12, 9], [.12, 9]] },
  umbrella:{ hw: .05, hl: .05, prof: [[-.05, 2.1], [.05, 2.1]] },
  kiosk:   { hw: 2, hl: 3, prof: [[-3, 3], [3, 3]] },
};
export function makeObject(type, x, y, z, yaw, extra) {
  const t = TYPES[type] || extra, o = { type, x, y, z, yaw, sin: Math.sin(yaw), cos: Math.cos(yaw), hw: t.hw, hl: t.hl, prof: t.prof, vx: 0, vz: 0, ...extra };
  o.top = Math.max(...o.prof.map(p => p[1])); return o;
}
export function topAt(o, lz) {
  const p = o.prof; if (p.length === 2 && p[0][1] === p[1][1]) return p[0][1];
  if (lz <= p[0][0]) return p[0][1];
  for (let i = 1; i < p.length; i++) if (lz <= p[i][0]) { const a = p[i - 1], b = p[i]; return a[1] + (b[1] - a[1]) * (lz - a[0]) / (b[0] - a[0]); }
  return p[p.length - 1][1];
}
