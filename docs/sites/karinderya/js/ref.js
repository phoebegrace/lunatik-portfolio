// The refrigerator: its place in the kitchen, the swinging door, and the close view with the shelves. Mixed into View.
// The state is G.D.ref (null = shut, or { half: 'drinks' | 'ulam', t }); this file only shows it. Positions come from L.ref (layout.js).
const $ = s => document.querySelector(s);
const el = (tag, cls, p) => { const e = document.createElement(tag); if (cls) e.className = cls; p && p.append(e); return e; };
const box = (e, r) => { e.style.left = r[0] + 'px'; e.style.top = r[1] + 'px'; e.style.width = r[2] + 'px'; e.style.height = r[3] + 'px'; };
const isDrink = k => k.startsWith('drink:') && k !== 'drink:kape';
export const RefView = {
  // ---- the closed ref, the coffee pot and the rice sack beside it: painted once
  refBuild(D) {
    const B = $('#refs'), L = this.L, R = L.ref, k = this.k, a = this.a; B.textContent = ''; $('#refv').textContent = ''; this.rv = null; this.rk = ''; if (!D) { this.rl = null; return; }
    const [x, y, w, h] = R.pic, hh = R.floor - y, pic = (n, cls) => { const e = this.c(w, hh, k, B, cls), c = e.getContext('2d'), im = a.get(n); e.style.left = x + 'px'; e.style.top = y + 'px'; c.imageSmoothingQuality = 'high'; this.mirror(c, e.width); if (im) c.drawImage(im, 0, 0, e.width, h * k); return e; };
    const shut = pic('ref-closed', 'rshut'), open = pic('ref-open', 'ropen'), q = {};
    for (const n of ['drinks', 'ulam']) { // each door as a loose piece that can swing on its hinge
      const [a0, b0, a1, b1] = R.door[n], X = Math.round(x + (L.left ? 1 - a1 : a0) * w), Y = Math.round(y + b0 * h), W = (a1 - a0) * w, H = Math.min((b1 - b0) * h, R.edge - Y), e = this.c(W, H, k, B, 'rdoor'), c = e.getContext('2d'); c.drawImage(shut, (X - x) * k, (Y - y) * k, W * k, H * k, 0, 0, e.width, e.height); box(e, [X, Y, W, H]); e.style.transformOrigin = (L.left ? 0 : 100) + '% 50%'; q[n] = e;
      const g = el('div', 'rglow'); e.before(g); box(g, [X, Y, W, H]); g.style.borderRadius = '4px'; q['g' + n] = g;
    }
    const K = L.ref, rs = K.rowScale; this.cans(B); const e = this.c(140 * L.s, 90 * L.s, k, B), c = e.getContext('2d'), X0 = L.left ? L.x(765) : L.x(625), Y0 = R.floor - 16 * L.s; e.style.left = X0 + 'px'; e.style.top = Y0 + 'px'; c.imageSmoothingQuality = 'high';
    const put = (n, p, st) => { c.save(); c.translate((p[0] - X0) * k, (p[1] - Y0) * k); a.draw(c, n, st, L.s * k, 1, rs); c.restore(); }; if (D.def.drinks.includes('kape')) put(this.g.drinkPic.kape, K.kapeAt, 'full'); put('rice-sack', K.sackAt);
    this.rl = { shut, open, q }; this.refSync(true);
  },
  // ---- the two trash cans on the floor in front of the ref: each in three pictures, lid shut, half and open
  cans(B) {
    const L = this.L, k = this.k, z = L.ref.canScale * L.s; this.bins = {}; for (const b of ['bio', 'non']) {
      const r = L.r['can:' + b], w = r[2] * 1.5, h = r[3] * 1.5, o = this.bins[b] = {}; for (const st of ['shut', 'half', 'open']) { const e = o[st] = this.c(w, h, k, B, 'can'), c = e.getContext('2d'); e.style.left = r[0] + r[2] / 2 - w / 2 + 'px'; e.style.top = r[1] + r[3] - h * .85 + 'px'; e.style.visibility = st === 'shut' ? '' : 'hidden'; c.imageSmoothingQuality = 'high'; c.translate(e.width / 2, h * .85 * k - 7 * z * k); this.a.draw(c, 'can-' + b, st, z * k); }
    }
  },
  lid(b, wait) { // opens for what flies in, swings shut
    const o = this.bins?.[b]; if (!o) return; const set = st => { for (const k in o) o[k].style.visibility = k === st ? '' : 'hidden'; }; clearTimeout(o._t); for (const t of this._lt?.[b] || []) clearTimeout(t);
    (this._lt ||= {})[b] = (this.calm ? [['open', wait], ['shut', wait + 260]] : [['half', wait - 110], ['open', wait - 50], ['half', wait + 130], ['shut', wait + 190], ['half', wait + 270], ['shut', wait + 350]]).map(([st, t]) => setTimeout(set, Math.max(0, t), st));
  },
  binGlow() { this.glow('can:bio', 1600, 'can:non'); }, // one light round both cans
  mirror(c, w) { if (this.L.left) { c.translate(w, 0); c.scale(-1, 1); } },
  // the wall and the floor behind it belong to the still picture
  corner(c, k) { const L = this.L, [x, y, w, h] = L.ref.corner, im = this.a.get('ref-corner'); if (!im) return; c.save(); c.beginPath(); c.rect(0, L.oy * k, L.W * k, (L.ref.floor - L.oy) * k); c.clip(); if (L.left) { c.translate((x * 2 + w) * k, 0); c.scale(-1, 1); } c.drawImage(im, x * k, y * k, w * k, h * k); c.restore(); },

  refSees(key) { const r = this.g.D?.ref; return !!r && (this.L.ref.view.both || (isDrink(key) ? 'drinks' : 'ulam') === r.half); },
  refRect(key) { const s = this.L.ref.slots[key]; return s && this.refSees(key) ? s[this.L.ref.view.both ? 'both' : 'one'] : null; },
  refHas() { const D = this.g.D; return { drinks: this.g.refDrinks(), ulam: [...this.g.mains.filter(m => D.def.mains.includes(m)), 'eggs'] }; },
  refLabel(key) { const [a, b] = key.split(':'), F = this.g.F; if (b === 'eggs') return 'Itlog'; const f = a === 'drink' ? F.drinks[b] : F.mains[b]; return f.ref || f.short || (a === 'drink' ? this.g.T.drinks[b].name : f.label); },
  // one size for every label of the view: the widest pair of neighbours decides
  refPad() { return this.L.wide ? 6 : 3; },
  refFont(vs) {
    const c = this._mf ||= document.createElement('canvas').getContext('2d'), S = this.L.ref.slots, w = {}; c.font = '500 100px Inter,sans-serif'; let f = Math.max(11, Math.min(15, 11 * vs));
    for (const key in S) { const [a, b] = key.split(':'); if (a === 'drink' ? !this.g.F.drinks[b] : b !== 'eggs' && !this.g.F.mains[b]) continue; (w[S[key].row] ||= []).push(c.measureText(this.refLabel(key)).width / 100); }
    for (const r in w) f = Math.min(f, (120 * vs - 2 - 4 * this.refPad()) / (w[r][0] + (w[r][1] || 0))); return Math.floor(f * 10) / 10;
  },

  refSync(force) { // called on every picture: does something only when the state has changed
    const D = this.g.D, r = D?.ref, key = r ? r.half : ''; if (!force && key === this.rk) return; const was = this.rk; this.rk = key; if (!this.rl) { if (!r) { $('#refv').textContent = ''; this.rv = null; } return; }
    const { q, open } = this.rl, calm = this.calm, both = this.L.ref.view.both;
    for (const n of ['drinks', 'ulam']) { q[n].classList.toggle('on', key === n); q['g' + n].classList.toggle('on', key === n && n === 'ulam'); } open.classList.toggle('on', key === 'drinks');
    if (!key) { const v = this.rv; this.rv = null; if (v) { if (v.contains(document.activeElement)) this.refFocus = '#buttons [data-k="' + (was === 'ulam' ? 'ulam' : 'ref') + '"]'; v.classList.add('shut'); setTimeout(() => v.remove(), calm || force ? 0 : 170); } if (this.refFocus) { document.querySelector(this.refFocus)?.focus({ preventScroll: true }); this.refFocus = null; } if (v) this.fitAll(); return; }
    if (this.rv && both && was && !force) return; // everything is in sight already
    $('#refv').textContent = ''; this.rv = this.refInside(key); if (was && !force) this.rv.classList.add('turned'); if (this.byKey) (D.lit && this.rv.querySelector(`[data-k="${D.lit}"]`) || this.rv.querySelector('button'))?.focus({ preventScroll: true }); if (!force) this.fitAll();
  },
  // ---- the close view
  refInside(half) {
    const L = this.L, V = L.ref.view, a = this.a, vs = V.s, k = this.k, both = V.both, off = !both && half === 'ulam' ? V.low : 0, vis = Math.min(L.H - V.y, (both ? 650 : off ? 332 : 344) * vs), W = Math.min(190 * vs, L.left ? V.x + V.w : L.W - V.x);
    const X = L.left ? V.x + V.w - W : V.x, top = el('div', 'rv', $('#refv')), v = el('div', 'rin', top); box(v, [X, V.y, W, vis]); v.style.transformOrigin = `${L.left ? 20 : 80}% ${half === 'ulam' ? 20 : 45}%`; v.style.borderRadius = L.left ? `0 ${9 * vs}px ${9 * vs}px 0` : `${9 * vs}px 0 0 ${9 * vs}px`; if (V.y + vis < L.H - 2) v.style.borderRadius = L.left ? `0 ${9 * vs}px ${9 * vs}px 0` : `${9 * vs}px 0 0 ${9 * vs}px`; v.dataset.inside = half;
    const e = this.c(W, vis, k, v, 'rpic'), c = e.getContext('2d'), u = vs * k; c.imageSmoothingQuality = 'high'; c.save(); if (L.left) { c.translate(e.width, 0); c.scale(-1, 1); } const im = a.get('ref-inside'); if (im) c.drawImage(im, 0, -off * u, 190 * u, 650 * u); c.restore();
    const has = this.refHas(), keys = [...(both || half === 'drinks' ? has.drinks.map(d => 'drink:' + d) : []), ...(both || half === 'ulam' ? has.ulam.map(m => 'tub:' + m) : [])], fs = this.refFont(vs), rows = [];
    for (const key of keys) {
      const q = this.refRect(key), b = key.split(':')[1]; if (!q) continue; const cx = q[0] + q[2] / 2 - X, foot = q[1] + q[3] - 6 * vs - V.y; rows.push([key, q, cx]);
      c.save(); if (key.startsWith('drink:')) { const p = a.p[this.g.drinkPic[b]], bottle = this.g.T.drinks[b].kind === 'bottle', sc = bottle ? 1 : .97; c.translate((cx + vs) * k, (foot - (bottle ? 31 : 26) * vs) * k); a.draw(c, p.name, 'full', u, 1, sc); this.cold(c, p, u * sc); }
      else { c.translate(cx * k, (foot - 2 * vs) * k); const n = b === 'eggs' ? 'eggs-tray' : 'bin-' + b, l = this.stockLook(b, n); a.draw(c, l !== 'empty' ? n : b === 'eggs' ? 'eggs-none' : 'bin-empty', l === 'empty' ? null : l, u); } c.restore();
    }
    for (const n of ['m1', 'm2']) { const m = el('div', 'mist ' + n, v), mi = a.get('ref-mist'); box(m, [-4 * vs, vis - 62 * vs, 200 * vs, 64 * vs]); if (!mi) continue; const z = this.c(200 * vs, 64 * vs, Math.min(k, 2), m); z.getContext('2d').drawImage(mi, 0, 0, z.width, z.height); }
    for (const [key, q, cx] of rows) {
      const t = el('div', 'lab rl', v); t.textContent = this.refLabel(key); t.style.cssText = `padding:${this.L.wide ? 1 : 0}px ${this.refPad()}px;left:${cx}px;top:${q[1] + q[3] - V.y - (key[0] === 'd' ? 4 : 6.5) * vs}px;font-size:${fs}px;line-height:${Math.round(fs + 5)}px`;
      const D = this.g.D, n = key[0] === 't' && !D.free ? D.box[key === 'tub:eggs' ? 'egg' : key.slice(4)] || 0 : null; if (n !== null) { const g = el('div', 'num', v); g.textContent = n; g.style.left = cx + 15 * vs + 'px'; g.style.top = q[1] - V.y + (q[3] - 47 * vs) + 'px'; if (!n) t.style.opacity = .6; }
      const b = el('button', '', v); b.type = 'button'; b.dataset.k = key; b.setAttribute('aria-label', key[0] === 'd' ? this.g.T.drinks[key.slice(6)].name : this.refLabel(key) + (n === null ? '' : `, ${n} left`)); box(b, [q[0] - X, q[1] - V.y, q[2], q[3]]);
    }
    const lab = [...v.querySelectorAll('.rl')]; for (const t of lab) for (const o of lab) if (t.style.top === o.style.top && t.offsetLeft < o.offsetLeft && o.offsetLeft - t.offsetLeft < (t.offsetWidth + o.offsetWidth) / 2 + 1) { const fit = Math.max(0, 2 + t.offsetWidth / 2 - t.offsetLeft + 2.5 * vs); t.style.marginLeft = fit - 2.5 * vs + 'px'; o.style.marginLeft = fit + 2.5 * vs + 'px'; } // long neighbours step apart a little
    el('div', 'rlight', v);
    if (!both) { const s = el('button', 'rsw', top); s.type = 'button'; s.dataset.k = 'ref:switch'; s.setAttribute('aria-label', half === 'ulam' ? 'Show the drinks' : 'Show the raw ulam'); s.classList.toggle('up', half === 'ulam'); box(s, V.sw); top._sw = s; }
    return top;
  },
  // full = enough to fill the tray one and a half times again
  stockLook(id, pic) { const D = this.g.D, f = id === 'eggs' ? 'egg' : id; if (D.free || !(f in D.box)) return 'full'; const q = D.box[f] / (D.cap[f] * 1.5), v = this.g.X.level; return D.box[f] <= 0 ? 'empty' : q > v.half_at ? 'full' : q > v.few_at || !this.a.p[pic].states.few ? 'half' : 'few'; },
  cold(c, p, u) { const n = p.name.startsWith('bottle') ? 'cold-bottle' : p.name.startsWith('glass') ? 'cold-glass' : '', im = n && this.a.get(n); if (im) c.drawImage(im, -p.anchor[0] * p.units[0] * u, -p.anchor[1] * p.units[1] * u, p.units[0] * u, p.units[1] * u); },
  // the small button between the two halves never lies on a slip or on a customer's replies
  refSwitch() {
    const s = this.rv?._sw; if (!s) return; const L = this.L, V = L.ref.view, used = [...L.slips.filter((_, i) => this.g.D.cust.some(c => c.place === i))]; for (const e of (this.askEl || new Map()).values()) if (!e.classList.contains('hid')) used.push([e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]); for (const e of this.saysEl.values()) used.push([e.offsetLeft, e.offsetTop, e.offsetWidth, e.offsetHeight]);
    const hit = (a, b) => Math.min(a[0] + a[2], b[0] + b[2]) - Math.max(a[0], b[0]) > 1 && Math.min(a[1] + a[3], b[1] + b[3]) - Math.max(a[1], b[1]) > 1, r = [V.sw, V.sw2].find(r => !used.some(q => hit(r, q))); s.hidden = !r; if (r) box(s, r);
  },
  // a soft light on a tray, for a moment
  aboveName(key, r) { const q = key.startsWith('can:') && this.labEl?.[key] && ['can:bio', 'can:non'].map(k => this.labEl[k].offsetTop); return q ? [r[0], r[1], r[2], Math.min(...q) + this.L.oy - r[1] - 5] : r; }, // the light round a can leaves both names free
  glow(key, ms = 900, and) { let r = this.rect(key); if (!r) return; r = this.aboveName(key, r); const q = and && this.rect(and); if (q) { const x = Math.min(r[0], q[0]); r = [x, r[1], Math.max(r[0] + r[2], q[0] + q[2]) - x, r[3]]; } { const x = Math.max(r[0], 5), y = Math.min(r[0] + r[2], this.L.W - 5); r = [x, r[1], y - x, r[3]]; } const e = el('div', 'glow', $('#fx')); box(e, r); setTimeout(() => e.remove(), ms); }
};
export { isDrink };
