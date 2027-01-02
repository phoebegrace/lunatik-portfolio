import * as M from './model.js?v=11';
import { SHOWS, LISTED, fullName, SECTIONS, ORDER, FLOOR, LEVELS, levelsOf, CAMERAS, STAGE, STANDS, MAX, ACCENT, php, seatOf, key, same, isFree, isPending, isResale, canBuy, turned, price, info, view, best, sum, isOpen, openOf, isFloor, isTiny, reach, isGame, isV, standOf, standsOf, spotAt, spotNear, placeName, tiers, tierOf, TIER, SUITES, SUITE_SHOWS, PREMIER, isS, suiteOf, suitesOf, suiteAt, suiteState, suiteSpot, suiteSide, suitePic, suiteSum, bestSuites, fieldAt, labelOf, inLoop, focusOf } from './model.js?v=11';
import { Plan, PricePlan, priceArt, mini, drawView, swap, el } from './plan.js?v=13';
import { booking, load, unkey } from './book.js?v=15';
import * as K from './store.js?v=4';
import { openMenu } from './menu.js?v=6';

const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)], root = document.documentElement, body = document.body;
const gsap = window.gsap, device = matchMedia('(prefers-reduced-motion:reduce)').matches, touch = matchMedia('(hover:none)').matches, D = d => reduced ? 0 : d; let reduced = device;   // the device decides until the profile says otherwise
window.ScrollTrigger && gsap.registerPlugin(window.ScrollTrigger);
const plural = (n, w = 'seat') => `${n.toLocaleString('en-US')} ${w}${n === 1 ? '' : 's'}`, esc = v => String(v).replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t) };

const S = { from: null, wide: false, show: 'afterlight', mode: 'aerial', sec: null, seat: null, lit: '203', finder: null, levels: { V: 1, 1: 1, 2: 1, S: 1, 4: 1, 5: 1 }, max: null, best: { n: 2, max: null, by: 'close', stand: false, suite: false, guests: 8 }, guests: {}, tap: 'see', row: {}, spot: {}, last: null, pin: null, cmp: false, chg: false, near: false, yaw: 0, tier: null, psec: null, page: '', at: '', tab: 'tickets' };
// who is signed in, the cart, checkout and tickets live in book.js; it reaches the arena through these
const B = booking(S, { say: m => say(m), go: (h, x) => go(h, x), route: () => route(), paint: a => paint(a), shotFor: q => shot(q), have: q => shots.get(S.show + key(q)), plain: (q, h) => stand(q, h), calm: () => reduced, device, home: () => S.at, up: () => booted,
  motion() { const was = reduced; setCalm(); if (was !== reduced) renew() }, stopLine() { queue?.destroy(); queue = null },
  redraw(sec) { setSuites(); sec && !isV(sec) ? states(sec) : allStates(); plan0?.show && plan0.refresh(); dirty = 9 },
  // a layer over the arena is gone: the arena itself never went away
  unlay() { if (!S.at || ['home', 'events'].includes(S.at) || S.page === S.at) return go(S.at || 'home', true); history.replaceState(null, '', '#' + S.at); document.title = S.name; paint(false) } });
const setCalm = () => { reduced = S.set.motion === undefined ? device : !S.set.motion; root.classList.toggle('calm', reduced); if (plan0) plan0.reduced = reduced };
{ const t = K.get('sessionStorage', 'pa-turned', []); if (Array.isArray(t)) for (const e of t) if (Array.isArray(e) && ['taken', 'free'].includes(e[1])) turned.set(String(e[0]), e[1]) }
const picks = () => S.picks[S.show], picked = q => picks().some(p => same(p, q)), isBooked = q => B.own.has(S.show + '/' + key(q)), mine = q => picked(q) || isBooked(q), inArea = id => picks().filter(q => q.sec === id).length;
// one's own places wait like anybody else's while they are being paid for
const stateOf = q => isBooked(q) ? 'mine' : picked(q) ? S.paying === S.show ? 'pending' : 'mine' : isFree(q, S.show) ? 'free' : isResale(q, S.show) ? 'resale' : isPending(q, S.show) ? 'pending' : 'taken', state3 = q => ({ pending: 'taken', resale: 'free' })[stateOf(q)] || stateOf(q), pr = q => price(q.sec, q.row, S.show), total = P => php(P.reduce((a, q) => a + pr(q), 0)), portrait = () => body.classList.contains('portrait');
const url = q => q.stand ? `#${S.show}/${q.sec}/stand` : q.suite ? `#${S.show}/${q.sec}/${q.view || 'seats'}` : `#${S.show}/${q.sec}/${q.row}-${q.n}`, name = q => q.stand ? 'VIP ' + q.sec.slice(1) : q.suite ? 'Suite ' + q.sec.slice(1) : `${q.row} ${q.n}`, long = q => q.stand ? 'Standing place' : q.suite ? placeName(q.sec) : `Row ${q.row}, seat ${q.n}`, full = q => q.suite ? placeName(q.sec) : `${placeName(q.sec)}, ${q.stand ? 'standing place' : long(q).toLowerCase()}`;
const RESALE = 'Resale, same price, new ticket made for you.', leftOf = i => `${i.left} ${i.resale ? `free, ${i.resale} resale` : 'left'}`;
const things = P => { const N = P.filter(q => !q.suite), s = P.length > N.length ? '1 suite' : ''; return N.length ? things_(N) + (s && ' and ' + s) : s || things_(N) };
const things_ = P => plural(P.length, P.every(q => q.stand) ? 'place' : P.some(q => q.stand) ? 'ticket' : 'seat'), goal = () => isGame(S.show) ? 'court' : 'stage', ids = () => [...openOf(S.show), ...standsOf(S.show), ...suitesOf(S.show)];
// every level that is open, from the floor up
const LV = () => [...(standsOf(S.show).length ? [['V', 'VIP Standing']] : []), ...(isGame(S.show) ? [['1', LEVELS[1]]] : []), ['2', LEVELS[2]], ['S', PREMIER], ['4', LEVELS[4]], ['5', LEVELS[5]]];
const span = () => { const s = sum(S.show); return [Math.floor(s.lo / 500) * 500, Math.ceil(s.hi / 500) * 500] };
const viewed = new Set(), shots = new Map();
let views = {}; const viewsP = fetch('views/index.json?v=10').then(r => r.ok ? r.json() : {}).catch(() => ({})).then(v => views = v || {});
function photoOf(sec, show = S.show, q) {
  if (isS(sec)) { const p = suitePic(sec, show, q?.view), v = p && views[show]?.[p.key]; return v?.file ? { sec, from: p.id, own: p.own, by: p.by, view: v.view, yaw: v.yaw, pitch: v.pitch, src: 'views/' + v.file } : null }
  let v = views[show]?.[sec]; if (!v) return null; const L = Array.isArray(v) ? v : [v]; v = (q && L.find(a => a.row === q.row && +a.n === +q.n)) || L[0]; if (!v?.file) return null;
  return { sec, row: v.row, n: +v.n, spot: v.spot, yaw: v.yaw, pitch: v.pitch, src: /^views\//.test(v.file) ? v.file : 'views/' + (v.file.includes('/') ? v.file : show + '/' + v.file) };
}
// a seat that has a photo is faced exactly the way the photo was taken, so one melts into the other
const aim = q => { const p = photoFor(q); return p?.exact && p.yaw !== undefined ? { yaw: p.yaw, pitch: p.pitch } : {} };
const photoFor = q => { const p = photoOf(q.sec, S.show, q); return p && { ...p, exact: q.suite ? p.own : q.stand ? !!p.spot && q.x !== undefined && Math.hypot(p.spot[0] - q.x, p.spot[1] - q.y) < .3 : p.row === q.row && p.n === q.n } };
const photoText = (p, sec) => p.from ? p.own ? '' : `Picture from ${placeName(p.from)}, ${p.by}` : p.spot ? `Detailed view from another spot in ${placeName(sec)}` : `Detailed view from section ${sec}, row ${p.row}, seat ${p.n}`;
// where the visitor stands in an area: the spot tapped last, else the one with a photo, else the front
function spotOf(id, show = S.show) { const k = show + '/' + id; if (S.spot[k]) return S.spot[k]; const p = photoOf(id, show); if (!p?.spot) return spotAt(id, show, standOf(id, show).first || 0); const [x, y, z] = p.spot, i = standOf(id, show).spots.findIndex(s => Math.hypot(s.x - x, s.y - y) < .3); return { sec: id, stand: true, i, x, y, z, eye: z, yaw: p.yaw } }

// ---- icons ---------------------------------------------------------------------------------------------------------------
const svg = (w, h, d, x = '') => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" ${x}>${d}</svg>`;
const I = { u: svg(14, 9, '<path d="M2 2l5 5 5-5"/>'), plus: svg(16, 16, '<path d="M8 2v12M2 8h12"/>'), minus: svg(16, 16, '<path d="M2 8h12"/>'), me: svg(18, 18, '<circle cx="9" cy="6" r="3.4"/><path d="M2.500 16c.8-3.300 3.400-4.700 6.500-4.700s5.700 1.400 6.500 4.700"/>'), r: svg(16, 12, '<path d="M1 6h13M9.5 1.5L14 6l-4.5 4.5"/>'), l: svg(16, 12, '<path d="M15 6H2M6.5 1.5L2 6l4.5 4.5"/>'), d: svg(12, 16, '<path d="M6 1v13M1.5 9.500L6 14l4.5-4.5"/>'), x: svg(14, 14, '<path d="M2 2l10 10M12 2L2 12"/>'),
  free: '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="5" fill="#fff"/></svg>', taken: '<svg width="22" height="22" aria-hidden="true"><path d="M7 7l8 8m0-8l-8 8" stroke="#fff" stroke-opacity=".6" stroke-width="1.8" stroke-linecap="round"/></svg>', mine: '<svg width="22" height="22" aria-hidden="true"><circle cx="11" cy="11" r="10" fill="#fff"/><path d="M6.5 11.300l3.2 3.3 6-6.8" stroke="#06131f" stroke-width="2.3" fill="none" stroke-linecap="round" stroke-linejoin="round"/></svg>' };

// ---- the picture box: plate, 3D canvas and labels share one camera ----------------------------------------------------------
const layer = $('#layer'), scene = $('#scene'), stage = $('#stage'), ui = $('#ui'), map = $('#map'), tags = $('#tags'), marks = $('#marks'), photo = $('#photo'), drawn = $('#drawn'), planHost = $('#planHost'), veil = $('#veil');
const box = { W: 0, H: 0, x: 0, y: 0, w: 0, h: 0, cam: '' }, T = { s: 1, x: 0, y: 0 }; let P2 = {}, bounds;
const proj = (M, [x, y, z]) => { const r = M.map(m => m[0] * x + m[1] * y + m[2] * z + m[3]); return [(r[0] / r[3] + 1) / 2, (1 - r[1] / r[3]) / 2, r[3]] };
// too little room for the numbers of the suites: phones, and small windows
const tightS = () => !P2.S13 || box.cam === 'phone' || Math.abs(P2.S13.c[1] - P2.S12.c[1]) * box.h < 20;
// the field of a suite, seen from above, as the live 3D draws it
const fieldOf = (id, a = .18, y0 = .6, y1 = 1.84) => { const w = suiteOf(id).w / 2 - a; return [[-w, y1], [w, y1], [w, y0], [-w, y0]].map(([x, y]) => fieldAt(id, x, y)) };
const outline = id => isS(id) ? fieldOf(id) : isV(id) ? standOf(id, S.show).poly.map(p => [...p, 1.1]) : SECTIONS[id].outline, labelAt = id => labelOf(id, S.show);
function project() {
  const M = CAMERAS[box.cam]; P2 = {}; let a = 1, b = 0, c = 1, d = 0;
  for (const id of ORDER) for (const p of SECTIONS[id].outline.map(p => proj(M, p))) { a = Math.min(a, p[0]); b = Math.max(b, p[0]); c = Math.min(c, p[1]); d = Math.max(d, p[1]) }
  for (const id of ids()) P2[id] = { o: outline(id).map(p => proj(M, p)), c: proj(M, labelAt(id)), ...(isFloor(id) ? { h: reach(id, isTiny(id) ? 4.6 : 2).map(p => proj(M, p)) } : isS(id) ? { h: fieldOf(id, 0, ...(box.cam === 'phone' ? [-.9, 3.1] : [-.1, 2.4])).map(p => proj(M, p)) } : {}) };
  bounds = [a, b, c, d]; setTags();
}
const toPx = p => [box.x + T.x + p[0] * box.w * T.s, box.y + T.y + p[1] * box.h * T.s];
function aerialT() {
  const { W, H, w, h, x, y } = box, [a, b, c, d] = bounds, rim = .022; let L, R, Tp, B;
  if (box.cam === 'phone') { const i = !S.finder && $('.intro'), s = $('.sheet,.finder'); L = 0; R = W; Tp = (i ? i.offsetTop + i.offsetHeight : S.finder ? 66 : 210) + 4; B = (s ? s.offsetTop : H - 260) - 6 }
  else { if (W >= 1180 && W / H > 1.7 && W / H < 1.82) return { s: 1, x: 0, y: 0 }; L = Math.max(W < 900 ? 280 : 325, W * .3); R = W - 12; Tp = H < 480 ? 62 : 10; B = H - 10 }
  const aw = (b - a + (box.cam === 'phone' ? .03 : rim)) * w, ah = (d - c + (box.cam === 'phone' ? .02 : .05)) * h, s = Math.min(1.12, (R - L) / aw, (B - Tp) / ah);
  return { s, x: (L + R) / 2 - x - (a + b) / 2 * w * s, y: (Tp + B) / 2 - y - (c + d) / 2 * h * s };
}
const setT = t => { Object.assign(T, t); layer.style.transform = `translate(${T.x}px,${T.y}px) scale(${T.s})`; for (const g of [gHit, gMask?.lastElementChild]) g?.setAttribute('transform', `translate(${box.x + T.x} ${box.y + T.y}) scale(${T.s})`); place() };
const flyT = (t, d = 1.2, ease = 'power3.inOut') => { gsap.killTweensOf(T); if (!D(d)) { setT(t); return Promise.resolve() } return gsap.to(T, { ...t, duration: d, ease, onUpdate: () => setT({}) }) };
function layout() {
  const W = box.W = stage.clientWidth, H = box.H = stage.clientHeight; if (!W || !H) return; const up = W < 760 || W / H < .85, cam = up ? 'phone' : 'desktop', r = up ? 1080 / 2340 : 16 / 9, flip = cam !== box.cam;
  const was = portrait(); body.classList.toggle('portrait', up);
  box.w = Math.max(W, H * r); box.h = box.w / r; box.x = (W - box.w) / 2; box.y = (H - box.h) / 2; Object.assign(layer.style, { width: box.w + 'px', height: box.h + 'px', left: box.x + 'px', top: box.y + 'px' });
  const dp = Math.min(2, devicePixelRatio || 1); marks.width = W * dp; marks.height = H * dp; drawn.width = Math.min(1600, W * dp); drawn.height = drawn.width * H / W;
  if (flip) { box.cam = cam; project(); plate(true) }
  if (flip || was !== up) paint(false); else body.classList.toggle('mir', mir());
  if (S.mode === 'aerial' && !away) { gsap.killTweensOf(T); setT(aerialT()) } else setT({}); drawMap(); measure(); fitCards(); fitMap();
  if (W3) { W3.resize(); S.mode === 'aerial' ? 0 : setFrame(frame()); if (S.mode === 'seat') fitPhoto() } if (S.mode === 'seat' && !live()) drawSeat(); dirty = 9;
}

// ---- plates: the still pictures of the arena from above ----------------------------------------------------------------------------
const plates = [$('#plateA'), $('#plateB')]; let front = 0, plateSrc = '', plateP = Promise.resolve();
const plateFile = (show, cam = box.cam) => `img/${cam === 'phone' ? 'phone' : 'aerial'}-${show}.webp?v=4`, cardFile = (k, cam = box.cam) => LISTED[k]?.crowd ? `img/${cam === 'phone' ? 'phone' : 'aerial'}-${k}-crowd.webp?v=1` : plateFile(k, cam), artOf = (k, w = 'card') => LISTED[k]?.art?.[w], picOf = (k, w) => artOf(k, w) ? artOf(k, w) + '?v=2' : cardFile(k, 'desktop'), PAGES = ['home', 'about'], BARE = [...PAGES, 'account', 'events', 'plan', 'line', 'link', 'profile'], bare = m => BARE.includes(m);
const plate = instant => ['account', ...PAGES].includes(S.mode) ? plateP : plateP = plate_(instant);
async function plate_(instant) {
  const src = plateFile(S.show); if (src === plateSrc) return; plateSrc = src; const im = new Image(); im.src = src;
  try { await im.decode() } catch { if (src === plateSrc) { body.classList.add('noplate'); $('#world').style.visibility = ''; gsap.set([...plates, goneC], { opacity: 0 }) } return } if (src !== plateSrc) return;
  const a = plates[front], b = plates[front ^= 1]; b.src = src; try { await b.decode() } catch { } b.style.zIndex = 2; a.style.zIndex = 1; body.classList.remove('noplate'); gsap.killTweensOf([...plates, goneC], 'opacity'); drawGone();
  if (!['aerial', 'events'].includes(S.mode)) { gsap.set(a, { opacity: 0 }); gsap.set([b, goneC], { opacity: S.mode === 'section' && !live() ? .1 : 0 }); return }
  if (reduced || instant) { gsap.set([b, goneC], { opacity: 1 }); gsap.set(a, { opacity: 0 }); return }
  gsap.to(goneC, { opacity: 1, duration: .6, ease: 'power1.inOut' }); gsap.to(b, { opacity: 1, duration: .6, ease: 'power1.inOut', onComplete() { if (plates[front] === b) gsap.set(a, { opacity: 0 }) } });
}
const plateTo = (o, d = .5) => { const b = plates[front]; gsap.killTweensOf([...plates, goneC], 'opacity'); gsap.set(plates[front ^ 1], { opacity: 0 }); if (o) drawGone(); return gsap.to([b, goneC], { opacity: o, duration: D(d), ease: 'power1.inOut' }) };

// ---- the seats that cannot be had, seen from above: drawn dark over the picture, one's own in blue. It fades together with the picture
const goneC = $('#gone'); let goneSig = '';
function drawGone() {
  if (!box.w || !box.cam || S.mode !== 'aerial' || (film && !film.on)) return; const k = Math.min(2, devicePixelRatio || 1) * Math.max(1, aerialT().s), W = Math.min(2800, Math.round(box.w * k)), H = Math.round(W * box.h / box.w), L = openOf(S.show), sig = [S.show, box.cam, W, H, ...L.map(s => { const i = info(s, S.show); return i.left + '.' + i.resale }), picks().length, B.own.size, suitesOf(S.show).map(s => suiteWord(s)[0]).join('')].join();
  if (sig === goneSig) return; goneSig = sig; goneC.width = W; goneC.height = H; const g = goneC.getContext('2d'), M = CAMERAS[box.cam], put = (P) => { g.moveTo(P[0][0] * W, P[0][1] * H); for (let i = 1; i < P.length; i++) g.lineTo(P[i][0] * W, P[i][1] * H); g.closePath() };
  // a seat from above is its cushion and its back: [side, forward, up] in metres
  const parts = [[[-.25, .3, .48], [.25, .3, .48], [.25, -.2, .48], [-.25, -.2, .48]], [[-.25, -.18, .46], [.25, -.18, .46], [.25, -.3, .95], [-.25, -.3, .95]]];
  for (const [who, fill] of [['taken', 'rgba(11,12,17,.86)'], ['mine', ACCENT || '#8accff']]) { g.beginPath(); for (const s of L) for (const q of SECTIONS[s].list) { const st = stateOf(q); if ((st === 'pending' ? 'taken' : st) !== who) continue; for (const P of parts) put(P.map(([a, f, u]) => proj(M, [q.x - q.fy * a + q.fx * f, q.y + q.fx * a + q.fy * f, q.z + u]))) } g.fillStyle = fill; g.fill() }
  // the suites: one field each, red, dark or blue like a seat
  for (const id of suitesOf(S.show)) { const w = suiteWord(id); g.beginPath(); put(P2[id].o); g.fillStyle = w === 'mine' ? ACCENT : w === 'free' || w === 'resale' ? 'rgb(182,30,48)' : 'rgb(15,16,21)'; g.fill() }
}

// ---- section numbers and the lit section ------------------------------------------------------------------------------------------
// Every number is tied to a point of the hall in metres. From above that point is found in the still picture (P2 and T), on the way
// down in the live 3D (world.points), so a number stays on its section through every move. Only transform and opacity change per frame.
const passes = id => { if (isS(id)) { const w = suiteWord(id); return !!S.levels.S && (S.max ?? 1e9) >= span()[1] && w !== 'taken' && w !== 'pending' } const i = info(id, S.show); return !!S.levels[id[0]] && i.lo <= (S.max ?? 1e9) && i.left + i.resale > 0 };
const kNow = () => box.w * T.s, size = k => box.cam === 'phone' ? clamp(7.6 * k / 390, k < 330 ? 7 : 8, 15) : clamp(10.5 * k / 1440, 8.5, 15);
let gHit, gLit, gMask, tag = [], seen = null, holes = [], tagT = 0, fsRest = 10, settleR = 0, nearSeat = null;
function setTags() {
  if (!gHit) { gMask = el('mask', { id: 'sumask', maskUnits: 'userSpaceOnUse', x: -9999, y: -9999, width: 29999, height: 29999 }, el('defs', {}, map)); gHit = el('g', {}, map); gLit = el('g', {}, map) }
  const I_ = ids(); gHit.innerHTML = ''; gMask.innerHTML = '<rect x="-9999" y="-9999" width="29999" height="29999" fill="#fff"/><path/>'; for (const id of I_) el('path', { class: 'h', 'data-s': id }, gHit);
  tags.innerHTML = I_.map(id => `<b data-s="${id}" class="l${id[0]}">${isS(id) ? id.slice(1) : id}</b>`).join(''); tag = I_.map((id, i) => ({ id, e: tags.children[i], hit: gHit.children[i], P: labelAt(id), o: 0, to: 0, b: 1, dim: false, z: isS(id) ? .92 : isV(id) ? 1.45 : id[0] === '2' ? 1.14 : 1 })); seen = null;
  if (!P2[S.lit]) S.lit = '203'; setSuites();
}
// sizes and hit shapes for a window size: the only place that costs layout
function drawMap() {
  if (!bounds || !tag.length) return; fsRest = size(box.w * (S.mode === 'aerial' && !away ? T.s : aerialT().s));
  for (const t of tag) { t.e.style.fontSize = (fsRest * t.z).toFixed(2) + 'px'; t.w = (isS(t.id) ? t.id.length - 1 : t.id.length) * .6 * fsRest * t.z; shape(t) }
  // a lit section behind the suites is tinted around their fields, so that red stays red
  gMask.lastElementChild.setAttribute('d', suitesOf(S.show).map(id => 'M' + P2[id].o.map(p => (p[0] * box.w).toFixed(1) + ' ' + (p[1] * box.h).toFixed(1)).join('L') + 'Z').join(''));
  setT({}); dims(); light(S.lit, true); drawGone();
}
// the field that takes a tap. One that is darkened keeps to its seats, or the floor in front would go dark as well
const shape = t => t.hit.setAttribute('d', 'M' + (!(t.dim && isFloor(t.id)) && P2[t.id].h || P2[t.id].o).map(p => (p[0] * box.w).toFixed(1) + ' ' + (p[1] * box.h).toFixed(1)).join('L') + 'Z');
// what covers the picture: numbers go out before they slide under a panel
function measure() { const o = stage.getBoundingClientRect(); holes = $$('.panel,.sheet,.seatp,.here,.finder,.pill,.pin,.intro>*,.card,.top .btn,.top .brand,.m-b,.abtn').filter(e => e.offsetWidth).map(e => { const r = e.getBoundingClientRect(); return [r.left - o.left, r.top - o.top, r.right - o.left, r.bottom - o.top] }) }
const flying = () => live() && away;
function look3() { // called after every picture the 3D draws
  if (!flying() || !W3.points) return; const lit = S.lit && P2[S.lit] ? outline(S.lit) : [], q = W3.points([...tag.map(t => t.P), ...lit]); seen = { p: q.slice(0, tag.length), lit: q.slice(tag.length), c: W3._?.cam?.p || [0, 0, 60] }; place();
}
function place() {
  if (!tag.length || !bounds || !gLit) return; const now = performance.now(), dt = Math.min(.1, (now - tagT) / 1000); tagT = now;
  const three = flying() && seen, high = three ? sstep(30, 88, seen.c[2]) : 1, moved = away || Math.abs(kNow() / box.w - T.s) > 1e-6, k = size(kNow()) / fsRest, few = kNow() < 255, open = ['section', 'seat'].includes(S.mode) ? S.sec : null;
  // sitting down: everything goes quiet in the last metres, and comes back as the camera leaves
  let sit = 1; if (S.mode === 'seat' && S.seat) nearSeat = S.seat; if (three && nearSeat) { const d = Math.hypot(seen.c[0] - nearSeat.x, seen.c[1] - nearSeat.y, seen.c[2] - (nearSeat.eye ?? nearSeat.z + 1.15)); sit = sstep(3, 17, d); if (d > 30 && S.mode !== 'seat') nearSeat = null }
  const fast = reduced ? 1 : 1 - Math.exp(-dt * 11), quick = reduced ? 1 : 1 - Math.exp(-dt * 34); let L = [];
  tag.forEach((t, i) => {
    let o = 1, g = 1, x, y; if (three) { const p = seen.p[i]; if (p.depth < 2) { t.to = t.o = 0; t.gone = true; return } x = box.x + T.x + p.x * T.s; y = box.y + T.y + p.y * T.s; g = clamp(Math.pow(P2[t.id].c[2] / p.depth, .42), .8, 1.75); o = lerp(.72 * (1 - sstep(36, 66, p.depth)), 1, high) * sit * (t.id === open ? high : 1); t.d = p.depth } else { [x, y] = toPx(P2[t.id].c); t.d = 0 }
    t.gone = t.cut = false; t.x = x; t.y = y; t.b += ((t.id === S.lit && high > .5 ? 1.4 : 1) - t.b) * (reduced ? 1 : fast); t.s = k * g * t.b; const w = t.w * t.s / 2, h = fsRest * t.z * t.s * .42;
    if (few && t.id[0] !== '2' && !isV(t.id) && t.id !== S.lit) o = 0; if (isS(t.id)) { if (tightS() && t.id !== S.lit && (!three || kNow() < 700)) o = 0 } else if (t.dim && !away) o *= t.full ? .62 : .28;
    if (x < w || x > box.W - w || y < h || y > box.H - h) o = 0; else if (three && holes.some(r => x + w > r[0] - 6 && x - w < r[2] + 6 && y + h > r[1] - 4 && y - h < r[3] + 4)) { o = 0; t.cut = true }
    t.to = o; t.hw = w; t.hh = h; if (o > .02) L.push(t);
  });
  // never one number on another: the lit one first, then the nearest
  if (three || moved) { L.sort((a, b) => (b.id === S.lit) - (a.id === S.lit) || a.d - b.d); const K = []; for (const t of L) { const m = t.on === false ? 5 : 0; if (K.some(a => Math.abs(a.x - t.x) < a.hw + t.hw + m && Math.abs(a.y - t.y) < a.hh + t.hh + m)) { t.to = 0; t.on = false } else { K.push(t); t.on = true } } } 
  let busy = false; for (const t of tag) { if (t.gone) { if (t.e.style.opacity !== '0') t.e.style.opacity = 0; continue } t.o += (t.to - t.o) * (t.cut ? quick : fast); if (Math.abs(t.to - t.o) < .012) t.o = t.to; else busy = true; if (Math.abs(t.b - (t.id === S.lit && high > .5 ? 1.4 : 1)) > .004) busy = true; t.e.style.opacity = t.o.toFixed(3); if (t.o > 0) t.e.style.transform = `translate(${t.x.toFixed(2)}px,${t.y.toFixed(2)}px) translate(-50%,-50%) scale(${t.s.toFixed(3)})` }
  const g = gLit.lastElementChild; if (g && S.lit && P2[S.lit]) { let P = null; if (!three) P = P2[S.lit].o.map(toPx); else if (seen.lit.length && seen.lit.every(p => p.depth > 1)) P = seen.lit.map(p => [box.x + T.x + p.x * T.s, box.y + T.y + p.y * T.s]); { const v = P ? (high * sit * (away && !live() ? 0 : 1)).toFixed(3) : 0; for (const c of g.children) c.style.opacity = v } if (P && high > 0) { const d = 'M' + P.map(q => q[0].toFixed(1) + ' ' + q[1].toFixed(1)).join('L') + 'Z'; for (const c of g.children) if (c.tagName === 'path' && !c.classList.contains('lead')) c.setAttribute('d', d) } g.classList.toggle('fly', away || gsap.isTweening(T)); if (three) for (const c of g.querySelectorAll('[mask]')) c.removeAttribute('mask') }
  if (busy && !settleR && !flying()) settleR = requestAnimationFrame(() => { settleR = 0; place() });
}
// a suite that is gone is dark in the ring itself: a dark patch of the flat map over it would stay behind when the camera moves
function dims() { for (const t of tag) { const was = t.dim; t.dim = !passes(t.id); if (isFloor(t.id) && was !== t.dim) shape(t); t.full = t.dim && !isS(t.id) && !!S.levels[t.id[0]] && soldOut(t.id); t.hit.classList.toggle('dim', t.dim && !(isS(t.id) && S.levels.S && ['taken', 'pending'].includes(suiteWord(t.id)))) } place() }
function light(id, force) {
  if (id === S.lit && !force) return; S.lit = id; if (!gLit) return; [...gLit.children].forEach(o => force || away ? o.remove() : gsap.to(o, { opacity: 0, duration: D(.22), onComplete: () => o.remove() }));
  if (id && P2[id]) {
    const g = el('g', { class: isS(id) ? 'lit su' : 'lit' }, gLit); for (const k of ['a', 'b']) el('path', { class: k, ...(id[0] === '2' && !flying() ? { mask: 'url(#sumask)' } : {}) }, g); el('path', { class: 'c', 'stroke-width': portrait() ? 1.8 : 2.4 }, g);
    const c = !portrait() && !S.finder && S.mode === 'aerial' && !away && $('.card'); if (c) { const o = stage.getBoundingClientRect(), r = c.getBoundingClientRect(), n = P2[id].o.map(toPx).reduce((a, p) => p[0] < a[0] ? p : a), y = n[1]; if (y > r.top - o.top + 14 && y < r.bottom - o.top - 14 && n[0] - r.right > 20) { el('path', { class: 'lead', d: `M${r.right - o.left} ${y}H${n[0]}` }, g); el('circle', { cx: n[0], cy: y, r: 4.5, fill: '#fff' }, g) } }
    if (!force) gsap.from(g, { opacity: 0, duration: D(.22) });
  }
  const c = $('[data-card]'); if (c) { const t = document.createElement('template'); t.innerHTML = card(); const n = t.content.firstElementChild; c.innerHTML = n.innerHTML; for (const a of n.attributes) c.setAttribute(a.name, a.value) }   // the same element, so that it can still be fading in
  $$('.li.on').forEach(b => b.classList.remove('on')); $(`.li[data-s="${id}"]`)?.classList.add('on'); place();
}
const over = e => e.target.dataset?.s;
map.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const s = over(e); if (s && s !== S.lit) light(s); if (isS(s)) { const r = stage.getBoundingClientRect(); suiteTip(s, [e.clientX - r.left, e.clientY - r.top]) } else if (hovS) suiteTip(null); intent() });
map.addEventListener('pointerleave', () => suiteTip(null));
map.addEventListener('click', e => { const s = over(e); if (!s) return; if (e.pointerType === 'mouse' || s === S.lit && armed === s) go(`${S.show}/${s}`); else { armed = s; document.body.classList.add('arm'); light(s); intent() } }); let armed = null;   // .arm: windows too low for the card show it once a finger has chosen a section

// ---- 3D ------------------------------------------------------------------------------------------------------------------------------
let W3 = null, wState = 'idle', wPct = 0, dirty = 0; const force2d = new URLSearchParams(location.search).get('3d') === '0', lacks = new Set(), live = () => !!W3 && !lacks.has(S.show) && !(isV(S.sec) && !W3.toSpot) && !(isS(S.sec) && !W3.toSuite);   // an event or a standing area the 3D does not know falls back to the drawn plan
function intent() { if (wState === 'idle' && !force2d) world() }
async function world() {
  wState = 'loading'; const made = reduced;
  try {
    if (!document.createElement('canvas').getContext('webgl2')) throw 0;
    const m = await import('./world.js?v=14');
    const w = await m.createWorld({ canvas: $('#world'), base: '', show: S.show, reduced, suites: SUITES, onSuiteTap: id => { if (S.mode === 'section' && id !== S.sec && P2[id]) go(`${S.show}/${id}`) }, onSuiteHover: id => S.mode === 'section' && suiteTip(id !== S.sec ? id : null), free: clearOf, onProgress: p => { wPct = p; loading() }, onSeatHover: q => { hover(q && seatOf(q.sec, q.row, q.n)) }, onSeatTap: q => tapSeat(seatOf(q.sec, q.row, q.n)), onSectionTap: s => { s = s?.sec || s; if (S.mode === 'section' && s && s !== S.sec && P2[s]) go(`${S.show}/${s}`) }, onView: look3 });
    for (const id of [...FLOOR, ...ORDER]) w.setStates(id, (row, n) => state3(seatOf(id, row, n))); await w.setShow(S.show); W3 = w; setSuites(); if (w.show !== S.show) lacks.add(S.show); wState = 'ready'; W3.resize();
    if (S.mode === 'aerial') { await W3.toAerial({ instant: true }); if (S.mode === 'aerial') W3?.pause(); else scenes(true) } else scenes(true);
  } catch { wState = 'failed'; W3 = null }
  loading(); if (made !== reduced) return renew(); if (S.mode === 'seat') paint(false);
}
// if the 3D stops working, the drawn seats and views take over where the visitor is
async function stageFor(show) { try { await W3?.setShow(show); if (S.show === show && W3 && W3.show !== show) { await W3.setShow(show); if (S.show === show && W3 && W3.show !== show) lacks.add(show) } } catch { if (S.show === show) drop3d() } }
function drop3d() { if (!W3) return; try { W3.dispose() } catch { } W3 = null; wState = 'failed'; $('#world').style.visibility = 'hidden'; scenes(true); paint(false) }
addEventListener('error', e => { if (/world\.js|\/world\/|three\.module/.test(e.filename || '')) drop3d() }); let lostT;
const onWorld = (n, f) => layer.addEventListener(n, e => { if (e.target.id === 'world') f(e) }, true);
onWorld('webglcontextlost', () => { lostT = setTimeout(drop3d, 1800) }); onWorld('webglcontextrestored', () => clearTimeout(lostT));
// less or more motion was chosen in the profile: the 3D is set out anew the next time it is needed
function renew() { if (wState !== 'ready') return; tok++; try { W3.dispose() } catch { } const c = $('#world'), n = c.cloneNode(); c.replaceWith(n); W3 = null; wState = 'idle'; seen = null; lacks.clear(); clearTimeout(lostT); if (['section', 'seat'].includes(S.mode)) { intent(); scenes(true) } }
function loading() { const l = $('#load'), on = wState === 'loading' && (S.mode === 'section' || S.mode === 'seat'); l.hidden = !on; l.firstElementChild.textContent = S.mode === 'seat' ? 'Taking you to the seat' : 'Tap any seat, 3D is loading'; $('b', l).style.transform = `scaleX(${Math.max(.04, wPct)})` }
function frame() {
  const o = stage.getBoundingClientRect(), ox = -box.x, oy = -box.y, f = { left: ox, right: ox, top: oy, bottom: oy };
  if (S.mode === 'section') { const p = $('.panel,.sheet')?.getBoundingClientRect(); if (portrait()) { f.bottom += p ? o.bottom - p.top : 260; f.top += 64; f.left += 16; f.right += 16 } else { f.right += p ? o.right - p.left : 360; f.top += 80 } }
  if (S.mode === 'seat' && !portrait() && Object.keys(fr).length) return fr; if (S.mode === 'seat' && portrait()) { const p = $('.seatp')?.getBoundingClientRect(); f.bottom += p ? (o.bottom - p.top) * .8 : 200 }
  return f;
}
// the picture must not jump when the covered area changes, so a new frame is handed over once the camera is already moving
// on the right-hand side of the hall the performers are at the left of the picture: there the seat's panel and the small map change places, or the panel would cover them
const mir = () => { if (S.mode !== 'seat' || portrait() || box.H <= 480 || isGame(S.show) || S.seat?.view === 'lounge') return false; const [x, y] = labelAt(S.sec), F = focusOf(S.sec, S.show), C = STAGE[S.show].screen.center, t = Math.atan2(C[0] - x, C[1] - y) - Math.atan2(F[0] - x, F[1] - y); return Math.atan2(Math.sin(t), Math.cos(t)) > .25 };
// beside a seat's panel: from where to where the window is free, in clip units of the 3D, with room for the whole group of performers (widths as .seatp in style.css)
const clearOf = () => { if (portrait()) return null; const { W, H, w, x } = box, p = 28 + (H <= 480 ? 340 : W <= 1180 ? 360 : W >= 1700 ? 430 : 392), u = v => (v - x) / w * 2 - 1, m = mir(); return [u(m ? 0 : p) + .13, u(m ? W - p : W) - .13] };
let fr = {}; const setFrame = f => { fr = f; W3.setFrame(f) };
function travel(fn) { const f = frame(), diff = Object.keys(f).some(k => Math.abs(f[k] - (fr[k] ?? -1)) > 1); if (!diff) return fn(); if (W3.mode === 'aerial') { setFrame(f); return fn() } fn(); setFrame(f); return fn() }
const states = sec => { if (isS(sec)) return setSuites(); if (!W3) return; W3.setStates(sec, (row, n) => state3(seatOf(sec, row, n))); W3.refresh(sec); dirty = 9 };
const show2 = (e, on, d = .5) => { gsap.killTweensOf(e); if (on) e.style.visibility = 'visible'; return gsap.to(e, { opacity: on ? 1 : 0, duration: D(d), ease: 'power1.inOut', onComplete() { if (!on) e.style.visibility = 'hidden' } }) };

let tok = 0; const wait = ms => new Promise(r => setTimeout(r, ms));
const tagsOn = (v, d = .3) => { gsap.killTweensOf(tags); gsap.to(tags, { opacity: v ? 1 : 0, duration: D(d) }) };
// the still picture lies over the live one: without this the live one shows as a line along its edge
const rest = () => { if (!body.classList.contains('noplate')) $('#world').style.visibility = 'hidden' };
async function scenes(late, cut) {
  const t = ++tok, off = bare(S.mode), up = S.mode === 'aerial'; scene.classList.remove('soft'); hover(null); marksOn(false); loading(); map.classList.toggle('off', !up); measure();
  tagsOn(up || (!off && live())); gsap.to(map, { overwrite: true, autoAlpha: up || (!off && live()) ? 1 : 0, duration: D(.3) }); $('#world').style.visibility = (up ? !away && !body.classList.contains('noplate') : !off && !live()) ? 'hidden' : '';
  if (off) return void (W3 && wait(700).then(() => t === tok && W3?.pause()));
  const o = { instant: reduced || (late && !up) };
  if (up) {
    show2(planHost, false); show2(photo, false); show2(drawn, false); plan0?.focus(null);
    if (cut || (away && !live())) { if (away && W3) W3.toAerial({ instant: true }).then(() => t === tok && W3?.pause()); if (cut) { drawGone(); gsap.set([plates[front], goneC], { opacity: 1 }); away = false; rest(); flyT(aerialT(), 0); drawMap(); return } }
    if (live() && away) { W3.resume(); flyT(aerialT(), 1.4); await W3.toAerial(o); if (t !== tok) return; await plateTo(1, .5); if (t !== tok) return; away = false; W3?.pause(); rest(); drawMap() }
    else { plateTo(1, .7); await flyT(aerialT(), 1.1); if (t !== tok) return; away = false; rest(); drawMap() }
    return;
  }
  const home = { s: 1, x: 0, y: 0 }, V = isV(S.sec), U = isS(S.sec);
  planHost.style.pointerEvents = live() ? 'none' : '';
  if (live()) {
    const top = W3.mode === 'aerial' && !late && !reduced; if (!away) seen = null; W3.resume(); away = true; if (late) await wait(120); if (t !== tok) return; plateTo(0, late ? .6 : .34); if (top) { await wait(340); if (t !== tok) return } flyT(home, late ? 0 : 1.2); if (planHost.style.opacity > 0) show2(planHost, false, .6);
    show2(photo, false, .3); show2(drawn, false, .5); S.near = false;
    if (S.mode === 'section') { states(S.sec); await travel(() => U ? W3.toSuite(S.sec, o) : W3.toSection(S.sec, o)); if (t !== tok) return; if (!U) marksOn(true) }
    else { const q = S.seat; states(q.sec); if (!Object.keys(views).length) await Promise.race([viewsP, wait(400)]); if (t !== tok) return; const hop = W3.mode === 'seat' && atSec !== q.sec && !o.instant; if (hop) { await gsap.to(veil, { opacity: 1, duration: .3 }); if (t !== tok) return void gsap.to(veil, { opacity: 0, duration: .3 }) } atSec = q.sec; const w = { ...o, ...aim(q), ...(hop ? { instant: true } : {}) }; let there = true; await travel(async () => { if (U) return there = await (q.view === 'lounge' ? W3.toLounge(q.sec, w) : W3.toSuiteSeat(q.sec, w)); return V ? W3.toSpot({ x: q.x, y: q.y, z: q.z, yaw: q.yaw, ...aim(q) }, w) : W3.toSeat({ sec: q.sec, row: q.row, n: q.n }, w) }); if (hop) gsap.to(veil, { opacity: 0, duration: .6, delay: .05 }); if (t !== tok) return; await viewsP; if (t !== tok) return; viewed.add(V ? q.sec : key(q)); if (!there) { S.near = true; if (photoFor(q)) await showPhoto(photoFor(q)); if (t !== tok) return; paint(false) } else arrive(q) }
  } else {
    away = true; place();
    if (S.mode === 'section') {
      const c = P2[S.sec].c, s = 3, fx = portrait() ? box.W / 2 : (box.W - 360) / 2, fy = portrait() ? (box.H - 260) / 2 : box.H / 2;
      show2(photo, false, .3); show2(drawn, false, .3); flyT({ s, x: fx - box.x - c[0] * box.w * s, y: fy - box.y - c[1] * box.h * s }, 1.3); plateTo(live() || body.classList.contains('noplate') ? 0 : .1, 1.1); const p = plan2d(); show2(planHost, true, .8); p.spot = V ? spotOf(S.sec) : null; p.focus(S.sec);
    } else { const q = S.seat; await viewsP; if (t !== tok) return; show2(planHost, false, .5); plateTo(0, .5); viewed.add(V ? q.sec : key(q)); const p = photoFor(q); if (p && (!V || p.exact)) await showPhoto(p); else { show2(photo, false, .3); S.yaw = 0; drawSeat(); gsap.fromTo(drawn, { scale: 1.12 }, { scale: 1, duration: D(1.1), ease: 'power3.out' }); show2(drawn, true, .7) } if (t === tok) paint(false) }
  }
}
let away = false, atSec = null;   // a jump between far-apart seats dips to black instead of crossing the hall
function arrive(q) { const p = photoFor(q); if (p?.exact) showPhoto(p); if (S.mode === 'seat') paint(false) }
const V_ = '?v=6';
async function showPhoto(p) { const im = new Image(); im.src = p.src + V_; try { await im.decode() } catch { return false } if (S.mode !== 'seat' || S.seat.sec !== p.sec || p.from && S.seat.view !== (p.view === 'lounge' ? 'lounge' : 'seats')) return false; photo.src = im.src; photo.style.objectPosition = lean(p) + '% 50%'; fitPhoto(); await show2(photo, true, .8); return true }
// without the 3D an upright screen shows only a slice of the picture: the slice with the performers in it
const slice = () => portrait() ? Math.max(280, ($('.seatp')?.offsetTop || box.H) + 36) : box.H;
function lean(p) {
  const w = slice() * 16 / 9, q = p.from ? suiteOf(p.from) : p.spot ? { x: p.spot[0], y: p.spot[1] } : seatOf(p.sec, p.row, p.n); if (w <= box.W + 1 || p.yaw === undefined || !q) return 50; let t = Math.atan2(-q.x, focusOf(p.sec, S.show)[1] - q.y) - p.yaw * Math.PI / 180; t = Math.atan2(Math.sin(t), Math.cos(t)); t = Math.sign(t) * Math.min(.45, Math.max(0, Math.abs(t) - .157));
  return Math.max(0, Math.min(100, ((.5 + Math.tan(t) / 1.756) * w - box.W / 2) / (w - box.W) * 100));
}
// a finished picture lies over the live view at the size of its own lens; inside a lounge that is a wider one
const still_ = () => W3.still(S.seat?.view === 'lounge' ? 2 * 15 / 36 * 16 / 9 : undefined);
function fitPhoto() { const o = photo.style; o.pointerEvents = live() ? 'none' : ''; o.transform = ''; if (!live()) { o.maskImage = o.inset = o.width = o.height = o.left = o.top = ''; if (portrait()) { o.height = slice() + 'px'; o.maskImage = 'linear-gradient(#000 86%,transparent)' } return } const l = still_(), h = l.h * box.h, w = h * 16 / 9; o.inset = 'auto'; o.width = w + 'px'; o.height = h + 'px'; o.left = box.x + l.x * box.w - w / 2 + 'px'; o.top = box.y + l.y * box.h - h / 2 + 'px'; const X = l.dx * box.w, Y = l.dy * box.h; o.transform = `translate(${X.toFixed(2)}px,${Y.toFixed(2)}px)`;
  // where the picture ends inside the window it melts into the live view instead of stopping at an edge
  const x = parseFloat(o.left) + X, y = parseFloat(o.top) + Y, g = (to, a, b) => `linear-gradient(to ${to},${a > 1 ? 'transparent' : '#000'},#000 ${a > 1 ? 9 : 0}%,#000 ${b > 1 ? 91 : 100}%,${b > 1 ? 'transparent' : '#000'})`; o.maskImage = x > 1 || y > 1 || x + w < box.W - 1 || y + h < box.H - 1 ? g('right', x, box.W - x - w) + ',' + g('bottom', y, box.H - y - h) : 'none'; o.maskComposite = 'intersect' }
const drawSeat = () => S.seat && drawView(drawn, S.seat, S.show, S.yaw);
onWorld('pointermove', e => { if (e.buttons && S.mode === 'seat' && !S.near && +photo.style.opacity > 0) show2(photo, false, .45) });
for (const e of [photo, drawn]) { let x0 = null, p0 = 50; e.addEventListener('pointerdown', v => { x0 = v.clientX; p0 = e === photo ? parseFloat(photo.style.objectPosition) || 50 : S.yaw; e.setPointerCapture(v.pointerId) }); e.addEventListener('pointermove', v => { if (x0 === null) return; const d = v.clientX - x0; if (e === photo) photo.style.objectPosition = Math.max(0, Math.min(100, p0 - d / 3)) + '% 50%'; else { S.yaw = Math.max(-.8, Math.min(.8, p0 + d / 500)); drawSeat() } }); for (const n of ['pointerup', 'pointercancel']) e.addEventListener(n, () => x0 = null) }

// the photo sways with the pointer exactly like the live view under it
gsap.ticker.add(() => { if (S.mode !== 'seat' || !live() || !W3.still || S.near || !(+photo.style.opacity > 0)) return; const l = still_(); photo.style.transform = `translate(${(l.dx * box.w).toFixed(2)}px,${(l.dy * box.h).toFixed(2)}px)` });

// dots, crosses, ticks and row letters over the 3D seats
const mc = marks.getContext('2d'); let mOn = false, probe = '';
function marksOn(v) { mOn = v; dirty = 9; probe = ''; gsap.killTweensOf(marks); if (v) { gsap.fromTo(marks, { opacity: 0 }, { opacity: 1, duration: D(.4) }); tick() } else gsap.to(marks, { opacity: 0, duration: D(.12) }) }
function tick() { if (!mOn) return; requestAnimationFrame(tick); if (isV(S.sec)) return drawSpots(); const L = SECTIONS[S.sec]?.list; if (!L || !W3) return; const a = W3.project(L[0]), b = W3.project(L.at(-1)), p = `${a?.x.toFixed(1)},${a?.y.toFixed(1)},${b?.x.toFixed(1)},${b?.y.toFixed(1)}`; if (p !== probe || dirty > 0) { probe = p; dirty--; drawMarks(); if (hov) placeTip() } }
const at = q => { const p = W3.project(q); return p && p.visible !== false ? [p.x * T.s + box.x + T.x, p.y * T.s + box.y + T.y] : null };
function drawMarks() {
  const k = marks.width / box.W, c = mc, sec = SECTIONS[S.sec]; c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, box.W, box.H); c.lineCap = c.lineJoin = 'round';
  for (const row in sec.rows) {
    const R = sec.rows[row], P = R.map(at), i = P.findIndex((p, j) => p && P[j + 1]), gap = i < 0 ? 20 : Math.hypot(P[i][0] - P[i + 1][0], P[i][1] - P[i + 1][1]), r = Math.max(1.7, Math.min(6, gap * .15));
    R.forEach((q, j) => { const p = P[j]; if (!p) return; const [x, y] = p, st = stateOf(q);
      if (st === 'free') { c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = '#fff'; c.fill(); c.lineWidth = 1.3; c.strokeStyle = 'rgba(10,8,12,.5)'; c.stroke() }
      else if (st === 'resale') { const s = Math.max(4.2, Math.min(8, gap * .27)), a = new Path2D(swap(s)); c.save(); c.translate(x, y); c.lineWidth = Math.max(2, s * .42); c.strokeStyle = 'rgba(10,8,12,.6)'; c.stroke(a); c.fillStyle = '#fff'; c.fill(a); c.restore() }
      else if (st === 'pending') { const s = Math.max(2.6, r * 1.1); c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = 'rgba(12,13,18,.85)'; c.fill(); c.lineWidth = Math.max(1.1, r * .3); c.strokeStyle = '#fff'; c.stroke(); c.beginPath(); c.moveTo(x, y - s * .58); c.lineTo(x, y); c.lineTo(x + s * .46, y + s * .2); c.stroke() }
      else if (st === 'taken') { const s = r * .72; c.beginPath(); c.moveTo(x - s, y - s); c.lineTo(x + s, y + s); c.moveTo(x + s, y - s); c.lineTo(x - s, y + s); c.lineWidth = Math.max(1, r * .32); c.strokeStyle = 'rgba(255,255,255,.5)'; c.stroke() }
      else { const s = Math.max(6, Math.min(12, gap * .33)); c.beginPath(); c.arc(x, y, s, 0, 7); c.fillStyle = '#fff'; c.fill(); c.beginPath(); c.moveTo(x - s * .42, y + s * .03); c.lineTo(x - s * .13, y + s * .33); c.lineTo(x + s * .42, y - s * .29); c.lineWidth = s * .22; c.strokeStyle = '#06131f'; c.stroke() } });
    c.textAlign = 'center'; c.textBaseline = 'middle';
    // both ends of a row say its letter and its first or last number, on the free seats every number shows once there is room
    if (gap > 21) { c.font = `600 ${Math.min(13, gap * .42).toFixed(1)}px HG, Inter, sans-serif`; R.forEach((q, j) => { const p = P[j]; if (!p || !['free', 'resale'].includes(stateOf(q))) return; c.lineWidth = 3; c.strokeStyle = 'rgba(8,8,10,.7)'; c.strokeText(q.n, p[0], p[1] - r - 8); c.fillStyle = '#fff'; c.fillText(q.n, p[0], p[1] - r - 8) }) }
    for (const [a, b, n] of [[P[0], P[1], 1], [P.at(-1), P.at(-2), R.length]]) if (a && b) { const at_ = (k, t, f, col) => { const x = a[0] + (a[0] - b[0]) / gap * k, y = a[1] + (a[1] - b[1]) / gap * k + 5; if (x < 8 || x > box.W - 7 || y < 76 || y > box.H - 14) return; c.font = f; c.lineWidth = 4; c.strokeStyle = 'rgba(8,8,10,.75)'; c.strokeText(t, x, y); c.fillStyle = col; c.fillText(t, x, y) }, up = portrait() || box.H < 560; if (gap > 9) at_(gap * .5 + (up ? 8 : 10), n, `500 ${up ? 9 : 10.5}px HG, Inter, sans-serif`, '#d5dae3'); at_(gap * .5 + (gap > 9 ? up ? 21 : 27 : 9), row, `600 ${up ? 11 : 13}px HG, Inter, sans-serif`, '#fff') }
  }
  // the seat looked from last, and the one under the pointer in the list or in the picture
  for (const [q, col] of [[S.from?.sec === S.sec && S.from, ACCENT], [hov?.sec === S.sec && hov, '#fff']]) { const p = q && !q.stand && at(q); if (p) { c.beginPath(); c.arc(p[0], p[1], portrait() ? 13 : 16, 0, 7); c.lineWidth = 6; c.strokeStyle = 'rgba(8,8,10,.55)'; c.stroke(); c.lineWidth = 3; c.strokeStyle = col; c.stroke() }
  }
}
// a standing area: the three named spots and the one looked from last
function drawSpots() {
  const st = standOf(S.sec, S.show); if (!st || !W3?.points) return; const c = mc, k = marks.width / box.W, me = spotOf(S.sec), Q = W3.points([...st.spots.map(s => [s.x, s.y, 1.9]), [me.x, me.y, 1.9]]).map(p => [p.x * T.s + box.x + T.x, p.y * T.s + box.y + T.y]), pr_ = Q.map(q => q[0].toFixed(1) + q[1].toFixed(1)).join(); if (pr_ === probe && dirty <= 0) return; probe = pr_; dirty--;
  c.setTransform(k, 0, 0, k, 0, 0); c.clearRect(0, 0, box.W, box.H); c.font = `600 ${portrait() ? 13 : 15}px HG, Inter, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  Q.forEach(([x, y], i) => { const on = i === 3; if (i < 3 && i === me.i) return; c.beginPath(); c.arc(x, y, on ? 10 : 7, 0, 7); c.fillStyle = on ? ACCENT : '#fff'; c.fill(); c.lineWidth = 3; c.strokeStyle = on ? '#fff' : 'rgba(8,8,10,.7)'; c.stroke(); const N = SPOTS(S.sec), w = i < 3 ? N[i] : me.i >= 0 ? N[me.i] : 'You'; c.lineWidth = 4; c.strokeStyle = 'rgba(8,8,10,.8)'; c.strokeText(w, x, y - 23); c.fillStyle = '#fff'; c.fillText(w, x, y - 23) });
}
// the third spot of an area that runs along the walkway is beside the main stage, not at the back
const SPOTS = id => { const d = i => view(spotAt(id, S.show, i), S.show)[STAGE[S.show].arms || inLoop(id, S.show) ? 'screen' : 'stage']; return ['Front', 'Middle', d(2) < d(1) ? 'Side' : 'Back'] };
// where a tap on the live picture lands on the floor of the area, from four points whose place in the picture is known
function floorAt(px, py) {
  const Z = 1.6, st = standOf(S.sec, S.show), X = st.poly.map(p => p[0]), Y = st.poly.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y), W = [[a, c], [b, c], [b, d], [a, d]], Q = W3.points(W.map(p => [...p, Z])); if (Q.some(p => p.depth < 1)) return null;
  // on one plane x·depth, y·depth and depth are linear in the floor position, so the tap is one small system of equations
  const lin = f => { const v = Q.map(f); return [v[0], (v[1] - v[0]) / (b - a), (v[3] - v[0]) / (d - c)] }, U = lin(p => p.x * p.depth), V = lin(p => p.y * p.depth), D_ = lin(p => p.depth), m = [U[1] - px * D_[1], U[2] - px * D_[2], V[1] - py * D_[1], V[2] - py * D_[2]], e = [px * D_[0] - U[0], py * D_[0] - V[0]], det = m[0] * m[3] - m[1] * m[2];
  return Math.abs(det) < 1e-9 ? null : [a + (e[0] * m[3] - m[1] * e[1]) / det, c + (m[0] * e[1] - e[0] * m[2]) / det];
}
function standAt(x, y) { const p = spotNear(S.sec, S.show, x, y); if (!p) return; S.spot[S.show + '/' + S.sec] = p; if (S.mode === 'seat') route(); else go(url(p)) }
{ let d0 = null; onWorld('pointerdown', e => d0 = [e.clientX, e.clientY]); onWorld('pointerup', e => { if (!d0 || S.mode !== 'section' || !isV(S.sec) || !live() || Math.hypot(e.clientX - d0[0], e.clientY - d0[1]) > 8) return; const r = $('#world').getBoundingClientRect(), p = floorAt((e.clientX - r.left) / T.s, (e.clientY - r.top) / T.s); p && standAt(...p) }) }
// tooltip
const tip = $('#tip'); let hov = null;
function hover(q, xy) { if (q !== hov) { dirty = 2; $('.st.hot', ui)?.classList.remove('hot'); if (q) $(`.st[data-q="${key(q)}"]`, ui)?.classList.add('hot') } hov = q; if (!q || touch || !['section', 'aerial'].includes(S.mode)) { tip.hidden = true; return } const s = stateOf(q); tip.innerHTML = `<b>Section ${q.sec}, row ${q.row}, seat ${q.n}</b><span class="m">${isBooked(q) ? 'Your booked seat' : s === 'taken' ? 'Taken' : s === 'pending' ? 'Pending, someone is checking out' : php(pr(q)) + (s === 'mine' ? ', in your cart' : s === 'resale' ? ', resale' : '')}</span><svg width="20" height="9"><path d="M0 0h20l-8 7.4q-2 1.6-4 0z" fill="rgba(15,17,22,.86)"/></svg>`; tip.hidden = false; placeTip(xy); $('#world').style.cursor = s === 'taken' || s === 'pending' ? '' : 'pointer' }
let hovS = null;
function suiteTip(id, xy) {
  if (!id || touch || !['section', 'aerial'].includes(S.mode)) { if (hovS) { hovS = null; if (!hov) tip.hidden = true } return } hovS = id; const i = info(id, S.show);
  tip.innerHTML = `<b>${placeName(id)}</b><span class="m">${suiteSays(id)}${['free', 'resale'].includes(suiteWord(id)) ? `, ${php(i.lo)} for the whole suite` : ''}</span><svg width="20" height="9"><path d="M0 0h20l-8 7.4q-2 1.6-4 0z" fill="rgba(15,17,22,.86)"/></svg>`; tip.hidden = false;
  const s = !xy && W3?.suites?.[id], q = s && W3.points([s.label])[0]; placeTip(xy || (q && [q.x * T.s + box.x + T.x, q.y * T.s + box.y + T.y]) || [box.W / 2, box.H / 2]);
}
function placeTip(xy) { const p = xy || (live() && mOn ? at(hov) : plan0 && S.mode === 'section' ? plan0.screen(hov.x, hov.y) : null); if (!p) { tip.hidden = true; return } const w = tip.offsetWidth, h = tip.offsetHeight; tip.style.transform = `translate(${Math.max(8, Math.min(box.W - w - 8, p[0] - w / 2)).toFixed(1)}px,${Math.max(8, p[1] - h - 26).toFixed(1)}px)` }

// fallback plan inside the stage
let plan0 = null;
function plan2d() { if (!plan0) { plan0 = new Plan(planHost, { gsap, reduced, onSection: s => go(`${S.show}/${s}`), onSeat: tapSeat, onSpot: standAt, onHover: q => S.mode === 'section' && !live() && hover(q) }); plan0.mine = mine } const r = $('.panel,.sheet')?.getBoundingClientRect(), o = stage.getBoundingClientRect(); plan0.pad = portrait() ? { left: 8, right: 8, top: 70, bottom: r ? o.bottom - r.top + 8 : 280 } : { left: 40, right: r ? o.right - r.left + 30 : 380, top: 96, bottom: 40 }; if (plan0.show !== S.show) plan0.setShow(S.show); return plan0 }

// ---- picking -----------------------------------------------------------------------------------------------------------------------------
const PEND = 'Pending, someone is checking out. It may open again.', nope = q => say(isPending(q, S.show) ? `${long(q)}. ${PEND}` : `${long(q)} is taken.`);
function tapSeat(q) { if (!q || S.mode !== 'section') return; if (isBooked(q)) return say(`${long(q)} is already yours.`); if (!picked(q) && !canBuy(q, S.show)) return nope(q); if (S.tap === 'pick' && !portrait() && B.may(S.show)) toggle(q); else go(url(q)) }
function toggle(q, quiet) {
  if (q.suite) return takeSuite(q);
  if (q.stand) return step(q.sec, -1); const P = picks(), i = P.findIndex(p => same(p, q));
  if (i >= 0) P.splice(i, 1); else { if (!canBuy(q, S.show)) return false; if (!B.need(S.show, url(q).slice(1))) return false; if (B.room(S.show) < 1) { full_(); return false } P.push(q) }
  S.last = i >= 0 ? P.at(-1) || null : q; if (!quiet) $('#sr').textContent = i >= 0 ? `${long(q)} removed` : `${long(q)} chosen, ${things(P)} in total`; changed(q.sec); return true;
}
const full_ = () => { const h = B.held(S.show); say(h >= MAX ? `You already have ${h} tickets for this event. ${MAX} is the most.` : h ? `${MAX} is the most for one event, with the ${h === 1 ? 'ticket' : `${h} tickets`} you already have.` : `${MAX} is the most for one event. Remove one to choose another.`) };
// ---- Premier Suites: booked whole, with the number of guests
const suiteQ = id => ({ sec: id, suite: true, n: 1 }), suiteWord = id => stateOf(suiteQ(id)), inCart = id => picks().find(q => q.suite && q.sec === id);
const suiteSays = id => isBooked(suiteQ(id)) ? 'Your booked suite' : { free: 'Free', taken: 'Taken', pending: 'Pending, someone is checking out', resale: 'Resale, same price', mine: 'In your cart' }[suiteWord(id)];
const guestsOf = id => inCart(id)?.guests || S.guests[S.show + '/' + id] || suiteOf(id).seats;
/** the colours of the suites, in the live 3D and on their numbers */
function setSuites() { W3?.setSuiteStates?.(id => isOpen(id, S.show) ? suiteWord(id) : 'closed'); for (const t of tag) if (isS(t.id)) t.e.classList.toggle('mi', suiteWord(t.id) === 'mine') }
function takeSuite(q) {
  const P = picks(), i = P.findIndex(p => same(p, q)), n = placeName(q.sec);
  if (i >= 0) P.splice(i, 1); else { if (!canBuy(q, S.show)) return false; if (!B.need(S.show, `${S.show}/${q.sec}`)) return false; const h = B.suite(S.show); if (h) return say(h.own ? `You already have ${placeName(h.id)} for this event. One suite is the most.` : `One suite is the most for one event. Remove ${placeName(h.id)} first.`), false; P.push(suiteAt(q.sec, q.guests || guestsOf(q.sec))) }
  S.last = i >= 0 ? P.at(-1) || null : P.at(-1); $('#sr').textContent = i >= 0 ? `${n} removed` : `${n} chosen for ${plural(P.at(-1).guests, 'guest')}`; changed(q.sec); return true;
}
function setGuests(id, d) { const n = clamp(guestsOf(id) + d, 1, suiteOf(id).seats), q = inCart(id); S.guests[S.show + '/' + id] = n; if (q) { q.guests = n; B.saveCart() } $('#sr').textContent = plural(n, 'guest'); paint(false) }
// standing places have no number: an area simply holds one more or one less
function step(id, d) { const P = picks(), n = inArea(id); if (d > 0) { if (!B.need(S.show, `${S.show}/${id}/stand`)) return false; if (B.room(S.show) < 1) return full_(), false; if (n >= info(id, S.show).left) return say('No more places here.'), false; const q = { sec: id, stand: true, n: n + 1 }; P.push(q); S.last = q } else { const i = P.findLastIndex(q => q.sec === id); if (i < 0) return false; P.splice(i, 1); S.last = P.at(-1) || null } $('#sr').textContent = `${plural(inArea(id), 'place')} in ${placeName(id)}, ${things(P)} in total`; changed(); return true }
function changed(sec) { B.saveCart(); if (sec) states(sec); plan0?.show && plan0.refresh(); paint(false); dirty = 9 }
// other people finish or give up: now and then one pending seat is bought or opens again, a few times in a visit, never while a finger is down
let down_ = false; for (const n of ['pointerdown', 'pointerup', 'pointercancel']) addEventListener(n, () => down_ = n === 'pointerdown', true);
function drift() {
  setTimeout(drift, 24000 + Math.random() * 20000); if (document.hidden || down_ || turned.size > 11 || !['aerial', 'section', 'seat'].includes(S.mode) || B.busy || film || S.finder || gsap.isTweening(T)) return;
  if (isS(S.sec) || Math.random() < .08) { const L = suitesOf(S.show).filter(id => stateOf(suiteQ(id)) === 'pending'), id = isS(S.sec) ? S.sec : L[0]; if (L.includes(id)) settle(suiteQ(id), Math.random() < .45 ? 'free' : 'taken'); return }
  const O = openOf(S.show), sec = S.sec && !isV(S.sec) ? S.sec : O[Math.floor(Math.random() * O.length)], L = SECTIONS[sec].list.filter(q => isPending(q, S.show)); if (!L.length) return; settle(L[Math.floor(Math.random() * L.length)], Math.random() < .45 ? 'free' : 'taken');
}
function settle(q, end) {
  turned.set(S.show + '/' + key(q), end); K.put('sessionStorage', 'pa-turned', [...turned]); states(q.sec); dirty = 9; if (S.sec !== q.sec) return; plan0?.show && plan0.refresh(); if (S.mode === 'section' || (S.mode === 'seat' && !S.cmp && S.seat.row === q.row)) paint(false); if (q.suite) return void ($('#sr').textContent = `${long(q)} ${end === 'free' ? 'is free again' : 'is now taken'}`);
  $('#sr').textContent = `${long(q)} ${end === 'free' ? 'is free again' : 'is now taken'}`; const e = $(`.st[data-q="${key(q)}"],.strip [data-q="${key(q)}"]`, ui); if (e && !reduced) gsap.fromTo(e, { opacity: .25 }, { opacity: 1, duration: 1, clearProps: 'opacity' });
}
let sayT; function say(m) { const t = $('#toast'); t.textContent = m; clearTimeout(sayT); gsap.to(t, { autoAlpha: 1, y: 0, startAt: { y: 14 }, duration: D(.3) }); sayT = setTimeout(() => gsap.to(t, { autoAlpha: 0, y: 8, duration: D(.3) }), 3200) }

// ---- panels --------------------------------------------------------------------------------------------------------------------------------
const word = id => isV(id) ? 'place' : 'seat', openText = id => `Open ${isV(id) || isS(id) ? placeName(id) : 'section ' + id}`;
const card = () => { const id = S.lit || '203', i = info(id, S.show); if (isS(id)) return suiteCard(id, i); return portrait()
  ? `<div data-card><div class="row"><span class="big">${placeName(id)}</span><span class="big"><span class="m sm" style="font-weight:400;letter-spacing:0">From</span> ${php(i.lo)}</span></div><div class="m" style="margin-top:2px">${i.level}, ${i.resale ? leftOf(i) : plural(i.left, word(id)) + ' left'}</div><a class="btn w" style="margin-top:12px" href="#${S.show}/${id}">${openText(id)}</a></div>`
  : `<a class="card glass" data-card href="#${S.show}/${id}" aria-label="${openText(id)}, ${i.level}, ${i.left} of ${i.total} ${word(id)}s left${i.resale ? `, ${i.resale} on resale` : ''}, from ${php(i.lo)}"><span><span class="big" style="display:block">${placeName(id)}</span><span class="m" style="display:block">${isV(id) ? 'No seats, on the floor' : i.level}</span><span class="m sm" style="display:block;margin-top:6px">${i.left} of ${i.total} ${i.resale ? `free, ${i.resale} resale` : `${word(id)}s left`}</span></span><span class="r"><span class="m sm" style="display:block">From</span><span class="big">${php(i.lo)}</span></span></a>` };
const suiteCard = (id, i) => portrait()
  ? `<div data-card><div class="row"><span class="big">${placeName(id)}</span><span class="big">${php(i.lo)}</span></div><div class="m" style="margin-top:2px">${suiteSays(id)}. ${i.seats} seats, booked whole</div><a class="btn w" style="margin-top:12px" href="#${S.show}/${id}">${openText(id)}</a></div>`
  : `<a class="card glass cs" data-card href="#${S.show}/${id}" aria-label="${openText(id)}, ${suiteSays(id).toLowerCase()}, ${i.seats} seats, ${php(i.lo)} for the whole suite"><span style="flex:1"><span class="big" style="display:block">${placeName(id)}</span><span class="row"><span class="m">${suiteWord(id) === 'pending' ? 'Pending' : suiteSays(id)}</span><span class="big">${php(i.lo)}</span></span><span class="m sm row"><span>Lounge and ${i.seats} seats</span><span>Whole suite</span></span></span></a>`;
const review = (c = '') => picks().length ? `<a class="btn ${c}" data-k="cart" href="#${S.show}/cart">Cart, ${things(picks())}</a>` : '';
// looking around needs nothing. Choosing needs an account and a turn, so whoever has none sees the way there instead
const join = (c = '') => { const s = B.step(S.show); return s ? `<button class="btn ${c}" data-act="join" data-k="join">${s === 'window' ? 'Use this window' : K.inLine(S.show) ? 'Back to the line' : 'Join the line'}</button>` : '' };
function chips(sec) { return picks().length ? `<div class="picks" role="group" aria-label="Chosen places">${picks().map(q => `<span class="pk"><a href="${url(q)}" aria-label="See the view from ${full(q)}">${q.sec === sec || q.stand || q.suite ? '' : q.sec + ' '}${name(q)}</a><button class="x" data-act="drop" data-q="${key(q)}" aria-label="Remove ${full(q)}">${I.x}</button></span>`).join('')}</div>` : '' }
function rowNow(sec) { const R = SECTIONS[sec].rows, free = r => R[r].some(free_); return S.row[sec] = R[S.row[sec]] ? S.row[sec] : S.last?.sec === sec ? S.last.row : Object.keys(R).find(free) || 'A' }
// one row, big enough for a thumb. Seat 1 is on the right, as in the picture above it: the camera faces the stand
function strip(sec) {
  const R = SECTIONS[sec].rows, free = r => R[r].filter(free_).length, cur = rowNow(sec);
  return `<div class="rows" role="group" aria-label="Row">${Object.keys(R).map(r => `<button data-act="row" data-r="${r}" data-k="r${r}" class="${free(r) ? '' : 'none'}" aria-pressed="${r === cur}" aria-label="Row ${r}, ${free(r)} free">${r}</button>`).join('')}</div>
  <div class="strip" role="group" aria-label="Seats in row ${cur}">${[...R[cur]].reverse().map(q => { const s = stateOf(q), b = isBooked(q); return `<button class="seat ${b ? 'bk' : s === 'pending' ? 'pend' : s === 'resale' ? 'rs' : ''}" data-act="seat" data-q="${key(q)}" data-k="s${q.n}" ${s === 'taken' || b ? 'disabled' : s === 'pending' ? 'aria-disabled="true"' : ''} aria-pressed="${picked(q)}" aria-label="Row ${cur}, seat ${q.n}, ${b ? 'already yours' : s === 'taken' ? 'taken' : s === 'pending' ? 'pending' : php(pr(q)) + (s === 'resale' ? ', resale' : '')}">${q.n}</button>` }).join('')}</div>`;
}
// every seat of the section at once, laid out as the picture shows it: floor at the bottom, seat 1 on the right, same stagger and gaps
const flat = {}; function flatOf(sec) {
  if (flat[sec]) return flat[sec]; const S_ = SECTIONS[sec], r = Math.PI / 2 - Math.atan2(-S_.fy, S_.fx), c = Math.cos(r), s = Math.sin(r), P = S_.list.map(q => [q.x * c + q.y * s, q.x * s - q.y * c]), x0 = Math.min(...P.map(p => p[0])), y0 = Math.min(...P.map(p => p[1])); const at = new Map(S_.list.map((q, i) => [q, [P[i][0] - x0, P[i][1] - y0]]));
  return flat[sec] = { at, w: Math.max(...P.map(p => p[0])) - x0, h: Math.max(...P.map(p => p[1])) - y0 };
}
function seatMap(sec) {
  const F = flatOf(sec), R = SECTIONS[sec].rows, cur = S.last?.sec === sec && !S.last.stand && !S.last.suite ? key(S.last) : S.from?.sec === sec ? key(S.from) : null; let first = cur;
  const pos = ([x, y]) => `--x:${x.toFixed(2)};--y:${y.toFixed(2)}`, word = q => isBooked(q) ? 'already yours' : picked(q) ? 'in your cart' : free_(q) ? php(pr(q)) + (isResale(q, S.show) ? ', resale' : '') : stateOf(q);
  return `<div class="smap" data-w="${F.w}" data-h="${F.h}">${Object.entries(R).map(([row, L]) => `<div role="group" aria-label="Row ${row}">${L.map(q => { const s = stateOf(q), k = key(q); first ??= k; return `<button class="st ${s === 'mine' ? isBooked(q) ? 'bk' : 'y' : s === 'free' ? 'f' : s === 'resale' ? 'r' : s === 'pending' ? 'p' : 't'} ${S.from && same(S.from, q) ? 'was' : ''}" style="${pos(F.at.get(q))}" data-act="mapseat" data-q="${k}" data-k="m${k}" tabindex="${k === first ? 0 : -1}" aria-label="Row ${row}, seat ${q.n}, ${word(q)}" ${picked(q) ? 'aria-pressed="true"' : ''} ${s === 'taken' || s === 'pending' ? 'aria-disabled="true"' : ''}>${['taken', 'pending', 'resale'].includes(s) ? '' : q.n}</button>` }).join('')}</div>${(() => { const a = F.at.get(L[0]), z = F.at.get(L.at(-1)); return `<i class="rl" style="${pos(a)};--d:1" aria-hidden="true">${row}</i><i class="rl" style="${pos(z)};--d:-1" aria-hidden="true">${row}</i>` })()}`).join('')}</div>`;
}
function fitMap() { const m = $('.smap', ui); if (!m) return; const p = m.parentNode, W = p.clientWidth, H = p.clientHeight, w = +m.dataset.w, h = +m.dataset.h, kx = Math.min(56, (W - 52) / (w + .5)), ky = Math.max(box.H < 480 ? 13 : 18, Math.min(Math.max(30, kx * 1.75), (H - 2) / (h + .8))); m.style.cssText = `--kx:${kx.toFixed(2)};--ky:${ky.toFixed(2)};width:${(kx * (w + .5) + 52).toFixed(0)}px;height:${(ky * (h + .8)).toFixed(0)}px`; m.classList.toggle('few', kx * .44 < 12.5) }
const ring = (sec, d) => { const L = ids().filter(s => s[0] === sec[0]); return L[(L.indexOf(sec) + d + L.length) % L.length] };
const arrows = s => `<div class="ar"><a class="ic" data-k="prev" href="#${S.show}/${ring(s, -1)}" aria-label="Previous, ${placeName(ring(s, -1))}">${I.l}</a><a class="ic" data-k="next" href="#${S.show}/${ring(s, 1)}" aria-label="Next, ${placeName(ring(s, 1))}">${I.r}</a></div>`;
const facts = (v) => `<div class="facts"><div><div class="big">${v.stage.toFixed(0)} m</div><div class="m sm">to the ${goal()}</div></div>${v.limited ? `<div><div class="big">Limited view</div><div class="m sm">${STAGE[S.show].sides ? 'A screen may hide part of the stage' : 'The screens face away'}</div></div>` : `<div><div class="big">${v.screen.toFixed(0)} m</div><div class="m sm">to the ${isGame(S.show) ? 'scoreboard' : 'main screen'}</div></div>`}</div>`;
const free_ = q => canBuy(q, S.show);
// from the view of one seat straight to the view from another section: the small map takes a tap, and opens large where fingers need room
const hereBox = (id, q, t) => `<div class="here glass">${mini(portrait() ? 92 : 190, S.show, { lit: id, seat: q, cone: 1 })}<div class="sm m" data-here="${t}">${t}</div><button class="btn q s" data-act="chg" data-k="chg" aria-haspopup="dialog" aria-label="Change section">${portrait() ? 'Change' : 'Change section'}</button></div>${S.chg ? chgBox(id, q) : ''}`;
const soldOut = id => isS(id) ? !['free', 'resale', 'mine'].includes(suiteWord(id)) : !info(id, S.show).left && !info(id, S.show).resale;
function chgBox(id, q) {
  const CHG = `Tap a section to see the ${goal()} from there.`;
  const opt = (L, f) => L.map(s => `<option value="${s}" ${s === id ? 'selected' : ''}>${f(s)}, ${soldOut(s) ? 'full' : php(info(s, S.show).lo)}</option>`).join('');
  return `<div class="chg-s" data-act="chg"></div><div class="chg glass" role="dialog" aria-modal="true" aria-label="Change section"><div class="row"><h2 tabindex="-1">Change section</h2><button class="ic" data-act="chg" aria-label="Close">${I.x}</button></div><p class="m sm" data-here="${CHG}">${CHG}</p>${mini(420, S.show, { lit: id, seat: q, names: 1, full: soldOut })}
    <select data-chg aria-label="Choose a section from a list">${standsOf(S.show).length ? `<optgroup label="VIP Standing">${opt(standsOf(S.show), placeName)}</optgroup>` : ''}${levelsOf(S.show).map(([k, v]) => `<optgroup label="${v}">${opt(openOf(S.show).filter(s => s[0] === k), s => 'Section ' + s)}</optgroup>`).join('')}<optgroup label="${PREMIER}">${opt(suitesOf(S.show), placeName)}</optgroup></select></div>`;
}
/** the seat to look from first: the one the detailed picture was made from, else the free one nearest to it. A section with nothing free opens as a whole */
function firstLook(id) {
  if (isV(id)) return `${S.show}/${id}/stand`; if (isS(id)) return `${S.show}/${id}/seats`; const p = photoOf(id, S.show), R = SECTIONS[id].rows, K = Object.keys(R), at = p && R[p.row] ? [K.indexOf(p.row), p.n / R[p.row].length] : [K.length / 2, .5];
  const L = SECTIONS[id].list.filter(free_); if (!L.length) return `${S.show}/${id}`; const far = q => Math.abs(K.indexOf(q.row) - at[0]) + Math.abs(q.n / R[q.row].length - at[1]) * 8; return url(L.reduce((a, b) => far(b) < far(a) ? b : a)).slice(1);
}
const lookFrom = id => { S.chg = false; if (id === S.sec) return paint(false); if (!isV(id) && !isS(id) && soldOut(id)) say(`Section ${id} is full. These are its seats.`); go(firstLook(id)) };
// the nearest free seat further along: this row first, then the rest of the section
const nextFree = q => { const L = SECTIONS[q.sec].list, i = L.indexOf(q); return [...L.slice(i + 1), ...L.slice(0, i)].find(s => free_(s) && !picked(s)) || null };
const planBtn = (c = 'q') => `<a class="btn ${c}" href="#${S.show}/plan" data-k="plan">Seat plan and prices</a>`;
// the way to the suites from above. It also tells what the ring of small fields is
const suiteBtn = (t, c = '') => `<button class="btn q ${c}" data-act="finder" data-tab="best" data-suite="1" data-k="suites" aria-label="${PREMIER}">${t}</button>`;
const H = {
  home() { return '' }, about() { return '' },
  account() { return '<div class="ah"></div>' }, link() { return '<div class="ah"></div>' }, profile() { return '' },
  events() {
    return `<div class="mid-c evs"><div class="evw"><h1 tabindex="-1">What are you coming to see?</h1><ul class="evl n${Object.keys(LISTED).length}">${Object.entries(LISTED).map(([k, s]) => { const on = !!SHOWS[k], i = on && sum(k), n = on ? S.picks[k].length : 0; return `<li><a class="ev-c" href="#${k}${S.me && on ? '/line' : ''}" data-ev="${k}" data-k="ev${k}"><span class="pic"><img ${artOf(k) ? 'class="art" ' : ''}src="${artOf(k) ? picOf(k) : cardFile(k)}" alt="" decoding="async"></span><span class="tx"><span class="m">${s.kind}${s.note ? `, ${s.note.toLowerCase()}` : ''}</span><b>${s.name}${s.title ? `<span>${s.title}</span>` : ''}</b><span class="dt">${box.H < 480 ? s.short : s.date}</span><span class="ft">${!on ? '<span class="m">Tickets not on sale yet</span><span class="yours">First look</span>' : `<span>${n ? `<span class="yours">${things(S.picks[k])} in your cart</span>` : `<span class="m">${plural(i.left, isGame(k) ? 'seat' : 'place')} left</span>`}</span><span><span class="m">From</span> <span class="pr">${php(i.lo)}</span></span>`}</span></span></a></li>` }).join('')}</ul></div></div>`;
  },
  plan() { return planPage() }, line() { return '<div class="qh"></div>' },
  aerial() {
    const s = SHOWS[S.show];
    const intro = `<div class="intro"><h1 tabindex="-1">Pick your ${isGame(S.show) ? 'seat' : 'spot'} from above.</h1><p class="ev"><b>${s.artist ? `<a href="#${S.show}/about" data-k="about" aria-label="${fullName(s)}, about the group">${fullName(s)} ${I.r}</a>` : fullName(s)}</b> <span class="m">${portrait() ? s.short : s.date}</span></p>${portrait() ? '' : `<div class="go">${join()}<button class="btn ${B.step(S.show) ? 'q' : ''}" data-act="finder" data-tab="list" data-k="find">Choose a section</button><button class="btn q" data-act="finder" data-tab="best" data-suite="" data-k="best">Best seats</button>${planBtn()}${join() ? '' : suiteBtn(PREMIER)}</div>`}</div>`;
    if (portrait()) return S.finder ? finder() : intro + `<div class="sheet glass">${card()}<div class="btns">${B.step(S.show) ? planBtn('q s').replace('Seat plan and prices', 'Plan and prices') + join('q s') : planBtn('q s')}</div><div class="btns"><button class="btn q s" data-act="finder" data-tab="list" data-k="find">All sections</button><button class="btn q s" data-act="finder" data-tab="best" data-suite="" data-k="best">Best seats</button>${suiteBtn('Suites', 's')}</div></div>`;
    return S.finder ? finder() : intro + card() + `<a class="more" href="#below" data-act="more">What each level sees ${I.d}</a><p class="key"><button class="link" data-act="finder" data-tab="best" data-suite="1" data-k="ksuites">${tightS() ? '' : `Numbers 1 to ${SUITES.length}: `}${PREMIER}</button><i></i>Free<i class="t"></i>Taken</p>`;
  },
  section() {
    if (isS(S.sec)) return suitePanel(); if (isV(S.sec)) return area(); const s = S.sec, i = info(s, S.show), P = picks(), here = SECTIONS[s].list.filter(mine).length, last = S.last && picked(S.last) ? S.last : P.at(-1), first = P.length === 1 && !viewed.has(key(P[0]));
    const free = SECTIONS[s].list.filter(q => isFree(q, S.show) && !picked(q)).length, rs = SECTIONS[s].list.filter(q => stateOf(q) === 'resale').length, wait_ = SECTIONS[s].list.filter(q => stateOf(q) === 'pending').length, tk = i.total - free - rs - wait_ - here, go_ = join(portrait() ? '' : 'w');
    if (portrait()) return `<div class="sheet glass sec-s ${S.wide ? 'tall' : ''}"><div class="row" style="align-items:center"><div><h2 tabindex="-1" style="font-size:24px">Section ${s}</h2><div class="m">${i.level}, ${leftOf(i)}</div></div>${arrows(s)}</div>${S.wide ? `<div class="mid">${seatMap(s)}</div>` : ''}<div style="margin-top:8px">${strip(s)}</div>
      ${P.length ? `<div class="btns"><a class="btn q" href="${url(last)}">See from ${last.sec === s || last.stand || last.suite ? '' : last.sec + ' '}${name(last)}</a>${review()}</div>` : go_ ? `<div class="btns">${go_}</div>` : ''}<button class="link" style="width:100%;justify-content:center;margin:4px 0 -8px" data-act="wide" data-k="wide" aria-expanded="${S.wide}">${S.wide ? 'Show one row' : `Show all ${i.total} seats`}</button></div>`;
    const lg = (a, b, c) => `<span>${a}<b>${c}</b> ${b}</span>`, words = P.length ? '' : go_ ? `<p class="m sm" style="margin-bottom:12px">Tap a free seat to look from it. To choose seats, join the line first.</p>${go_}` : `<p class="m sm">${S.tap === 'see' ? `Tap a free seat to look from it.` : `Tap up to ${MAX} free seats.`} The list and the picture show the same seats.</p>`;
    return `<div class="panel glass wide"><div class="hd"><h2 tabindex="-1">Section ${s}</h2>${arrows(s)}</div><div class="m" style="margin-top:2px">${SHOWS[S.show].name}. ${i.level}, ${i.total} seats</div>
      <div class="mid">${seatMap(s)}</div><div class="lg2">${lg('<i class="f"></i>', 'free', free)}${lg('<i class="r"></i>', 'resale', rs)}${lg('<i class="p"></i>', 'pending', wait_)}${lg('<i class="t"></i>', 'taken', tk)}${lg('<i class="y"></i>', 'yours', here)}</div>
      <div class="bot">${go_ ? '' : `<div class="tabs" style="margin:0 0 12px" role="group" aria-label="What a tap on a seat does">${[['see', 'See the view'], ['pick', 'Pick seats']].map(([k, t]) => `<button data-act="tap" data-v="${k}" data-k="t${k}" aria-pressed="${S.tap === k}">${t}</button>`).join('')}</div>`}
      ${P.length ? `${chips(s)}<div class="row" style="margin-bottom:12px"><span class="big">${things(P)}</span><span class="big">${total(P)}</span></div>` : words}
      ${P.length ? (first ? `<div class="nb" style="margin:0"><a class="btn q" href="${url(last)}">See the view</a>${review()}</div>` : review('w')) : ''}</div></div>`;
  },
  seat() {
    if (isS(S.sec)) return suiteLook(); if (isV(S.sec)) return standing(); const q = S.seat, v = view(q, S.show), p = picked(q), bk = isBooked(q), free = free_(q), rs = !p && isResale(q, S.show), ph = photoFor(q), pin = S.pin, pd = !bk && !p && isPending(q, S.show);
    if (S.cmp && pin) return compare();
    const main = bk ? `<a class="btn w" style="margin-top:14px" href="#profile/tickets">This seat is yours</a>` : !free ? `<button class="btn w" style="margin-top:14px" disabled>${pd ? 'Someone is checking out' : 'This seat is taken'}</button>` : p ? `<a class="btn w" style="margin-top:14px" data-k="main" href="#${S.show}/cart">Cart, ${things(picks())}</a>` : `<button class="btn w" style="margin-top:14px" data-act="choose" data-k="main">${B.step(S.show) && !S.guest ? 'Join the line to choose' : 'Choose this seat'}</button>`;
    // the seats right beside this one, taken or not: nothing is jumped over in silence
    const R = SECTIONS[q.sec].rows[q.row], tk = s => !free_(s) && !picked(s) && !isBooked(s), wd = s => isPending(s, S.show) ? 'Pending' : 'Taken', nx = (s, l) => s ? `<a class="btn q s" data-k="${l}" href="${url(s)}" aria-label="Seat on your ${l === 'l' ? 'left' : 'right'}, ${long(s)}${tk(s) ? ', ' + wd(s).toLowerCase() : ''}">${l === 'l' ? I.l : ''}<span>${name(s)}${tk(s) ? `<small>${wd(s)}</small>` : ''}</span>${l === 'l' ? '' : I.r}</a>` : '<span class="btn q s" aria-disabled="true">Aisle</span>', nf = nextFree(q);
    let note = ''; if (ph && !ph.exact) note = S.near || !live() ? `<div class="pill glass"><span>Detailed view from row ${ph.row}, seat ${ph.n}<span class="lvn">, not from ${name(q)}</span></span>${live() ? ` <button class="link" style="color:#fff;white-space:nowrap" data-act="near">Back to ${name(q)}</button>` : ''}</div>` : `<button class="pill glass" data-act="near" data-k="near">Detailed view from row ${ph.row}, seat ${ph.n}</button>`; else if (!ph && !live() && wState !== 'loading') note = '<div class="pill glass">Drawn view</div>';
    return `<div class="seatp glass"><div class="row"><h2 tabindex="-1">${long(q)}</h2>${!free && !bk ? `<span class="tkn">${wd(q)}</span>` : `<span class="big">${php(pr(q))}</span>`}</div><div class="m" style="margin-top:3px">Section ${q.sec}, ${LEVELS[q.sec[0]]}. <span style="white-space:nowrap">${v.side}.</span></div>${pd || rs ? `<p class="sm pdn" style="margin-top:8px">${pd ? PEND : RESALE}</p>` : ''}${facts(v)}
      <div class="sit" role="group" aria-label="Row ${q.row} as you sit in it"><div>${R.map(a => `<a class="${same(a, q) ? 'me' : ''} ${isBooked(a) || picked(a) ? 'y' : tk(a) ? isPending(a, S.show) ? 'p' : 't' : isResale(a, S.show) ? 'r' : 'f'}" href="${url(a)}" tabindex="-1" aria-hidden="true" title="Seat ${a.n}${tk(a) ? ', ' + wd(a).toLowerCase() : isResale(a, S.show) ? ', resale' : ''}"></a>`).join('')}</div><p class="m sm"><span>1</span><span>Row ${q.row}, as you sit in it</span><span>${R.length}</span></p></div>
      <div class="nb">${nx(R[q.n - 2], 'l')}${nx(R[q.n], 'r')}</div>${main}<div class="xt">${nf ? `<a class="btn q s" data-k="nf" href="${url(nf)}" aria-label="Next free seat, ${long(nf)}">Next free, ${name(nf)}</a>` : ''}${p ? '<button class="btn q s" data-act="choose" data-k="un">Remove seat</button>' : ''}${pin && !same(pin, q) ? `<button class="btn q s" data-act="cmp" data-k="cmp">Compare with ${pin.sec === q.sec ? '' : pin.sec + ' '}${name(pin)}</button>` : `<button class="btn q s" data-act="pin" data-k="pin" aria-pressed="${!!pin}">${pin ? 'Kept' : 'Compare'}</button>`}</div></div>
      ${hereBox(q.sec, q, 'You are here')}${note}`;
  },
};
// ---- standing areas ---------------------------------------------------------------------------------------------------------------
const stepper = (id, lab = true) => { const n = inArea(id), left = info(id, S.show).left; return `<div class="step" role="group" aria-label="Standing places in ${placeName(id)}">${lab ? '<span>Places</span>' : ''}<button data-act="less" data-id="${id}" data-k="less" aria-label="One place less" ${n ? '' : 'disabled'}>${I.minus}</button><b aria-live="polite">${n}</b><button data-act="plus" data-id="${id}" data-k="plus" aria-label="One place more" ${left > n && B.room(S.show) > 0 ? '' : 'disabled'}>${I.plus}</button></div>` };
const spotChips = () => { const me = spotOf(S.sec); return `<div class="chips" role="group" aria-label="Where to stand">${SPOTS(S.sec).map((w, i) => `<button class="chip" style="flex:1" data-act="spot" data-i="${i}" data-k="sp${i}" aria-pressed="${me.i === i && S.mode === 'seat'}">${w}</button>`).join('')}</div>` };
const RULE = 'Standing only, there is no seat. Come early for the front.';
function area() {
  const s = S.sec, i = info(s, S.show), P = picks(), n = inArea(s);
  if (portrait()) return `<div class="sheet glass sec-s"><div class="row" style="align-items:center"><div><h2 tabindex="-1" style="font-size:24px">${placeName(s)}</h2><div class="m">${php(i.lo)} each, ${i.left} left</div></div>${arrows(s)}</div><p class="m sm" style="margin:8px 0 10px">${RULE}</p>${join() ? '' : stepper(s)}<div class="btns">${join()}${P.length ? `<a class="btn q" href="#${S.show}/${s}/stand">See the view</a>${review()}` : `<a class="btn ${B.step(S.show) ? 'q' : ''}" href="#${S.show}/${s}/stand">See the view</a>`}</div></div>`;
  return `<div class="panel glass"><div class="hd"><h2 tabindex="-1">${placeName(s)}</h2>${arrows(s)}</div><div class="m" style="margin-top:4px">${SHOWS[S.show].name}. ${i.left} of ${i.total} places left.</div>
    <div class="mid"><div class="mapbox">${mini(232, S.show, { lit: s })}</div><p class="note">${RULE}</p><p class="m sm">Tap anywhere in the area to look from there, or start here:</p><div style="margin-top:10px">${spotChips()}</div></div>
    <div class="bot"><div class="row" style="margin-bottom:12px"><span class="big">${php(i.lo)}</span><span class="m">for each person</span></div>${join('w') || stepper(s)}
    ${P.length ? `<div class="row" style="margin:14px 0 12px"><span class="big">${things(P)}</span><span class="big">${total(P)}</span></div>${review('w')}` : ''}<a class="btn w ${P.length || B.step(S.show) ? 'q' : ''}" style="margin-top:${P.length || B.step(S.show) ? 8 : 14}px" href="#${S.show}/${s}/stand">See the view</a></div></div>`;
}
function standing() {
  const q = S.seat, v = view(q, S.show), i = info(q.sec, S.show), n = inArea(q.sec), ph = photoFor(q);
  return `<div class="seatp glass"><div class="row"><h2 tabindex="-1">${placeName(q.sec)}</h2><span class="big">${php(i.lo)}</span></div><div class="m" style="margin-top:3px">${RULE}</div>${facts(v)}
    ${n ? `<div style="margin-top:16px">${stepper(q.sec)}</div><a class="btn w" style="margin-top:12px" data-k="main" href="#${S.show}/cart">Cart, ${things(picks())}</a>` : `<button class="btn w" style="margin-top:20px" data-act="plus" data-id="${q.sec}" data-k="main" ${i.left ? '' : 'disabled'}>${!i.left ? 'No places left' : B.step(S.show) && !S.guest ? 'Join the line to choose' : 'Choose a place here'}</button>`}
    <div style="margin-top:10px">${spotChips()}</div></div>
    ${hereBox(q.sec, q, 'Tap to stand elsewhere')}${!ph?.exact && !live() && wState !== 'loading' ? '<div class="pill glass">Drawn view</div>' : ''}`;
}
// ---- a suite: from its front, from one of its seats, and from inside the lounge -----------------------------------------------------------------------
const VIEW = { seats: 'From the seats', lounge: 'Inside the lounge' };
const guestStep = id => { const n = guestsOf(id), most = suiteOf(id).seats; return `<div class="step" role="group" aria-label="Guests in ${placeName(id)}"><span>Guests<small>Up to ${most}</small></span><button data-act="guest" data-d="-1" data-k="g-" aria-label="One guest less" ${n > 1 ? '' : 'disabled'}>${I.minus}</button><b aria-live="polite">${n}</b><button data-act="guest" data-d="1" data-k="g+" aria-label="One guest more" ${n < most ? '' : 'disabled'}>${I.plus}</button></div>` };
/** what can be done with it now: the same words as for a seat */
function suiteDo(id) {
  const w = suiteWord(id); if (isBooked(suiteQ(id))) return '<a class="btn w" href="#profile/tickets">This suite is yours</a>'; if (inCart(id)) return `${guestStep(id)}<a class="btn w" style="margin-top:10px" data-k="main" href="#${S.show}/cart">Cart, ${things(picks())}</a>`;
  if (w === 'taken' || w === 'pending') return `<button class="btn w" disabled>${w === 'pending' ? 'Someone is checking out' : 'This suite is taken'}</button>`;
  return B.step(S.show) && !S.guest ? '<button class="btn w" data-act="suite" data-k="main">Join the line to choose</button>' : `${guestStep(id)}<button class="btn w" style="margin-top:10px" data-act="suite" data-k="main">Choose this suite</button>`;
}
const dropSuite = id => inCart(id) ? '<button class="btn q s" data-act="suite" data-k="un">Remove suite</button>' : '';
const suiteNote = id => { const w = suiteWord(id), L = []; if (w === 'pending' && !inCart(id)) L.push(PEND); if (w === 'resale') L.push(RESALE); if (suiteSide(id, S.show)) L.push('This suite sees the stage from the side.'); return L.map(t => `<p class="sm" style="margin-top:8px">${t}</p>`).join('') };
const suiteShots = id => `<div class="sv">${Object.entries(VIEW).map(([v, t]) => { const p = photoOf(id, S.show, { view: v }); return `<a href="#${S.show}/${id}/${v}" data-k="v${v}" aria-label="${t}, ${placeName(id)}">${p ? `<img src="${p.src + V_}" alt="" decoding="async">` : '<i></i>'}<span>${t}</span>${p && !p.own ? `<small>Picture: Suite ${p.from.slice(1)}</small>` : ''}</a>` }).join('')}</div>`;
const tag_ = id => { const w = suiteWord(id); return w === 'free' ? '' : `<span class="tkn">${isBooked(suiteQ(id)) ? 'Yours' : { taken: 'Taken', pending: 'Pending', resale: 'Resale', mine: 'In your cart' }[w]}</span>` };
function suitePanel() {
  const id = S.sec, i = info(id, S.show), n = placeName(id);
  if (portrait()) return `<div class="sheet glass sec-s suite"><div class="row" style="align-items:center"><div><h2 tabindex="-1" style="font-size:24px">${n}</h2><div class="m">${inCart(id) ? '' : { taken: 'Taken. ', pending: 'Pending. ', resale: 'Resale. ', free: 'Free. ' }[suiteWord(id)] || ''}${i.seats} seats, ${php(i.lo)}</div></div>${arrows(id)}</div>${suiteNote(id)}${suiteShots(id)}<div style="margin-top:12px">${suiteDo(id)}</div>${dropSuite(id) && `<div class="xt">${dropSuite(id)}</div>`}</div>`;
  return `<div class="panel glass suite"><div class="hd"><h2 tabindex="-1">${n}</h2>${arrows(id)}</div><div class="m" style="margin-top:4px">Between Lower and Upper Box</div>
    <div class="mid">${suiteShots(id)}<p class="note">Private lounge with sofas behind glass, and ${i.seats} seats of its own in two rows.</p>${suiteNote(id)}<div class="mapbox">${mini(200, S.show, { lit: id })}</div></div>
    <div class="bot"><div class="row" style="margin-bottom:12px;align-items:center"><span><span class="big">${php(i.lo)}</span><span class="m sm" style="display:block">Whole suite</span></span>${tag_(id)}</div>${suiteDo(id)}${dropSuite(id) && `<div class="xt">${dropSuite(id)}</div>`}</div></div>`;
}
function suiteLook() {
  const q = S.seat, id = q.sec, v = view(q, S.show), i = info(id, S.show), ph = photoFor(q), far = ph && !ph.exact; let note = '';
  if (far) note = S.near || !live() ? `<div class="pill glass"><span>View from ${placeName(ph.from)}, ${ph.by}</span>${live() ? ` <button class="link" style="color:#fff;white-space:nowrap" data-act="near">Back to Suite ${id.slice(1)}</button>` : ''}</div>` : `<button class="pill glass" data-act="near" data-k="near">Detailed view from ${placeName(ph.from)}, ${ph.by}</button>`; else if (!ph && !live() && wState !== 'loading') note = '<div class="pill glass">Drawn view</div>';
  return `<div class="seatp glass suite"><div class="row"><h2 tabindex="-1">${placeName(id)}</h2>${tag_(id)}</div><div class="m" style="margin-top:3px"><span style="white-space:nowrap">${php(i.lo)}</span> for the whole suite, <span style="white-space:nowrap">${i.seats} seats</span></div>${q.view === 'seats' ? facts(v) : ''}${suiteNote(id)}
    <div class="chips" role="group" aria-label="Where to look from" style="margin:14px 0 10px">${Object.entries(VIEW).map(([k, t]) => `<button class="chip" style="flex:1;padding:0 6px" data-act="look" data-v="${k}" data-k="lk${k}" aria-pressed="${q.view === k}">${t}</button>`).join('')}</div>${suiteDo(id)}${dropSuite(id) && `<div class="xt">${dropSuite(id)}</div>`}</div>
    ${hereBox(id, q, 'You are here')}${note}`;
}
function suiteRecs() {
  recL = bestSuites(S.show, { n: S.best.guests, by: S.best.by }); if (recL.length) queueMicrotask(() => light(recL[0].sec));
  return recL.length ? recL.map((r, i) => `<div class="rec" data-s="${r.sec}"><span class="big" style="font-size:18px">${placeName(r.sec)}</span><span style="font-weight:500">${php(r.price)}</span><span class="m sm" style="grid-column:1/-1">Whole suite with lounge, ${suiteOf(r.sec).seats} seats. ${r.stage.toFixed(0)} m to the ${goal()}. ${r.side}.${suiteWord(r.sec) === 'resale' ? ' On resale, same price.' : ''}</span><div class="acts"><button class="btn s" data-act="take" data-i="${i}" data-k="tk${i}">Take this suite</button><a class="btn q s" href="#${S.show}/${r.sec}/seats">See the view</a></div></div>`).join('') : `<p class="m" style="padding:12px">No free suite for ${plural(S.best.guests, 'guest')}. Try fewer guests.</p>`;
}
const slide = (id, v, k) => { const [a, b] = span(), x = v ?? b; return `<input id="${id}" type="range" min="${a}" max="${b}" step="500" value="${x}" data-in="${k}" style="--p:${(x - a) / (b - a) * 100}%">` }, FL = () => LV().map(([k, v]) => [k, { V: 'Standing', 2: 'Lower', S: 'Suites', 4: 'Upper', 5: 'General' }[k] || v]);
function finder() {
  const t = S.finder; return `<div class="finder glass" role="region" aria-label="Find seats"><header><h2 tabindex="-1" style="font-size:24px">${t === 'list' ? 'Sections' : S.best.suite ? PREMIER : 'Best seats for me'}</h2><button class="ic" data-act="close" aria-label="Close">${I.x}</button></header>
  <div class="tabs" role="group" aria-label="How to find seats"><button data-act="finder" data-tab="list" data-k="fl" aria-pressed="${t === 'list'}">Sections</button><button data-act="finder" data-tab="best" data-k="fb" aria-pressed="${t === 'best'}">Best for me</button></div>
  ${t === 'list' ? `<div class="fl"><div class="chips" role="group" aria-label="Level">${FL().map(([k, v]) => `<button class="chip" style="flex:1 1 auto;padding:0 6px" data-act="level" data-l="${k}" data-k="lv${k}" aria-pressed="${!!S.levels[k]}">${v}</button>`).join('')}</div><div><label class="lab" for="mx"><span>Price up to</span><output id="mxo">${php(S.max ?? span()[1])}</output></label>${slide('mx', S.max, 'max')}</div></div><div class="list">${secList()}</div>`
    : `<div class="fl"><div class="chips" role="group" aria-label="What to book">${[[false, 'Seats'], [true, 'A whole suite']].map(([v, t]) => `<button class="chip" style="flex:1" data-act="bsuite" data-v="${v}" data-k="bs${v}" aria-pressed="${S.best.suite === v}">${t}</button>`).join('')}</div>${S.best.suite ? `<div class="step" role="group" aria-label="Guests"><span>Guests</span><button data-act="bg" data-d="-1" data-k="bg-" aria-label="One guest less" ${S.best.guests > 1 ? '' : 'disabled'}>${I.minus}</button><b aria-live="polite">${S.best.guests}</b><button data-act="bg" data-d="1" data-k="bg+" aria-label="One guest more" ${S.best.guests < suiteSum(S.show).max ? '' : 'disabled'}>${I.plus}</button></div>` : `<div><div class="lab"><span>Together</span></div><div class="chips" role="group" aria-label="Seats together">${[1, 2, 3, 4].map(n => `<button class="chip" style="flex:1;padding:0" data-act="bn" data-n="${n}" data-k="bn${n}" aria-pressed="${S.best.n === n}">${n}</button>`).join('')}</div></div><div><label class="lab" for="bm"><span>Each up to</span><output id="bmo">${php(S.best.max ?? span()[1])}</output></label>${slide('bm', S.best.max, 'bmax')}</div>`}<div class="chips" role="group" aria-label="What matters most">${[['close', 'Closest'], ['straight', 'Straight on'], ['cheap', 'Cheapest']].map(([k, v]) => `<button class="chip" style="flex:1;padding:0 6px" data-act="by" data-v="${k}" data-k="by${k}" aria-pressed="${S.best.by === k}">${v}</button>`).join('')}</div>${standsOf(S.show).length && !S.best.suite ? `<button class="chip" data-act="standok" data-k="standok" aria-pressed="${S.best.stand}">Standing is fine</button>` : ''}</div><div class="list" aria-live="polite">${recs()}</div>`}</div>`;
}
const secList = () => { const L = ids().filter(passes); return L.length ? LV().map(([k, v]) => { const G = L.filter(s => s[0] === k); if (k === 'S' && G.length) return `<h3>${v}, ${G.length} to book, each one whole</h3>` + G.map(s => { const i = info(s, S.show); return `<a class="li ${s === S.lit ? 'on' : ''}" href="#${S.show}/${s}" data-s="${s}" data-k="li${s}" aria-label="${placeName(s)}, ${i.seats} seats, ${suiteSays(s).toLowerCase()}, ${php(i.lo)}"><b>${s.slice(1)}</b><span class="m">${i.seats} seats${suiteWord(s) === 'free' ? '' : suiteWord(s) === 'mine' ? ', yours' : ', resale'}</span><span>${php(i.lo)}</span></a>` }).join(''); return G.length ? `<h3>${v}, ${plural(G.length, k === 'V' ? 'area' : 'section')}</h3>` + G.map(s => { const i = info(s, S.show); return `<a class="li ${s === S.lit ? 'on' : ''}" href="#${S.show}/${s}" data-s="${s}" data-k="li${s}"><b>${s}</b><span class="m">${i.left} of ${i.total} ${i.resale ? `free, ${i.resale} resale` : 'left'}</span><span><span class="vh">from </span>${php(i.lo)}</span></a>` }).join('') : '' }).join('') : '<p class="m" style="padding:12px">No section fits. Raise the price or add a level.</p>' };
let recL = [];
function recs() { if (S.best.suite) return suiteRecs(); recL = best(S.show, { ...S.best, max: S.best.max ?? 1e9 }); if (recL.length) queueMicrotask(() => light(recL[0].sec)); return recL.length ? recL.map((r, i) => { const a = r.seats[0].n, b = r.seats.at(-1).n; return `<div class="rec" data-s="${r.sec}"><span class="big" style="font-size:18px">${r.stand ? placeName(r.sec) : `${r.sec}, row ${r.row}, ${a === b ? 'seat ' + a : `seats ${a} ${b - a > 1 ? 'to' : 'and'} ${b}`}`}</span><span style="font-weight:500">${php(r.price * r.seats.length)}</span><span class="m sm" style="grid-column:1/-1">${r.stand ? `${plural(r.seats.length, 'standing place')}, no seat. ${r.stage.toFixed(0)} m to the stage from the front.` : `${LEVELS[r.sec[0]]}. ${r.stage.toFixed(0)} m to the ${goal()}. ${r.side}.${r.seats.some(q => isResale(q, S.show)) ? ' On resale, same price.' : ''}`}</span><div class="acts"><button class="btn s" data-act="take" data-i="${i}" data-k="tk${i}">Take ${a === b ? r.stand ? 'this place' : 'this seat' : 'these'}</button><a class="btn q s" href="${url(r.seats[r.seats.length >> 1])}">See the view</a></div></div>` }).join('') : `<p class="m" style="padding:12px">No ${plural(S.best.n)} together at that price. Try fewer seats or a higher price.</p>` }
function compare() {
  const A = S.pin, B = S.seat, one = q => { const v = view(q, S.show), p = picked(q); return `<article><img data-shot="${key(q)}" alt="View from section ${q.sec}, ${long(q)}" ${shotAttr(q)}><div class="in"><div class="row"><h2>${long(q)}</h2><span class="big">${php(pr(q))}</span></div><div class="m" style="margin-top:3px">Section ${q.sec}. ${v.side}. ${v.stage.toFixed(0)} m to the ${goal()}, ${v.limited ? 'limited view' : v.screen.toFixed(0) + ` m to the ${isGame(S.show) ? 'scoreboard' : 'screen'}`}.</div><small class="m" data-note="${key(q)}">${shots.get(S.show + key(q))?.note || ''}</small>${free_(q) ? `<button class="btn w ${p ? 'q' : ''}" data-act="both" data-q="${key(q)}">${p ? 'In your cart' : 'Choose ' + name(q)}</button>` : `<button class="btn w" disabled>${isPending(q, S.show) ? 'Pending' : 'Taken'}</button>`}</div></article>` };
  return `<h2 class="vh" tabindex="-1">Compare two views</h2><div class="cmp">${one(A)}${one(B)}</div>`;
}
const firstFree = () => { const e = $('.strip', ui), f = e && $('.seat:not([disabled],.pend)', e); if (e) e.scrollLeft = f ? f.offsetLeft - e.offsetLeft - 8 : 0 };
// ---- seat plan with prices ---------------------------------------------------------------------------------------------------------------
let pp = null; const ppHost = document.createElement('div'); ppHost.className = 'pph';
const sw = id => `<i class="sw" style="background:${TIER[id]}"></i>`;
function planPage() {
  const s = SHOWS[S.show];
  return `<div class="pp"><div class="ppm"></div><div class="ppz glass"><button class="ic" data-act="zin" aria-label="Closer">${I.plus}</button><button class="ic" data-act="zout" aria-label="Further away">${I.minus}</button></div>
    <div class="ppl glass"><div class="pphd"><h1 tabindex="-1">Seat plan and prices</h1><p class="m">${portrait() ? s.name : fullName(s)}, ${portrait() ? s.short.replace(/, [^,]*$/, '') : s.short.replaceAll(' ', '\u00a0')}</p></div>${S.psec ? planSec(S.psec) : planList()}</div></div>`;
}
function planList() {
  const G = {}; for (const t of tiers(S.show)) (G[t.name] ??= []).push(t);
  return `<div class="ppt" role="group" aria-label="Prices. Choose one to light up its sections">${Object.entries(G).map(([n, L]) => L[0].id === 'S0' ? `<h2 class="sh">${n}</h2><div class="pg one">${L.map(t => `<button data-act="tier" data-t="S0" data-k="tS0" aria-pressed="${S.tier === 'S0'}">${sw('S0')}<b><span class="sn">${n}, </span>${php(t.price)} to ${php(t.hi)}</b><span class="m">${t.rows}, one price<span class="cm">, </span></span><span class="m lf">${t.left} free${t.resale ? `, ${t.resale} resale` : ''}</span></button>`).join('')}</div>` : `<h2>${n}</h2><div class="pg">${L.map(t => `<button data-act="tier" data-t="${t.id}" data-k="t${t.id}" aria-pressed="${S.tier === t.id}">${sw(t.id)}<b>${php(t.price)}</b><span class="m">${t.rows}<span class="cm">, </span></span><span class="m lf">${t.left.toLocaleString('en-US')} left</span></button>`).join('')}</div>`).join('')}</div>
    <div class="ppf"><p class="m sm">${isGame(S.show) ? 'Every section and suite is open. Suites in grey are taken.' : 'Dark sections and suites are behind the stage and closed. Suites in grey are taken.'}</p><label><span class="vh">Go to a section</span><select data-psel><option value="">${portrait() ? 'Section' : 'Choose a section'}</option>${standsOf(S.show).length ? `<optgroup label="VIP Standing">${standsOf(S.show).map(id => `<option value="${id}">${placeName(id)}</option>`).join('')}</optgroup>` : ''}<optgroup label="${PREMIER}">${suitesOf(S.show).map(id => `<option value="${id}">${placeName(id)}</option>`).join('')}</optgroup>${levelsOf(S.show).map(([k, v]) => `<optgroup label="${v}">${openOf(S.show).filter(s => s[0] === k).map(s => `<option value="${s}">Section ${s}</option>`).join('')}</optgroup>`).join('')}</select></label></div>`;
}
function planSec(id) {
  const i = info(id, S.show), n = inArea(id); if (isS(id)) return `<div class="pps"><button class="link" data-act="allprices" data-k="allp">${I.l} All prices</button><h2 class="big2">${placeName(id)}</h2><p class="m">${suiteSays(id)}</p><ul><li>${sw('S0')}<span>Whole suite<br><span class="m sm">${i.seats} seats, up to ${i.seats} guests</span></span><b>${php(i.lo)}</b></li></ul><a class="btn w" data-k="open" href="#${S.show}/${id}">${openText(id)}</a></div>`; let rows;
  if (isV(id)) rows = [[tierOf(id, '', S.show), 'Each person', i.lo, i.left, 0]];
  else { const G = {}, R = SECTIONS[id].rows; for (const row in R) { const t = tierOf(id, row, S.show), g = G[t] ??= [row, row, price(id, row, S.show), 0, 0]; g[1] = row; g[3] += R[row].filter(q => isFree(q, S.show)).length; g[4] += R[row].filter(q => isResale(q, S.show)).length } rows = Object.entries(G).map(([t, [a, b, p, l, z]]) => [t, a === b ? `Row ${a}` : `Rows ${a} to ${b}`, p, l, z]) }
  return `<div class="pps"><button class="link" data-act="allprices" data-k="allp">${I.l} All prices</button><h2 class="big2">${placeName(id)}</h2><p class="m">${isV(id) ? 'On the floor, standing only' : i.level}${n ? `. ${n} in your cart` : ''}</p>
    <ul>${rows.map(([t, a, p, l, z]) => `<li>${sw(t)}<span>${a}<br><span class="m sm">${z ? `${l} free, ${z} resale` : `${plural(l, word(id))} left`}</span></span><b>${php(p)}</b></li>`).join('')}</ul><a class="btn w" data-k="open" href="#${S.show}/${id}">${openText(id)}</a></div>`;
}
function planShow() {
  if (!pp) { pp = new PricePlan(ppHost, { onPick: id => { S.psec = id; S.tier = null; paint(false); $('.big2', ui)?.scrollIntoView({ block: 'nearest' }) }, onHover: id => { if (!S.tier) pp.light(null); pp.g.querySelector('.hov')?.classList.remove('hov'); if (id) pp.g.querySelector(`g[data-s="${id}"]`)?.classList.add('hov') } }) }
  $('.ppm', ui).append(ppHost); pp.setShow(S.show); pp.refresh(id => suiteWord(id) === 'mine'); pp.light(S.tier && [S.tier]); pp.select(S.psec); const l = $('.ppl', ui).getBoundingClientRect(), o = stage.getBoundingClientRect(); pp.pad = portrait() ? { l: 4, r: 4, t: 4, b: 4 } : { l: 16, r: 16, t: box.H < 560 ? 10 : 24, b: box.H < 560 ? 10 : 24 }; pp.draw();
}
// ---- the top line (menu.js): events, seat plan, cart, account ------------------------------------------------------------------------------------
const first = () => S.me.name.split(' ')[0];
/** tickets for an event, from anywhere: an account, the line, then the arena; whoever has been through goes straight in */
const tickets = k => { if (!SHOWS[k]) return go(k); if (B.step(k)) B.need(k, k); else go(k) };
const top = openMenu({ host: $('.top'), on: { tickets, signOut: () => B.logout() } });
const listing = () => Object.entries(LISTED).map(([id, e]) => { const on = !!SHOWS[id], i = on && sum(id); return { id, name: e.name, title: e.title, short: e.short, img: e.img ? e.img + '?v=2' : picOf(id), sale: on, ...(on ? { from: php(i.lo), left: i.left, unit: isGame(id) ? 'seat' : 'place' } : {}) } });
function paintTop() {
  const m = S.mode, small = portrait() || box.W < 1000, back = { section: [S.show, portrait() ? 'Whole arena' : 'Back to whole arena'], plan: [S.show, 'Whole arena'], seat: S.cmp ? [url(S.seat).slice(1), 'Close comparison', 'uncmp'] : [`${S.show}/${S.seat?.sec}`, `${portrait() ? '' : 'Back to '}${S.seat?.stand || S.seat?.suite ? placeName(S.seat.sec) : (portrait() ? 'Section ' : 'section ') + S.seat?.sec}`] }[m];
  top.paint({ events: listing, me: S.me, known: S.known, mode: m, show: m === 'about' ? S.page : S.show, current: ['aerial', 'plan', 'section', 'seat', 'about'].includes(m), plan: `#${S.show}/plan`, back, small, bare: ['line', 'profile'].includes(m), account: !['account', 'link'].includes(m), lose: S.me ? B.leaveText() : '',
    cart: ['home', 'about', 'events', 'aerial', 'plan', 'section', 'seat'].includes(m) ? B.button(PAGES.includes(m) || m === 'events') : '' });
}
// ---- the homepage and the page of a group: modules of their own, loaded when they are opened
let page = null; const pageHost = $('#page'); function shutPage() { page?.api?.destroy(); page = null; pageHost.innerHTML = '' }
async function openPage() {
  shutPage(); const me = page = { mode: S.mode, id: S.page, moved: booted }, on = () => page === me; let m; try {
  [m] = await Promise.all([load(S.mode === 'home' ? 'home' : 'artist'), Promise.race([viewsP, wait(1500)])]); if (!on()) return;
  if (me.mode === 'home') { me.data = () => m.homeData(M, views).events; me.api = m.openHome({ ...m.homeData(M, views), host: pageHost, me: S.me, reduced, bar: false, onEvent: tickets, onAbout: k => go(SHOWS[k] ? k + '/about' : k), onPlan: k => go(k + '/plan'), onView: (k, v) => go(v.row ? `${k}/${v.sec}/${v.row}-${v.n}` : `${k}/${v.sec}`), onSignIn: () => go('account'), onTickets: () => go('profile/tickets'), onAccount: () => go('profile/tickets') }) }
  else { const on_ = !!SHOWS[me.id]; me.api = m.openArtist({ host: pageHost, event: { id: me.id, ...LISTED[me.id] }, artist: LISTED[me.id].artist, reduced, header: false, ...(on_ ? { onTickets: tickets, onPlan: k => go(k + '/plan') } : {}) }) }
  if (me.moved) $('h1', pageHost)?.focus({ preventScroll: true });
  } catch { if (on()) { shutPage(); go('events', true); say('This part did not load. Check your connection and try again.') } }
}

// ---- choosing an event: its picture opens into the arena seen from above -------------------------------------------------------------------
// the bowl fills the card; the same file at the same crop, so the picture can grow into the plate without a jump
function fitCards() {
  if (S.mode !== 'events' || !bounds) return; const [a, b, c, d] = bounds, R = box.w / box.h;
  for (const p of $$('.ev-c .pic', ui)) { if (p.firstElementChild.className) continue; const W = p.clientWidth, H = p.clientHeight, w = Math.max(W / (b - a) * 1.04, H / (d - c) * R * 1.04), h = w / R, im = p.firstElementChild; Object.assign(im.style, { width: w + 'px', height: h + 'px', left: clamp(W / 2 - (a + b) / 2 * w, W - w, 0) + 'px', top: clamp(H * .52 - (c + d) / 2 * h, H - h, 0) + 'px' }) }
}
let opener = null, queue = null, qFrom = null;
function openCard(k, a) {
  if (!SHOWS[k]) return go(k); if (S.me && ['line', 'account'].includes(B.step(k))) return go(k + '/line'); const im = $('.pic img', a);
  openEvent(k, im?.naturalWidth && { im, c: $('.pic', a).getBoundingClientRect(), r: im.getBoundingClientRect(), old: ui.firstElementChild.cloneNode(true), sc: $('.mid-c', ui)?.scrollTop || 0 });
}
// the waiting room between the events and the arena, loaded when it is needed. If it cannot load, nobody has to wait
async function lineUp() {
  const k = S.show, s = SHOWS[k], host = $('.qh', ui), pic = new Image(); pic.src = artOf(k) ? picOf(k, 'wide') : cardFile(k); queue?.destroy(); queue = null; qFrom = null; const still = () => host.isConnected && S.mode === 'line' && S.show === k;
  let m; try { m = await load('queue') } catch { } if (!await B.ready() || !still()) return; if (!m) { K.setPlace(k, { s: 1, t: Date.now(), in: true }); return go(B.after(k), true) }
  // where the event's small picture was when the visitor went in: the arena opens out of it
  host.addEventListener('click', e => { if (!e.target.closest('[data-q=enter]')) return; const P = $('.q-pic', host), c = P?.getBoundingClientRect(); if (c?.width && c.bottom > 0) { const i = P.firstElementChild.getBoundingClientRect(), w = i.height * box.w / box.h; qFrom = { im: pic, c, r: { left: i.left + (i.width - w) / 2, top: i.top, width: w } } } else { const o = stage.getBoundingClientRect(), w = o.width * .3, h = w / 1.6, l = o.left + (o.width - w) / 2, t = o.top + (o.height - h) / 2; qFrom = { im: pic, c: { left: l, top: t, right: l + w, bottom: t + h }, r: { left: l - w * .1, top: t - h * .1, width: w * 1.2 } } } }, true);
  queue = m.openQueue({ host, event: { id: k, name: fullName(s), date: s.date, kind: s.kind, img: picOf(k, 'wide') }, playerName: S.me ? first() : '', reduced, sound: S.set.sound, onSound: B.sound, onDevice: () => B.link(k), onEnter() { queue = null; sent = !qFrom; const to = B.after(k); if (B.ses?.active) B.ses.save(); to === k ? openEvent(k, qFrom, true) : go(to, true) }, onLeave() { queue = null; go('events', true) } });
  const r = $('.q-root', host); if (!r) return; new MutationObserver(() => host.scrollTop = 0).observe(r, { attributes: true, attributeFilter: ['data-view'] }); $('h1', r)?.focus({ preventScroll: true });
}
async function openEvent(k, from, swap) {
  if (reduced || !from?.im?.naturalWidth || mayFilm()) return go(k, swap); let { im, c, r, old, sc = 0 } = from; const o = stage.getBoundingClientRect(), art = !!artOf(k);
  // an event with a picture of its own: that one grows, and then clears for the arena
  if (art) { const w = c.right - c.left, h = c.bottom - c.top, s = Math.max(w / box.w, h / box.h); r = { left: c.left + (w - box.w * s) / 2, top: c.top + (h - box.h * s) / 2, width: box.w * s } }
  opener?.remove(); const box0 = opener = document.createElement('div'); box0.className = 'opener'; box0.setAttribute('aria-hidden', 'true'); const w = document.createElement('div'), g = im.cloneNode(); g.removeAttribute('style'); g.style.width = box.w + 'px'; g.style.height = box.h + 'px'; g.style.objectFit = 'cover'; w.append(g); if (old) { old.inert = true; box0.append(old) } box0.append(w); stage.insertBefore(box0, ui); if (old) old.scrollTop = sc;
  S.opening = true; gsap.set(tags, { opacity: 0 }); go(k, swap); S.opening = false; const d = art || S.mode !== 'aerial' || !goneC.width ? null : goneC.cloneNode(); if (d) { d.removeAttribute('id'); drawGone(); d.width = goneC.width; d.height = goneC.height; d.getContext('2d').drawImage(goneC, 0, 0); d.style.cssText = `width:${box.w}px;height:${box.h}px;opacity:0`; w.append(d) }   // the dark rows of the seats that are gone grow together with the picture
  const e = !art && SHOWS[k].crowd ? new Image() : null; if (e) { e.src = plateFile(k); e.style.cssText = g.style.cssText + ';opacity:0'; w.insertBefore(e, d) }      // the people of the small picture leave the floor stands while it grows, so that it ends as the map
  const v = { a: 0, t: c.top - o.top, r: o.right - c.right, b: o.bottom - c.bottom, l: c.left - o.left, x: r.left - o.left, y: r.top - o.top, s: r.width / box.w, q: 20 };
  const draw = () => { w.style.clipPath = `inset(${v.t}px ${v.r}px ${v.b}px ${v.l}px round ${v.q}px)`; g.style.transform = `translate(${v.x}px,${v.y}px) scale(${v.s})`; for (const x of [e, d]) if (x) { x.style.transform = g.style.transform; x.style.opacity = v.a } }; draw(); old && gsap.to(old, { opacity: 0, duration: .3 });
  await gsap.to(v, { t: 0, r: 0, b: 0, l: 0, q: 0, x: box.x + T.x, y: box.y + T.y, s: T.s, a: 1, duration: .95, ease: 'power3.inOut', onUpdate: draw }); await Promise.race([plateP, wait(1500)]); if (art) await gsap.to(box0, { opacity: 0, duration: .5, ease: 'power1.inOut' }); box0.remove(); if (opener === box0) opener = null; if (S.mode === 'aerial') { tagsOn(true, .45); gsap.fromTo(map, { autoAlpha: 0 }, { autoAlpha: 1, duration: .45, overwrite: true }) }
}

// ---- the entrance: a short film (entrance.js) over the arena that is opened for the first time in this browser. Whoever comes by the address of a section, a seat,
// the plan or the cart, holds places already, wants less motion or saves data never gets it; if it is not there at once, the arena is
let film = null, sent = false; const OUTSIDE = BARE.filter(m => m !== 'plan');
// Mbps, from the files that have come already: the fastest of the larger ones. Safari does not tell how fast the line is. Nothing known (all from the cache): no limit
const line = () => { const L = performance.getEntriesByType('resource').filter(e => e.transferSize > 4e4 && e.responseEnd > e.responseStart).map(e => e.transferSize / (e.responseEnd - e.responseStart) / 125); return L.length ? Math.max(...L) : 99 };
function mayFilm() { const c = navigator.connection; return !reduced && !S.finder && !B.lost && !B.busy && !Object.values(S.picks).some(P => P.length) && !K.get('localStorage', 'pa-entrance') && !K.get('sessionStorage', 'pa-late') && !c?.saveData && !/2g|3g/.test(c?.effectiveType) && !(c?.downlink < 2) && line() > 2.5 && !!document.createElement('video').canPlayType('video/mp4; codecs="avc1.640028"') }
function playFilm(again) {
  const host = document.createElement('div'), t0 = performance.now(), limit = again ? 8000 : 1500; let plateOn = false; host.id = 'film'; host.style.cssText = 'position:fixed;inset:0;z-index:34;background:#000'; body.append(host); plateP.then(() => plateOn = true);
  // the way out if the film does not start: the browser fades the cover by itself, also while the page is busy with the 3D
  const out = document.hidden ? null : host.animate?.([{ opacity: 1 }, { opacity: 0 }], { delay: limit, duration: 300, fill: 'forwards' });
  const me = film = { api: null, close() { if (film !== me) return; film = null; clearTimeout(late); me.api?.destroy(); host.remove(); drawGone() } };   // `on`: the heavy drawing of the taken seats waits until the film moves
  const miss = () => { me.close(); again ? say('The film did not load. Check your connection and try again.') : K.put('sessionStorage', 'pa-late', 1) }, late = setTimeout(miss, limit);
  // the picture of the arena comes first, the film never shares the line with it. Not there after 0.9 s: a slow line, and no film
  const slow = again ? 0 : setTimeout(() => film === me && !plateOn && miss(), 900);
  Promise.all([load('entrance'), again || plateP]).then(([m]) => {
    if (film !== me) return; clearTimeout(late); clearTimeout(slow);
    me.api = m.openEntrance({ host, limit, spent: performance.now() - t0, behind: ['.skip', '.top', 'main', '#foot'].map(s => $(s)), loading: () => wState === 'loading' ? wPct : plateOn ? null : 0, busy: () => B.busy, past: () => out?.playState === 'finished', onLeave(keys) { me.on = true; drawGone(); if (keys) $('h1', ui)?.focus({ preventScroll: true }) },
      onSeen() { out?.cancel(); setTimeout(() => { me.on = true; drawGone() }, 200); K.put('localStorage', 'pa-entrance', 1); if (S.mode === 'aerial') intent() }, onEnd: why => ['end', 'skip', 'busy', 'stall'].includes(why) ? me.close() : miss() });
  }).catch(() => film === me && miss());
}

let painted = '';
function paint(anim = true) {
  const id = [S.mode, S.sec, S.mode === 'seat' && key(S.seat), S.finder, S.cmp, S.mode === 'seat' && S.seat.stand && 'stand', S.mode === 'seat' && S.seat.view, ['plan', 'line'].includes(S.mode) && S.show, S.mode === 'about' && S.page].join(), fresh = id !== painted, hadFocus = ui.contains(document.activeElement), k = document.activeElement?.dataset?.k, sc = $$('.rows,.strip,.list,.mid-c', ui).map(e => [e.className.split(' ')[0], e.scrollLeft, e.scrollTop]);
  if (!fresh && ['line', 'account', 'link', ...PAGES].includes(S.mode)) { if (page?.mode === 'home') page.api?.update({ me: S.me, events: page.data() }); return paintTop() }   // these run themselves; a form someone is typing in is never redrawn
  painted = id; body.classList.toggle('mir', mir()); ui.innerHTML = H[S.mode](); paintTop(); if (PAGES.includes(S.mode)) { openPage(); return } if (S.mode === 'account') B.account(ui.firstElementChild); if (S.mode === 'link') B.follow(ui.firstElementChild); if (S.mode === 'plan') planShow(); if (S.mode === 'line') lineUp(); if (S.mode === 'events' && S.me) later(() => load('queue').catch(() => { })); fitCards(); fitMap();
  if (!fresh) sc.forEach(([c, x, y]) => { const e = $('.' + c, ui); if (e) { e.scrollLeft = x; e.scrollTop = y } });
  else { const r = $('.rows [aria-pressed=true]', ui); if (r) r.parentNode.scrollLeft = r.offsetLeft - r.parentNode.clientWidth / 2 + 22; const sL = S.last?.sec === S.sec && $(`.strip [data-k="s${S.last.n}"]`, ui); if (sL) sL.parentNode.scrollLeft = sL.offsetLeft - sL.parentNode.clientWidth / 2; else firstFree() }
  if (fresh && anim && !reduced && !['account', 'link', 'line', 'profile'].includes(S.mode)) gsap.from([...ui.children].flatMap(c => c.classList.contains('intro') || c.classList.contains('cmp') || c.classList.contains('evs') ? [...c.children] : [c]), { opacity: 0, y: 18, duration: .55, stagger: .06, ease: 'power3.out', delay: S.opening ? .55 : S.mode === 'aerial' && flying() ? portrait() ? 1 : 1.35 : S.mode === 'section' || S.mode === 'seat' ? .3 : .08, clearProps: 'transform,opacity' });
  const f = !fresh && k && $(`[data-k="${k}"]`, ui); if (f) f.focus({ preventScroll: true }); else if (!B.busy && (hadFocus || (fresh && booted))) $('h1,h2', ui)?.focus({ preventScroll: true });
  if (S.cmp && fresh) fillShots(); measure(); if (S.mode === 'aerial') { place(); drawGone() }
}

// ---- pictures of a seat's view: path-traced if there is one, else the live 3D, else drawn --------------------------------------------------------
const shotAttr = q => { const s = shots.get(S.show + key(q)); return s ? `src="${s.src}"` : `src="data:image/gif;base64,R0lGODlhAQABAAAAACw="` };
async function shot(q0) {
  const show = S.show, id = show + key(q0), q = q0.stand ? spotOf(q0.sec) : q0.suite ? suiteSpot(q0.sec, 'seats', show) : q0; if (shots.has(id)) return shots.get(id); await viewsP; const p = photoFor(q); let r = null, sure = true;
  if (!p?.exact) for (let i = 0; i < 60 && wState === 'loading'; i++) await wait(100); if (S.show !== show) return null;
  if (p?.exact) r = { src: p.src + V_, note: '' };
  else if (W3 && !lacks.has(show) && (!q.stand || W3.toSpot) && (!q.suite || W3.toSuite)) { if (W3.show !== show) await stageFor(show); await wait(30); if (S.show !== show) return null; let src = null; try { src = W3?.photo(q.suite ? { suite: q.sec } : q.stand ? { x: q.x, y: q.y, z: q.z, yaw: q.yaw } : q) } catch { } if (src) r = { src, note: '' } }
  if (!r) { sure = wState !== 'loading'; if (p) r = { src: p.src + V_, note: photoText(p, q.sec) }; else { const c = document.createElement('canvas'); c.width = 960; c.height = 540; drawView(c, q, S.show); r = { src: c.toDataURL('image/jpeg', .8), note: `Drawn view from ${full(q)}` } } }
  if (sure) shots.set(id, r); return r;
}
let filling = Promise.resolve();
function fillShots() { const L = [S.pin, S.seat], show = S.show; return filling = filling.then(async () => { for (const q of L) { if (S.show !== show || !S.cmp) return; const r = shots.get(show + key(q)) || await shot(q); if (!r) return; $$(`[data-shot="${key(q)}"]`).forEach(i => { if (i.src !== r.src) { i.src = r.src; gsap.from(i, { opacity: 0, duration: D(.4) }) } }); $$(`[data-note="${key(q)}"]`).forEach(i => i.textContent = r.note) } }) }

// the picture that stands in where a seat's own is not there
const stand = (q, show) => { const p = photoOf(q.sec, show); return p ? { src: p.src, note: photoText(p, q.sec) } : { src: plateFile(show, 'desktop'), note: 'The arena from above' } };
// ---- actions ---------------------------------------------------------------------------------------------------------------------------------------------
const refit = () => flyT(aerialT(), .5, 'power3.out').then(drawMap);
const A = {
  finder(d) { S.finder = d.tab; if ('suite' in d) S.best.suite = !!d.suite; intent(); if (S.mode !== 'aerial') { go(S.show); return } paint(); dims(); light(S.lit, true); if (portrait()) { window.scrollTo(0, 0); refit() } },
  close() { S.finder = null; paint(); $('[data-k=find]')?.focus({ preventScroll: true }); light(S.lit, true); if (portrait()) refit() },
  level(d) { S.levels[d.l] = !S.levels[d.l]; $(`[data-l="${d.l}"]`).setAttribute('aria-pressed', S.levels[d.l]); $('.list').innerHTML = secList(); dims() },
  standok() { S.best.stand = !S.best.stand; paint(false) }, less(d) { step(d.id, -1) }, plus(d) { step(d.id, 1) }, spot(d) { const p = spotAt(S.sec, S.show, +d.i); S.spot[S.show + '/' + S.sec] = p; if (S.mode === 'seat') route(); else go(url(p)) },
  tier(d) { S.tier = S.tier === d.t ? null : d.t; paint(false) }, allprices() { S.psec = null; paint(false); $('.ppl h1', ui)?.focus({ preventScroll: true }) }, zin() { pp.zoom(pp.z * 1.6) }, zout() { pp.zoom(pp.z / 1.6) },
  bsuite(d) { S.best.suite = d.v === 'true'; paint(false) }, bg(d) { S.best.guests = clamp(S.best.guests + +d.d, 1, suiteSum(S.show).max); paint(false) }, guest(d) { setGuests(S.sec, +d.d) }, suite() { takeSuite(suiteQ(S.sec)) }, look(d) { go(`${S.show}/${S.sec}/${d.v}`, S.mode === 'seat') },
  chg() { S.chg = !S.chg; paint(false); $(S.chg ? '.chg h2' : '[data-k=chg]', ui)?.focus({ preventScroll: true }) },
  join() { B.need(S.show, location.hash.slice(1) || S.show) }, 
 
  bn(d) { S.best.n = +d.n; paint(false) }, by(d) { S.best.by = d.v; paint(false) },
  take(d) { const r = recL[+d.i], at = `${S.show}/${r.sec}`; if (r.suite) { if (inCart(r.sec) || takeSuite(r.seats[0])) { say(`${placeName(r.sec)} is in your cart.`); go(at) } return } if (!B.need(S.show, r.stand ? at + '/stand' : url(r.seats[0]).slice(1))) return; const L = r.stand ? r.seats : r.seats.filter(q => !picked(q)); if (L.length > B.room(S.show)) return full_(); if (r.stand) for (const q of L) step(r.sec, 1); else { picks().push(...L); S.last = r.seats[0]; changed(r.sec) } say(`${things(r.seats)} in your cart, ${isV(r.sec) ? placeName(r.sec) : 'section ' + r.sec}.`); go(`${S.show}/${r.sec}`) },
  film() { if (film || S.mode !== 'aerial') return; scrollTo(0, 0); playFilm(true) },
  tap(d) { S.tap = d.v; paint(false) }, wide() { S.wide = !S.wide; paint(false); firstFree() }, mapseat(d) { const q = unkey(d.q); if (portrait() && S.row[S.sec] !== q.row) S.row[S.sec] = q.row; if (!mine(q) && !free_(q)) { nope(q); return paint(false) } if (portrait() && !B.may(S.show) && !isBooked(q)) return go(url(q)); if (portrait()) { if (!isBooked(q)) toggle(q); const e = $(`.strip [data-k="s${q.n}"]`, ui); if (e) e.parentNode.scrollLeft = e.offsetLeft - e.parentNode.clientWidth / 2 } else tapSeat(q) }, row(d) { S.row[S.sec] = d.r; const x = $('.rows').scrollLeft; paint(false); $('.rows').scrollLeft = x; firstFree() }, seat(d) { const q = unkey(d.q); if (!mine(q) && !free_(q)) nope(q); else if (!B.may(S.show)) go(url(q)); else toggle(q) },
  drop(d) { toggle(unkey(d.q)) }, choose() { toggle(S.seat) }, both(d) { toggle(unkey(d.q)) },
  pin() { S.pin = S.pin && same(S.pin, S.seat) ? null : S.seat; paint(false); if (S.pin) { shot(S.seat); say(`${name(S.seat)} is kept. Open another seat and compare the two.`) } }, cmp() { S.cmp = true; scene.classList.add('soft'); paint() }, uncmp() { S.cmp = false; paint(); scenes(true) },
  async near() { S.near = !S.near; const p = photoFor(S.seat); if (S.near) await showPhoto(p); else show2(photo, false, .6); paint(false) },
  more() { $('#below').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }) },
};
document.addEventListener('click', e => { if (S.mode === 'home' && e.target.closest('.top .brand,.m-head .brand')) { e.preventDefault(); return void page?.api?.top() } const ev = e.target.closest('[data-ev]'); if (ev && !e.metaKey && !e.ctrlKey && !e.shiftKey && e.button === 0) { e.preventDefault(); return void openCard(ev.dataset.ev, ev) } const b = e.target.closest('[data-act]'); if (b?.dataset.act && A[b.dataset.act]) { e.preventDefault(); A[b.dataset.act](b.dataset) } else if (e.target.closest('a[href^="#"]') && S.mode === 'aerial') { const h = e.target.closest('a').getAttribute('href').slice(1); if (h === location.hash.slice(1) || (h === S.show && !location.hash)) { e.preventDefault(); S.finder = null; paint(); light(S.lit, true); scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }) } } });
document.addEventListener('input', e => { const k = e.target.dataset?.in; if (!k) return; const v = +e.target.value, [lo, hi] = span(); e.target.style.setProperty('--p', (v - lo) / (hi - lo) * 100 + '%'); if (k === 'max') { S.max = v; $('#mxo').textContent = php(v); $('.list').innerHTML = secList(); dims() } else { S.best.max = v; $('#bmo').textContent = php(v); $('.list').innerHTML = recs() } });
for (const n of ['pointerover', 'focusin']) ui.addEventListener(n, e => { const m = e.target.closest('.st'); if (m) hover(unkey(m.dataset.q)); else if (hov && n === 'pointerover' && !e.target.closest('.smap')) hover(null); const s = e.target.closest('.li,.rec')?.dataset.s; if (s && S.mode === 'aerial') light(s) });
ui.addEventListener('click', e => { const s = e.target.closest('.mini [data-s]')?.dataset.s; if (s && S.mode === 'section' && s !== S.sec) return go(`${S.show}/${s}`); if (S.mode === 'seat' && !S.cmp && e.target.closest('.mini')) { if (e.target.closest('.chg')) return void (s && lookFrom(s)); if (!S.seat.stand && portrait()) return A.chg(); if (!portrait() && s && s !== S.sec) return lookFrom(s) } const m = S.mode === 'seat' && S.seat.stand && e.target.closest('.here .mini'); if (m) { const r = m.getBoundingClientRect(), v = m.viewBox.baseVal, k = +m.dataset.k0; standAt(((e.clientX - r.left) / r.width * v.width - v.width / 2) / k, (v.height / 2 - (e.clientY - r.top) / r.height * v.height) / k) } });
// the name and price of the section under the pointer, in the line by the map
ui.addEventListener('pointerover', e => { if (S.mode !== 'seat' || touch) return; const t = $(e.target.closest('.chg') ? '.chg [data-here]' : '.here [data-here]', ui), id = e.target.closest('.mini [data-s]')?.dataset.s; if (!t) return; const w = id && id !== S.sec ? `${placeName(id)}, ${soldOut(id) ? 'full' : `from ${php(info(id, S.show).lo)}`}` : t.dataset.here; if (t.textContent !== w) t.textContent = w });
ui.addEventListener('change', e => { if (e.target.matches('[data-chg]') && e.target.value) return lookFrom(e.target.value); if (e.target.matches('[data-psel]') && e.target.value) { S.psec = e.target.value; S.tier = null; paint(false); $('[data-k=open]', ui)?.focus({ preventScroll: true }) } });
ui.addEventListener('pointerleave', () => hov && hover(null));
// the seat list is one stop for the keyboard; the arrows walk through it the way it looks
ui.addEventListener('keydown', e => { const m = e.target.closest('.st'); if (!m || !/^Arrow/.test(e.key)) return; const q = unkey(m.dataset.q), R = SECTIONS[q.sec].rows, K = Object.keys(R), row = { ArrowUp: 1, ArrowDown: -1 }[e.key]; let t; if (row) { const L = R[K[K.indexOf(q.row) + row]]; t = L && L.reduce((a, s) => Math.hypot(s.x - q.x, s.y - q.y) < Math.hypot(a.x - q.x, a.y - q.y) ? s : a) } else t = R[q.row][q.n - 1 + (e.key === 'ArrowLeft' ? 1 : -1)]; e.preventDefault(); e.stopPropagation(); if (t) { m.tabIndex = -1; const n = $(`.st[data-q="${key(t)}"]`, ui); n.tabIndex = 0; n.focus() } });
document.addEventListener('keydown', e => {
  if (B.busy || film) return; if (e.key === 'Escape') { if (S.chg) A.chg(); else if (S.finder) A.close(); else if (S.mode === 'plan' && S.psec) A.allprices(); else if (bare(S.mode) && S.mode !== 'plan') return; else if (S.cmp) A.uncmp(); else if (S.mode !== 'aerial') location.hash = $('#back').getAttribute('href') }
  if (S.mode === 'seat' && !S.cmp && !S.chg && /^Arrow/.test(e.key) && !e.target.closest('input,select')) { S.look ??= [0, 0]; S.look[0] = Math.max(-1, Math.min(1, S.look[0] + ({ ArrowLeft: .12, ArrowRight: -.12 }[e.key] || 0))); S.look[1] = Math.max(-.4, Math.min(.4, S.look[1] + ({ ArrowUp: .08, ArrowDown: -.08 }[e.key] || 0))); if (live()) { if (!S.near) show2(photo, false, .3); W3.look(...S.look) } else { S.yaw = S.look[0]; drawSeat() } e.preventDefault() }
});

// ---- routes: #home (or nothing), #events, #nuit (the page of a group), #account, #profile/tickets (receipts, details, payment, preferences), #go/... (a place from another device),
// #afterlight, #afterlight/line, /plan, /203, /203/J-10, /V1, /V1/stand, and over whichever of them was open: /cart, /checkout
function go(h, replace) { h = h.replace(/^#/, ''); if (replace) { history.replaceState(null, '', '#' + h); route() } else if (location.hash === '#' + h) route(); else { history.pushState(null, '', '#' + h); route() } }
let booted = false;
function route() {
  let hash = location.hash.slice(1); try { hash = decodeURIComponent(hash) } catch { } let [a, b, c] = hash.split('/'), isShow = Object.hasOwn(SHOWS, a), typed = hash, was = { show: S.show, mode: S.mode, sec: S.sec }; let mode = 'aerial', sec = null, seat = null, show = isShow ? a : S.show, note = '';
  film?.close();
  // the gate: whoever has no account, no window or no turn is taken to that step first, whatever address was typed
  let lay = isShow && (b === 'review' ? 'cart' : ['cart', 'checkout'].includes(b) ? b : ''), step_ = lay || (isShow && b === 'line') ? B.step(a) : '', put = h => history.replaceState(null, '', '#' + h); if (step_ === 'line' && !lay) step_ = '';
  if (step_ === 'window') { put(a); B.need(a, lay ? `${a}/${lay}` : a); b = lay = '' } else if (step_ === 'line') { B.want(a, `${a}/${lay}`); put(a + '/line'); b = 'line'; lay = '' } else if (step_ === 'account') { B.want(a, lay ? `${a}/${lay}` : a); put('account'); a = 'account'; b = lay = ''; isShow = false; show = hash.split('/')[0] }
  if (lay) {
    put(`${a}/${lay}`); document.title = `${lay === 'cart' ? 'Your cart' : 'Checkout'}, ${SHOWS[a].name} | Phoebe’s Arena`; const under = booted && a === S.show && ['aerial', 'section', 'seat', 'plan'].includes(S.mode) && !S.cmp;
    if (!under) { S.at = a; b = '' } else { top.close(); paintTop(); return void B[lay](a) }
  } else if (!(a === 'profile' && B.over?.kind === 'profile')) B.close();
  S.cmp = S.chg = false; S.look = null; top.close();
  if (a === 'tickets' || a === 'ticket') { put('profile/tickets'); a = 'profile'; b = 'tickets' }   // the addresses of earlier versions
  if (a === 'account' && S.me && B.ok()) { put('profile/details'); a = 'profile'; b = 'details' }
  if (a === 'profile' && !S.me) { B.want(S.show, `profile/${b || 'tickets'}`); put('account'); a = 'account' }
  if (a === 'account' || a === 'events') mode = a; else if (a === 'go') mode = 'link'; else if (a === 'profile') { mode = 'profile'; S.tab = b || 'tickets' }
  else if (Object.hasOwn(LISTED, a) && LISTED[a].artist && (!isShow || b === 'about')) { mode = 'about'; S.page = a; if (!isShow && b) put(a) }   // the group's own page; all there is while its tickets are not on sale
  else if (!isShow) { mode = 'home'; if (hash && hash !== 'home') put('home') }   // the bare address is the homepage
  else if (['plan', 'line'].includes(b)) mode = b;
  else if (standOf(b, a)) { mode = c === 'stand' ? 'seat' : 'section'; sec = b; S.lit = b; if (mode === 'seat') seat = spotOf(b, a) }
  else if (suiteOf(b)) { S.lit = b; if (!isOpen(b, a)) { note = `${placeName(b)} is behind the stage and closed for this concert.`; S.lit = '203'; put(a) } else { sec = b; mode = ['seats', 'lounge'].includes(c) ? 'seat' : 'section'; if (mode === 'seat') seat = suiteSpot(b, c, a); else if (c) put(`${a}/${b}`) } }
  else if (Object.hasOwn(SECTIONS, b)) { if (!isOpen(b, a)) { note = `Section ${b} is behind the stage and closed for this concert.`; history.replaceState(null, '', '#' + a) } else { mode = 'section'; sec = b; S.lit = b; const m = /^([A-Z])-(\d+)$/.exec(c || ''); if (m && (seat = seatOf(b, m[1], +m[2]))) mode = 'seat'; else if (c) history.replaceState(null, '', `#${a}/${b}`) } }
  else if (b) history.replaceState(null, '', '#' + a);   // no such place: the arena, under its own address
  const swap = show !== was.show; if (mode !== 'aerial') S.finder = null; if (mode !== 'plan' || swap) { S.psec = null; S.tier = null } if (swap) { S.max = S.best.max = null; S.pin = null; S.last = S.picks[show].at(-1) || null }
  if (seat) S.from = seat; else if (sec !== S.from?.sec) S.from = null; if (mode !== 'account' && mode !== 'link') B.closeForm(); if (!lay && !['account', 'link', 'line', 'profile'].includes(mode)) S.at = location.hash.slice(1) || 'home'; if (queue && (mode !== 'line' || swap)) { queue.destroy(); queue = null } Object.assign(S, { show, mode, sec, seat }); body.dataset.mode = mode; if (page && (S.mode !== page.mode || S.page !== page.id)) shutPage(); if (sec && !isV(sec) && !isS(sec)) S.row[sec] = seat ? seat.row : S.row[sec]; S.near = false; if (opener && mode !== 'aerial') { opener.remove(); opener = null }
  if (swap && box.cam) { project(); S.row = seat && !isV(sec) && !isS(sec) ? { [sec]: seat.row } : {} }
  const lock = mode !== 'aerial' && !PAGES.includes(mode); if (lock !== root.classList.contains('locked') || PAGES.includes(mode) !== PAGES.includes(was.mode) || (mode === 'about' && was.mode === 'home')) { root.classList.toggle('locked', lock); scrollTo(0, 0); layout(); window.ScrollTrigger?.refresh() }
  document.title = { home: 'Phoebe’s Arena: see the show from your seat', about: `${fullName(LISTED[S.page] || SHOWS[show])} at Phoebe’s Arena`, account: S.me ? 'Verify your account' : S.known ? 'Sign in' : 'Create your account', link: 'Keep your place', profile: 'Your profile', events: 'What are you coming to see?', aerial: `${SHOWS[show].name} at Phoebe’s Arena`, plan: `Seat plan and prices, ${SHOWS[show].name}`, line: `Waiting room, ${SHOWS[show].name}`, section: `${placeName(sec || '')}, ${SHOWS[show].name}`, seat: seat && isS(sec) ? `${VIEW[seat.view]}, ${placeName(sec)}` : seat && `${seat.stand ? 'View' : long(seat)}, ${isV(sec) ? placeName(sec) : 'section ' + sec}` }[mode] + (['aerial', ...PAGES].includes(mode) ? '' : ' | Phoebe’s Arena'); if (!lay) S.name = document.title;
  paint(); plate(S.opening); drawMap();
  if (swap && booted) { plan0?.show && plan0.setShow(show); belowShow(); if (W3 && !['aerial', ...BARE].includes(was.mode) && ['section', 'seat'].includes(mode)) gsap.to(veil, { opacity: 1, duration: D(.28), onComplete: async () => { for (let i = 0; W3 && W3.show !== S.show && !lacks.has(S.show) && i < 200; i++) { await stageFor(S.show); if (W3 && W3.show !== S.show) await wait(40) } allStates(); states(S.sec || '203'); gsap.to(veil, { opacity: 0, duration: D(.7), delay: D(.1) }) } }); else if (W3) { stageFor(show); allStates() } }
  if (['section', 'seat', 'aerial', 'plan'].includes(mode)) later(() => B.warm());
  if (['section', 'seat', 'aerial'].includes(mode) && (booted || mode !== 'aerial')) mode === 'aerial' ? soon() : intent();
  if (booted || mode !== 'aerial') scenes(!booted, BARE.includes(was.mode) || (swap && mode === 'aerial')); if (note) say(note); if (mode === 'profile') B.profile(S.tab); if (lay) B[lay](show);
  if (mode === 'aerial' && typed === show && !lay && (!booted || OUTSIDE.includes(was.mode)) && !sent && mayFilm()) playFilm(); sent = false;   // sent: the address of a line that is over led here by itself
  booted = true;
}
const allStates = () => { setSuites(); if (W3) for (const id of [...FLOOR, ...ORDER]) W3.setStates(id, (row, n) => state3(seatOf(id, row, n))) };
addEventListener('hashchange', route);
let rz; addEventListener('resize', () => { cancelAnimationFrame(rz); rz = requestAnimationFrame(layout) });

// ---- below the fold: what an event looks like from each level, and the way to the plan ----------------------------------------------------------------
const pickView = (lv, show, first) => { if (lv === 'S') { const id = suitesOf(show).find(s => suitePic(s, show, 'seats').own && !suiteSide(s, show) && +s.slice(1) > 10), q = suiteSpot(id, 'seats', show), p = photoOf(id, show, q); return p ? { ...p, q } : { sec: id, q } } if (lv === 'V') { const id = standsOf(show).find(s => photoOf(s, show)) || 'V1', p = photoOf(id, show), q = spotOf(id, show); return p ? { ...p, sec: id, q } : { sec: id, q } } const L = { 2: ['206', '205', '217', '203', '204', '202', '201'], 1: ['116', '118', '111', '101'], 4: ['405', '418', '407', '402', '404', '401'], 5: ['501', '522', '505', '517', '503A', '506'] }[lv]; for (const s of [...(first ? [first] : []), ...L, ...openOf(show).filter(s => s[0] === lv)]) { const p = photoOf(s, show); if (p && seatOf(s, p.row, p.n)) return { ...p, q: seatOf(s, p.row, p.n) } } const s = L[0], R = SECTIONS[s].rows.C; return { sec: s, row: 'C', n: 9, q: R[8] } };
const range = lv => { if (lv === 'S') { const u = suiteSum(S.show); return { ...u, p: u.lo } } const O = ids().filter(s => s[0] === lv), V = lv === 'V' ? O.flatMap(s => standOf(s, S.show).spots.map((_, i) => spotAt(s, S.show, i))) : O.flatMap(s => SECTIONS[s].list), v = V.map(q => view(q, S.show)); return { a: Math.min(...v.map(x => x.stage)), b: Math.max(...v.map(x => x.stage)), lo: Math.min(...v.map(x => x.up)), hi: Math.max(...v.map(x => x.up)), n: lv === 'V' ? O.reduce((a, s) => a + standOf(s, S.show).cap, 0) : V.length, p: Math.min(...O.map(s => info(s, S.show).lo)) } };
let lv = '2', below = false;
function levels() {
  const E = LV(); if (!E.some(([k]) => k === lv)) lv = '2';
  $('#lvl').innerHTML = E.map(([k, v]) => { const r = range(k); return `<button class="l" data-lv="${k}" aria-pressed="${k === lv}"><b class="row"><span>${v}</span><span>From ${php(r.p)}</span></b><p>${k === 'S' ? `Between Lower and Upper Box. ${r.open} suites, each with a private lounge and ${r.min} to ${r.max} seats of its own. Booked whole.` : k === 'V' ? `On the floor, ${r.a.toFixed(0)} to ${r.b.toFixed(0)} m from the stage. ${r.n.toLocaleString('en-US')} places, no seats.` : `${r.lo.toFixed(0)} to ${r.hi.toFixed(0)} m above the floor, ${r.a.toFixed(0)} to ${r.b.toFixed(0)} m from the ${goal()}. ${r.n.toLocaleString('en-US')} seats.`}</p></button>` }).join('');
  const p = pickView(lv, S.show, { 2: '204' }[lv]); pic($('#pics'), p, S.show); $('#cap').innerHTML = `<span>${p.src ? 'Detailed view' : 'Drawn view'} from ${lv === 'V' || lv === 'S' ? placeName(p.sec) : `section ${p.sec}, row ${p.row}, seat ${p.n}`}</span><a class="link" style="color:#fff" href="${url(p.q)}">${lv === 'V' ? 'Stand there' : lv === 'S' ? 'Look around' : 'Sit there'} ${I.r}</a>`;
}
function buildBelow() {
  $('#below').innerHTML = `<section class="sec" aria-labelledby="h-lv"><h2 id="h-lv">What each level sees.</h2><p class="lede" id="lvd"></p><div class="lv"><div id="lvl"></div><div class="pw"><div class="pics" id="pics"></div><div class="cap" id="cap"></div></div></div></section>
  <section class="sec" aria-labelledby="h-plan"><div class="pt"><div><h2 id="h-plan">Every price on one plan.</h2><p class="lede" id="pld"></p><p id="plb" style="margin-top:26px"></p></div><a id="plt" aria-hidden="true" tabindex="-1"></a></div></section>`;
  $('#foot').innerHTML = `<div><a class="brand" href="#home">${$('.brand svg').outerHTML}<span>Phoebe’s Arena</span></a><nav aria-label="Footer"><a href="#events">All events</a><a href="#profile/tickets">My tickets</a><button data-act="film">Watch the entrance</button></nav></div><div><p>This is a demo. Phoebe’s Arena and its events are samples, and so are the prices and the places left.</p><p>Nothing is sold here and no payment is taken. Your account, tickets and receipts stay in this browser and are sent nowhere. Distances are measured in a straight line.</p></div>`;
  below = true; belowShow(); viewsP.then(levels);
  if (window.ScrollTrigger && !reduced) { for (const e of $$('.sec h2,.lv,#plt')) gsap.from(e, { y: 46, opacity: 0, duration: 1, ease: 'power3.out', scrollTrigger: { trigger: e, start: 'top 92%', once: true } }); gsap.to(scene, { yPercent: 14, ease: 'none', scrollTrigger: { trigger: '#stage', start: 'top top', end: 'bottom top', scrub: true, onLeaveBack: s => gsap.set(scene, { clearProps: 'transform' }) } }) }
}
function pic(host, p, show, w = 1280) { const old = [...host.children]; let e; if (p.src) { e = new Image(); e.src = p.src + V_; e.alt = `The ${isGame(show) ? 'court' : 'stage'} from ${isV(p.sec) || isS(p.sec) ? placeName(p.sec) : `section ${p.sec}, row ${p.row}, seat ${p.n}`}`; e.loading = 'lazy' } else { e = document.createElement('canvas'); e.width = w; e.height = w * .5625; e.setAttribute('role', 'img'); e.setAttribute('aria-label', `Drawn view from ${isV(p.sec) || isS(p.sec) ? placeName(p.sec) : `section ${p.sec}, row ${p.row}, seat ${p.n}`}`); drawView(e, p.q, show) } host.append(e); const go = () => gsap.fromTo(e, { opacity: 0 }, { opacity: 1, duration: D(.6), onComplete: () => old.forEach(o => o.remove()) }); e.tagName === 'IMG' && !e.complete ? (e.onload = go) : go() }
function belowShow() {
  if (!below) return; const n = ids(), i = sum(S.show), g = isGame(S.show);
  $('#lvd').textContent = g ? 'Higher seats take in every play at once. Lower seats bring you to the players.' : 'Higher seats take in the whole floor and the full light show. Lower seats trade that for faces, and standing puts you in the crowd.';
  $('#pld').textContent = `${plural(openOf(S.show).length, 'section')}${g ? ' all round the court' : ` and ${plural(standsOf(S.show).length, 'standing area')}`}, coloured by price. ${php(i.lo)} to ${php(i.hi)}, ${plural(i.left, 'place')} free${i.resale ? ` and ${i.resale} on resale` : ''}. ${(u => `${plural(u.open, 'Premier Suite')}, booked whole from ${php(u.lo)}.`)(suiteSum(S.show))}`; $('#plb').innerHTML = planBtn(''); $('#plt').href = `#${S.show}/plan`; $('#plt').innerHTML = `<svg class="price" viewBox="-53 -59 106 118" aria-hidden="true">${priceArt(S.show, 'pt')}</svg>`; $('#plt .tx').setAttribute('font-size', 2.1); levels();
}
$('#below').addEventListener('click', e => { const b = e.target.closest('[data-lv]'); if (b && b.dataset.lv !== lv) { lv = b.dataset.lv; levels(); $(`[data-lv="${lv}"]`).focus({ preventScroll: true }) } });

// ---- start ----------------------------------------------------------------------------------------------------------------------------------------------------------
const sr = document.createElement('div'); sr.id = 'sr'; sr.className = 'vh'; sr.setAttribute('aria-live', 'polite'); body.append(sr);
{ const h = location.hash.slice(1).split('/')[0]; if (Object.hasOwn(SHOWS, h)) S.show = h; S.mode = Object.hasOwn(SHOWS, h) ? 'aerial' : 'home' }
const later = window.requestIdleCallback || (f => setTimeout(f, 300)), soon = () => later(() => setTimeout(() => { if (S.mode === 'aerial' && !navigator.connection?.saveData) intent() }, 900), { timeout: 1200 });
setCalm(); layout(); route(); B.begin().catch(() => { }); if (S.mode === 'aerial') { setT(aerialT()); drawMap() }
document.fonts?.ready.then(() => { if (S.mode === 'aerial') { setT(aerialT()); drawMap() } measure(); fitCards() });
const boot = () => { later(buildBelow, { timeout: 1200 }); soon(); setTimeout(drift, 24000) };
document.readyState === 'complete' ? boot() : addEventListener('load', boot);
if (B.lost > 0) setTimeout(() => say(`${plural(B.lost, 'place')} in your cart ${B.lost === 1 ? 'is' : 'are'} no longer held for you.`), 900);
document.addEventListener('visibilitychange', () => { if (!W3) return; document.hidden ? W3?.pause() : ['section', 'seat'].includes(S.mode) && W3.resume() });
