// The rules of the game. No drawing and no page elements here: everything the player sees is derived from this state.
// The whole running day is plain data, so it can be saved and continued at any moment.
import { Attitude } from './attitude.js';
import { Stock } from './stock.js';
import { Trash } from './trash.js';
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const has = (S, id) => S.owned.includes(id);

export function newSave() {
  return { v: 1, day: 1, money: 0, owned: [], ease: 0, earned: 0, servedAll: 0, streakBest: 0, bestStars: 0, bestPlate: null, regulars: {}, endlessN: 0, seen: {}, att: {}, lista: [], stock: {}, fresh: {}, boughtFor: 0, debt: 0, sv: 1, draft: null, easeDone: true, run: null, set: {} };
}

export class Game {
  constructor(data, save) {
    this.T = data.tuning; this.F = data.foods; this.L = data.lines; this.X = data.restock; this.pics = data.pics; this.S = save; this.ev = []; this.on = () => {};
    const P = this.pics;
    this.mains = Object.keys(this.T.mains).filter(k => P['tray-' + k] && P[k + '-pan'] && P[k + '-plate']).sort((a, b) => this.T.mains[a].day - this.T.mains[b].day);
    this.drinkPic = {};
    for (const k in this.T.drinks) { const n = this.F.drinks[k]?.pics.find(n => P[n]); if (n) this.drinkPic[k] = n; }
    this.drinks = Object.keys(this.drinkPic).sort((a, b) => this.T.drinks[a].day - this.T.drinks[b].day);
    this.garlic = !!P['garlic-pan'];
  }
  get D() { return this.S.run; }
  get set() { return this.S.set; }
  emit(type, o = {}) { this.on(type, o); }
  rnd() { const D = this.D; D.rs = (D.rs + 0x6D2B79F5) | 0; let t = Math.imul(D.rs ^ (D.rs >>> 15), 1 | D.rs); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
  pick(a) { return a[Math.floor(this.rnd() * a.length)]; }

  // ------------------------------------------------ the day
  dayDef(d) {
    const T = this.T, S = this.S;
    let def = d <= 14 ? { ...T.days[d - 1] } : { d, n: S.endlessN || T.endless.start_n, open: T.endless.open, patience: T.endless.patience, drink: .65, extra: .25, change: .45, mains: [] };
    const open = this.mains.filter(k => T.mains[k].day <= d), fresh = open.filter(k => T.mains[k].day === d);
    let m = def.mains.filter(k => open.includes(k));
    for (const k of fresh) if (!m.includes(k)) m.push(k);
    const want = d > 14 ? T.endless.mains : Math.min(5, Math.max(def.mains.length, d === 1 ? 1 : 2));
    // endless days: one dish leaves and one comes in, the others stay, so little food is thrown out. Before: dishes of yesterday or tomorrow first
    const near = k => (T.days[d - 2]?.mains.includes(k) ? 0 : 20) + (T.days[d]?.mains.includes(k) ? 0 : 10), rest = d > 14 ? Array.from({ length: want }, (_, i) => open[(d + i) % open.length]) : open.filter(k => !m.includes(k)).map((k, i) => [near(k) + ((i + 1) * 7 + d * 5) % 11, k]).sort((a, b) => a[0] - b[0]).map(x => x[1]);
    while (m.length < want && rest.length) { const k = rest.shift(); if (!m.includes(k)) d > 14 ? m.push(k) : m.splice(fresh.length ? m.length - 1 : m.length, 0, k); }
    def.mains = m.slice(0, 5);
    def.drinks = this.drinks.filter(k => T.drinks[k].day <= d); // the ref holds every drink learned so far
    const e = T.easing; def.n = Math.max(4, Math.round(def.n * e.step_n ** S.ease)); def.patience *= e.step_patience ** S.ease; if (d > 1) def.patience += this.X.patience_add; // the walk to the ref
    return def;
  }
  // Everything as it was when this day began is kept in S.day0, so the day can be started again at any moment, also after a reload
  restartDay() {
    const S = this.S, D = S.run; if (!D) return false; let z = S.day0; if (!z || z.s.day !== D.d) { const s = JSON.parse(JSON.stringify({ ...S, run: null, day0: null, set: null })); s.money = Math.max(0, s.money - D.earned - (D.lista || 0)); z = { seed: undefined, s }; } // a day begun in an older version: today's takings are taken out again
    this.refill(z.s); this.startDay(z.seed); return true;
  }
  startOver() { this.refill(newSave()); } // a new game; the settings stay
  refill(s) { const S = this.S, set = S.set, n = JSON.parse(JSON.stringify(s)); for (const k in S) delete S[k]; Object.assign(S, n, { set, run: null }); }
  startDay(seed = (Date.now() & 0x7fffffff)) {
    { const S = this.S; S.run = null; delete S.day0; const s = JSON.parse(JSON.stringify(S)); delete s.set; S.day0 = { seed, s }; }
    const S = this.S, T = this.T, def = this.dayDef(S.day), n = def.n, gap = def.open / n;
    const pans = [{ id: 'kawaliA', kind: 'k' }, { id: 'egg_pan', kind: 'e' }];
    if (has(S, 'kawali2')) pans.push({ id: 'kawaliB', kind: 'k' });
    if (has(S, 'eggpan2')) pans.push({ id: 'burner3', kind: 'any' });
    S.run = { d: S.day, def, t: 0, ta: 0, rs: seed, next: 0, arr: [], cust: [], nid: 1, places: has(S, 'stools') ? 4 : 3, pans: pans.map(p => ({ ...p, low: false, food: null })), plates: [{ id: 'plateA' }, { id: 'plateB' }].map(p => ({ ...p, cust: 0, main: null, eggs: [], rice: 0, garnish: [] })), cups: T.sinangag.start_cups, riceQ: 1, warm: [], earned: 0, tips: 0, cost: 0, served: 0, lost: 0, passed: 0, streak: 0, streakTop: 0, stars: [], best: null, lines: {}, drawer: null, teach: S.day === 1 || S.reteach ? 1 : 0, over: false, lastTouch: 0, pour: null, ref: null, refN: 0, refOut: 0 };
    S.reteach = false;
    const D = this.D; this.stockUp(D); D.arr = Array.from({ length: n }, (_, i) => Math.max(.8, 2 + i * gap + (this.rnd() - .5) * .5 * gap));
    // regulars come about every second or third day, once their usual dish is on the board
    D.regs = this.F.regulars.filter(r => r.from <= S.day && def.mains.includes(r.main) && this.rnd() < .45).slice(0, 2).map((r, i) => ({ id: r.id, at: i === 0 && r.id === 'ruben' ? 0 : Math.floor(this.rnd() * n) }));
    D.atts = this.planAtts(n); D.back = []; D.lista = this.payLista();
    this.emit('day');
  }
  upAdvice() { return this.T.upgrades.filter(u => u.from_day <= this.S.day && !has(this.S, u.id) && (u.id !== 'ilaw' || this.pics['sign-lights'])); }
  buy(id) { const u = this.T.upgrades.find(u => u.id === id); if (!u || has(this.S, id) || this.S.money < u.price) return false; this.S.money -= u.price; this.S.owned.push(id); return true; }

  makeOrder(i) {
    const D = this.D, d = D.def, T = this.T, reg = D.regs.find(r => r.at === i), R = reg && this.F.regulars.find(r => r.id === reg.id);
    const o = { main: d.d === 1 || this.rnd() < .75 ? this.pick(d.mains) : d.mains[d.mains.length - 1], egg: d.d > 1 && this.rnd() < .5 ? 'luto' : 'malasado', rice: 1, eggs: 1, garnish: d.d > 1 && this.rnd() < .25 ? 'atchara' : 'pipino', drink: this.rnd() < d.drink ? this.pick(d.drinks) : null, change: this.rnd() < d.change };
    if (this.rnd() < d.extra) { if (this.rnd() < .6) o.rice = 2; else o.eggs = 2; }
    if (d.d === 1) { o.drink = i === 2 || (i > 2 && this.rnd() < .35) ? (d.drinks[0] || null) : null; }
    if (d.d === 2 && i === 1 && d.drinks.length) { o.drink = d.drinks[d.drinks.length - 1]; } // first pour
    if (d.d === 2 && i === 2) o.change = true;
    if (d.d === 2 && i === (D.regs.some(r => r.at === 0) ? 1 : 0)) o.main = d.mains[d.mains.length - 1]; // the tray that holds one portion: the first refill
    if (R) { o.main = R.main; o.egg = R.egg; o.rice = R.rice || 1; o.eggs = 1; o.garnish = R.garnish || 'pipino'; o.drink = d.drinks.includes(R.drink) ? R.drink : o.drink; if (R.exact) o.change = false; }
    if (!this.pics['garnish-' + o.garnish]) o.garnish = 'pipino';
    const u = this.pickOut(o, R); o.price = this.price(o);
    return { o, reg: u?.bye ? null : R || null, ...u };
  }
  arrive(place) {
    const D = this.D, i = D.next - 1, { o, reg, ubos, bye } = this.makeOrder(i), S = this.S;
    const looks = Object.keys(this.pics).filter(k => /^customer-[a-z]+$/.test(k)).map(k => k.slice(9)), used = D.cust.map(c => c.look);
    const free = looks.filter(l => !used.includes(l));
    const c = { id: D.nid++, place, i, o, state: 'walk', t: 0, wait: 0, look: reg && looks.includes(reg.look) ? reg.look : this.pick(free.length ? free : looks), flip: this.rnd() < .5, reg: reg ? reg.id : null, pat: D.def.patience * (.9 + this.rnd() * .22) * (has(S, 'fan') ? 1.12 : 1) * (reg?.patience || 1) * (this.set.long ? 1.5 : 1), got: { plate: false, drink: !o.drink, early: false }, stage: 0, ...(ubos && { ubos }), ...(bye && { bye }) };
    this.giveAtt(c); D.cust.push(c); return c;
  }
  fill(s, o) { const m = this.F.mains[o.main].say, M = m[0].toUpperCase() + m.slice(1), dr = o.drink ? this.F.drinks[o.drink].say : ''; return s.replace('{m}', m).replace('{M}', M).replace('{d}', dr).replace('{D}', dr && dr[0].toUpperCase() + dr.slice(1)).replace('{g}', o.garnish === 'atchara' ? 'atchara' : 'pipino'); }
  line(list, c) { const D = this.D, f = list.filter(x => !D.lines[x]), s = this.pick(f.length ? f : list); D.lines[s] = 1; return this.fill(s, c.o); }
  orderLine(c) {
    if (c.ubos) return this.ubosLine(c, this.L.ubos.other, c.ubos);
    const L = this.L.order, o = c.o, k = []; const n = c.reg ? this.S.regulars[c.reg] || 0 : 0;
    if (n >= 3) return L.usual[0];
    if (o.garnish === 'atchara') k.push('atchara'); if (o.rice > 1) k.push('rice'); if (o.eggs > 1) k.push('eggs'); if (o.drink) k.push('drink'); k.push(o.egg);
    return this.line(L[k[Math.floor(this.rnd() * k.length)]], c);
  }
  say(c, text) { c.sp = this.D.t; this.emit('say', { c, text }); }
  cust(id) { return this.D.cust.find(c => c.id === id); }
  waiting() { return this.D.cust.filter(c => c.state === 'wait' && !c.jump).sort((a, b) => a.i - b.i); }

  // ------------------------------------------------ time
  tick(dt) {
    const D = this.D; if (!D || D.over) return;
    D.t += dt; const T = this.T, S = this.S;
    const first = D.teach && D.served === 0 && D.d === 1; // the first plate is made without hurry
    const quiet = D.next > 0 && !D.cust.length && !D.back?.length && !D.pans.some(p => p.food); // nobody there and nothing to do: the street brings the next one sooner
    if (!(first && D.next > 0)) D.ta += quiet ? dt * 6 : dt;
    // arrivals: a free place, or they stand in the street up to 25 s
    const free = () => { const taken = D.cust.map(c => c.place); return [1, 0, 2, 3].find(q => q < D.places && !taken.includes(q)) ?? -1; };
    if (D.back?.length && D.ta >= D.back[0].at && free() >= 0) this.comeBack(free());
    while (D.next < D.arr.length && D.ta >= D.arr[D.next]) {
      const p = free();
      if (p < 0) { if (D.ta - D.arr[D.next] > 25) { D.next++; D.passed++; continue; } break; }
      D.next++; const c = this.arrive(p); this.emit('arrive', { c });
    }
    for (const c of [...D.cust]) {
      c.t += dt; this.attTick(c, dt);
      if (c.state === 'walk' && c.t > 1.1) { c.state = 'wait'; c.t = 0; if (c.bye) { this.walkOn(c); continue; } if (c.jump) { this.attLine(c, this.L.att.jumper); const J = this.L.att.jump; this.ask(c, 'jump', J.back, J.stay, 12); continue; } if (c.att?.t === 'phone') this.attLine(c, this.L.att.phone); else this.say(c, this.orderLine(c)); this.emit('order', { c }); this.assign(); }
      else if (c.state === 'wait') {
        if (c.jump) continue;
        if (!first && !(D.send.length && !c.got.plate)) c.wait += dt; // nobody gets cross while the neighbour is on the way
        const left = 1 - c.wait / c.pat, st = left > .5 ? 0 : left > .25 ? 1 : 2;
        if (st > c.stage) { c.stage = st; this.say(c, this.line(st === 1 ? this.L.wait : this.L.hurry, c)); this.emit('impatient', { c }); }
        if (left <= 0 && c.got.plate) { c.got.drink = true; c.o.drink = null; c.noDrink = 1; if (c.att) c.att.later = null; c.o.price = this.price(c.o); this.settle(c); } // has eaten: pays for the food, without the drink
        else if (left <= 0) this.leave(c, false);
        else if (has(S, 'katulong') && !this.set.noHelper && c.t > 6) this.helper(c);
      } else if (c.state === 'pay') {
        if (!c.change && !c.ask && c.t > 1.8) this.collect(c, 0);
        else if (c.att?.t === 'bill' && !c.late && D.drawer?.cust === c.id && (c.rush = (c.rush || 0) + dt) > this.T.attitude.rush) { c.late = 1; c.tip = 0; this.attLine(c, this.L.att.bill_late); }
      } else if (c.state === 'go' && c.t > 1.2) D.cust.splice(D.cust.indexOf(c), 1);
    }
    for (const p of D.pans) { this.cook(p, dt * (p.low ? .5 : 1)); if (first) this.spare(p); }
    if (D.pour && !D.pour.up) this.pouring(dt);
    if (D.pour?.up && (D.pour.wipe -= dt) <= 0) D.pour = null;
    if (D.ref) this.refTick(dt);
    this.stockTick(dt);
    if (D.next >= D.arr.length && !D.cust.length && !D.back?.length) this.endDay();
  }
  // ------------------------------------------------ the ref. D.ref = null (shut) or { half: 'drinks' | 'ulam', t: seconds open }
  refDrinks() { const D = this.D; return this.drinks.filter(k => k !== 'kape' && D.def.drinks.includes(k)); }
  openRef(half = 'drinks') { const D = this.D; if (!D || D.over) return false; if (D.ref) { if (D.ref.half === half) return true; D.ref.half = half; this.emit('ref', { on: true, half, turned: true }); return true; } D.ref = { half, t: 0 }; D.refN = (D.refN || 0) + 1; this.emit('ref', { on: true, half }); return true; }
  closeRef() { const D = this.D; if (!D?.ref) return false; const half = D.ref.half; D.ref = null; D.lit = null; this.emit('ref', { on: false, half }); return true; }
  refTick(dt) { // left open for long: it hums louder, somebody mentions it. It never costs anything
    const r = this.D.ref, T = this.T.ref; if (this.D.pour) return; r.t += dt;
    if (r.t > (r.hum || T.hum)) { r.hum = (r.hum || T.hum) + T.hum_again; this.emit('refhum'); }
    if (r.t > T.line && !r.said) { const c = this.waiting().find(c => !c.ask && this.D.t - (c.sp ?? -9) > 2.5); if (c) { r.said = 1; this.say(c, this.line(this.L.ref, c)); } }
  }
  cook(p, dt) {
    const f = p.food, T = this.T; if (!f) return;
    if (f.type === 'main') { const m = T.mains[f.id]; for (const q of f.parts) { const b = q.sides[q.down]; q.sides[q.down] += dt; const a = q.sides[q.down]; if (b < m.just && a >= m.just) this.ready(p, 'side'); if (b < m.burnt && a >= m.burnt) this.emit('burnt', { p }); } }
    else if (f.type === 'egg') for (const q of f.parts) { const b = q.s; q.s += dt; if (b < T.egg.malasado && q.s >= T.egg.malasado && this.wantsEgg('malasado')) this.ready(p, 'egg'); if (b < T.egg.luto && q.s >= T.egg.luto && !this.wantsEgg('malasado')) this.ready(p, 'egg'); if (b < T.egg.burnt && q.s >= T.egg.burnt) this.emit('burnt', { p }); }
    else { const r = T.sinangag, just = f.stage === 'garlic' ? r.garlic_just : r.toss_just, burn = f.stage === 'garlic' ? r.garlic_burnt : r.toss_burnt, b = f.s; f.s += dt; f.total += dt; if (b < just && f.s >= just) this.ready(p, 'rice'); if (b < burn && f.s >= burn) { f.q = 0; this.emit('burnt', { p }); } }
  }
  spare(p) { // while the first plate is being learned, food waits at its best instead of burning
    const f = p.food, e = this.T.egg; if (!f) return; if (f.type === 'main') { const m = this.T.mains[f.id], top = m.just + (m.dark - m.just) * .35; for (const q of f.parts) q.sides[q.down] = Math.min(q.sides[q.down], top); } else if (f.type === 'egg') for (const q of f.parts) q.s = Math.min(q.s, e.malasado + 1.5);
  }
  ready(p, what) { this.emit('ready', { p, what, help: this.helpOn }); }
  get helpOn() { return this.set.help ?? this.S.day <= 3; }

  // ------------------------------------------------ plates and orders
  plateOf(c) { return this.D.plates.find(p => p.cust === c.id); }
  assign() {
    const D = this.D;
    for (const c of this.waiting()) {
      if (c.got.plate || this.plateOf(c)) continue;
      const fr = D.plates.filter(p => !p.cust && !p.busy); if (!fr.length) return;
      const egg = e => this.eggQ(e.s, c.o.egg) === 1, fit = p => (p.main ? (p.main.id === c.o.main ? 3 : -5) : 0) + (p.eggs.length ? (p.eggs.every(egg) ? 1.5 : -2) : 0) - (p.eggs.length || p.rice ? 0 : .5) - (p.id === 'plateB' ? .1 : 0);
      fr.sort((a, b) => fit(b) - fit(a)); const p = fr[0];
      p.cust = c.id; // what was put here early and this order does not want moves to a plate that can use it
      if (p.main && p.main.id !== c.o.main) { const m = p.main, to = this.homeFor('main', m.id); p.main = null; if (to) { to.main = { ...m, t: D.t + .3 }; this.emit('fly', { kind: 'main', id: m.id, v: m.v, from: p.id, to: to.id }); } else if (this.warmRoom()) D.warm.push({ id: m.id, q: m.q, v: m.v }); else this.emit('aside', { p }); }
      for (const e of p.eggs.filter((e, i) => !egg(e) || i >= c.o.eggs)) { const to = this.homeFor('egg', e.s); p.eggs.splice(p.eggs.indexOf(e), 1); if (to) { to.eggs.push({ ...e, t: D.t + .3 }); this.emit('fly', { kind: 'egg', s: e.s, n: e.n, from: p.id, to: to.id }); } else this.emit('aside', { p, want: egg(e) ? '' : c.o.egg }); }
      if (p.rice > c.o.rice) p.rice = c.o.rice;
      p.garnish = p.garnish.filter(g => g === c.o.garnish);
      this.emit('assign', { p, c }); this.fromWarm(p, c);
    }
  }
  // cooked before anybody asked: it waits on a plate without an order
  idle(ok) { return this.D.plates.find(p => !p.cust && !p.busy && ok(p) && (p.main || p.eggs.length || p.rice || p.garnish.length)) || this.D.plates.find(p => !p.cust && !p.busy && ok(p)); }
  homeFor(kind, x) { return kind === 'main' ? this.byOrder().find(p => this.needs(p).main && this.plan(p).main === x) || this.idle(p => !p.main) : this.byOrder().find(p => this.needs(p).eggs && this.eggQ(x, this.plan(p).egg) === 1) || this.idle(p => !p.eggs.length); }
  warmRoom() { return has(this.S, 'bandeha') && this.D.warm.length < 2; }
  fromWarm(p, c) { const D = this.D, i = D.warm.findIndex(w => w.id === c.o.main); if (!p.main && i >= 0) { const w = D.warm.splice(i, 1)[0]; p.main = { ...w, t: D.t + .3 }; this.emit('fly', { kind: 'main', id: w.id, v: w.v, from: 'warmer', to: p.id }); } }
  plan(p) { const c = p.cust && this.cust(p.cust); return c && c.state === 'wait' ? c.o : null; }
  needs(p) { const o = this.plan(p); if (!o) return null; return { main: !p.main, eggs: Math.max(0, o.eggs - p.eggs.length), rice: Math.max(0, o.rice - p.rice), garnish: !p.garnish.includes(o.garnish) }; }
  full(p) { const n = this.needs(p); return !!n && !n.main && !n.eggs && !n.rice && !n.garnish; }
  byOrder() { return this.D.plates.filter(p => this.plan(p)).sort((a, b) => a.cust - b.cust); }
  swapTo(c) { // tapping a slip: its order takes the next free plate, or the emptier one
    const D = this.D; if (this.plateOf(c) || c.got.plate || c.state !== 'wait') return false;
    const e = D.plates.filter(p => !p.main && !p.eggs.length && !p.rice && !p.garnish.length)[0]; if (!e) return false;
    e.cust = c.id; this.emit('assign', { p: e, c }); this.fromWarm(e, c); return true;
  }
  wantsEgg(w) { return this.byOrder().some(p => this.needs(p).eggs && this.plan(p).egg === w) || this.waiting().some(c => !c.got.plate && !this.plateOf(c) && c.o.egg === w); }

  // ------------------------------------------------ hands
  q(sides, m) { const b = this.T.quality; return sides.map(s => s < m.half ? 0 : s < m.just ? .6 : s <= m.just + b.best_share * (m.dark - m.just) ? 1 : s < m.dark ? .8 : s < m.burnt ? .6 : 0).reduce((a, x) => a + x, 0) / sides.length; }
  eggQ(s, want) { const e = this.T.egg; if (s >= e.burnt) return 0; const ok = want === 'malasado' ? s >= e.malasado - .6 && s < e.luto : s >= e.luto && s < e.brown; return ok ? 1 : s >= e.brown ? .5 : .35; }
  touch() { if (this.D) this.D.lastTouch = this.D.t; }
  capOf(id) { return this.T.mains[id].cap + (has(this.S, 'kawalibig') ? 1 : 0); }
  no(target, text) { this.emit('no', { target, text }); return false; }

  putMain(id, panId) {
    const D = this.D, cap = this.capOf(id), m = this.T.mains[id]; let p; if (this.out(id)) return false;
    const ok = p => p && p.kind !== 'e' && (!p.food || (p.food.type === 'main' && p.food.id === id && p.food.parts.length < (p.kind === 'any' ? Math.min(2, cap) : cap)));
    if (panId) { p = D.pans.find(p => p.id === panId); if (!ok(p)) return this.no(panId); }
    else p = D.pans.find(p => p.food?.id === id && ok(p)) || D.pans.find(p => p.kind === 'k' && ok(p)) || D.pans.find(ok);
    if (!p) return this.no('raw:' + id, 'No free pan');
    if (!p.food) p.food = { type: 'main', id, parts: [] };
    p.food.parts.push({ sides: Array(m.turns).fill(0), down: 0, flips: 0, at: D.t + .22, n: D.nid++ });
    this.use(id); this.charge(m.cost); this.emit('put', { p, kind: 'main', id }); return true;
  }
  putEgg(panId) {
    const D = this.D, ok = p => p && p.kind !== 'k' && (!p.food || (p.food.type === 'egg' && p.food.parts.length < 2));
    let p = panId ? D.pans.find(p => p.id === panId) : D.pans.find(p => p.kind === 'e' && ok(p)) || D.pans.find(ok);
    if (this.out('egg')) return false; if (!ok(p)) return this.no(panId || 'eggs', panId ? '' : 'The egg pan is full');
    if (!p.food) p.food = { type: 'egg', parts: [] };
    p.food.parts.push({ s: 0, at: D.t + .3, n: D.nid++ }); this.use('egg'); this.charge(this.T.egg.cost); this.emit('put', { p, kind: 'egg' }); this.leftBehind('shells', p.id, .75); return true;
  }
  cupMax() { return has(this.S, 'sandok') ? 6 : 4; }
  putRice(panId) {
    const D = this.D, r = this.T.sinangag, g = D.pans.find(p => p.food?.type === 'rice' && p.food.stage === 'garlic');
    if (g && (!panId || panId === g.id)) return this.tapPan(g.id);
    if (this.out('rice')) return false; const ok = p => p && p.kind !== 'e' && !p.food;
    const p = panId ? D.pans.find(p => p.id === panId) : D.pans.find(p => p.kind === 'any' && ok(p)) || D.pans.find(ok);
    if (!ok(p)) return this.no(panId || 'rice', 'No free pan');
    if (D.cups >= this.cupMax()) return this.no('rice_pot', 'The rice pot is full');
    p.food = { type: 'rice', stage: this.garlic ? 'garlic' : 'toss', s: 0, k: 0, q: 1, total: 0, at: D.t + .2, n: D.nid++ };
    this.use('rice'); this.charge(r.cost_cup * r.cups); this.emit('put', { p, kind: this.garlic ? 'garlic' : 'rice' }); return true;
  }
  isBurnt(p) { const f = p.food, T = this.T; if (!f) return false; if (f.type === 'main') { const m = T.mains[f.id]; return f.parts.every(q => q.sides.some(s => s >= m.burnt)); } if (f.type === 'egg') return f.parts.every(q => q.s >= T.egg.burnt); return f.q <= 0; }
  scrape(panId) { const p = this.D.pans.find(p => p.id === panId); if (!p?.food) return; const f = p.food; p.food = null; p.warn = 0; this.emit('scrape', { p, f }); }

  // what a tap on this pan would do now; the same answer drives the tap, the light ring and the tests
  next(p) {
    const f = p.food, T = this.T; if (!f) return { do: 'none' };
    if (this.isBurnt(p)) return { do: 'scrape' };
    if (f.type === 'main') {
      const m = T.mains[f.id], lift = f.parts.filter(q => q.sides.every(s => s >= m.just) && !q.sides.some(s => s >= m.burnt)).sort((a, b) => Math.max(...b.sides) - Math.max(...a.sides))[0];
      const turn = f.parts.filter(q => q.sides[q.down] >= m.half && q.sides.some((s, i) => i !== q.down && s < m.just));
      const home = lift && (this.byOrder().find(pl => this.needs(pl).main && this.plan(pl).main === f.id) || (this.warmRoom() ? 'warmer' : null));
      if (lift && home) return { do: 'lift', part: lift, home };
      if (turn.length) return { do: 'turn', parts: turn, good: turn.some(q => q.sides[q.down] >= m.just) };
      const early = lift && this.idle(pl => !pl.main); if (early) return { do: 'lift', part: lift, home: early, early: true };
      if (lift) return { do: 'hold' };
      return { do: 'wait' };
    }
    if (f.type === 'egg') {
      const e = T.egg, q = [...f.parts].sort((a, b) => b.s - a.s).find(q => q.s < e.burnt); if (!q || q.s < e.set) return { do: 'wait' };
      const pl = this.byOrder().filter(pl => this.needs(pl).eggs);
      for (const r of [...f.parts].sort((a, b) => b.s - a.s)) { const fit = pl.find(x => this.eggQ(r.s, this.plan(x).egg) === 1); if (fit) return { do: 'lift', part: r, home: fit, good: true }; }
      if (!pl.length) { if (q.s < e.malasado - .6) return { do: 'wait' }; const early = this.idle(x => !x.eggs.length); return early ? { do: 'lift', part: q, home: early, early: true } : { do: 'hold' }; }
      if (q.s < e.luto) return pl.some(x => this.plan(x).egg === 'malasado') && q.s < e.malasado - .6 ? { do: 'wait' } : pl.some(x => this.plan(x).egg === 'luto') ? { do: 'wait' } : { do: 'lift', part: q, home: pl[0] };
      return { do: 'lift', part: q, home: pl.find(x => this.plan(x).egg === 'luto') || pl[0] };
    }
    const r = T.sinangag;
    if (f.stage === 'garlic') return f.s >= r.garlic_just ? { do: 'rice', good: true } : { do: 'wait' };
    if (f.s < r.toss_just) return { do: 'wait' };
    return f.k >= r.tosses ? { do: 'pot', good: true } : { do: 'toss', good: true };
  }
  tapPan(id) {
    const D = this.D, p = D.pans.find(p => p.id === id); if (!p) return; const f = p.food, n = this.next(p), r = this.T.sinangag;
    if (n.do === 'none') return this.no(id);
    if (n.do === 'scrape') { if (D.t - (p.warn || -9) < 2) { this.scrape(id); return true; } p.warn = D.t; return this.no(id, 'Burnt. Tap again to throw it away'); }
    if (n.do === 'lift') return this.lift(p, n.part, n.home);
    if (n.do === 'turn') { for (const q of n.parts) { const w = q.sides.map((s, i) => [i === q.down ? 1e9 : s, i]).sort((a, b) => a[0] - b[0])[0][1]; q.down = w; q.flips++; q.turn = D.t; } this.emit('turn', { p }); return true; }
    if (n.do === 'rice') { if (f.s > r.garlic_dark) f.q -= .2; f.stage = 'toss'; f.s = 0; f.at = D.t + .2; this.emit('put', { p, kind: 'rice' }); return true; }
    if (n.do === 'toss') { if (f.s > r.toss_dark) f.q -= .2; f.s = 0; f.k++; f.turn = D.t; this.emit('toss', { p }); return true; }
    if (n.do === 'pot') { if (D.cups >= this.cupMax()) return this.no(id, 'The rice pot is full'); if (f.s > r.toss_dark) f.q -= .2; D.riceQ = (D.riceQ * D.cups + f.q * r.cups) / (D.cups + r.cups); D.cups = Math.min(this.cupMax(), D.cups + r.cups); p.food = null; this.emit('fly', { kind: 'rice', from: id, to: 'rice_pot' }); this.emit('pot', { p }); return true; }
    this.emit('nudge', { p, text: n.do === 'hold' ? (f.type === 'egg' ? 'Both plates have an egg' : 'Both plates have a dish') : '' }); return false;
  }
  take(p, part) { p.food.parts.splice(p.food.parts.indexOf(part), 1); if (!p.food.parts.length) p.food = null; }
  lift(p, part, home) {
    const D = this.D, f = p.food;
    if (f.type === 'main') {
      const m = this.T.mains[f.id], q = this.q(part.sides, m), v = part.sides.reduce((a, s) => a + s, 0) / part.sides.length;
      if (home === 'warmer') { if (!this.warmRoom()) return false; D.warm.push({ id: f.id, q, v }); this.emit('fly', { kind: 'main', id: f.id, v, from: p.id, to: 'warmer' }); }
      else { if (home.main) return this.no(home.id, 'There is a dish on this plate already'); home.main = { id: f.id, q, v, t: D.t + .3 }; this.emit('fly', { kind: 'main', id: f.id, v, from: p.id, to: home.id }); }
    } else { if (home === 'warmer' || home.eggs.length >= 2) return this.no(p.id); home.eggs.push({ s: part.s, n: part.n, t: D.t + .3 }); const o = this.plan(home); if (o && this.eggQ(part.s, o.egg) < 1) this.emit('eggoff', { p: home, want: o.egg }); this.emit('fly', { kind: 'egg', s: part.s, n: part.n, from: p.id, to: home.id }); }
    this.take(p, part); this.emit('lift', { p }); return true;
  }
  // dragging food out of a pan: whatever its state, wherever the player lets go
  dragFood(panId, to) {
    const p = this.D.pans.find(p => p.id === panId), f = p?.food; if (!f) return false;
    if (to === panId) return this.tapPan(panId);
    if (to?.startsWith('can:')) return this.binFood(panId, to.slice(4));
    if (f.type === 'rice') return to === 'rice_pot' ? this.tapPan(panId) : false;
    const part = [...f.parts].sort((a, b) => f.type === 'egg' ? b.s - a.s : Math.min(...b.sides) - Math.min(...a.sides))[0];
    const pl = this.D.plates.find(x => x.id === to);
    if (pl) return this.lift(p, part, pl); if (to === 'warmer' && f.type === 'main') return this.lift(p, part, 'warmer');
    const q = this.D.pans.find(x => x.id === to); // from pan to pan
    if (q && !q.food && !(q.kind === 'e' && f.type === 'main') && !(q.kind === 'k' && f.type === 'egg')) { q.food = { ...f, parts: [part] }; this.take(p, part); this.emit('put', { p: q, kind: f.type, id: f.id }); return true; }
    return false;
  }
  addRice(plateId) {
    const D = this.D; if (D.cups < 1) return this.no('rice_pot', 'No more rice. Fry a new batch');
    const p = plateId ? D.plates.find(p => p.id === plateId) : this.byOrder().find(p => this.needs(p).rice) || this.idle(p => !p.rice); if (!p) return this.no('rice_pot');
    if (p.rice >= 2) return this.no(p.id); p.rice++; p.riceT = D.t + .3; p.riceQ = D.riceQ; D.cups--; this.emit('fly', { kind: 'cup', from: 'rice_pot', to: p.id }); this.emit('cup', { p }); return true;
  }
  addGarnish(g, plateId, quiet) {
    const D = this.D, p = plateId ? D.plates.find(p => p.id === plateId) : this.byOrder().find(p => this.needs(p).garnish && this.plan(p).garnish === g) || (quiet ? null : this.idle(p => !p.garnish.length));
    if (!p || p.garnish.includes(g)) return quiet ? false : this.no(g); p.garnish.push(g); p.garnishT = D.t + .25; this.emit('fly', { kind: 'garnish', id: g, from: g, to: p.id }); this.emit('garnish', { p }); return true;
  }
  clearPlate(id) { const p = this.D.plates.find(p => p.id === id); if (!p || !(p.main || p.eggs.length || p.rice || p.garnish.length)) return; Object.assign(p, { main: null, eggs: [], rice: 0, garnish: [] }); this.emit('scrape', { p }); }
  // ---- drinks
  wantsDrink(k) { return this.D.cust.filter(c => !c.got.drink && c.o.drink === k && c.state === 'wait').sort((a, b) => a.i - b.i)[0]; }
  drink(k, custId, helper) {
    const c = custId ? this.cust(custId) : this.wantsDrink(k); if (!c || c.got.drink || c.o.drink !== k || c.state !== 'wait') { if (c && custId) this.say(c, 'Hindi po yan yung order ko.'); return this.no('drink:' + k, c && custId ? '' : 'Walang umorder nito'); }
    c.got.drink = true; this.D.cost += this.T.drinks[k].cost; if (!c.got.plate && !c.got.early) { c.got.early = true; c.wait = Math.max(0, c.wait - 8); }
    this.emit('fly', { kind: 'drink', id: k, from: 'drink:' + k, to: 'cust:' + c.id }); this.emit('drink', { c, k }); if (k !== 'kape') { this.D.refOut = (this.D.refOut || 0) + 1; if (!helper) this.closeRef(); } this.settle(c); return true;
  }
  startPour(k) {
    const D = this.D; if (D.pour) return false; if (!this.wantsDrink(k)) return this.no('drink:' + k, 'Walang umorder nito'); D.pour = { k, s: D.pourKeep?.k === k ? D.pourKeep.s : 0 }; D.pourKeep = null; this.emit('pour', { on: true, k }); return true;
  }
  pouring(dt) { const D = this.D, r = D.pour, P = this.T.pour; r.s += dt; if (r.s > P.good_to + .15) { r.up = true; r.spill = true; r.wipe = 2; this.emit('spill'); } }
  endPour() {
    const D = this.D, r = D.pour, P = this.T.pour; if (!r || r.up) return; this.emit('pour', { on: false });
    if (r.s >= P.good_from) { D.pour = null; this.drink(r.k); }
    else { D.pour = null; D.pourKeep = { k: r.k, s: r.s }; this.emit('short', { k: r.k }); }
  }
  helper(c) { const o = c.o; if (!c.got.drink) { this.drink(o.drink, c.id, true); return; } const p = this.plateOf(c); if (p && this.needs(p)?.garnish) this.addGarnish(o.garnish, p.id, true); }

  // ------------------------------------------------ serving and money
  serve(plateId, custId) {
    const D = this.D, T = this.T, p = D.plates.find(p => p.id === plateId); if (!p) return false;
    const c = custId ? this.cust(custId) : p.cust && this.cust(p.cust); if (!c || c.state !== 'wait' || c.got.plate) return this.no(plateId);
    const o = c.o; if (!p.main && !p.eggs.length && !p.rice) return this.no(plateId);
    const miss = p.cust === c.id ? this.needs(p) : { main: !p.main, eggs: o.eggs - p.eggs.length, rice: o.rice - p.rice, garnish: !p.garnish.includes(o.garnish) };
    if (!custId && (miss.main || miss.eggs > 0 || miss.rice > 0 || miss.garnish)) { this.emit('missing', { c, miss }); return this.no(plateId); }
    const W = this.L.wrong; let bad = null, back = null;
    if (!p.main || p.main.id !== o.main) { bad = W.main; if (p.main) back = 'main'; } else if (p.main.q < .5) { bad = p.main.v > T.mains[o.main].dark ? W.burnt : W.raw; back = 'main'; }
    else if (miss.eggs > 0) bad = W.eggs; else if (miss.rice > 0) bad = W.rice; else if (miss.garnish) bad = W.garnish;
    else if (p.eggs.some(e => e.s >= T.egg.burnt)) { bad = W.burnt; back = 'eggs'; }
    if (bad) { c.wait += 5; if (back === 'main') p.main = null; if (back === 'eggs') p.eggs = []; D.streak = 0; this.say(c, this.fill(bad, o)); this.emit('wrong', { c, p }); return false; }
    if (this.sendsBack(c, p)) return false;
    const eq = p.eggs.reduce((a, e) => a + this.eggQ(e.s, o.egg), 0) / p.eggs.length, rq = .5 + .5 * clamp(p.riceQ ?? 1, 0, 1), qual = .5 * p.main.q + .3 * eq + .2 * rq, left = 1 - c.wait / c.pat;
    const off = p.main.q <= .7, over = p.main.v > T.mains[o.main].just * 1.2, stars = clamp(Math.round(1 + 3 * qual + (left > .4 ? 1.2 : left > .15 ? .6 : 0)), 1, off ? 3 : 5);
    c.got.plate = true; c.stars = stars; c.tip = stars === 5 ? 10 : stars === 4 ? 5 : 0; c.qual = qual;
    const nice = this.attServed(c, qual, left);
    const snap = { main: { ...p.main }, eggs: p.eggs.map(e => ({ s: e.s, n: e.n })), rice: p.rice, garnish: [...p.garnish], cust: 0, name: T.mains[o.main].name, q: qual };
    if (!D.best || qual > D.best.q || (qual === D.best.q && stars >= D.best.stars)) D.best = { ...snap, stars };
    if (qual > .97) { D.streak++; D.streakTop = Math.max(D.streakTop, D.streak); } else D.streak = 0;
    D.stars.push(stars); D.served++;
    this.say(c, nice ? this.line(nice, c) : off ? this.fill(over ? W.burnt : W.raw, o) : eq < .9 && eq > 0 ? this.fill(o.egg === 'malasado' ? W.egg_malasado : W.egg_luto, o) : this.line(stars >= 4 ? this.L.good : this.L.fine, c));
    c.spoke = D.t; this.emit('serve', { p, c, stars, snap }); Object.assign(p, { main: null, eggs: [], rice: 0, garnish: [], cust: 0 });
    if (D.teach && D.served >= 2 && D.d !== 1) D.teach = 0;
    this.assign(); this.settle(c); return true;
  }
  settle(c) {
    if (!c.got.plate) return; if (c.att?.later) { this.second(c); if (!c.got.drink) return; } if (!c.got.drink) { this.say(c, this.L.wrong.drink); return; }
    const o = c.o; c.state = 'pay'; c.t = 0; c.due = o.price; c.change = 0; c.given = o.price;
    if (o.change) { const up = [100, 200, 500].filter(v => v > o.price), g = up[this.rnd() < .7 || up.length < 2 ? 0 : 1]; c.given = g; c.change = g - o.price; }
    if (c.att?.t === 'bill') { c.given = this.S.day > 7 && this.rnd() < .4 ? 1000 : 500; c.change = c.given - o.price; }
    if (c.att?.t === 'lista') { this.emit('pay', { c }); this.attLine(c, this.L.att.lista); this.ask(c, 'lista', this.L.att.lista_ask.yes, this.L.att.lista_ask.no); return; }
    this.emit('pay', { c }); if (c.noDrink || this.D.t - (c.spoke ?? -9) > 1) this.say(c, c.noDrink ? this.L.no_drink[0] : this.line(c.change ? this.L.pay : this.L.exact, c)); if (c.change) this.openDrawer(c);
  }
  openDrawer(c) { const D = this.D; if (D.drawer || !c?.change) return; D.drawer = { cust: c.id, coins: [] }; this.emit('drawer', { on: true, c }); }
  closeDrawer() { if (this.D.drawer) { this.D.drawer = null; this.emit('drawer', { on: false }); } }
  coin(v) { const d = this.D.drawer; if (!d || d.coins.length > 14) return; d.coins.push(v); this.emit('coin', { v }); }
  bawi() { const d = this.D.drawer; if (d?.coins.length) { d.coins.pop(); this.emit('coin', { v: 0 }); } }
  sukli() {
    const D = this.D, d = D.drawer; if (!d) return; const c = this.cust(d.cust), sum = d.coins.reduce((a, b) => a + b, 0); if (!c) return this.closeDrawer();
    if (sum < c.change) { this.say(c, this.L.short[0]); this.emit('no', { target: 'sukli' }); return false; }
    let lost = 0; const b = c.att?.t === 'bill'; if (b && sum === c.change && !c.late) { c.tip += this.T.attitude.exact_tip; this.say(c, this.line(this.L.att.bill_exact, c)); }
    if (sum > c.change) { if (!b && this.rnd() < .5) this.say(c, this.L.over[0]); else lost = sum - c.change; }
    this.closeDrawer(); this.collect(c, lost); const n = D.cust.find(x => x.state === 'pay' && x.change); if (n) this.openDrawer(n); return true;
  }
  collect(c, lost) {
    const D = this.D, S = this.S, v = c.due + c.tip - lost; D.earned += v; D.tips += c.tip; S.money += v; if (c.reg) S.regulars[c.reg] = (S.regulars[c.reg] || 0) + (c.stars >= 4 ? 1 : 0);
    c.change = 0; this.emit('paid', { c, v, tip: c.tip }); this.leave(c, true);
  }
  leave(c, happy) {
    const D = this.D; c.state = 'go'; c.t = 0; c.happy = happy; c.ask = null; if (D.drawer?.cust === c.id) this.closeDrawer();
    if (!happy) { D.lost++; if (c.att?.t === 'critic') D.verdict = this.line(this.L.att.verdict.lost, c); this.say(c, this.line(this.L.leave, c)); const p = this.plateOf(c); if (p) p.cust = 0; this.emit('lost', { c }); }
    this.leftBy(c); this.emit('leave', { c }); this.assign();
  }
  endDay() {
    const D = this.D, S = this.S, T = this.T; if (D.over) return; D.over = true;
    const rent = Math.min(S.day <= 14 ? T.rent[S.day - 1] : T.rent[13], Math.floor(T.rent_max_share * D.earned / 5) * 5), cost = Math.round(D.cost / 5) * 5;
    // ingredients and rent are never more than the day's takings, so a poor day cannot make a debt
    const pay = Math.min(S.money, D.earned, cost + rent); S.money -= pay; const back = Math.min(S.debt || 0, S.money, Math.floor(D.earned * this.X.credit.repay_share)); S.money -= back; S.debt = (S.debt || 0) - back; const junk = this.trashPay(); S.money += junk; const keep = D.earned + junk - pay - back - D.near, bad = this.putAway();
    S.earned += keep; S.servedAll += D.served; S.streakBest = Math.max(S.streakBest, D.streakTop);
    S.sv = D.served / D.def.n; const e = T.easing, n = D.def.n; S.ease = D.lost > e.lost_share * n ? Math.min(e.max_steps, S.ease + 1) : D.lost === 0 ? Math.max(0, S.ease - 1) : S.ease;
    if (S.day >= 14) { const q = T.endless, sh = (D.lost + D.passed) / n; let m = S.endlessN || q.start_n; if (S.day > 14) m = sh <= q.good_lost_share ? Math.min(q.max_n, m + q.step_up) : sh > q.bad_lost_share ? Math.max(6, m - q.step_down) : m; S.endlessN = m; }
    const b = D.best; if (b && (!S.bestPlate || b.q >= S.bestPlate.q)) S.bestPlate = b;
    this.sum = { day: S.day, all: D.arr.length, earned: D.earned, tips: D.tips, cost, rent, pay, keep, served: D.served, lost: D.lost, passed: D.passed, gone: D.gone, trash: D.wst?.n ? { n: D.wst.n, ok: D.wst.ok, v: junk } : null, refills: D.refills, near: D.near, repaid: back, debt: S.debt, paidFood: D.paid || D.free, bad: bad.bad, badPesos: bad.pesos, best: b, verdict: D.verdict || '', back: D.lista || 0, lista: this.listaSum(), streak: D.streakTop, stars: D.stars.length ? D.stars.reduce((a, x) => a + x, 0) / D.stars.length : 0 };
    S.last = this.sum; S.day++; S.run = null; delete S.day0; this.emit('end', this.sum);
  }

  // ------------------------------------------------ what to do next (light ring on the first day, and after a pause without touch)
  hint(D = this.D) {
    if (!D || D.over) return null; const T = this.T, ps = D.pans; let w = this.waiting().find(c => this.plateOf(c)), p = w && this.plateOf(w);
    if (D.drawer) { const c = this.cust(D.drawer.cust), sum = D.drawer.coins.reduce((a, b) => a + b, 0), r = c ? c.change - sum : 0; if (r < 0) return { t: 'bawi', w: 'Bawi' }; if (r === 0) return { t: 'sukli', w: 'Sukli' }; const v = [200, 100, 50, 20, 10, 5].find(v => v <= r); return { t: 'money:' + v, w: '' }; }
    for (const q of ps) { const n = this.next(q); if (n.do === 'scrape') return { t: q.id, w: 'Itapon' }; if (n.do === 'lift') return { t: q.id, w: 'Hanguin' }; if (n.do === 'turn' && n.good) { const k = T.mains[q.food.id].cls; return { t: q.id, w: k === 'roll' ? 'Igulong' : k === 'stir' ? 'Haluin' : 'Baligtarin' }; } if (n.do === 'rice') return { t: q.id, w: 'Kanin' }; if (n.do === 'toss') return { t: q.id, w: 'Haluin' }; if (n.do === 'pot') return { t: q.id, w: 'Hanguin' }; }
    for (const c of this.waiting()) {
      p = this.plateOf(c); const n = p && this.needs(p); if (n && this.full(p)) return { t: p.id, w: 'Order!' };
      if (n?.main && !ps.some(q => q.food?.id === c.o.main) && ps.some(q => q.kind !== 'e' && !q.food)) return this.fetch(c.o.main) || { t: 'raw:' + c.o.main, w: this.F.mains[c.o.main].label };
      const ready = n?.main ? ps.filter(q => q.food?.type === 'egg').length : 0;
      if (n?.eggs && !ps.some(q => q.food?.type === 'egg') && !(D.d === 1 && D.served === 0 && n.main && !ps.some(q => q.food?.parts?.[0]?.flips))) return this.fetch('egg') || { t: 'eggs', w: 'Itlog' };
      if (n && n.rice) { if (D.cups > 0) { if (!n.main || D.served > 0) return { t: 'rice_pot', w: 'Kanin' }; } else if (!ps.some(q => q.food?.type === 'rice') && ps.some(q => q.kind !== 'e' && !q.food)) return this.fetch('rice') || { t: 'rice', w: 'Sinangag' }; }
      if (n && n.garnish && (!n.main || D.served > 0)) return { t: c.o.garnish, w: c.o.garnish === 'atchara' ? 'Atchara' : 'Pipino' };
      if (!c.got.drink) return { t: 'drink:' + c.o.drink, w: T.drinks[c.o.drink].kind === 'pour' && !this.set.easy ? 'Hold' : T.drinks[c.o.drink].name };
    }
    return null;
  }
}
Object.assign(Game.prototype, Attitude, Stock, Trash);
