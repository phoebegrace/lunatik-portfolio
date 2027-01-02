// Customers with attitude. Each type changes one thing in the rules, says so in one line, and can be answered with one of two
// short replies. Nobody has to answer: after a while the customer simply goes on. Mixed into Game.
const HARD = ['impatient', 'changer', 'picky', 'jumper'];
export const Attitude = {
  // which types come today, and about when: a type not met yet goes first
  planAtts(n) {
    const S = this.S, A = this.T.attitude, d = S.day, cnt = Math.min(n - 1, d > 14 ? 3 : A.per_day[d - 1] || 0), out = []; S.att ||= {}; const pool = d === 1 ? ['critic'] : A.intro.filter(t => !S.att[t]);
    while (out.length < cnt) { const rest = A.intro.filter(t => !out.includes(t)); out.push(pool.length ? pool.shift() : this.pick(rest)); }
    return out.map((t, k) => ({ t, at: d === 1 ? n - 1 : Math.max(1, Math.min(n - 1, Math.floor((k + .35 + this.rnd() * .4) * n / cnt))) }));
  },
  hardNow() { return this.D.cust.some(c => c.att && HARD.includes(c.att.t) && c.state !== 'go' && !c.got.plate); },
  giveAtt(c) {
    const D = this.D, a = D.atts?.[0]; if (!a || c.i < a.at || c.reg || c.ubos || c.bye) return; if (HARD.includes(a.t) && !D.free && D.next < D.arr.length && D.tray[c.o.main] < 1) return; // not together with a walk to the ref
    if (HARD.includes(a.t) && this.hardNow()) return; if (a.t === 'jumper' && !this.waiting().some(w => !w.got.plate)) return;
    D.atts.shift(); this.S.att[a.t] = (this.S.att[a.t] || 0) + 1; const o = c.o, T = this.T.attitude, t = c.att = { t: a.t, at: 3.2, on: 0, n: 0 };
    if (t.t === 'impatient') c.pat *= T.impatient_patience;
    if (t.t === 'changer') t.at = 6 + this.rnd() * 3;
    if (t.t === 'phone') { t.later = o.drink ? { drink: o.drink } : D.def.drinks.length && this.rnd() < .7 ? { drink: this.pick(D.def.drinks) } : { rice: 1 }; if (o.drink) o.drink = null; c.got.drink = true; t.at = 6.5 + this.rnd() * 2; }
    if (t.t === 'bill') o.change = true; if (t.t === 'lista') o.change = false;
    if (t.t === 'haggler') t.want = o.rice === 1 && this.rnd() < .5 ? 'rice' : 'off'; if (t.t === 'jumper') c.jump = true;
    o.price = this.price(o);
  },
  price(o) { const T = this.T; return T.mains[o.main].price + (o.rice - 1) * T.sinangag.extra_price + (o.eggs - 1) * T.egg.extra_price + (o.drink ? T.drinks[o.drink].price : 0) - (o.off || 0); },
  ask(c, k, a, b, s = 10) { c.ask = { k, a, b, end: this.D.t + s }; },
  askReply(c) { const A = this.L.att; this.ask(c, 'reply', this.pick(A.patient), A.witty[c.att.t]); },
  attLine(c, list) { this.say(c, this.line(list, c)); this.emit('att', { c }); },
  // called for everybody who stands at the counter
  attTick(c, dt) {
    const a = c.att, D = this.D, A = this.L.att; if (c.ask && D.t > c.ask.end) this.expire(c); if (!a || c.state !== 'wait') return;
    if (a.t === 'phone' && !a.on) c.wait = Math.max(0, c.wait - dt); // the clock waits while they are still talking
    if (!a.on && c.t > a.at && !c.got.plate) {
      a.on = 1;
      if (a.t === 'changer') { this.change(c); this.askReply(c); }
      else if (a.t === 'phone') { this.second(c); this.askReply(c); }
      else if (a.t === 'haggler') { this.attLine(c, A.haggler[a.want]); this.ask(c, 'deal', a.want === 'rice' ? A.deal.rice : A.deal.off, A.deal.no); }
      else if (A[a.t] && a.t !== 'lista' && a.t !== 'jumper') { this.attLine(c, A[a.t]); this.askReply(c); }
    }
    if (a.t === 'critic' && a.on && a.n < 1 && c.t > 21 && !c.got.plate) { a.n++; this.attLine(c, A.critic); }
    if (a.t === 'impatient' && a.on && !c.got.plate && (a.k = (a.k || 0) + dt) > 5) { a.k = 0; this.emit('drum', { c }); }
  },
  second(c) { // the rest of the order, said after the telephone
    const a = c.att, l = a.later, o = c.o; if (!l) return; a.later = null; a.on = 1; if (l.drink) { o.drink = l.drink; c.got.drink = false; } else if (!c.got.plate) o.rice = 2; else return; o.price = this.price(o); a.chg = l.drink ? 'drink' : 'rice'; a.chgT = this.D.t;
    this.attLine(c, l.drink ? this.L.att.phone2 : this.L.att.phone_rice); this.emit('changed', { c });
  },
  change(c) { // one thing, once, and only what has not been made yet
    const o = c.o, D = this.D, p = this.plateOf(c), can = [], A = this.L.att.changer;
    if (o.egg === 'malasado' && !p?.eggs.length) can.push('egg'); if (!p?.garnish.length && this.pics['garnish-atchara']) can.push('garnish'); const other = D.def.drinks.filter(d => d !== o.drink); if (o.drink && !c.got.drink && D.pour?.k !== o.drink && other.length) can.push('drink');
    const k = can.length ? this.pick(can) : 'rice'; if (k === 'egg') o.egg = 'luto'; else if (k === 'garnish') o.garnish = o.garnish === 'atchara' ? 'pipino' : 'atchara'; else if (k === 'drink') o.drink = this.pick(other); else o.rice = Math.min(2, o.rice + 1);
    o.price = this.price(o); c.att.chg = k; c.att.chgT = D.t; this.attLine(c, k === 'garnish' ? A[o.garnish] : A[k]); this.emit('changed', { c });
  },
  // the two replies
  answer(id, i) {
    const c = this.cust(id), q = c?.ask, A = this.L.att, a = c?.att; if (!q) return false; c.ask = null; const D = this.D, W = this.T.attitude; this.emit('answer', { c, i });
    if (q.k === 'reply') {
      if (!i) { c.wait = Math.max(0, c.wait - W.patient); this.say(c, this.line(A.calm, c)); }
      else if (W.witty_good.includes(a.t)) { c.mood = 1; c.wait = Math.max(0, c.wait - W.witty_up); this.say(c, this.line(A.up, c)); } else { c.mood = -1; c.wait += W.witty_down; this.say(c, this.line(A.down, c)); }
    } else if (q.k === 'deal') {
      if (!i) { const o = c.o; c.mood = 1; c.wait = Math.max(0, c.wait - W.deal_wait); if (a.want === 'rice') { o.rice = 2; o.free = 1; o.off = this.T.sinangag.extra_price; a.chg = 'rice'; a.chgT = D.t; } else o.off = 10; o.price = this.price(o); this.say(c, this.line(A.deal_yes, c)); this.emit('changed', { c }); } else this.say(c, this.line(A.deal_no, c));
    } else if (q.k === 'lista') {
      if (!i) { (this.S.lista ||= []).push({ v: c.due, d: this.S.day }); c.due = 0; this.say(c, this.line(A.lista_yes, c)); this.emit('listed', { c }); } else this.say(c, this.line(A.lista_no, c)); c.t = 0;
    } else if (q.k === 'jump') i ? this.letIn(c) : this.sendBack(c);
    return true;
  },
  expire(c) { const q = c.ask; c.ask = null; if (q.k === 'jump') this.letIn(c); },
  others(c) { return this.waiting().filter(w => w !== c && !w.got.plate); },
  letIn(c) { c.jump = false; c.t = 0; for (const w of this.others(c)) w.wait += this.T.attitude.jump_cost; const w = this.others(c)[0]; if (w) this.say(w, this.line(this.L.att.jumped, w)); this.say(c, this.orderLine(c)); this.emit('order', { c }); this.assign(); },
  sendBack(c) {
    const D = this.D, A = this.L.att, w = this.others(c); c.jump = false; c.state = 'go'; c.t = 0; c.happy = true; this.say(c, this.line(A.jump_back, c)); (D.back ||= []).push({ at: D.ta + 11, o: c.o, look: c.look, flip: c.flip, i: D.next + .5, pat: c.pat });
    w.forEach((x, i) => { x.wait = Math.max(0, x.wait - this.T.attitude.jump_thanks); if (!i) this.say(x, this.line(A.jump_thanks, x)); }); this.emit('leave', { c });
  },
  comeBack(place) { const D = this.D, b = D.back.shift(), c = { id: D.nid++, place, i: b.i, o: b.o, state: 'walk', t: 0, wait: 0, look: b.look, flip: b.flip, reg: null, pat: b.pat, got: { plate: false, drink: !b.o.drink, early: false }, stage: 0 }; D.cust.push(c); this.emit('arrive', { c }); },
  // the picky one looks closely before taking the plate; true = handed back once
  sendsBack(c, p) {
    const a = c.att, A = this.L.att.picky_back; if (a?.t !== 'picky' || a.sent) return false; const D = this.D, bad = D.free || this.left('egg') ? p.eggs.filter(e => this.eggQ(e.s, c.o.egg) < 1) : [], m = p.main.q < .8 && (D.free || this.left(p.main.id) > 0); // never asks for food that is gone
    if (!bad.length && !m) return false;
    a.sent = 1; c.ask = null; c.wait = Math.max(0, c.wait - this.T.attitude.redo); this.say(c, m ? A.main : A[c.o.egg]); if (m) p.main = null; else p.eggs = p.eggs.filter(e => !bad.includes(e)); this.D.streak = 0; this.emit('wrong', { c, p }); this.emit('att', { c }); return true;
  },
  attServed(c, qual, left) {
    const a = c.att, W = this.T.attitude, A = this.L.att; c.ask = null; if (c.mood > 0) c.tip += 5; if (c.mood < 0) c.tip = Math.max(0, c.tip - 5); if (!a) return null;
    if (a.t === 'impatient' && left > .5 && c.stars >= 4) c.tip += W.fast_tip; if (a.t === 'picky' && qual > .97) { c.tip += W.picky_tip; return A.picky_good; }
    if (a.t === 'critic') { this.D.verdict = this.line(c.stars >= 5 ? A.verdict.good : c.stars >= 4 ? A.verdict.ok : A.verdict.bad, c); return [this.D.verdict]; } return c.stars >= 4 ? A.soft : null;
  },
  // the notebook: who said "lista muna" pays the next day, sometimes one day later
  payLista() { const S = this.S, L = S.lista ||= []; let v = 0; S.lista = L.filter(x => { if (x.d >= S.day) return true; if (!x.late && this.rnd() < .15) { x.late = 1; return true; } v += x.v; return false; }); S.money += v; S.earned += v; return v; },
  listaSum() { return (this.S.lista || []).reduce((a, x) => a + x.v, 0); }
};
