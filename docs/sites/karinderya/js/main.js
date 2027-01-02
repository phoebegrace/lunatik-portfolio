import { Art, steamPic } from './art.js';
import { makeLayout } from './layout.js';
import { Game, newSave } from './game.js';
import { View } from './view.js';
import { isDrink } from './ref.js';
import { Sound } from './sound.js';
import { Input } from './input.js';
import * as store from './store.js';
import { Market } from './market.js';
import { trayOf } from './stock.js';
import { BIN } from './trash.js';
import { offline, startOffline, update, check } from './offline.js';
const $ = s => document.querySelector(s), json = u => fetch(u).then(r => { if (!r.ok) throw Error(u); return r.json(); });
const peso = v => '₱' + Math.round(v).toLocaleString('en-PH');
let mode = 'load', A, G, V, L, S, I, M, last = 0, acc = 0, ema = 16, tickTock = 0, saveAt = 0, speed = 1, late = null, ambientPaper;
const snd = new Sound();
const PAN = { kawaliA: -.4, egg_pan: -.45, kawaliB: .35, burner3: .4, rice_pot: .6, ref: .6, 'can:bio': .5, 'can:non': .7, plateA: 0, plateB: 0 };
const coarse = matchMedia('(pointer:coarse)');

// ------------------------------------------------ start
async function boot() {
  const [index, tuning, foods, lines, restock] = await Promise.all([json('img/index.json'), json('data/tuning.json'), json('data/foods.json'), json('data/lines.json'), json('data/restock.json')]);
  S = store.load() || newSave(); S.set = { calm: matchMedia('(prefers-reduced-motion:reduce)').matches, ...S.set };
  A = new Art(index, 'img/'); G = new Game({ tuning, foods, lines, restock, pics: index.pictures }, S); V = new View(A, G); V.calm = !!S.set.calm; G.on = onGame; snd.on = S.set.sound !== false;
  if (S.run && !runFits(S.run)) S.run = null; if (S.run) { S.run.pour = null; S.run.pourKeep = null; S.run.ref = null; S.run.lit = null; if (!S.run.tray) { G.stockUp(S.run); S.run.paid = S.run.d < 2; } } // a day begun in the version without trays: full trays, its food is paid in the evening as before
  await document.fonts?.load?.('700 16px Inter').catch(() => { });
  await A.load(need(), p => { $('#play').textContent = 'Loading ' + Math.round(p * 100) + '%'; });
  V.paper = paper(); I = new Input($('#stage'), api); mode = 'title'; $('#stage').hidden = false; relayout(); M = new Market({ G, A, V, S, peso, snd, shop, auto, save: () => store.save(S), start: startNext }); title(); buttons(); offline.on = offText; startOffline(); document.body.dataset.ready = 1;
}
function runFits(r) { return r.def.mains.every(m => G.mains.includes(m)) && r.def.drinks.every(d => G.drinkPic[d]); }
// the pictures this day needs; the others are fetched when their day comes
function need() {
  const D = S.run ? S.run.def : G.dayDef(S.day), P = Object.keys(A.p), out = P.filter(n => /^(bg-kitchen|counter|tarp|peg|estante|customer-[a-z]+(-cross)?$|egg|garnish-|garlic|rice|bin-empty|sinangag|ricepot|cup-suka|flame|tub-|tray-(egg|rice|empty)|plate$|kawali-|pan-|street-|steam-|smoke-|ref-|cold-|can-)/.test(n));
  if ((S.run?.d || S.day) > 1) out.push(...P.filter(n => /^(customer-[a-z]+-|w-)/.test(n)));
  for (const m of [...D.mains, 'tapa']) out.push(...P.filter(n => n === 'tray-' + m || n === 'bin-' + m || n.startsWith(m + '-') || n.startsWith(m + '2-'))); for (const d of D.drinks) out.push(G.drinkPic[d], ...(G.F.drinks[d].glass || []).filter(n => A.p[n]).slice(0, 1)); if (S.last?.best) out.push(S.last.best.main.id + '-plate'); return [...new Set(out)];
}
function paper() { const c = document.createElement('canvas'); c.width = 150; c.height = 200; const g = c.getContext('2d'), d = g.createImageData(150, 200); let r = 7; for (let i = 0; i < d.data.length; i += 4) { r = r * 16807 % 2147483647; const n = (r / 2147483647 - .5) * 7, y = (i / 600 | 0) / 200 * 9; d.data[i] = 247 - y + n; d.data[i + 1] = 242 - y + n; d.data[i + 2] = 229 - y * 1.2 + n; d.data[i + 3] = 255; } g.putImageData(d, 0, 0); return `url(${c.toDataURL()})`; }
const probe = document.createElement('div'); probe.style.cssText = 'position:fixed;visibility:hidden;padding:0 var(--r) var(--b) var(--l)'; document.body.append(probe);
function relayout() {
  const c = getComputedStyle(probe), W = innerWidth, H = innerHeight, upright = H > W; const t = $('#turn'); t.hidden = !upright; if (upright) { t.querySelector('p').textContent = coarse.matches ? 'Turn your phone sideways' : 'Make the window wider'; if (A?.has('plate') && !t._d) { t._d = 1; V.drawTo(t.querySelector('canvas'), demo()); } if (mode === 'play' || mode === 'count') pause('turn'); return; }
  if (!V || mode === 'load') return; L = makeLayout(W, H, { l: parseFloat(c.paddingLeft) || 0, r: parseFloat(c.paddingRight) || 0, b: parseFloat(c.paddingBottom) || 0 }, G.D ? G.D.places : 3, !!S.set.left); V.build(L); drawer(); still(); if (mode === 'pause' && late === 'turn') { late = null; resume(); }
}
function still() { if (G.D) V.frame(performance.now() / 1000, 0); hud(); }
const demo = () => ({ main: { id: 'tapa', v: 8.4 }, eggs: [{ s: 7 }], rice: 1, garnish: ['pipino'] });
function title() {
  mode = 'title'; if (G.D?.ref) { G.D.ref = null; snd.fridge(false); } snd.hold(false); show('title'); const r = S.run; $('#play').disabled = false; $('#play').textContent = r || S.day > 1 ? `Day ${r ? r.d : S.day}` : 'Play'; $('#t-line').textContent = r ? 'Your day is saved. Continue where you stopped.' : S.day > 1 ? `${G.marketDue() ? 'Palengke first. ' : ''}${peso(S.money)} in the box.` : 'Fry, plate and serve breakfast.';
  V.drawTo($('#title canvas'), demo()); document.body.classList.add('closed'); ['#buttons', '#hud', '#slips', '#says', '#asks'].forEach(s => $(s).style.visibility = 'hidden'); update();
}
offline.mayReload = () => mode === 'title';
function offText() { const t = { ready: 'Ready to play offline', load: `Saving for offline play, ${offline.pct}%` }[offline.state] || ''; $('#t-off').textContent = t; $('#m-off').textContent = t; }
function show(id) { for (const k of ['title', 'menu', 'sum', 'count', 'cred', 'home', 'mkt', 'sure']) $('#' + k).hidden = k !== id; if (id && id !== 'count' && I?.byKey) setTimeout(() => $('#' + id).querySelector('.big')?.focus({ preventScroll: true }), 30); }
async function play() {
  snd.wake(); if (G.marketDue() || (!S.run && S.extra)) return market(); $('#play').disabled = true; if (!S.run) { await ready(); G.startDay(); } relayout(); ['#buttons', '#hud', '#slips', '#says', '#asks'].forEach(s => $(s).style.visibility = ''); store.save(S);
  if ($('#turn').hidden) { if (S.run.t > 0) resume(); else go(); } else { mode = 'pause'; late = 'turn'; show(); }
  if (navigator.storage?.persist && S.day > 1) navigator.storage.persist().catch(() => { });
}
async function market() { mode = 'mkt'; await ready(); await A.load(['palengke']); M.open(); if (!G.marketDue() && !M.extra()) return startNext(); show('mkt'); store.save(S); }
async function ready() { const n = need(); const f = A.files(n).filter(f => !A.im.has(f)); if (f.length) { $('#s-next').textContent = 'Loading'; await A.load(n); } A.drop(n); }
function go() { mode = 'play'; show(); document.activeElement?.blur?.(); last = performance.now(); snd.hold(true); requestAnimationFrame(loop); }
function pause(why) { if (mode !== 'play' && mode !== 'count') return; clearTimeout(count.t); if (G.D?.pour && !G.D.pour.up) { G.D.pourKeep = { k: G.D.pour.k, s: G.D.pour.s }; G.D.pour = null; snd.pour(false); } I.release(); mode = 'pause'; late = why; snd.hold(false); store.save(S); V.ring(null); still(); if (why !== 'turn') { openMenu('Paused'); } else show(); }
function resume() { if (!$('#turn').hidden) { late = 'turn'; show(); return; } mode = 'count'; show('count'); document.activeElement?.blur?.(); count(3); }
function count(n) { if (n < 1) return go(); $('#count b').textContent = n; count.t = setTimeout(() => count(n - 1), 650); }

// ------------------------------------------------ the loop
function loop(t) {
  if (mode !== 'play') return; requestAnimationFrame(loop); const raw = t - last; last = t; if (raw <= 0) return; const dt = Math.min(.1, raw / 1000); ema += (raw - ema) * .05;
  let left = dt * speed; while (left > 0 && G.D && !G.D.over) { const s = Math.min(.05, left); G.tick(s); left -= s; } const D = G.D; if (!D) return;
  if (!(ema > 24 && (tickTock ^= 1))) V.frame(t / 1000, ema > 24 ? dt * 2 : dt); // a slow phone paints the pans every second frame
  if (D.pour && !D.pour.up) snd.pourLevel(Math.min(1, D.pour.s / G.T.pour.full));
  acc += dt; if (acc > .1) { for (const p of D.pans) snd.sizzle(p.id, L.left ? -PAN[p.id] : PAN[p.id], V.heat(p)); snd.ambient(acc, S.owned.includes('fan')); hud(); guide(); acc = 0; }
  if (t > saveAt) { saveAt = t + 10000; store.save(S); }
}
function hud() { const D = G.D; if (!D) return; const m = peso(S.money), x = Math.min(1, D.ta / D.def.open) * 240 + 360, c = Math.floor(x / 60) + ':' + String(Math.floor(x % 60)).padStart(2, '0'); if ($('#money').textContent !== m) $('#money').textContent = m; if ($('#clock').textContent !== c) $('#clock').textContent = c; const li = G.listaSum(), le = $('#lista'); le.hidden = !li; if (li) { const q = 'Lista ' + peso(li); if (le.textContent !== q) le.textContent = q; } const s = $('#sound'); s.setAttribute('aria-pressed', snd.on); s.setAttribute('aria-label', snd.on ? 'Sound on' : 'Sound off'); s.dataset.k = 'sound'; $('#pause').dataset.k = 'pause'; }
const busy = D => D.pans.some(p => /lift|turn|scrape|rice|toss|pot/.test(G.next(p).do));
function guide() { // a soft light on the next thing to touch: always for the first plate, later only when the player is stuck or meets something new
  const D = G.D, idle = D.t - D.lastTouch; let h = G.hint(); let on = false; if (h) { const pour = h.t.startsWith('drink:') && G.T.drinks[h.t.slice(6)].kind === 'pour'; if (D.teach && D.served === 0 && D.next === 1) on = idle > .35; else if (D.teach) on = idle > 6; else if (D.drawer && !S.seen.drawer) on = idle > 1.5; else if (pour && !S.seen.pour) on = idle > 3; else if (G.helpOn) on = idle > 9; } 
  // the first sinangag of the first day: garlic, rice, toss, pot. Garlic burns fast, so nobody has to find this out alone
  if ((!on || !busy(D)) && D.d === 1 && !S.seen.rice && D.served && !D.pour && !D.drawer && !D.ref) { const r = D.pans.find(p => p.food?.type === 'rice'), c = !r && h?.w !== 'Order!' && D.cups < 1 && idle > 1.5 && D.pans.some(p => p.kind !== 'e' && !p.food) && G.waiting().some(c => G.needs(G.plateOf(c) || {})?.rice); if (r && idle > .6) { const n = G.next(r).do, w = { rice: 'Kanin', toss: 'Haluin', pot: 'Hanguin' }[n]; if (w) { h = { t: r.id, w }; on = true; } } else if (c) { h = G.fetch('rice') || { t: 'rice', w: 'Sinangag' }; on = true; } }
  // the first cold drink of every day: the light shows the ref, then the drink on its shelf
  if (!on && !D.refOut && !D.pour && !D.drawer && idle > .8 && (D.ref || !busy(D))) { const c = G.waiting().find(c => !c.got.drink && isDrink('drink:' + c.o.drink)); if (c) { h = { t: 'drink:' + c.o.drink, w: !S.set.easy && G.T.drinks[c.o.drink].kind === 'pour' ? 'Hold' : V.refLabel('drink:' + c.o.drink) }; on = true; } }
  // the tub behind an empty tray; the first time it is shown without waiting, as soon as no pan needs a hand
  if (D.ref && D.lit) { h = { t: D.lit, w: 'Refill' }; on = true; }
  else if (!on && !S.seen.refill && !D.free && !D.pour && !D.drawer && idle > .8 && !busy(D)) { const f = [...D.def.mains, 'egg'].find(f => D.tray[f] < 1 && D.box[f] > 0); if (f) { h = G.fetch(f); on = true; } }
  // something to throw away, until both cans are known: first the thing, then its can. After a wrong one the light shows the right can
  const w = D.waste; if (!on && w && D.t > w.at && (!S.seen[BIN[w.k]] || w.back) && !D.pour && !D.drawer && !D.ref && idle > (w.back ? .3 : .8) && !busy(D)) { h = D.picked || w.back ? { t: 'can:' + BIN[w.k], w: 'Dito' } : { t: 'waste', w: 'Itapon' }; on = true; }
  if (on && h.t.startsWith('tub:') && !V.refSees(h.t)) h = D.ref ? { t: 'ref:switch', w: 'Ulam' } : { t: 'ulam', w: 'Refill' };
  if (on && isDrink(h.t) && !V.refSees(h.t)) h = D.ref ? { t: 'ref:switch', w: 'Inumin' } : { t: 'ref', w: 'Ref' }; else if (on && D.ref && /^(rice_pot|sack|drink:kape|can:.*)$/.test(h.t)) on = false; // behind the open door
  V.ring(on ? h : null);
}
function drawer() {
  const e = $('#drawer'), d = G.D?.drawer; if (!d) { e.hidden = true; e.textContent = ''; return; } const c = G.cust(d.cust), sum = d.coins.reduce((a, b) => a + b, 0);
  if (!e.children.length || e._l !== L) { e._l = L; e.textContent = ''; const r = L.r.raw1, q = L.r.warmer, x = Math.min(r[0], L.r.raw2[0]), p = 3; Object.assign(e.style, { left: x - p + 'px', top: L.oy - p + 'px', width: Math.abs(L.r.raw2[0] - L.r.raw1[0]) + r[2] + 2 * p + 'px', height: r[1] + r[3] - q[1] + 2 * p + 'px' }); const add = (k, html, lab) => { const b = document.createElement('button'), z = L.r[k]; b.type = 'button'; b.dataset.k = k; b.innerHTML = html; b.setAttribute('aria-label', lab); Object.assign(b.style, { left: z[0] - x + p + 'px', top: z[1] - L.oy + p + 'px', width: z[2] + 'px', height: z[3] + 'px' }); e.append(b); }; for (const v of [200, 100, 50]) add('money:' + v, `<span class="tok bill b${v}">${v}</span>`, v + ' pesos'); for (const v of [20, 10, 5]) add('money:' + v, `<span class="tok coin c${v}">${v}</span>`, v + ' pesos'); add('bawi', '<span class="act">Bawi</span>', 'Take the last one back'); add('sukli', '<span class="act"><span>Sukli</span><small></small></span>', 'Give change'); }
  e.hidden = false; e.querySelector('small').textContent = G.helpOn && c ? `₱${sum} / ${c.change}` : '₱' + sum; e.querySelector('[data-k=sukli]').setAttribute('aria-label', `Give change, ${sum} pesos so far`);
}

// ------------------------------------------------ what fingers and keys can do
const api = {
  wake: () => { snd.wake(); }, playing: () => mode === 'play', esc: () => mode === 'play' ? (G.closeRef() || pause('user')) : !$('#sure').hidden ? $('#y-no').click() : mode === 'pause' && !$('#menu').hidden ? resume() : 0,
  away(k) { const D = G.D; V.byKey = false; if (mode === 'play' && D?.ref && !(D.pour && !D.pour.up) && !/^(sound|pause)$/.test(k || '')) { G.touch(); G.closeRef(); } }, // a touch anywhere outside shuts the door
  press(k) { const e = $(`#buttons [data-k="${k}"]`); if (e && mode === 'play') G.touch(); }, release() { },
  pours: k => k.startsWith('drink:') && mode === 'play' && !S.set.easy && G.T.drinks[k.slice(6)].kind === 'pour' && !!V.glassOf(k.slice(6)), pourStart: k => { G.touch(); return G.startPour(k.slice(6)); }, pourEnd: () => G.D && G.endPour(),
  low(k) { const p = G.D?.pans.find(p => p.id === k); if (!p || mode !== 'play') return; G.touch(); p.low = !p.low; V.toast(k, p.low ? 'Low fire' : 'Full fire'); snd.gas(PAN[k]); }, clear(k) { if (mode === 'play') G.clearPlate(k); },
  tap(k) {
    if (k === 'sound') { S.set.sound = !snd.on; snd.set(S.set.sound); hud(); store.save(S); return; } if (k === 'pause') return pause('user'); if (mode !== 'play' || !G.D) return; G.touch(); const [a, b] = k.split(':');
    if (a === 'raw') G.putMain(b); else if (k === 'eggs') G.putEgg(); else if (k === 'rice') G.putRice(); else if (V.pans[k]) G.tapPan(k); else if (k === 'pipino' || k === 'atchara') G.addGarnish(k); else if (k === 'rice_pot') G.addRice(); else if (a === 'drink') G.drink(b); else if (k === 'ref') G.openRef('drinks'); else if (k === 'ulam') G.openRef('ulam'); else if (k === 'ref:switch') G.openRef(G.D.ref?.half === 'ulam' ? 'drinks' : 'ulam'); else if (a === 'tub') G.takeRaw(b); else if (k === 'sack') G.takeRaw('rice'); else if (a === 'money') G.coin(+b); else if (k === 'bawi') G.bawi(); else if (k === 'sukli') G.sukli();
    else if (k === 'waste') { G.D.picked = 1; V.binGlow(); snd.soft(0); } else if (a === 'can') G.throwTo(b);
    else if (V.plates[k]) { const p = G.D.plates.find(p => p.id === k); if (p.cust) G.serve(k); else G.no(k); } else if (a === 'rep') { const [, id, i] = k.split(':'); G.answer(+id, +i); } else if (a === 'cust') { const c = G.cust(+b); if (!c) return; if (c.jump) return G.answer(c.id, 0); if (c.state === 'pay') return G.D.drawer?.cust === c.id ? G.closeDrawer() : (G.closeDrawer(), G.openDrawer(c)); const p = G.plateOf(c); if (p && !c.got.plate) G.serve(p.id); else if (!c.got.plate) G.swapTo(c); else V.missing(c, {}); }
    else if (a === 'slip') { const c = G.cust(+b); if (!c) return; if (c.state === 'pay') return api.tap('cust:' + b); const p = G.plateOf(c); if (!p && !G.swapTo(c)) V.toast(k, 'Both plates are taken'); } else if (k === 'warmer') { const D = G.D; for (const p of G.byOrder()) G.fromWarm(p, G.cust(p.cust)); }
  },
  bind(c, shift) { const D = G.D; if (!D) return null; const n = /^(Digit|Numpad)(\d)$/.exec(c)?.[2]; if (D.drawer) { if (n >= 1 && n <= 6) return 'money:' + [200, 100, 50, 20, 10, 5][n - 1]; if (c === 'Backspace') return 'bawi'; if (c === 'Enter') return 'sukli'; } if (n && D.ref) { const q = V.refHas(), l = D.ref.half === 'ulam' ? q.ulam.map(m => 'tub:' + m) : q.drinks.map(d => 'drink:' + d); return l[(+n || 10) - 1] || null; } if (n === '1') return 'rice'; if (n === '2') return 'eggs'; if (n >= 3 && D.def.mains[n - 3]) return 'raw:' + D.def.mains[n - 3]; const p = { KeyQ: 'kawaliA', KeyW: 'kawaliB', KeyE: 'egg_pan', KeyR: 'burner3' }[c]; if (p) return V.pans[p] ? (shift ? 'low:' : '') + p : null; if (c === 'KeyF' || c === 'KeyB') { V.byKey = true; const h = c === 'KeyF' ? 'drinks' : 'ulam'; if (D.ref?.half === h) { G.closeRef(); return null; } return h === 'drinks' ? 'ref' : 'ulam'; } if (c === 'KeyK') return D.def.drinks.includes('kape') ? 'drink:kape' : null; return { Space: 'rice_pot', KeyG: 'pipino', KeyH: 'atchara', KeyZ: 'plateA', KeyX: 'plateB', KeyN: 'can:bio', KeyD: 'can:non' }[c] || (/^Key[CV]$/.test(c) ? D.cust.filter(q => q.ask).map(q => `rep:${q.id}:${c === 'KeyC' ? 0 : 1}`)[0] : null) || null; },
  dragStart(k) { // returns the loose picture under the finger
    if (mode !== 'play') return null; const [a, b] = k.split(':'), D = G.D; let o = null; if (D.tray[k === 'eggs' ? 'egg' : k === 'rice' ? k : b] < 1 && /^(raw:|eggs$|rice$)/.test(k)) return null; if (a === 'raw') o = { kind: 'main', id: b, v: 0, raw: true, sc: .8 }; else if (k === 'eggs') o = { kind: 'shell' }; else if (k === 'rice') o = { kind: 'rice', white: true }; else if (k === 'rice_pot') { if (D.cups > 0) o = { kind: 'cup' }; } else if (k === 'pipino' || k === 'atchara') o = { kind: 'garnish', id: k }; else if (a === 'drink') o = { kind: 'drink', id: b }; else if (a === 'tub') o = { kind: 'tub', id: b }; else if (k === 'sack') o = { kind: 'sack' }; else if (k === 'waste') { if (D.waste && D.t > D.waste.at) { o = { kind: 'waste', id: D.waste.k }; V.binGlow(); } } else if (V.pans[k]) { const f = D.pans.find(p => p.id === k).food; if (f?.type === 'main') { const q = f.parts[0], m = G.T.mains[f.id]; o = { kind: 'main', id: f.id, v: V.shown(q, m), raw: true, sc: .9 }; } else if (f?.type === 'egg') o = { kind: 'egg', s: f.parts[0].s, n: f.parts[0].n }; else if (f?.type === 'rice' && f.stage !== 'garlic') o = { kind: 'rice' }; } else if (V.plates[k]) { const p = D.plates.find(p => p.id === k); if (p.main || p.eggs.length || p.rice) o = { kind: 'plate', p }; }
    return o && V.sprite(o);
  },
  drop(k, to, x, y) {
    if (mode !== 'play' || !G.D) return; G.touch(); const [a, b] = k.split(':'), pan = to && V.pans[to], pl = to && V.plates[to]; if (to === k && !pan) return pl ? 0 : api.tap(k); const up = y < L.oy;
    if (a === 'raw') pan ? G.putMain(b, to) : 0; else if (k === 'eggs') pan ? G.putEgg(to) : 0; else if (k === 'rice') pan ? G.putRice(to) : 0; else if (k === 'rice_pot') pl ? G.addRice(to) : 0; else if (k === 'pipino' || k === 'atchara') pl ? G.addGarnish(k, to) : 0;
    else if (k === 'waste') to?.startsWith('can:') ? G.throwTo(to.slice(4)) : 0; else if (V.plates[k] && to?.startsWith('can:')) G.binFood(k, to.slice(4));
    else if (a === 'tub' || k === 'sack') G.takeRaw(b || 'rice');
    else if (a === 'drink') { if (to?.startsWith('cust:') || to?.startsWith('slip:')) G.drink(b, +to.slice(5)); else if (up) G.drink(b); } else if (V.pans[k]) G.dragFood(k, to); else if (V.plates[k]) { if (to?.startsWith('cust:') || to?.startsWith('slip:')) G.serve(k, +to.slice(5)); else if (up) G.serve(k); }
  }
};

// ------------------------------------------------ what happens in the game, seen and heard
function onGame(t, o) {
  const pn = o.p ? (L?.left ? -1 : 1) * (PAN[o.p.id] || 0) : 0, live = s => $('#live').textContent = s;
  const pc = o.c && L ? (L.cust[o.c.place][0] / L.W - .5) * 1.4 : 0;
  if (t === 'say') V.say(o.c, o.text); else if (t === 'att') snd.voice(o.c.att?.t || '', o.c.look, pc); else if (t === 'drum') snd.drum(pc); else if (t === 'answer') snd.soft(pc); else if (t === 'changed') { snd.paper(); V.syncSlips(); V.fitAll(); live(V.slipEl.get(o.c.id)?.getAttribute('aria-label') || ''); } else if (t === 'listed') { snd.paper(); hud(); }
  else if (t === 'no') { const v = V.pans[o.target]; if (v) v.shake = performance.now() / 1000; if (o.text) V.toast(o.target, o.text); snd.soft(0); }
  else if (t === 'nudge') { V.pans[o.p.id].shake = performance.now() / 1000; snd.nudge(pn); if (o.text) V.toast(o.p.id, o.text); }
  else if (t === 'put') { const p = o.p; if (p.kind !== undefined && V.pans[p.id].flameOn <= 0) snd.gas(pn); if (o.kind === 'egg') { snd.crack(pn); } else setTimeout(() => snd.drop(pn), 190); const from = o.kind === 'egg' ? 'eggs' : o.kind === 'main' ? 'raw:' + o.id : 'rice'; if (o.kind === 'main') V.fly({ kind: 'main', id: o.id, v: 0, raw: true, sc: .8, from, to: p.id, ms: 210 }); else if (o.kind === 'rice') V.fly({ kind: 'rice', white: true, from, to: p.id, ms: 210 }); else if (o.kind === 'egg') { V.fly({ kind: 'shell', from, to: p.id, ms: 150 }); setTimeout(() => V.pans[p.id] && V.crackOpen(p.id), 140); } }
  else if (t === 'turn') snd.turn(pn); else if (t === 'toss') snd.toss(pn); else if (t === 'scrape') { snd.scrapeS(pn); snd.scrapeS(pn); binned(o.f, o.p.id); live('Thrown away'); } else if (t === 'lift') { snd.scrapeS(pn); setTimeout(() => snd.soft(0), 290); } else if (t === 'pot') { S.seen.rice = 1; snd.scrapeS(pn); setTimeout(() => snd.scoop(.6), 200); }
  else if (t === 'eggoff') V.toast(o.p.id, `They asked for ${o.want}. Hold the plate to clear it`);
  else if (t === 'aside') { snd.soft(0); V.toast(o.p.id, o.want ? `They want the egg ${o.want}` : 'Not for this order'); }
  else if (t === 'cup') { snd.scoop(.6); setTimeout(() => snd.soft(0), 290); } else if (t === 'garnish') snd.soft(0); else if (t === 'fly') V.fly(o);
  else if (t === 'ready') { if (o.help) { const v = V.pans[o.p.id]; v.hop = performance.now() / 1000; snd.tick(); live('Ready'); } if (S.set.help !== false) navigator.vibrate?.(18); } else if (t === 'burnt') { navigator.vibrate?.([30, 40, 30]); live('Burnt'); }
  else if (t === 'arrive') snd.crowd(G.D.cust.length); else if (t === 'order') { snd.paper(); V.syncSlips(); const e = V.slipEl.get(o.c.id); live(e?.getAttribute('aria-label') || ''); }
  else if (t === 'pour') { snd.pour(o.on); if (o.on) snd.ice(.45); } else if (t === 'spill') { snd.pour(false); snd.spill(); } else if (t === 'short') V.toast('drink:' + o.k, 'A little more'); else if (t === 'drink') { const T = G.T.drinks[o.k]; if (T.kind === 'bottle') snd.cap(.45); else { snd.ice(.4); if (!S.set.easy) S.seen.pour = 1; } }
  else if (t === 'ref') { const q = L?.left ? -.6 : .6; if (!o.turned) snd.door(o.on, q); else snd.soft(q); snd.fridge(o.on, q); V.refSync(); if (!o.on) V.ring(null); live(o.on ? (o.half === 'ulam' ? 'Ref open, raw ulam' : 'Ref open, drinks') : 'Ref closed'); } else if (t === 'refhum') snd.refHum(L?.left ? -.6 : .6);
  else if (t === 'refill') { const k = o.f === 'rice' ? 'sack' : 'tub:' + o.id, to = trayOf(o.f), q = L?.left ? -.5 : .5; if (o.moved) { V.fly(o.f === 'rice' ? { kind: 'rice', white: true, from: k, to, ms: 300 } : { kind: 'tub', id: o.id, from: k, to, ms: 300 }); snd.soft(q); setTimeout(() => o.f === 'rice' ? snd.scoop(-q) : snd.drop(-q), 270); live(`${o.moved} more`); } else { snd.soft(q); V.toast(k, o.full ? o.f === 'rice' ? 'Marami pang kanin' : 'Puno pa yung tray' : 'Ubos na'); if (o.full) V.glow(to); } }
  else if (t === 'empty') { snd.nudge(0); if (o.f === 'rice') V.glow('sack', 1600); else if (I.byKey) V.byKey = true; live('The tray is empty'); } else if (t === 'sent') { snd.paper(); if (o.owed) V.toast(trayOf(o.f), 'Nakalista muna'); live('The neighbour brings it in a moment'); hud(); } else if (t === 'came') { snd.drop(0); V.glow(trayOf(o.f)); if (G.D.ref) V.refSync(true); }
  else if (t === 'waste') { G.D.picked = 0; setTimeout(() => { if (G.D?.waste?.k === o.k) V.fly({ kind: 'waste', id: o.k, from: o.from, to: 'waste', ms: 300 }); }, Math.max(0, o.wait * 1000 - 300)); live('Something to throw away'); }
  else if (t === 'trash') { const q = PAN['can:' + o.bin] * (L?.left ? -1 : 1); if (o.food !== undefined || o.id) binned(o.food, o.id, o.bin, true); else { G.D.picked = 0; V.fly({ kind: 'waste', id: o.k, from: 'waste', to: 'can:' + o.bin, ms: 340, end: .5 }); V.lid(o.bin, 300); setTimeout(() => { snd.lid(q); snd.bin(o.k, q); }, 290); if (o.back) setTimeout(() => { V.lid(o.bin, 60); V.fly({ kind: 'waste', id: o.k, from: 'can:' + o.bin, to: 'waste', ms: 360 }); snd.soft(q); }, 640); else if (o.right) setTimeout(() => snd.tick(), 420); } live(o.back ? 'The other can' : 'In the can'); }
  else if (t === 'missing') V.missing(o.c, o.miss); else if (t === 'serve') { snd.plate(0); snd.bell(); V.fly({ kind: 'plate', p: o.snap, from: o.p.id, to: 'cust:' + o.c.id, ms: 420 }); } else if (t === 'wrong') snd.bad(); else if (t === 'lost') snd.bad();
  else if (t === 'drawer') { snd.drawer(); drawer(); } else if (t === 'coin') { o.v ? snd.coin() : snd.soft(-.4); drawer(); } else if (t === 'paid') { if (o.c.given !== o.c.due) S.seen.drawer = 1; snd.money(); V.plus('+' + peso(o.v), o.c); hud(); }
  else if (t === 'day') { if (G.D.lista) setTimeout(() => { if (G.D) { V.plus('Lista paid  +' + peso(G.D.lista), null, 2400); snd.money(); hud(); } }, 1500); }
  else if (t === 'end') { if (G.D) G.D.ref = null; snd.fridge(false); V.refSync(); setTimeout(() => summary(o), 500); }
}
// food from a pan or a plate flies into the green can; from the other one it comes back
function binned(f, from, bin = 'bio', back) {
  const q = PAN['can:' + bin] * (L?.left ? -1 : 1), o = !f ? { kind: 'waste', id: 'tira' } : f.type === 'main' ? { kind: 'main', id: f.id, v: V.shown(f.parts[0], G.T.mains[f.id]), raw: true, sc: .8 } : f.type === 'egg' ? { kind: 'egg', s: f.parts[0].s, n: f.parts[0].n, pan: true } : { kind: 'rice', burnt: f.q <= 0 };
  V.fly({ ...o, from, to: 'can:' + bin, ms: 360, end: .45 }); V.lid(bin, 320); setTimeout(() => { snd.lid(q); snd.bin('tira', q); }, 310); if (back) setTimeout(() => { V.lid(bin, 60); V.fly({ ...o, from: 'can:' + bin, to: from, ms: 360 }); }, 680);
}
function summary(s) {
  mode = 'sum'; store.save(S); snd.hold(false); V.ring(null); ['#buttons', '#hud', '#slips', '#says', '#asks'].forEach(s => $(s).style.visibility = 'hidden'); show('sum'); $('#s-head').textContent = `Day ${s.day} is done`; const b = s.best || S.bestPlate; if (b) { V.drawTo($('#sum canvas'), b); $('#s-best').textContent = `Best plate: ${b.name}, ${b.stars || 5} of 5`; } $('#sum .pic').hidden = !b;
  const rows = [['Served', `${s.served}`], ['Left without eating', s.lost], ...(s.gone ? [['Walked on, sold out', s.gone]] : []), ['Sales and tips', peso(s.earned)], [s.paidFood ? 'Drinks and rent' : 'Ingredients and rent', '−' + peso(s.pay)], ...(s.near ? [['From the neighbour', '−' + peso(s.near)]] : []), ...(s.repaid ? [['Paid on your utang', '−' + peso(s.repaid)]] : []), ...(s.back ? [['Paid from the lista', peso(s.back)]] : []), ...(s.lista ? [['On the lista', peso(s.lista)]] : []), ...(s.trash ? [[`Sorted trash, ${s.trash.ok} of ${s.trash.n}`, s.trash.v ? '+' + peso(s.trash.v) : '0']] : []), ['You keep', (s.keep < 0 ? '−' : '') + peso(Math.abs(s.keep))], ['In the box', peso(S.money)]]; $('#s-say').hidden = !s.verdict; $('#s-say').textContent = s.verdict ? `The critic says: “${s.verdict}”` : ''; $('#s-list').innerHTML = rows.map(r => `<dt>${r[0]}</dt><dd>${r[1]}</dd>`).join('');
  const suki = G.F.regulars.find(r => S.regulars[r.id] === 3 && !S.seen['r' + r.id]); let n = ''; if (suki) { S.seen['r' + suki.id] = 1; n = `${suki.name} is a regular now. “Yung dati po” means the usual.`; } else if (s.day === 14) n = `Two weeks open. ${S.servedAll} plates served, ${peso(S.earned)} earned. The shop stays open for as long as you like.`; else if (s.streak >= 3) n = `${s.streak} perfect plates in a row.`; const bad = Object.entries(s.bad || {}).map(([f, n]) => `${n} ${G.F.mains[f].label.toLowerCase()}`).join(', '); if (bad) n += `${n ? ' ' : ''}Panis na, itinapon: ${bad}.`; $('#s-note').textContent = n; $('#s-note').hidden = !n; const due = G.marketDue(); $('#s-shop').textContent = ''; if (!due) shop($('#s-shop')); $('#s-next').textContent = due ? 'Palengke' : 'Bukas ulit'; $('#s-next').disabled = false; A.load([...need(), ...(due ? ['palengke'] : [])]).catch(() => { }); store.save(S);
}
const DOES = { kawali2: 'Cook two mains at once', sandok: 'Holds 6 cups of rice', fan: 'Customers wait longer', bandeha: 'Keeps 2 cooked mains warm', eggpan2: 'One more pan, for anything', katulong: 'Brings drinks and garnish', kawalibig: 'One more portion in each pan', stools: 'A fourth customer place', ilaw: 'A brighter shop' };
function shop(e) { e.textContent = ''; const now = S.day; S.day--; const list = G.upAdvice(); S.day = now; for (const u of list.slice(0, 2)) { const b = document.createElement('button'); b.type = 'button'; b.dataset.buy = u.id; b.disabled = S.money < u.price; b.innerHTML = `<span><b>${u.name}</b>${DOES[u.id]}</span><em>${peso(u.price)}</em>`; b.onclick = () => { if (G.buy(u.id)) { snd.run = true; snd.wake(); snd.money(); store.save(S); if (mode === 'mkt') M.extra(); else { $('#s-list').lastElementChild.textContent = peso(S.money); shop(e); } } }; e.append(b); } return list.slice(0, 2); }
async function next() { if (mode !== 'sum') return; $('#s-next').disabled = true; snd.wake(); if (offline.state !== 'no') check(); if (G.marketDue()) return market(); startNext(); }
async function startNext() { S.extra = 0; await ready(); G.startDay(); store.save(S); mode = 'pause'; show(); relayout(); ['#buttons', '#hud', '#slips', '#says', '#asks'].forEach(s => $(s).style.visibility = ''); if ($('#turn').hidden) go(); else late = 'turn'; }
const SETS = [['sound', 'Sound', 'Sizzle, bell and street', () => snd.on], ['help', 'Cooking help', 'A tick when food is ready', () => G.helpOn], ['easy', 'Easy pour', 'Juices with one tap', () => !!S.set.easy], ['long', 'Longer patience', 'Customers wait longer', () => !!S.set.long], ['calm', 'Less motion', 'No steam or hops', () => !!S.set.calm], ['left', 'Left hand', 'Kitchen the other way round', () => !!S.set.left]];
function sets(e) { e.textContent = ''; for (const [k, n, d, get] of SETS) { const b = document.createElement('button'); b.type = 'button'; b.setAttribute('role', 'switch'); b.dataset.set = k; b.innerHTML = `<b>${n}</b>${d}`; b.setAttribute('aria-checked', get()); b.onclick = () => { const v = !get(); S.set[k] = v; if (k === 'sound') snd.set(v); if (k === 'calm') V.calm = v; if (k === 'left' || k === 'calm') relayout(); b.setAttribute('aria-checked', v); store.save(S); }; e.append(b); } }
function openMenu(head) { sets($('#m-set')); $('#m-head').textContent = head; $('#m-again').hidden = !G.D; $('#m-over').hidden = !G.D && S.day < 2; show('menu'); }
// starting again asks once. The safe button has the focus; the other one wakes up a moment later, so a double tap cannot hit it
function sure(what) {
  const day = what === 'day', d = S.run?.d || S.day, from = $('#m-head').textContent; show('sure'); $('#y-head').textContent = day ? `Restart day ${d}?` : 'Start over from day 1?';
  $('#y-text').textContent = day ? 'Money, food and customers go back to how they were this morning.' : `Your money, tools and regulars will be gone for good. You are on day ${d} now. Your settings stay.`; const y = $('#y-yes'), n = $('#y-no'); y.textContent = day ? `Restart day ${d}` : 'Yes, start over'; n.textContent = day ? 'Keep playing' : 'Keep my game'; y.disabled = true; clearTimeout(sure.t); sure.t = setTimeout(() => y.disabled = false, 600); n.focus({ preventScroll: true });
  n.onclick = () => openMenu(from);
  y.onclick = () => { snd.wake(); snd.paper(); if (day) { G.restartDay(); store.save(S); store.save(S); if (mode === 'title') { relayout(); return title(); } relayout(); resume(); } else { G.startOver(); store.save(S); store.save(S); mode = 'title'; snd.fridge(false); relayout(); title(); } }; // written twice: both copies of the save are the new one
}
async function credits() { // authors and licences of the photographs, read from credits.json
  const e = $('#c-list'); show('cred'); if (e.children.length) return; const C = await json('credits.json').catch(() => null); if (!C) { e.textContent = 'Could not load'; return; }
  const all = [...Object.values(C.photos).flat(), ...(C.models || []), ...(C.fonts || [])], seen = new Set(), add = (h, L) => { const t = document.createElement('h3'); t.textContent = h; e.append(t); for (const c of L) { const key = c.source + c.title + (c.title ? '' : c.use); if (seen.has(key)) continue; seen.add(key); const p = document.createElement('p'), link = (t, u) => { if (!/^https:\/\//.test(u || '')) return document.createTextNode(t); const a = document.createElement('a'); a.href = u; a.target = '_blank'; a.rel = 'noopener noreferrer'; a.textContent = t; return a; }, b = document.createElement('b'); b.textContent = c.use + ': '; p.append(b, link(c.title || c.author, c.source), c.title ? ` by ${c.author}, ` : ', ', link(c.licence, c.licence_url), c.changes ? `. Changed: ${c.changes}.` : '.'); e.append(p); } };
  add('Photographs', all.filter(c => c.required)); add('With thanks to', all.filter(c => !c.required)); const n = document.createElement('p'); n.textContent = 'People, pans, glasses, bottles, the ref and the trash cans are 3D pictures made for this game. All sounds are made by the game itself. Names on the bottles are invented.'; e.append(n);
}
// Full screen: on a phone or tablet the first tap on Play (or Continue) takes the whole screen and turns it sideways, unless the player switched it off.
// Safari on an iPhone does not let a page do this; there the button explains how to open the game from its own icon, which has no bars.
const fsOn = () => document.fullscreenElement || document.webkitFullscreenElement, fsCan = () => !!(document.fullscreenEnabled || document.webkitFullscreenEnabled), own = () => navigator.standalone || matchMedia('(display-mode: fullscreen),(display-mode: standalone)').matches, iphone = () => /iPhone|iPod/.test(navigator.userAgent) && !fsCan() && !own();
function enter() { const d = document.documentElement, f = d.requestFullscreen || d.webkitRequestFullscreen; if (!f || fsOn()) return; try { const q = f.call(d, { navigationUI: 'hide' }); q?.then?.(() => screen.orientation?.lock?.('landscape')).catch(() => { }); } catch (e) { } }
const auto = () => { if (coarse.matches && fsCan() && !own() && S.set.full !== false) enter(); };
function full() { const on = !!fsOn(); S.set.full = !on; store.save(S); if (on) (document.exitFullscreen || document.webkitExitFullscreen).call(document); else enter(); }
function steps() { if (self !== top) { try { top.location.href = location.href; return; } catch (e) { } } show('home'); }   // inside another page the game first opens on its own
const fsWord = () => { for (const b of ['#t-full', '#m-full']) $(b).textContent = fsOn() ? 'Leave full screen' : 'Full screen'; };
function buttons() {
  $('#play').onclick = () => { auto(); play(); }; $('#s-next').onclick = () => { auto(); next(); }; $('#m-go').onclick = () => { snd.wake(); mode === 'title' || !G.D ? title() : (auto(), resume()); }; $('#m-home').onclick = () => title(); $('#m-teach').onclick = () => { if (G.D) { G.D.teach = 1; G.D.lastTouch = G.D.t - 9; resume(); } else { S.reteach = true; title(); } };
  $('#t-cred').onclick = credits; $('#c-back').onclick = () => title();
  $('#t-set').onclick = () => openMenu('Settings'); $('#m-again').onclick = () => sure('day'); $('#m-over').onclick = () => sure('over'); if (!own() && (fsCan() || iphone())) for (const b of ['#t-full', ...(fsCan() ? ['#m-full'] : [])]) { $(b).hidden = false; $(b).onclick = fsCan() ? full : steps; } $('#h-back').onclick = () => title(); $('#turn-full').hidden = own() || !fsCan() || !coarse.matches; $('#turn-full').onclick = () => { snd.wake(); S.set.full = true; enter(); }; for (const e of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(e, () => { fsWord(); setTimeout(relayout, 60); });
  let r; addEventListener('resize', () => { clearTimeout(r); if (innerHeight > innerWidth) relayout(); r = setTimeout(relayout, 90); }); document.addEventListener('visibilitychange', () => { if (document.hidden) pause('away'); }); addEventListener('pagehide', () => { if (G.D) store.save(S); }); addEventListener('blur', () => { I.release(); if (G.D?.pour) G.endPour(); });
}
window.__k = { get G() { return G; }, get V() { return V; }, get L() { return L; }, get M() { return M; }, get mode() { return mode; }, get ms() { return ema; }, snd, offline, set speed(v) { speed = v; } };
boot().catch(e => { console.error(e); $('#play').textContent = 'Could not load'; $('#t-line').textContent = 'Please check your connection and open the page again.'; });
