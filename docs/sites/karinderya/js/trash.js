// Two trash cans: nabubulok (food) and di-nabubulok (plastic, bottles). Mixed into Game.
// Burnt food goes into the right can by itself. Now and then one thing waits on the table to be sorted by hand: never more than
// one at a time, never in the way, and what is still there at closing time is simply cleared. Numbers: "trash" in data/tuning.json.
// Day:  D.waste = null | { k, at: seconds from which it can be seen, back: 1 after a wrong can }, D.wst = { n, ok, non, next, last } for the day.
export const BIN = { shells: 'bio', tira: 'bio', bottle: 'non', cup: 'non', wrap: 'non' };
export const Trash = {
  wst() { const D = this.D; return D.wst ||= { n: 0, ok: 0, non: 0, next: Math.max(D.t, this.T.trash.first_s + D.d * 7 % 15), last: '' }; },
  leftBehind(k, from, wait = .1) { // something to throw away has come up
    const D = this.D, T = this.T.trash, w = this.wst(), per = T.per_day; if (D.d < T.from_day || D.waste || D.over || D.t < w.next || w.n >= per[Math.min(per.length, D.d - T.from_day + 1) - 1] || w.last === k) return false;
    if (w.last && BIN[w.last] === BIN[k] && !this.S.seen[BIN[k] === 'bio' ? 'non' : 'bio']) return false; // the second can is learned before the first one comes again
    w.n++; w.last = k; w.next = D.t + T.gap_s; D.waste = { k, at: D.t + wait }; this.emit('waste', { k, from, wait }); return true;
  },
  leftBy(c) { const k = c.o.drink; if (k && k !== 'kape' && c.happy && this.leftBehind(this.T.drinks[k].kind === 'bottle' ? 'bottle' : 'cup', 'cust:' + c.id, .5)) return; if (c.got.plate) this.leftBehind('tira', 'cust:' + c.id, .5); },
  throwTo(bin) { // the thing from the table, into this can
    const D = this.D, w = D.waste; if (!w) return this.no('can:' + bin, bin === 'bio' ? 'Pagkain at balat ng itlog' : 'Plastik, bote at straw'); if (D.t < w.at) return false;
    const right = BIN[w.k] === bin, s = this.wst(); if (right) { D.waste = null; s.ok++; if (bin === 'non') s.non++; this.S.seen[bin] = 1; this.emit('trash', { k: w.k, bin, right }); return true; }
    if (!w.back) { w.back = 1; w.at = D.t + 1; this.emit('trash', { k: w.k, bin, back: true }); this.callOut(bin, BIN[w.k]); return false; }
    D.waste = null; this.emit('trash', { k: w.k, bin }); return true; // it comes back only once
  },
  callOut(bin, want) { // somebody who waits says it; without one there is a word on the can. It costs nothing
    const D = this.D, c = this.waiting().filter(c => !c.ask).sort((a, b) => (a.sp ?? -9) - (b.sp ?? -9))[0]; if (c) this.say(c, this.line(this.L.trash[want], c)); else this.no('can:' + bin, want === 'bio' ? "Sa Nabubulok 'yan" : "Sa Di-nabubulok 'yan");
  },
  binFood(panId, bin) { // food pulled out of a pan, or off a plate, into a can
    const D = this.D, p = D.pans.find(p => p.id === panId), pl = D.plates.find(p => p.id === panId); if (p ? !p.food : !pl || !(pl.main || pl.eggs.length || pl.rice || pl.garnish.length)) return false;
    if (bin !== 'bio') { this.emit('trash', { bin, back: true, food: p?.food, id: panId }); this.callOut(bin, 'bio'); return false; } if (pl) { this.clearPlate(panId); return true; }
    const f = p.food; if (f.type === 'rice') { this.scrape(panId); return true; } const part = [...f.parts].sort((a, b) => f.type === 'egg' ? b.s - a.s : Math.max(...b.sides) - Math.max(...a.sides))[0]; this.take(p, part); this.emit('scrape', { p, f: { ...f, parts: [part] } }); return true;
  },
  trashPay() { const w = this.D.wst, T = this.T.trash; return !w || !w.ok ? 0 : w.non * T.buyer + (w.n > 1 && w.ok === w.n ? T.tidy : 0); } // the bottle and plastic buyer, and a thank-you for a tidy shop
};
