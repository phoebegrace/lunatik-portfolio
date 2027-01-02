// What is in the house: trays on the table, the ref and the sack behind them, the palengke between two days. Mixed into Game.
// Numbers come from data/restock.json (simulated in sim/RESTOCK.md). Portions are counted; rice in batches of sinangag.
// Save:  S.stock { food: portions carried over, good for one more day }, S.fresh { food: bought last night }, S.boughtFor = the day
//        they were bought for, S.debt = owed in the notebook, S.sv = share served yesterday, S.draft = basket not paid yet.
// Day:   D.tray / D.box / D.cap { food: in the tray / behind it / room in the tray }, D.send = what the neighbour is bringing.
const key = id => id === 'eggs' ? 'egg' : id;
export const trayOf = f => f === 'egg' ? 'eggs' : f === 'rice' ? 'rice' : 'raw:' + f;
export const Stock = {
  foodOf(f) { return this.X.foods[f] || { tray: 4, ref: 16, pack: 1, pack_price: Math.round(.85 * this.T.mains[f].cost), days: 2 }; },
  stockUp(D) { // fills the house for this day. A day nobody went to the palengke for (a save of an older version) gets a full ref as a gift
    const S = this.S, X = this.X, I = X.intro[D.d] || {}, big = D.def.n >= X.busy.from_customers ? X.busy.tray_times : 1; S.stock ||= {}; S.debt ||= 0; S.sv ??= 1;
    if (I.stock) { D.old = {}; D.fresh = { ...I.stock }; }
    else { if (S.boughtFor !== D.d) { S.fresh = this.portions(this.suggest(D.def, this.dayDef(D.d + 1), S.stock, S.sv)); S.boughtFor = D.d; } D.old = { ...S.stock }; D.fresh = { ...S.fresh }; }
    D.tray = {}; D.box = {}; D.cap = {}; D.trayT = {};
    for (const f of [...D.def.mains, 'egg', 'rice']) { const n = (D.old[f] || 0) + (D.fresh[f] || 0), t = I.trays?.[f], m = this.T.mains[f]; D.cap[f] = Math.max(t || 0, m && I.tray_max || Math.ceil(this.foodOf(f).tray * big)); D.tray[f] = Math.min(n, t ?? D.cap[f]); D.box[f] = n - D.tray[f]; }
    D.free = !!I.never_empty; D.paid = !I.charge; D.send = []; D.near = 0; D.refills = 0; D.gone = 0; D.asked = 0; D.lit = null;
  },
  portions(b) { const o = {}; for (const f in b) if (b[f]) o[f] = b[f] * this.foodOf(f).pack; return o; },
  left(f) { const D = this.D; f = key(f); return (D.tray[f] || 0) + (D.box[f] || 0); },
  charge(v) { const D = this.D; if (!D.paid && !D.free) D.cost += v; }, // from day 3 the food was paid at the palengke; day 1 is a present
  use(f) { const D = this.D; D.tray[f]--; if (D.free && D.tray[f] < 1) D.tray[f] = 1; },

  // ---- who gets what: portions nobody is waiting for yet (below 0 = somebody waits for food that is gone)
  freeOf(m) {
    const D = this.D, B = this.T.mains[m].burnt; let n = this.left(m) + D.warm.filter(w => w.id === m).length; for (const s of D.send) if (s.f === m) n += s.n;
    for (const p of D.pans) if (p.food?.type === 'main' && p.food.id === m) n += p.food.parts.filter(q => !q.sides.some(s => s >= B)).length;
    for (const p of D.plates) if (p.main?.id === m && p.main.q >= .5) n++;
    for (const c of this.needers(m)) n--; for (const b of D.back || []) if (b.o.main === m) n--; return n;
  },
  needers(m) { return this.D.cust.filter(c => c.o.main === m && !c.got.plate && !c.bye && (c.state === 'walk' || c.state === 'wait')); },
  others2(m) { return this.D.def.mains.filter(x => x !== m && this.freeOf(x) > 0); },
  pickOut(o, reg) { // the dish somebody wants is gone: most take another one, some walk on. Nobody is counted as lost for it
    const D = this.D, was = o.main; if (D.free || this.freeOf(was) > 0) return null; const alt = this.others2(was);
    if (!alt.length) { o.main = [...D.send.map(s => s.f), ...D.cust.filter(c => !c.got.plate).map(c => c.o.main)].find(m => D.def.mains.includes(m)) || was; return null; } // nothing at all: the neighbour helps
    D.asked++; if (!reg && this.rnd() >= this.X.ubos.takes_other) return { bye: was }; o.main = this.pick(alt); return { ubos: was };
  },
  ubosLine(c, list, was) { const F = this.F.mains[was], x = (F.ref && F.ref === 'Luncheon' ? F.ref : F.label).toLowerCase(), all = list.map(s => s.replace('{x}', x)), fit = all.filter(s => this.fill(s, c.o).length <= 45); return this.line(fit.length ? fit : all.slice(-1), c); },
  walkOn(c) { const D = this.D; D.gone++; c.state = 'go'; c.t = -.6; c.happy = true; c.ask = null; const p = this.plateOf(c); if (p) p.cust = 0; this.say(c, this.ubosLine(c, this.L.ubos.bye, c.bye || c.o.main)); this.emit('leave', { c }); this.assign(); },
  stockTick(dt) {
    const D = this.D; for (const s of [...D.send]) if (D.t >= s.at) { D.send.splice(D.send.indexOf(s), 1); const k = Math.min(s.n, Math.max(0, D.cap[s.f] - D.tray[s.f])); D.tray[s.f] += k; D.box[s.f] += s.n - k; this.emit('came', { f: s.f }); }
    if (D.free || (D.look = (D.look || 0) + dt) < .5) return; D.look = 0;
    for (const m of D.def.mains) { // burnt or dropped food broke a promise
      if (this.freeOf(m) >= 0) continue; const alt = this.others2(m), c = this.needers(m).filter(c => c.state === 'wait' && !c.jump && !c.ask && c.t > 1.5 && !(c.att?.t === 'phone' && !c.att.on) && this.plateOf(c)?.main?.id !== m).sort((a, b) => b.i - a.i)[0]; if (!alt.length || !c) continue;
      D.asked++; if (!c.reg && !this.plateOf(c)?.eggs.length && this.rnd() >= this.X.ubos.takes_other) { c.bye = m; this.walkOn(c); continue; }
      const o = c.o; o.main = this.pick(alt); o.price = this.price(o); c.ubos = m; c.mainT = D.t; c.wait = Math.max(0, c.wait - 15); this.say(c, this.ubosLine(c, this.L.ubos.other, m)); this.emit('changed', { c });
    }
  },
  // ---- refilling. id: a main, 'eggs' or 'rice' (the sack). True = something went into the tray, and the ref shuts
  takeRaw(id) {
    const D = this.D, f = key(id); if (!D || !(f in D.tray)) return false; const room = D.cap[f] - D.tray[f], n = D.free ? 0 : Math.min(room, D.box[f]);
    if (n <= 0) { this.emit('refill', { id, f, moved: 0, full: room <= 0 || D.free }); return false; }
    D.tray[f] += n; D.box[f] -= n; D.trayT[f] = D.t + .3; D.refills++; if (f !== 'rice') this.S.seen.refill = 1; this.emit('refill', { id, f, moved: n }); this.closeRef(); if (this.T.mains[f]) this.leftBehind('wrap', 'ulam', .4); return true;
  },
  // the tray is empty: shows where the food is, or asks the neighbour, or says that it is gone
  out(f) {
    const D = this.D; if (D.tray[f] > 0) return false;
    if (D.box[f] > 0) { this.emit('empty', { f }); if (f !== 'rice') { D.lit = 'tub:' + (f === 'egg' ? 'eggs' : f); this.openRef('ulam'); } }
    else if (D.send.some(s => s.f === f)) this.emit('no', { target: trayOf(f), text: 'Parating na' }); else if (this.canAsk(f)) this.askNext(f); else this.emit('no', { target: trayOf(f), text: 'Ubos na' });
    return true;
  },
  fetch(f) { // the same as a hint for the light ring; null = there is food in the tray
    const D = this.D; if (D.tray[f] > 0) return null; if (D.box[f] > 0) return f === 'rice' ? { t: 'sack', w: 'Kanin' } : { t: 'tub:' + (f === 'egg' ? 'eggs' : f), w: 'Refill' }; return this.canAsk(f) ? { t: trayOf(f), w: 'Pabili' } : null;
  },
  canAsk(f) { // only for what cannot be replaced: eggs, rice, or when every dish is gone
    const D = this.D; if (D.free || this.left(f) > 0 || D.send.some(s => s.f === f)) return false; const wait = D.cust.some(c => !c.got.plate && !c.bye && c.state !== 'go') || D.next < D.arr.length || D.back?.length;
    return f === 'egg' || f === 'rice' ? !!wait : this.freeOf(f) < 0 && !this.others2(f).length;
  },
  askPrice(f) { const N = this.X.neighbour, k = N.packs[f] ?? N.packs.main; return 5 * Math.ceil(k * this.foodOf(f).pack_price * N.price_times / 5); },
  askNext(f) { const D = this.D, S = this.S, N = this.X.neighbour, v = this.askPrice(f), cash = Math.min(Math.max(0, S.money), v); S.money -= cash; this.owe(v - cash); D.near += v; D.send.push({ f, n: (N.packs[f] ?? N.packs.main) * this.foodOf(f).pack, at: D.t + N.wait_s }); this.emit('sent', { f, v, owed: v - cash }); },
  owe(v) { const S = this.S; if (v > 0) S.debt = Math.min(this.X.credit.limit, (S.debt || 0) + v); },

  // ---- closing time: what was bought last night is good for one more day, older ulam is thrown out. Eggs and rice keep
  putAway() {
    const D = this.D, S = this.S, next = {}, bad = {}; let pesos = 0; for (const f of new Set([...Object.keys(D.old), ...Object.keys(D.fresh), ...Object.keys(D.tray)])) {
      const q = this.foodOf(f), old = D.old[f] || 0, fresh = D.fresh[f] || 0; let n = f in D.tray ? this.left(f) : old + fresh; for (const s of D.send) if (s.f === f) n += s.n;
      if (q.days) { const b = Math.min(old, Math.max(0, n - fresh)); if (b) { bad[f] = b; pesos += b * q.pack_price / q.pack; } n -= b; } if (n > 0) next[f] = n;
    }
    S.stock = next; S.fresh = {}; return { bad, pesos: Math.round(pesos) };
  },
  // ---- the palengke. A basket is { food: packs }
  suggest(def, after, have, served = 1) {
    const R = this.X.suggest, s = this.T.sinangag, out = {}, k = def.mains.length, n = def.n * Math.max(R.served_min, Math.min(1, served + R.served_add));
    def.mains.forEach((m, i) => { const p = k === 1 ? 1 : .75 / k + (i === k - 1 ? .25 : 0), z = after.mains.includes(m) ? R.spare_kept : R.spare_last_day; out[m] = this.packs(m, Math.round(n * p + z * Math.sqrt(n * p * (1 - p))), have); });
    out.egg = this.packs('egg', Math.ceil(n * (1 + .4 * def.extra)) + R.eggs_over, have); out.rice = this.packs('rice', Math.ceil((n * (1 + .6 * def.extra) - s.start_cups) / s.cups) + R.rice_over, have); return out;
  },
  packs(f, need, have) { const x = this.foodOf(f), h = have[f] || 0; return Math.max(0, Math.min(Math.ceil(Math.max(0, need - h) / x.pack), Math.floor((x.ref - h) / x.pack))); },
  basic(def, have) { // the small basket that is always possible, if need be on credit
    const R = this.X.credit, s = this.T.sinangag, out = {}, c = m => this.foodOf(m).pack_price / this.foodOf(m).pack, ms = [...def.mains].sort((a, b) => c(a) - c(b)).slice(0, R.basic_dishes), need = Math.ceil(R.basic_share * def.n) - def.mains.reduce((a, m) => a + (have[m] || 0), 0);
    for (const m of ms) out[m] = this.packs(m, (have[m] || 0) + Math.ceil(Math.max(0, need) / ms.length), have); out.egg = this.packs('egg', def.n, have); out.rice = this.packs('rice', Math.ceil(Math.max(0, def.n - s.start_cups) / s.cups), have); return out;
  },
  basketPrice(b) { let v = 0; for (const f in b) v += b[f] * this.foodOf(f).pack_price; return v; },
  marketDue() { const S = this.S; return !S.run && S.day >= 3 && !!S.stock && S.boughtFor !== S.day; },
  market() { // tomorrow's list with the suggested amounts filled in, cut down to what the box can pay
    const S = this.S, def = this.dayDef(S.day), have = S.stock || {}, list = [...def.mains, 'egg', 'rice'], full = this.suggest(def, this.dayDef(S.day + 1), have, S.sv ?? 1), base = this.basic(def, have), b = { ...full };
    while (this.basketPrice(b) > S.money) { const f = list.filter(f => b[f] > (base[f] || 0)).sort((x, y) => b[y] * this.foodOf(y).pack_price - b[x] * this.foodOf(x).pack_price)[0]; if (!f) break; b[f]--; }
    if (this.basketPrice(b) > S.money) for (const f of list) b[f] = Math.min(b[f], base[f] || 0);
    const d = S.draft?.d === S.day ? S.draft.buy : null; return { def, list, have, sug: b, buy: d && list.every(f => f in d) ? { ...d } : { ...b }, limit: Math.max(S.money, this.basketPrice(b)) };
  },
  canAdd(M, f) { const x = this.foodOf(f); return (M.have[f] || 0) + (M.buy[f] + 1) * x.pack <= x.ref && this.basketPrice(M.buy) + x.pack_price <= M.limit; },
  buyBasket(M) { const S = this.S, v = this.basketPrice(M.buy), cash = Math.min(S.money, v); S.money -= cash; this.owe(v - cash); S.earned -= v; S.fresh = this.portions(M.buy); S.boughtFor = S.day; S.draft = null; return { v, cash, owed: v - cash }; }
};
