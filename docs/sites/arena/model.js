// Events, seats, standing places, sample prices and sample availability. A seat is free, taken, pending, on resale or the visitor's own. The same numbers as build/avail.py, seat for seat.
import { RAW, STAGE, EYE, DIRS, CLOSED, STANDS, SUITES, SUITE_SHOWS } from './data.js?v=8';
export { STAGE, EYE, STANDS, SUITES, SUITE_SHOWS };
export { CAMERAS } from './data.js?v=8';

// an event is on the page only when its arena is ready
export const READY = { nuit: true, afterlight: true, rosewire: true, parallane: true, sablemere: true, court: true };
// `crowd`: its card shows the hall from above with people in the floor stands (img/aerial-<id>-crowd.webp, img/phone-<id>-crowd.webp); on the map those seats are empty like all others
// `sale: false`: announced, with its own page and pictures, but no seats, plan or line. Its arena is ready: taking `sale: false` away puts it on sale,
// and that is the only change needed. `art`, `logo` and `home` are its own pictures, `ticket` the picture on its tickets, `artist` its page in artist.js
export const EVENTS = {
  nuit: { name: 'NUIT', title: 'First Light', kind: 'Concert', date: 'Wednesday 15 September 2027, 8:00 pm', short: 'Wed 15 Sept 2027, 8 pm', light: [255, 227, 168], ics: '20270915T200000', end: '20270915T230000', 
    artist: 'nuit', logo: 'nuit/logo.svg', art: { wide: 'nuit/event-wide.webp', card: 'nuit/event-card-plain.webp', tall: 'nuit/event-tall.webp' }, ticket: 'nuit/ticket.webp',
    home: { img: 'nuit/event-wide-plain.webp', tall: 'nuit/event-tall-plain.webp', win: [.35, .33, .63, .33, .63, .66, .35, .66], winT: [.21, .6, .77, .6, .77, .79, .21, .79] } },
  afterlight: { name: 'Afterlight', kind: 'Concert', date: 'Saturday 13 March 2027, 8:00 pm', short: 'Sat 13 March 2027, 8 pm', img: 'img/home-afterlight.webp', ics: '20270313T200000', end: '20270313T230000' },
  rosewire: { name: 'Rosewire', kind: 'Concert', date: 'Saturday 24 April 2027, 8:00 pm', short: 'Sat 24 April 2027, 8 pm', light: [255, 77, 151], img: 'img/home-rosewire.webp', ics: '20270424T200000', end: '20270424T230000' },
  parallane: { name: 'Parallane', title: 'Zero Drift', kind: 'Concert', date: 'Saturday 9 October 2027, 8:00 pm', short: 'Sat 9 Oct 2027, 8 pm', light: [226, 232, 240], img: 'img/home-parallane.webp', home: { img: 'home/parallane-wide.webp', small: 'home/parallane-small.webp' }, ics: '20271009T200000', end: '20271009T230000' },
  sablemere: { name: 'Sablemere', title: 'Deep Still', kind: 'Concert', date: 'Saturday 6 November 2027, 8:00 pm', short: 'Sat 6 Nov 2027, 8 pm', light: [214, 247, 235], img: 'img/home-sablemere.webp', home: { img: 'home/sablemere-wide.webp', small: 'home/sablemere-small.webp' }, ics: '20271106T200000', end: '20271106T230000' },
  court: { name: 'North vs South', img: 'home/court-small.webp', crowd: true, kind: 'Basketball', note: 'Exhibition game', date: 'Saturday 15 May 2027, 7:00 pm', short: 'Sat 15 May 2027, 7 pm', ics: '20270515T190000', end: '20270515T213000' },
};
// for tests: ?nuit=1 (or ?court=1) before the # puts that event on sale in this window only
const early = new URLSearchParams(globalThis.location?.search || ''); for (const k in EVENTS) if (early.get(k) === '1') { READY[k] = true; delete EVENTS[k].sale }
export const SHOWS = Object.fromEntries(Object.entries(EVENTS).filter(([k, e]) => e.sale !== false && READY[k]));
// everything the visitor can hear about, in this order: what is on sale and what is only announced
export const LISTED = Object.fromEntries(Object.entries(EVENTS).filter(([k, e]) => SHOWS[k] || e.sale === false));
export const fullName = e => e.title ? `${e.name}: ${e.title}` : e.name;
export const isGame = show => EVENTS[show]?.kind === 'Basketball';
export const MAX = 4;   // places one visitor can hold for one event, seats and standing together; a suite is not one of them, there is one suite for each event besides
export const ACCENT = '#8ccbff';
export const LEVELS = { 1: 'Courtside', 2: 'Lower Box', 4: 'Upper Box', 5: 'General Admission' };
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
// the bowl, which every event has. FLOOR are the stands 101 to 122 round the court: they stand on the floor at the game only. At a concert they are not closed, they are not there
const all_ = Object.keys(SECTIONS).sort((a, b) => a[0] - b[0] || a.localeCompare(b));
export const isFloor = id => id?.[0] === '1', FLOOR = all_.filter(isFloor), ORDER = all_.filter(s => !isFloor(s));
const whole = [...FLOOR, ...ORDER]; export const orderOf = show => isGame(show) ? whole : ORDER;
export const levelsOf = show => Object.entries(LEVELS).filter(([l]) => l !== '1' || isGame(show));
// every stage hides its own sections, so each event has its own list; the game opens the whole bowl
const shut = Object.fromEntries(Object.entries(CLOSED).map(([k, L]) => [k, new Set(L)])), opened = {};
export const isOpen = (sec, show) => isS(sec) ? !!suiteOf(sec) && letter(sec, show) !== 'c' : (!isFloor(sec) || isGame(show)) && !shut[show]?.has(sec);
export const openOf = show => opened[show] ||= orderOf(show).filter(s => isOpen(s, show));
export const seatOf = (sec, row, n) => SECTIONS[sec]?.rows[row]?.[n - 1] || null;
// a standing place is {sec: 'V1', stand: true, n}: no row and no seat, only how many
export const isV = id => id?.[0] === 'V';
export const standOf = (id, show) => (Object.hasOwn(STANDS[show] || {}, id) && STANDS[show][id]) || null;
export const standsOf = show => Object.keys(STANDS[show] || {});
// a Premier Suite is {sec: 'S13', suite: true, n: 1, guests}: booked whole, for one price. How many come with it is all there is to choose
export const PREMIER = 'Premier Suites', isS = id => id?.[0] === 'S';
const SUITE = {}, WORD = { f: 'free', t: 'taken', p: 'pending', r: 'resale', c: 'closed' }, letter = (id, show) => SUITE_SHOWS[show]?.state[SUITE[id].n - 1] || 'c';
for (const s of SUITES) SUITE[s.id] = { ...s, poly: s.band.map(p => [p[0], p[1]]) };
export const suiteOf = id => (Object.hasOwn(SUITE, id) && SUITE[id]) || null;
export const suitesOf = show => SUITES.filter(s => letter(s.id, show) !== 'c').map(s => s.id);
export const suiteAt = (id, guests) => { const s = suiteOf(id); return s && { sec: id, suite: true, n: 1, guests: Math.max(1, Math.min(s.seats, Math.round(+guests) || s.seats)) } };
/** free, taken, pending, resale or closed; a suite booked on this device is taken */
export function suiteState(id, show) { const k = `${show}/${id}/suite`, w = WORD[letter(id, show)]; return booked.has(k) && w !== 'closed' ? 'taken' : w === 'pending' ? turned.get(k) || w : w }
/** the suite whose picture stands in for this one, and whether that is another suite. view: 'seats' or 'lounge' */
export const suitePic = (id, show, view) => { const n = SUITE_SHOWS[show]?.[view === 'lounge' ? 'lounge' : 'seats'][SUITE[id].n - 1]; return n ? { id: 'S' + n, key: `S${n}${view === 'lounge' ? '-in' : ''}`, own: 'S' + n === id, by: Math.abs(n - SUITE[id].n) === 1 ? 'next door' : 'nearby' } : null };
export const placeName = id => isV(id) ? 'VIP Standing ' + id.slice(1) : isS(id) ? 'Premier Suite ' + id.slice(1) : 'Section ' + id;
export const key = q => q.stand ? `${q.sec}/stand-${q.n}` : q.suite ? `${q.sec}/suite` : `${q.sec}/${q.row}-${q.n}`;
export const same = (a, b) => !!a && !!b && a.sec === b.sec && (a.row ?? '') === (b.row ?? '') && +a.n === +b.n;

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
// seats someone else is checking out right now, a sample like the taken ones. During a visit a few of them are bought or let go:
// `turned` keeps how each ended, "show/sec/row-n" -> 'taken' or 'free'
const wait = {}; export const turned = new Map();
export function pendingIn(sec, show) {
  const id = sec + show; if (wait[id]) return wait[id]; const r = twister(crc32(id + 'pending')), T = taken(sec, show), W = new Set();
  for (const row in SECTIONS[sec].rows) for (const q of SECTIONS[sec].rows[row]) if (!T.has(row + q.n) && r.random() < .09) W.add(row + q.n);
  return wait[id] = W;
}
export const isPending = (q, show) => q.suite ? suiteState(q.sec, show) === 'pending' : isOpen(q.sec, show) && pendingIn(q.sec, show).has(q.row + q.n) && !turned.has(show + '/' + key(q)) && !booked.has(show + '/' + key(q));
// other people's tickets put back on sale, sample data for about one seat in a hundred. Somebody holds the seat, so it is in `taken`,
// but anyone can buy it for the same price. The same dice as sampleResale in resale.js and resale() in build/avail.py
const again = {}, dice = s => { let c = crc32(s); c ^= c >>> 16; c = Math.imul(c, 0x85ebca6b); c ^= c >>> 13; c = Math.imul(c, 0xc2b2ae35); c ^= c >>> 16; return (c >>> 0) / 4294967296 };
export function resaleIn(sec, show) {
  const id = sec + show; if (again[id]) return again[id]; const T = taken(sec, show), L = SECTIONS[sec].list, k = T.size ? .01 * L.length / T.size : 0;
  return again[id] = new Set(L.filter(q => T.has(q.row + q.n) && dice(`${id}:${key(q)}`) < k).map(q => q.row + q.n));
}
export const isResale = (q, show) => q.suite ? suiteState(q.sec, show) === 'resale' : isOpen(q.sec, show) && resaleIn(q.sec, show).has(q.row + q.n) && !booked.has(show + '/' + key(q));
export function price(sec, row, show) {
  if (isV(sec)) return standOf(sec, show).price; if (isS(sec)) return SUITE_SHOWS[show].price[SUITE[sec].n - 1];
  const l = sec[0], front = row.charCodeAt(0) - 65 < (l === '2' ? 8 : 4);
  if (isGame(show)) return { 1: [8500, 12000], 2: [5000, 6500], 4: [2500, 3000], 5: [1000, 1500] }[l][+front];
  return { 2: [9500, 11500], 4: [5500, 6500], 5: [2500, 3500] }[l][+front] + (show === 'rosewire' ? 500 : 0);
}
// seats booked on this device: Set of "show/sec/row-n"; standing places booked here: "show/V1" -> how many
export const booked = new Set(), stood = new Map();
export const isFree = (q, show) => q.suite ? suiteState(q.sec, show) === 'free' : isOpen(q.sec, show) && !taken(q.sec, show).has(q.row + q.n) && !booked.has(show + '/' + key(q)) && (!pendingIn(q.sec, show).has(q.row + q.n) || turned.get(show + '/' + key(q)) === 'free');
// what a visitor can choose: a free seat, or one on resale
export const canBuy = (q, show) => isFree(q, show) || isResale(q, show);
export function standLeft(id, show) { const s = standOf(id, show); return s.cap - Math.floor(s.cap * (.45 + .45 * twister(crc32(id + show)).random())) - (stood.get(show + '/' + id) || 0) }
export function info(sec, show) {
  if (isV(sec)) { const s = standOf(sec, show); return { left: Math.max(0, standLeft(sec, show)), resale: 0, total: s.cap, lo: s.price, hi: s.price, level: 'VIP Standing' } }
  if (isS(sec)) { const w = suiteState(sec, show), p = price(sec, '', show); return { left: +(w === 'free'), resale: +(w === 'resale'), total: 1, lo: p, hi: p, level: PREMIER, state: w, seats: SUITE[sec].seats } }
  const S = SECTIONS[sec]; let left = 0, resale = 0, lo = Infinity, hi = 0;
  for (const q of S.list) if (canBuy(q, show)) { isFree(q, show) ? left++ : resale++; const p = price(sec, q.row, show); lo = Math.min(lo, p); hi = Math.max(hi, p) }
  if (!left && !resale) lo = hi = price(sec, Object.keys(S.rows).at(-1), show);
  return { left, resale, total: S.list.length, lo, hi, level: S.levelName };
}
// the whole event in one line: places left and the lowest price
export function sum(show) { const L = [...openOf(show), ...standsOf(show)].map(s => info(s, show)); return { left: L.reduce((a, i) => a + i.left, 0), resale: L.reduce((a, i) => a + i.resale, 0), total: L.reduce((a, i) => a + i.total, 0), lo: Math.min(...L.filter(i => i.left + i.resale).map(i => i.lo)), hi: Math.max(...L.map(i => i.hi)) } }

/** the suites of an event, counted apart: they are booked whole, so they are not among the places above */
export function suiteSum(show) { const L = suitesOf(show), I = L.map(id => info(id, show)), P = I.map(i => i.lo), S = L.map(id => SUITE[id].seats); return { open: L.length, left: I.reduce((a, i) => a + i.left, 0), resale: I.reduce((a, i) => a + i.resale, 0), lo: Math.min(...P), hi: Math.max(...P), min: Math.min(...S), max: Math.max(...S) } }

// ---- price levels, dearest first. The same colours mean the same level at every event; light is front, dark is back ----
export const TIER = { S0: '#b4bfd2', V0: '#fbeaa6', V1: '#e6bd4e', 10: '#dbec86', 11: '#a8bd45', 20: '#ffa27a', 21: '#de7650', 40: '#6fd0bf', 41: '#3fa596', 50: '#c3b1f5', 51: '#9a86d6' };
const lastRow = {}; for (const id of all_) { const r = Object.keys(SECTIONS[id].rows).at(-1), l = id[0]; if (!(lastRow[l] > r)) lastRow[l] = r }
export const tierOf = (sec, row, show) => isS(sec) ? 'S0' : isV(sec) ? 'V' + +(price(sec, '', show) < Math.max(...standsOf(show).map(s => price(s, '', show)))) : sec[0] + (row.charCodeAt(0) - 65 < (sec[0] === '2' ? 8 : 4) ? 0 : 1);
export function tiers(show) {
  const T = {};
  const add = (id, o) => (T[id] ??= { id, color: TIER[id], left: 0, secs: new Set(), ...o });
  if (SUITE_SHOWS[show]) { const u = suiteSum(show); add('S0', { name: PREMIER, rows: 'Whole suite', price: u.lo, hi: u.hi, left: u.left, resale: u.resale, secs: new Set(suitesOf(show)) }) }
  for (const s of standsOf(show)) { const id = tierOf(s, '', show), t = add(id, { name: 'VIP Standing', rows: STAGE[show].loop ? id === 'V0' ? 'In the loop' : 'Around it' : id === 'V0' ? 'By the stage' : 'Further back', price: price(s, '', show) }); t.left += info(s, show).left; t.secs.add(s) }
  for (const s of openOf(show)) for (const row in SECTIONS[s].rows) { const id = tierOf(s, row, show), l = s[0], cut = l === '2' ? 'H' : 'D', t = add(id, { name: LEVELS[l], rows: id[1] === '0' ? `Rows A to ${cut}` : `Rows ${String.fromCharCode(cut.charCodeAt(0) + 1)} to ${lastRow[l]}`, price: price(s, row, show) }); t.left += SECTIONS[s].rows[row].filter(q => isFree(q, show)).length; t.secs.add(s) }
  return Object.values(T).sort((a, b) => b.price - a.price);
}

// ---- what you see from a seat --------------------------------------------------------------------------------
const seg = (px, py, a, b) => { const dx = b[0] - a[0], dy = b[1] - a[1], t = Math.max(0, Math.min(1, ((px - a[0]) * dx + (py - a[1]) * dy) / (dx * dx + dy * dy))); return Math.hypot(px - a[0] - t * dx, py - a[1] - t * dy) };
const inside = (x, y, P) => P.reduce((r, a, i) => { const b = P[(i + 1) % P.length]; return a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !r : r }, false);
// does a side screen hang between an eye and the middle of the performers, the front of the main stage or the main screen
const veiled = (x, y, z, st) => !!st.sides?.some(({ center: c, width, height, yaw }) => { const a = yaw * Math.PI / 180, s = Math.sin(a), k = Math.cos(a);
  return [st.focus, [0, 18, 3], st.screen.center].some(([X, Y, Z]) => { const dx = X - x, dy = Y - y, t = ((c[0] - x) * s - (c[1] - y) * k) / (dx * s - dy * k); return t > 0 && t < 1 && Math.abs((x + dx * t - c[0]) * k + (y + dy * t - c[1]) * s) < width / 2 && Math.abs(z + (Z - z) * t - c[2]) < height / 2 }) });
export function view(q, show) {
  const st = STAGE[show], d = st.deck, c = st.screen.center, ez = q.eye ?? q.z + EYE;
  const flat = Math.min(...d.map((a, i) => seg(q.x, q.y, a, d[(i + 1) % d.length])));
  const angle = isGame(show) ? Math.max(0, Math.abs(q.y) - 10) * 1.6 + Math.max(0, 9 - Math.abs(q.x)) * .8 : Math.atan2(Math.abs(q.x - c[0]), c[1] - q.y) * 180 / Math.PI;        // 0 = straight on to the main screen, at the game level with the middle of the court
  return { stage: Math.hypot(flat, ez - st.deck_h), screen: Math.hypot(q.x - c[0], q.y - c[1], ez - c[2]), angle, up: ez, side: isS(q.sec) && angle < 60 && SUITE_SHOWS[show].side.includes(SUITE[q.sec].n) ? 'Side view' : sideOf(q, angle, show), limited: !isS(q.sec) && !isGame(show) && (angle >= 86 || veiled(q.x, q.y, ez, st)) };
}
function sideOf(q, a, show) { if (isGame(show)) return Math.abs(q.y) < 12 ? 'Side of the court' : Math.abs(q.x) < 12 && Math.abs(q.y) > 16 ? 'Behind the basket' : 'Corner view'; return a < 28 ? 'Straight view' : a < 60 ? 'Angled view' : a < 86 ? 'Side view' : 'Beside the stage' }
// looking out of a suite: from a chair in its back row, or standing in the lounge behind the glass
export const suiteSpot = (id, view, show) => { const s = SUITE[id], b = view === 'lounge' ? 3.6 : 0; return { sec: id, suite: true, n: 1, view: view === 'lounge' ? 'lounge' : 'seats', x: s.eye[0] - s.f[0] * b, y: s.eye[1] - s.f[1] * b, z: s.eye[2] - EYE, eye: s.eye[2] + (b ? .4 : 0) } };
// a point on the field that a suite shows from above: metres to its right and forward from the middle of its front
export const fieldAt = (id, x, y) => { const s = SUITE[id]; return [s.x + s.f[1] * x + s.f[0] * y, s.y - s.f[0] * x + s.f[1] * y, 14.9] };
// the floor stands are narrow from above. The four short ones have their number on the free floor in front, and a tap there counts as well. Every other section lies over that
export const isTiny = id => isFloor(id) && SECTIONS[id].list.length < 20;
export const reach = (id, front = 2) => { const S = SECTIONS[id], side = isTiny(id) ? 1 : 0; return S.outline.map(([x, y, z]) => { const a = (x - S.x) * S.fx + (y - S.y) * S.fy > 0 ? front : 0, b = Math.sign((x - S.x) * S.fy - (y - S.y) * S.fx) * side; return [x + S.fx * a + S.fy * b, y + S.fy * a - S.fx * b, z] }) };
// where a number stands from above. The suites hide the back rows of these four sections, so their number stands closer to the floor
const LOWER = new Set(['201', '202', '221', '222']);
export const labelOf = (id, show) => { if (isS(id)) return fieldAt(id, 0, 1.22); if (isV(id)) return standOf(id, show).label; const s = SECTIONS[id], [x, y, z] = s.label; if (isTiny(id)) return [x + s.fx * 3.5, y + s.fy * 3.5, z - 1]; return LOWER.has(id) ? [x + s.fx * 2.4, y + s.fy * 2.4, z - 1.2] : s.label };
export const suiteSide = (id, show) => SUITE_SHOWS[show].side.includes(SUITE[id].n);
// an area inside a walkway that runs round it: there one looks at the main stage, the walkway's far end lies behind
export const inLoop = (id, show) => { const L = STAGE[show].loop, s = standOf(id, show); return !!L && !!s && inside(s.label[0], s.label[1], L) };
// what a visitor in this section looks for: the performers, and from inside the walkway the front of the main stage
export const focusOf = (id, show) => { const s = STAGE[show]; return inLoop(id, show) ? [0, Math.max(...s.loop.map(p => p[1]))] : s.focus };
// a place to stand: the named spots of an area, or the nearest point inside it to where the visitor tapped
export const spotAt = (id, show, i = 0) => { const s = standOf(id, show).spots[i]; return { sec: id, stand: true, i, ...s, eye: s.z } };
export function spotNear(id, show, x, y) {
  const s = standOf(id, show), P = s.poly, F = focusOf(id, show), S = STAGE[show].screen.center, m = .7, c = s.label;
  const good = (a, b) => inside(a, b, P) && P.every((p, i) => seg(a, b, p, P[(i + 1) % P.length]) >= m - 1e-6); let bx = c[0], by = c[1], bd = Infinity;
  if (good(x, y)) { bx = x; by = y } else { const X = P.map(p => p[0]), Y = P.map(p => p[1]); for (let a = Math.min(...X); a < Math.max(...X); a += .3) for (let b = Math.min(...Y); b < Math.max(...Y); b += .3) { const d = Math.hypot(a - x, b - y); if (d < bd && good(a, b)) { bd = d; bx = a; by = b } } if (bd > 4) return null }
  const ys = Math.atan2(S[0] - bx, S[1] - by), yf = Math.atan2(F[0] - bx, F[1] - by), d = Math.atan2(Math.sin(yf - ys), Math.cos(yf - ys)), k = Math.PI / 180;
  return { sec: id, stand: true, i: -1, x: +bx.toFixed(2), y: +by.toFixed(2), z: s.spots[0].z, eye: s.spots[0].z, yaw: +((ys + Math.max(-24 * k, Math.min(24 * k, d / 2))) / k).toFixed(2) };
}

// ---- best seats together ----------------------------------------------------------------------------------------
export function best(show, { n, max, by, stand }) {
  const out = [], V = [];
  if (stand) for (const sec of standsOf(show)) {
    const p = price(sec, '', show), v = view(spotAt(sec, show, 0), show); if (p > max || info(sec, show).left < n) continue;
    V.push({ sec, stand: true, seats: Array.from({ length: n }, (_, i) => ({ sec, stand: true, n: i + 1 })), price: p, score: by === 'close' ? v.stage : by === 'straight' ? v.angle * 1.5 + v.screen * .35 : p / 100 + v.stage * .12, ...v });
  }
  out.push(...V.sort((a, b) => a.score - b.score).slice(0, 2));   // two areas at most, so seats are still offered
  for (const sec of openOf(show)) {
    let top = null;
    for (const row in SECTIONS[sec].rows) {
      const p = price(sec, row, show); if (p > max) continue;
      const R = SECTIONS[sec].rows[row];
      for (let i = 0; i + n <= R.length; i++) {
        const W = R.slice(i, i + n);
        if (!W.every(q => canBuy(q, show)) || W.some((q, j) => j && Math.hypot(q.x - W[j - 1].x, q.y - W[j - 1].y) > .75)) continue;
        const v = view(W[n >> 1], show); if (!isGame(show) && v.angle > 80) continue;                 // never suggest seats beside or behind the screen
        const score = by === 'close' ? v.stage + Math.max(0, v.angle - 45) * .35 : by === 'straight' ? v.angle * 1.5 + v.screen * .35 : p / 100 + v.stage * .12 + v.angle * .05;
        if (!top || score < top.score) top = { sec, row, seats: W, price: p, score, ...v };
      }
    }
    if (top) out.push(top);
  }
  return out.sort((a, b) => a.score - b.score).slice(0, 4);
}
/** suites with room for n guests, the best four. Those that see the stage from the side come only when nothing else is left */
export function bestSuites(show, { n, by }) {
  return suitesOf(show).filter(id => SUITE[id].seats >= n && canBuy({ sec: id, suite: true }, show)).map(id => {
    const v = view(suiteSpot(id, 'seats', show), show), p = price(id, '', show); return { sec: id, suite: true, seats: [suiteAt(id, n)], price: p, score: (by === 'close' ? v.stage + Math.max(0, v.angle - 45) * .35 : by === 'straight' ? v.angle * 1.5 + v.screen * .35 : p / 1000 + v.stage * .12) + (suiteSide(id, show) ? 1e4 : 0), ...v };
  }).sort((a, b) => a.score - b.score).slice(0, 4);
}
