// The seat plan with prices, the numbered plan that stands in for the 3D, the small map, and the drawn view used when 3D is not available.
import { SECTIONS, ORDER, orderOf, STAGE, EYE, EVENTS, LEVELS, isFree, isPending, isResale, isOpen, isFloor, isTiny, reach, isGame, isV, standsOf, standOf, taken, same, price, php, tierOf, TIER, SUITES, isS, suiteOf, suitesOf, suiteState } from './model.js?v=11';
const NS = 'http://www.w3.org/2000/svg';
export const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e };
const f1 = v => v.toFixed(1), f2 = v => v.toFixed(2);
// the resale mark, two arrows passing each other: the shape of resale.js, r is half its width
const ARROW = [[-1, -.62], [.2, -.62], [.2, -1.05], [1.05, -.4], [.2, .25], [.2, -.18], [-1, -.18]];
export const swap = r => [1, -1].map(s => 'M' + ARROW.map(([a, b]) => `${(a * r * s).toFixed(3)} ${((b - .12) * r * s).toFixed(3)}`).join('L') + 'Z').join('');

// ---- small map ----------------------------------------------------------------------------------------------------
export function mini(w, show, { lit, seat, cone, names, full } = {}) {
  const h = w * 1.03, k = Math.min(w / 99, h / 111), X = x => f1(w / 2 + x * k), Y = y => f1(h / 2 - y * k), pp = o => 'M' + o.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + 'Z';
  let g = ''; const op = { 1: .36, 2: .26, 4: .17, 5: .11 }, st = STAGE[show];
  if (names) for (const id of orderOf(show).filter(isTiny)) g += `<path data-s="${id}" class="near" d="${pp(reach(id, 4.6))}"/>`;
  for (const id of orderOf(show)) g += isOpen(id, show) ? `<path data-s="${id}" ${full?.(id) && id !== lit ? 'class="out" ' : ''}d="${pp(SECTIONS[id].poly)}" ${id === lit ? 'class="on"' : `fill="#fff" fill-opacity="${op[id[0]]}"`}/>` : `<path d="${pp(SECTIONS[id].poly)}" fill="#fff" fill-opacity=".03"/>`;
  st.pens.forEach((o, i) => { const id = standsOf(show)[i]; g += `<path ${id ? `data-s="${id}"` : ''} d="${pp(o)}" ${id && id === lit ? 'class="on"' : `fill="#fff" fill-opacity="${id ? .15 : .08}"`}/>` });
  if (isS(lit) || names) for (const id of suitesOf(show)) g += `<path data-s="${id}" d="${pp(suiteOf(id).poly)}" ${id === lit ? 'class="on"' : 'fill="#fff" fill-opacity=".3"'}/>` + (id === lit && !seat ? `<circle class="on" cx="${X(mid(suiteOf(id).poly)[0])}" cy="${Y(mid(suiteOf(id).poly)[1])}" r="4.5"/>` : '');
  g += `<path d="${pp(st.deck)}" fill="#fff" fill-opacity=".85"/>`;
  if (names) for (const id of [...orderOf(show).filter(s => isOpen(s, show)), ...standsOf(show)]) { const c = mid(isV(id) ? st.pens[standsOf(show).indexOf(id)] : SECTIONS[id].poly); if (isTiny(id)) c[0] += SECTIONS[id].fx * 3.2; g += `<text x="${X(c[0])}" y="${Y(c[1])}"${id === lit && !isTiny(id) ? ' class="me"' : ''}>${id}</text>` }
  if (seat) {
    if (cone) {
      const a = seat.yaw !== undefined ? Math.PI / 2 - seat.yaw * Math.PI / 180 : Math.atan2((isGame(show) ? 0 : 8) - seat.y, -seat.x), R = 44, t = .72, P = u => X(seat.x + R * Math.cos(a + u)) + ' ' + Y(seat.y + R * Math.sin(a + u));
      g += `<path class="cone" d="M${X(seat.x)} ${Y(seat.y)}L${P(t)}A${f1(R * k)} ${f1(R * k)} 0 0 1 ${P(-t)}Z"/>`;
    }
    g += `<circle cx="${X(seat.x)}" cy="${Y(seat.y)}" r="4.4" fill="#fff" stroke="#0b0c10" stroke-width="1.6"/>`;
  }
  return `<svg class="mini" data-k0="${k.toFixed(4)}" viewBox="0 0 ${w} ${f1(h)}" width="${w}" height="${f1(h)}" aria-hidden="true">${g}</svg>`;
}

// ---- the seat plan with prices --------------------------------------------------------------------------------------------
const dz = o => 'M' + o.map(p => f2(p[0]) + ' ' + f2(-p[1])).join('L') + 'Z';
// On the price plan the two upper levels stand a little further out than they are, so that the suites between them and the 200s have room for a number
const OUT = 3.4, off = id => id[0] === '4' || id[0] === '5' ? OUT : 0, moved = (id, P) => { const o = off(id), { fx, fy } = SECTIONS[id]; return o ? P.map(p => [p[0] - fx * o, p[1] - fy * o]) : P };
const tile = id => { const s = suiteOf(id), w = s.w / 2 - .22, [a, b] = [1.1, -3.7]; return [[-w, a], [w, a], [w, b], [-w, b]].map(([x, y]) => [s.x + s.f[1] * x + s.f[0] * y, s.y - s.f[0] * x + s.f[1] * y]) };
// a row as a line that runs past both ends; the section outline trims it
const rowLine = R => { const a = R[0], b = R[1] || a, y = R.at(-2) || a, z = R.at(-1), ext = (p, q, k) => { const l = Math.hypot(p.x - q.x, p.y - q.y) || 1; return [p.x + (p.x - q.x) / l * k, p.y + (p.y - q.y) / l * k] }; const s = R.length > 1 ? [ext(a, b, 4), ...R.map(q => [q.x, q.y]), ext(z, y, 4)] : [[a.x - a.fy * 4, a.y + a.fx * 4], [a.x + a.fy * 4, a.y - a.fx * 4]]; return 'M' + s.map(p => f2(p[0]) + ' ' + f2(-p[1])).join('L') };
const COURT = (() => { const arc = s => `M-6.6 ${s * 14}V${s * 11}A6.75 6.75 0 0 ${s > 0 ? 1 : 0} 6.6 ${s * 11}V${s * 14}`; return `M-7.5 -14H7.5V14H-7.5ZM-7.5 0H7.5M1.8 0A1.8 1.8 0 1 1 -1.8 0A1.8 1.8 0 1 1 1.8 0M-2.45 -14V-8.2H2.45V-14M-2.45 14V8.2H2.45V14${arc(1)}${arc(-1)}` })();
// where the word stands on the deck: on the main stage, behind a walkway that runs round an area
const stageY = st => st.loop ? (Math.max(...st.deck.map(p => p[1])) + Math.max(...st.loop.map(p => p[1]))) / 2 : (st.deck[0][1] + st.deck[1][1]) / 2;
export function priceArt(show, uid = 'pp') {
  const st = STAGE[show]; let defs = '', g = '', txt = '';
  for (const id of orderOf(show)) {
    const S = SECTIONS[id], poly = moved(id, S.poly), d = dz(poly); if (!isOpen(id, show)) { g += `<path class="shut" d="${d}"/>`; continue }
    const K = Object.keys(S.rows), tier = r => tierOf(id, r, show), back = K.filter(r => tier(r)[1] === '1'), front = K.filter(r => tier(r)[1] === '0'), o = off(id), line = L => L.map(r => rowLine(o ? S.rows[r].map(q => ({ ...q, x: q.x - S.fx * o, y: q.y - S.fy * o })) : S.rows[r])).join('');
    defs += `<clipPath id="${uid}${id}"><path d="${d}"/></clipPath>`;
    g += `<g data-s="${id}" clip-path="url(#${uid}${id})"><path data-t="${tier((back.length ? back : front)[0])}" fill="${TIER[tier((back.length ? back : front)[0])]}" d="${d}"/>${back.length ? `<path data-t="${tier(front[0])}" stroke="${TIER[tier(front[0])]}" stroke-width="2.7" d="${line(front)}"/><path data-t="${tier(back[0])}" stroke="${TIER[tier(back[0])]}" stroke-width=".9" d="${line(back)}"/>` : ''}<path class="rim" d="${d}"/></g>`;
    // a field too small for its number has it beside it, on the free floor in front
    let [x, y] = mid(poly), c = ''; if (isFloor(id)) { const t = isTiny(id) ? 3.15 : 0; c = ` class="fs${t ? ' by' : ''}"`; x += S.fx * t; y += S.fy * t; g += `<path data-s="${id}" class="near" d="${dz(reach(id, t ? 4.6 : 2))}"/>` }
    txt += `<text${c} data-n="${id}" x="${f2(x)}" y="${f2(-y)}" dy=".35em">${id}</text>`;
  }
  st.pens.forEach((o, i) => { const id = standsOf(show)[i]; if (!id) { g += `<path class="side" d="${dz(o)}"/>`; return } const t = tierOf(id, '', show), l = standOf(id, show).label; g += `<g data-s="${id}"><path data-t="${t}" fill="${TIER[t]}" d="${dz(o)}"/></g>`; txt += `<text class="v" data-n="${id}" x="${f2(l[0])}" y="${f2(-l[1])}" dy=".35em">${id}</text>` });
  // the suites between the 200s and the 400s: one field each. A suite is one thing to book, so its field also says when it is gone
  for (const { id, n } of SUITES) { const poly = tile(id), w = suiteState(id, show); if (w === 'closed') { g += `<path class="shut" d="${dz(poly)}"/>`; continue } g += `<g data-s="${id}" class="su ${GONE(w)}"><path data-t="S0" fill="${TIER.S0}" d="${dz(poly)}"/><path class="rim" d="${dz(poly)}"/></g>`; const [x, y] = mid(poly); txt += `<text class="su ${GONE(w)}" data-n="${id}" x="${f2(x)}" y="${f2(-y)}" dy=".35em">${n}</text>` }
  const game = isGame(show); if (!game) for (const l in LEVELS) { const M = ORDER.filter(id => id[0] === l && !isOpen(id, show)).map(id => mid(moved(id, SECTIONS[id].poly))); if (!M.length) continue; const cx = M.reduce((a, p) => a + p[0], 0) / M.length, y = M.map(p => [Math.abs(p[0] - cx), p[1]]).sort((a, b) => a[0] - b[0]).slice(0, 2).reduce((a, p) => a + p[1] / Math.min(2, M.length), 0); txt += `<text class="cl" x="${f2(cx)}" y="${f2(-y)}" dy=".35em">Closed</text>` }
  return `<defs>${defs}</defs><path class="floor" d="M-16.8 -30.6H16.8V30.6H-16.8Z"/>${g}<path class="deck" d="${dz(st.deck)}"/>${game ? `<path class="lines" d="${COURT}"/>` : ''}<path class="sel" d=""/><g class="tx">${txt}<text class="st" x="0" y="${game ? 3.9 : f2(-stageY(st))}" dy=".35em">${game ? 'Court' : 'Stage'}</text></g>`;
}
const GONE = w => w === 'free' || w === 'resale' ? '' : 'gone';
function mid(P) { let a = 0, x = 0, y = 0; P.forEach((p, i) => { const q = P[(i + 1) % P.length], c = p[0] * q[1] - q[0] * p[1]; a += c; x += (p[0] + q[0]) * c; y += (p[1] + q[1]) * c }); return [x / a / 3, y / a / 3] }
export class PricePlan {
  constructor(host, { onPick, onHover }) {
    Object.assign(this, { host, onPick, onHover, pad: { l: 0, r: 0, t: 0, b: 0 }, z: 1, ox: 0, oy: 0 });
    this.svg = el('svg', { class: 'price', 'aria-hidden': 'true' }); this.g = el('g', {}, this.svg); host.append(this.svg);
    const at = e => { const r = this.svg.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }, sec = e => document.elementFromPoint(e.clientX, e.clientY)?.closest?.('[data-s]')?.dataset.s || null, P = new Map(); let d = null;
    const s = this.svg; s.addEventListener('pointerdown', e => { P.set(e.pointerId, at(e)); const c = at(e); d = P.size === 1 ? { c, x: this.ox, y: this.oy, m: 0, s: sec(e) } : { m: 99 }; if (P.size === 2) { const [a, b] = [...P.values()]; d.p = Math.hypot(a[0] - b[0], a[1] - b[1]); d.z = this.z } });
    s.addEventListener('pointermove', e => {
      if (P.has(e.pointerId)) P.set(e.pointerId, at(e)); if (!d) { if (e.pointerType !== 'touch') { const h = sec(e); s.style.cursor = h ? 'pointer' : ''; this.onHover?.(h) } return }
      if (P.size === 2 && d.p) { const [a, b] = [...P.values()]; this.zoom(d.z * Math.hypot(a[0] - b[0], a[1] - b[1]) / d.p, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]); return }
      if (!d.c) return; const c = at(e), x = c[0] - d.c[0], y = c[1] - d.c[1]; d.m = Math.max(d.m, Math.hypot(x, y)); if (d.m > 7 && this.z > 1.01) { if (!s.hasPointerCapture(e.pointerId)) s.setPointerCapture(e.pointerId); this.ox = d.x + x; this.oy = d.y + y; this.draw() } });
    const up = e => { P.delete(e.pointerId); if (d && d.c && d.m <= 7 && e.type === 'pointerup' && d.s) this.onPick(d.s); if (!P.size) d = null; else d = { m: 99 } }; for (const n of ['pointerup', 'pointercancel']) s.addEventListener(n, up); s.addEventListener('pointerleave', e => { if (!P.size) this.onHover?.(null) });
    s.addEventListener('wheel', e => { e.preventDefault(); this.zoom(this.z * Math.exp(-e.deltaY * .0015), at(e)) }, { passive: false });
    this.ro = new ResizeObserver(() => this.draw()); this.ro.observe(host);
  }
  setShow(show) { if (this.show === show) return; this.show = show; this.g.innerHTML = priceArt(show); this.fs = 0; this.z = 1; this.ox = this.oy = 0; this.draw() }
  zoom(z, c) { z = Math.max(1, Math.min(5, z)); c ??= [this.cx, this.cy]; const k = z / this.z; this.ox = (c[0] - this.cx) - ((c[0] - this.cx) - this.ox) * k; this.oy = (c[1] - this.cy) - ((c[1] - this.cy) - this.oy) * k; this.z = z; this.draw(); this.onZoom?.(z) }
  draw() {
    const W = this.host.clientWidth, H = this.host.clientHeight, p = this.pad, w = W - p.l - p.r, h = H - p.t - p.b; if (w < 40 || h < 40) return; const k0 = Math.min(w / 106.3, h / 118.3), k = k0 * this.z; this.cx = p.l + w / 2; this.cy = p.t + h / 2;
    const mx = Math.max(0, 53.1 * k - w / 2 + 20) * (this.z > 1 ? 1 : 0), my = Math.max(0, 59.1 * k - h / 2 + 20) * (this.z > 1 ? 1 : 0); this.ox = Math.max(-mx, Math.min(mx, this.ox)); this.oy = Math.max(-my, Math.min(my, this.oy));
    this.g.setAttribute('transform', `translate(${f1(this.cx + this.ox)} ${f1(this.cy + this.oy)}) scale(${k.toFixed(3)})`); const fs = Math.min(2.35, 17 / k); if (Math.abs(fs - (this.fs || 0)) > .02) { this.fs = fs; this.g.querySelector('.tx')?.setAttribute('font-size', fs.toFixed(2)) } this.g.classList.toggle('far', k < 4.4)
  }
  refresh(mine = () => false) { for (const e of this.g.querySelectorAll('.su')) { const id = e.dataset.s || e.dataset.n, m = mine(id); e.classList.toggle('my', m); e.classList.toggle('gone', !m && !!GONE(suiteState(id, this.show))) } }
  light(t) { this.g.classList.toggle('some', !!t); this.g.querySelectorAll('[data-t]').forEach(e => e.classList.toggle('hi', !!t && t.includes(e.dataset.t))) }
  select(id) { this.g.querySelector('.sel').setAttribute('d', id ? dz(isV(id) ? standOf(id, this.show).poly : isS(id) ? tile(id) : moved(id, SECTIONS[id].poly)) : '') }
}

// ---- plan -----------------------------------------------------------------------------------------------------------
const quad = (q, w = .2, d = .2, h = d) => { const rx = -q.fy, ry = q.fx; return [[-w, -d], [w, -d], [w, h], [-w, h]].map(([a, b]) => f2(q.x + rx * a + q.fx * b) + ' ' + f2(-(q.y + ry * a + q.fy * b))).join('L') };
// people standing, drawn as dots; the same ones every time
const dots = {}; function people(id, show) { if (dots[show + id]) return dots[show + id]; const s = standOf(id, show), P = s.poly, X = P.map(p => p[0]), Y = P.map(p => p[1]); let r = 7 + +id.slice(1); const L = []; const rnd = () => (r = r * 16807 % 2147483647) / 2147483647, inn = (x, y) => P.reduce((o, a, i) => { const b = P[(i + 1) % P.length]; return a[1] > y !== b[1] > y && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0] ? !o : o }, false); rnd();
  for (let x = Math.min(...X) + .35; x < Math.max(...X); x += .7) for (let y = Math.min(...Y) + .35; y < Math.max(...Y); y += .7) { const a = x + (rnd() - .5) * .36, b = y + (rnd() - .5) * .36; if (inn(a, b)) L.push([a, b, rnd()]) } return dots[show + id] = L }
const crowd = (id, show) => people(id, show).map(([a, b]) => `M${f2(a - .17)} ${f2(-b)}a.17 .17 0 1 0 .34 0a.17 .17 0 1 0 -.34 0`).join('');
export class Plan {
  constructor(host, { onSection, onSeat, onSpot, onHover, gsap, reduced }) {
    Object.assign(this, { host, onSection, onSeat, onSpot, onHover, spot: null, gsap, reduced, show: null, sec: null, mine: () => false, pad: { left: 0, right: 0, top: 0, bottom: 0 } });
    this.svg = el('svg', { class: 'plan', 'aria-hidden': 'true' }); host.append(this.svg);
    this.g = el('g', {}, this.svg); this.blocks = el('g', {}, this.g); this.stage = el('g', {}, this.g); this.seats = el('g', {}, this.g); this.near = el('g', {}, this.g); this.txt = el('g', { class: 'plan-t' }, this.svg);
    this.v = { x: 0, y: 0, k: 5, r: 0 }; this.lab = {};
    this.names = el('g', {}, this.txt);
    this.rows = el('g', {}, this.txt); this.stageT = el('text', { class: 'st' }, this.txt); this.stageT.textContent = 'Stage';
    this.svg.addEventListener('pointermove', e => { const h = this.hit(e); if (h?.seat || h?.sec !== this.hot) { this.hot = h?.sec; this.blocks.querySelectorAll('.hot').forEach(x => x.classList.remove('hot')); if (h?.sec && h.sec !== this.sec) this.blocks.querySelector(`[data-s="${h.sec}"]`).classList.add('hot') } this.svg.style.cursor = h && (h.seat ? isFree(h.seat, this.show) || isResale(h.seat, this.show) || this.mine(h.seat) : true) ? 'pointer' : ''; this.onHover?.(h?.seat || null) });
    this.svg.addEventListener('pointerleave', () => this.onHover?.(null));
    this.svg.addEventListener('click', e => { const h = this.hit(e); if (!h) return; if (h.seat) this.onSeat?.(h.seat); else if (h.sec !== this.sec) this.onSection?.(h.sec); else if (h.spot) this.onSpot?.(...h.spot) });
    new ResizeObserver(() => this.fit(true)).observe(host);
  }
  world(px, py) { const { x, y, k, r } = this.v, a = (px - this.cx) / k, b = (py - this.cy) / k, c = Math.cos(-r), s = Math.sin(-r); return [x + a * c - b * s, -(-y + a * s + b * c)] }
  screen(x, y) { const { x: vx, y: vy, k, r } = this.v, a = x - vx, b = -(y - vy), c = Math.cos(r), s = Math.sin(r); return [this.cx + (a * c - b * s) * k, this.cy + (a * s + b * c) * k] }
  hit(e) {
    const R = this.svg.getBoundingClientRect(), [x, y] = this.world(e.clientX - R.left, e.clientY - R.top);
    if (isV(this.sec)) { const P = standOf(this.sec, this.show)?.poly; if (P && e.target.dataset?.s === this.sec) return { sec: this.sec, spot: [x, y] } }
    else if (this.sec && !isS(this.sec)) { let b, m = .42; for (const q of SECTIONS[this.sec].list) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; b = q } } if (b) return { sec: this.sec, seat: b } }
    const s = e.target.dataset?.s || document.elementsFromPoint(e.clientX, e.clientY).find(n => n.dataset?.s && this.svg.contains(n))?.dataset.s;
    return s ? { sec: s } : null;
  }
  setShow(show) {
    this.show = show; if (this.sec && (isV(this.sec) ? !standOf(this.sec, show) : !isOpen(this.sec, show))) this.sec = null; const shape = id => isV(id) ? standOf(id, show).poly : isS(id) ? suiteOf(id).poly : SECTIONS[id].poly;   // the last event may have had an area this one has not
    const st = STAGE[show]; this.ids = [...orderOf(show).filter(id => isOpen(id, show)), ...standsOf(show), ...suitesOf(show)]; this.blocks.innerHTML = ORDER.filter(id => !isOpen(id, show)).map(id => `<path class="shut" d="${dz(SECTIONS[id].poly)}"/>`).join('') + SUITES.filter(s => !isOpen(s.id, show)).map(s => `<path class="shut" d="${dz(suiteOf(s.id).poly)}"/>`).join('') + this.ids.map(id => `<path data-s="${id}" class="blk ${isV(id) ? 'v' : isS(id) ? 'su' : ''}" d="${dz(shape(id))}"/>`).join('');
    this.names.innerHTML = this.ids.map(id => `<text font-size="15">${isS(id) ? id.slice(1) : id}</text>`).join(''); this.lab = Object.fromEntries(this.ids.map((id, i) => [id, this.names.children[i]])); this.stageT.textContent = isGame(show) ? 'Court' : 'Stage';
    this.stage.innerHTML = (standsOf(show).length ? '' : st.pens.map(o => `<path class="pen" d="${dz(o)}"/>`).join('')) + `<path class="deck" d="${dz(st.deck)}"/>`; this.refresh(); this.fit(true);
  }
  refresh() {
    if (!this.show) return; let h = '';
    for (const id of this.ids) { if (isS(id)) { const q = { sec: id, suite: true, n: 1 }, w = suiteState(id, this.show); this.blocks.querySelector(`[data-s="${id}"]`).setAttribute('class', `blk su ${this.mine(q) ? 'my' : w === 'free' || w === 'resale' ? 'fr' : 'tk'}`); this.lab[id].setAttribute('class', this.mine(q) ? 'nm' : ''); continue } if (isV(id)) { h += `<path class="cr" d="${crowd(id, this.show)}"/>`; continue } let a = '', b = '', m = ''; for (const q of SECTIONS[id].list) { const p = 'M' + quad(q) + 'Z'; if (this.mine(q)) m += p; else if (isFree(q, this.show) || isResale(q, this.show)) a += p; else { b += p; if (isPending(q, this.show)) a += 'M' + quad(q, .2, .2, 0) + 'Z' } } h += `<path class="t" d="${b}"/><path class="f" d="${a}"/>${m ? `<path class="m" d="${m}"/>` : ''}` }
    this.seats.innerHTML = h; this.near.innerHTML = ''; this.nums();
  }
  dim(fn) { this.blocks.querySelectorAll('.blk').forEach(p => p.classList.toggle('dim', !fn(p.dataset.s))) }
  target() {
    const W = this.W = this.host.clientWidth, H = this.H = this.host.clientHeight, p = this.pad, w = W - p.left - p.right, h = H - p.top - p.bottom; this.cx = p.left + w / 2; this.cy = p.top + h / 2;
    if (!this.sec) return { x: 0, y: 0, r: 0, k: Math.min(w / 101, h / 114) };
    if (isV(this.sec)) { const P = standOf(this.sec, this.show).poly, X = P.map(p => p[0]), Y = P.map(p => p[1]), a = Math.min(...X), b = Math.max(...X), c = Math.min(...Y), d = Math.max(...Y); return { x: (a + b) / 2, y: (c + d) / 2, r: 0, k: Math.min(w / (b - a + 13), h / (d - c + 11), 60) } }
    if (isS(this.sec)) { const s = suiteOf(this.sec), P = s.poly, x = P.reduce((a, p) => a + p[0], 0) / 4, y = P.reduce((a, p) => a + p[1], 0) / 4, r = Math.PI / 2 - Math.atan2(-s.f[1], s.f[0]); return { x, y, r: Math.atan2(Math.sin(r), Math.cos(r)), k: Math.min(w / (s.w * 3.4), h / 13, 60) } }
    const S = SECTIONS[this.sec]; let r = Math.PI / 2 - Math.atan2(-S.fy, S.fx); r = Math.atan2(Math.sin(r), Math.cos(r));   // turn the section so the floor is at the bottom
    const c = Math.cos(r), s = Math.sin(r); let a = 1e9, b = -1e9, d = 1e9, e = -1e9;
    for (const q of S.list) { const X = q.x * c + q.y * s, Y = q.x * s - q.y * c; a = Math.min(a, X); b = Math.max(b, X); d = Math.min(d, Y); e = Math.max(e, Y) }
    const mx = (a + b) / 2, my = (d + e) / 2; return { x: mx * c + my * s, y: -(-mx * s + my * c), r, k: Math.min(w / (b - a + 2.6), h / (e - d + 2.4), 90) };
  }
  focus(sec, instant) { this.sec = sec; this.near.innerHTML = ''; this.rows.innerHTML = ''; this.svg.classList.toggle('close', !!sec); this.fit(instant); return this.anim }
  fit(instant) {
    if (!this.host.clientWidth) return; const t = this.target(); this.anim?.kill(); const d = t.r - this.v.r; if (Math.abs(d) > Math.PI) t.r -= Math.sign(d) * Math.PI * 2;
    if (instant || this.reduced) { Object.assign(this.v, t); this.draw(); this.nums() }
    else this.anim = this.gsap.to(this.v, { ...t, duration: 1.1, ease: 'power3.inOut', onUpdate: () => this.draw(), onComplete: () => this.nums() });
  }
  draw() {
    const { x, y, k, r } = this.v; this.svg.setAttribute('viewBox', `0 0 ${this.W} ${this.H}`);
    this.g.setAttribute('transform', `translate(${f2(this.cx)} ${f2(this.cy)}) scale(${k.toFixed(4)}) rotate(${(r * 180 / Math.PI).toFixed(3)}) translate(${f2(-x)} ${f2(y)})`);
    const fs = Math.max(9, Math.min(15, k * 1.9));
    for (const id of this.ids || []) { const su = isS(id), c = isV(id) ? standOf(id, this.show).label : su ? mid(suiteOf(id).poly) : [SECTIONS[id].x, SECTIONS[id].y], [a, b] = this.screen(...c), t = this.lab[id]; t.style.transform = `translate(${f1(a)}px,${f1(b + fs * .35)}px) scale(${((this.sec ? 15 : su ? fs * .72 : fs) / 15).toFixed(3)})`; t.style.opacity = su ? k > 7.5 || this.sec ? 1 : 0 : id === this.sec ? 0 : 1 }
    const [a, b] = this.screen(0, isGame(this.show) ? -4 : 24); this.stageT.setAttribute('x', f1(a)); this.stageT.setAttribute('y', f1(b + 5)); this.stageT.style.display = this.sec ? 'none' : ''; this.rows.style.display = 'none';
  }
  nums() {
    this.near.innerHTML = this.rows.innerHTML = ''; if (!this.sec || !this.W) return;
    if (isV(this.sec)) { if (this.spot) this.near.innerHTML = `<circle class="me" cx="${f2(this.spot.x)}" cy="${f2(-this.spot.y)}" r="${f2(11 / this.v.k)}" stroke-width="${f2(3.5 / this.v.k)}"/>`; return }
    if (isS(this.sec)) return; this.rows.style.display = ''; const k = this.v.k, S = SECTIONS[this.sec]; let h = '', sel = '';
    for (const row in S.rows) {
      const R = S.rows[row], ends = R.length > 1 ? [[R[0], R[1]], [R.at(-1), R.at(-2)]] : [[R[0], R[0]]];
      for (const [q, p] of ends) { const [a, b] = this.screen(q.x + (q.x - p.x) * 1.35, q.y + (q.y - p.y) * 1.35); h += `<text class="rl" x="${f1(a)}" y="${f1(b + 4)}">${row}</text>` }
      if (k > 26) for (const q of R) { const [a, b] = this.screen(q.x, q.y), m = this.mine(q), rs = !m && isResale(q, this.show), fr = isFree(q, this.show); h += `<text class="${m ? 'nm' : fr ? 'nf' : 'nt'}" font-size="${f1(Math.min(13, k * .27))}" x="${f1(a)}" y="${f1(b + Math.min(13, k * .27) * .36)}">${m || fr ? q.n : rs || isPending(q, this.show) ? '' : '×'}</text>` }
    }
    this.rows.innerHTML = h; let w = ''; if (k > 26) for (const q of S.list) if (!this.mine(q) && isPending(q, this.show)) w += `<path class="t" d="M${quad(q)}Z"/><path class="ck" d="M${f2(q.x - .115)} ${f2(-q.y)}a.115 .115 0 1 0 .23 0a.115 .115 0 1 0 -.23 0"/><path class="ck" transform="translate(${f2(q.x)} ${f2(-q.y)}) rotate(${(-this.v.r * 180 / Math.PI).toFixed(1)})" d="M0 -.065V0L.05 .025"/>`;
    // on resale: the mark on the seat, upright whichever way the section is turned
    for (const q of S.list) if (!this.mine(q) && isResale(q, this.show)) w += `<path class="rs" transform="translate(${f2(q.x)} ${f2(-q.y)}) rotate(${(-this.v.r * 180 / Math.PI).toFixed(1)})" d="${swap(.135)}"/>`;
    for (const q of S.list) if (this.mine(q)) sel += `<path class="ring" d="M${quad(q, .245, .245)}Z"/>`; this.near.innerHTML = w + sel;
  }
}

// ---- drawn view: a plain perspective of the hall from the exact seat ------------------------------------------------------
export function drawView(cv, q, show, yaw = 0) {
  const W = cv.width, H = cv.height, c = cv.getContext('2d'), st = STAGE[show], sc = st.screen, game = isGame(show), ac = game ? [255, 240, 214] : EVENTS[show].light || [140, 203, 255], E = [q.x, q.y, q.eye ?? q.z + EYE], ty = game ? 0 : 8;
  const ax = (q.yaw !== undefined ? Math.PI / 2 - q.yaw * Math.PI / 180 : Math.atan2(ty - E[1], -E[0])) + yaw, d = Math.hypot(E[0], ty - E[1]), pit = q.stand ? -.12 : Math.atan2(E[2] - 3, d), F = Math.max(W, H * 1.2) * .56, A = [Math.cos(ax), Math.sin(ax)], cp = Math.cos(pit), sp = Math.sin(pit);
  const cam = p => { const x = p[0] - E[0], y = p[1] - E[1], z = p[2] - E[2], a = x * A[0] + y * A[1], r = x * A[1] - y * A[0]; return [r, a * sp + z * cp, a * cp - z * sp] };
  const poly = (P, fill) => { const C = P.map(cam), O = []; C.forEach((a, i) => { const b = C[(i + 1) % C.length]; if (a[2] > .4) O.push(a); if (a[2] > .4 !== b[2] > .4) { const t = (.4 - a[2]) / (b[2] - a[2]); O.push(a.map((v, j) => v + (b[j] - v) * t)) } }); if (O.length < 3) return; c.beginPath(); O.forEach(a => c.lineTo(W / 2 + a[0] / a[2] * F, H * .46 - a[1] / a[2] * F)); c.closePath(); c.fillStyle = fill; c.fill() };
  const dot = (p, r, col) => { const a = cam(p); if (a[2] < 1) return; c.fillStyle = col; const s = Math.max(.5, r / a[2] * F); c.fillRect(W / 2 + a[0] / a[2] * F - s, H * .46 - a[1] / a[2] * F - s, 2 * s, 2 * s) };
  c.fillStyle = '#050507'; c.fillRect(0, 0, W, H);
  const far = s => Math.hypot(s.x - E[0], s.y - E[1]), rgb = (k, a = 1) => `rgba(${ac.map(v => Math.round(v * k)).join()},${a})`;
  poly([[-16.8, 31, 0], [16.8, 31, 0], [16.8, -31, 0], [-16.8, -31, 0]], '#0d0d12');
  const seats = id => { const S = SECTIONS[id]; if (!isOpen(id, show)) return poly(S.outline, '#08080a'); poly(S.outline, id[0] === '2' ? '#241018' : id[0] === '4' ? '#1c0d14' : '#160b10'); const T = taken(id, show); for (const s of S.list) { const near = far(s); if (near < 1.2) continue; dot([s.x, s.y, s.z + .7], .2, T.has(s.row + s.n) ? '#2b2730' : '#8f2537'); if (near > 6 && (s.n * 7 + s.row.charCodeAt(0) * 3) % 4 === 0) !game && dot([s.x, s.y, s.z + 1.7], .05, rgb(1, .9)) } };
  const ids = orderOf(show).slice().sort((a, b) => far(SECTIONS[b]) - far(SECTIONS[a])), stage = () => {
    if (q.stand) for (const id of standsOf(show)) { poly(standOf(id, show).poly.map(a => [...a, .02]), '#0b0b10'); if (id !== q.sec) folk(id) }
    else for (const p of st.pens) { poly(p.map(a => [...a, .05]), '#121219'); const xs = p.map(a => a[0]), ys = p.map(a => a[1]); let s = 7; for (let i = 0; i < 260; i++) { s = s * 16807 % 2147483647; const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * (s / 2147483647); s = s * 16807 % 2147483647; const y = Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * (s / 2147483647); if (Math.hypot(x - E[0], y - E[1]) < 1) continue; dot([x, y, 1.62], .13, '#1d1d26'); if (!game && i % 3 === 0) dot([x, y, 1.95], .05, rgb(1, .8)) } }
    if (game) { poly(st.deck.map(a => [...a, .02]), '#b98a58'); poly([[-2.45, -14, .03], [2.45, -14, .03], [2.45, -8.2, .03], [-2.45, -8.2, .03]], '#8f3040'); poly([[-2.45, 14, .03], [2.45, 14, .03], [2.45, 8.2, .03], [-2.45, 8.2, .03]], '#8f3040'); poly([[-7.5, -.04, .03], [7.5, -.04, .03], [7.5, .04, .03], [-7.5, .04, .03]], '#f4efe6'); for (const s of [-1, 1]) { poly([[-.9, s * 12.8, 2.9], [.9, s * 12.8, 2.9], [.9, s * 12.8, 3.95], [-.9, s * 12.8, 3.95]], '#eef1f5'); dot([0, s * 12.4, 3.05], .2, '#d8572a') } const u = 3.6; for (const [a, b] of [[[-u, -u], [u, -u]], [[u, -u], [u, u]], [[u, u], [-u, u]], [[-u, u], [-u, -u]]]) if ((a[0] + b[0]) * E[0] + (a[1] + b[1]) * E[1] > 0) poly([[...a, sc.bottom], [...b, sc.bottom], [...b, sc.bottom + sc.height], [...a, sc.bottom + sc.height]], '#dfe9f7'); return }
    const h = sc.height, w = (sc.width || 27) / 2, y = sc.center[1], b = sc.bottom, N = q.stand ? 40 : 12;
    const face = ({ center: [x, yy, z], width, height, yaw = 0, round }, fill) => { const a = yaw * Math.PI / 180, n = round ? 48 : 4; poly(Array.from({ length: n }, (_, i) => { const t = (round ? i : i + .5) / n * 2 * Math.PI, k = round ? .5 : Math.SQRT1_2, u = Math.cos(t) * width * k; return [x + u * Math.cos(a), yy + u * Math.sin(a), z + Math.sin(t) * height * k] }), fill) };
    // a hall of rings: the outer ones as bands, the last one as the round screen, and a screen on each side
    if (sc.round) { face(sc, rgb(.7)); for (const r of [...st.rings].reverse()) { const o = r.radius, B = 48, at = (i, R) => { const t = i / B * 2 * Math.PI, z = r.z + Math.sin(t) * R; return [Math.cos(t) * R, r.y, Math.max(st.deck_h, z)] }; for (let i = 0; i < B; i++) poly([at(i, o), at(i + 1, o), at(i + 1, o - .5), at(i, o - .5)], rgb(.9)) } for (const s of st.sides) face(s, rgb(.4)) }
    // tall dark slabs with a lit gap between the two in the middle, over a flight of steps with light on their edges
    else if (st.slabs) { const L = st.slabs, [l, r] = L.slice(L.length / 2 - 1), top = Math.min(l.z[1], r.z[1]); poly([[l.x[1], l.y, l.z[0]], [r.x[0], r.y, r.z[0]], [r.x[0], r.y, top], [l.x[1], l.y, top]], rgb(1)); for (const s of L) poly([[s.x[0], s.y, s.z[0]], [s.x[1], s.y, s.z[0]], [s.x[1], s.y, s.z[1]], [s.x[0], s.y, s.z[1]]], s === l || s === r ? '#39423f' : '#1f2b27') }
    else for (let i = 0; i < N; i++) { const u = i / N * 2 - 1, v = Math.min(1, (i + 1.3) / N * 2 - 1), l = .35 + .6 * (1 - Math.abs(u + 1 / N)); poly([[u * w, y, b], [v * w, y, b], [v * w, y, b + h], [u * w, y, b + h]], rgb(l)) }
    const D = st.deck; D.forEach((a, i) => { const e = D[(i + 1) % D.length]; poly([[...a, 0], [...e, 0], [...e, st.deck_h], [...a, st.deck_h]], '#1a1b22') }); poly(D.map(a => [...a, st.deck_h]), st.steps ? '#1d2322' : rgb(q.stand ? .4 : .62));
    if (st.steps) { const { x, y, z, n, rise, tread } = st.steps; for (let i = n; i--;) { const Y = y + i * tread, t = z + (i + 1) * rise; poly([[-x, Y, z + i * rise], [x, Y, z + i * rise], [x, Y, t], [-x, Y, t]], '#141817'); poly([[-x, Y, t - .07], [x, Y, t - .07], [x, Y, t], [-x, Y, t]], rgb(.8)) } }
    if (q.stand || st.steps) { D.forEach((a, i) => { const e = D[(i + 1) % D.length]; poly([[...a, st.deck_h - .06], [...e, st.deck_h - .06], [...e, st.deck_h], [...a, st.deck_h]], '#eef5ff') }); }
  };
  // among the crowd: heads and shoulders against the light, every third one with a light stick up
  const folk = id => { for (const [x, y, t] of people(id, show).slice().sort((a, b) => Math.hypot(b[0] - E[0], b[1] - E[1]) - Math.hypot(a[0] - E[0], a[1] - E[1]))) {
    const l = Math.hypot(x - E[0], y - E[1]), h = 1.5 + t * .22, a = cam([x, y, h]); if (l < 1.5 || a[2] < .9 || (l < 3.2 && h > 1.6)) continue; const k = F / a[2], X = W / 2 + a[0] * k, Y = H * .46 - a[1] * k, n = Math.round(9 + Math.min(20, l) * .9), i = Math.floor(t * 97);
    c.fillStyle = `rgb(${n},${n + 1},${n + 6})`; c.beginPath(); c.ellipse(X, Y, .105 * k, .135 * k, 0, 0, 7); c.fill(); c.beginPath(); c.roundRect(X - .23 * k, Y + .16 * k, .46 * k, 1.2 * k, .13 * k); c.fill();
    if (i % 3 === 0) { const u = X + (i % 2 ? .3 : -.3) * k, v = Y - .16 * k, w = Math.max(1, .034 * k), z = .2 * k; c.lineCap = 'round'; c.lineWidth = .085 * k; c.strokeStyle = c.fillStyle; c.beginPath(); c.moveTo(X + (u - X) * .8, Y + .3 * k); c.lineTo(u, v); c.stroke(); c.lineWidth = w * 3; c.strokeStyle = rgb(1, .22); c.beginPath(); c.moveTo(u, v); c.lineTo(u, v - z); c.stroke(); c.lineWidth = w; c.strokeStyle = '#f4f9ff'; c.stroke() } } };
  let done = false; for (const id of ids) { if (!done && far(SECTIONS[id]) < Math.hypot(E[0], (game ? 0 : 20) - E[1])) { stage(); done = true } seats(id) } if (!done) stage(); if (q.stand) folk(q.sec);
}
export { same, price, php };
