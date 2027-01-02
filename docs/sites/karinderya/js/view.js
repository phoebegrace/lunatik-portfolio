// Draws the state. The still kitchen is painted once; every pan, plate and person is its own small layer, so only what
// changes is painted again and the phone's compositor does the moving.
import { bubble, steamPic, mainStops, eggStops } from './art.js';
import { clamp } from './game.js';
import { RefView, isDrink } from './ref.js';
import { trayOf } from './stock.js';
const $ = s => document.querySelector(s);
const el = (tag, cls, p) => { const e = document.createElement(tag); if (cls) e.className = cls; p && p.append(e); return e; };
const box = (e, r) => { e.style.left = r[0] + 'px'; e.style.top = r[1] + 'px'; e.style.width = r[2] + 'px'; e.style.height = r[3] + 'px'; };
const ease = t => t * t * (3 - 2 * t);
const WASTE = { shells: 'Egg shells', tira: 'Leftovers', bottle: 'Empty bottle', cup: 'Plastic cup and straw', wrap: 'Plastic bag' };
export const PANS = { kawaliA: 'kawali-black', kawaliB: 'kawali-alu', egg_pan: 'pan-egg', burner3: 'pan-rice' };

export class View {
  constructor(art, game) { this.a = art; this.g = game; this.bub = bubble(); this.pans = {}; this.plates = {}; this.people = new Map(); this.slipEl = new Map(); this.saysEl = new Map(); this.calm = false; this.ringT = null; this.scene = {}; for (const s of art.ix.scene || []) if (s.slot) this.scene[s.slot] = s; this.slots = art.ix.food_slots || {}; this.white = null; }
  c(w, h, k, parent, cls) { const e = el('canvas', cls, parent); e.width = Math.max(1, Math.round(w * k)); e.height = Math.max(1, Math.round(h * k)); e.style.width = w + 'px'; e.style.height = h + 'px'; return e; }
  at(slot) { const s = this.scene[slot]; return [this.L.x(s.x), this.L.y(s.y)]; }

  // ------------------------------------------------ all still parts, after a change of size, day or shop
  build(L) {
    this.L = L; const { W, H, s } = L, D = this.g.D, a = this.a; this.k = Math.min(window.devicePixelRatio || 1, 3, Math.sqrt(6.2e6 / (W * H))); const k = this.k;
    document.body.classList.toggle('wide', L.wide); document.body.classList.toggle('calm', this.calm);
    const bg = $('#bg'); bg.width = Math.round(W * k); bg.height = Math.round(H * k); bg.style.width = W + 'px'; bg.style.height = H + 'px';
    const c = bg.getContext('2d', { alpha: false }); c.imageSmoothingQuality = 'high'; const u = s * k, P = (slot, n, st, sc) => { const q = this.scene[slot]; if (!q) return; c.save(); c.translate(L.x(q.x) * k, L.y(q.y) * k); a.draw(c, n, st, u, 1, sc); c.restore(); };
    c.fillStyle = '#8d8c87'; c.fillRect(0, 0, bg.width, bg.height);
    // table: the picture is mirrored for the left-hand layout, and its lower edge is continued if the screen is higher
    const im = a.get('bg-kitchen'), bw = 880 * u, bh = 300 * u, cx = L.x(375) * k, cy = L.y(132.5) * k;
    for (let i = -2; i <= 2; i++) { if (cx + (i + .5) * bw < 0 || cx + (i - .5) * bw > bg.width) continue; c.save(); c.translate(cx + i * bw, cy); c.scale((i % 2 ? -1 : 1) * (L.left ? -1 : 1), 1); if (i) this.cloth(c, im, bw, bh); else c.drawImage(im, -bw / 2, -bh / 2, bw, bh); c.restore(); }
    const low = cy + bh / 2; if (low < bg.height) { c.save(); c.translate(0, low * 2 - 2); c.scale(1, -1); c.drawImage(bg, 0, low - (bg.height - low) - 2, bg.width, bg.height - low + 2, 0, low - (bg.height - low) - 2, bg.width, bg.height - low + 2); c.restore(); }
    c.fillStyle = 'rgba(0,0,0,.06)'; c.fillRect(0, L.oy * k, bg.width, bg.height);
    this.keys = {}; this.sideMap(D);
    if (D) { if (this.keys.warmer) P('warmer', 'tray-empty'); } else { P('raw1', 'tray-rice'); P('raw2', 'tray-egg'); }
    P('pipino', 'tub-pipino'); if (a.p['tub-atchara']) P('atchara', 'tub-atchara');
    if (D) this.corner(c, k);
    this.askEl?.clear(); $('#asks').textContent = ''; $('#says').textContent = ''; this.saysEl.clear(); this.strip(c, k); this.table(D); this.refBuild(D); this.labels(D); this.buttons(D); this.hud(); this.syncPeople(true); this.syncSlips(true);
  }
  cloth(c, im, w, h) { c.drawImage(im, 0, 0, im.width * .2, im.height, -w / 2, -h / 2, w * .2 + 1, h); c.drawImage(im, 0, 0, im.width * .2, im.height, -w / 2 + w * .2, -h / 2, w * .8, h); }
  sideMap(D) { const K = this.keys; K.rice = 'raw1'; K.eggs = 'raw2'; if (!D) return; D.def.mains.forEach((m, i) => K['raw:' + m] = 'raw' + (i + 3)); K['drink:kape'] = 'kape'; if (this.g.S.owned.includes('bandeha')) K.warmer = 'warmer'; }
  strip(c, k) {
    const L = this.L, a = this.a, W = L.W, [, cy, , ch] = L.counter, sh = cy + 6;
    c.save(); c.beginPath(); c.rect(0, 0, W * k, L.oy * k); c.clip();
    const sn = W / sh > 5 ? 'street-phone' : 'street-wide', im = a.get(sn) || a.get('street-wide') || a.get('street-phone'); { const q = Math.max(W / im.width, sh / im.height), w = im.width * q, h = im.height * q; c.drawImage(im, (W - w) / 2 * k, (sh - h) * k, w * k, h * k); }
    const ppc = L.cust[0][3] / 70, ct = a.get('counter'), w = Math.max(W, 260 * ppc) * 1.02, h = (ch + 2) * 1.1, bot = cy + ch + 1; c.drawImage(ct, (W - w) / 2 * k, (bot - h) * k, w * k, h * k);
    const es = a.get('estante'); if (es) { const eh = L.wide ? Math.min(158, L.oy * .41) : 70 * ppc * .55, ew = eh * es.width / es.height, x0 = L.wide ? L.side + 82 : Math.max(20, L.side - 25), ex = L.left ? W - x0 : x0; if (L.wide || L.side > 40) { c.shadowColor = 'rgba(25,15,10,.45)'; c.shadowBlur = 6 * k; c.shadowOffsetX = 3 * k; c.shadowOffsetY = 2 * k; c.drawImage(es, (ex - ew / 2) * k, (bot - eh - h * .3) * k, ew * k, eh * k); c.shadowColor = 'transparent'; } }
    c.restore();
    const g = c.createLinearGradient(0, L.oy * k, 0, (L.oy + 13 * L.s) * k); g.addColorStop(0, 'rgba(25,15,10,.42)'); g.addColorStop(1, 'rgba(25,15,10,0)'); c.fillStyle = g; c.fillRect(0, L.oy * k, W * k, 13 * L.s * k);
    // the awning always hides the upper edge of the people
    const t = $('#tarp'), th = Math.max(L.tarp, 14) * (L.wide ? 3.9 : 1.25), ti = a.get('tarp'); t.width = Math.round(W * k); t.height = Math.round((th + 10) * k); t.style.width = W + 'px'; t.style.height = th + 10 + 'px'; const d = t.getContext('2d'); d.shadowColor = 'rgba(25,15,10,.4)'; d.shadowBlur = 8 * k; d.shadowOffsetY = 4 * k; const tw = Math.max(W * 1.02, L.wide ? 0 : 0); d.drawImage(ti, (W - tw) / 2 * k, (-1 - th * .055) * k, tw * k, th * k);
  }
  // pans and plates as own layers
  table(D) {
    const L = this.L, T = $('#table'), s = L.s, k = this.k; T.textContent = ''; $('#steams').textContent = ''; this.strips = []; T.style.cssText = `top:${L.oy}px;height:${L.H - L.oy}px`; this.pans = {}; this.plates = {}; if (!D) return; this.trayLayer(D);
    const put = (slot, w, h, cls) => { const [x, y] = this.at(slot), e = this.c(w * s, h * s, k, T, cls); e.style.left = x - w * s / 2 + 'px'; e.style.top = y - L.oy - h * s / 2 + 'px'; return e; };
    for (const p of D.pans) {
      const big = p.kind === 'k', q = this.scene[p.id], sl = this.slots[p.id], name = PANS[p.id], v = this.pans[p.id] = { big, shake: -9, hop: -9, sl, foam: null, foamKey: '', parts: {}, flameOn: -1, dyn: [] };
      const fl = big ? 'flame-big' : 'flame-small', fu = this.a.p[fl].units, fs = this.scene[p.id + '_flame'] || (this.a.ix.scene || []).find(z => z.p === fl && z.slot === p.id) || { x: q.x, y: q.y + (big ? 31 : 20) };
      v.flame = this.c(fu[0] * s, fu[1] * s, Math.min(k, 2), T); v.flame.style.left = L.x(fs.x) - fu[0] * s / 2 + 'px'; v.flame.style.top = (fs.y - fu[1] / 2) * s + 'px'; v.fl = fl;
      const pu = this.a.p[name].units, m = [pu[0] * 1.14, pu[1] * 1.16], pe = put(p.id, ...m), c = pe.getContext('2d'); c.imageSmoothingQuality = 'high'; c.translate(pe.width / 2, pe.height / 2); this.a.draw(c, name, null, s * k);
      const size = big ? [156, 140] : [128, 112]; v.size = size; v.c = this.c(size[0] * s, size[1] * s, k, T); const cx = L.left ? 750 - sl.centre[0] : sl.centre[0]; v.c.style.left = L.ox + (cx - size[0] / 2) * s + 'px'; v.c.style.top = (sl.centre[1] - size[1] / 2) * s + 'px'; v.x = v.c.getContext('2d'); v.x.imageSmoothingQuality = 'high'; v.cx = L.ox + cx * s; v.cy = L.y(sl.centre[1]);
      v.steam = this.steam(v.cx, v.cy + 6 * s, (big ? 96 : 74) * s, (big ? 120 : 92) * s, 3);
    }
    const S = this.g.S; this.scene.plateA && ['plateA', 'plateB'].forEach((id, i) => {
      const e = put(id, 210, 184), v = this.plates[id] = { e, sig: '' }; v.x = e.getContext('2d'); v.x.imageSmoothingQuality = 'high'; const r = L.r[id]; v.tag = el('div', 'tag', T); v.tag.style.left = r[0] + 2 * s + 'px'; v.tag.style.top = r[1] - L.oy + 6 * s + 'px'; v.tag.textContent = i + 1; v.hot = 0;
      v.steam = this.steam(r[0] + r[2] * .45, r[1] + r[3] * .5, r[2] * .55, r[3] * .8, 5 + i);
    });
    const ru = this.a.p.ricepot.units, pz = L.ref.potScale, pw = ru[0] * 1.1 * pz * s, ph = ru[1] * 1.06 * pz * s, pot = this.c(pw, ph, k, T); pot.style.left = L.ref.potAt[0] - pw / 2 + 'px'; pot.style.top = L.ref.potAt[1] - L.oy - ph / 2 + 'px'; this.pot = { c: pot.getContext('2d'), e: pot, sig: -1 }; { const r = L.r.rice_pot; this.pot.steam = this.steam(r[0] + r[2] * .5, r[1] + r[3] * .45, r[2] * .7, r[3] * .9, 9, 'pot'); }
    if (this.keys.warmer) { const e = put('warmer', 76, 80); this.warm = { e, c: e.getContext('2d'), sig: '' }; } else this.warm = null;
    { const r = L.r.waste, w = 74 * s, h = 66 * s, e = this.c(w, h, k, T); e.style.left = r[0] + r[2] / 2 - w / 2 + 'px'; e.style.top = r[1] - L.oy + r[3] / 2 - h / 2 + 'px'; this.wv = { e, c: e.getContext('2d'), sig: '' }; }
    this.syncTable(true);
  }
  syncWaste(force) { const D = this.g.D, v = this.wv, w = D.waste, on = w && D.t > w.at, sig = on ? w.k : ''; if (!v) return; const held = on && this.held?.() ? 1 : 0; if (held !== v.held) { v.held = held; v.e.style.opacity = held ? 0 : 1; } if (sig === v.sig && !force) return; v.sig = sig; const { c, e } = v; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height); if (on) { c.translate(e.width / 2, e.height / 2); this.a.draw(c, 'w-' + w.k, null, this.L.s * this.k); } const b = $('#buttons [data-k=waste]'); if (b) { b.hidden = !on; if (on) b.setAttribute('aria-label', WASTE[w.k] + ', throw away'); } }
  steam(x, y, w, h, seed, kind = 'pan') {
    const st = this.a.p['steam-' + kind]; if (!st?.frames || !this.a.get('steam-' + kind)) return this.softSteam(x, y, w, h, seed);
    const sm = this.a.p['smoke-' + kind]?.frames && this.a.get('smoke-' + kind) ? 'smoke-' + kind : null, W = h * 1.25 * st.units[0] / st.units[1], H = h * 1.25, d = el('div', 'steam', $('#steams')), c = el('canvas', 'strip', d); c.width = st.size[0]; c.height = st.size[1];
    d.style.cssText = `left:${x - W * st.anchor[0]}px;top:${y - H * st.anchor[1]}px;width:${W}px;height:${H}px`; d._s = -1; const o = { d, c: c.getContext('2d'), st: 'steam-' + kind, sm, at: seed * 2.7, dark: false }; d._strip = o; this.strips.push(o); return d;
  }
  drawSteam(now) { // about 20 pictures a second, only where something steams
    if (now - (this._sa || -9) < .048) return; this._sa = now; for (const o of this.strips || []) {
      if (!(o.d._s > 0) || (this.calm && o.still === o.dark)) continue; o.still = this.calm ? o.dark : null; const n = o.dark && o.sm ? o.sm : o.st, p = this.a.p[n], im = this.a.get(n); if (!im) continue; const c = o.c, w = c.canvas.width, h = c.canvas.height, t = this.calm ? 5 : (now * p.fps * .62 + o.at) % p.frames, i = t | 0, f = t - i;
      c.globalCompositeOperation = 'copy'; c.globalAlpha = 1 - f; c.drawImage(im, i * p.size[0], 0, p.size[0], p.size[1], 0, 0, w, h); c.globalCompositeOperation = 'lighter'; c.globalAlpha = f; c.drawImage(im, (i + 1) % p.frames * p.size[0], 0, p.size[0], p.size[1], 0, 0, w, h); }
  }
  softSteam(x, y, w, h, seed) { const d = el('div', 'steam', $('#steams')); d.style.cssText = `left:${x - w / 2}px;top:${y - h}px;width:${w}px;height:${h}px`; for (let i = 0; i < 2; i++) { const s = this.steamSrc(seed % 3 + i, false); d.append(s); } d._s = -1; return d; }
  steamSrc(i, dark) { const key = i + (dark ? 'd' : ''), C = this._st ||= {}, src = C[key] ||= steamPic(i + 2, dark), c = document.createElement('canvas'); c.width = src.width; c.height = src.height; c.getContext('2d').drawImage(src, 0, 0); c._i = i; return c; }
  setSteam(d, o, dark = false) { o = Math.round(clamp(o, 0, 1) * 10) / 10; if (d._s !== o) { d._s = o; d.style.opacity = o; d.style.visibility = o ? 'visible' : 'hidden'; } if (d._strip) { d._strip.dark = dark; return; } if (!!d._d !== dark) { d._d = dark; for (const c of d.children) { const g = c.getContext('2d'); this.steamSrc(c._i, dark); g.clearRect(0, 0, c.width, c.height); g.drawImage(this._st[c._i + (dark ? 'd' : '')], 0, 0); } } }
  labels(D) { const T = $('#table'); if (!D) return; this.labEl = {}; const lab = (k, t) => { const r = this.rect(k), e = this.labEl[k] = el('div', 'lab', T); e.textContent = t; e.style.left = r[0] + r[2] / 2 + 'px'; e.style.top = r[1] + r[3] - this.L.oy - 22 + 'px'; if (this.L.wide) { e.style.fontSize = '15px'; e.style.padding = '3px 10px'; e.style.marginTop = '-8px'; } const w = e.offsetWidth; if (this.L.wide && w > r[2] - 2) { e.style.fontSize = '13px'; e.style.padding = '3px 6px'; } if (e.offsetWidth > r[2] - 2) { e.style.fontSize = '11px'; e.style.padding = '1px 4px'; const q = (r[2] - 2) / e.offsetWidth; if (q < 1) e.style.transform = `translateX(-50%) scaleX(${q})`; } }; if (this.keys.warmer) lab('warmer', 'Warmer'); lab('can:bio', 'Nabubulok'); lab('can:non', 'Di-nabubulok'); { // the two names share the width of the column, each as much as it needs
      const A = this.L.r['can:bio'], B = this.L.r['can:non'], x0 = Math.min(A[0], B[0]), W = Math.max(A[0] + A[2], B[0] + B[2]) - x0, q = ['bio', 'non'].map(b => { const e = this.labEl['can:' + b]; e.removeAttribute('style'); e.classList.add('cl', b); return e; }), two = (W - 2) / (q[0].offsetWidth + q[1].offsetWidth) < .8 && q[1].classList.add('two'), sum = q[0].offsetWidth + q[1].offsetWidth, z = Math.min(1, (W - 2) / sum), gap = Math.max(2, (W - sum * z) / 3); let x = gap > 2 ? x0 + gap : x0;
      for (const e of this.L.left ? q.reverse() : q) { const w = e.offsetWidth * z; e.style.left = x + w / 2 + 'px'; e.style.top = A[1] + A[3] - this.L.oy - e.offsetHeight + 'px'; if (z < 1) e.style.transform = `translateX(-50%) scaleX(${z})`; x += w + gap; } } for (const m of D.def.mains) lab('raw:' + m, this.g.F.mains[m].label); this.trays.bs = ''; this.syncTrays(); }
  // ---- how much is left in the trays; an empty one carries a small sign: fetch more, the neighbour's price, or gone
  trayLayer(D) {
    const L = this.L, s = L.s, k = this.k, x = L.left ? L.x(132) : L.x(-8), e = this.c(140 * s, L.H - L.oy, k, $('#table')); e.style.left = x + 'px'; e.style.top = 0; const c = e.getContext('2d'); c.imageSmoothingQuality = 'high'; this.trays = { e, c, x, sig: '', bs: '', sign: {} };
    for (const f of [...D.def.mains, 'egg', 'rice']) { const r = this.rect(trayOf(f)), b = el('div', 'sign', $('#table')); b.hidden = true; b.style.left = r[0] + r[2] / 2 + 'px'; b.style.top = r[1] - L.oy + r[3] * (f.length > 4 || this.g.T.mains[f] ? .4 : .5) + 'px'; this.trays.sign[f] = b; }
  }
  trayLook(f) { const D = this.g.D, v = this.g.X.level, n = D.tray[f] || 0, q = n / D.cap[f], t = D.trayT[f] > D.t; if (t) return 'wait'; return n <= 0 ? 'empty' : q > v.half_at ? 'full' : q > v.few_at || !this.a.p['tray-' + f].states.few ? 'half' : 'few'; }
  syncTrays(force) {
    const D = this.g.D, V = this.trays; if (!D?.tray || !V) return; const fs = Object.keys(V.sign), look = fs.map(f => this.trayLook(f)), sig = look.join(); if ((sig !== V.sig && !look.includes('wait')) || force) {
      V.sig = sig; const { c, e, x } = V, L = this.L, k = this.k; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height);
      fs.map((f, i) => [f, look[i], this.scene[this.keys[trayOf(f)]]]).sort((a, b) => a[2].y - b[2].y).forEach(([f, l, q]) => { c.save(); c.translate((L.x(q.x) - x) * k, (L.y(q.y) - L.oy) * k); this.a.draw(c, l === 'empty' ? 'tray-empty' : 'tray-' + f, l === 'empty' ? null : l, L.s * k); c.restore(); });
    }
    const G = this.g, sg = fs.map(f => D.tray[f] > 0 || D.trayT[f] > D.t ? '' : D.box[f] > 0 ? 'more' : D.send.some(s => s.f === f) ? 'come' : G.canAsk(f) ? 'ask' : 'gone'), bs = sg.join() + fs.map(f => D.tray[f]); if (bs === V.bs && !force) return; V.bs = bs;
    fs.forEach((f, i) => { const b = V.sign[f], t = sg[i]; b.hidden = !t; b.className = 'sign ' + t; b.innerHTML = t === 'ask' ? `Pabili<b>₱${G.askPrice(f)}</b>` : t === 'come' ? 'Parating' : t === 'gone' ? 'Ubos' : ''; const l = this.labEl?.[trayOf(f)]; if (l) l.style.opacity = t === 'gone' ? .55 : '';
      const q = document.querySelector(`#buttons [data-k="${trayOf(f)}"]`); if (q) q.setAttribute('aria-label', `${f === 'egg' ? 'Egg' : f === 'rice' ? 'Day-old rice' : G.F.mains[f].label}, ${D.tray[f]} left${t === 'more' ? ', refill' : t === 'ask' ? ', buy from the neighbour' : t === 'gone' ? ', sold out' : ''}`); });
  }
  rect(key) { const L = this.L; if (isDrink(key)) return this.refRect(key) || L.r.ref; if (key.startsWith('tub:')) return this.refRect(key) || L.r.ulam; if (key === 'ref:switch') { const s = this.rv?._sw; return s && !s.hidden ? [s.offsetLeft, s.offsetTop, s.offsetWidth, s.offsetHeight] : null; } if (key.startsWith('cust:')) { const c = this.g.cust(+key.slice(5)); return c ? L.cust[c.place] : null; } if (key.startsWith('slip:')) { const c = this.g.cust(+key.slice(5)); return c ? L.slips[c.place] : null; } return L.r[this.keys[key] || key] || null; }
  mid(key) { if (this.pans[key]) return [this.pans[key].cx, this.pans[key].cy]; const r = this.rect(key); return r ? [r[0] + r[2] / 2, r[1] + r[3] / 2] : null; }
  buttons(D) {
    const B = $('#buttons'), L = this.L, foc = document.activeElement?.dataset?.k; B.textContent = ''; if (!D) return; const names = { rice: 'Day-old rice', eggs: 'Egg', egg_pan: 'Egg pan', kawaliA: 'Pan 1', kawaliB: 'Pan 2', burner3: 'Small pan', rice_pot: 'Fried rice', pipino: 'Cucumber and tomato', atchara: 'Atchara', plateA: 'Plate 1', plateB: 'Plate 2', warmer: 'Warmer' };
    const add = (k, label) => { const b = el('button', '', B); b.type = 'button'; b.dataset.k = k; b.setAttribute('aria-label', label); box(b, this.rect(k)); if (k === foc) b.focus({ preventScroll: true }); }; if (this.trays) this.trays.bs = '';
    for (const m of D.def.mains) add('raw:' + m, this.g.F.mains[m].label); add('rice', names.rice); add('eggs', names.eggs); for (const p of D.pans) add(p.id, names[p.id]); add('pipino', names.pipino); if (this.a.p['garnish-atchara']) add('atchara', names.atchara); add('plateA', names.plateA); add('plateB', names.plateB); add('rice_pot', names.rice_pot); add('ulam', 'Ref, raw ulam'); add('ref', 'Ref, cold drinks'); if (D.def.drinks.includes('kape')) add('drink:kape', this.g.T.drinks.kape.name); add('sack', 'Rice sack'); add('can:bio', 'Trash can, nabubulok'); add('can:non', 'Trash can, di-nabubulok'); if (this.keys.warmer) add('warmer', names.warmer);
    add('waste', 'Something to throw away'); B.lastElementChild.hidden = true; if (this.wv) this.syncWaste(true);
    for (let i = 0; i < L.places; i++) { const b = el('button', '', B); b.type = 'button'; b.dataset.place = i; b.setAttribute('aria-label', 'Customer ' + (i + 1)); box(b, L.cust[i]); b.hidden = true; }
  }
  hud() { const L = this.L; for (const k of ['money', 'clock', 'lista', 'sound', 'pause']) box($('#' + k), L[k]); }

  // ------------------------------------------------ food in a pan
  shown(q, m) { // which look the upper side has: its own browning, and the heat that comes through from below
    const o = q.sides, n = o.length; if (m.cls === 'roll' || m.cls === 'stir') { const a = o.reduce((x, y) => x + y, 0) / n, hi = Math.max(...o); return hi > m.dark ? Math.max(a, m.just + (hi - m.dark) / (m.burnt - m.dark) * (m.burnt - m.just)) : q.flips ? Math.max(a, m.half * 1.05) : a * 1.6; }
    const d = o[q.down], up = Math.max(...o.filter((_, i) => i !== q.down)); const through = Math.min(1, d / m.just) * m.half * 1.05, burn = d > m.dark ? m.just + (d - m.dark) / (m.burnt - m.dark) * (m.burnt - m.just) : 0; return Math.max(up, through, burn);
  }
  heat(p) { // how lively: 0 to 1 bubbles, smoke 0 to 1, wet 0 to 1
    const f = p.food, T = this.g.T; if (!f) return { b: 0, smoke: 0, wet: 0 }; let s, j, d, b; if (f.type === 'main') { const m = T.mains[f.id]; s = Math.max(...f.parts.map(q => q.sides[q.down])); j = m.just; d = m.dark; b = m.burnt; if (f.parts.some(q => q.flips)) s = Math.max(s, j * .45); const old = Math.max(...f.parts.flatMap(q => q.sides)); if (old > d) s = Math.max(s, old); }
    else if (f.type === 'egg') { s = Math.max(...f.parts.map(q => q.s)); j = T.egg.malasado; d = T.egg.brown; b = T.egg.burnt; } else { const r = T.sinangag, g = f.stage === 'garlic'; s = f.s; j = g ? r.garlic_just : r.toss_just; d = g ? r.garlic_dark : r.toss_dark; b = g ? r.garlic_burnt : r.toss_burnt; }
    const live = s < j ? .4 + .6 * s / j : s < d ? 1 : Math.max(.2, 1 - (s - d) / (b - d) * .8); return { b: live * (p.low ? .5 : 1), smoke: clamp((s - d) / (b - d), 0, 1), wet: clamp(1 - s / j, 0, 1), n: f.type === 'main' ? f.parts.length : 1, type: f.type };
  }
  spot(v, n, i) { const sl = v.sl, two = sl.two, ss = sl.two_scale; if (n === 1) return [0, 0, v.big ? 1.14 : 1]; if (n === 2) return [two[i][0], two[i][1], ss]; return [[-22, -12, .68], [22, -10, .68], [0, 15, .68]][i] || [0, 0, .68]; }
  drawPan(p, now, dt) {
    const v = this.pans[p.id], f = p.food, c = v.x, D = this.g.D, T = this.g.T, k = this.L.s * this.k, calm = this.calm;
    const fire = f ? (p.low ? .55 : 1) : 0; if (fire !== v.flameOn || (fire && now - (v.ft || 0) > .1)) { const x = v.flame.getContext('2d'); x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, v.flame.width, v.flame.height); if (fire) { const fr = calm ? 1 : 1 + Math.floor(Math.random() * 4); x.translate(v.flame.width / 2, v.flame.height / 2); this.a.draw(x, v.fl, String(fr), v.flame.width / this.a.p[v.fl].units[0], fire, p.low ? .86 : 1); } v.flameOn = fire; v.ft = now; }
    if (!f) { if (v.clean) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.c.width, v.c.height); v.clean = true; v.foam = null; v.foamKey = ''; v.parts = {}; v.dyn = []; this.setSteam(v.steam, 0); return; }
    v.clean = false; const h = this.heat(p), key = f.type + (f.id || f.stage) + (f.parts ? f.parts.map(q => q.n + ':' + (D.t > q.at)).join() : '') + (D.t > (f.at || 0));
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.c.width, v.c.height); c.translate(v.c.width / 2, v.c.height / 2);
    const sh = now - v.shake; if (sh < .3 && !calm) c.translate(Math.sin(sh * 42) * 2.4 * k * (1 - sh / .3), 0);
    const hp = now - v.hop, hop = hp < .34 && !calm ? -6 * k * Math.sin(Math.PI * hp / .34) : 0;
    if (!v.foam || v.foamKey !== key) { if (v.settle === key || calm) { this.foam(p, v); v.foamKey = key; } else { v.settle = key; } }
    const moving = f.parts ? f.parts.some(q => D.t - (q.turn ?? -9) < .55) : D.t - (f.turn ?? -9) < .5;
    // fine foam behind the food, three pictures of it take turns
    if (v.foam && v.foamKey === key) { const ph = calm ? 0 : now * 5, i = Math.floor(ph) % 3, fr = ph % 1; for (const [j, a] of [[i, 1 - fr], [(i + 1) % 3, fr]]) { c.globalAlpha = h.b * (.35 + .65 * a) * (moving ? .7 : 1); c.drawImage(v.foam[j], -v.c.width / 2, -v.c.height / 2, v.c.width, v.c.height); } c.globalAlpha = 1; }
    if (f.type === 'main') this.drawMain(c, f, v, k, dt, hop); else if (f.type === 'egg') this.drawEggs(c, f, v, k, dt, hop); else this.drawRice(c, f, v, k, hop);
    this.bubbles(c, v, h, k, now, dt);
    this.setSteam(v.steam, calm ? h.b * .25 : h.smoke > .25 ? .3 + h.smoke * .6 : h.b * .42, h.smoke > .25);
  }
  place(v, q, n, i, dt) { const t = this.spot(v, n, i), o = v.parts[q.n] ||= { x: t[0], y: t[1], s: t[2] }, r = Math.min(1, dt * 9); o.x += (t[0] - o.x) * r; o.y += (t[1] - o.y) * r; o.s += (t[2] - o.s) * r; return o; }
  drawMain(c, f, v, k, dt, hop) {
    const D = this.g.D, m = this.g.T.mains[f.id], alt = this.a.p[f.id + '2-pan'] && this.a.get(f.id + '2-pan', 'right') ? f.id + '2-pan' : null, stops = mainStops(m), pc = this.pieces(f.id), L = f.parts;
    L.forEach((q, i) => {
      const o = this.place(v, q, L.length, i, dt), age = D.t - q.at; if (age < 0) return; const see = this.shown(q, m), dark = clamp((see - m.dark) / (m.burnt - m.dark), 0, 1), drop = age < .2 && !this.calm ? 1 - age / .2 : 0, tt = (D.t - (q.turn ?? -9)) / .46, sc = o.s * (1 - .07 * dark) * (1 + .1 * drop);
      const odd = q.flips % 2, name = alt && odd ? alt : f.id + '-pan'; c.save(); c.translate(o.x * k, (o.y - 12 * drop) * k + hop); if (odd && !alt) c.scale(-1, 1);
      if (tt < 1 && tt >= 0 && !this.calm) {
        const edge = tt < .18 ? 1 - tt / .18 : tt > .8 ? (tt - .8) / .2 : 0, before = Math.max(m.half * 1.05, 0);
        if (edge > 0) this.a.fade(c, name, stops, tt < .5 ? before : see, k, sc, ease(edge));
        if (pc.length) for (let j = 0; j < 5; j++) { const n = pc[j % pc.length], a = j * 2.4 + 1, t2 = clamp(tt * 1.25 - j * .05, 0, 1), up = Math.sin(Math.PI * t2); c.save(); c.globalAlpha = 1 - ease(edge); c.translate((Math.cos(a) * 17 * (1 - .2 * up)) * k * o.s, (Math.sin(a) * 12 - up * (17 + j * 3)) * k * o.s); c.rotate(a + t2 * 2.6 * (j % 2 ? 1 : -1)); c.scale(1, .35 + .65 * Math.abs(Math.cos(Math.PI * t2))); this.a.fade(c, n, stops, t2 < .5 ? before : see, k, o.s * 1.12 * (1 + .1 * up)); c.restore(); }
        else { c.translate(0, -24 * Math.sin(Math.PI * tt) * k); c.scale(tt > .5 ? 1 : -1, Math.max(.18, Math.abs(Math.cos(Math.PI * tt)))); this.a.fade(c, name, stops, tt < .5 ? before : see, k, sc, 1 - ease(edge)); }
      } else this.a.fade(c, name, stops, see, k, sc);
      c.restore();
    });
  }
  pieces(id) { const P = this.a.p; return Object.keys(P).filter(n => n.startsWith(id + '-piece') && this.a.get(n, 'right')); }
  eggName(n, where) { return n % 2 && this.a.p['egg2-' + where] && this.a.get('egg2-' + where) ? 'egg2-' + where : 'egg-' + where; }
  drawEggs(c, f, v, k, dt, hop) { const D = this.g.D, st = eggStops(this.g.T.egg); f.parts.forEach((q, i) => { const o = this.place(v, q, f.parts.length, i, dt), age = D.t - q.at; if (age < 0) return; const g = this.calm ? 1 : Math.min(1, .55 + age * 1.8); c.save(); c.translate(o.x * k, o.y * k + hop); const nm = this.eggName(q.n, 'pan'); if (q.n % 4 > 1) c.scale(-1, 1); this.a.fade(c, nm, st, q.s, k, o.s * g, Math.min(1, .3 + age * 3)); c.restore(); }); }
  riceStops() { const P = this.a.p['sinangag-pan'].states, pick = (...n) => n.find(x => P[x]); return { white: pick('white', 'raw', '0'), half: pick('half', '1'), done: pick('done', 'right', 'base'), dark: P.dark && P.burnt ? 'dark' : null, burnt: pick('burnt', 'dark') }; }
  drawRice(c, f, v, k, hop) {
    const D = this.g.D, r = this.g.T.sinangag, n = this.riceStops(), P = this.a.p['sinangag-pan'];
    const age = D.t - f.at; if (f.stage === 'garlic' || age < 0) { if (this.a.p['garlic-pan']) this.a.fade(c, 'garlic-pan', [['raw', 0], ['pale', 0], ['half', r.garlic_just * .5], ['gold', r.garlic_just], ['right', r.garlic_just], ['right', r.garlic_just + 1.5], ['dark', r.garlic_dark], ['brown', r.garlic_dark], ['burnt', r.garlic_burnt]], f.s, k); return; }
    const tt = (D.t - (f.turn ?? -9)) / .5, pr = (f.k + Math.min(1, f.s / r.toss_just)) / (r.tosses + 1), drop = age < .2 ? 1 - age / .2 : 0;
    c.save(); c.translate(0, hop - drop * 10 * k); const two = this.a.p['sinangag2-pan'] && this.a.get('sinangag2-pan', 'done'), fl = f.k % 2, rn = fl && two ? 'sinangag2-pan' : 'sinangag-pan'; if (two ? f.k % 4 > 1 : fl) c.scale(-1, 1); if (tt < 1 && !this.calm) { const s = Math.sin(Math.PI * tt); c.translate(0, -15 * s * k); c.rotate(.12 * s); c.scale(1 + .05 * s, 1 - .16 * s); }
    const a = Math.min(1, .2 + age * 4); if (n.white) this.a.fade(c, rn, [[n.white, 0], [n.half || n.white, .45], [n.done, .95]], pr, k, 1, a); else { this.a.draw(c, 'sinangag-pan', n.done, k, a); const w = this.whiteRice(); c.globalAlpha = a * (1 - ease(clamp(pr * 1.05, 0, 1))); if (c.globalAlpha > .01) c.drawImage(w, -P.anchor[0] * P.units[0] * k, -P.anchor[1] * P.units[1] * k, P.units[0] * k, P.units[1] * k); c.globalAlpha = 1; }
    const b = clamp((f.s - r.toss_dark + 1) / (r.toss_burnt - r.toss_dark), 0, 1); if (b > 0) { if (n.dark) this.a.fade(c, rn, [[n.done, 0], [n.dark, .5], [n.burnt, 1]], b, k); else if (n.burnt) this.a.draw(c, rn, n.burnt, k, b); else { const w = this.burntRice(); c.globalAlpha = b; c.drawImage(w, -P.anchor[0] * P.units[0] * k, -P.anchor[1] * P.units[1] * k, P.units[0] * k, P.units[1] * k); c.globalAlpha = 1; } }
    c.restore();
  }
  tint(fn) { const im = this.a.get('sinangag-pan', 'done'), e = document.createElement('canvas'); e.width = im.width; e.height = im.height; const g = e.getContext('2d'); g.drawImage(im, 0, 0); const d = g.getImageData(0, 0, e.width, e.height); for (let i = 0; i < d.data.length; i += 4) fn(d.data, i); g.putImageData(d, 0, 0); return e; }
  whiteRice() { return this._w ||= this.tint((d, i) => { const l = .4 * d[i] + .5 * d[i + 1] + .1 * d[i + 2], q = Math.min(252, 40 + l * 1.16), m = Math.min(1, l / 70); d[i] = d[i] * (1 - m) + q * m; d[i + 1] = d[i + 1] * (1 - m) + q * .985 * m; d[i + 2] = d[i + 2] * (1 - m) + q * .94 * m; }); }
  burntRice() { return this._b ||= this.tint((d, i) => { d[i] *= .42; d[i + 1] *= .34; d[i + 2] *= .28; }); }
  // foam hugs the food: points are taken just outside its edge
  foam(p, v) {
    const f = p.food, w = 78, h = Math.round(78 * v.size[1] / v.size[0]), e = document.createElement('canvas'); e.width = w; e.height = h; const c = e.getContext('2d', { willReadFrequently: true }), k = w / v.size[0]; c.translate(w / 2, h / 2);
    if (f.type === 'rice') { v.foam = null; if (f.stage !== 'garlic' || !this.a.p['garlic-pan']) return; this.a.draw(c, 'garlic-pan', null, k); } else { const n = f.parts.length; f.parts.forEach((q, i) => { const s = this.spot(v, n, i); c.save(); c.translate(s[0] * k, s[1] * k); if (f.type === 'main' ? q.flips % 2 : q.n % 4 > 1) c.scale(-1, 1); this.a.draw(c, f.type === 'main' ? f.id + '-pan' : this.eggName(q.n, 'pan'), 'right', k, 1, s[2]); c.restore(); }); }
    const d = c.getImageData(0, 0, w, h).data, on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && d[((y | 0) * w + (x | 0)) * 4 + 3] > 190, [ea, eb] = v.sl.oil_ellipse, pts = []; let n = 0;
    while (pts.length < (v.big ? 560 : 400) && n++ < 9000) { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()), X = Math.cos(a) * r * ea, Y = Math.sin(a) * r * eb, x = X * k + w / 2, y = Y * k + h / 2; if (on(x, y)) continue; let q = 9; for (let j = 0; j < 8; j++) for (const g of [1, 2, 3.5, 6]) if (g < q && on(x + Math.cos(j * .785) * g, y + Math.sin(j * .785) * g)) q = g; if (Math.random() < Math.exp(-(q - 1) / 1.6) + .02) pts.push([X, Y, q]); }
    v.pts = pts; v.foam = [0, 1, 2].map(j => { const o = document.createElement('canvas'), z = Math.min(1, 900 / v.c.width); o.width = v.c.width * z; o.height = v.c.height * z; const g = o.getContext('2d'), K = this.L.s * this.k * z; g.translate(o.width / 2, o.height / 2); pts.forEach((t, i) => { if (i % 3 === j && Math.random() < .5) return; const r = (.5 - .38 * Math.log(1 - Math.random() * .95)) * Math.min(1, .6 + t[2] * .3) * K, x = (t[0] + Math.random() - .5) * K, y = (t[1] + Math.random() - .5) * K; g.drawImage(this.bub, x - r, y - r, r * 2, r * 1.85); }); return o; });
  }
  bubbles(c, v, h, k, now, dt) { // larger bubbles that swell and burst
    if (!v.pts || !v.pts.length || this.calm || !v.foam) return; const want = h.b * (v.big ? 46 : 30), L = v.dyn; if (L.length < want) for (let i = 0; i < 3 && L.length < want; i++) { const p = v.pts[Math.floor(Math.random() * v.pts.length)]; L.push({ x: p[0], y: p[1], t: 0, l: .25 + Math.random() * .5, r: .9 + Math.random() * 1.5 }); }
    for (let i = L.length; i--;) { const b = L[i]; b.t += dt; const a = b.t / b.l; if (a >= 1) { L.splice(i, 1); continue; } const r = b.r * (.35 + .65 * a) * k; c.globalAlpha = Math.min(1, (1 - a) * 5) * .9; c.drawImage(this.bub, b.x * k - r, b.y * k - r, r * 2, r * 1.9); } c.globalAlpha = 1;
  }

  // ------------------------------------------------ plates, pot, warmer
  plate(c, p, k, t, empty) { // c is centred on the plate's own anchor
    const a = this.a, S = this.slots.plate, off = S.centreA ? [S.centreA[0] - this.scene.plateA.x, S.centreA[1] - this.scene.plateA.y] : [-2, -1], T = this.g.T, at = (n, st, xy, sc = 1, flip) => { c.save(); c.translate((xy[0] + off[0]) * k, (xy[1] + off[1]) * k); if (flip) c.scale(-1, 1); a.draw(c, n, st, k, 1, sc); c.restore(); }, ok = x => (x ?? 0) <= t;
    a.draw(c, 'plate', null, k); if (empty) return; const E = p.eggs.filter(e => ok(e.t)), rice = p.rice - (ok(p.riceT) ? 0 : 1), es = e => [...eggStops(T.egg)].map(s => s[0] === 'crack' || s[0] === 'raw' || s[0] === 'half' ? ['right', 0] : s);
    const cup = i => a.p['rice-cup' + (i + 1)] ? 'rice-cup' + (i + 1) : 'rice-cup1', R = this.riceCup(cup(0));
    if (rice > 1) at(cup(1), this.riceCup(cup(1)), S.rice2 || [-44, 8], .88);
    E.forEach((e, i) => { const q = E.length > 1 ? (i ? [S.egg[0] + 7, S.egg[1] - 1] : S.egg2 || [2, -30]) : S.egg, n = this.eggName(e.n ?? i, 'plate'); c.save(); c.translate((q[0] + off[0]) * k, (q[1] + off[1]) * k); a.fade(c, n, es(e), e.s, k, E.length > 1 ? .84 : 1); c.restore(); });
    if (rice > 0) at(cup(0), R, rice > 1 ? [S.rice[0] + 3, S.rice[1] - 5] : S.rice, rice > 1 ? .9 : 1);
    const green = on => { if (ok(p.garnishT)) for (const g of p.garnish) if ((g === 'atchara') === on) at('garnish-' + g, null, S['garnish-' + g] || [-25, 27]); }; green(false); // the atchara lies on top of the meat's edge, as in the look picture
    if (p.main && ok(p.main.t)) { const m = T.mains[p.main.id], n = p.main.id + '-plate'; c.save(); const o = S['main-' + p.main.id] || S.main; c.translate((o[0] + off[0]) * k, (o[1] + off[1]) * k); a.fade(c, n, mainStops(m), p.main.v, k); c.restore(); if (this.g.F.mains[p.main.id].cup && a.p['cup-suka']) at('cup-suka', null, S['cup-suka']); }
    green(true);
  }
  riceCup(n) { const s = this.a.p[n].states; return s.done ? 'done' : s.right ? 'right' : Object.keys(s)[0]; }
  drawTo(e, p, o = {}) { const k = Math.min(window.devicePixelRatio || 1, 2), W = o.w || 640; e.width = W * k; e.height = W * .86 * k; const c = e.getContext('2d'); c.imageSmoothingQuality = 'high'; c.translate(e.width * .49, e.height * .485); this.plate(c, p, W * k / 176, 1e9, o.empty); }
  syncTable(force) {
    const D = this.g.D; if (!D) return; this.syncTrays(force); this.syncWaste(force); const k = this.L.s * this.k;
    for (const p of D.plates) { const v = this.plates[p.id]; if (!v) continue; const late = x => x && x > D.t ? 1 : 0, sig = JSON.stringify([p.main && [p.main.id, p.main.v, late(p.main.t)], p.eggs.map(e => [e.s, e.n, late(e.t)]), p.rice, late(p.riceT), p.garnish, late(p.garnishT)]);
      if (sig !== v.sig || force) { v.sig = sig; const c = v.x; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, v.e.width, v.e.height); c.translate(v.e.width / 2, v.e.height / 2); this.plate(c, p, k, D.t); }
      v.tag.hidden = !p.cust; const hot = p.main && !late(p.main.t) ? clamp(1 - (D.t - (p.main.t || 0)) / 14, 0, 1) : 0; this.setSteam(v.steam, hot * .5); }
    const max = this.g.cupMax(), q = D.cups <= 0 ? 0 : Math.max(1, Math.round(D.cups / max * 4)); if (q !== this.pot.sig || force) { this.pot.sig = q; const { c, e } = this.pot; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height); c.translate(e.width / 2, e.height / 2); this.a.draw(c, 'ricepot', String(q), k, 1, this.L.ref.potScale); this.setSteam(this.pot.steam, q ? .4 : 0); }
    if (this.warm) { const s = JSON.stringify(D.warm); if (s !== this.warm.sig || force) { this.warm.sig = s; const { c, e } = this.warm; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height); D.warm.forEach((w, i) => { c.save(); c.translate(e.width / 2, e.height / 2 + (D.warm.length > 1 ? (i ? 9 : -12) : 0) * k); this.a.fade(c, w.id + '-plate', mainStops(this.g.T.mains[w.id]), w.v, k, .6); c.restore(); }); } }
  }

  // ------------------------------------------------ customers and slips
  syncPeople(force) {
    const D = this.g.D, box = $('#people'), L = this.L; if (force) { box.textContent = ''; this.people.clear(); } if (!D) return;
    for (const c of D.cust) {
      let e = this.people.get(c.id);
      if (!e) {
        const n = 'customer-' + c.look, p = this.a.p[n], r = L.cust[c.place], hh = (r[3] + 2) * (L.wide ? .88 : 1.06), w = hh * p.size[0] / p.size[1], bot = L.counter[1] + L.counter[3] + 1; e = el('div', 'person', box); const q = el('div', '', e); e.style.cssText = `position:absolute;left:${r[0] + r[2] / 2 - w / 2}px;top:${bot - hh}px;width:${w}px;height:${hh}px`; const cv = this.c(w, hh, this.k, q); e._cv = cv; e._look = c.look; this.drawPerson(e, c, '');
        this.people.set(c.id, e); if (!force || c.state === 'walk') { const side = c.place >= L.places / 2 ? 1 : -1; e.classList.add('out'); e.style.transform = `translateX(${side * 90}px)`; e.offsetWidth; e.classList.remove('out'); e.style.transform = ''; }
      }
      this.posture(e, c); e.classList.toggle('s1', c.stage === 1 && c.state === 'wait'); e.classList.toggle('s2', c.stage === 2 && c.state === 'wait');
      if (c.state === 'go' && !e._go) { e._go = 1; e.classList.add('out'); e.style.transform = `translateX(${(c.place >= L.places / 2 ? 1 : -1) * 120}px)`; }
      const had = c.got.drink && c.o.drink; if (had && !e._dr) { const n = this.g.drinkPic[c.o.drink], gl = this.glassOf(c.o.drink) || n, p = this.a.p[gl], h = L.cust[c.place][3] * (L.wide ? .34 : .5), w = h * p.size[0] / p.size[1]; const d = e._dr = this.c(w, h, this.k, e, 'glass'); d.style.left = '66%'; d.style.top = `calc(100% - ${h}px)`; d._g = gl; d._t = D.t; }
      const d = e._dr; if (d) { const q = this.a.p[d._g].states, t = D.t - d._t, st = q.open ? 'open' : q.empty && t > 16 ? 'empty' : q.half && t > 7 ? 'half' : 'full'; if (st !== d._s) { d._s = st; const im = this.a.get(d._g, st), x = d.getContext('2d'); x.clearRect(0, 0, d.width, d.height); if (im) x.drawImage(im, 0, 0, d.width, d.height); const q = a => this.a.get(a); if (im && st !== 'empty' && t < 12) { const w = d._g.startsWith('bottle') ? q('cold-bottle') : d._g.startsWith('glass') ? q('cold-glass') : null; if (w) x.drawImage(w, 0, 0, d.width, d.height); } } }
    }
    for (const [id, e] of this.people) if (!this.g.cust(id)) { e.remove(); this.people.delete(id); }
    const bs = $('#buttons').querySelectorAll('[data-place]'); bs.forEach(b => { const c = D.cust.find(c => c.place === +b.dataset.place && (c.state === 'wait' || c.state === 'pay')); b.hidden = !c; if (c) b.dataset.k = 'cust:' + c.id; });
  }
  glassOf(d) { const g = this.g.F.drinks[d].glass; return g ? g.find(n => this.a.p[n]) : this.g.drinkPic[d]; }
  slipLines(c) {
    const g = this.g, o = c.o, D = g.D, h = c.att?.chgT && D.t - c.att.chgT < 9 ? c.att.chg : '', p = g.plateOf(c), n = p ? g.needs(p) : null, main = (!this.L.wide && g.F.mains[o.main].slip) || g.T.mains[o.main].name, out = [];
    if (c.state === 'pay') return [[main, 0], ['₱' + (c.due || c.o.price), 0], [c.change ? `Gave ₱${c.given}` : c.ask ? 'Lista?' : c.due ? 'Sakto' : 'Lista', 0]];
    const done = c.got.plate; out.push([main, done || (n && !n.main), D.t - (c.mainT ?? -99) < 9]); const egg = o.egg === 'malasado' ? 'Malasado' : 'Luto'; out.push([(o.eggs > 1 ? '2 ' + egg.toLowerCase() : egg) + (o.garnish === 'atchara' ? ', atchara' : ''), done || (n && !n.eggs && p.eggs.every(e => g.eggQ(e.s, o.egg) === 1) && (o.garnish !== 'atchara' || !n.garnish)), h === 'egg' || h === 'garnish']);
    if (o.rice > 1) out.push([o.free ? 'Libre kanin' : 'Extra rice', done || (n && !n.rice), h === 'rice']); if (o.drink) out.push([(this.L.places > 3 && !this.L.wide && g.F.drinks[o.drink].short) || g.T.drinks[o.drink].name, c.got.drink, h === 'drink']); if (c.att?.later) out.push(['...', 0]); return out;
  }
  syncSlips(force) {
    const D = this.g.D, B = $('#slips'), L = this.L; let fresh = 0; if (force) { B.textContent = ''; this.slipEl.clear(); } if (!D) return;
    for (const c of D.cust) {
      if (c.state === 'walk' || c.jump || (c.back && !this.slipEl.has(c.id))) continue; let e = this.slipEl.get(c.id);
      if (!e) { const r = L.slips[c.place]; e = el('button', 'slip out', B); e.type = 'button'; box(e, r); e.dataset.k = 'slip:' + c.id; if (this.paper) e.style.backgroundImage = this.paper; const pg = this.a.get('peg'); if (pg) { const pw = L.wide ? 9 : 4.6, ph = pw * pg.height / pg.width; const q = e._p = this.c(pw, ph, this.k, B, 'peg'); q.style.left = r[0] + r[2] / 2 - pw / 2 + 'px'; q.style.top = r[1] - ph / 2 + (L.wide ? 6 : 2) + 'px'; q.getContext('2d').drawImage(pg, 0, 0, q.width, q.height); } this.slipEl.set(c.id, e); e._r = (c.id * 37 % 5 - 2) * .35; e.style.transform = `rotate(${e._r}deg)`; e.offsetWidth; e.classList.remove('out'); fresh = 1; }
      const pl = this.g.plateOf(c), lines = this.slipLines(c), sig = JSON.stringify([lines, pl?.id, c.stage, c.state, e._m]); if (sig === e._s) continue; e._s = sig; e.textContent = '';
      const r = L.slips[c.place], bf = Math.min(r[2] * (L.wide ? .145 : .148), L.wide ? 20 : 14.5, r[3] / 5.6), pad = L.wide ? 24 : r[3] < 80 ? 9 : 10; e.style.paddingTop = pad + 'px'; const room = (r[3] - pad - 3) / lines.length, f0 = Math.min(Math.max(bf, 12.5), room / 1.2), f1 = Math.min(Math.max(bf * .86, 12), room / 1.2);
      lines.forEach(([t, ok, nw], i) => { const s = el(i ? 'span' : 'b', ok ? 'ok' : e._m?.includes(i) ? 'miss' : nw ? 'new' : '', e); s.textContent = t; s.style.fontSize = (i ? f1 : f0) + 'px'; const w = s.scrollWidth, max = r[2] - 14; if (w > max) { const q = max / w; if (q > (t.includes(' ') ? .76 : .6)) s.style.transform = `scaleX(${q})`; else { s.style.whiteSpace = 'normal'; s.style.width = max + 'px'; s.style.lineHeight = 1.05; if (s.scrollWidth > max + 1) { s.style.transform = `scaleX(${max / s.scrollWidth})`; s.style.width = s.scrollWidth + 'px'; } } } });
      { const z = e.lastElementChild; const tb = z.offsetTop + z.offsetHeight + (pl && c.state === 'wait' ? .25 : 0); if (tb !== e._tb) { e._tb = tb; if (this.saysEl.has(c.id) || c.ask) fresh = 1; } }
      if (pl && c.state === 'wait') el('i', '', e).textContent = pl.id === 'plateA' ? 1 : 2; e.setAttribute('aria-label', 'Order: ' + lines.map(l => l[0]).join(', '));
      e.style.transform = `rotate(${e._r + (c.state === 'wait' ? c.stage * 2.4 : 0)}deg)`; if (c.state === 'go') { e.classList.add('out'); e._p && (e._p.style.opacity = 0); }
    }
    for (const [id, e] of this.slipEl) if (!this.g.cust(id)) { e.remove(); e._p && e._p.remove(); this.slipEl.delete(id); }
    if (fresh) this.fitAll();
  }
  missing(c, m) { const e = this.slipEl.get(c.id); if (!e) return; const L = []; if (m.main) L.push(0); if (m.eggs || m.garnish) L.push(1); if (m.rice) L.push(c.o.rice > 1 ? 2 : 0); e._m = L; this.syncSlips(); setTimeout(() => { e._m = null; }, 900); }
  // the free space beside a slip: the customer's own column, and the next ones while nobody stands there. Words never cover a slip or a pan.
  nook(c) {
    const L = this.L, D = this.g.D, r = L.cust[c.place], x = r[0] + 2; let w = r[2] - 4; for (let i = c.place + 1; i < L.places && !D.cust.some(q => q.place === i); i++) w = L.cust[i][0] + L.cust[i][2] - 2 - x;
    const end = this.rightEnd(); if (!L.left && !D.cust.some(q => q.place > c.place)) w = Math.max(w, end - x); w = Math.max(60, Math.min(w, end - x)); const top = L.wide ? L.tarp * 3.9 + 8 : 13; return [x, top, Math.min(w, L.wide ? 420 : 300), L.oy - top - (L.wide ? 20 : 2)];
  }
  rightEnd() { const L = this.L, V = L.ref.view; return L.left ? L.W - L.side - 96 : Math.min(L.W - L.side - 100, L.ref.body[0] - 2, this.g.D?.ref ? V.x - 2 : 1e9); }
  // on a phone: the blank lower part of the customer's own slip and the counter beside it; null if the order needs that room
  low(c, need) { const L = this.L; if (L.wide) return null; const n = this.nook(c), r = L.slips[c.place], e = this.slipEl.get(c.id), y = e ? r[1] + (e._tb || r[3]) : 11, h = L.oy - 1 - y; const last = c.place === L.places - 1 && h < L.oy - 50 ? Math.min(90, this.rightEnd() + (this.g.D.ref || L.left ? 0 : 8) - n[0] - n[2]) : 0; const b = e && e.querySelector('i') ? 17 : 0; return h >= need - 1.5 ? [r[0] + b, y, n[0] + n[2] - r[0] - b + Math.max(0, last), h] : null; }
  say(c, text) {
    const old = this.saysEl.get(c.id); if (old) { clearTimeout(old._t); old.remove(); } const e = el('div', 'say', $('#says')); e.textContent = text; e._c = c; this.saysEl.set(c.id, e); this.fitSay(e);
    e._t = setTimeout(() => { e.remove(); if (this.saysEl.get(c.id) === e) this.saysEl.delete(c.id); this.syncAsks(); }, 1500 + text.length * 48); this.syncAsks();
  }
  fitSay(e) {
    const n = this.nook(e._c), wide = this.L.wide, r = this.L.slips[e._c.place], own = this.L.cust[e._c.place], fit = (m, f) => { e.style.maxWidth = m + 'px'; e.style.fontSize = f + 'px'; }, tight = () => { const g = document.createRange(); g.selectNodeContents(e); const w = g.getBoundingClientRect().width, h = e.offsetHeight, c = getComputedStyle(e); e.style.width = Math.ceil(w + parseFloat(c.paddingLeft) + parseFloat(c.paddingRight)) + 1 + 'px'; if (e.offsetHeight > h) e.style.width = 'max-content'; }; e.style.width = 'max-content'; e.classList.remove('thin');
    if (!wide) for (const f of [13, 12.5, 12]) { { const z = this.low(e._c, 15); fit(Math.min(z ? z[2] : n[2], 236), f); } const q = this.low(e._c, e.offsetHeight); if (q && e.scrollWidth <= e.clientWidth + 1) { tight(); const w = e.offsetWidth, h = e.offsetHeight, both = q[3] - h > 47; e.style.left = clamp((r[0] + own[0] + own[2]) / 2 - w / 2, q[0], Math.max(q[0], q[0] + q[2] - w)) + 'px'; e.style.top = (both ? q[1] : this.L.oy - 1 - h) + 'px'; return; } }
    if (!wide && n[2] < 74) { n[0] -= 8; n[2] += 11; } // four places: the narrow column borrows the empty right margin of the slip
    let f = wide ? 17 : 13; e.classList.toggle('thin', !wide); e.style.overflowWrap = 'normal'; /* whole words: smaller letters before a broken word */ fit(Math.min(n[2], wide ? 300 : 235), f); while (f > 11 && (e.offsetHeight > n[3] || e.scrollWidth > e.clientWidth + 1)) fit(Math.min(n[2], wide ? 300 : 235), f -= .5); if (e.scrollWidth > e.clientWidth + 1) e.style.overflowWrap = '';
    tight(); e.style.left = clamp(own[0] + own[2] / 2 - e.offsetWidth / 2, n[0], Math.max(n[0], n[0] + n[2] - e.offsetWidth)) + 'px'; e.style.top = Math.max(2, Math.min(n[1], this.L.oy - 1 - e.offsetHeight)) + 'px';
  }
  fitAll() { for (const e of this.saysEl.values()) this.fitSay(e); for (const e of (this.askEl || new Map()).values()) e._w = 0; this.syncAsks(); }
  // the two replies: under the words where there is room, otherwise in their place as soon as the words are gone
  syncAsks() {
    const D = this.g.D, M = this.askEl ||= new Map(), L = this.L; if (!D || !L) return;
    for (const [id, e] of M) { const c = this.g.cust(id); if (!c?.ask || e._q !== c.ask.a + c.ask.k) { e.remove(); M.delete(id); } }
    for (const c of D.cust) {
      if (!c.ask) continue; let e = M.get(c.id); if (!e) { e = el('div', 'ask', $('#asks')); e._q = c.ask.a + c.ask.k; [c.ask.a, c.ask.b].forEach((t, i) => { const b = el('button', '', e), s = el('span', '', b); b.type = 'button'; b.dataset.k = `rep:${c.id}:${i}`; s.textContent = t; }); M.set(c.id, e); }
      const n = this.nook(c), h = L.wide ? 50 : 44, q = this.low(c, h), key = n.join() + this.saysEl.has(c.id) + (q || ''); if (e._w === key) continue; e._w = key; const row = !!q || n[2] >= 184, say = this.saysEl.get(c.id), own = L.cust[c.place]; e.classList.toggle('row', row);
      const H = row ? h : 2 * h + 2, top = q ? L.oy - H : n[1] + n[3] - H, [x, W, mid] = q ? [q[0], q[2], (q[0] + own[0] + own[2]) / 2] : [n[0], n[2], own[0] + own[2] / 2], w = Math.min(W, L.wide ? 330 : row ? 240 : W), over = say && say.offsetTop + say.offsetHeight > top - 2; box(e, [clamp(mid - w / 2, x, Math.max(x, x + W - w)), Math.max(top, L.wide ? n[1] : 10), w, H]); e.classList.toggle('hid', !!over);
      for (const b of e.children) { const s = b.firstChild; s.style.fontSize = ''; let f = L.wide ? 16 : 13.5; while (f > 11 && (s.scrollWidth > b.clientWidth - 5 || s.offsetHeight > h - 2)) { f -= .5; s.style.fontSize = f + 'px'; } }
    }
    this.refSwitch();
  }
  // ---- how a customer stands: drawn again only when it changes
  drawPerson(e, c, pose) { const cv = e._cv, x = cv.getContext('2d'), im = this.a.get('customer-' + c.look + (pose ? '-' + pose : '')) || this.a.get('customer-' + c.look); if (!im) return; x.setTransform(1, 0, 0, 1, 0, 0); x.clearRect(0, 0, cv.width, cv.height); x.imageSmoothingQuality = 'high'; if (c.flip) { x.translate(cv.width, 0); x.scale(-1, 1); } x.drawImage(im, 0, 0, cv.width, cv.height); e._pose = pose; }
  poseOf(c) {
    const t = c.att?.t, D = this.g.D; if (c.state === 'go' || c.state === 'walk' || c.got.plate) return c.state === 'pay' && t === 'bill' ? 'drum' : c.state === 'go' ? null : '';
    if (c.jump) return 'hip'; if (t === 'phone') return c.att.on ? '' : 'phone'; if (t === 'impatient') return 'drum'; if (t === 'critic' || t === 'picky') return 'cross'; if (t === 'haggler') return 'hip'; if (t === 'bill') return 'drum'; return c.stage === 2 ? 'cross' : '';
  }
  posture(e, c) {
    let p = this.poseOf(c); if (p === null) return; if (p === 'drum') { const t = performance.now() / 1000 + c.id, on = t % 2.6 < 1.5 && (t * 5.5 | 0) % 2; p = on && !this.calm ? 'drum' : ''; } if (p !== e._pose) this.drawPerson(e, c, p);
    e.classList.toggle('lean', c.state === 'wait' && !c.got.plate && ((c.att?.t === 'changer' && !!c.att.chgT) || c.att?.t === 'bill' || (c.att?.t === 'impatient' && !!c.att.on)) || (c.ask?.k === 'lista'));
  }

  // ------------------------------------------------ moving things
  sprite(o) { // a loose canvas with one piece of food or a drink
    const k = this.L.s, big = o.kind === 'plate' ? 190 : 100, e = this.c(big * k, big * k, this.k, $('#fx')), c = e.getContext('2d'), K = k * this.k, T = this.g.T; c.translate(e.width / 2, e.height / 2); c.imageSmoothingQuality = 'high';
    if (o.kind === 'main') this.a.fade(c, o.id + (o.raw ? '-pan' : '-plate'), mainStops(T.mains[o.id]), o.v, K, o.sc || 1); else if (o.kind === 'egg') this.a.fade(c, this.eggName(o.n || 0, o.plate && !o.pan ? 'plate' : 'pan'), eggStops(T.egg), o.s, K);
    else if (o.kind === 'waste') this.a.draw(c, 'w-' + o.id, null, K); else if (o.kind === 'shell') this.a.draw(c, 'eggcrack', o.st || 'crack', K, 1, .72);
    else if (o.kind === 'cup') this.a.draw(c, 'rice-cup1', this.riceCup('rice-cup1'), K); else if (o.kind === 'rice') { const n = this.riceStops(); if (o.white && !n.white) { const P = this.a.p['sinangag-pan']; c.drawImage(this.whiteRice(), -P.anchor[0] * P.units[0] * K * .8, -P.anchor[1] * P.units[1] * K * .8, P.units[0] * K * .8, P.units[1] * K * .8); } else this.a.draw(c, 'sinangag-pan', o.white ? n.white : o.burnt ? n.burnt : n.done, K, 1, .8); }
    else if (o.kind === 'garnish') this.a.draw(c, 'garnish-' + o.id, null, K); else if (o.kind === 'drink') { const n = this.glassOf(o.id) || this.g.drinkPic[o.id]; this.a.draw(c, n, 'full', K); this.cold(c, this.a.p[n], K); } else if (o.kind === 'tub') this.a.draw(c, o.id === 'eggs' ? 'eggs-tray' : 'bin-' + o.id, 'full', K); else if (o.kind === 'sack') this.a.draw(c, 'rice-sack', null, K); else if (o.kind === 'plate') this.plate(c, o.p, K, 1e9);
    e._b = big * k / 2; return e;
  }
  fly(o) { const A = this.mid(o.from), B = this.mid(o.to); if (!A || !B) return; const e = this.sprite({ ...o, plate: true }), b = e._b, lift = Math.min(90, 26 + Math.hypot(B[0] - A[0], B[1] - A[1]) * .16); e.style.left = -b + 'px'; e.style.top = -b + 'px'; const k = (x, y, s, op = 1) => ({ transform: `translate(${x}px,${y}px) scale(${s})`, opacity: op }); const end = o.end || (o.kind === 'plate' ? .62 : 1); const an = e.animate(this.calm ? [k(A[0], A[1], 1, .2), k(B[0], B[1], 1, 1)] : [k(A[0], A[1], 1), k((A[0] + B[0]) / 2, Math.min(A[1], B[1]) - lift + Math.abs(A[1] - B[1]) * .3, (1 + end) / 2 * 1.08), k(B[0], B[1], end)], { duration: o.ms || 300, easing: 'cubic-bezier(.35,.1,.4,1)' }); an.onfinish = an.oncancel = () => e.remove(); }
  // the egg opens over the pan, then the empty shells go up and away
  crackOpen(pan) { const m = this.mid(pan); if (!m || this.calm) return; [['open', 0, 210, 0], ['empty', 210, 260, -16]].forEach(([st, wait, ms, up]) => { const e = this.sprite({ kind: 'shell', st }), b = e._b, t = (y, o) => ({ transform: `translate(${m[0] - b}px,${m[1] - b - 15 * this.L.s + y}px)`, opacity: o }); e.style.opacity = 0; const an = e.animate([t(0, 1), t(up, st === 'open' ? 1 : 0)], { duration: ms, delay: wait }); an.onfinish = an.oncancel = () => e.remove(); }); }
  toast(key, text) { const r = this.rect(key); if (!r || !text) return; $('#fx').querySelectorAll('.toast').forEach(e => e.remove()); const e = el('div', 'toast', $('#fx')); e.textContent = text; const V = this.refRect(key) && this.L.ref.view, w = e.offsetWidth, x = clamp(V ? this.L.left ? V.x + V.w + 8 + w / 2 : V.x - 8 - w / 2 : r[0] + r[2] / 2, this.L.side + w / 2, this.L.W - this.L.side - w / 2); e.style.left = x + 'px'; e.style.top = Math.max(34, r[1] + (V ? r[3] / 2 + 12 : 20)) + 'px'; setTimeout(() => e.style.opacity = 0, 1500); setTimeout(() => e.remove(), 1850); }
  plus(text, c, ms = 900) { const e = el('div', 'plus', $('#fx')), r = this.L.money; e.textContent = text; const a = c ? this.L.cust[c.place] : r; const an = e.animate([{ transform: `translate(${a[0] + a[2] / 2 - 20}px,${a[1] + a[3] * .6}px)`, opacity: 1 }, { transform: `translate(${r[0] + 8}px,${r[1] + 4}px)`, opacity: .9, offset: .85 }, { transform: `translate(${r[0] + 8}px,${r[1]}px)`, opacity: 0 }], { duration: ms, easing: 'ease-in-out' }); an.onfinish = () => e.remove(); }
  ring(h) { const e = $('#ring'), key = h && h.t + h.w; if (key === this.ringT) return; this.ringT = key; if (!h) { e.hidden = true; return; } let r = this.rect(h.t); if (!r) { e.hidden = true; return; } r = this.aboveName(h.t, r); e.hidden = false; const inn = this.refRect(h.t); box(e, [r[0] + 4, r[1] + 4, r[2] - 8, r[3] - 8 - (inn ? 14 * this.L.ref.view.s : 0)]); e.firstChild.textContent = h.w; e.classList.toggle('low', r[1] < (h.t === 'ulam' ? 84 : 46) && !inn); const w = e.firstChild; w.style.marginLeft = 0; e.classList.toggle('side', !!inn); w.style.visibility = inn && h.w !== 'Hold' ? 'hidden' : ''; if (inn) { const V = this.L.ref.view; w.style.marginLeft = (this.L.left ? V.x + V.w + 8 - r[0] - 4 : V.x - 8 - w.offsetWidth - r[0] - 4) + 'px'; return; } const q = w.getBoundingClientRect(), lo = this.L.side, hi = this.L.W - this.L.side; if (q.left < lo) w.style.marginLeft = lo - q.left + 'px'; else if (q.right > hi) w.style.marginLeft = hi - q.right + 'px'; }

  // the glass shown large while the thumb holds the jar
  pour(D) {
    const r = D && D.pour; if (!r) { if (this.pe) { this.pe.remove(); this.pe = null; } return; } const L = this.L, R = L.r.pour, g = this.glassOf(r.k), p = this.a.p[g], T = this.g.T.pour;
    if (!this.pe) { const w = Math.max(92, R[2] * 1.5), h = R[3] * 1.12; this.pe = this.c(w, h, this.k, $('#fx'), 'pour'); this.pe.style.left = R[0] + R[2] / 2 - w / 2 + 'px'; this.pe.style.top = Math.max(L.oy + 3, R[1] + R[3] - h) + 'px'; /* never over the customers' words */ }
    const e = this.pe, c = e.getContext('2d'), im = this.a.get(g, 'full'); if (!im) return; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, e.width, e.height); const H = e.height * .84, W = H * im.width / im.height, x = (e.width - W) / 2 + W * (.5 - p.anchor[0]) * .6, y = e.height * .09, top = .2, f = clamp(r.s / T.full, 0, 1.06), yy = y + H * (1 - (1 - top) * f * .92 - .04);
    if (this.a.get(g, 'empty') && p.states.empty) c.drawImage(this.a.get(g, 'empty'), x, y, W, H); else { c.globalAlpha = .34; c.drawImage(im, x, y, W, H); c.globalAlpha = 1; } c.save(); c.beginPath(); c.rect(0, yy, e.width, e.height); c.clip(); c.drawImage(im, x, y, W, H); c.restore();
    c.fillStyle = '#fff'; for (const q of [T.good_from, T.good_to]) { const z = y + H * (1 - (1 - top) * (q / T.full) * .92 - .04), h = Math.max(2, 2.4 * this.k); c.fillRect(e.width * .06, z - h / 2, e.width * .16, h); c.fillRect(e.width * .78, z - h / 2, e.width * .16, h); }
    if (r.spill) { c.fillStyle = 'rgba(0,0,0,.72)'; c.fillRect(0, e.height * .4, e.width, e.height * .22); c.fillStyle = '#fff'; c.font = `700 ${15 * this.k}px Inter,sans-serif`; c.textAlign = 'center'; c.fillText('Natapon!', e.width / 2, e.height * .54); }
  }
  frame(now, dt) { const D = this.g.D; if (!D) return; this.refSync(); for (const p of D.pans) this.drawPan(p, now, dt); this.syncTable(); this.syncPeople(); this.syncSlips(); this.syncAsks(); this.pour(D); this.drawSteam(now); }
}
Object.assign(View.prototype, RefView);
