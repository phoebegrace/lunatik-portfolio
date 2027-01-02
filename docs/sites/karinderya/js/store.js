// The save: two copies written in turn, so a broken write falls back to the one before. Only on this device.
const K = 'karinderya-save-'; let n = 0;
const read = k => { try { const o = JSON.parse(localStorage.getItem(k)); return o && o.s && o.s.v === 1 ? o : null; } catch { return null; } };
export function load() { const a = read(K + 0), b = read(K + 1), o = !a ? b : !b ? a : a.n > b.n ? a : b; if (o) n = o.n; return o ? o.s : null; }
export function save(s) { n++; try { localStorage.setItem(K + (n % 2), JSON.stringify({ n, s })); return true; } catch { return false; } }
