import { Geo } from './geo.js';
import { TYPES } from '../sim/objects.js';
const GLASS = '#22303c', TYRE = '#17171a', RIM = '#b9bec4', DARK = '#2b2d33';
const wheels = (g, xs, zs, r = .32, w = .22) => { for (const z of zs) for (const x of [-xs, xs]) { g.cyl(x, r, z, r, r, w, 7, TYRE, 0, 0, Math.PI / 2); g.disc(x + Math.sign(x) * (w / 2 + .01), r, z, r * .5, RIM, Math.sign(x)); } };
export const MODELS = {
  car(taxi) {
    const g = new Geo(), P = TYPES.car.prof, body = '#ffffff';
    g.outline([[-2.15, .78], [-1.9, .9], [-1.3, .95], [1.15, .93], [1.95, .78], [2.15, .6]], .26, 1.76, body);
    g.outline([[-1.32, .93], [-.68, 1.4], [.46, 1.4], [1.16, .91]], .9, 1.5, GLASS); // glass house
    g.outline([[-.68, 1.44], [.45, 1.44]], 1.37, 1.52, body); for (const x of [-.75, .75]) g.box(x, 1.17, -.1, .06, .5, .1, body);
    g.box(0, .32, 0, 1.8, .16, 4.2, DARK); wheels(g, .8, [-1.32, 1.32]);
    for (const x of [-.62, .62]) { g.box(x, .66, 2.1, .36, .15, .12, '#fff6cf'); g.box(x, .72, -2.13, .34, .14, .08, '#d8262a'); }
    g.box(0, .44, -2.15, .5, .13, .06, '#e8e8e8');
    if (taxi) { g.box(0, .74, 0, 1.79, .13, 3.6, '#24439c'); g.box(0, 1.53, -.05, .5, .17, .22, '#ffffff'); }
    return g.build();
  },
  taxi() { return MODELS.car(true); },
  van() {
    const g = new Geo(); g.outline(TYPES.van.prof, .3, 1.96, '#ffffff'); g.box(0, 1.55, 1.68, 1.7, .74, .12, GLASS, -.54); for (const x of [-.97, .97]) g.box(x, 1.6, .95, .06, .55, .8, GLASS);
    g.box(0, .36, 0, 2, .2, 4.9, DARK); wheels(g, .88, [-1.6, 1.6], .36); for (const x of [-.7, .7]) { g.box(x, .72, 2.49, .36, .2, .1, '#fff6cf'); g.box(x, .9, -2.5, .16, .4, .08, '#d8262a'); } g.box(0, 1.2, -2.5, .04, 1.5, .05, '#777'); return g.build();
  },
  truck() {
    const g = new Geo(); g.box(0, 1.98, -1.05, 2.4, 2.64, 5.9, '#ffffff'); g.box(0, 1.5, 3, 2.3, 2, 2, '#c9452f'); g.box(0, 1.95, 4.0, 2.1, .8, .06, GLASS); for (const x of [-1.15, 1.15]) g.box(x, 1.95, 3.2, .06, .7, 1, GLASS);
    g.box(0, .55, 0, 2, .3, 7.8, DARK); wheels(g, 1.02, [-2.9, -1.9, 2.9], .48, .34); for (const x of [-.9, .9]) { g.box(x, .8, 4.01, .36, .22, .08, '#fff6cf'); g.box(x, .75, -4, .3, .2, .1, '#d8262a'); }
    g.box(0, 1.9, -4.01, .06, 2.3, .06, '#8b8b8b'); g.box(0, .62, -4.02, 2.3, .16, .1, '#f5c518'); return g.build();
  },
  bus() {
    const g = new Geo(); g.box(0, 1.72, 0, 2.5, 2.7, 12, '#ffffff'); for (const x of [-1.25, 1.25]) { g.box(x, 2.15, -.3, .06, .85, 10.6, GLASS); g.box(x, 1.05, 0, .07, .3, 11.9, '#f2b21b'); }
    g.box(0, 2, 6, 2.2, 1.3, .08, GLASS); g.box(0, 2.85, 6.01, 1.7, .25, .08, '#ffb52e'); g.box(0, 2.2, -6, 2, .8, .08, GLASS); g.box(0, .4, 0, 2.3, .2, 11.6, DARK); wheels(g, 1.08, [-3.6, 3.9], .5, .32);
    for (const x of [-.95, .95]) { g.box(x, .85, 6.01, .4, .24, .1, '#fff6cf'); g.box(x, .95, -6.01, .3, .34, .1, '#d8262a'); } return g.build();
  },
  carrier() {
    const g = new Geo(); g.outline(TYPES.carrier.prof.map(([z, h]) => [z, h]).concat([]), .0, .22, '#e0a012', 1.19); g.outline(TYPES.carrier.prof, 0, .22, '#e0a012', -1.19);
    for (let z = -5.9; z < 6; z += .42) { const p = TYPES.carrier.prof; let h = 2.35; for (let i = 1; i < 4; i++) if (z <= p[i][0]) { h = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * (z - p[i - 1][0]) / (p[i][0] - p[i - 1][0]); break; } g.box(0, h - .05, z, 2.5, .09, .34, '#8a9199', -Math.atan(z < -1.8 ? .326 : z < 3 ? .198 : 0)); }
    g.box(0, 1.25, 4.9, 2.3, 1.7, 2, '#ffffff'); g.box(0, 1.65, 5.92, 2.1, .7, .08, GLASS); wheels(g, 1.02, [-.4, .7, 4.8], .48, .34); for (const x of [-.9, .9]) g.box(x, .75, 5.95, .36, .2, .1, '#fff6cf'); return g.build();
  },
  plank() {
    const g = new Geo(), a = Math.atan(1.02 / 3.8); for (let i = 0; i < 5; i++) g.box(-.88 + i * .44, .5, 0, .41, .07, 3.93, i % 2 ? '#c58a45' : '#d79c54', -a);
    for (const x of [-.8, .8]) { g.box(x, .45, 1.6, .14, .9, .14, '#8d5e2c'); g.box(x, .22, .4, .14, .5, .14, '#8d5e2c'); } g.box(0, .3, 1.7, 1.9, .14, .1, '#8d5e2c'); return g.build();
  },
  sandpile() { const g = new Geo(); g.outline(TYPES.sandpile.prof, -.2, 3.2, '#d9b877'); g.box(0, .3, .9, 3.5, .9, 2, '#cfae6c', 0, 0, 0, .75); return g.build(); },
  barrier() { const g = new Geo(); g.outline([[-.28, .12], [-.12, .35], [-.1, .8], [.1, .8], [.12, .35], [.28, .12]], 0, 3, '#f2f2ee'); for (const x of [-1.1, 0, 1.1]) g.box(x, .6, 0, .5, .2, .26, '#e4481f'); return g.build(); },
  rubble() { const g = new Geo(); let s = 3; const r = () => (s = s * 16807 % 2147483647) / 2147483647; g.outline(TYPES.rubble.prof, 0, 2.7, '#8f8579'); for (let i = 0; i < 16; i++) { const z = (r() - .5) * 2.8, h = Math.abs(z) < .4 ? .7 : .7 - (Math.abs(z) - .4) * .35, q = .25 + r() * .3; g.box((r() - .5) * 2.4, h, z, q, q * .6, q, r() < .4 ? '#b7603a' : r() < .5 ? '#a79c8e' : '#776e64', r(), r() * 3, r()); } return g.build(); },
  palm() {
    const g = new Geo(); g.cyl(.03, 1.75, 0, .2, .15, 3.5, 6, '#9b8264', 0, 0, .02); g.cyl(.0, 5.1, 0, .15, .11, 3.4, 6, '#a78e6e', 0, 0, -.03);
    for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283 + .2, c = Math.cos(a), s = Math.sin(a), k = i % 2 ? '#3f9a3a' : '#5bb646', y = Math.PI / 2 - a; g.leaf(c * .8, 6.95, s * .8, .62, 1.6, k, -.12, y); g.leaf(c * 2.1, 6.62, s * 2.1, .5, 1.3, k, .62, y); g.leaf(c * 2.8, 5.95, s * 2.8, .3, .9, k, 1.15, y); }
    g.box(.15, 6.7, .1, .4, .3, .4, '#7a5a2c'); return g.build();
  },
  lamp() { const g = new Geo(); g.cyl(0, 4.5, 0, .11, .07, 9, 6, '#7f8a92'); g.box(-1.1, 8.95, 0, 2.3, .1, .12, '#7f8a92'); g.box(-2.1, 8.88, 0, .8, .12, .3, '#eef2f4'); return g.build(); },
  umbrella() { const g = new Geo(); g.box(0, 1.05, 0, .07, 2.1, .07, '#eeeeee'); g.cyl(0, 2.1, 0, 1.25, .05, .5, 7, '#ffffff'); g.box(.9, .22, .5, .55, .07, 1.2, '#f4f4f4', 0, .3); return g.build(); },
  kiosk() { const g = new Geo(); g.box(0, 1.2, 0, 3.2, 2.4, 5, '#f3efe4'); g.box(0, 1.5, 0, 3.3, .9, 4, '#35444f'); g.box(0, 2.72, 0, 4.4, .3, 6.4, '#ffffff'); g.box(0, .95, 0, 3.5, .1, 4.4, '#c98d4c'); for (const z of [-3.6, 3.6]) { g.cyl(-.6, 1, z, .04, .04, 2, 4, '#ddd'); g.cyl(-.6, 2.05, z, 1, .05, .4, 8, '#ffffff'); } return g.build(); },
};
// Origin at the rear contact point, facing +z, x to the left.
export function bikeGeo(paint = '#e3271f', trim = '#ffd21f') {
  const g = new Geo(); g.box(0, .78, .82, .34, .26, .5, paint, -.15, 0, 0, .8); g.box(0, .98, .6, .3, .05, .02, '#9fc4d8', -.6); // tank and nose
  g.box(0, .82, .28, .28, .14, .62, '#1c1c20', .1); g.box(0, .92, -.14, .26, .16, .5, paint, .28, 0, 0, .75); g.box(0, .92, -.4, .18, .07, .05, '#ff3b30'); g.box(0, .92, .84, .2, .06, .34, trim, -.15);
  g.box(0, .45, .62, .32, .42, .52, '#5b6067'); g.box(0, .52, .95, .3, .1, .34, '#3a3d42', .6); for (const x of [-.18, .18]) { g.box(x, .5, .62, .05, .24, .4, trim); g.box(x * .7, .36, .22, .06, .09, .74, '#8b9097', .06); }
  g.cyl(-.2, .44, -.02, .075, .06, .74, 7, '#c7ccd1', Math.PI / 2 - .2); g.box(0, .62, 1.0, .1, .5, .1, '#3a3d42', -.4); return g.build();
}
export function forkGeo(paint = '#e3271f') { // origin at the front axle
  const g = new Geo(), t = -.38; for (const x of [-.13, .13]) g.cyl(x, .33, -.13, .035, .04, .74, 6, '#c7ccd1', t); g.box(0, .7, -.3, .66, .05, .06, '#2a2a2e'); for (const x of [-.32, .32]) g.box(x, .72, -.36, .14, .06, .07, '#111'); g.box(0, .58, -.1, .3, .26, .16, paint, -.2, 0, 0, .8); g.box(0, .57, -.01, .2, .12, .04, '#fff7d6', -.2); g.box(0, .36, .02, .16, .04, .4, paint, -.1); return g.build();
}
export function wheelGeo() { const g = new Geo(); g.cyl(0, 0, 0, .32, .32, .13, 12, TYRE, 0, 0, Math.PI / 2); g.cyl(0, 0, 0, .21, .21, .14, 8, '#d9dde1', 0, 0, Math.PI / 2); g.box(0, 0, 0, .15, .36, .07, '#33363b'); g.box(0, 0, 0, .15, .07, .36, '#33363b'); return g.build(); }
