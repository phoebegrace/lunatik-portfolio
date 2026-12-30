// The numbered plan (whole bowl and one section close up), the small map, and the drawn view used when 3D is not available.
import { SECTIONS, ORDER, STAGE, EYE, isFree, taken, same, price, php } from './model.js?v=1';
const NS = 'http://www.w3.org/2000/svg';
export const el = (n, a = {}, p) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); p?.append(e); return e };
const f1 = v => v.toFixed(1), f2 = v => v.toFixed(2);

// ---- small map ----------------------------------------------------------------------------------------------------
export function mini(w, show, { lit, seat, cone } = {}) {
  const h = w * 1.03, k = Math.min(w / 99, h / 111), X = x => f1(w / 2 + x * k), Y = y => f1(h / 2 - y * k), pp = o => 'M' + o.map(p => X(p[0]) + ' ' + Y(p[1])).join('L') + 'Z';
  let g = ''; const op = { 2: .26, 4: .17, 5: .11 }, st = STAGE[show];
  for (const id of ORDER) g += `<path data-s="${id}" d="${pp(SECTIONS[id].poly)}" ${id === lit ? 'class="on"' : `fill="#fff" fill-opacity="${op[id[0]]}"`}/>`;
  for (const o of st.pens) g += `<path d="${pp(o)}" fill="#fff" fill-opacity=".08"/>`;
  g += `<path d="${pp(st.deck)}" fill="#fff" fill-opacity=".85"/>`;
  if (seat) {
    if (cone) {
      const a = Math.atan2(8 - seat.y, -seat.x), R = 44, t = .72, P = u => X(seat.x + R * Math.cos(a + u)) + ' ' + Y(seat.y + R * Math.sin(a + u));
      g += `<path class="cone" d="M${X(seat.x)} ${Y(seat.y)}L${P(t)}A${f1(R * k)} ${f1(R * k)} 0 0 1 ${P(-t)}Z"/>`;
    }
    g += `<circle cx="${X(seat.x)}" cy="${Y(seat.y)}" r="4.4" fill="#fff" stroke="#0b0c10" stroke-width="1.6"/>`;
  }
  return `<svg class="mini" viewBox="0 0 ${w} ${f1(h)}" width="${w}" height="${f1(h)}" aria-hidden="true">${g}</svg>`;
}

// ---- plan -----------------------------------------------------------------------------------------------------------
const quad = (q, w = .2, d = .2) => { const rx = -q.fy, ry = q.fx; return [[-w, -d], [w, -d], [w, d], [-w, d]].map(([a, b]) => f2(q.x + rx * a + q.fx * b) + ' ' + f2(-(q.y + ry * a + q.fy * b))).join('L') };
export class Plan {
  constructor(host, { onSection, onSeat, onHover, gsap, reduced }) {
    Object.assign(this, { host, onSection, onSeat, onHover, gsap, reduced, show: null, sec: null, mine: () => false, pad: { left: 0, right: 0, top: 0, bottom: 0 } });
    this.svg = el('svg', { class: 'plan', 'aria-hidden': 'true' }); host.append(this.svg);
    this.g = el('g', {}, this.svg); this.blocks = el('g', {}, this.g); this.stage = el('g', {}, this.g); this.seats = el('g', {}, this.g); this.near = el('g', {}, this.g); this.txt = el('g', { class: 'plan-t' }, this.svg);
    this.v = { x: 0, y: 0, k: 5, r: 0 }; this.lab = {};
    for (const id of ORDER) { el('path', { d: 'M' + SECTIONS[id].poly.map(p => f2(p[0]) + ' ' + f2(-p[1])).join('L') + 'Z', 'data-s': id, class: 'blk' }, this.blocks); const t = el('text', {}, this.txt); t.textContent = id; this.lab[id] = t }
    this.rows = el('g', {}, this.txt); this.stageT = el('text', { class: 'st' }, this.txt); this.stageT.textContent = 'Stage';
    this.svg.addEventListener('pointermove', e => { const h = this.hit(e); if (h?.seat || h?.sec !== this.hot) { this.hot = h?.sec; this.blocks.querySelectorAll('.hot').forEach(x => x.classList.remove('hot')); if (h?.sec && h.sec !== this.sec) this.blocks.querySelector(`[data-s="${h.sec}"]`).classList.add('hot') } this.svg.style.cursor = h && (h.seat ? isFree(h.seat, this.show) || this.mine(h.seat) : true) ? 'pointer' : ''; this.onHover?.(h?.seat || null) });
    this.svg.addEventListener('pointerleave', () => this.onHover?.(null));
    this.svg.addEventListener('click', e => { const h = this.hit(e); if (!h) return; if (h.seat) this.onSeat?.(h.seat); else if (h.sec !== this.sec) this.onSection?.(h.sec) });
    new ResizeObserver(() => this.fit(true)).observe(host);
  }
  world(px, py) { const { x, y, k, r } = this.v, a = (px - this.cx) / k, b = (py - this.cy) / k, c = Math.cos(-r), s = Math.sin(-r); return [x + a * c - b * s, -(-y + a * s + b * c)] }
  screen(x, y) { const { x: vx, y: vy, k, r } = this.v, a = x - vx, b = -(y - vy), c = Math.cos(r), s = Math.sin(r); return [this.cx + (a * c - b * s) * k, this.cy + (a * s + b * c) * k] }
  hit(e) {
    const R = this.svg.getBoundingClientRect(), [x, y] = this.world(e.clientX - R.left, e.clientY - R.top);
    if (this.sec) { let b, m = .42; for (const q of SECTIONS[this.sec].list) { const d = Math.hypot(q.x - x, q.y - y); if (d < m) { m = d; b = q } } if (b) return { sec: this.sec, seat: b } }
    const s = e.target.dataset?.s || document.elementsFromPoint(e.clientX, e.clientY).find(n => n.dataset?.s && this.svg.contains(n))?.dataset.s;
    return s ? { sec: s } : null;
  }
  setShow(show) {
    this.show = show; const st = STAGE[show], d = o => 'M' + o.map(p => f2(p[0]) + ' ' + f2(-p[1])).join('L') + 'Z';
    this.stage.innerHTML = st.pens.map(o => `<path class="pen" d="${d(o)}"/>`).join('') + `<path class="deck" d="${d(st.deck)}"/>`; this.refresh();
  }
  refresh() {
    if (!this.show) return; let h = '';
    for (const id of ORDER) { let a = '', b = '', m = ''; for (const q of SECTIONS[id].list) { const p = 'M' + quad(q) + 'Z'; if (this.mine(q)) m += p; else if (isFree(q, this.show)) a += p; else b += p } h += `<path class="t" d="${b}"/><path class="f" d="${a}"/>${m ? `<path class="m" d="${m}"/>` : ''}` }
    this.seats.innerHTML = h; this.near.innerHTML = ''; this.nums();
  }
  dim(fn) { this.blocks.querySelectorAll('.blk').forEach(p => p.classList.toggle('dim', !fn(p.dataset.s))) }
  target() {
    const W = this.W = this.host.clientWidth, H = this.H = this.host.clientHeight, p = this.pad, w = W - p.left - p.right, h = H - p.top - p.bottom; this.cx = p.left + w / 2; this.cy = p.top + h / 2;
    if (!this.sec) return { x: 0, y: 0, r: 0, k: Math.min(w / 101, h / 114) };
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
    for (const id of ORDER) { const S = SECTIONS[id], [a, b] = this.screen(S.x, S.y), t = this.lab[id]; t.setAttribute('x', f1(a)); t.setAttribute('y', f1(b + fs * .35)); t.setAttribute('font-size', f1(this.sec ? 15 : fs)); t.style.display = id === this.sec ? 'none' : '' }
    const [a, b] = this.screen(0, 24); this.stageT.setAttribute('x', f1(a)); this.stageT.setAttribute('y', f1(b + 5)); this.stageT.style.display = this.sec ? 'none' : ''; this.rows.style.display = 'none';
  }
  nums() {
    this.near.innerHTML = this.rows.innerHTML = ''; if (!this.sec || !this.W) return; this.rows.style.display = ''; const k = this.v.k, S = SECTIONS[this.sec]; let h = '', sel = '';
    for (const row in S.rows) {
      const R = S.rows[row], ends = R.length > 1 ? [[R[0], R[1]], [R.at(-1), R.at(-2)]] : [[R[0], R[0]]];
      for (const [q, p] of ends) { const [a, b] = this.screen(q.x + (q.x - p.x) * 1.35, q.y + (q.y - p.y) * 1.35); h += `<text class="rl" x="${f1(a)}" y="${f1(b + 4)}">${row}</text>` }
      if (k > 26) for (const q of R) { const [a, b] = this.screen(q.x, q.y), m = this.mine(q), fr = isFree(q, this.show); h += `<text class="${m ? 'nm' : fr ? 'nf' : 'nt'}" font-size="${f1(Math.min(13, k * .27))}" x="${f1(a)}" y="${f1(b + Math.min(13, k * .27) * .36)}">${m || fr ? q.n : '×'}</text>` }
    }
    this.rows.innerHTML = h;
    for (const q of S.list) if (this.mine(q)) sel += `<path class="ring" d="M${quad(q, .245, .245)}Z"/>`; this.near.innerHTML = sel;
  }
}

// ---- drawn view: a plain perspective of the hall from the exact seat ------------------------------------------------------
export function drawView(cv, q, show, yaw = 0) {
  const W = cv.width, H = cv.height, c = cv.getContext('2d'), st = STAGE[show], sc = st.screen, ac = show === 'rosewire' ? [255, 77, 151] : [140, 203, 255], E = [q.x, q.y, q.z + EYE];
  const ax = Math.atan2(8 - E[1], -E[0]) + yaw, d = Math.hypot(E[0], 8 - E[1]), pit = Math.atan2(E[2] - 3, d), F = Math.max(W, H * 1.2) * .56, A = [Math.cos(ax), Math.sin(ax)], cp = Math.cos(pit), sp = Math.sin(pit);
  const cam = p => { const x = p[0] - E[0], y = p[1] - E[1], z = p[2] - E[2], a = x * A[0] + y * A[1], r = x * A[1] - y * A[0]; return [r, a * sp + z * cp, a * cp - z * sp] };
  const poly = (P, fill) => { const C = P.map(cam), O = []; C.forEach((a, i) => { const b = C[(i + 1) % C.length]; if (a[2] > .4) O.push(a); if (a[2] > .4 !== b[2] > .4) { const t = (.4 - a[2]) / (b[2] - a[2]); O.push(a.map((v, j) => v + (b[j] - v) * t)) } }); if (O.length < 3) return; c.beginPath(); O.forEach(a => c.lineTo(W / 2 + a[0] / a[2] * F, H * .46 - a[1] / a[2] * F)); c.closePath(); c.fillStyle = fill; c.fill() };
  const dot = (p, r, col) => { const a = cam(p); if (a[2] < 1) return; c.fillStyle = col; const s = Math.max(.5, r / a[2] * F); c.fillRect(W / 2 + a[0] / a[2] * F - s, H * .46 - a[1] / a[2] * F - s, 2 * s, 2 * s) };
  c.fillStyle = '#050507'; c.fillRect(0, 0, W, H);
  const far = s => Math.hypot(s.x - E[0], s.y - E[1]), rgb = (k, a = 1) => `rgba(${ac.map(v => Math.round(v * k)).join()},${a})`;
  poly([[-16.8, 31, 0], [16.8, 31, 0], [16.8, -31, 0], [-16.8, -31, 0]], '#0d0d12');
  const seats = id => { const S = SECTIONS[id]; poly(S.outline, id[0] === '2' ? '#241018' : id[0] === '4' ? '#1c0d14' : '#160b10'); const T = taken(id, show); for (const s of S.list) { const near = far(s); if (near < 1.2) continue; dot([s.x, s.y, s.z + .7], .2, T.has(s.row + s.n) ? '#2b2730' : '#8f2537'); if (near > 6 && (s.n * 7 + s.row.charCodeAt(0) * 3) % 4 === 0) dot([s.x, s.y, s.z + 1.7], .05, rgb(1, .9)) } };
  const ids = ORDER.slice().sort((a, b) => far(SECTIONS[b]) - far(SECTIONS[a])), stage = () => {
    for (const p of st.pens) { poly(p.map(a => [...a, .05]), '#121219'); const xs = p.map(a => a[0]), ys = p.map(a => a[1]); let s = 7; for (let i = 0; i < 260; i++) { s = s * 16807 % 2147483647; const x = Math.min(...xs) + (Math.max(...xs) - Math.min(...xs)) * (s / 2147483647); s = s * 16807 % 2147483647; dot([x, Math.min(...ys) + (Math.max(...ys) - Math.min(...ys)) * (s / 2147483647), 1.75], .05, rgb(1, .8)) } }
    const h = sc.height, w = (sc.width || 27) / 2, y = sc.center[1], b = sc.bottom, N = 12;
    for (let i = 0; i < N; i++) { const u = i / N * 2 - 1, v = (i + 1) / N * 2 - 1, l = .35 + .6 * (1 - Math.abs(u + 1 / N)); poly([[u * w, y, b], [v * w, y, b], [v * w, y, b + h], [u * w, y, b + h]], rgb(l)) }
    const D = st.deck; D.forEach((a, i) => { const e = D[(i + 1) % D.length]; poly([[...a, 0], [...e, 0], [...e, st.deck_h], [...a, st.deck_h]], '#1a1b22') }); poly(D.map(a => [...a, st.deck_h]), rgb(.62));
  };
  let done = false; for (const id of ids) { if (!done && far(SECTIONS[id]) < Math.hypot(E[0], 20 - E[1])) { stage(); done = true } seats(id) } if (!done) stage();
}
export { same, price, php };
