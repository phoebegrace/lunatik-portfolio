// From the account to the ticket: who may choose, the cart and its ten minutes, the one open window, the link to another device,
// checkout, ticket machine, profile, sharing and resale. app.js draws the arena and asks here; each screen is a module of its own
// and is loaded the first time it is needed.
import { EVENTS, SHOWS, fullName, SECTIONS, LEVELS, MAX, key, same, seatOf, standOf, isV, isS, isOpen, placeName, info, isResale, canBuy, booked, stood, standLeft, turned, price, suiteAt, suiteOf, PREMIER } from './model.js?v=11';
import * as K from './store.js?v=4';

export const HOLD = 10 * 60e3;
const sheet = (href, k = 0) => document.querySelector(`link[data-of="${href}"],link[href="${href}"]`) ? null : new Promise(r => { const l = document.createElement('link'); l.dataset.of = href; Object.assign(l, { rel: 'stylesheet', href: k ? `${href}&again=${k}` : href, onload: r, onerror() { l.remove(); k < 2 ? setTimeout(() => r(sheet(href, k + 1)), 400) : r() } }); document.head.append(l); setTimeout(r, 8000) });
// a browser may remember that a file did not come and never ask for that address again until the page is reloaded: each new try has an address of its own
const tries = {}, js = (n, u) => Promise.race([import(tries[n] ? `${u}&again=${tries[n]}` : u), new Promise((_, no) => setTimeout(() => no(Error('slow')), 15000))]);
const PARTS = {
  home: () => [js('home', './home.js?v=10'), sheet('home.css?v=8')], artist: () => [js('artist', './artist.js?v=5')],
  access: () => [js('access', './access.js?v=3'), sheet('access.css?v=2')], queue: () => [js('queue', './queue.js?v=4'), sheet('queue.css?v=2')], checkout: () => [js('checkout', './checkout.js?v=4'), sheet('checkout.css?v=2')],
  profile: () => [js('profile', './profile.js?v=8'), sheet('profile.css?v=3')], resale: () => [js('resale', './resale.js?v=4'), sheet('resale.css?v=2')], share: () => [js('share', './share.js?v=5'), sheet('share.css?v=2')],
  entrance: () => [js('entrance', './entrance.js?v=1'), sheet('entrance.css?v=1')],
}, got = {};
export const load = n => got[n] ||= (async () => { for (let k = 0; ; k++) try { const [m] = await Promise.all(PARTS[n]()); return got[n].m = m } catch (e) { tries[n] = (tries[n] || 0) + 1; if (k > 1 || n === 'entrance') { delete got[n]; throw e } await new Promise(r => setTimeout(r, 400 * (k + 1))) } })();
export const loaded = n => got[n]?.m;
const plural = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`, realSeat = (q, h) => !!q && (isV(q.sec) ? !!standOf(q.sec, h) : isS(q.sec) ? !!suiteOf(q.sec) && isOpen(q.sec, h) : Object.hasOwn(SECTIONS, q.sec) && !!seatOf(q.sec, q.row, q.n));
export const unkey = k => { const m = /^(\w+)\/([A-Z])-(\d+)$/.exec(k); if (m) return seatOf(m[1], m[2], +m[3]); const v = /^(V\d+)\/stand(?:-(\d+))?$/.exec(k); if (v) return { sec: v[1], stand: true, n: +(v[2] || 1) }; const s = /^(S\d+)\/suite(?:-(\d+))?$/.exec(k); return s && suiteAt(s[1], s[2]) };
// a suite is kept with its guests, so that they are not lost on the way
const packed = q => q.suite ? `${q.sec}/suite-${q.guests}` : key(q);
export const eventOf = h => { const e = EVENTS[h] || { name: 'Past event', date: '' }, { date, kind, ics, end, ticket } = e; return { id: h, name: fullName(e), date, kind, ics, end, ...(ticket ? { ticket } : {}) } };

/** S: the page's state. page: { say, go, route, paint, top, redraw, shotFor, plain, motion, calm, home, stopLine } */
export function booking(S, page) {
  const layerHost = document.createElement('div'), gate = document.createElement('div'); layerHost.id = 'over'; gate.id = 'gate'; document.body.append(layerHost, gate);
  S.me = K.account(); S.known = K.known(); S.all = K.orders(); S.picks = {}; S.hold = {}; S.set = K.settings(S.me?.email.toLowerCase()); S.guest = false; S.paying = null;
  let ses = null, starting = null, over = null, subs = [], note = null, taking = null, taken = false, from = '', print = false; const own = new Set(), count = new Map();
  const mail = () => S.me?.email.toLowerCase() || null, proved = a => !!(a?.verified?.mobile && a.verified.email), clock = h => { const s = Math.max(0, Math.ceil(((S.hold[h] || 0) - Date.now()) / 1000)); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` };
  const missing = () => page.say('This part did not load. Check your connection and try again.');

  // ---- orders: they belong to the account that bought them; the places they hold are gone for everyone on this device
  const sold = q => q.resale?.status === 'sold', plain = (q, h) => { const p = page.plain({ sec: q.section, row: q.row, n: q.n, stand: q.kind === 'stand', suite: q.kind === 'suite' }, h); return { img: p.src, note: p.note } };
  function rebook() {
    S.orders = S.all.filter(o => (o.owner || null) === mail()); booked.clear(); stood.clear(); own.clear(); count.clear();
    for (const o of S.all) for (const q of o.items) { const mine = S.orders.includes(o) && !sold(q), k = o.show + '/' + (q.kind === 'stand' ? q.section : q.kind === 'suite' ? q.section + '/suite' : `${q.section}/${q.row}-${q.n}`); if (q.kind === 'stand') stood.set(k, (stood.get(k) || 0) + 1); else { booked.add(k); if (mine) own.add(k) } if (mine && q.kind !== 'suite') count.set(o.show, (count.get(o.show) || 0) + 1) }
  }
  const keepOrders = () => { const ok = K.keepOrders(S.all, plain); if (!ok) page.say('This browser does not keep tickets, so save them as pictures.'); return ok };
  /** an order as the screens want it: the event inside, a name on every ticket, resale in the profile's words */
  const show = o => { const event = eventOf(o.show), v = { ...o, event, items: o.items.map(q => ({ ...q, event, holder: q.holder || o.holder || S.me?.name || 'Guest', method: o.method, level: q.kind === 'stand' ? 'VIP Standing' : q.kind === 'suite' ? PREMIER : LEVELS[q.section[0]], ...(q.kind === 'stand' || q.kind === 'suite' ? { label: placeName(q.section) } : {}) })) }; return loaded('resale') ? loaded('resale').forProfile(v) : v };
  const shown = () => S.orders.map(show);

  // ---- cart: up to four places for each event, tickets already held counted, and ten minutes for all of them
  const held = h => count.get(h) || 0, room = h => MAX - held(h) - S.picks[h].filter(q => !q.suite).length,
    // one suite for each event, besides the four places: the one that is held, or the one in the cart
    suite = h => { const k = [...own].find(k => k.startsWith(h + '/S')); return k ? { id: k.split('/')[1], own: true } : S.picks[h].filter(q => q.suite).map(q => ({ id: q.sec }))[0] || null }, may = h => !!S.me && proved(S.me) && !S.guest && K.passed(h);
  function tidy() {
    let lost = 0; for (const h in SHOWS) {
      const was = Array.isArray(S.picks[h]) ? S.picks[h] : [], n = {}, P = []; if (S.hold[h] && S.hold[h] <= Date.now()) { S.hold[h] = 0; S.picks[h] = []; lost += was.length; continue }
      if (may(h)) for (const q of was) { if (!realSeat(q, h)) continue; if (isS(q.sec)) { const s = suiteAt(q.sec, q.guests); if (canBuy(s, h) && !P.some(p => p.suite) && ![...own].some(k => k.startsWith(h + '/S'))) P.push(s); continue } if (P.filter(p => !p.suite).length + held(h) >= MAX) continue; if (isV(q.sec)) { const c = n[q.sec] = (n[q.sec] || 0) + 1; if (c <= standLeft(q.sec, h)) P.push({ sec: q.sec, stand: true, n: c }) } else { const s = seatOf(q.sec, q.row, q.n); if (canBuy(s, h) && !P.includes(s)) P.push(s) } }
      lost += was.length - P.length; S.picks[h] = P; S.hold[h] = P.length ? S.hold[h] || Date.now() + HOLD : 0;
    } return lost;
  }
  const keys = () => Object.fromEntries(Object.entries(S.picks).map(([h, P]) => [h, P.map(packed)])), fromKeys = o => Object.fromEntries(Object.keys(SHOWS).map(h => [h, (Array.isArray(o?.[h]) ? o[h] : []).map(q => typeof q === 'string' ? unkey(q) : q).filter(Boolean)]));
  function saveCart() { for (const h in SHOWS) S.hold[h] = S.picks[h].length ? S.hold[h] || Date.now() + HOLD : 0; K.put('sessionStorage', 'pa-picks', keys()); K.put('sessionStorage', 'pa-hold', S.hold); if (ses?.active && !taken) ses.save() }
  function lapse(h, quiet) { if (!S.picks[h].length) return; S.picks[h] = []; S.hold[h] = 0; S.last = null; saveCart(); page.redraw(); page.paint(false); if (!quiet) page.say('Your 10 minutes are up. The places are free again.') }
  setInterval(() => { for (const h in SHOWS) if (S.hold[h] && S.hold[h] <= Date.now() && !(over && ['cart', 'checkout'].includes(over.kind) && over.show === h)) lapse(h); const e = document.querySelector('[data-hold]'); if (e) { const t = clock(e.dataset.hold); if (e.textContent !== t) e.textContent = t } }, 500);
  const item = q => { const h = S.show, s = page.have(q) || page.plain(q, h); return { id: key(q), kind: q.stand ? 'stand' : q.suite ? 'suite' : 'seat', section: q.sec, row: q.row, n: q.suite ? undefined : q.n, price: price(q.sec, q.row, h), img: s.src, ...(q.stand || q.suite ? { label: placeName(q.sec) } : {}), ...(q.suite ? { guests: q.guests } : {}), ...(!q.stand && isResale(q, h) ? { from: 'resale' } : {}) } };
  // in the arena the cart of its own event; on the other pages whichever cart holds something
  const button = any => { const h = any && !S.picks[S.show].length ? Object.keys(SHOWS).find(h => S.picks[h].length) || S.show : S.show, n = S.picks[h].length; return n ? `<a class="btn q s" id="cartb" href="#${h}/cart" aria-label="Cart, ${plural(n, 'place')}, held for ten minutes"><svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.500h14v2.600a1.900 1.900 0 0 0 0 3.800v2.600H2v-2.600a1.900 1.900 0 0 0 0-3.800zM11.500 5.700v1.500M11.500 9.300v1.500M11.500 12.900v1.300"/></svg><b>${n}</b><span data-hold="${h}">${clock(h)}</span></a>` : '' };

  // ---- layers over the arena. One at a time, and small ones (share, resale, a code) over it
  function close() { for (const s of subs.splice(0)) s.destroy(); const o = over; over = null; calm(); if (S.paying) { S.paying = null; ses?.lock(0) } o?.api?.destroy(); document.documentElement.classList.remove('held') }
  // a press is answered at once: while a screen is still on its way, this says so and can be left
  let soon = 0, wait = null; const calm = () => { clearTimeout(soon); wait?.remove(); wait = null };
  function waiting(kind) { wait = document.createElement('div'); wait.className = 'wait'; wait.innerHTML = `<div class="glass" role="status"><i></i><b>${{ cart: 'Opening your cart', checkout: 'Opening the checkout', profile: 'Opening your profile' }[kind] || 'One moment'}</b><button class="btn q s">Back</button></div>`; wait.querySelector('button').onclick = () => { close(); page.unlay() }; layerHost.append(wait) }
  function open(kind, h, make) { close(); const me = over = { kind, show: h, api: null }; document.documentElement.classList.add('held'); soon = setTimeout(waiting, 180, kind); return Promise.resolve(make()).then(api => { if (over === me) calm(); if (over !== me) api?.destroy(); else me.api = api; return over === me }).catch(() => { if (over === me) { close(); missing(); page.go(S.at || h || 'events', true) } }) }
  const done = () => { over = null; calm(); document.documentElement.classList.remove('held') }, sub = make => { let s; s = make(() => { subs = subs.filter(a => a !== s); setTimeout(refocus) }); subs.push(s); return s };
  // the button that opened a small layer may have been redrawn meanwhile: the keyboard goes on in whatever is on top now
  const refocus = () => { const a = document.activeElement; if (a && a !== document.body) return; const L = [...layerHost.querySelectorAll('[role=dialog],.u-pro')].filter(e => e.getClientRects().length); L.at(-1)?.querySelector('h1[tabindex],h2[tabindex],button')?.focus({ preventScroll: true }) };
  const back = () => { done(); page.unlay() };

  function cart(h) {
    return open('cart', h, async () => {
      const m = await load('checkout'), items = S.picks[h].map(item); await ready();
      const api = m.openCart({ host: layerHost, items, event: eventOf(h), holdUntil: S.hold[h], onRemove: id => remove(h, id), onCheckout() { done(); page.go(h + '/checkout', true) }, onClose: back, onExpire: () => lapse(h, true), onDevice: () => link(h) });
      S.picks[h].forEach((q, i) => page.shotFor(q).then(r => { if (!r || over?.api !== api) return; items[i].img = r.src; const e = [...layerHost.querySelectorAll('.c-list li')].find(l => l.dataset.id === items[i].id)?.querySelector('img'); if (e && e.getAttribute('src') !== r.src) e.src = r.src }).catch(() => { }));
      return api;
    });
  }
  // standing places have no number: whichever is taken out, one less stays
  function remove(h, id) { const P = S.picks[h], q = unkey(id); if (!q) return; const i = q.stand ? P.findLastIndex(p => p.sec === q.sec) : P.findIndex(p => same(p, q)); if (i < 0) return; P.splice(i, 1); S.last = P.at(-1) || null; saveCart(); page.redraw(q.sec); page.paint(false) }

  // ---- checkout. The method saved in the profile is picked first
  function preferred(m) {
    const p = S.set.preferred, a = S.set.methods.find(q => q.id === p), k = a?.kind || p; if (!k) return undefined; const w = { gcash: 'GCash', maya: 'Maya', grabpay: 'GrabPay' }[k]; if (w) return { way: 'wallet', wallet: w }; if (k === 'bank') return { way: 'bank' }; if (k === 'counter') return { way: 'shop' };
    if (k === 'card') { const c = m.testCard(); return { way: 'card', card: { ...c, n: a.last4 ? `4242 4242 4242 ${a.last4}` : c.n, name: S.me.name } } }
  }
  function checkout(h) {
    return open('checkout', h, async () => {
      const m = await load('checkout'); await ready(); if (!may(h) || !S.picks[h].length) { queueMicrotask(() => page.go(h + '/cart', true)); return null } S.paying = h;
      const P = S.picks[h].slice(), pics = new Map(), items = P.map(item); P.forEach(q => page.shotFor(q).then(r => r && pics.set(q, r)).catch(() => { }));
      return m.openCheckout({ host: layerHost, items, account: S.me, event: eventOf(h), holdUntil: S.hold[h], reduced: page.calm(), preferred: preferred(m), onStep: s => ses?.lock(/approve|slip|work/.test(s) ? 60000 : 0),
        onPaid: way => { const api = over?.api; api?.destroy(); done(); S.paying = null; if (!may(h) || S.picks[h].length !== P.length) return page.go(h, true); buy(h, P, items, pics, way, m) }, onBack() { done(); S.paying = null; page.go(h + (S.picks[h].length ? '/cart' : ''), true) }, onEdit: () => page.go('profile/details'), onExpire: () => lapse(h, true) });
    });
  }
  // the tickets are kept before the machine starts, so closing the page while it prints loses nothing
  function buy(h, P, items, pics, way, m) {
    const at = Date.now(), id = at.toString(36), n = {}, entry = q => { const i = info(q.sec, h); n[q.sec] = (n[q.sec] || 0) + 1; return i.total - i.left + n[q.sec] }, T = m.sums(items);
    const o = { no: 'PA-' + id.toUpperCase(), id, at, show: h, owner: mail(), holder: S.me.name, method: way, fees: T.fee, items: P.map((q, i) => { const s = pics.get(q) || page.have(q) || page.plain(q, h), e = q.stand ? { entry: entry(q) } : q.suite ? { guests: q.guests, label: placeName(q.sec) } : {}; return { id: `${id}-${i + 1}`, kind: items[i].kind, section: q.sec, row: q.row, n: q.stand ? e.entry : q.suite ? undefined : q.n, ...e, price: items[i].price, img: s.src, note: s.note || '', ...(items[i].from ? { from: 'resale' } : {}) } }) };
    S.all.unshift(o); S.picks[h] = []; S.hold[h] = 0; S.last = null; rebook(); keepOrders(); cutLink(h); ses?.lock(0); saveCart(); page.redraw(); history.replaceState(null, '', '#profile/tickets'); print = true;
    open('print', h, () => { const T = show(o).items; return m.printTickets({ host: layerHost, tickets: T, reduced: page.calm(), sound: S.set.sound, onSound: sound, onDone() { print = false; done(); page.route() }, onShare: L => share(L) }) });
  }

  // ---- sharing and resale
  const share = (L, one) => load('share').then(m => sub(end => m.openShare({ host: layerHost, tickets: L, one, reduced: page.calm(), onClose: end }))).catch(missing);
  const put = t => { for (const o of S.all) { const q = o.items.find(q => q.id === t.id); if (!q || sold(q)) continue; for (const k of ['resale', 'code', 'void']) t[k] === undefined ? delete q[k] : q[k] = t[k]; return true } return false };
  function changedTickets() { rebook(); keepOrders(); page.redraw(); if (over?.kind === 'profile') over.api?.update({ orders: shown(), leaveText: leaveText() }); page.paint(false) }
  async function resell(t, o) {
    let m; try { m = await load('resale'); await load('checkout') } catch { return missing() } const T = show(S.all.find(a => a.no === (o?.no ?? t.order)) || { show: S.show, items: [] }).items, me = T.find(q => q.id === t.id); if (!me) return;
    if (!['listed', 'buying'].includes(m.stateOf(me))) return void sub(end => m.openResell({ host: layerHost, tickets: T.filter(q => q.id === t.id || m.canList(q)), pick: t.id, reduced: page.calm(), onList(L) { L.forEach(put); changedTickets() }, onClose: end }));
    // one listed ticket with its two demo buttons
    sub(end => { const C = loaded('checkout'), box = document.createElement('div'); box.className = 'r-ask' + (page.calm() ? ' r-calm' : ''); box.setAttribute('role', 'dialog'); box.setAttribute('aria-modal', 'true'); box.setAttribute('aria-label', 'Your ticket on resale'); box.innerHTML = '<div class="r-scrim"></div><section class="r-box r-solo"><div class="r-body"></div><button class="r-btn r-quiet" data-end>Close</button></section>';
      let gone = false, card; const lift = C.layer(layerHost, box, { esc: () => { stop(); end() } }), stop = () => { if (gone) return; gone = true; card?.destroy(); lift() }, keep = a => { if (put(a)) changedTickets(); setTimeout(() => { if (!gone && !box.contains(document.activeElement)) box.querySelector('h3')?.focus({ preventScroll: true }) }) };   // the profile redraws under it and may take the focus
      card = m.resaleCard({ host: box.querySelector('.r-body'), listing: me, reduced: page.calm(), onUnlist: keep, onDemoUnsold: keep, onBuying: keep, onDemoSold: r => keep(r.ticket) });
      box.addEventListener('click', e => { if (e.target.closest('[data-end],.r-scrim')) { stop(); end() } }); box.querySelector('h3')?.focus({ preventScroll: true }); return { destroy: stop } });
  }

  // ---- profile
  function profile(tab) {
    for (const s of subs.splice(0)) s.destroy();
    if (over?.kind === 'profile') return void over.api?.update({ tab, account: S.me, orders: shown(), settings: S.set, leaveText: leaveText() });
    return open('profile', null, async () => { const [m] = await Promise.all([load('profile'), load('resale')]);
      return m.openProfile({ host: layerHost, tab, account: S.me, orders: shown(), settings: S.set, reduced: page.device, leaveText: leaveText(), onTab: t => history.replaceState(null, '', '#profile/' + t), onSaveAccount: saveAccount, onSettings: setting, onShare: L => share(L), onResell: resell,
        onView(t) { isOpen(t.section, t.event.id) && SHOWS[t.event.id] ? page.go(`${t.event.id}/${t.section}/${t.kind === 'stand' ? 'stand' : t.kind === 'suite' ? 'seats' : `${t.row}-${t.n}`}`) : page.say(`This ${t.kind === 'suite' ? 'suite' : 'section'} is closed now, so its view is not shown.`) }, onBrowse: () => page.go('events'), onLogout: logout, onDelete: wipe, onClose: () => page.go(page.home() || 'home') }) });
  }
  function setting(s) { S.set = s; K.keepSettings(mail(), s); page.motion() }
  const sound = on => setting({ ...S.set, sound: on });
  /** a changed email or mobile number is verified before anything is saved. Tickets, settings and the open window move to the new address */
  async function saveAccount(v) {
    const was = S.me, e0 = mail(), e1 = v.email.toLowerCase(); if (e1 !== e0 && S.all.some(o => o.owner === e1)) return 'This email already has tickets here. Log out and sign in with it instead.';
    let a = { ...was, ...v }; const m = await load('access'); if (!m.isVerified(a)) { a = await new Promise(r => { const box = document.createElement('div'); box.className = 'vhost'; layerHost.append(box); let s; const end = x => { box.remove(); subs = subs.filter(q => q !== s); r(x) }, api = m.openAccount({ host: box, account: a, mode: 'verify', reduced: page.calm(), go: 'Back to your details', onDone: end, onBack: () => end(false) }); subs.push(s = { destroy() { api.destroy(); box.remove(); r(false) } }) }) } if (!a) return false;
    setMe(a); page.paint(false); return a;
  }
  function setMe(a) {
    const old = S.me ? mail() : null, moved = S.me && old !== a.email.toLowerCase(); S.me = a; const e = mail(); if (moved) { for (const o of S.all) if (o.owner === old) o.owner = e; K.moveSettings(old, e); keepOrders() }
    const kept = K.keepAccount(a); S.known = null; if (!kept) page.say('This browser does not keep details, so they last until you close the page.'); if (moved || !old) S.set = K.settings(e); K.cut('sessionStorage', 'pa-link'); rebook();
    if (moved && ses) { ses.release(); ses = starting = null; begin() }
  }
  const leaveText = () => { const L = Object.keys(SHOWS).some(h => K.placeOf(h)), n = Object.values(S.picks).reduce((a, P) => a + P.length, 0); return L && !S.guest ? `You will lose your place in line${n ? ' and what is in your cart' : ''}.` : '' };
  function empty() { for (const h in SHOWS) { K.dropPlace(h); S.picks[h] = []; S.hold[h] = 0 } S.last = null; S.want = null; for (const k of ['pa-want', 'pa-link', 'pa-picks', 'pa-hold']) K.cut('sessionStorage', k) }
  function logout() { ses?.release(); ses = starting = null; empty(); K.keepAccount(null); S.known = K.known() || S.me; S.me = null; S.guest = false; S.set = K.settings(''); page.motion(); rebook(); page.redraw(); page.go('home'); page.say('You are logged out. Your tickets wait on this device.') }
  function wipe() { ses?.release(); ses = starting = null; empty(); K.clear(); S.me = S.known = null; S.all = []; S.set = K.settings(''); S.guest = false; turned.clear(); page.motion(); rebook(); page.redraw(); page.go('home', true); page.say('Everything is deleted from this device.') }

  // ---- one open window for each account (access.js). In one browser only: there is no server that could know of others
  const state = () => ({ line: K.places(), picks: keys(), hold: { ...S.hold }, at: location.hash.slice(1) });
  function onTaken(s) {
    S.guest = false; taking = s; taken = true;   // it is written down by access.js itself, once this is done
    // a window that still has its own place knows best; one that lost it, or is new, goes on with what the other one left
    if (s && typeof s === 'object' && !Object.keys(SHOWS).some(h => K.placeOf(h))) { for (const h in SHOWS) { K.dropPlace(h); if (s.line?.[h]) K.setPlace(h, s.line[h]) } S.picks = fromKeys(s.picks); S.hold = { ...s.hold } } tidy(); saveCart(); taken = false; page.redraw(); if (page.up()) page.paint(false);
  }
  function onLost(why) {
    const at = location.hash.slice(1); S.guest = true; if (over && over.kind !== 'profile') { print = false; close() } else for (const s of subs.splice(0)) s.destroy(); for (const h in SHOWS) { K.dropPlace(h); S.picks[h] = []; S.hold[h] = 0 } S.last = null; for (const k of ['pa-picks', 'pa-hold']) K.cut('sessionStorage', k); page.stopLine(); page.redraw(); from = at;
    if (/\/(line|cart|checkout)$/.test(at)) page.go(at.split('/')[0], true); else page.paint(false); notice(why);
  }
  function notice(kind = 'elsewhere') {
    if (note) return; note = loaded('access').openNotice({ host: gate, kind, session: ses, onUse() { note = null; const at = taking?.at || from; taking = null; S.want = null; K.cut('sessionStorage', 'pa-want'); page.go(at || 'events', true) }, onOther() { note = null; if (from.startsWith('go/')) page.go('events', true) } });
  }
  function begin() { if (!S.me) return Promise.resolve(); return starting ||= (async () => { let m; try { m = await load('access') } catch { starting = null; return } if (!S.me || ses) return; ses = m.session({ account: S.me, state, onTaken, onLost }); await ses.ready })() }
  /** resolves when it is known whether this window is the open one */
  const ready = async () => { if (!S.me) return false; await Promise.race([begin().then(() => ses?.ready), new Promise(r => setTimeout(r, 5000))]); return !ses || ses.active };   // never longer than that: a browser that does not answer must not keep the cart shut

  // ---- the way in: account, line, then a place. Every button and every typed address goes through here
  const want = (h, at) => { S.want = { show: h, at: at || h }; K.put('sessionStorage', 'pa-want', S.want) }; { const w = K.get('sessionStorage', 'pa-want'); S.want = w && Object.hasOwn(SHOWS, w.show) ? { show: w.show, at: String(w.at || w.show) } : null }
  /** '' when the visitor may choose places for this event, else the step that is missing */
  const step = h => !S.me || !proved(S.me) ? 'account' : S.guest ? 'window' : !K.passed(h) ? 'line' : '';
  function need(h, at) { const s = step(h); if (!s) return true; want(h, at); if (s === 'window') notice(); else page.go(s === 'account' ? 'account' : h + '/line'); return false }
  /** after the line: back to the seat that was looked at, or the arena */
  const after = h => { const w = S.want; S.want = null; K.cut('sessionStorage', 'pa-want'); return w?.show === h && !/\/line$/.test(w.at) ? w.at : h };
  // bookings from before there were accounts go to the first one that is made
  const claim = () => { for (const o of S.all) if (!o.owner) { o.owner = mail(); if (!o.holder) o.holder = S.me.name } };
  function signedIn(a) {
    setMe(a); claim(); rebook(); if (S.all.length) keepOrders(); S.guest = false; tidy(); page.redraw(); page.motion(); begin();
  }
  const own_ = w => w.at.startsWith('profile');   // no line is needed for one's own tickets
  let form = null;
  async function account(host) {
    let m; try { m = await load('access') } catch { if (host.isConnected) again(host, () => account(host)); return } if (!host.isConnected) return; const w = S.want, away = () => { S.want = null; K.cut('sessionStorage', 'pa-want'); page.go(page.home() || (w && !own_(w) ? w.at.replace(/\/(line|cart|checkout)$/, '') : 'home'), true) };   // back to the page one came from
    form = m.openAccount({ host, account: S.me || S.known, mode: S.me ? 'verify' : S.known ? 'signin' : 'create', reason: w && !own_(w) ? 'line' : '', picture: w && !own_(w) ? EVENTS[w.show]?.art?.tall : '', reduced: page.calm(), onDone(a) { form = null; signedIn(a); page.go(!w ? page.home() || 'home' : own_(w) ? (S.want = null, K.cut('sessionStorage', 'pa-want'), w.at) : K.passed(w.show) ? after(w.show) : w.show + '/line', true) }, onBack: away });
  }
  const again = (host, f) => { host.innerHTML = '<div class="mid-c"><div class="rvw glass"><h2 tabindex="-1">This part did not load</h2><p class="m" style="margin:10px 0 20px">Check your connection and try again.</p><button class="btn w">Try again</button></div></div>'; host.querySelector('button').onclick = () => { host.innerHTML = ''; f() } };

  // ---- the link that takes a place in line and the cart to another device: one for each place, the same until something in it changes
  const cutLink = h => { const L = K.get('sessionStorage', 'pa-link', {}) || {}; delete L[h]; K.put('sessionStorage', 'pa-link', L) };
  let linking = false; async function link(h) {
    if (linking) return; const place = K.placeOf(h); if (!place || !S.me) return; linking = true;
    try { const m = await load('access'), cart = S.picks[h].map(q => q.stand ? q.sec + '/stand' : packed(q)), k = JSON.stringify([mail(), S.me.mobile, place, cart, S.hold[h]]), L = K.get('sessionStorage', 'pa-link', {}) || {}; let a = L[h]; if (!(a?.k === k && a.until > Date.now())) { a = { k, url: await m.makeLink({ account: S.me, event: h, queue: place, cart, holdUntil: S.hold[h] }), until: Date.now() + 30 * 60e3 }; K.put('sessionStorage', 'pa-link', { ...L, [h]: a }) } sub(end => m.openLinkPanel({ host: gate, url: a.url, reduced: page.calm(), onClose: end })) } catch (e) { page.say(e.message === 'unsupported' ? 'This browser cannot make a link.' : 'The link could not be made. Try again.') } finally { linking = false }
  }
  async function follow(host) {
    const hash = location.hash, still = () => host.isConnected && location.hash === hash; let m; try { m = await load('access') } catch { if (still()) again(host, () => follow(host)); return } if (!still()) return;
    const signIn = other => { form = m.openAccount({ host, account: other ? null : S.me || S.known, mode: 'signin', reason: 'link', reduced: page.calm(), check: a => m.readLink(hash, a).then(r => r.ok || (r.reason === 'account' || r.reason === 'broken' ? 'This place in line belongs to another account.' : 'This link has ended.')), onDone(a) { if (S.me && mail() !== a.email.toLowerCase()) leave(); signedIn(a); follow(host) }, onBack: () => page.go('home', true) }) };
    const leave = () => { ses?.release(); ses = starting = null; empty(); K.keepAccount(null); S.me = null };
    const r = await m.readLink(hash, S.me); if (!still()) return; const on = r.event && Object.hasOwn(SHOWS, r.event);
    if (r.ok && on) {
      if (!m.isVerified(S.me)) { form = m.openAccount({ host, account: S.me, mode: 'verify', reason: 'link', reduced: page.calm(), onDone(a) { signedIn(a); follow(host) }, onBack: () => page.go('home', true) }); return }
      if (!await ready()) return; if (!still()) return; const h = r.event; K.setPlace(h, r.queue); S.picks[h] = r.cart.map(unkey).filter(Boolean); S.hold[h] = r.holdUntil; const n = S.picks[h].length, lost = tidy(); saveCart(); page.redraw(); history.replaceState(null, '', '#' + (!r.queue.in ? h + '/line' : n - lost > 0 ? h + '/cart' : h)); page.route(); if (r.cartEnded) page.say('Your 10 minutes were up, so the cart is empty.'); else if (lost > 0) page.say(`${plural(lost, 'place')} in your cart can no longer be booked.`); return;
    }
    if (r.reason === 'signin') return signIn(); const kind = r.ok ? 'broken' : r.reason, join = () => page.go(on ? r.event + '/line' : 'events', true); if (note) return;
    note = m.openNotice({ host: gate, kind, name: on ? eventOf(r.event).name : '', onUse() { note = null; if (kind === 'account') signIn(true); else if (kind === 'broken') page.go('events', true); else join() }, onOther() { note = null; kind === 'account' ? join() : page.go('events', true) } });
  }

  // ---- another tab: a ticket bought or sold, an account changed, everything deleted
  addEventListener('storage', e => {
    if (e.key && !['pa-orders', 'pa-account', 'pa-settings', 'pa-tickets'].includes(e.key)) return; const old = mail(); S.all = K.orders(); S.me = K.account(); S.known = K.known(); S.set = K.settings(mail()); page.motion();
    if (old !== mail()) { ses?.release(); ses = starting = null; note?.destroy(); note = null; S.guest = false; if (!S.me) empty(); begin() } rebook(); tidy(); page.redraw(); if (over?.kind === 'profile' && S.me) over.api?.update({ account: S.me, orders: shown(), settings: S.set }); else if (old !== mail() || over?.kind === 'profile') page.route(); if (over?.kind !== 'profile') page.paint(false);
  });

  // ---- start
  S.picks = fromKeys(K.get('sessionStorage', 'pa-picks', {})); S.hold = K.get('sessionStorage', 'pa-hold', {}) || {}; if (S.me) claim(); rebook(); const lost = tidy(); saveCart();
  return { own, ok: () => proved(S.me), mail, may, step, need, want, after, room, suite, held, tidy, saveCart, button, item, cart, checkout, profile, close, account, follow, link, logout, begin, ready, sound, leaveText, lost, closeForm() { form?.destroy(); form = null },
    warm() { if (S.me && !step(S.show)) { load('checkout').catch(() => { }) } },   // whoever may choose will soon open the cart
    get over() { return over }, get printing() { return print }, get busy() { return !!(over || note || subs.length) }, get ses() { return ses } };
}
