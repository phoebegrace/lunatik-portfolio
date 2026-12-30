// Seats, sample prices and sample availability. The same numbers as build/avail.py, seat for seat.
import { RAW, STAGE, EYE, DIRS } from './data.js?v=1';
export { STAGE, EYE };
export { CAMERAS } from './data.js?v=1';

export const SHOWS = {
  afterlight: { name: 'Afterlight', date: 'Saturday 13 March 2027, 8:00 pm', short: 'Sat 13 March 2027, 8 pm', ics: '20270313T200000', end: '20270313T230000', ac: '#8ccbff', on: '#04121f', ink: '#3f9dff' },
  rosewire: { name: 'Rosewire', date: 'Saturday 24 April 2027, 8:00 pm', short: 'Sat 24 April 2027, 8 pm', ics: '20270424T200000', end: '20270424T230000', ac: '#ff4d97', on: '#1d0010', ink: '#ff2f86' },
};
export const LEVELS = { 2: 'Lower Box', 4: 'Upper Box', 5: 'General Admission' };
export const php = n => '₱' + n.toLocaleString('en-US');

// ---- seats -------------------------------------------------------------------------------------------------
export const SECTIONS = {};
for (const id in RAW) {
  const s = RAW[id], rows = {}, list = [];
  for (const [row, z, dx, dy, dirs] of s.r) {
    let x = 0, y = 0; const F = dirs.flatMap(([i, n]) => Array(n).fill(DIRS[i]));
    rows[row] = dx.map((d, i) => { x += d; y += dy[i]; const q = { sec: id, row, n: i + 1, x: x / 100, y: y / 100, z, fx: F[i][0], fy: F[i][1] }; list.push(q); return q });
  }
  const m = k => list.reduce((a, q) => a + q[k], 0) / list.length;
  const cx = m('x'), cy = m('y'), f = Math.hypot(m('fx'), m('fy'));
  SECTIONS[id] = { id, level: id[0], levelName: LEVELS[id[0]], poly: s.p, outline: s.o, label: s.c, rows, list, x: cx, y: cy, z: m('z'), fx: m('fx') / f, fy: m('fy') / f };
}
export const ORDER = Object.keys(SECTIONS).sort((a, b) => a[0] - b[0] || a.localeCompare(b));
export const seatOf = (sec, row, n) => SECTIONS[sec]?.rows[row]?.[n - 1] || null;
export const key = q => `${q.sec}/${q.row}-${q.n}`;
export const same = (a, b) => !!a && !!b && a.sec === b.sec && a.row === b.row && +a.n === +b.n;

// ---- the generator Python's random module uses, so both sides draw the same seats ----------------------------
function crc32(s) { let c = ~0; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0) } return ~c >>> 0 }
function twister(seed) {
  const N = 624, m = new Uint32Array(N), mul = Math.imul; let i;
  m[0] = 19650218; for (i = 1; i < N; i++) m[i] = mul(1812433253, m[i - 1] ^ m[i - 1] >>> 30) + i;
  i = 1; for (let k = N; k; k--) { m[i] = (m[i] ^ mul(m[i - 1] ^ m[i - 1] >>> 30, 1664525)) + seed; if (++i >= N) { m[0] = m[N - 1]; i = 1 } }
  for (let k = N - 1; k; k--) { m[i] = (m[i] ^ mul(m[i - 1] ^ m[i - 1] >>> 30, 1566083941)) - i; if (++i >= N) { m[0] = m[N - 1]; i = 1 } }
  m[0] = 0x80000000; let p = N;
  const next = () => {
    if (p >= N) { for (let k = 0; k < N; k++) { const y = m[k] & 0x80000000 | m[(k + 1) % N] & 0x7fffffff; m[k] = m[(k + 397) % N] ^ y >>> 1 ^ (y & 1 ? 0x9908b0df : 0) } p = 0 }
    let y = m[p++]; y ^= y >>> 11; y ^= y << 7 & 0x9d2c5680; y ^= y << 15 & 0xefc60000; return (y ^ y >>> 18) >>> 0;
  };
  const random = () => { const a = next() >>> 5, b = next() >>> 6; return (a * 67108864 + b) / 9007199254740992 };
  return { random, choice(a) { const bits = 32 - Math.clz32(a.length); let r; do r = next() >>> 32 - bits; while (r >= a.length); return a[r] } };
}
const cache = {};
export function taken(sec, show) {
  const id = sec + show; if (cache[id]) return cache[id];
  const r = twister(crc32(id)), u = .45 + (.93 - .45) * (sec === '203' ? 0 : r.random()), fill = sec === '203' ? .60 : u, T = new Set();
  for (const row in SECTIONS[sec].rows) {
    const n = SECTIONS[sec].rows[row].length;
    for (let i = 0; i < n;) { const k = r.choice([1, 2, 2, 2, 3, 4, 4, 5]); if (r.random() < fill) for (let j = i; j < Math.min(n, i + k); j++) T.add(row + (j + 1)); i += k }
  }
  return cache[id] = T;
}
export function price(sec, row, show) {
  const i = row.charCodeAt(0) - 65, l = sec[0];
  const n = +sec.slice(1, 3); if (n >= 10 && n <= 13) return { 2: 5500, 4: 3500, 5: 2500 }[l] + (show === 'rosewire' ? 500 : 0);   // behind the screen
  return (l === '2' ? i < 8 ? 11500 : 9500 : l === '4' ? i < 4 ? 6500 : 5500 : i < 4 ? 3500 : 2500) + (show === 'rosewire' ? 500 : 0);
}
// seats this visitor has already booked on this device: Set of "show/sec/row-n"
export const booked = new Set();
export const isFree = (q, show) => !taken(q.sec, show).has(q.row + q.n) && !booked.has(show + '/' + key(q));
export function info(sec, show) {
  const S = SECTIONS[sec]; let left = 0, lo = Infinity, hi = 0;
  for (const q of S.list) if (isFree(q, show)) { left++; const p = price(sec, q.row, show); lo = Math.min(lo, p); hi = Math.max(hi, p) }
  if (!left) lo = hi = price(sec, Object.keys(S.rows).at(-1), show);
  return { left, total: S.list.length, lo, hi, level: S.levelName };
}

// ---- what you see from a seat --------------------------------------------------------------------------------
const seg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy) };
export function view(q, show) {
  const st = STAGE[show], d = st.deck, c = st.screen.center, ez = q.z + EYE;
  const flat = Math.min(...d.map((a, i) => seg(q.x, q.y, a, d[(i + 1) % d.length])));
  const angle = Math.atan2(Math.abs(q.x - c[0]), c[1] - q.y) * 180 / Math.PI;        // 0 = straight on to the main screen
  return { stage: Math.hypot(flat, ez - st.deck_h), screen: Math.hypot(q.x - c[0], q.y - c[1], ez - c[2]), angle, up: ez };
}
export const sideOf = a => a < 28 ? 'Straight view' : a < 60 ? 'Angled view' : a < 86 ? 'Side view' : 'Behind the screen';
export function neighbours(q, show) {
  const F = SECTIONS[q.sec].list.filter(s => same(s, q) || isFree(s, show)), i = F.findIndex(s => same(s, q));
  return [F[i - 1] || null, F[i + 1] || null];
}

// ---- best seats together ----------------------------------------------------------------------------------------
export function best(show, { n, max, by }) {
  const out = [];
  for (const sec of ORDER) {
    let top = null;
    for (const row in SECTIONS[sec].rows) {
      const p = price(sec, row, show); if (p > max) continue;
      const R = SECTIONS[sec].rows[row];
      for (let i = 0; i + n <= R.length; i++) {
        const W = R.slice(i, i + n);
        if (!W.every(q => isFree(q, show)) || W.some((q, j) => j && Math.hypot(q.x - W[j - 1].x, q.y - W[j - 1].y) > .75)) continue;
        const v = view(W[n >> 1], show); if (v.angle > 80) continue;                 // never suggest seats behind the screen
        const score = by === 'close' ? v.stage + Math.max(0, v.angle - 45) * .35 : by === 'straight' ? v.angle * 1.5 + v.screen * .35 : p / 100 + v.stage * .12 + v.angle * .05;
        if (!top || score < top.score) top = { sec, row, seats: W, price: p, score, ...v };
      }
    }
    if (top) out.push(top);
  }
  return out.sort((a, b) => a.score - b.score).slice(0, 4);
}
