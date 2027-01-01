// The waiting room between the event picker and the arena: a sample line, three small games and the scores
// made on this device. Nothing leaves the browser. The line runs by the clock, so a hidden tab, a reload or
// a running game never costs anybody their place.
//   openQueue({ host, event:{id,name,date,kind,img}, playerName, reduced, sound, onSound(on), onEnter, onLeave, onDevice }) -> { destroy(), state(), place() }
//     onDevice: with it the bar has 'Continue on another device'
//   placeOf(id) -> { s, t, in } or null, setPlace(id, { s, t, in }), dropPlace(id): the clock values the line runs on. The same values give
//     the same number of people ahead at the same moment anywhere, so a link can carry a place to another device.
const SCORES = 'pa-scores', TAU = Math.PI * 2;
const clamp = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, mix = (a, b, t) => a + (b - a) * t;
const ease = t => 1 - (1 - clamp(t)) ** 3, bell = (x, w) => Math.exp(-x * x / (2 * w * w));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const rng = seed => { let a = seed >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296 } };
const num = n => n.toLocaleString('en-US');

// ---- kept in the browser: places in line for this visit, scores for good ---------------------------------------
const mem = {}, full = {};                                                      // full: the browser refused to keep it, so this copy is the true one
const load = (box, k) => { if (full[k]) return JSON.parse(mem[k]); try { return JSON.parse(window[box].getItem(k)) } catch { return mem[k] ? JSON.parse(mem[k]) : null } };
const keep = (box, k, v) => { mem[k] = JSON.stringify(v); try { window[box].setItem(k, mem[k]); full[k] = false } catch { full[k] = true } };
// the places in line live in store.js, so that the page can ask for them without loading the games
export { setPlace, dropPlace, placeOf, passed, inLine } from './store.js?v=4';
import { places, setPlace } from './store.js?v=4';

export const GAMES = ['wave', 'match', 'throw'], CAP = 10;
export const cleanName = s => [...String(s ?? '').normalize('NFC').replace(/[^\p{L}\p{M}\p{N} .'’-]/gu, '').replace(/\p{M}{3,}/gu, '').replace(/\s+/g, ' ').trim()].slice(0, 14).join('').trim();
export function scores() {
  const raw = load('localStorage', SCORES), out = {};
  for (const g of GAMES) out[g] = (Array.isArray(raw?.[g]) ? raw[g] : []).filter(r => r && Number.isInteger(r.s) && r.s > 0 && r.s < 1e6 && cleanName(r.n)).map(r => ({ n: cleanName(r.n), s: r.s, t: Number.isFinite(r.t) ? r.t : 0 })).sort((a, b) => b.s - a.s || a.t - b.t).slice(0, CAP);
  out.name = cleanName(raw?.name); return out;
}
// the place this score takes, 0 for the best, or -1 when ten others are better
export const rankOf = (g, s) => { const l = scores()[g], i = l.filter(r => r.s >= s).length; return s > 0 && i < CAP ? i : -1 };
export function addScore(g, name, s) {
  const i = rankOf(g, s), n = cleanName(name); if (i < 0 || !n) return -1;
  const all = scores(); all[g].splice(i, 0, { n, s, t: Date.now() }); all[g].length = Math.min(all[g].length, CAP); all.name = n; keep('localStorage', SCORES, all); return i;
}

// ---- the line -------------------------------------------------------------------------------------------------
// 180 to 420 people, 75 to 100 seconds, in uneven steps that only go forward. The same seed gives the same line.
export function makeLine(seed) {
  const r = rng(seed), n = 180 + Math.floor(r() * 241), d = 75 + r() * 25, gaps = []; let sum = 0;
  while (sum < d) { const g = 1 + r() * r() * 3.4; gaps.push(g); sum += g }
  const w = gaps.map(g => g * (.35 + 1.3 * r())), W = w.reduce((a, b) => a + b), steps = []; let t = 0, c = 0, left = n;
  gaps.forEach((g, i) => { t += g * d / sum; c += w[i]; const to = i === gaps.length - 1 ? 0 : Math.max(gaps.length - 1 - i, Math.min(left - 1, Math.round(n * (1 - c / W)))); steps.push([t, to]); left = to });
  steps[steps.length - 1][0] = d;
  return { n, d, steps, ahead: s => { let a = n; for (const [q, v] of steps) { if (q > s + 1e-9) break; a = v } return a }, left: s => Math.max(0, d - s) };
}
export const says = s => { if (s <= 0) return 'Now'; if (s <= 10) return 'A few seconds'; const r = Math.ceil(s / 5) * 5, m = Math.floor(r / 60), q = r % 60; return 'About ' + (m ? `${m} min${q ? ` ${q} s` : ''}` : `${q} s`) };

// ---- small drawing helpers ---------------------------------------------------------------------------------------
const cv = (w, h) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c };
const once = f => { let v; return () => v ??= f() };
const glow = once(() => { const c = cv(128, 128), g = c.getContext('2d'), a = g.createRadialGradient(64, 64, 0, 64, 64, 64); [[0, .95], [.08, .7], [.2, .3], [.45, .08], [1, 0]].forEach(([p, o]) => a.addColorStop(p, `rgba(196,226,255,${o})`)); g.fillStyle = a; g.fillRect(0, 0, 128, 128); return c });
const shade = once(() => { const c = cv(64, 64), g = c.getContext('2d'), a = g.createRadialGradient(32, 32, 0, 32, 32, 32); a.addColorStop(0, 'rgba(0,0,0,.75)'); a.addColorStop(.5, 'rgba(0,0,0,.4)'); a.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = a; g.fillRect(0, 0, 64, 64); return c });
const spot = (g, s, x, y, w, h = w, a = 1) => { g.globalAlpha = a; g.drawImage(s, x - w / 2, y - h / 2, w, h); g.globalAlpha = 1 };
const pill = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r) };
const pics = {}; const pic = u => pics[u] ??= new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.decoding = 'async'; i.src = u });
const cover = (g, i, x, y, w, h, fx = .5, fy = .5) => { const s = Math.max(w / i.width, h / i.height), sw = w / s, sh = h / s; g.drawImage(i, (i.width - sw) * fx, (i.height - sh) * fy, sw, sh, x, y, w, h) };
const here = f => new URL(f, import.meta.url).href;
let viewList; const views = id => (viewList ??= fetch(here('views/index.json')).then(r => r.ok ? r.json() : {}).catch(() => ({}))).then(v => v?.[id] || {});
let fine = 1;                                                                     // falls on a slow machine: fewer pixels, more pictures a second
function fit(c, max = 2 * fine) {
  const w = c.clientWidth, h = c.clientHeight, k = Math.min(devicePixelRatio || 1, max, Math.sqrt(3.2e6 * fine / Math.max(1, w * h)));
  const W = Math.max(1, Math.round(w * k)), H = Math.max(1, Math.round(h * k)); if (c.width !== W || c.height !== H) { c.width = W; c.height = H }
  const g = c.getContext('2d'); g.setTransform(k, 0, 0, k, 0, 0); return { g, w, h, k };
}

// ---- the line seen from above ----------------------------------------------------------------------------------
// One person drawn for each person ahead. They shuffle along the lanes and go in at the lit gate on the right.
const people = once(() => {
  const coats = ['#23262d', '#30343d', '#16181d', '#3d4452', '#525a68', '#2a3442', '#6d7077', '#8d9097', '#6e2230', '#1d2027', '#3a3732', '#b9bcc2'], hair = ['#0d0b0b', '#17110f', '#241812', '#0f0f12', '#33231a'];
  return [...coats, null].map((coat, i) => {
    const c = cv(96, 96), g = c.getContext('2d'), you = !coat, r = rng(i * 77 + 5); g.translate(48, 48);
    g.drawImage(shade(), -46, -38, 80, 88);
    const body = g.createLinearGradient(-6, -32, 8, 32), light = you ? '#a9d9ff' : null; g.fillStyle = you ? '#5aaeea' : coat;
    g.beginPath(); g.ellipse(0, 0, 15, 29, 0, 0, TAU); g.fill();                                                // shoulders
    g.beginPath(); g.ellipse(9, -21, 11, 7, .5, 0, TAU); g.ellipse(9, 21, 11, 7, -.5, 0, TAU); g.fill();        // arms
    if (i % 4 === 1) { g.fillStyle = '#0e0f12'; pill(g, -24, -13, 15, 26, 5); g.fill() }                         // backpack
    body.addColorStop(0, light || 'rgba(255,255,255,.26)'); body.addColorStop(.45, 'rgba(255,255,255,0)'); body.addColorStop(1, 'rgba(0,0,0,.45)'); g.globalAlpha = you ? .7 : 1; g.fillStyle = body; g.beginPath(); g.ellipse(0, 0, 15, 29, 0, 0, TAU); g.fill(); g.globalAlpha = 1;
    g.fillStyle = 'rgba(0,0,0,.35)'; g.beginPath(); g.arc(1, 2, 14, 0, TAU); g.fill();
    g.fillStyle = you ? '#14100f' : hair[Math.floor(r() * hair.length)]; g.beginPath(); g.ellipse(2, 0, 12.5, 11.5, 0, 0, TAU); g.fill();
    if (i % 3 === 0) { g.beginPath(); g.ellipse(-8, 0, 7, 5, 0, 0, TAU); g.fill() }                              // tied hair
    g.fillStyle = 'rgba(220,232,255,.2)'; g.beginPath(); g.ellipse(4, -4, 6, 4, .5, 0, TAU); g.fill();
    if (i % 5 === 2) { g.fillStyle = '#cfe6ff'; pill(g, 19, -4, 5, 8, 1.5); g.fill(); spot(g, glow(), 22, 0, 34, 34, .5) } // phone
    return c;
  });
});
function lineView(canvas, line, reduced) {
  const N = line.n, pos = new Float32Array(N + 1), going = new Uint8Array(N + 1); let back, W = 0, H = 0, geo, last = 0, ent = 0, ready = false;
  const kind = Array.from({ length: N + 1 }, (_, i) => Math.floor(rng(i * 31 + N)() * 12)); kind[N] = 12;
  const tilt = kind.map((_, i) => (rng(i * 17 + 3)() - .5) * .5), off = kind.map((_, i) => (rng(i * 13 + 9)() - .5) * .3);
  function plan(w, h) {
    const wall = clamp(w * .17, 58, 190), pad = clamp(h * .06, 10, 26), X1 = w - wall; let best;
    for (let rows = 2; rows < 18; rows++) { const p = (h - pad * 2) / rows, L = X1 - pad - p - 16, s = (rows * (L + Math.PI * p / 2)) / (N + 2), q = Math.abs(Math.log(s / (p * .5))); if (L > 60 && (!best || q < best.q)) best = { q, rows, p, L, s } }
    const { rows, p, L, s } = best, x0 = pad + p / 2, unit = L + Math.PI * p / 2;
    // distance along the path from the gate -> place and heading; the front row runs left to right, into the gate
    const at = d => {
      if (d < 0) return [x0 + L - d, pad + p / 2, 0];
      const r = Math.min(rows - 1, Math.floor(d / unit)), q = d - r * unit, y = pad + p * (r + .5), left = r % 2 === 0;
      if (q <= L || r === rows - 1) return [left ? x0 + L - q : x0 + q, y, left ? 0 : Math.PI];
      const a = (q - L) / (p / 2); return [left ? x0 - Math.sin(a) * p / 2 : x0 + L + Math.sin(a) * p / 2, y + p / 2 - Math.cos(a) * p / 2, left ? -a : Math.PI + a];
    };
    geo = { wall, pad, X1, rows, p, L, s, x0, at, size: Math.min(s * 1.5, p * .74), gate: pad + p / 2 };
  }
  function floor(w, h, k) {
    back = cv(w * k, h * k); const g = back.getContext('2d'), { X1, pad, p, rows, x0, L, gate, wall } = geo, r = rng(8); g.scale(k, k);
    g.fillStyle = '#191b20'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < w * h / 90; i++) { g.fillStyle = `rgba(${r() < .5 ? '255,255,255' : '0,0,0'},${r() * .05})`; g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r()) }
    g.globalCompositeOperation = 'lighter'; const lamp = Math.max(170, w * .3); for (let x = lamp * .4; x < X1; x += lamp) for (let y = h * .2; y < h; y += lamp * .62) spot(g, glow(), x, y, lamp * 1.7, lamp * 1.15, .085); g.globalCompositeOperation = 'source-over';
    g.fillStyle = 'rgba(0,0,0,.32)'; for (let x = 90; x < X1; x += 130) g.fillRect(x, 0, 1, h); for (let y = 70; y < h; y += 130) g.fillRect(0, y, X1, 1);   // slab joints
    // belts between the lanes, open where the line turns
    for (let i = 0; i <= rows; i++) {
      const y = pad + p * i, a = i === 0 || i === rows ? x0 - p / 2 + 2 : i % 2 ? x0 + p * .1 : x0 - p / 2 + 2, b = i === rows ? x0 + L + p / 2 - 2 : i === 0 ? X1 : i % 2 ? (i === 1 ? X1 : x0 + L + p / 2 - 2) : x0 + L - p * .1;
      g.fillStyle = 'rgba(0,0,0,.4)'; g.fillRect(a, y + 3, b - a, 2); g.fillStyle = '#4a505d'; g.fillRect(a, y - 1, b - a, 2);
      const n = Math.max(2, Math.round((b - a) / 105)); for (let j = 0; j <= n; j++) { const x = mix(a, b, j / n), q = clamp(p * .085, 2.2, 4.4); spot(g, shade(), x - 1, y + 3, q * 7, q * 7, .8); g.fillStyle = '#2b2f38'; g.beginPath(); g.arc(x, y, q * 1.25, 0, TAU); g.fill(); g.fillStyle = '#aab1bf'; g.beginPath(); g.arc(x, y, q * .62, 0, TAU); g.fill() }
    }
    // inside the gate: the red seats of the bowl, an aisle, and the light that falls out onto the floor
    g.fillStyle = '#0c0d10'; g.fillRect(X1, 0, wall, h); const sw = clamp(wall / 9, 8, 15), sh = sw * 1.05, ix = X1 + 16;
    for (let x = ix; x < w + sw; x += sw * 1.5) for (let y = gate + p * .5 + 2; y < h + sh; y += sh) seat(g, x, y, sw, sh, r); for (let x = ix; x < w + sw; x += sw * 1.5) for (let y = gate - p * .5 - 2 - sh; y > -sh; y -= sh) seat(g, x, y, sw, sh, r);
    g.fillStyle = '#2a2d35'; g.fillRect(X1, gate - p * .5, wall, p);
    g.globalCompositeOperation = 'lighter'; spot(g, glow(), X1 + wall * .55, gate, wall * 2.6, wall * 2.6, .55); g.globalCompositeOperation = 'source-over';
    g.fillStyle = '#3a3f4a'; g.fillRect(X1 - 5, 0, 12, gate - p * .5); g.fillRect(X1 - 5, gate + p * .5, 12, h); g.fillStyle = '#dfeeff'; g.fillRect(X1 - 5, 0, 2.5, gate - p * .5); g.fillRect(X1 - 5, gate + p * .5, 2.5, h);
    g.globalCompositeOperation = 'lighter'; spot(g, glow(), X1 - 6, gate, p * 6, p * 3, .55); g.globalCompositeOperation = 'source-over';
  }
  const seat = (g, x, y, w, h, r) => { const q = .82 + r() * .3; g.fillStyle = `rgb(${92 * q | 0},${18 * q | 0},${28 * q | 0})`; pill(g, x, y + 1, w, h - 2, 3); g.fill(); g.fillStyle = `rgb(${128 * q | 0},${28 * q | 0},${40 * q | 0})`; pill(g, x + w * .66, y + 1, w * .34, h - 2, 2); g.fill() };
  const snap = () => { for (let k = 0; k <= N; k++) { pos[k] = Math.max(-9, k - ent); going[k] = 0 } };
  function move(dt) {
    let busy = false, head = -99;
    for (let k = 0; k <= N; k++) {
      const want = Math.max(k - ent < 0 ? -9 : 0, k - ent), lag = pos[k] - want; if (lag <= .001) { pos[k] = want; going[k] = 0; if (want > -3) head = want; continue }
      const gap = pos[k] - head; if (!going[k] && (gap > 1.3 || lag > 4 || want < 0)) going[k] = 1; if (going[k]) { pos[k] = Math.max(want, want < 0 ? -9 : Math.min(pos[k], head + .8), pos[k] - dt * Math.max(want < 0 ? 5 : 3.4, lag * .9)); if (gap <= 1.02 && lag < 4 && want >= 0) going[k] = 0 }
      if (pos[k] > -3) head = pos[k]; busy = true;
    }
    return busy;
  }
  function draw() {
    const { g, w, h, k } = fit(canvas); if (w < 40 || h < 40) return; if (w !== W || h !== H || !back) { W = w; H = h; plan(w, h); floor(w, h, k) }
    g.drawImage(back, 0, 0, w, h); const { at, s, size, p } = geo, set = people(), z = Math.max(size * 1.62, 9), t = performance.now() / 1000;
    let me; for (let i = N; i >= 0; i--) { const d = pos[i]; if (d <= -8.9 && i < N) continue; const [x, y, a] = at((ready && i === N ? Math.min(d, 0) : d) * s), fade = d < 0 ? clamp(1 + (d + 3) / 6 + .35) : 1; if (i === N) { me = [x, y]; g.globalCompositeOperation = 'lighter'; spot(g, glow(), x, y, z * 4, z * 4, .8); g.globalCompositeOperation = 'source-over' }
      const sway = going[i] ? Math.sin(t * 9 + i) * .13 : 0; g.save(); g.globalAlpha = fade; g.translate(x, y + off[i] * p * .32); g.rotate(a + tilt[i] + sway); g.drawImage(set[kind[i]], -z / 2, -z / 2, z, z); g.restore() }
    if (me) { const f = clamp(z * .42, 13, 17), tw = f * 2.7, th = f * 1.75, tx = clamp(me[0] - tw / 2, 6, w - tw - 6), above = me[1] - z * .6 - th - 7, ty = above > 5 ? above : me[1] + z * .6 + 7; g.fillStyle = '#8ccbff'; pill(g, tx, ty, tw, th, 7); g.fill(); g.fillStyle = '#04121f'; g.font = `600 ${f}px HG,Inter,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('You', tx + tw / 2, ty + th / 2 + .5) }
  }
  return {
    to(ahead, jump) { ent = N - ahead; if (jump || reduced) snap() }, atGate() { ready = true },
    frame(now) { const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; const b = !reduced && move(dt); draw(); return b }, draw,
  };
}

// ---- game 1, Light wave: tap as the light passes each of your three sticks ------------------------------------
function waveGame(env) {
  const LEN = 36, AT = [.2, .5, .8]; let beats = [], waves = [], crowd, W = 0, H = 0, say = [], hits = 0, streak = 0, best = 0, bg, fire = [0, 0, 0], K = 1; let img = null, still = null;
  env.hasView('201').then(y => y && pic(here(`views/${env.event.id}/201.webp`)).then(i => { img = i; still = null; env.redraw() }));
  function script(seed) {
    const r = rng(seed); beats = []; waves = []; let t = 2.4, n = 0;
    while (t < LEN - 1.6) { const hard = t / LEN, g = [.62, .54, .47, .41, .37][Math.min(4, Math.floor(hard * 4 + r() * 1.3))], dir = n % 2 ? -1 : 1, v = .3 / g; if (t + 2 * g > LEN - .6) break; waves.push({ t: t + g, v: v * dir }); (dir > 0 ? [0, 1, 2] : [2, 1, 0]).forEach((i, j) => beats.push({ t: t + j * g, i, w: n })); t += 2 * g + .8 + r() * .35; n++ }
  }
  const crest = (x, t) => { let v = 0; for (const w of waves) { if (Math.abs(t - w.t) > 2.4) continue; let c = .5 + (t - w.t) * w.v; if (env.reduced) c = Math.round((c - .5) / .1) * .1 + .5; v = Math.max(v, bell(x - c, .062)) } return v };
  function people(w, h) {
    const r = rng(4); crowd = []; const rows = 7; K = clamp(Math.min(w / 620, h / 560), .62, 1.75);
    for (let i = 0; i < rows; i++) { const q = i / (rows - 1), s = mix(15, 56, q ** 1.5) * K, y = mix(h * .47, h * .955, q ** 1.12), step = s * 1.32, n = Math.ceil(w / step) + 2; for (let j = 0; j < n; j++) crowd.push({ x: (j - .5 + (i % 2) * .5 + (r() - .5) * .3) * step, y: y + (r() - .5) * s * .3, s, q, lean: (r() - .5) * .3, on: r() < .9 && !(q > .55 && AT.some(a => Math.abs((j - .5) * step / w - a) < .115)), side: r() < .5 ? -1 : 1, up: r() * .3, ph: r() * 9 }) }
  }
  const heads = once(() => [0, 1, 2, 3].map(i => { const c = cv(120, 130), g = c.getContext('2d'); g.translate(60, 0); const body = p => { g.beginPath(); g.ellipse(0, 40, 21 + i % 2 * 2, 26, 0, 0, TAU); if (i === 1) g.ellipse(0, 58, 24, 30, 0, 0, TAU); if (i === 2) g.ellipse(0, 12, 10, 9, 0, 0, TAU); g.rect(-9, 55, 18, 25); g.moveTo(-54, 130); g.quadraticCurveTo(-52, 84, -20, 76); g.lineTo(20, 76); g.quadraticCurveTo(52, 84, 54, 130) };
    const rim = g.createLinearGradient(0, 0, 0, 100); rim.addColorStop(0, 'rgba(176,206,255,.6)'); rim.addColorStop(.45, 'rgba(150,180,235,.2)'); rim.addColorStop(1, 'rgba(150,180,235,.05)'); g.fillStyle = rim; body(); g.fill(); g.save(); g.translate(0, 2.4); g.scale(.975, 1); g.fillStyle = '#07080b'; body(); g.fill(); g.restore(); return c }));
  function stick(g, x, y, len, lean, lit, big) {
    g.save(); g.translate(x, y); g.rotate(lean); const w = big ? len * .17 : Math.max(1.6, len * .16); g.fillStyle = '#0c0d11'; pill(g, -w * .62, -len * .06, w * 1.24, len * .42, w * .4); g.fill();
    const L = Math.round(mix(104, 255, lit)); g.fillStyle = `rgb(${L * .93 | 0},${L * .98 | 0},${Math.min(255, L * 1.06) | 0})`; pill(g, -w / 2, -len * .72, w, len * .7, w / 2); g.fill();
    g.globalCompositeOperation = 'lighter'; spot(g, glow(), 0, -len * .4, len * (big ? 1.5 : 1.7) * (.55 + lit * .75), len * (2 + lit * .9), .12 + lit * .75); g.restore();
  }
  function stage(g, w, h) {
    if (!still || still.w !== w || still.h !== h) {
      const c = cv(w, h), q = c.getContext('2d'); q.fillStyle = '#05060a'; q.fillRect(0, 0, w, h);
      if (img) { const s = Math.max(w * 1.02 / img.width, h * .95 / img.height); q.drawImage(img, w / 2 - img.width * s * .5, Math.min(0, h * .33 - img.height * s * .3), img.width * s, img.height * s) }
      const f = q.createLinearGradient(0, 0, 0, h); f.addColorStop(0, 'rgba(3,4,8,.5)'); f.addColorStop(.3, 'rgba(3,4,8,.12)'); f.addColorStop(.6, 'rgba(3,4,8,.62)'); f.addColorStop(1, 'rgba(3,4,8,.96)'); q.fillStyle = f; q.fillRect(0, 0, w, h); still = { c, w, h };
    }
    g.drawImage(still.c, 0, 0, w, h);
  }
  function draw(c, t, small) {
    const { g, w, h } = fit(c); if (w < 10) return; if (w !== W || h !== H) { W = w; H = h; people(w, h) } stage(g, w, h); const calm = env.reduced;
    let row = -1; for (const p of crowd) {
      if (p.q !== row) { row = p.q; if (row > 0) { g.fillStyle = `rgba(4,5,9,${.16 + row * .1})`; g.fillRect(0, p.y - p.s, w, h) } }
      const v = crest(p.x / w, t), up = calm ? 0 : v, bob = calm ? 0 : Math.sin(t * 2.2 + p.ph) * p.s * .03, hx = p.x + p.side * p.s * .56, hy = p.y - p.s * (.42 + p.up + up * .62) + bob;
      if (p.on) { g.strokeStyle = '#06070a'; g.lineWidth = p.s * .17; g.lineCap = 'round'; g.beginPath(); g.moveTo(p.x + p.side * p.s * .5, p.y + p.s * .75); g.lineTo(hx, hy + p.s * .1); g.stroke(); stick(g, hx, hy, p.s * .72, p.lean * (1 - up), v * .95) }
      g.drawImage(heads()[Math.floor(p.ph * 4) % 4], p.x - p.s * .62, p.y - p.s * .52 + bob - up * p.s * .08, p.s * 1.24, p.s * 1.34);
    }
    const f = g.createLinearGradient(0, h * .72, 0, h); f.addColorStop(0, 'rgba(3,4,8,0)'); f.addColorStop(1, 'rgba(3,4,8,.8)'); g.fillStyle = f; g.fillRect(0, h * .72, w, h * .28);
    // your three sticks
    const len = clamp(Math.min(h * .24, w * .27), 40, 190), base = h * (small ? .95 : .885), R = Math.min(len * .37, w * .092);
    AT.forEach((ax, i) => {
      const x = ax * w, hot = fire[i] ? clamp(1 - (t - fire[i]) / .45) : 0, v = Math.max(crest(ax, t) * .8, hot), y = base - (calm ? 0 : v * len * .14), top = y - len * .4;
      if (!small) { const nb = beats.find(b => b.i === i && !b.r && b.t > t - .2), d = nb ? nb.t - t : 9; g.lineWidth = 3; g.strokeStyle = 'rgba(255,255,255,.34)'; g.beginPath(); g.arc(x, top, R * 1.5, 0, TAU); g.stroke(); if (d < .75 && d > -.12) { const k = calm ? (d < .1 ? 0 : d < .35 ? .33 : d < .6 ? .66 : 1) : clamp(d / .75); g.strokeStyle = `rgba(140,203,255,${1 - k * .55})`; g.lineWidth = 4; g.beginPath(); g.arc(x, top, R * (1.5 + k * 1.5), 0, TAU); g.stroke() }
        if (hot && !calm) { g.strokeStyle = `rgba(140,203,255,${hot})`; g.lineWidth = 5 * hot; g.beginPath(); g.arc(x, top, R * (1.5 + (1 - hot) * 1.1), 0, TAU); g.stroke() } }
      hand(g, x, y, len, v); stick(g, x, y, len, 0, Math.max(.42, v), true); grip(g, x, y, len);
    });
    if (small) return; for (const s of say) { const a = (t - s.t) / .7; if (a > 1) continue; const z = clamp(w * .028, 16, 26); g.globalAlpha = calm ? 1 : clamp((1 - a) * 2.2); g.font = `600 ${z}px HG,Inter,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = s.good ? '#fff' : '#b4bac6'; const y = base - len * .4 - R * 1.5 - z * 1.5 - (calm ? 0 : ease(a) * 12); g.shadowColor = 'rgba(0,0,0,.8)'; g.shadowBlur = 10; g.fillText(s.m, clamp(AT[s.i] * w, 54, w - 54), y); g.shadowBlur = 0; g.globalAlpha = 1 }
  }
  function hand(g, x, y, len, v) { const w = len * .3; const a = g.createLinearGradient(x - w * .7, 0, x + w * .7, 0); a.addColorStop(0, '#2d3645'); a.addColorStop(.2, '#0d0f14'); a.addColorStop(.8, '#0b0c10'); a.addColorStop(1, '#222a37'); g.fillStyle = a; g.beginPath(); g.moveTo(x - w * .42, y + len * .3); g.lineTo(x - w * .72, y + len * 2); g.lineTo(x + w * .72, y + len * 2); g.lineTo(x + w * .42, y + len * .3); g.fill() }
  function grip(g, x, y, len) {
    const w = len * .27, h = len * .33, t = y + len * .02, a = g.createLinearGradient(x - w / 2, 0, x + w / 2, 0); [[0, '#2b2624'], [.2, '#6a5247'], [.55, '#55413a'], [1, '#15100e']].forEach(([p, c]) => a.addColorStop(p, c));
    g.fillStyle = a; g.beginPath(); g.roundRect(x - w / 2, t, w, h, [w * .3, w * .3, w * .42, w * .42]); g.fill();
    const l = g.createLinearGradient(0, t, 0, t + h); l.addColorStop(0, 'rgba(214,232,255,.3)'); l.addColorStop(.25, 'rgba(214,232,255,0)'); l.addColorStop(1, 'rgba(0,0,0,.55)'); g.fillStyle = l; g.fill();
    g.strokeStyle = 'rgba(12,8,7,.42)'; g.lineWidth = Math.max(1, len * .009); g.lineCap = 'round'; for (let j = 1; j < 4; j++) { const q = t + h * (.02 + j * .235); g.beginPath(); g.moveTo(x - w * .4, q); g.quadraticCurveTo(x + w * .05, q + h * .035, x + w * .3, q - h * .01); g.stroke() }
  }
  const judge = (b, m, p, t) => { b.r = m; say = say.filter(s => s.i !== b.i); say.push({ m, i: b.i, t, good: p > 0 }); if (p) { env.add(p); hits++; streak++; best = Math.max(best, streak); fire[b.i] = t; env.sound('tap', [523, 659, 784][b.i] * (p > 60 ? 1 : .94)) } else streak = 0; env.note(streak > 2 ? `${streak} in a row` : '') };
  return {
    len: LEN, canvas: true,
    reset(s) { script(s); say = []; hits = streak = best = 0; fire = [0, 0, 0] },
    draw, preview(c) { waves = [{ t: 0, v: .5 }]; beats = []; draw(c, .1, true) }, idle(c, t) { draw(c, env.reduced ? 0 : t, false) },
    demo() { waves = Array.from({ length: 400 }, (_, i) => ({ t: 1.4 + i * 2.8, v: (i % 2 ? -1 : 1) * .5 })); beats = [] },
    tick(t) { for (const b of beats) if (!b.r && t > b.t + .19) { b.run = streak; judge(b, 'Missed', 0, t) } },
    down(t) {
      // a tap made in time can arrive after a slow frame has already called it missed: the time of the tap counts
      const late = beats.findLast?.(b => b.r === 'Missed' && t <= b.t + .19); if (late) { late.r = null; streak = late.run }
      const b = beats.find(b => !b.r); if (!b) return; const d = t - b.t, a = Math.abs(d); if (d < -.36) { streak = 0; env.add(-20); env.note(''); say = [{ m: 'Too soon', i: b.i, t }]; return } a <= .06 ? judge(b, 'Perfect', 100, t) : a <= .12 ? judge(b, 'Good', 60, t) : a <= .19 ? judge(b, 'Close', 30, t) : judge(b, 'Too soon', 0, t) },
    end: () => `${hits} of ${beats.length} lights, best run ${best}.`, info: t => { const b = beats.find(b => !b.r); return { next: b ? b.t - t : null, hits, total: beats.length } },
  };
}

// ---- game 2, Seat match: find the two cards from the same section --------------------------------------------
function matchGame(env) {
  const LEN = 45, SEC = ['201', '204', '207', '216', '219', '505', '517', '522']; let deck = [], open = [], lock = 0, found = 0, turns = 0, root, over = null, at = 0, seen = {}; const src = {};
  const got = Promise.all(SEC.map(s => env.hasView(s).then(y => y && pic(here(`views/${env.event.id}/${s}.webp`)).then(i => { if (i) src[s] = i })))).then(() => env.redraw());
  const mark = '<svg viewBox="0 0 30 26" aria-hidden="true"><path fill-rule="evenodd" d="M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.5 7l-4 3.6v5l4 3.6h7l4-3.6v-5l-4-3.6z"/></svg>';
  const label = c => c.done ? `Section ${c.s}, pair found` : c.up ? `Section ${c.s}` : `Card ${c.i + 1}, face down`;
  function paint(c) { const e = c.el; e.dataset.up = c.up || c.done ? 1 : 0; e.dataset.done = c.done ? 1 : 0; e.setAttribute('aria-label', label(c)); e.setAttribute('aria-disabled', !!(c.up || c.done)); const f = e.querySelector('.q-face'); if (c.up || c.done) { if (!f.firstChild) f.innerHTML = `${src[c.s] ? `<img src="${esc(src[c.s].src)}" alt="" draggable="false">` : `<i class="q-rows" style="--t:${SEC.indexOf(c.s) * 9 - 32}deg"></i>`}<b>${c.s}</b>` } else setTimeout(() => { if (!c.up && !c.done) f.innerHTML = '' }, 260) }
  const hide = () => { open.forEach(c => { c.up = false; paint(c) }); open = []; lock = 0 };
  function flip(c, t) {
    if (!env.live() || c.up || c.done) return; if (open.length === 2) hide(); c.up = true; open.push(c); paint(c); env.sound('card', 420);
    if (open.length < 2) return; turns++; const [a, b] = open;
    if (a.s === b.s) { a.done = b.done = true; paint(a); paint(b); open = []; found++; env.add(100); env.tell(`Pair found, section ${a.s}`); env.sound('tap', 660); env.note(`${found} of ${SEC.length} pairs`); if (found === SEC.length) { const left = Math.max(0, Math.ceil(LEN - t)); env.add(left * 20); over = left; env.finish(700) } } else { lock = t + .85 }
  }
  function build(host, live) {
    root = document.createElement('div'); root.className = 'q-cards'; root.setAttribute('role', 'group'); root.setAttribute('aria-label', 'Sixteen cards'); host.append(root);
    deck.forEach((c, i) => { c.i = i; const e = c.el = document.createElement('button'); e.type = 'button'; e.className = 'q-card'; e.tabIndex = i === at ? 0 : -1; e.innerHTML = `<span class="q-back">${mark}</span><span class="q-face"></span>`; e.addEventListener('pointerdown', v => { if (v.button) return; v.preventDefault(); e.focus({ preventScroll: true }); move(i, false); flip(c, env.time(v.timeStamp)) }); e.addEventListener('keydown', v => { const n = cols(), d = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -n, ArrowDown: n }[v.key]; if (d) { v.preventDefault(); const j = i + d; if (j >= 0 && j < 16) move(j, true) } else if ((v.key === ' ' || v.key === 'Enter') && !v.repeat) { v.preventDefault(); flip(c, env.time(v.timeStamp)) } }); e.addEventListener('click', v => { v.preventDefault(); if (v.detail === 0 && !c.up) flip(c, env.time()) }); root.append(e); if (!live) e.disabled = true; paint(c) });
  }
  const cols = () => getComputedStyle(root).gridTemplateColumns.split(' ').length, move = (j, f) => { deck[at].el.tabIndex = -1; at = j; deck[at].el.tabIndex = 0; if (f) deck[at].el.focus() };
  return {
    len: LEN, canvas: false, ready: got,
    reset(s) { const r = rng(s); deck = [...SEC, ...SEC].map(s => ({ s })); for (let i = 15; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]] } open = []; lock = found = turns = at = 0; over = null },
    mount(host, live) { root?.remove(); build(host, live) }, refresh() { deck.forEach(c => { if (c.el && (c.up || c.done)) { c.el.querySelector('.q-face').innerHTML = ''; paint(c) } }) }, demo() { this.reset(3); [1, 6, 11].forEach(i => { deck[i].done = true }) }, focus() { deck[at]?.el.focus({ preventScroll: true }) }, unmount() { root?.remove(); root = null },
    preview(c) { got.then(() => { const { g, w, h } = fit(c); g.fillStyle = '#0c0d11'; g.fillRect(0, 0, w, h); const n = 3, gp = 5, cw = (w - gp * (n - 1)) / n, ch = (h - gp) / 2; ['201', 0, '207', 0, '207', 0].forEach((s, i) => { const x = i % n * (cw + gp), y = Math.floor(i / n) * (ch + gp); g.save(); pill(g, x, y, cw, ch, 7); g.clip(); if (s && src[s]) cover(g, src[s], x, y, cw, ch, .35, .4); else { g.fillStyle = s ? '#7d2030' : '#23262e'; g.fillRect(x, y, cw, ch); if (!s) { const z = Math.min(cw, ch) * .4 / 30; g.translate(x + cw / 2 - 15 * z, y + ch / 2 - 13 * z); g.scale(z, z); g.fillStyle = '#c2354b'; g.fill(new Path2D('M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.5 7l-4 3.6v5l4 3.6h7l4-3.6v-5l-4-3.6z'), 'evenodd') } } g.restore() }) }) },
    tick(t) { if (lock && t > lock) hide() },
    end: () => over !== null ? `All 8 pairs with ${over} ${over === 1 ? 'second' : 'seconds'} left.` : `${found} of 8 pairs found.`, info: () => ({ found, turns, cards: deck.map(c => ({ s: c.s, up: !!c.up, done: !!c.done })) }),
  };
}

// ---- game 3, Free throw: hold, let go in the marked part ------------------------------------------------------
function throwGame(env) {
  const LEN = 40, G = 9.81, ANG = 55 * Math.PI / 180, RZ = 3.05, RR = .2286, BR = .12, Z0 = 2, SPOTS = [4.4, 5.1, 5.8, 6.5, 5.4], RISE = 1.05;
  let balls = [], hold = null, early = false, camT = 0, shot = 0, made = 0, clean = 0, run = 0, D = SPOTS[0], cam = D, net = 0, netT = 0, say = null, readyAt = 0, wall, fl, W = 0, H = 0, band;
  // the hoop stays where it is until the last ball thrown at it is through or away
  const spotAt = () => SPOTS[Math.floor(shot / 3) % SPOTS.length], waiting = () => balls.find(b => b.d !== spotAt() && (b.since ?? 0) < .35), open = t => t >= readyAt && !waiting() && Math.abs(cam - spotAt()) < .05;
  const ideal = d => Math.sqrt(G * d * d / (2 * Math.cos(ANG) ** 2 * (d * Math.tan(ANG) - (RZ - Z0)))), sweet = d => clamp((ideal(d) - 6.4) / 3.5), speed = (p, d) => { const e = p - sweet(d); return ideal(d) + .8 * e + 5 * e * Math.abs(e) };
  const launch = (p, d, t = 0) => { const v = speed(p, d); return { y: 0, z: Z0, vy: v * Math.cos(ANG), vz: v * Math.sin(ANG), d, t, touch: 0, in: 0, a: 0, spin: 7 } };
  function step(b, h) {                                                       // one slice of flight, in the plane of the hoop
    b.vz -= G * h; const pz = b.z; b.y += b.vy * h; b.z += b.vz * h; b.a += b.spin * h; const by = b.d + RR + .15;
    if (b.in) { if (b.z > RZ - .45) { b.vy *= 1 - 9 * h; b.y += (b.d - b.y) * 10 * h; if (b.vz < -2.6) b.vz = -2.6 } }
    else {
      if (b.vy > 0 && b.y + BR > by && b.y < by && b.z > 2.9 - BR && b.z < 3.95 + BR) { b.y = by - BR; b.vy *= -.62; b.touch = b.touch || 2; b.hit = 1 }
      for (const e of [b.d - RR, b.d + RR]) { const dy = b.y - e, dz = b.z - RZ, q = Math.hypot(dy, dz); if (q < BR + .01) { const ny = dy / q, nz = dz / q, vn = b.vy * ny + b.vz * nz; b.y = e + ny * (BR + .01); b.z = RZ + nz * (BR + .01); if (vn < 0) { b.vy -= 1.55 * vn * ny; b.vz -= 1.55 * vn * nz; b.vy *= .93; b.spin *= .5; b.hit = 1 } b.touch = 1 } }
      if (pz >= RZ && b.z < RZ && Math.abs(b.y - b.d) < RR) b.in = 1;
    }
    if (b.z < BR && b.vz < 0) { b.z = BR; b.vz *= -.62; b.vy *= .8; b.floor = (b.floor || 0) + 1 }
  }
  const outcome = (p, d) => { const b = launch(p, d); for (let i = 0; i < 900 && !b.floor; i++) step(b, 1 / 300); return b.in ? b.touch ? 2 : 3 : 0 };
  // the marks on the bar come from the same flight as the ball, so they are always true
  // harder still, and the ball goes in off the board: marked as well
  const bankOf = d => { let a = null, best = null; for (let p = sweet(d) + .06; p <= 1.001; p += .005) { if (outcome(p, d) === 2) { a ??= p; if (!best || p - a >= best[1] - best[0]) best = [a, p] } else a = null } return best };
  const bands = {}; const bandOf = d => bands[d] ??= (() => { const s = sweet(d), edge = (ok, dir) => { let p = s; while (p > 0 && p < 1 && ok(outcome(p + dir * .004, d))) p += dir * .004; return p }; return { lo: edge(v => v > 0, -1), hi: edge(v => v > 0, 1), a: edge(v => v === 3, -1), b: edge(v => v === 3, 1), bank: bankOf(d) } })();
  const power = t => { if (hold === null) return 0; const q = ((t - hold) / RISE) % 2, p = q > 1 ? 2 - q : q; return env.reduced ? Math.round(p * 24) / 24 : p };

  const skin = once(() => { const S = 132, out = []; for (let f = 0; f < 16; f++) { const c = cv(S, S), g = c.getContext('2d'), im = g.createImageData(S, S), an = f / 16 * Math.PI, ca = Math.cos(an), sa = Math.sin(an); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) { const x = (i + .5) / S * 2 - 1, y = 1 - (j + .5) / S * 2, r = x * x + y * y; if (r > 1) continue; const z = Math.sqrt(1 - r), Y = y * ca - z * sa, Z = y * sa + z * ca, X = x; const seam = Math.min(Math.abs(X), Math.abs(Y), Math.abs(Math.hypot(Math.abs(X) - 1.12, Z * .98) - .62)); const peb = .94 + .06 * Math.sin(X * 95) * Math.sin(Y * 95 + Z * 40), lit = .2 + .92 * Math.max(0, .24 * x + .8 * y + .5 * z), sp = Math.max(0, .15 * x + .82 * y + .55 * z) ** 26 * 70, k = clamp((seam - .018) / .02), e = clamp((1 - Math.sqrt(r)) * S / 2), q = (j * S + i) * 4; im.data[q] = (mix(20, 172, k) * peb) * lit + sp; im.data[q + 1] = (mix(15, 82, k) * peb) * lit + sp; im.data[q + 2] = (mix(14, 42, k) * peb) * lit + sp; im.data[q + 3] = 255 * e } g.putImageData(im, 0, 0); out.push(c) } return out });
  let F = 1, CX = 0, HZ = 0; const CB = 2.7, EZ = 1.9, HELD = 1.36; const P = (x, y, z) => { const d = Math.max(.35, y + CB); return [CX + x * F / d, HZ - (z - EZ) * F / d, F / d] };
  const size = (w, h) => { F = Math.min(w * 2.5, h * 1.16) * mix(1, (cam + CB) / (5.4 + CB), .45); CX = w / 2; HZ = h * .5 + F * .1 };
  // the bowl behind the hoop, out of focus: drawn tiny and scaled up
  function hall(w, h) {
    const k = 7, c = cv(w / k, h / k), g = c.getContext('2d'), r = rng(6), hz = HZ / k, ch = h / k, cw = w / k; g.fillStyle = '#07080b'; g.fillRect(0, 0, cw, ch);
    const up = x => ((x / cw - .5) * 2) ** 2 * hz * .16 * Math.min(1.6, w / h), band = (a, b, f) => { g.fillStyle = f; g.beginPath(); for (let x = 0; x <= cw; x += 2) g.lineTo(x, hz * a - up(x)); for (let x = cw; x >= -2; x -= 2) g.lineTo(x, hz * b - up(x)); g.fill() };
    for (const [a, b, n, q] of [[-.1, .33, 2100, .5], [.44, .72, 1700, .8], [.82, 1.12, 1500, 1]]) {
      band(a, b, `rgba(58,14,22,${.6 * q})`); for (let i = 0; i < n * cw / 130; i++) { const L = 26 + r() * 100 * q, x = r() * cw; if (x / cw * 11 % 1 < .07) continue; g.fillStyle = r() < .28 ? `rgba(140,32,47,${.8 * q})` : r() < .02 ? '#dcebff' : `rgba(${L + 14 | 0},${L | 0},${L | 0},.8)`; g.fillRect(x, hz * mix(a, b, r()) - up(x), 1, 1) }
    }
    band(.36, .385, '#cfe0f6'); band(.745, .785, '#4c6c92'); band(1.14, 1.3, '#0b0e14');
    const o = cv(w, h), q = o.getContext('2d'); q.imageSmoothingQuality = 'high'; const m = cv(cw / 1.6, ch / 1.6), mg = m.getContext('2d'); mg.imageSmoothingQuality = 'high'; mg.drawImage(c, 0, 0, m.width, m.height); q.drawImage(m, 0, 0, w, h); const v = q.createRadialGradient(w / 2, HZ * .7, h * .12, w / 2, HZ * .7, Math.max(w, h) * .8); v.addColorStop(0, 'rgba(4,5,8,.18)'); v.addColorStop(1, 'rgba(4,5,8,.86)'); q.fillStyle = v; q.fillRect(0, 0, w, h); return o;
  }
  const poly = (g, pts, f) => { g.fillStyle = f; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fill() };
  function wood(w, h) {
    const o = fl && fl.width === Math.round(w) && fl.height === Math.round(h) ? fl : cv(w, h), g = o.getContext('2d'); g.clearRect(0, 0, w, h); const near = -CB + .55, far = cam + 7, y1 = P(0, far, 0)[1], r = rng(12);
    g.fillStyle = '#6d4a30'; g.fillRect(0, y1, w, h - y1);
    for (let i = -130; i < 130; i++) { const x = i * .13, q = r(), a = P(x, near, 0), b = P(x + .13, near, 0), c = P(x + .13, far, 0), d = P(x, far, 0); if (Math.max(a[0], b[0], c[0], d[0]) < 0 || Math.min(a[0], b[0], c[0], d[0]) > w) { r(); continue } poly(g, [a, b, c, d], `rgb(${mix(142, 172, q) | 0},${mix(96, 118, q) | 0},${mix(60, 77, q) | 0})`) }
    // free throw lane in the seat red, lines in white; the end line lies 1.6 m behind the middle of the hoop
    const E = cam + 1.575, T = cam - 4.225, quad = (x0, x1, y0, y2, f) => { y0 = Math.max(near, y0); if (y2 > y0) poly(g, [P(x0, y0, 0), P(x1, y0, 0), P(x1, y2, 0), P(x0, y2, 0)], f) };
    quad(-2.45, 2.45, T, E, '#7a2029'); quad(-40, 40, E, far, '#54201f');
    const L = 'rgba(244,244,240,.92)'; quad(-2.45, -2.4, T, E, L); quad(2.4, 2.45, T, E, L); quad(-2.45, 2.45, T - .025, T + .025, L); quad(-7.5, 7.5, E, E + .05, L);
    const arc = (rad, cy, a0, a1) => { g.strokeStyle = L; for (let i = 0; i < 40; i++) { const u = mix(a0, a1, i / 40), v = mix(a0, a1, (i + 1) / 40), y0 = cy - Math.cos(u) * rad, y2 = cy - Math.cos(v) * rad; if (y0 < near || y2 < near) continue; const a = P(Math.sin(u) * rad, y0, 0), b = P(Math.sin(v) * rad, y2, 0); g.lineWidth = Math.max(1, .05 * a[2] * .55); g.beginPath(); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]); g.stroke() } }; arc(1.8, T, -Math.PI / 2, Math.PI / 2); arc(1.25, cam, -Math.PI / 2, Math.PI / 2); arc(6.75, cam, -1.35, 1.35);
    // floor light: a sheen from the lamps, dark toward the edges
    g.globalCompositeOperation = 'source-atop'; const s = P(0, cam, 0); spot(g, glow(), s[0], s[1] + (h - s[1]) * .22, w * 1.1, (h - s[1]) * 2, .3); const v = g.createRadialGradient(w / 2, s[1] + 20, h * .1, w / 2, s[1] + 20, Math.max(w * .62, h * .62)); v.addColorStop(0, 'rgba(6,5,8,.12)'); v.addColorStop(1, 'rgba(6,5,8,.8)'); g.fillStyle = v; g.fillRect(0, y1, w, h - y1); g.globalCompositeOperation = 'source-over'; return o;
  }
  function hoopBack(g) {
    const by = cam + RR + .15, q = (x, y, z) => P(x, y, z), rect = (x0, x1, z0, z1, y, f, r = 0) => { const a = q(x0, y, z1), b = q(x1, y, z0); g.fillStyle = f; pill(g, a[0], a[1], b[0] - a[0], b[1] - a[1], r); g.fill() };
    const s0 = P(0, by + 2.1, 0); spot(g, shade(), s0[0], s0[1], 2.6 * s0[2], .7 * s0[2], .9); rect(-.42, .42, 0, 1.15, by + 1.7, '#111319', 6); rect(-.36, .36, .1, 1.05, by + 1.69, '#1a1d25', 5); rect(-.11, .11, 1.1, 3.3, by + 1.9, '#20242c', 3);
    poly(g, [q(-.09, by + 1.9, 3.3), q(.09, by + 1.9, 3.3), q(.09, by + .05, 3.05), q(-.09, by + .05, 3.05)], '#2a2f39'); rect(-.3, .3, 2.98, 3.42, by + .06, 'rgba(24,27,34,.85)', 3);
    const a = q(-.9, by, 3.95), b = q(.9, by, 2.9), bw = b[0] - a[0], bh = b[1] - a[1], u = a[2]; g.save(); pill(g, a[0], a[1], bw, bh, .03 * u); g.clip(); g.fillStyle = 'rgba(196,216,240,.13)'; g.fillRect(a[0], a[1], bw, bh); g.fillStyle = 'rgba(255,255,255,.075)'; g.beginPath(); g.moveTo(a[0] + bw * .1, a[1]); g.lineTo(a[0] + bw * .42, a[1]); g.lineTo(a[0] + bw * .12, b[1]); g.lineTo(a[0], b[1]); g.lineTo(a[0], a[1] + bh * .3); g.fill(); g.restore();
    g.strokeStyle = '#eef1f5'; g.lineWidth = .05 * u; pill(g, a[0] + .02 * u, a[1] + .02 * u, bw - .04 * u, bh - .04 * u, .02 * u); g.stroke(); const c = q(-.295, by, 3.5), d = q(.295, by, 3.05); g.lineWidth = .045 * u; g.strokeRect(c[0], c[1], d[0] - c[0], d[1] - c[1]); g.fillStyle = '#5e1c29'; pill(g, a[0] - .015 * u, b[1] - .035 * u, bw + .03 * u, .075 * u, .02 * u); g.fill();
    const e = q(0, by - .07, RZ); g.fillStyle = '#a83a2c'; pill(g, e[0] - .09 * e[2], e[1] - .03 * e[2], .18 * e[2], .13 * e[2], 3); g.fill(); ring(g, 1);
  }
  const NZ = [0, .1, .2, .3, .41], NR = [1, .84, .7, .6, .56];
  function ring(g, back) {                                                   // half the rim and half the net, so that the ball passes between
    const t = netT, sw = net * Math.sin(t * 19) * Math.exp(-t * 4.2), puff = net * Math.exp(-t * 7), n = 14, pt = (i, k) => { const a = i / n * TAU, s = RR * (NR[k] + (k ? puff * .3 * k / 4 : 0)); return P(Math.cos(a) * s, cam + Math.sin(a) * s, RZ - NZ[k] * (1 - puff * .22 + sw * .12) + (k === 4 ? sw * .05 : 0)) };
    g.lineCap = 'round'; g.strokeStyle = back ? 'rgba(178,184,194,.6)' : 'rgba(240,243,248,.94)'; g.lineWidth = Math.max(1, .012 * P(0, cam, RZ)[2]); g.beginPath();
    for (let i = 0; i < n; i++) { const half = Math.sin((i + .01) / n * TAU) > 0; if (half !== !!back) continue; for (const d of [1, -1]) for (let k = 0; k < 4; k++) { const j = i + (k % 2 ? .5 : 0), a = pt(j, k), b = pt(j + d * .5, k + 1); g.moveTo(a[0], a[1]); g.lineTo(b[0], b[1]) } } g.stroke();
    const c = P(0, cam, RZ), y0 = P(0, cam - RR, RZ), y1 = P(0, cam + RR, RZ), ry = Math.abs(y0[1] - y1[1]) / 2; g.strokeStyle = back ? '#8d2f25' : '#d4513a'; g.lineWidth = Math.max(2, .026 * c[2]); g.beginPath(); g.ellipse(c[0], (y0[1] + y1[1]) / 2, RR * c[2], ry, 0, back ? Math.PI : 0, back ? TAU : Math.PI); g.stroke(); if (!back) { g.strokeStyle = 'rgba(255,214,196,.55)'; g.lineWidth = Math.max(.8, .007 * c[2]); g.beginPath(); g.ellipse(c[0], (y0[1] + y1[1]) / 2 - .006 * c[2], RR * c[2], ry, 0, .5, Math.PI - .9); g.stroke() }
  }
  function ball(g, b, a = 1) { const lift = b.age < .16 ? (Z0 - HELD) * (1 - b.age / .16) ** 2 : 0, [x, y, u] = P(0, b.y, b.z - lift), r = BR * u, f = skin()[((Math.floor(b.a / Math.PI * 16) % 16) + 16) % 16]; g.globalAlpha = a; g.drawImage(f, x - r, y - r, r * 2, r * 2); g.globalAlpha = 1 }
  const under = (g, b, a = 1) => { const [x, y, u] = P(0, b.y, 0), s = 1 + b.z * .25; spot(g, shade(), x, y, BR * 3 * u * s, BR * .9 * u * s, a * clamp(1 - b.z * .13, .25, 1)) };
  function draw(c, t, small) {
    const { g, w, h } = fit(c); if (w < 10) return; const want = waiting() ? cam : spotAt(), gap = clamp(t - camT, 0, .2); camT = t; if (cam !== want && !small) cam = env.reduced || Math.abs(cam - want) < .004 ? want : want + (cam - want) * Math.exp(-gap * 9);
    const moved = W !== w || H !== h || fl?.cam !== cam; size(w, h); if (small) { F *= 1.9; HZ = h * .5 + F * .19 } if (W !== w || H !== h) { W = w; H = h; wall = hall(w, h) } if (moved) { fl = wood(w, h); fl.cam = cam }
    g.drawImage(wall, 0, 0, w, h); g.drawImage(fl, 0, 0, w, h); for (const b of balls) under(g, b, b.f ?? 1); if (open(t) || small) under(g, { y: 0, z: HELD });
    const over = [], mid = [], behind = []; for (const b of balls) (b.y > cam + .4 ? behind : b.z < RZ + .05 && Math.abs(b.y - cam) < .34 && b.z > 2.4 ? mid : over).push(b);
    behind.forEach(b => ball(g, b, b.f)); hoopBack(g); over.filter(b => b.y > cam).forEach(b => ball(g, b, b.f)); mid.forEach(b => ball(g, b, b.f)); ring(g, 0); over.filter(b => b.y <= cam).forEach(b => ball(g, b, b.f));
    if (small) return;
    if (env.reduced && say && t - say.t < 1.1) { g.fillStyle = 'rgba(255,255,255,.6)'; for (const [y, z] of say.path) { const q = P(0, y, z); g.beginPath(); g.arc(q[0], q[1], Math.max(1.5, .022 * q[2]), 0, TAU); g.fill() } }
    const p = power(t); if (open(t) || hold !== null) { const k = env.reduced ? 0 : p; ball(g, { y: -.1 * k, z: HELD - .09 * k, a: .5 }) }
    // the bar beside the ball
    const q = P(0, 0, HELD), bh = clamp(h * .34, 120, 300), bw = 16, x = Math.min(w - 62, q[0] + BR * q[2] + 34), y = Math.min(h - 18, q[1] + BR * q[2] + 8), m = v => y - v * bh; band = bandOf(waiting()?.d ?? want);
    g.fillStyle = 'rgba(8,9,13,.78)'; pill(g, x - 5, y - bh - 5, bw + 10, bh + 10, 13); g.fill(); g.fillStyle = 'rgba(255,255,255,.15)'; pill(g, x, y - bh, bw, bh, 8); g.fill();
    g.fillStyle = 'rgba(255,255,255,.62)'; pill(g, x, m(band.hi), bw, m(band.lo) - m(band.hi), 3); g.fill(); if (band.bank && band.bank[0] > band.hi + .01) { pill(g, x, m(band.bank[1]), bw, m(band.bank[0]) - m(band.bank[1]), 3); g.fill() } g.fillStyle = '#8ccbff'; g.fillRect(x, m(band.b), bw, m(band.a) - m(band.b));
    if (hold !== null) { g.fillStyle = '#fff'; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 6; pill(g, x - 9, m(p) - 3.5, bw + 18, 7, 3.5); g.fill(); g.shadowBlur = 0 }
    if (say && t - say.t < 1.1) { const a = (t - say.t) / 1.1, s = P(0, cam, 4.02), z = clamp(w * .032, 20, 34); g.globalAlpha = env.reduced ? 1 : clamp((1 - a) * 3); g.font = `600 ${z}px HG,Inter,system-ui,sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillStyle = say.p ? '#fff' : '#c3c8d2'; g.shadowColor = 'rgba(0,0,0,.85)'; g.shadowBlur = 12; g.fillText(say.m, w / 2, Math.max(z + 64, s[1] - 12)); g.shadowBlur = 0; g.globalAlpha = 1 }
  }
  function result(b, t) { const add = b.in ? (b.touch ? 2 : 3) + (run >= 2 ? 1 : 0) : 0; if (b.in) { run++; made++; if (!b.touch) clean++; env.add(add); net = 1; netT = 0; env.sound('net') } else run = 0; const far = b.y > b.d; say = { t, p: add, path: b.path || [], m: b.in ? `${b.touch === 2 ? 'Off the board' : b.touch ? 'Off the rim, in' : 'Clean'}, +${add}` : b.p < bandOf(b.d).lo ? 'Too soft' : 'Too hard' }; b.told = 1; env.note(run > 1 ? `${run} in a row` : ''); env.tell(say.m) }
  return {
    len: LEN, canvas: true, draw,
    reset() { balls = []; hold = null; early = false; cam = SPOTS[0]; camT = 0; shot = made = clean = run = 0; net = 0; say = null; readyAt = 0 },
    demo() { this.reset() }, idle(c, t) { draw(c, 0, false) }, preview(c) { cam = 5.1; const b = launch(sweet(5.1), 5.1); for (let i = 0; i < 280; i++) step(b, 1 / 300); balls = [b]; draw(c, 0, true); balls = [] },
    tick(t, dt) {
      netT += dt; for (const b of balls) { b.age = (b.age || 0) + dt; b.acc = (b.acc || 0) + dt; while (b.acc > 1 / 300) { b.acc -= 1 / 300; step(b, 1 / 300); if (b.hit) { b.hit = 0; env.sound('rim') } } if (!b.told && (b.in || b.z < RZ - .5 && b.vz < 0)) result(b, t); if (b.told) b.since = (b.since || 0) + dt; if (b.floor) b.f = clamp((b.f ?? 1) - dt * 1.7) }
      balls = balls.filter(b => (b.f ?? 1) > 0); if (early && open(t) && t < LEN) { early = false; hold = t }   // pressed before the ball was back: starts now
    },
    down(t) { if (hold !== null || t >= LEN) return; if (open(t)) hold = t; else early = true },
    up(t) {
      early = false; if (hold === null) return; if (t - hold < .06) { hold = null; return } const p = power(t), d = spotAt(); hold = null; const b = launch(p, d, t); b.p = p; shot++; readyAt = t + .55;
      if (env.reduced) { b.path = []; for (let i = 0; i < 900 && !b.floor && !(b.in && b.z < 2.75); i++) { step(b, 1 / 300); if (i % 22 === 0) b.path.push([b.y, b.z]) } b.d = d; result(b, t); readyAt = t + 1.1 } else balls.push(b);
    },
    cancel() { hold = null; early = false }, rest() { balls = []; hold = null; early = false; say = null },
    // a ball in the air when time runs out still counts
    wait: () => balls.some(b => !b.told), end: () => `${made} of ${shot} in, ${clean} clean.`, info: t => ({ power: power(t), holding: hold !== null, ready: open(t), cam, aim: spotAt(), flying: balls.filter(b => !b.told).map(b => b.d), band: bandOf(spotAt()), shot, made, clean }),
  };
}

const INFO = {
  wave: { name: 'Light wave', make: waveGame, line: 'Tap when the light reaches each of your sticks.', how: 'A wave of light crosses the crowd. Tap anywhere, or press Space, as it reaches each of your three sticks.', rule: 'Best timing 100, good 60, close 30. A tap with no light near costs 20.', secs: 36 },
  match: { name: 'Seat match', make: matchGame, line: 'Find the two cards from the same section.', how: 'Turn two cards at a time and find the pairs. Tap a card, or use the arrow keys and Space.', rule: '100 for a pair. Find all 8 and each second left adds 20.', secs: 45 },
  throw: { name: 'Free throw', make: throwGame, line: 'Hold, then let go in the blue part.', how: 'Hold anywhere, or hold Space, and let go when the marker is in the blue part of the bar.', rule: 'Blue is a clean shot, 3 points. White goes in off the rim or board, 2. From three in a row, 1 more each. You move every 3 shots.', secs: 40 },
};
const keys = () => matchMedia('(any-hover:hover)').matches, how = g => INFO[g].how.replace(keys() ? '' : / *,? or (press|hold) Space,?|,? or use the arrow keys and Space/, '');
const nth = i => i + 1 + (['st', 'nd', 'rd'][i] || 'th');

// ---- the page ---------------------------------------------------------------------------------------------------
export function openQueue({ host, event, playerName = '', reduced = false, sound = false, onSound = () => {}, onEnter = () => {}, onLeave = () => {}, onDevice = null }) {
  const all = places(), rec = all[event.id] || { s: Math.floor(Math.random() * 2 ** 32), t: Date.now(), in: false };
  const line = makeLine(rec.s); let gone = false, game = null, G = null, phase = 'idle', score = 0, shown = -1, isReady = false, ahead = line.n, ac, tab = 'wave', fresh = null, raf = 0, base = 0, stopAt = 0, lastT = 0, slow = 16, seen = 0, from = null, saidAt = line.n, title = null, endAt = 0, pending = null, opened = Date.now(), rung = 0, again = 0, lineAt = 0, doneAt = 0;
  if (rec.in) { let off = false; queueMicrotask(() => off || onEnter()); return { destroy() { off = true }, state: () => ({ passed: true, ready: true, ahead: 0, total: line.n, left: 0, game: null }), place: () => ({ ...rec }) } }
  setPlace(event.id, rec);
  const root = document.createElement('div'); root.className = 'q-root'; root.dataset.view = 'room'; if (reduced) root.dataset.calm = '';
  const back = '<svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 4l-6 6 6 6"/></svg>';
  root.innerHTML = `
  <header class="q-bar"><button type="button" class="q-btn q-quiet q-backb" data-q="back">${back}<span></span></button><p class="q-title"></p><button type="button" class="q-btn q-quiet q-sound" data-q="sound" aria-pressed="${!!sound}">Sound ${sound ? 'on' : 'off'}</button>${onDevice ? `<button type="button" class="q-btn q-quiet q-device" data-q="device" aria-haspopup="dialog" aria-label="Continue on another device"><svg width="24" height="20" viewBox="0 0 24 20" aria-hidden="true"><rect x="1" y="2" width="15" height="11" rx="2.5" fill="none" stroke="currentColor" stroke-width="2"/><rect x="13" y="6" width="10" height="13" rx="3" fill="currentColor"/></svg><span>Continue on another device</span></button>` : ''}<button type="button" class="q-btn q-quiet q-skip" data-q="enter">Skip the line</button></header>
  <section class="q-place" aria-label="Your place in line">
    <p class="q-ev">${event.img ? `<i class="q-pic"><img src="${esc(event.img)}" alt=""></i>` : ''}<span><b>${esc(event.name)}</b><span>${esc([event.kind, event.date].filter(Boolean).join(', ').replace(/ ([ap]m)/, '\u00a0$1'))}</span></span></p>
    <h1 tabindex="-1"><b class="q-num"></b><span class="q-of"></span></h1>
    <div class="q-prog" role="progressbar" aria-label="Your way to the front" aria-valuemin="0" aria-valuemax="${line.n}"><i></i></div>
    <p class="q-eta"></p><button type="button" class="q-btn q-go" data-q="enter" hidden>Choose your seats</button>
    <p class="q-note">Sample line. Nobody else is really waiting.</p>
  </section>
  <div class="q-line"><canvas aria-hidden="true"></canvas></div>
  <section class="q-games" aria-labelledby="q-gh"><h2 id="q-gh">Play while you wait</h2><div>${GAMES.map(g => `<button type="button" class="q-game" data-game="${g}"><canvas aria-hidden="true"></canvas><span><b>${INFO[g].name}</b><span>${INFO[g].line}</span><span class="q-best"></span></span></button>`).join('')}</div></section>
  <section class="q-stage" aria-label="Game" hidden><div class="q-scene" tabindex="0" role="application"><canvas></canvas></div>
    <div class="q-hud" hidden><p><b class="q-secs"></b><span>seconds</span></p><p class="q-run" aria-hidden="true"></p><p><b class="q-score">0</b><span>score</span></p><i class="q-clock"><i></i></i></div><div class="q-over"></div></section>
  <section class="q-board" aria-labelledby="q-bh"><h2 id="q-bh">Best scores</h2><div class="q-tabs" role="group" aria-label="Game">${GAMES.map(g => `<button type="button" data-tab="${g}">${INFO[g].name}</button>`).join('')}</div><div class="q-list"></div><p class="q-dev">Scores on this device</p></section>
  <p class="q-live" role="status" aria-live="polite"></p>`;
  host.append(root); const $ = s => root.querySelector(s), lv = lineView($('.q-line canvas'), line, reduced), over = $('.q-over'), scene = $('.q-scene'), can = $('.q-scene canvas'), tell = m => { $('.q-live').textContent = m };
  const has = views(event.id), made = {}; const T = (at = performance.now()) => (at - base) / 1000;
  const env = {
    event, reduced, tell, hasView: s => has.then(v => !!v[s]), redraw: () => { if (gone) return; if (game && G?.refresh) G.refresh(); else if (game && phase !== 'play') paint(); else if (!game) previews() }, live: () => phase === 'play', time: at => T(at > 0 ? at : undefined),
    add: n => { score = Math.max(0, score + n); $('.q-score').textContent = num(score) }, note: m => { $('.q-run').textContent = m }, finish: ms => { endAt = T() + ms / 1000 },
    sound(k, f) { if (!sound || !ac) return; const t = ac.currentTime, g = ac.createGain(); g.connect(ac.destination); if (k === 'net' || k === 'card') { const n = ac.createBufferSource(), b = ac.createBuffer(1, ac.sampleRate * .22, ac.sampleRate), d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 2; n.buffer = b; const q = ac.createBiquadFilter(); q.type = 'bandpass'; q.frequency.value = k === 'net' ? 3200 : 1500; n.connect(q).connect(g); g.gain.value = k === 'net' ? .35 : .14; n.start() } else { const o = ac.createOscillator(); o.type = k === 'rim' ? 'triangle' : 'sine'; o.frequency.value = k === 'rim' ? 310 : f; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.18, t + .008); g.gain.exponentialRampToValueAtTime(.0001, t + (k === 'rim' ? .13 : .3)); o.connect(g); o.start(); o.stop(t + .32) } },
  };
  const play = g => made[g] ??= INFO[g].make(env);
  // the pictures on the cards come from the games themselves
  const previews = () => { root.querySelectorAll('.q-game canvas').forEach((c, i) => { if (c.clientWidth) (made['_' + GAMES[i]] ??= INFO[GAMES[i]].make({ ...env, redraw: () => env.redraw(), reduced: true })).preview(c) }) };

  // ---- place in line
  function place(jump) {
    const s = (Date.now() - rec.t) / 1000; if (s < 0) { rec.t = Date.now(); setPlace(event.id, rec) } ahead = isReady ? 0 : line.ahead(Math.max(0, s)); const left = line.left(s);
    if (ahead !== shown) { lv.to(ahead, jump || shown < 0); shown = ahead; $('.q-num').textContent = ahead ? num(ahead) : ''; $('.q-of').textContent = ahead === 1 ? 'person ahead of you' : 'people ahead of you'; const p = $('.q-prog'); p.setAttribute('aria-valuenow', line.n - ahead); p.setAttribute('aria-valuetext', ahead ? `${ahead} people ahead of you` : 'It is your turn'); p.firstChild.style.transform = `scaleX(${clamp(1 - ahead / line.n)})` }
    const e = says(left); if (ahead && $('.q-eta').textContent !== e) $('.q-eta').textContent = e;
    if (ahead && saidAt - ahead > line.n / 4) { saidAt = ahead; if (phase !== 'play') tell(`${ahead} people ahead of you. ${e}.`) }
    if (!ahead && !isReady) { isReady = true; lv.atGate(); root.dataset.ready = ''; $('.q-num').textContent = ''; $('.q-eta').textContent = 'We hold your place. Take your time.'; $('.q-go').hidden = false; $('.q-skip').hidden = true; turn(); tell('Your turn is ready. You can choose your seats now.'); if (document.hidden && title === null) { title = document.title; document.title = 'Your turn is ready' } if (phase === 'done') result(); if (Date.now() - opened > 1500) call() }
  }
  const turn = () => { if (isReady) $('.q-of').textContent = game ? 'Your turn is ready' : 'It’s your turn' };
  const tick = setInterval(() => place(document.hidden), 200);

  // ---- scores
  function board() {
    const g = game || tab, list = scores()[g]; root.querySelectorAll('.q-tabs button').forEach(b => b.setAttribute('aria-pressed', b.dataset.tab === g)); $('#q-bh').textContent = game ? `${INFO[g].name}, best scores` : 'Best scores';
    $('.q-list').innerHTML = list.length ? `<ol>${list.map((r, i) => `<li${fresh && fresh.g === g && fresh.i === i ? ' data-new' : ''}><span>${i + 1}</span><b>${esc(r.n)}</b>${fresh && fresh.g === g && fresh.i === i ? '<em>New</em>' : ''}<span>${num(r.s)}</span></li>`).join('')}</ol>` : `<p class="q-none"><b>No scores yet</b>Play ${INFO[g].name} and yours is the first one here.</p>`;
    root.querySelectorAll('.q-game').forEach(b => { const s = scores()[b.dataset.game][0]; b.querySelector('.q-best').textContent = s ? `Best ${num(s.s)}` : `${INFO[b.dataset.game].secs} seconds` });
  }

  // ---- one game, from start to end
  function paint() { if (!G) return; const c = can; if (G.canvas) phase === 'idle' ? G.idle(c, T()) : G.draw(c, lastT, false) }
  function openGame(g, el) {
    from = g; game = g; tab = g; fresh = null; G = play(g); phase = 'idle'; score = 0; root.dataset.view = 'play'; root.dataset.phase = 'idle'; $('.q-games').hidden = true; $('.q-stage').hidden = false; $('.q-title').textContent = INFO[g].name; bar(); turn(); board(); base = performance.now(); G.demo(); can.hidden = !G.canvas; scene.tabIndex = G.canvas ? 0 : -1; scene.setAttribute('role', G.canvas ? 'application' : 'group'); if (G.mount) G.mount(scene, false); $('.q-hud').hidden = true;
    scene.setAttribute('aria-label', `${INFO[g].name}. ${how(g)}`); over.innerHTML = `<div class="q-say"><h2>${INFO[g].name}</h2><p>${how(g)}</p><p class="q-rule">${INFO[g].rule}</p><div class="q-acts"><button type="button" class="q-btn q-main" data-q="start">Start</button><span class="q-rule">${INFO[g].secs} seconds</span></div></div>`;
    window.scrollTo?.(0, 0); if (!reduced) $('.q-stage').animate([{ opacity: 0, transform: 'scale(.965)' }, { opacity: 1, transform: 'none' }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' }); paint(); over.querySelector('button').focus({ preventScroll: true }); wake();
  }
  function closeGame() { if (!game) return; saveTyped(); G.unmount?.(); G.cancel?.(); G = null; game = null; phase = 'idle'; root.dataset.view = 'room'; delete root.dataset.phase; $('.q-games').hidden = false; $('.q-stage').hidden = true; $('.q-title').textContent = ''; bar(); turn(); board(); place(true); lv.draw(); previews(); root.querySelector(`[data-game="${from}"]`).focus({ preventScroll: true }); wake() }
  function start() {
    saveTyped(); fresh = null; score = 0; endAt = 0; phase = 'play'; root.dataset.phase = 'play'; $('.q-score').textContent = '0'; $('.q-run').textContent = ''; $('.q-hud').hidden = false; over.innerHTML = ''; G.reset(Math.floor(Math.random() * 2 ** 32)); if (G.mount) G.mount(scene, true); window.scrollTo?.(0, 0); board(); base = performance.now(); lastT = 0; $('.q-secs').textContent = G.len; $('.q-clock i').style.transform = 'none'; G.focus ? G.focus() : scene.focus({ preventScroll: true }); tell('Go'); wake();
  }
  function pause() { if (phase !== 'play') return; phase = 'pause'; root.dataset.phase = 'pause'; stopAt = performance.now(); G.cancel?.(); over.innerHTML = '<div class="q-say"><h2>Paused</h2><p>Your score and the time are kept.</p><div class="q-acts"><button type="button" class="q-btn q-main" data-q="resume">Continue</button></div></div>'; over.querySelector('button').focus({ preventScroll: true }) }
  function resume() { base += performance.now() - stopAt; phase = 'play'; root.dataset.phase = 'play'; over.innerHTML = ''; G.focus ? G.focus() : scene.focus({ preventScroll: true }); wake() }
  function finish() { phase = 'done'; doneAt = performance.now(); root.dataset.phase = 'done'; G.rest?.(); if (G.canvas) paint(); $('.q-hud').hidden = true; const r = rankOf(game, score), me = cleanName(String(playerName).trim().split(/\s+/)[0]); pending = null; if (r >= 0) { if (me) fresh = put(game, me, score); else pending = { g: game, s: score, r } } else fresh = null; result(true); board() }
  function result(first) {
    const r = fresh ? fresh.i : pending ? pending.r : -1, worst = scores()[game].at(-1), kept = over.querySelector('input')?.value, was = !first && over.contains(document.activeElement) ? document.activeElement : null, caret = was?.selectionStart;
    const rank = r === 0 ? (scores()[game].length > (fresh ? 1 : 0) ? 'The best score on this device.' : 'The first score on this device.') : r > 0 ? `${nth(r)} on this device.` : score ? `Not in the best ${CAP}. ${nth(CAP - 1)} place is ${num(worst?.s ?? 0)}.` : 'No points this time. Have another go.';
    over.innerHTML = `<div class="q-say"><h2><b>${num(score)}</b> <span>${score === 1 ? 'point' : 'points'}</span></h2><p>${rank}</p><p class="q-rule">${G.end()}</p>${pending ? `<form class="q-name"><label for="q-n">Your name for the list</label><div><input id="q-n" maxlength="14" autocomplete="given-name" spellcheck="false" value="${esc(kept ?? scores().name)}"><button class="q-btn q-quiet">Save score</button></div></form>` : ''}<div class="q-acts">${isReady ? '<button type="button" class="q-btn q-main" data-q="enter">Choose your seats</button>' : ''}<button type="button" class="q-btn ${isReady ? 'q-quiet' : 'q-main'}" data-q="start">Play again</button><button type="button" class="q-btn q-quiet" data-q="back">Other games</button></div></div>`;
    if (was) { const e = over.querySelector(was.id ? '#q-n' : `[data-q=${was.dataset.q}]`); e?.focus({ preventScroll: true }); if (was.id) e?.setSelectionRange(caret, caret) }
    if (first) { tell(`Time. ${num(score)} points. ${rank}`); over.querySelector(pending && matchMedia('(hover:hover)').matches ? 'input' : '[data-q=start]').focus({ preventScroll: true }) }
  }
  const put = (g, n, s) => { const i = addScore(g, n, s); return { g, i, t: scores()[g][i]?.t } };
  function saveTyped() { if (!pending) return false; const n = cleanName(over.querySelector('input')?.value); if (!n) return false; fresh = put(pending.g, n, pending.s); pending = null; return true }

  // ---- frames only while something moves
  function frame(now) {
    raf = 0; if (gone) return; let more = false; const side = game && $('.q-line').clientHeight > 40;
    if (side && now - lineAt > 45) { lineAt = now; lv.frame(now) }
    if (game) {
      const t = T(now); if (phase === 'play') { const dt = clamp(t - lastT, 0, .25); if (lastT) { slow = mix(slow, dt * 1000, .08); if (++seen > 24 && slow > 30 && fine > .45) { fine *= .75; seen = 0 } } lastT = Math.max(lastT, t); G.tick(lastT, dt); if (G.canvas) G.draw(can, lastT, false); const s = Math.max(0, Math.ceil(G.len - t)), e = $('.q-secs'); if (e.textContent !== '' + s) e.textContent = s; $('.q-clock i').style.transform = `scaleX(${clamp(1 - t / G.len)})`; more = true; if (endAt ? t > endAt : t >= G.len && (!G.wait?.() || t > G.len + 3)) { more = false; finish() } }
      else if (phase === 'idle' && G.canvas && !reduced && game === 'wave') { G.idle(can, t); more = true }
      if (side && !reduced) more = true;
    } else { lv.frame(now); more = !reduced }
    if (more) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && !gone) raf = requestAnimationFrame(frame) };
  const bar = () => { const t = $('.q-backb span').textContent = game ? 'Waiting room' : 'All events'; $('.q-backb').setAttribute('aria-label', game ? `Back to the ${t.toLowerCase()}` : t) };
  // the bell for one's turn: three rising notes that ring out. Heard in another tab too; once more after seven seconds if nobody came back
  function bell(loud = .3) {
    if (!sound || gone || !wakeSound() || !ac) return; const t = ac.currentTime + .05, out = ac.createDynamicsCompressor(); out.connect(ac.destination); rung++;
    [[0, 659.26], [.17, 830.61], [.34, 987.77], [.34, 1318.51]].forEach(([d, f], i) => [[1, 1, 1.9], [2.01, .32, 1.1], [3.02, .12, .6]].forEach(([k, v, len]) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = f * k; g.gain.setValueAtTime(.0001, t + d); g.gain.exponentialRampToValueAtTime(loud * v * (i === 3 ? .6 : 1), t + d + .012); g.gain.exponentialRampToValueAtTime(.0001, t + d + len); o.connect(g).connect(out); o.start(t + d); o.stop(t + d + len + .05) }));
  }
  function call() { bell(); try { navigator.userActivation?.hasBeenActive && navigator.vibrate?.([180, 90, 180, 90, 320]) } catch { } again = setTimeout(() => { if (document.hidden) bell() }, 7000) }
  // a browser plays nothing before the first tap or key, so a sound that is already on starts with that one
  const wakeSound = () => { if (!sound || gone) return true; try { ac ??= new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); return true } catch { return false } };
  const enter = () => { if (gone) return; saveTyped(); rec.in = true; setPlace(event.id, rec); destroy(); onEnter() };

  // ---- hands
  const on = (el, ev, f, o) => { el.addEventListener(ev, f, o); offs.push(() => el.removeEventListener(ev, f, o)) }, offs = [];
  on(root, 'pointerdown', wakeSound, true); on(root, 'keydown', wakeSound, true);
  on(root, 'click', e => { const b = e.target.closest('button'); if (!b) return; if (phase === 'done' && over.contains(b) && performance.now() - doneAt < 450) return e.preventDefault();   // the last tap of a game is not an answer
    if (b.dataset.game) return openGame(b.dataset.game, b); if (b.dataset.tab) { tab = b.dataset.tab; return board() }
    ({ back: () => game ? closeGame() : (destroy(), onLeave()), enter, device: () => { if (phase === 'play') pause(); onDevice({ ...rec }) }, start, resume, sound: () => { sound = !sound; if (sound && !wakeSound()) sound = false; onSound(sound); b.setAttribute('aria-pressed', sound); b.textContent = sound ? 'Sound on' : 'Sound off'; if (sound && phase !== 'play') bell(.18); if (phase === 'play' && G.canvas) scene.focus({ preventScroll: true }) } })[b.dataset.q]?.() });
  on(root, 'submit', e => { e.preventDefault(); if (saveTyped()) { result(); board(); over.querySelector('[data-q=start]').focus({ preventScroll: true }); tell('Score saved') } else over.querySelector('input').focus() });
  let finger = null; on(scene, 'pointerdown', e => { if (phase !== 'play' || !G.canvas || e.button || finger !== null) return; e.preventDefault(); scene.focus({ preventScroll: true }); if (G.up) { finger = e.pointerId; try { scene.setPointerCapture(finger) } catch { /* a scripted pointer */ } } G.down(T(e.timeStamp)) });
  const lift = e => { if (e.pointerId !== finger) return; finger = null; if (phase === 'play') e.type === 'pointerup' ? G.up?.(T(e.timeStamp)) : G.cancel?.() }; on(scene, 'pointerup', lift); on(scene, 'pointercancel', lift); on(scene, 'contextmenu', e => e.preventDefault());
  const key = e => e.key === ' ' || e.key === 'Enter'; on(scene, 'keydown', e => { if (!G?.canvas || phase !== 'play' || !key(e)) return; e.preventDefault(); if (!e.repeat) G.down(T(e.timeStamp)) }); on(scene, 'keyup', e => { if (!G?.canvas || phase !== 'play' || !key(e)) return; e.preventDefault(); G.up?.(T(e.timeStamp)) }); on(scene, 'blur', () => { if (phase === 'play') G?.cancel?.() });
  on(root, 'keydown', e => { if (e.key !== 'Escape' || !game) return; e.preventDefault(); e.stopPropagation(); phase === 'play' ? pause() : closeGame() });
  on(document, 'visibilitychange', () => { if (document.hidden) { finger = null; return pause() } if (title !== null) { document.title = title; title = null } place(true); wake() });
  on(window, 'storage', e => { if (e.key !== SCORES) return; if (fresh) fresh.i = scores()[fresh.g].findIndex(r => r.t === fresh.t); board() });
  const ro = new ResizeObserver(() => { if (gone) return; lv.draw(); if (game) paint(); else previews(); wake() }); ro.observe($('.q-line')); ro.observe(scene);
  function destroy() { if (gone) return; gone = true; clearInterval(tick); clearTimeout(again); cancelAnimationFrame(raf); ro.disconnect(); offs.forEach(f => f()); if (title !== null) document.title = title; ac?.close?.(); root.remove() }
  if (sound && navigator.userActivation?.hasBeenActive) wakeSound(); bar(); board(); place(true); wake(); document.fonts?.ready.then(() => { if (!gone && !game) lv.draw() });
  return { destroy, place: () => ({ ...rec }), state: () => { const s = (Date.now() - rec.t) / 1000; return { passed: rec.in, ready: isReady, ahead, rung, total: line.n, left: isReady ? 0 : line.left(s), seconds: line.d, game: game && { id: game, phase, score, time: phase === 'play' ? T() : lastT, ...(phase === 'play' ? G.info(T()) : {}) } } } };
}
