// The palengke between two days: a basket for tomorrow with the right amounts already filled in, then what the shop still needs.
const $ = s => document.querySelector(s), el = (tag, cls, p, t) => { const e = document.createElement(tag); if (cls) e.className = cls; if (t !== undefined) e.textContent = t; p && p.append(e); return e; };
export class Market {
  constructor(o) {
    Object.assign(this, o); $('#k-buy').onclick = () => this.pay(); $('#k-same').onclick = () => { this.M.buy = { ...this.M.sug }; this.snd.paper(); this.draw(); };
    $('#k-list').addEventListener('keydown', e => { const r = e.target.closest?.('.item'), d = { ArrowRight: 1, ArrowUp: 1, ArrowLeft: -1, ArrowDown: -1 }[e.key]; if (!r || !d) return; e.preventDefault(); this.step(r.dataset.f, d); });
  }
  open() {
    const c = $('#k-pic'), im = this.A.get('palengke'); if (im) { c.width = im.width; c.height = im.height; c.getContext('2d').drawImage(im, 0, 0); } this.M = null; if (!this.G.marketDue()) return;
    const M = this.M = this.G.market(), L = $('#k-list'), F = this.G.F, S = this.S; L.textContent = ''; L.className = ''; $('#k-head').textContent = 'Palengke'; this.row = {};
    $('#k-sub').textContent = `For Day ${S.day}, about ${M.def.n} customers. ${S.seen.mkt ? 'Raw ulam keeps two days.' : 'The amounts are set for you. Raw ulam keeps two days.'}`;
    for (const f of M.list) {
      const x = this.G.foodOf(f), have = M.have[f] || 0, name = f === 'egg' ? 'Itlog' : f === 'rice' ? 'Kanin' : F.mains[f].ref === 'Luncheon' ? 'Luncheon' : F.mains[f].label, r = el('div', 'item', L); r.dataset.f = f; this.pic(el('canvas', '', r), f);
      const t = el('div', 'what', r); el('b', '', t, name); el('span', '', t, this.peso(x.pack_price) + (f === 'egg' ? ' for 6' : f === 'rice' ? ' for 4 cups' : ' each')); el('span', have && x.days ? 'old' : 'have', t, have ? f === 'rice' ? `${have * this.G.T.sinangag.cups} cups left` : x.days ? `${have} left, last day` : `${have} left` : 'None left');
      const b = (s, d, l) => { const b = el('button', s, r); b.type = 'button'; b.setAttribute('aria-label', `${l} ${name}`); b.onclick = () => this.step(f, d); return b; }; const less = b('less', -1, 'Less'), n = el('output', '', r), more = b('more', 1, 'More'); this.row[f] = { r, n, less, more };
    }
    this.draw();
  }
  pic(c, f) { const k = Math.min(window.devicePixelRatio || 1, 2), s = 52; c.width = c.height = s * k; const x = c.getContext('2d'), n = f === 'egg' ? 'eggs-tray' : f === 'rice' ? 'rice-sack' : f + '-pan', p = this.A.p[n]; if (!p) return; x.imageSmoothingQuality = 'high'; const u = s * .96 * k / Math.max(...p.units); x.translate(s * k / 2 + (p.anchor[0] - .5) * p.units[0] * u, s * k / 2 + (p.anchor[1] - .5) * p.units[1] * u); this.A.draw(x, n, f === 'egg' ? 'full' : f === 'rice' ? null : 'raw', u); }
  step(f, d) { const M = this.M; if (d > 0 ? !this.G.canAdd(M, f) : M.buy[f] < 1) return; M.buy[f] += d; this.snd.wake(); this.snd.soft(d * .2); this.S.draft = { d: this.S.day, buy: M.buy }; this.save(); this.draw(); }
  draw() {
    const { M, G, S, peso } = this, v = G.basketPrice(M.buy), owe = Math.max(0, v - S.money), s = $('#k-sum'); for (const f of M.list) { const q = this.row[f], x = G.foodOf(f); q.n.textContent = M.buy[f] * x.pack * (f === 'rice' ? G.T.sinangag.cups : 1); q.less.disabled = M.buy[f] < 1; q.more.disabled = !G.canAdd(M, f); q.r.classList.toggle('none', !M.buy[f]); }
    s.textContent = ''; for (const [a, b] of [['Total', peso(v)], owe ? ['On utang', peso(owe)] : ['Stays in the box', peso(S.money - v)], ...(S.debt ? [['Old utang', peso(S.debt)]] : [])]) { el('dt', '', s, a); el('dd', '', s, b); }
    $('#k-same').hidden = M.list.every(f => M.buy[f] === M.sug[f]); $('#k-buy').textContent = !v ? 'Buy nothing' : owe ? 'Lista muna' : 'Bilhin lahat'; $('#k-buy').disabled = false; $('#k-buy').setAttribute('aria-label', v ? `Buy all for ${peso(v)}` : 'Buy nothing');
  }
  pay() {
    this.auto(); if (!this.M) { $('#k-buy').disabled = true; return this.start(); } const r = this.G.buyBasket(this.M); this.S.seen.mkt = 1; this.snd.wake(); this.snd.run = true; r.v ? this.snd.money() : this.snd.soft(0); this.M = null; this.S.extra = 1; this.save();
    if (!this.extra()) { $('#k-buy').disabled = true; this.start(); }
  }
  extra() { // what money is left may go to the shop itself. Nothing to buy: straight to the day
    const L = $('#k-list'), e = el('div', 'cards'), up = this.shop(e); if (!up.some(u => this.S.money >= u.price) && !(L.className === 'up')) return false; L.textContent = ''; L.className = 'up'; L.append(e);
    $('#k-head').textContent = 'For the karinderya'; $('#k-sub').textContent = 'The basket is paid. Buy something for the shop, or open up.'; const s = $('#k-sum'); s.textContent = ''; el('dt', '', s, 'In the box'); el('dd', '', s, this.peso(this.S.money)); $('#k-same').hidden = true; $('#k-buy').disabled = false; $('#k-buy').textContent = `Day ${this.S.day}`; $('#k-buy').removeAttribute('aria-label'); return true;
  }
}
