// Browser storage that never throws and works when empty or blocked.
const KEY = 'motoputo.v1'; let mem = {};
try { mem = JSON.parse(localStorage.getItem(KEY)) || {}; } catch { mem = {}; }
export const load = (k, d) => mem[k] ?? d;
export const save = (k, v) => { mem[k] = v; try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* keep in memory */ } };
