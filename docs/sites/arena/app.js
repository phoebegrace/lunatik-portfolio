import { SHOWS, SECTIONS, ORDER, LEVELS, CAMERAS, STAGE, php, seatOf, key, same, isFree, taken, price, info, view, sideOf, neighbours, best, booked } from './model.js?v=1';
import { Plan, mini, drawView, el } from './plan.js?v=1';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, body = document.body;
const gsap = window.gsap, reduced = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(hover:none)').matches, D = d => reduced ? 0 : d;
window.ScrollTrigger && gsap.registerPlugin(window.ScrollTrigger);
const read = (s, k, d) => { try { return JSON.parse(window[s].getItem(k)) ?? d } catch { return d } }, save = (s, k, v) => { try { window[s].setItem(k, JSON.stringify(v)); return true } catch { return false } };
const plural = (n, w = 'seat') => `${n} ${w}${n === 1 ? '' : 's'}`, MAX = 6;

const S = { show: 'afterlight', mode: 'aerial', sec: null, seat: null, lit: '203', finder: null, levels: { 2: 1, 4: 1, 5: 1 }, max: 12000, best: { n: 2, max: 12000, by: 'close' }, tap: 'see', row: {}, last: null, pin: null, cmp: false, near: false, tix: 0, ticket: null, yaw: 0,
  picks: { afterlight: [], rosewire: [], ...read('sessionStorage', 'pa-picks', {}) }, tickets: read('localStorage', 'pa-tickets', []) };
const sound = L => (Array.isArray(L) ? L : []).filter(t => t && Object.hasOwn(SHOWS, t.show) && t.id && Array.isArray(t.seats) && t.seats.length && t.seats.every(q => q?.img && Object.hasOwn(SECTIONS, q.sec) && seatOf(q.sec, q.row, q.n))); S.tickets = sound(S.tickets);
for (const h in SHOWS) S.picks[h] = (Array.isArray(S.picks[h]) ? S.picks[h] : []).map(q => q && Object.hasOwn(SECTIONS, q.sec) && seatOf(q.sec, q.row, q.n)).filter(Boolean);
const rebook = () => { booked.clear(); for (const t of S.tickets) for (const q of t.seats) booked.add(t.show + '/' + key(q)) }; rebook();
for (const h in SHOWS) S.picks[h] = S.picks[h].filter(q => isFree(q, h));
const picks = () => S.picks[S.show], picked = q => picks().some(p => same(p, q)), isBooked = q => booked.has(S.show + '/' + key(q)), mine = q => picked(q) || isBooked(q);
const stateOf = q => mine(q) ? 'mine' : isFree(q, S.show) ? 'free' : 'taken', pr = q => price(q.sec, q.row, S.show), portrait = () => body.classList.contains('portrait');
const url = q => `#${S.show}/${q.sec}/${q.row}-${q.n}`, name = q => `${q.row} ${q.n}`, long = q => `Row ${q.row}, seat ${q.n}`;
const viewed = new Set(), shots = new Map();
let views = {}; const viewsP = fetch('views/index.json?v=1').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(v => views = v || {});
function photoOf(sec, show = S.show, q) {
  let v = views[show]?.[sec]; if (!v) return null; const L = Array.isArray(v) ? v : [v]; v = (q && L.find(a => a.row === q.row && +a.n === +q.n)) || L[0]; if (!v?.file) return null;
  return { sec, row: v.row, n: +v.n, yaw: v.yaw, pitch: v.pitch, src: /^views\//.test(v.file) ? v.file : 'views/' + (v.file.includes('/') ? v.file : show + '/' + v.file) };
}
// a seat that has a photo is faced exactly the way the photo was taken, so one melts into the other
const aim = q => { const p = photoFor(q); return p?.exact && p.yaw !== undefined ? { yaw: p.yaw, pitch: p.pitch } : {} };
const photoFor = q => { const p = photoOf(q.sec, S.show, q); return p && { ...p, exact: p.row === q.row && p.n === q.n } };

// ---- icons ---------------------------------------------------------------------------------------------------------------
const svg = (w, h, d, x = '') => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`;
const I = { r: svg(16, 12, '<path d="M1 6h13M9.5 1.5L14 6l-4.5 4.5"/>'), l: svg(16, 12, '<path d="M15 6H2M6.5 1.5L2 6l4.5 4.5"/>'), d: svg(12, 16, '<path d="M6 1v13M1.5 9.500L6 14l4.5-4.5"/>'), x: svg(14, 14, '<path d="M2 2l10 10M12 2L2 12"/>'),
  free: '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="5" fill="#fff"/></svg>', taken: '<svg width="22" height="22" aria-hidden="true"><path d="M7 7l8 8m0-8l-8 8" stroke="#fff" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/></svg>', mine: '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="#fff"/><path d="M6.5 11.300l3.2 3.3 6-6.8" stroke="#06131f" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' };

// ---- the picture box: plate, 3D canvas and labels share one camera ----------------------------------------------------------
const layer = $('#layer'), scene = $('#scene'), stage = $('#stage'), ui = $('#ui'), map = $('#map'), marks = $('#marks'), photo = $('#photo'), drawn = $('#drawn'), planHost = $('#planHost'), veil = $('#veil');
const box = { W: 0, H: 0, x: 0, y: 0, w: 0, h: 0, cam: '' }, T = { s: 1, x: 0, y: 0 }; let P2 = {}, bounds;
const proj = (M, [x, y, z]) => { const r = M.map(m => m[0] * x + m[1] * y + m[2] * z + m[3]); return [(r[0] / r[3] + 1) / 2, (1 - r[1] / r[3]) / 2] };
function project() {
  const M = CAMERAS[box.cam]; P2 = {}; let a = 1, b = 0, c = 1, d = 0;
  for (const id of ORDER) { const o = SECTIONS[id].outline.map(p => proj(M, p)); P2[id] = { o, c: proj(M, SECTIONS[id].label) }; for (const p of o) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]) } }
  bounds = [a, b, c, d];
}
const toPx = p => [box.x + T.x + p[0] * box.w * T.s, box.y + T.y + p[1] * box.h * T.s];
function aerialT() {
  const { W, H, w, h, x, y } = box, [a, b, c, d] = bounds, rim = .022; let L, R, Tp, B;
  if (box.cam === 'phone') { const i = !S.finder && $('.intro'), s = $('.sheet,.finder'); L = 0; R = W; Tp = (i ? i.offsetTop + i.offsetHeight : S.finder ? 66 : 210) + 4; B = (s ? s.offsetTop : H - 260) - 6 }
  else { if (W >= 1180 && W / H > 1.7 && W / H < 1.82) return { s: 1, x: 0, y: 0 }; L = Math.max(W < 900 ? 280 : 325, W * .3); R = W - 12; Tp = H < 480 ? 62 : 10; B = H - 10 }
  const aw = (b - a + (box.cam === 'phone' ? .03 : rim)) * w, ah = (d - c + (box.cam === 'phone' ? .02 : .05)) * h, s = Math.min(1.12, (R - L) / aw, (B - Tp) / ah);
  return { s, x: (L + R) / 2 - x - (a + b) / 2 * w * s, y: (Tp + B) / 2 - y - (c + d) / 2 * h * s };
}
const setT = t => { Object.assign(T, t); layer.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.s})` };
const flyT = (t, d = 1.2, ease = 'power3.inOut') => (gsap.killTweensOf(T), !D(d) && setT(t), gsap.to(T, { ...t, duration: D(d), ease, onUpdate: () => setT({}) }));
function layout() {
  const W = box.W = stage.clientWidth, H = box.H = stage.clientHeight; if (!W || !H) return; const up = W < 760 || W / H < .85, cam = up ? 'phone' : 'desktop', r = up ? 1080 / 2340 : 16 / 9, flip = cam !== box.cam;
  const was = portrait(); body.classList.toggle('portrait', up);
  box.w = Math.max(W, H * r); box.h = box.w / r; box.x = (W - box.w) / 2; box.y = (H - box.h) / 2; Object.assign(layer.style, { width: box.w + 'px', height: box.h + 'px', left: box.x + 'px', top: box.y + 'px' });
  const dp = Math.min(2, devicePixelRatio || 1); marks.width = W * dp; marks.height = H * dp; drawn.width = Math.min(1600, W * dp); drawn.height = drawn.width * H / W;
  if (flip) { box.cam = cam; project(); plate(true) }
  if (flip || was !== up) paint(false);
  if (S.mode === 'aerial') { gsap.killTweensOf(T); setT(aerialT()) } drawMap();
  if (W3) { W3.resize(); S.mode === 'aerial' ? 0 : setFrame(frame()); if (S.mode === 'seat') fitPhoto() } if (S.mode === 'seat' && !live()) drawSeat(); dirty = 9;
}

// ---- plates: the new show's light spreads from the stage -----------------------------------------------------------------------
const plates = [$('#plateA'), $('#plateB')]; let front = 0, plateSrc = '';
const plateFile = (show, cam = box.cam) => `img/${cam === 'phone' ? 'phone' : 'aerial'}-${show}.webp?v=1`;
async function plate(instant) {
  const src = plateFile(S.show); if (src === plateSrc) return; plateSrc = src; const im = new Image(); im.src = src;
  try { await im.decode() } catch { return } if (src !== plateSrc) return;
  const first = body.classList.contains('noplate'), a = plates[front], b = plates[front ^= 1]; b.src = src; try { await b.decode() } catch { } b.style.zIndex = 2; a.style.zIndex = 1; body.classList.remove('noplate');
  if (S.mode !== 'aerial') { gsap.killTweensOf(plates, 'opacity'); gsap.set(a, { opacity: 0 }); gsap.set(b, { opacity: S.mode === 'section' && !live() ? .1 : 0 }); b.classList.remove('bloom'); return }
  if (reduced || (instant && !first)) { gsap.set(b, { opacity: 1 }); gsap.set(a, { opacity: 0 }); b.classList.remove('bloom'); return }
  b.classList.add('bloom'); gsap.set(b, { opacity: 1, '--r': '0%' });
  gsap.to(b, { '--r': '160%', duration: 1.7, ease: 'power2.inOut', onComplete() { b.classList.remove('bloom'); if (plates[front] === b) gsap.set(a, { opacity: 0 }) } });
}
const plateTo = (o, d = .5) => { const b = plates[front]; gsap.killTweensOf(plates, 'opacity'); gsap.set(plates[front ^ 1], { opacity: 0 }); if (o) b.classList.remove('bloom'); return gsap.to(b, { opacity: o, duration: D(d), ease: 'power1.inOut' }) };

// ---- section numbers and the lit section ------------------------------------------------------------------------------------------
const passes = id => { const i = info(id, S.show); return !!S.levels[id[0]] && i.lo <= S.max && i.left > 0 };
const dPath = o => 'M' + o.map(p => { const q = toPx(p); return q[0].toFixed(1) + ' ' + q[1].toFixed(1) }).join('L') + 'Z';
let gHit, gLit, gTxt;
function drawMap() {
  if (S.mode !== 'aerial' || !bounds) return;
  if (!gHit) { gHit = el('g', {}, map); gLit = el('g', {}, map); gTxt = el('g', {}, map); for (const id of ORDER) { el('path', { class: 'h', 'data-s': id }, gHit); el('text', { 'data-s': id }, gTxt).textContent = id } }
  const k = box.w * T.s, fs = box.cam === 'phone' ? Math.max(k < 330 ? 7 : 8, 7.6 * k / 390) : Math.max(8.5, Math.min(15, 10.5 * k / 1440));
  ORDER.forEach((id, i) => { gHit.children[i].setAttribute('d', dPath(P2[id].o)); const t = gTxt.children[i], [x, y] = toPx(P2[id].c), z = id[0] === '2' ? fs * 1.14 : fs; t.setAttribute('x', x.toFixed(1)); t.setAttribute('y', (y + z * .35).toFixed(1)); t.setAttribute('font-size', z.toFixed(1)); t.setAttribute('font-weight', id[0] === '2' ? 600 : 500) }); map.classList.toggle('few', k < 255);
  dims(); light(S.lit, true);
}
function dims() { if (!gHit) return; const any = ORDER.map(id => passes(id)); ORDER.forEach((id, i) => { gHit.children[i].classList.toggle('dim', !any[i]); gTxt.children[i].classList.toggle('dim', !any[i]) }) }
function light(id, force) {
  if (id === S.lit && !force) return; S.lit = id; if (!gLit) return; const old = [...gLit.children]; old.forEach(o => gsap.to(o, { opacity: 0, duration: D(force ? 0 : .22), onComplete: () => o.remove() }));
  gTxt.querySelectorAll('.big').forEach(t => { t.classList.remove('big'); t.style.fontSize = '' }); const t = gTxt.children[ORDER.indexOf(id)]; if (t) { t.classList.add('big'); t.style.fontSize = (parseFloat(t.getAttribute('font-size')) * 1.4).toFixed(1) + 'px' }
  if (id) {
    const g = el('g', { class: 'lit' }, gLit), d = dPath(P2[id].o); el('path', { class: 'a', d, fill: SHOWS[S.show].ink }, g); el('path', { class: 'b', d }, g); el('path', { class: 'c', d, 'stroke-width': portrait() ? 1.8 : 2.4 }, g);
    const c = !portrait() && !S.finder && $('.card'); if (c) { const o = stage.getBoundingClientRect(), r = c.getBoundingClientRect(), n = P2[id].o.map(toPx).reduce((a, p) => p[0] < a[0] ? p : a), y = n[1]; if (y > r.top - o.top + 14 && y < r.bottom - o.top - 14 && n[0] - r.right > 20) { el('path', { class: 'lead', d: `M${r.right - o.left} ${y}H${n[0]}` }, g); el('circle', { cx: n[0], cy: y, r: 4.5, fill: '#fff' }, g) } }
    if (!force) gsap.from(g, { opacity: 0, duration: D(.22) });
  }
  const c = $('[data-card]'); if (c) c.outerHTML = card(); $$('.li.on').forEach(b => b.classList.remove('on')); $(`.li[data-s="${id}"]`)?.classList.add('on');
}
const over = e => e.target.dataset?.s;
map.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const s = over(e); if (s && s !== S.lit) light(s); intent() });
map.addEventListener('click', e => { const s = over(e); if (!s) return; if (e.pointerType === 'mouse' || s === S.lit && armed === s) go(`${S.show}/${s}`); else { armed = s; light(s); intent() } }); let armed = null;

// ---- 3D ------------------------------------------------------------------------------------------------------------------------------
let W3 = null, wState = 'idle', wPct = 0, dirty = 0; const force2d = new URLSearchParams(location.search).get('3d') === '0', live = () => !!W3;
function intent() { if (wState === 'idle' && !force2d) world() }
async function world() {
  wState = 'loading';
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw 0;
    const m = await import('./world.js?v=1');
    const w = await m.createWorld({ canvas: $('#world'), base: '', show: S.show, reduced, onProgress: p => { wPct = p; loading() }, onSeatHover: q => { hover(q && seatOf(q.sec, q.row, q.n)) }, onSeatTap: q => tapSeat(seatOf(q.sec, q.row, q.n)), onSectionTap: s => { s = s?.sec || s; if (S.mode === 'section' && s && s !== S.sec && SECTIONS[s]) go(`${S.show}/${s}`) }, onSectionHover() { } });
    for (const id of ORDER) w.setStates(id, (row, n) => stateOf(seatOf(id, row, n))); await w.setShow(S.show); W3 = w; wState = 'ready'; W3.resize();
    if (S.mode === 'aerial') { await W3.toAerial({ instant: true }); if (S.mode === 'aerial') W3.pause(); else scenes(true) } else scenes(true);
  } catch { wState = 'failed'; W3 = null }
  loading(); if (S.mode === 'seat') paint(false);
}
// if the 3D stops working, the drawn seats and views take over where the visitor is
async function stageFor(show) { try { await W3?.setShow(show) } catch { if (S.show === show) drop3d() } }
function drop3d() { if (!W3) return; try { W3.dispose() } catch { } W3 = null; wState = 'failed'; $('#world').style.visibility = 'hidden'; scenes(true); paint(false) }
addEventListener('error', e => { if (/world\.js|\/world\/|three\.module/.test(e.filename || '')) drop3d() }); let lostT;
$('#world').addEventListener('webglcontextlost', () => { lostT = setTimeout(drop3d, 1800) }); $('#world').addEventListener('webglcontextrestored', () => clearTimeout(lostT));
function loading() { const l = $('#load'), on = wState === 'loading' && (S.mode === 'section' || S.mode === 'seat'); l.hidden = !on; l.firstElementChild.textContent = S.mode === 'seat' ? 'Taking you to the seat' : 'Setting out the seats in 3D'; $('b', l).style.transform = `scaleX(${Math.max(.04, wPct)})` }
function frame() {
  const o = stage.getBoundingClientRect(), ox = -box.x, oy = -box.y, f = { left: ox, right: ox, top: oy, bottom: oy };
  if (S.mode === 'section') { const p = $('.panel,.sheet')?.getBoundingClientRect(); if (portrait()) { f.bottom += p ? o.bottom - p.top : 260; f.top += 64; f.left += 16; f.right += 16 } else { f.right += p ? o.right - p.left : 360; f.top += 80 } }
  if (S.mode === 'seat' && !portrait() && Object.keys(fr).length) return fr; if (S.mode === 'seat' && portrait()) { const p = $('.seatp')?.getBoundingClientRect(); f.bottom += p ? (o.bottom - p.top) * .8 : 200 }
  return f;
}
// the picture must not jump when the covered area changes, so a new frame is handed over once the camera is already moving
let fr = {}; const setFrame = f => { fr = f; W3.setFrame(f) };
function travel(fn) { const f = frame(), diff = Object.keys(f).some(k => Math.abs(f[k] - (fr[k] ?? -1)) > 1); if (!diff) return fn(); if (W3.mode === 'aerial') { setFrame(f); return fn() } fn(); setFrame(f); return fn() }
const states = sec => { if (!W3) return; W3.setStates(sec, (row, n) => stateOf(seatOf(sec, row, n))); W3.refresh(sec); dirty = 9 };
const show2 = (e, on, d = .5) => { gsap.killTweensOf(e); if (on) e.style.visibility = 'visible'; return gsap.to(e, { opacity: on ? 1 : 0, duration: D(d), ease: 'power1.inOut', onComplete() { if (!on) e.style.visibility = 'hidden' } }) };

let tok = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
async function scenes(late) {
  const t = ++tok, soft = ['review', 'ticket', 'tickets'].includes(S.mode); scene.classList.toggle('soft', soft); hover(null); marksOn(false); loading();
  if (soft) return void (W3 && wait(700).then(() => t === tok && W3.pause()));
  const o = { instant: reduced || (late && S.mode !== 'aerial') }; gsap.to(map, { overwrite: true, autoAlpha: S.mode === 'aerial' ? 1 : 0, duration: D(S.mode === 'aerial' ? .5 : .25), delay: S.mode === 'aerial' && W3 ? 0 : 0 });
  if (S.mode === 'aerial') {
    show2(planHost, false); show2(photo, false); show2(drawn, false); plan0?.focus(null);
    if (live() && away) { gsap.set(map, { autoAlpha: 0 }); W3.resume(); flyT(aerialT(), 1.4); await W3.toAerial(o); if (t !== tok) return; await plateTo(1, .5); if (t !== tok) return; away = false; W3.pause(); drawMap(); gsap.to(map, { overwrite: true, autoAlpha: 1, duration: D(.4) }) }
    else { away = false; plateTo(1, .7); await flyT(aerialT(), 1.1); if (t === tok) drawMap() }
    return;
  }
  const home = { s: 1, x: 0, y: 0 };
  planHost.style.pointerEvents = live() ? 'none' : '';
  if (live()) {
    const top = W3.mode === 'aerial' && !late && !reduced; W3.resume(); away = true; if (late) await wait(120); if (t !== tok) return; plateTo(0, late ? .6 : .34); if (top) { await wait(260); if (t !== tok) return } flyT(home, late ? 0 : 1.2); if (planHost.style.opacity > 0) show2(planHost, false, .6);
    show2(photo, false, .3); show2(drawn, false, .5); S.near = false;
    if (S.mode === 'section') { states(S.sec); await travel(() => W3.toSection(S.sec, o)); if (t !== tok) return; marksOn(true) }
    else { const q = S.seat; states(q.sec); if (!Object.keys(views).length) await Promise.race([viewsP, wait(400)]); if (t !== tok) return; const hop = W3.mode === 'seat' && atSec !== q.sec && !o.instant; if (hop) { await gsap.to(veil, { opacity: 1, duration: .3 }); if (t !== tok) return void gsap.to(veil, { opacity: 0, duration: .3 }) } atSec = q.sec; await travel(() => W3.toSeat({ sec: q.sec, row: q.row, n: q.n }, { ...o, ...aim(q), ...(hop ? { instant: true } : {}) })); if (hop) gsap.to(veil, { opacity: 0, duration: .6, delay: .05 }); if (t !== tok) return; await viewsP; if (t !== tok) return; viewed.add(key(q)); arrive(q) }
  } else {
    away = true;
    if (S.mode === 'section') {
      const c = P2[S.sec].c, s = 3, fx = portrait() ? box.W / 2 : (box.W - 360) / 2, fy = portrait() ? (box.H - 260) / 2 : box.H / 2;
      show2(photo, false, .3); show2(drawn, false, .3); flyT({ s, x: fx - box.x - c[0] * box.w * s, y: fy - box.y - c[1] * box.h * s }, 1.3); plateTo(.1, 1.1); const p = plan2d(); show2(planHost, true, .8); p.focus(S.sec);
    } else { const q = S.seat; await viewsP; if (t !== tok) return; show2(planHost, false, .5); plateTo(0, .5); viewed.add(key(q)); const p = photoFor(q); if (p) await showPhoto(p); else { S.yaw = 0; drawSeat(); gsap.fromTo(drawn, { scale: 1.12 }, { scale: 1, duration: D(1.1), ease: 'power3.out' }); show2(drawn, true, .7) } if (t === tok) paint(false) }
  }
}
let away = false, atSec = null;   // a jump between far-apart seats dips to black instead of crossing the hall
function arrive(q) { const p = photoFor(q); if (p?.exact) showPhoto(p); if (S.mode === 'seat') paint(false) }
async function showPhoto(p) { const im = new Image(); im.src = p.src + '?v=1'; try { await im.decode() } catch { return false } if (S.mode !== 'seat' || S.seat.sec !== p.sec) return false; photo.src = im.src; photo.style.objectPosition = lean(p) + '% 50%'; fitPhoto(); await show2(photo, true, .8); return true }
// without the 3D an upright screen shows only a slice of the picture: the slice with the performers in it
const slice = () => portrait() ? Math.max(280, ($('.seatp')?.offsetTop || box.H) + 36) : box.H;
function lean(p) {
  const w = slice() * 16 / 9, q = seatOf(p.sec, p.row, p.n); if (w <= box.W + 1 || p.yaw === undefined || !q) return 50; let t = Math.atan2(-q.x, (S.show === 'rosewire' ? 9.2 : -4) - q.y) - p.yaw * Math.PI / 180; t = Math.atan2(Math.sin(t), Math.cos(t)); t = Math.sign(t) * Math.min(.45, Math.max(0, Math.abs(t) - .157));
  return Math.max(0, Math.min(100, ((.5 + Math.tan(t) / 1.756) * w - box.W / 2) / (w - box.W) * 100));
}
function fitPhoto() { const o = photo.style; o.pointerEvents = live() ? 'none' : ''; o.transform = ''; if (!live()) { o.maskImage = o.inset = o.width = o.height = o.left = o.top = ''; if (portrait()) { o.height = slice() + 'px'; o.maskImage = 'linear-gradient(#000 86%,transparent)' } return } const l = W3.still(), h = l.h * box.h, w = h * 16 / 9; o.inset = 'auto'; o.width = w + 'px'; o.height = h + 'px'; o.left = box.x + l.x * box.w - w / 2 + 'px'; o.top = box.y + l.y * box.h - h / 2 + 'px'; const X = l.dx * box.w, Y = l.dy * box.h; o.transform = `translate(${X.toFixed(2)}px,${Y.toFixed(2)}px)`;
  // where the picture ends inside the window it melts into the live view instead of stopping at an edge
  const x = parseFloat(o.left) + X, y = parseFloat(o.top) + Y, g = (to, a, b) => `linear-gradient(to ${to},${a > 1 ? 'transparent' : '#000'},#000 ${a > 1 ? 9 : 0}%,#000 ${b > 1 ? 91 : 100}%,${b > 1 ? 'transparent' : '#000'})`; o.maskImage = x > 1 || y > 1 || x + w < box.W - 1 || y + h < box.H - 1 ? g('right', x, box.W - x - w) + ',' + g('bottom', y, box.H - y - h) : 'none'; o.maskComposite = 'intersect' }
const drawSeat = () => S.seat && drawView(drawn, S.seat, S.show, S.yaw);
$('#world').addEventListener('pointermove', e => { if (e.buttons && S.mode === 'seat' && !S.near && +photo.style.opacity > 0) show2(photo, false, .45) });
for (const e of [photo, drawn]) { let x0 = null, p0 = 50; e.addEventListener('pointerdown', v => { x0 = v.clientX; p0 = e === photo ? parseFloat(photo.style.objectPosition) || 50 : S.yaw; e.setPointerCapture(v.pointerId) }); e.addEventListener('pointermove', v => { if (x0 === null) return; const d = v.clientX - x0; if (e === photo) photo.style.objectPosition = Math.max(0, Math.min(100, p0 - d / 3)) + '% 50%'; else { S.yaw = Math.max(-.8, Math.min(.8, p0 + d / 500)); drawSeat() } }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => x0 = null) }

// the photo sways with the pointer exactly like the live view under it
gsap.ticker.add(() => { if (S.mode !== 'seat' || !live() || !W3.still || S.near || !(+photo.style.opacity > 0)) return; const l = W3.still(); photo.style.transform = `translate(${(l.dx * box.w).toFixed(2)}px,${(l.dy * box.h).toFixed(2)}px)` });

// dots, crosses, ticks and row letters over the 3D seats
const mc = marks.getContext('2d'); let mOn = false, probe = '';
function marksOn(v) { mOn = v; dirty = 9; probe = ''; gsap.killTweensOf(marks); if (v) { gsap.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: D(.4) }); tick() } else gsap.to(marks, { opacity: 0, duration: D(.12) }) }
function tick() { if (!mOn) return; requestAnimationFrame(tick); const L = SECTIONS[S.sec]?.list; if (!L || !W3) return; const a = W3.project(L[0]), b = W3.project(L.at(-1)), p = `${a?.x.toFixed(1)},${a?.y.toFixed(1)},${b?.x.toFixed(1)},${b?.y.toFixed(1)}`; if (p !== probe || dirty > 0) { probe = p; dirty--; drawMarks(); if (hov) placeTip() } }
const at = q => { const p = W3.project(q); return p && p.visible !== false ? [p.x + box.x + T.x, p.y + box.y + T.y] : null };
function drawMarks() {
  const k = marks.width / box.W, c = mc, sec = SECTIONS[S.sec]; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, box.W, box.H); c.lineCap = c.lineJoin = 'round';
  for (const row in sec.rows) {
    const R = sec.rows[row], P = R.map(at), i = P.findIndex((p, j) => p && P[j + 1]), gap = i < 0 ? 20 : Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]), r = Math.max(1.7, Math.min(6, gap * .15));
    R.forEach((q, j) => { const p = P[j]; if (!p) return; const [x, y] = p, st = stateOf(q);
      if (st === 'free') { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(10,8,12,.5)'; c.stroke() }
      else if (st === 'taken') { const s = r * .72; c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.lineWidth = Math.max(1, r * .32); c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke() }
      else { const s = Math.max(6, Math.min(12, gap * .33)); c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.moveTo(x - s * .42, y + s * .03); c.lineTo(x - s * .13, y + s * .33); c.lineTo(x + s * .42, y - s * .29); c.lineWidth = s * .22; c.strokeStyle = '#06131f'; c.stroke() } });
    c.font = `600 ${portrait() ? 10.5 : 12.5}px HG, Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (const [a, b] of [[P[0], P[1]], [P.at(-1), P.at(-2)]]) if (a && b) { const x = a[0] + (a[0] - b[0]) * 1.25, y = a[1] + (a[1] - b[1]) * 1.25 + 6; if (x < 8 || x > box.W - 7 || y < 76 || y > box.H - 14) continue; c.lineWidth = 4; c.strokeStyle = 'rgba(8,8,10,.75)'; c.strokeText(row, x, y); c.fillStyle = '#fff'; c.fillText(row, x, y) }
  }
}
// tooltip
const tip = $('#tip'); let hov = null;
function hover(q, xy) { hov = q; if (!q || touch || !['section', 'aerial'].includes(S.mode)) { tip.hidden = true; return } const s = stateOf(q); tip.innerHTML = `<b>Section ${q.sec}, row ${q.row}, seat ${q.n}</b><span class="m">${isBooked(q) ? 'Your booked seat' : s === 'taken' ? 'Taken' : php(pr(q)) + (s === 'mine' ? ', chosen' : '')}</span><svg width="20" height="9"><path d="M0 0h20l-8 7.4q-2 1.6-4 0z" fill="rgba(15,17,22,.86)"/></svg>`; tip.hidden = false; placeTip(xy); $('#world').style.cursor = s === 'taken' ? '' : 'pointer' }
function placeTip(xy) { const p = xy || (live() && mOn ? at(hov) : plan0 && S.mode === 'section' ? plan0.screen(hov.x, hov.y) : null); if (!p) { tip.hidden = true; return } const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(8, Math.min(box.W - w - 8, p[0] - w / 2)).toFixed(1)}px,${Math.max(8, p[1] - h - 26).toFixed(1)}px)` }

// fallback plan inside the stage
let plan0 = null, plan1 = null;
function plan2d() { if (!plan0) { plan0 = new Plan(planHost, { gsap, reduced, onSection: s => go(`${S.show}/${s}`), onSeat: tapSeat, onHover: q => S.mode === 'section' && !live() && hover(q) }); plan0.mine = mine } const r = $('.panel,.sheet')?.getBoundingClientRect(), o = stage.getBoundingClientRect(); plan0.pad = portrait() ? { left: 8, right: 8, top: 70, bottom: r ? o.bottom - r.top + 8 : 280 } : { left: 40, right: r ? o.right - r.left + 30 : 380, top: 96, bottom: 40 }; if (plan0.show !== S.show) plan0.setShow(S.show); return plan0 }

// ---- picking -----------------------------------------------------------------------------------------------------------------------------
function tapSeat(q) { if (!q || S.mode !== 'section') return; if (isBooked(q)) return say(`${long(q)} is already yours.`); if (!picked(q) && !isFree(q, S.show)) return say(`${long(q)} is taken.`); if (S.tap === 'pick' && !portrait()) toggle(q); else go(url(q)) }
function toggle(q, quiet) {
  const P = picks(), i = P.findIndex(p => same(p, q));
  if (i >= 0) P.splice(i, 1); else { if (!isFree(q, S.show)) return false; if (P.length >= MAX) { say(`You can choose up to ${MAX} seats at a time.`); return false } P.push(q) }
  S.last = i >= 0 ? P.at(-1) || null : q; if (!quiet) $('#sr').textContent = i >= 0 ? `${long(q)} removed` : `${long(q)} chosen, ${plural(P.length)} in total`; changed(q.sec); return true;
}
function changed(sec) { save('sessionStorage', 'pa-picks', S.picks); if (sec) states(sec); plan0?.show && plan0.refresh(); plan1?.show && plan1.refresh(); paint(false); bar2(); dirty = 9 }
let sayT; function say(m) { const t = $('#toast'); t.textContent = m; clearTimeout(sayT); gsap.to(t, { autoAlpha: 1, y: 0, startAt: { y: 14 }, duration: D(.3) }); sayT = setTimeout(() => gsap.to(t, { autoAlpha: 0, y: 8, duration: D(.3) }), 3200) }

// ---- panels --------------------------------------------------------------------------------------------------------------------------------
const swHTML = () => Object.entries(SHOWS).map(([k, v]) => `<a href="#${k}${S.mode === 'section' ? '/' + S.sec : ''}" data-show="${k}" aria-current="${k === S.show}">${v.name}</a>`).join('') + '<i></i>';
function swMove(instant) { for (const w of $$('.sw')) { const a = $('[aria-current=true]', w), i = $('i', w); if (a?.offsetWidth && i) gsap.to(i, { x: a.offsetLeft, width: a.offsetWidth, duration: D(instant ? 0 : .5), ease: 'power3.inOut' }) } }
const card = () => { const id = S.lit || '203', i = info(id, S.show); return portrait()
  ? `<div data-card><div class="row"><span class="big">Section ${id}</span><span class="big"><span class="m sm" style="font-weight:400;letter-spacing:0">From</span> ${php(i.lo)}</span></div><div class="m" style="margin-top:2px">${i.level}, ${plural(i.left)} left</div><a class="btn w" style="margin-top:12px" href="#${S.show}/${id}">Open section ${id}</a></div>`
  : `<a class="card glass" data-card href="#${S.show}/${id}" aria-label="Open section ${id}, ${i.level}, ${i.left} of ${i.total} seats left, from ${php(i.lo)}"><span><span class="big" style="display:block">Section ${id}</span><span class="m" style="display:block">${i.level}</span><span class="m sm" style="display:block;margin-top:6px">${i.left} of ${i.total} seats left</span></span><span class="r"><span class="m sm" style="display:block">From</span><span class="big">${php(i.lo)}</span></span></a>` };
const review = (c = '') => picks().length ? `<a class="btn ${c}" href="#${S.show}/review">Review ${plural(picks().length)}</a>` : '';
function chips(sec) { return picks().length ? `<div class="picks" aria-label="Chosen seats">${picks().map(q => `<span class="pk"><a href="${url(q)}" aria-label="See the view from section ${q.sec}, ${long(q)}">${q.sec === sec ? '' : q.sec + ' '}${name(q)}</a><button class="x" data-act="drop" data-q="${key(q)}" aria-label="Remove section ${q.sec}, ${long(q)}">${I.x}</button></span>`).join('')}</div>` : '' }
function strip(sec, grid) {
  const R = SECTIONS[sec].rows, free = r => R[r].filter(q => isFree(q, S.show)).length, cur = R[S.row[sec]] ? S.row[sec] : S.last?.sec === sec ? S.last.row : Object.keys(R).find(free) || 'A'; S.row[sec] = cur;
  return `<div class="rows" role="group" aria-label="Row">${Object.keys(R).map(r => `<button data-act="row" data-r="${r}" data-k="r${r}" class="${free(r) ? '' : 'none'}" aria-pressed="${r === cur}" aria-label="Row ${r}, ${free(r)} free">${r}</button>`).join('')}</div>
  <div class="strip ${grid ? 'grid' : ''}" role="group" aria-label="Seats in row ${cur}">${R[cur].map(q => { const s = stateOf(q), b = isBooked(q); return `<button class="seat ${b ? 'bk' : ''}" data-act="seat" data-q="${key(q)}" data-k="s${q.n}" ${s === 'taken' || b ? 'disabled' : ''} aria-pressed="${picked(q)}" aria-label="Row ${cur}, seat ${q.n}, ${b ? 'already yours' : s === 'taken' ? 'taken' : php(pr(q))}">${q.n}</button>` }).join('')}</div>`;
}
const ring = (sec, d) => { const L = ORDER.filter(s => s[0] === sec[0]); return L[(L.indexOf(sec) + d + L.length) % L.length] };
const arrows = s => `<div class="ar"><a class="ic" data-k="prev" href="#${S.show}/${ring(s, -1)}" aria-label="Previous section, ${ring(s, -1)}">${I.l}</a><a class="ic" data-k="next" href="#${S.show}/${ring(s, 1)}" aria-label="Next section, ${ring(s, 1)}">${I.r}</a></div>`;
const facts = (v) => `<div class="facts"><div><div class="big">${v.stage.toFixed(0)} m</div><div class="m sm">to the stage</div></div>${v.angle < 86 ? `<div><div class="big">${v.screen.toFixed(0)} m</div><div class="m sm">to the main screen</div></div>` : `<div><div class="big">Limited view</div><div class="m sm">The screens face away</div></div>`}</div>`;
const H = {
  aerial() {
    const s = SHOWS[S.show], n = picks().length;
    const intro = `<div class="intro"><h1 tabindex="-1">Pick your seat from above.</h1><p class="ev"><b>${s.name}</b> <span class="m">${portrait() ? s.short : s.date}</span></p>${portrait() ? '' : `<div class="go"><button class="btn" data-act="finder" data-tab="list" data-k="find">Choose a section</button><button class="btn q" data-act="finder" data-tab="best" data-k="best">Best seats</button>${review('q')}</div>`}</div>`;
    if (portrait()) return S.finder ? finder() : intro + ( `<div class="sheet glass">${card()}<div class="btns"><button class="btn q s" data-act="finder" data-tab="list" data-k="find">All sections</button><button class="btn q s" data-act="finder" data-tab="best" data-k="best">Best seats</button></div>${n ? `<div class="btns">${review('q s')}</div>` : ''}<div class="sw" role="group" aria-label="Show">${swHTML()}</div></div>`);
    return S.finder ? finder() : intro + card() + `<a class="more" href="#plan" data-act="more">Shows, levels and the full plan ${I.d}</a>`;
  },
  section() {
    const s = S.sec, i = info(s, S.show), P = picks(), here = SECTIONS[s].list.filter(mine).length, last = S.last && picked(S.last) ? S.last : P.at(-1), first = P.length === 1 && !viewed.has(key(P[0]));
    const free = SECTIONS[s].list.filter(q => isFree(q, S.show) && !picked(q)).length, tk = i.total - free - here;
    if (portrait()) return `<div class="sheet glass sec-s"><div class="row" style="align-items:center"><div><h2 tabindex="-1" style="font-size:24px">Section ${s}</h2><div class="m">${i.level}, ${i.left} left</div></div>${arrows(s)}</div><div style="margin-top:8px">${strip(s)}</div>
      ${P.length ? `<div class="btns"><a class="btn q" href="${url(last)}">See from ${last.sec === s ? '' : last.sec + ' '}${name(last)}</a>${review()}</div>` : '<p class="m sm" style="margin-top:12px;min-height:40px">Tap a seat above to fly to it, or pick by row here.</p>'}</div>`;
    const lg = (a, b, c) => `<div><span>${a}${b}</span><span class="m">${c}</span></div>`;
    return `<div class="panel glass"><div class="hd"><h2 tabindex="-1">Section ${s}</h2>${arrows(s)}</div><div class="m" style="margin-top:4px">${i.level}. ${i.left} of ${i.total} seats left.</div>
      <div class="mid">${S.tap === 'list' ? strip(s, true) : `${P.length > 3 && box.H < 780 ? '' : `<div class="mapbox">${mini(232, S.show, { lit: s })}</div>`}<div class="lg">${lg(I.free, 'Free, seat open', free)}${lg(I.taken, 'Taken, seat folded', tk)}${lg(I.mine, here === 1 ? 'Your seat' : 'Your seats', here)}</div>`}</div>
      <div class="bot"><div class="tabs" style="margin:0 0 16px" role="group" aria-label="What a tap on a seat does">${[['see', 'See view'], ['pick', 'Pick'], ['list', 'Seat list']].map(([k, t]) => `<button data-act="tap" data-v="${k}" data-k="t${k}" aria-pressed="${S.tap === k}">${t}</button>`).join('')}</div>
      ${P.length === 1 ? `<div class="row" style="margin-bottom:14px"><span class="big">${P[0].sec === s ? long(P[0]) : P[0].sec + ', ' + name(P[0])}</span><span class="big">${php(pr(P[0]))}</span></div>` : P.length ? chips(s) + `<div class="row" style="margin-bottom:12px"><span class="big">${plural(P.length)}</span><span class="big">${php(P.reduce((a, q) => a + pr(q), 0))}</span></div>` : `<p class="m">${S.tap === 'see' ? 'Tap a free seat and you fly into it.' : S.tap === 'pick' ? `Tap up to ${MAX} free seats.` : `Pick up to ${MAX} free seats, row by row.`}</p>`}
      ${P.length ? (first ? `<a class="btn w" href="${url(last)}">See the view</a>${review('q w')}` : `${review('w')}<a class="btn q w" href="${url(last)}">See the view from ${name(last)}</a>`) : ''}</div></div>`;
  },
  seat() {
    const q = S.seat, v = view(q, S.show), nb = neighbours(q, S.show), p = picked(q), bk = isBooked(q), free = isFree(q, S.show), ph = photoFor(q), pin = S.pin;
    if (S.cmp && pin) return compare();
    const main = bk ? `<a class="btn w" style="margin-top:20px" href="#tickets">This seat is yours</a>` : !free ? '<button class="btn w" style="margin-top:20px" disabled>This seat is taken</button>' : p ? `<a class="btn w" style="margin-top:20px" data-k="main" href="#${S.show}/review">Review ${plural(picks().length)}</a>` : `<button class="btn w" style="margin-top:20px" data-act="choose" data-k="main">Choose this seat</button>`;
    const nx = (s, l) => s ? `<a class="btn q s" data-k="${l}" href="${url(s)}" aria-label="${l === 'l' ? 'Previous' : 'Next'} free seat, ${long(s)}">${l === 'l' ? I.l : ''} Seat ${name(s)} ${l === 'l' ? '' : I.r}</a>` : '<span class="btn q s" aria-disabled="true">No more</span>';
    let note = ''; if (ph && !ph.exact) note = S.near || !live() ? `<div class="pill glass">Detailed view from row ${ph.row}, seat ${ph.n}<span class="lvn">, not from ${name(q)}</span>${live() ? ` <button class="link" style="color:#fff;white-space:nowrap" data-act="near">Back to ${name(q)}</button>` : ''}</div>` : `<button class="pill glass" data-act="near" data-k="near">Detailed view from row ${ph.row}, seat ${ph.n}</button>`; else if (!ph && !live() && wState !== 'loading') note = '<div class="pill glass">Drawn view. The 3D hall is not available here.</div>';
    return `<div class="seatp glass"><div class="row"><h2 tabindex="-1">${long(q)}</h2><span class="big">${php(pr(q))}</span></div><div class="m" style="margin-top:3px">Section ${q.sec}, ${LEVELS[q.sec[0]]}. <span style="white-space:nowrap">${sideOf(v.angle)}.</span></div>${facts(v)}${main}
      <div class="nb">${nx(nb[0], 'l')}${nx(nb[1], 'r')}</div><div class="xt">${p ? '<button class="btn q s" data-act="choose" data-k="un">Remove seat</button>' : ''}${pin && !same(pin, q) ? `<button class="btn q s" data-act="cmp" data-k="cmp">Compare with ${pin.sec === q.sec ? '' : pin.sec + ' '}${name(pin)}</button>` : `<button class="btn q s" data-act="pin" data-k="pin" aria-pressed="${!!pin}">${pin ? 'Kept to compare' : 'Keep to compare'}</button>`}</div></div>
      <div class="here glass">${mini(portrait() ? 92 : 168, S.show, { lit: q.sec, seat: q, cone: 1 })}<div class="sm m" style="margin-top:6px">You are here</div></div>${note}`;
  },
  review() {
    const P = picks(); return `<div class="mid-c"><div class="rvw glass"><h2 tabindex="-1">${P.length ? 'Your seats' : 'No seats chosen yet'}</h2><div class="m" style="margin-top:4px">${SHOWS[S.show].name}, ${SHOWS[S.show].date}</div>
      ${P.length ? `<ul>${P.map(q => `<li><img class="th" data-shot="${key(q)}" alt="View from ${long(q)}" ${shotAttr(q)}><span><b style="font-weight:500;font-size:17px">${long(q)}</b><br><span class="m sm">Section ${q.sec}<span class="lvn">, ${LEVELS[q.sec[0]]}</span></span></span><span style="font-weight:500">${php(pr(q))}</span><button class="ic" data-act="drop" data-q="${key(q)}" aria-label="Remove section ${q.sec}, ${long(q)}">${I.x}</button></li>`).join('')}</ul>
      <div class="row tot"><span class="big">${plural(P.length)}</span><span class="big">${php(P.reduce((a, q) => a + pr(q), 0))}</span></div><button class="btn w" data-act="confirm">Confirm ${plural(P.length)}</button><p class="m sm" style="margin-top:14px;text-align:center">No payment and no personal details. Your tickets stay in this browser.</p>` : `<p class="m" style="margin:14px 0 20px">Open a section and tap a seat to see the stage from it.</p><a class="btn w" href="#${S.show}">Back to the arena</a>`}</div></div>`;
  },
  ticket() {
    const t = S.ticket, q = t.seats[S.tix], n = t.seats.length, s = SHOWS[t.show];
    return `<div class="mid-c"><div class="tk"><div class="h"><h1 tabindex="-1">${n === 1 ? `${name(q)} is yours.` : `${n} seats are yours.`}</h1><div class="tkb"><button class="btn q" data-act="ics" data-k="ics">Add to calendar</button><button class="btn q" data-act="png" data-k="png">Save ticket</button><a class="btn" href="#${t.show}/${key(q)}">See my view</a></div></div>
      <article class="pass" aria-label="Ticket, section ${q.sec}, ${long(q)}"><div class="pic"><img src="${q.img}" alt="${q.note || `The stage seen from section ${q.sec}, ${long(q)}`}"><div><h2>${s.name}</h2><p>${s.date}</p>${q.note ? `<small>${q.note}</small>` : ''}</div></div>
      <div class="pap"><i class="perf"></i><div class="row" style="font-weight:600"><span>Phoebe’s Arena</span><span style="color:#5a606d;font-weight:400">${n === 1 ? '1 ticket' : `${S.tix + 1} of ${n} tickets`}</span></div>
      <div style="display:flex;gap:26px;margin-top:20px">${[['Section', q.sec], ['Row', q.row], ['Seat', q.n]].map(([a, b]) => `<div><div class="g">${a}</div><div class="n">${b}</div></div>`).join('')}</div>
      <div class="row" style="align-items:end;margin-top:auto;padding-top:16px"><div><div class="g">Level</div><div style="font-weight:500">${LEVELS[q.sec[0]]}</div><div class="g" style="margin-top:10px">Sample price</div><div style="font-weight:500">${php(q.price)}</div></div><div class="pm">${mini(118, t.show, { lit: q.sec })}</div></div><div class="g" style="margin-top:16px;font-size:12.5px">Sample ticket. Not valid for entry.</div></div></article>
      ${n > 1 ? `<div class="pgr"><button class="ic" data-act="tix" data-d="-1" data-k="tp" aria-label="Previous ticket">${I.l}</button><span class="m">${long(q)}</span><button class="ic" data-act="tix" data-d="1" data-k="tn" aria-label="Next ticket">${I.r}</button></div>` : ''}</div></div>`;
  },
  tickets() {
    return `<div class="mid-c"><div class="tks"><h1 tabindex="-1" style="font-size:clamp(38px,3.9vw,56px)">My tickets</h1>${S.tickets.length ? `<ul>${S.tickets.map(t => `<li><img src="${t.seats[0].img}" alt=""><div><div class="big">${SHOWS[t.show].name}</div><div class="m">${SHOWS[t.show].date}</div><div style="margin-top:8px">${t.seats.length === 1 ? `Section ${t.seats[0].sec}, row ${t.seats[0].row}, seat ${t.seats[0].n}` : together(t.seats)}</div></div><div class="tkb"><a class="btn s" href="#ticket/${t.id}">Open</a><button class="btn q s" data-act="cancel" data-id="${t.id}" data-k="c${t.id}">${S.sure === t.id ? 'Really cancel?' : 'Cancel'}</button></div></li>`).join('')}</ul>` : `<p class="m" style="margin:16px 0 22px">Nothing booked in this browser yet.</p><a class="btn" href="#${S.show}">Choose a seat</a>`}</div></div>`;
  },
};
// 216 row B, seats 8 to 13
function together(L) { const G = []; for (const q of [...L].sort((a, b) => a.sec.localeCompare(b.sec) || a.row.localeCompare(b.row) || a.n - b.n)) { const g = G.at(-1); if (g && g.sec === q.sec && g.row === q.row) g.n.push(q.n); else G.push({ sec: q.sec, row: q.row, n: [q.n] }) }
  return G.map(g => { const a = g.n[0], b = g.n.at(-1), run = g.n.length > 2 && b - a === g.n.length - 1; return `Section ${g.sec}, row ${g.row}, seat${g.n.length > 1 ? 's' : ''} ${run ? `${a} to ${b}` : g.n.length > 1 ? g.n.slice(0, -1).join(', ') + ' and ' + b : a}` }).join('<br>') }
function finder() {
  const t = S.finder; return `<div class="finder glass" role="region" aria-label="Find seats"><header><h2 tabindex="-1" style="font-size:24px">${t === 'list' ? 'Sections' : 'Best seats for me'}</h2><button class="ic" data-act="close" aria-label="Close">${I.x}</button></header>
  <div class="tabs" role="group" aria-label="How to find seats"><button data-act="finder" data-tab="list" data-k="fl" aria-pressed="${t === 'list'}">Sections</button><button data-act="finder" data-tab="best" data-k="fb" aria-pressed="${t === 'best'}">Best for me</button></div>
  ${t === 'list' ? `<div class="fl"><div class="chips" role="group" aria-label="Level">${Object.entries(LEVELS).map(([k, v]) => `<button class="chip" data-act="level" data-l="${k}" data-k="lv${k}" aria-pressed="${!!S.levels[k]}">${v === 'General Admission' ? 'General' : v}</button>`).join('')}</div><div><label class="lab" for="mx"><span>Price up to</span><output id="mxo">${php(S.max)}</output></label><input id="mx" type="range" min="2500" max="12000" step="500" value="${S.max}" data-in="max" style="--p:${(S.max - 2500) / 95}%"></div></div><div class="list">${secList()}</div>`
    : `<div class="fl"><div><div class="lab"><span>Seats together</span></div><div class="chips" role="group" aria-label="Seats together">${[1, 2, 3, 4, 5, 6].map(n => `<button class="chip" style="flex:1;padding:0" data-act="bn" data-n="${n}" data-k="bn${n}" aria-pressed="${S.best.n === n}">${n}</button>`).join('')}</div></div><div><label class="lab" for="bm"><span>Each seat up to</span><output id="bmo">${php(S.best.max)}</output></label><input id="bm" type="range" min="2500" max="12000" step="500" value="${S.best.max}" data-in="bmax" style="--p:${(S.best.max - 2500) / 95}%"></div><div class="chips" role="group" aria-label="What matters most">${[['close', 'Closest'], ['straight', 'Straight on'], ['cheap', 'Cheapest']].map(([k, v]) => `<button class="chip" style="flex:1;padding:0 6px" data-act="by" data-v="${k}" data-k="by${k}" aria-pressed="${S.best.by === k}">${v}</button>`).join('')}</div></div><div class="list" aria-live="polite">${recs()}</div>`}</div>`;
}
const secList = () => { const L = ORDER.filter(passes); return L.length ? Object.entries(LEVELS).map(([k, v]) => { const G = L.filter(s => s[0] === k); return G.length ? `<h3>${v}, ${plural(G.length, 'section')}</h3>` + G.map(s => { const i = info(s, S.show); return `<a class="li ${s === S.lit ? 'on' : ''}" href="#${S.show}/${s}" data-s="${s}" data-k="li${s}"><b>${s}</b><span class="m">${i.left} of ${i.total} left</span><span><span class="vh">from </span>${php(i.lo)}</span></a>` }).join('') : '' }).join('') : '<p class="m" style="padding:12px">No section fits. Raise the price or add a level.</p>' };
let recL = [];
function recs() { recL = best(S.show, S.best); if (recL.length) queueMicrotask(() => light(recL[0].sec)); return recL.length ? recL.map((r, i) => { const a = r.seats[0].n, b = r.seats.at(-1).n; return `<div class="rec" data-s="${r.sec}"><span class="big" style="font-size:18px">${r.sec}, row ${r.row}, ${a === b ? 'seat ' + a : `seats ${a} ${b - a > 1 ? 'to' : 'and'} ${b}`}</span><span style="font-weight:500">${php(r.price * r.seats.length)}</span><span class="m sm" style="grid-column:1/-1">${LEVELS[r.sec[0]]}. ${r.stage.toFixed(0)} m to the stage. ${sideOf(r.angle)}.</span><div class="acts"><button class="btn s" data-act="take" data-i="${i}" data-k="tk${i}">Take ${a === b ? 'this seat' : 'these'}</button><a class="btn q s" href="${url(r.seats[r.seats.length >> 1])}">See the view</a></div></div>` }).join('') : `<p class="m" style="padding:12px">No ${S.best.n} seats together at that price. Try fewer seats or a higher price.</p>` }
function compare() {
  const A = S.pin, B = S.seat, one = q => { const v = view(q, S.show), p = picked(q); return `<article><img data-shot="${key(q)}" alt="View from section ${q.sec}, ${long(q)}" ${shotAttr(q)}><div class="in"><div class="row"><h2>${long(q)}</h2><span class="big">${php(pr(q))}</span></div><div class="m" style="margin-top:3px">Section ${q.sec}. ${sideOf(v.angle)}. ${v.stage.toFixed(0)} m to the stage, ${v.angle < 86 ? v.screen.toFixed(0) + ' m to the screen' : 'limited view'}.</div><small class="m" data-note="${key(q)}">${shots.get(S.show + key(q))?.note || ''}</small>${isFree(q, S.show) ? `<button class="btn w ${p ? 'q' : ''}" data-act="both" data-q="${key(q)}">${p ? 'Chosen' : 'Choose ' + name(q)}</button>` : '<button class="btn w" disabled>Taken</button>'}</div></article>` };
  return `<h2 class="vh" tabindex="-1">Compare two views</h2><div class="cmp">${one(A)}${one(B)}</div>`;
}
const firstFree = () => { const e = $('.strip', ui), f = e && !e.classList.contains('grid') && $('.seat:not([disabled])', e); if (e) e.scrollLeft = f ? f.offsetLeft - e.offsetLeft - 8 : 0 };
let painted = '';
function paint(anim = true) {
  const id = [S.mode, S.sec, S.mode === 'seat' && key(S.seat), S.finder, S.cmp, S.mode === 'ticket' && S.ticket?.id].join(), fresh = id !== painted, hadFocus = ui.contains(document.activeElement), k = document.activeElement?.dataset?.k, sc = $$('.rows,.strip,.list,.mid-c', ui).map(e => [e.className.split(' ')[0], e.scrollLeft, e.scrollTop]);
  painted = id; ui.innerHTML = H[S.mode](); $('#swTop').innerHTML = swHTML(); $('#swTop').hidden = !['aerial', 'section'].includes(S.mode); swMove(!anim || fresh);
  const b = $('#back'), to = { section: [S.show, 'Whole arena'], seat: S.cmp ? [url(S.seat).slice(1), 'Close comparison'] : [`${S.show}/${S.seat?.sec}`, `Back to section ${S.seat?.sec}`], review: [S.last ? `${S.show}/${S.last.sec}` : S.show, 'Add more seats'], ticket: [S.ticket?.show, 'Whole arena'], tickets: [S.show, 'Whole arena'] }[S.mode];
  b.hidden = !to; if (to) { b.href = '#' + to[0]; b.textContent = to[1]; b.dataset.act = S.cmp ? 'uncmp' : '' } $('.brand').href = '#' + S.show; $('#mine').hidden = !S.tickets.length || S.mode === 'tickets' || (S.mode !== 'aerial');
  $('.portrait [aria-pressed=true]', $('.rows', ui) || document.createElement('i'));
  if (!fresh) sc.forEach(([c, x, y]) => { const e = $('.' + c, ui); if (e) { e.scrollLeft = x; e.scrollTop = y } });
  else { const r = $('.rows [aria-pressed=true]', ui); if (r && !$('.grid', ui)) r.parentNode.scrollLeft = r.offsetLeft - r.parentNode.clientWidth / 2 + 22; const sL = S.last?.sec === S.sec && $(`.strip [data-k="s${S.last.n}"]`, ui); if (sL) sL.parentNode.scrollLeft = sL.offsetLeft - sL.parentNode.clientWidth / 2; else firstFree() }
  if (fresh && anim && !reduced) gsap.from([...ui.children].flatMap(c => c.classList.contains('intro') || c.classList.contains('cmp') ? [...c.children] : [c]), { opacity: 0, y: 18, duration: .55, stagger: .06, ease: 'power3.out', delay: S.mode === 'aerial' ? .1 : .3, clearProps: 'transform,opacity' });
  const f = !fresh && k && $(`[data-k="${k}"]`, ui); if (f) f.focus({ preventScroll: true }); else if (hadFocus || (fresh && booted)) $('h1,h2', ui)?.focus({ preventScroll: true });
  if ((S.mode === 'review' || S.cmp) && fresh) fillShots();
}

// ---- pictures of a seat's view: path-traced if there is one, else the live 3D, else drawn --------------------------------------------------------
const shotAttr = q => { const s = shots.get(S.show + key(q)); return s ? `src="${s.src}"` : `src="data:image/gif;base64,R0lGODlhAQABAAAAACw="` };
async function shot(q) {
  const show = S.show, id = show + key(q); if (shots.has(id)) return shots.get(id); await viewsP; const p = photoFor(q); let r = null, sure = true;
  if (!p?.exact) for (let i = 0; i < 60 && wState === 'loading'; i++) await wait(100); if (S.show !== show) return null;
  if (p?.exact) r = { src: p.src + '?v=1', note: '' };
  else if (live()) { if (W3.show !== show) await stageFor(show); await wait(30); if (S.show !== show) return null; let src = null; try { src = W3?.photo(q) } catch { } if (src) r = { src, note: '' } }
  if (!r) { sure = wState !== 'loading'; if (p) r = { src: p.src + '?v=1', note: `Detailed view from section ${q.sec}, row ${p.row}, seat ${p.n}` }; else { const c = document.createElement('canvas'); c.width = 960; c.height = 540; drawView(c, q, S.show); r = { src: c.toDataURL('image/jpeg', .8), note: `Drawn view from ${long(q)}` } } }
  if (sure) shots.set(id, r); return r;
}
let filling = Promise.resolve();
function fillShots() { const L = S.cmp ? [S.pin, S.seat] : picks(), show = S.show; return filling = filling.then(async () => { for (const q of L) { if (S.show !== show || !(S.mode === 'review' || S.cmp)) return; const r = shots.get(show + key(q)) || await shot(q); if (!r) return; $$(`[data-shot="${key(q)}"]`).forEach(i => { if (i.src !== r.src) { i.src = r.src; gsap.from(i, { opacity: 0, duration: D(.4) }) } }); $$(`[data-note="${key(q)}"]`).forEach(i => i.textContent = r.note) } }) }

// ---- ticket: calendar, picture, storage ---------------------------------------------------------------------------------------------------------------
// a full browser store gives up the pictures of the oldest tickets first
const stand = (q, show) => { const p = photoOf(q.sec, show); return p ? { src: p.src, note: `Detailed view from section ${q.sec}, row ${p.row}, seat ${p.n}` } : { src: plateFile(show, 'desktop'), note: 'The arena from above' } };
function keepTickets() { if (save('localStorage', 'pa-tickets', S.tickets)) return true; for (let i = S.tickets.length - 1; i >= 0; i--) { const a = S.tickets[i]; S.tickets[i] = { ...a, seats: a.seats.map(q => { if (!q.img.startsWith('data:')) return q; const s = stand(q, a.show); return { ...q, img: s.src, note: s.note } }) }; if (save('localStorage', 'pa-tickets', S.tickets)) return true } return false }
async function confirm() {
  const P = picks().slice(); if (!P.length) return; const b = $('[data-act=confirm]'); b.disabled = true; b.textContent = 'Making your ticket'; await fillShots(); if (S.mode !== 'review' || !P.every(q => picked(q))) return; const id = Date.now().toString(36);
  const t = { id, show: S.show, seats: P.map(q => { const s = shots.get(S.show + key(q)) || stand(q, S.show); return { sec: q.sec, row: q.row, n: q.n, price: pr(q), img: s.src, note: s.note } }) };
  S.tickets.unshift(t); S.picks[S.show] = []; S.last = null; rebook(); if (!keepTickets()) { say('This browser does not keep tickets, so save it as a picture.') }
  save('sessionStorage', 'pa-picks', S.picks); for (const q of P) states(q.sec); plan0?.show && plan0.refresh(); plan1?.show && plan1.refresh(); bar2(); go('ticket/' + id, true);
}
function file(name, blob) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) }
function ics() {
  const t = S.ticket, s = SHOWS[t.show], stamp = new Date().toISOString().replace(/[-:]|\.\d+/g, ''), esc = v => v.replace(/([,;])/g, '\\$1');
  file(`${t.show}-phoebes-arena.ics`, new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Phoebes Arena//Concept//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${t.id}@phoebes-arena.invalid`, `DTSTAMP:${stamp}`, `DTSTART:${s.ics}`, `DTEND:${s.end}`, `SUMMARY:${s.name} at Phoebe’s Arena`, `LOCATION:${esc('Phoebe’s Arena (concept)')}`, 'DESCRIPTION:' + esc(t.seats.map(q => `${q.sec} row ${q.row} seat ${q.n}`).join('; ') + '. Sample ticket, not valid for entry.'), 'END:VEVENT', 'END:VCALENDAR'].map(l => { const o = []; while (l.length > 60) { o.push(l.slice(0, 60)); l = ' ' + l.slice(60) } return [...o, l].join('\r\n') }).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' })); say('Calendar file saved.');
}
async function png() {
  const t = S.ticket, q = t.seats[S.tix], s = SHOWS[t.show], c = document.createElement('canvas'), W = 1880, H = 744, x = c.getContext('2d'); c.width = W; c.height = H; await Promise.all(['400', '500', '600'].map(w => document.fonts.load(w + ' 40px HG', 'Aa₱'))); const im = new Image(); im.src = q.img; try { await im.decode() } catch { }
  x.beginPath(); x.roundRect(0, 0, W, H, 52); x.clip(); x.fillStyle = '#0c0d12'; x.fillRect(0, 0, W, H); const pw = W - 704; if (im.naturalWidth) { const k = Math.max(pw / im.naturalWidth, H / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.save(); x.beginPath(); x.rect(0, 0, pw, H); x.clip(); x.drawImage(im, (pw - w) * .6, (H - h) / 2, w, h); x.restore() }
  const g = x.createLinearGradient(0, H / 2, 0, H); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.85)'); x.fillStyle = g; x.fillRect(0, 0, pw, H);
  const tx = (a, X, Y, z, w, f, al = 'left') => { x.font = `${w} ${z}px HG, sans-serif`; x.fillStyle = f; x.textAlign = al; x.letterSpacing = z > 40 ? -z * .03 + 'px' : '0px'; x.fillText(a, X, Y) };
  tx(s.name, 52, H - 108, 76, 500, '#fff'); tx(s.date, 52, H - 56, 30, 400, '#dfe4ec'); if (q.note) tx(q.note, 52, H - 22, 22, 400, '#c3c9d4');
  x.fillStyle = '#f1f3f6'; x.fillRect(pw, 0, 704, H); x.fillStyle = '#c3c8d1'; for (let y = 40; y < H - 40; y += 22) x.fillRect(pw - 1, y, 4, 12); x.globalCompositeOperation = 'destination-out'; for (const y of [0, H]) { x.beginPath(); x.arc(pw, y, 28, 0, 7); x.fill() } x.globalCompositeOperation = 'source-over';
  const L = pw + 58; tx('Phoebe’s Arena', L, 80, 30, 600, '#0c0d11'); tx(t.seats.length > 1 ? `${S.tix + 1} of ${t.seats.length} tickets` : '1 ticket', W - 56, 80, 30, 400, '#5a606d', 'right'); let X = L; for (const [a, b] of [['Section', q.sec], ['Row', q.row], ['Seat', q.n]]) { tx(a, X, 158, 26, 400, '#5a606d'); tx(String(b), X, 238, 80, 500, '#0c0d11'); X += Math.max(x.measureText(String(b)).width, 84) + 54 }
  tx('Level', L, 456, 26, 400, '#5a606d'); tx(LEVELS[q.sec[0]], L, 494, 30, 500, '#0c0d11'); tx('Sample price', L, 552, 26, 400, '#5a606d'); tx(php(q.price), L, 590, 30, 500, '#0c0d11'); tx('Sample ticket. Not valid for entry.', L, H - 52, 25, 400, '#5a606d');
  const mw = 268, mx = W - 56 - mw, my = 330; x.fillStyle = '#14161c'; x.beginPath(); x.roundRect(mx, my, mw, 292, 28); x.fill(); const k = 2.35, cx = mx + mw / 2, cy = my + 146, path = o => { x.beginPath(); o.forEach(p => x.lineTo(cx + p[0] * k, cy - p[1] * k)); x.closePath(); x.fill() }; for (const id of ORDER) { x.fillStyle = id === q.sec ? s.ac : `rgba(255,255,255,${{ 2: .26, 4: .17, 5: .11 }[id[0]]})`; path(SECTIONS[id].poly) } x.fillStyle = 'rgba(255,255,255,.85)'; path(STAGE[t.show].deck);
  c.toBlob(b => { file(`${t.show}-${q.sec}-${q.row}${q.n}.png`, b); say('Ticket saved as a picture.') }, 'image/png');
}

// ---- actions ---------------------------------------------------------------------------------------------------------------------------------------------
const unkey = k => { const m = /^(\w+)\/([A-Z])-(\d+)$/.exec(k); return m && seatOf(m[1], m[2], +m[3]) };
const refit = () => { gsap.to(map, { overwrite: true, opacity: 0, duration: D(.12) }); flyT(aerialT(), .5, 'power3.out').then(() => { drawMap(); gsap.to(map, { overwrite: true, opacity: 1, duration: D(.25) }) }) };
const A = {
  finder(d) { S.finder = d.tab; intent(); if (S.mode !== 'aerial') { go(S.show); return } paint(); if (d.tab === 'list') { S.levels ??= {} } dims(); light(S.lit, true); if (portrait()) { window.scrollTo(0, 0); refit() } },
  close() { S.finder = null; paint(); $('[data-k=find]')?.focus({ preventScroll: true }); light(S.lit, true); if (portrait()) refit() },
  level(d) { S.levels[d.l] = !S.levels[d.l]; $(`[data-l="${d.l}"]`).setAttribute('aria-pressed', S.levels[d.l]); $('.list').innerHTML = secList(); dims() },
  bn(d) { S.best.n = +d.n; paint(false) }, by(d) { S.best.by = d.v; paint(false) },
  take(d) { const r = recL[+d.i]; S.picks[S.show] = r.seats.slice(); S.last = r.seats[0]; save('sessionStorage', 'pa-picks', S.picks); states(r.sec); plan0?.show && plan0.refresh(); plan1?.show && plan1.refresh(); bar2(); say(`${plural(r.seats.length)} chosen in section ${r.sec}.`); go(`${S.show}/${r.sec}`) },
  tap(d) { S.tap = d.v; paint(false) }, row(d) { S.row[S.sec] = d.r; const x = $('.rows').scrollLeft; paint(false); $('.rows').scrollLeft = x; firstFree() }, seat(d) { toggle(unkey(d.q)) },
  drop(d) { toggle(unkey(d.q)); if (S.mode === 'review') $('h2', ui)?.focus() }, choose() { toggle(S.seat) }, both(d) { toggle(unkey(d.q)) },
  pin() { S.pin = S.pin && same(S.pin, S.seat) ? null : S.seat; paint(false); if (S.pin) { shot(S.seat); say(`${name(S.seat)} is kept. Open another seat and compare the two.`) } }, cmp() { S.cmp = true; scene.classList.add('soft'); paint() }, uncmp() { S.cmp = false; paint(); scenes(true) },
  async near() { S.near = !S.near; const p = photoFor(S.seat); if (S.near) await showPhoto(p); else show2(photo, false, .6); paint(false) },
  confirm, ics, png, tix(d) { const n = S.ticket.seats.length; S.tix = (S.tix + +d.d + n) % n; paint(false) },
  cancel(d) { if (S.sure !== d.id) { S.sure = d.id; paint(false); return } const t = S.tickets.find(a => a.id === d.id); S.tickets = S.tickets.filter(a => a !== t); S.sure = null; save('localStorage', 'pa-tickets', S.tickets); rebook(); for (const q of t.seats) states(q.sec); plan0?.show && plan0.refresh(); plan1?.show && plan1.refresh(); bar2(); paint(false); say('Ticket cancelled. The seats are free again.') },
  more() { $('#below').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }) }, whole() { plan1.focus(null); $('#psel').value = ''; bar2() },
};
document.addEventListener('click', e => { const b = e.target.closest('[data-act]'); if (b?.dataset.act && A[b.dataset.act]) { e.preventDefault(); A[b.dataset.act](b.dataset) } else if (e.target.closest('a[href^="#"]') && S.mode === 'aerial') { const h = e.target.closest('a').getAttribute('href').slice(1); if (h === location.hash.slice(1) || (h === S.show && !location.hash)) { e.preventDefault(); S.finder = null; paint(); light(S.lit, true); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) } } });
document.addEventListener('input', e => { const k = e.target.dataset?.in; if (!k) return; const v = +e.target.value; e.target.style.setProperty('--p', (v - 2500) / 95 + '%'); if (k === 'max') { S.max = v; $('#mxo').textContent = php(v); $('.list').innerHTML = secList(); dims() } else { S.best.max = v; $('#bmo').textContent = php(v); $('.list').innerHTML = recs() } });
for (const n of ['pointerover', 'focusin']) ui.addEventListener(n, e => { const s = e.target.closest('.li,.rec')?.dataset.s; if (s && S.mode === 'aerial') light(s) });
ui.addEventListener('click', e => { const s = e.target.closest('.mini [data-s]')?.dataset.s; if (s && S.mode === 'section' && s !== S.sec) go(`${S.show}/${s}`) });
document.addEventListener('keydown', e => {
  if (e.key === 'Escape') { if (S.finder) A.close(); else if (S.cmp) A.uncmp(); else if (S.mode !== 'aerial') location.hash = $('#back').getAttribute('href') }
  if (S.mode === 'seat' && !S.cmp && /^Arrow/.test(e.key) && !e.target.closest('input,select')) { S.look ??= [0, 0]; S.look[0] = Math.max(-1, Math.min(1, S.look[0] + ({ ArrowLeft: .12, ArrowRight: -.12 }[e.key] || 0))); S.look[1] = Math.max(-.4, Math.min(.4, S.look[1] + ({ ArrowUp: .08, ArrowDown: -.08 }[e.key] || 0))); if (live()) { if (!S.near) show2(photo, false, .3); W3.look(...S.look) } else { S.yaw = S.look[0]; drawSeat() } e.preventDefault() }
});

// ---- routes: #afterlight, #afterlight/203, #afterlight/203/J-10, #afterlight/review, #ticket/id, #tickets -----------------------------------------------------
function go(h, replace) { if (replace) { history.replaceState(null, '', '#' + h); route() } else if (location.hash === '#' + h) route(); else location.hash = h }
let booted = false;
function route() {
  let hash = location.hash.slice(1); try { hash = decodeURIComponent(hash) } catch { } const [a, b, c] = hash.split('/'), isShow = Object.hasOwn(SHOWS, a), was = { show: S.show, mode: S.mode, sec: S.sec }; let mode = 'aerial', sec = null, seat = null, show = isShow ? a : S.show; S.cmp = false; S.look = null; S.sure = null;
  if (a === 'tickets') mode = 'tickets'; else if (a === 'ticket') { const t = S.tickets.find(t => t.id === b); mode = t ? 'ticket' : 'tickets'; if (t) { if (S.ticket !== t) S.tix = 0; S.ticket = t; show = t.show } }
  else if (isShow && b === 'review') mode = 'review';
  else if (isShow && Object.hasOwn(SECTIONS, b)) { mode = 'section'; sec = b; S.lit = b; const m = /^([A-Z])-(\d+)$/.exec(c || ''); if (m && (seat = seatOf(b, m[1], +m[2]))) mode = 'seat' }
  if (mode !== 'aerial') S.finder = null; Object.assign(S, { show, mode, sec, seat }); body.dataset.mode = mode; if (sec) S.row[sec] = seat ? seat.row : S.row[sec]; if (seat && !S.last) S.row[sec] = seat.row; S.near = false;
  root.classList.toggle('rosewire', show === 'rosewire'); const lock = mode !== 'aerial'; if (lock !== root.classList.contains('locked')) { root.classList.toggle('locked', lock); scrollTo(0, 0); layout(); window.ScrollTrigger?.refresh() }
  document.title = { aerial: `${SHOWS[show].name} at Phoebe’s Arena`, section: `Section ${sec}, ${SHOWS[show].name}`, seat: seat && `${long(seat)}, section ${sec}`, review: 'Your seats', ticket: 'Your ticket', tickets: 'My tickets' }[mode] + (mode === 'aerial' ? '' : ' | Phoebe’s Arena');
  const swap = booted && was.show !== show; if (swap) S.row = seat ? { [sec]: seat.row } : {}; paint();
  if (swap) { plan0?.show && plan0.setShow(show); if (plan1) belowShow(); if (W3 && was.mode !== 'aerial') gsap.to(veil, { opacity: 1, duration: D(.28), onComplete: async () => { for (let i = 0; W3 && W3.show !== S.show && i < 200; i++) { await stageFor(S.show); if (W3 && W3.show !== S.show) await wait(40) } allStates(); states(S.sec || '203'); gsap.to(veil, { opacity: 0, duration: D(.7), delay: D(.1) }) } }); else if (W3) { stageFor(show); allStates() } plate(); if (mode === 'aerial') { dims(); light(S.lit, true) } }
  if (mode !== 'aerial') intent();
  if (booted || mode !== 'aerial') { if (!(swap && mode === was.mode && sec === was.sec && live() && mode === 'section') || !mOn) scenes(!booted); }
  booted = true;
}
const allStates = () => { if (W3) for (const id of ORDER) W3.setStates(id, (row, n) => stateOf(seatOf(id, row, n))) };
addEventListener('hashchange', route);
// a ticket made or cancelled in another tab counts here too
addEventListener('storage', e => { if (e.key !== 'pa-tickets') return; S.tickets = sound(read('localStorage', 'pa-tickets', [])); rebook(); for (const h in SHOWS) S.picks[h] = S.picks[h].filter(q => isFree(q, h)); allStates(); plan0?.show && plan0.refresh(); plan1?.show && plan1.refresh(); bar2(); dirty = 9; if (S.mode === 'ticket' && !S.tickets.some(t => t.id === S.ticket.id)) route(); else paint(false) });
 let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(layout) });

// ---- below the fold ------------------------------------------------------------------------------------------------------------------------------------------
const pickView = (lv, show, first) => { const L = { 2: ['206', '205', '217', '203', '204', '202', '201'], 4: ['405', '418', '407', '402', '404', '401'], 5: ['501', '522', '505', '517', '503A', '506'] }[lv]; for (const s of [...(first ? [first] : []), ...L, ...ORDER.filter(s => s[0] === lv)]) { const p = photoOf(s, show); if (p && seatOf(s, p.row, p.n)) return { ...p, q: seatOf(s, p.row, p.n) } } const s = L[0], R = SECTIONS[s].rows.C; return { sec: s, row: 'C', n: 9, q: R[8] } };
const range = lv => { const V = ORDER.filter(s => s[0] === lv).flatMap(s => SECTIONS[s].list), v = V.map(q => view(q, S.show)).filter(a => a.angle < 80); return { a: Math.min(...v.map(x => x.stage)), b: Math.max(...v.map(x => x.stage)), lo: Math.min(...v.map(x => x.up)), hi: Math.max(...v.map(x => x.up)), n: V.length, p: Math.min(...ORDER.filter(s => s[0] === lv).map(s => info(s, S.show).lo)) } };
let lv = '2';
function buildBelow() {
  const near = (sec, show) => Math.min(...SECTIONS[sec].list.map(q => view(q, show).stage)).toFixed(0);
  $('#below').innerHTML = `<section class="sec" aria-labelledby="h-shows"><h2 id="h-shows">Two nights, two very different floors.</h2><div class="two">${Object.entries(SHOWS).map(([k, s]) => `<div><a class="shot" href="#${k}" aria-label="Open ${s.name}" data-shot2="${k}"></a><h3>${s.name}</h3><p class="m">${s.date}</p><p class="m">${k === 'afterlight' ? `A long walkway runs down the floor to a diamond stage. The front of 205 and 218 is ${near('205', k)} m from it.` : `A wide cross stage sits in the front half of the floor. The front of 207 and 216 is ${near('207', k)} m from it.`}</p><a class="btn q" href="#${k}">Choose seats</a></div>`).join('')}</div></section>
  <section class="sec" aria-labelledby="h-lv"><h2 id="h-lv">What each level sees.</h2><p class="lede">Higher seats take in the whole floor and the full light show. Lower seats trade that for faces.</p><div class="lv"><div id="lvl"></div><div class="pw"><div class="pics" id="pics"></div><div class="cap" id="cap"></div></div></div></section>
  <section class="sec" id="plan" aria-labelledby="h-plan"><h2 id="h-plan">Every seat, numbered.</h2><p class="lede">All ${ORDER.length} sections and ${ORDER.reduce((a, s) => a + SECTIONS[s].list.length, 0).toLocaleString('en-US')} seats, drawn from the seating plan. Tap a section to come closer, then tap seats to choose them.</p><div class="key"><span><i style="background:#c2354b"></i>Free</span><span><i style="background:#363943"></i>Taken</span><span><i style="background:var(--ac)"></i>Yours</span></div><div class="pl"><div class="host" id="ph"></div><div class="bar"><label><span class="vh">Go to a section</span><select id="psel"><option value="">Whole plan</option>${Object.entries(LEVELS).map(([k, v]) => `<optgroup label="${v}">${ORDER.filter(s => s[0] === k).map(s => `<option value="${s}">Section ${s}</option>`).join('')}</optgroup>`).join('')}</select></label><button class="btn q s" data-act="whole" id="pwh" hidden style="background:rgba(30,33,42,.92)">Whole plan</button></div><div class="bar2 glass" id="bar2" hidden></div></div></section>`;
  $('#foot').innerHTML = `<div><a class="brand" href="#${S.show}">${$('.brand svg').outerHTML}<span>Phoebe’s Arena</span></a><nav aria-label="Footer"><a href="#tickets">My tickets</a><a href="#${S.show}">Back to the arena</a></nav></div><div><p>This is a concept for a better way to book arena seats. Phoebe’s Arena, Afterlight and Rosewire are invented. Prices, dates and seats left are samples.</p><p>Nothing is sold here. No payment or personal details are asked for, and tickets you make stay in this browser. Suites, floor standing and the pulled-back courtside rows are not bookable. Distances are measured in a straight line from the seat.</p></div>`;
  plan1 = new Plan($('#ph'), { gsap, reduced, onSection: s => { plan1.focus(s); $('#psel').value = s; bar2() }, onSeat: q => { if (isBooked(q)) return say(`${long(q)} is already yours.`); if (!picked(q) && !isFree(q, S.show)) return say(`${long(q)} is taken.`); toggle(q) } }); plan1.mine = mine;
  const pad = () => plan1.pad = innerWidth < 760 ? { left: 4, right: 4, top: 66, bottom: 80 } : { left: 30, right: 30, top: 34, bottom: 74 }; pad(); addEventListener('resize', pad);
  $('#psel').addEventListener('change', e => { plan1.focus(e.target.value || null); bar2() });
  belowShow(); viewsP.then(() => { belowShow() });
  if (window.ScrollTrigger && !reduced) { for (const e of $$('.sec h2,.two>div,.lv,.pl')) gsap.from(e, { y: 46, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 92%', once: true } }); gsap.to(layer.parentNode, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '#stage', start: 'top top', end: 'bottom top', scrub: true, onLeaveBack: s => gsap.set(scene, { clearProps: 'transform' }) } }) }
}
function pic(host, p, show, w = 1280) { const old = [...host.children]; let e; if (p.src) { e = new Image(); e.src = p.src + '?v=1'; e.alt = p.alt || `The stage from section ${p.sec}, row ${p.row}, seat ${p.n}`; e.loading = 'lazy' } else { e = document.createElement('canvas'); e.width = w; e.height = w * .5625; e.setAttribute('role', 'img'); e.setAttribute('aria-label', `Drawn view from section ${p.sec}, row ${p.row}, seat ${p.n}`); drawView(e, p.q, show) } host.append(e); const go = () => gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: D(.6), onComplete: () => old.forEach(o => o.remove()) }); e.tagName === 'IMG' && !e.complete ? (e.onload = go) : go() }
function belowShow() {
  plan1.setShow(S.show); bar2(); for (const k in SHOWS) { const a = $(`[data-shot2=${k}]`), v = pickView('2', k), p = v.src ? v : { ...v, src: plateFile(k, 'desktop').split('?')[0], alt: `The whole arena from above, set for ${SHOWS[k].name}` }; if (a.dataset.f !== (p.src || 'd')) { a.dataset.f = p.src || 'd'; a.innerHTML = ''; pic(a, p, k) } } levels();
}
function levels() {
  $('#lvl').innerHTML = Object.entries(LEVELS).map(([k, v]) => { const r = range(k); return `<button class="l" data-lv="${k}" aria-pressed="${k === lv}"><b class="row"><span>${v}</span><span>From ${php(r.p)}</span></b><p>${r.lo.toFixed(0)} to ${r.hi.toFixed(0)} m above the floor, ${r.a.toFixed(0)} to ${r.b.toFixed(0)} m from the stage. ${r.n.toLocaleString('en-US')} seats.</p></button>` }).join('');
  const p = pickView(lv, S.show, { 2: '204' }[lv]); pic($('#pics'), p, S.show); $('#cap').innerHTML = `<span>${p.src ? 'Detailed view' : 'Drawn view'} from section ${p.sec}, row ${p.row}, seat ${p.n}</span><a class="link" style="color:#fff" href="${url(p.q)}">Sit there ${I.r}</a>`;
}
$('#below').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b && b.dataset.lv !== lv) { lv = b.dataset.lv; levels(); $(`[data-lv="${lv}"]`).focus({ preventScroll: true }) } });
function bar2() { const b = $('#bar2'); if (!b) return; const P = picks(); b.hidden = !P.length; $('#pwh').hidden = !plan1.sec; b.innerHTML = P.length ? `<span>${P.length === 1 ? `${P[0].sec}, ${name(P[0])}` : plural(P.length)} <span class="m">${php(P.reduce((a, q) => a + pr(q), 0))}</span></span><a class="btn s" href="#${S.show}/review">Review</a>` : '' }

// ---- start ----------------------------------------------------------------------------------------------------------------------------------------------------------
const sr = document.createElement('div'); sr.id = 'sr'; sr.className = 'vh'; sr.setAttribute('aria-live', 'polite'); body.append(sr);
{ const h = location.hash.slice(1).split('/')[0]; if (Object.hasOwn(SHOWS, h)) S.show = h } root.classList.toggle('rosewire', S.show === 'rosewire');
layout(); route(); if (S.mode === 'aerial') { setT(aerialT()); drawMap() }
document.fonts?.ready.then(() => { swMove(true); if (S.mode === 'aerial') { setT(aerialT()); drawMap() } });
const later = window.requestIdleCallback || (f => setTimeout(f, 300)), boot = () => later(() => { buildBelow(); setTimeout(() => { if (!navigator.connection?.saveData) intent() }, 900) }, { timeout: 1200 });
document.readyState === 'complete' ? boot() : addEventListener('load', boot);
document.addEventListener('visibilitychange', () => { if (!W3) return; document.hidden ? W3.pause() : ['section', 'seat'].includes(S.mode) && W3.resume() });
