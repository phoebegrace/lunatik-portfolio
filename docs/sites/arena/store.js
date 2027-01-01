// Everything this site keeps, all in this browser and nowhere else. No other file makes up a key of its own; the names written in
// access.js (the draft of the account form, the open window), queue.js (scores) start with pa- too, so clear() finds them.
//   localStorage    pa-account   who is signed in: {name, email, mobile, verified}
//                   pa-known     the same after logging out, so that coming back takes one code
//                   pa-orders    [{no, id, at, show, owner, holder, method, fees, items: [{id, kind, section, row, n, entry, price, img, note, code, resale}]}]
//                   pa-settings  {email: {methods, preferred, sound, motion, reminders}}
//                   pa-entrance  the entrance film was seen or skipped
//                   pa-scores    best scores of the games      pa-open-...  the one open window of an account (access.js)
//                   pa-tickets   bookings of earlier versions: read once, turned into orders, then removed
//   sessionStorage  pa-line      places in line {event: {s, t, in}}      pa-picks, pa-hold  the cart and when it ends
//                   pa-want      where to go on after the account or the line      pa-link  the link of a place, the same until it changes
//                   pa-late    the entrance film did not start in time, so it is not tried again in this visit
//                   pa-turned  how pending seats ended      pa-draft  half an account form
// A browser that keeps nothing, or is full, still works: the page then holds the true copy until it is closed.
const mem = {}, own = {}, L = 'localStorage', S = 'sessionStorage';
export function get(box, k, d = null) { if (own[k]) return JSON.parse(mem[k]); try { return JSON.parse(window[box].getItem(k)) ?? d } catch { return mem[k] ? JSON.parse(mem[k]) : d } }
/** true when the browser has kept it */
export function put(box, k, v) { mem[k] = JSON.stringify(v); try { window[box].setItem(k, mem[k]); own[k] = false; return true } catch { own[k] = true; return false } }
export function cut(box, k) { delete mem[k]; own[k] = false; try { window[box].removeItem(k) } catch { /* nothing was kept */ } }
export function clear() { for (const k in mem) { delete mem[k]; own[k] = false } for (const b of [L, S]) try { for (const k of Object.keys(window[b])) if (k.startsWith('pa-')) window[b].removeItem(k) } catch { /* nothing was kept */ } }

// ---- places in line -----------------------------------------------------------------------------------------------
const LINE = 'pa-line', valid = r => !!r && Number.isInteger(r.s) && r.s >= 0 && r.s < 2 ** 32 && Number.isFinite(r.t) && r.t > 0;
export function places() {
  const raw = get(S, LINE), out = {}, now = Date.now(); if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return out;
  for (const id of Object.keys(raw)) { const r = raw[id]; if (valid(r)) out[id] = { s: r.s, t: Math.min(r.t, now), in: r.in === true } }
  return out;
}
export const setPlace = (id, r) => { if (!valid(r)) return false; const all = places(); all[id] = { s: r.s, t: r.t, in: r.in === true }; put(S, LINE, all); return true };
export const dropPlace = id => { const all = places(); delete all[id]; put(S, LINE, all) };
export const placeOf = id => places()[id] ?? null;
export const passed = id => places()[id]?.in === true;
export const inLine = id => { const r = places()[id]; return !!r && !r.in };

// ---- account ----------------------------------------------------------------------------------------------------------
const person = a => a && typeof a === 'object' && typeof a.name === 'string' && typeof a.email === 'string' && a.name.trim() && a.email.trim() ? { ...a, mobile: typeof a.mobile === 'string' ? a.mobile : '' } : null;
export const account = () => person(get(L, 'pa-account')), known = () => person(get(L, 'pa-known'));
export const keepAccount = a => { if (a) { cut(L, 'pa-known'); return put(L, 'pa-account', a) } const was = account(); cut(L, 'pa-account'); if (was) put(L, 'pa-known', was) };

// ---- orders -------------------------------------------------------------------------------------------------------------
const list = v => Array.isArray(v) ? v : [];
/** one booking of an earlier version. The first one had no account and up to six tickets: all are kept, and belong to whoever makes the first account */
function moved(t) {
  if (!t || !t.id || !t.show || !list(t.seats).length) return null; const id = String(t.id), at = parseInt(id, 36);
  return {
    no: 'PA-' + id.toUpperCase(), id, at: at > 1.5e12 && at < 4e12 ? at : Date.now(), show: t.show, owner: t.owner || null, holder: t.holder || '', method: 'Sample booking', fees: 0,
    items: t.seats.filter(q => q && q.sec).map((q, i) => ({ id: `${id}-${i + 1}`, kind: q.stand ? 'stand' : 'seat', section: q.sec, row: q.row, n: q.stand ? q.entry || i + 1 : q.n, ...(q.stand ? { entry: q.entry || i + 1 } : {}), price: +q.price || 0, img: q.img || '', note: q.note || '' })),
  };
}
export function orders() {
  const all = list(get(L, 'pa-orders')).filter(o => o && o.id && o.show && list(o.items).length), old = list(get(L, 'pa-tickets')).map(moved).filter(o => o && !all.some(a => a.id === o.id)); if (!old.length) return all;
  const both = [...all, ...old].sort((a, b) => b.at - a.at); if (put(L, 'pa-orders', both) || put(L, 'pa-orders', slim(both))) cut(L, 'pa-tickets'); return both;
}
const slim = (all, plain = () => ({ img: '', note: '' })) => all.map(o => ({ ...o, items: o.items.map(q => String(q.img).startsWith('data:') ? { ...q, ...plain(q, o.show) } : q) }));
/** a full browser gives up the pictures of the oldest tickets first, never a ticket. plain(item, show) -> the picture that stands in */
export function keepOrders(all, plain) {
  if (put(L, 'pa-orders', all)) return true;
  for (let i = all.length - 1; i >= 0; i--) { if (!all[i].items.some(q => String(q.img).startsWith('data:'))) continue; all[i].items = slim([all[i]], plain)[0].items; if (put(L, 'pa-orders', all)) return true }
  return false;
}

// ---- settings -----------------------------------------------------------------------------------------------------------
export const settings = who => { const a = get(L, 'pa-settings', {})?.[who || '']; return { methods: [], preferred: null, sound: true, reminders: false, ...(a && typeof a === 'object' ? a : {}) } };
export const keepSettings = (who, s) => put(L, 'pa-settings', { ...(get(L, 'pa-settings', {}) || {}), [who || '']: s });
export const moveSettings = (from, to) => { const a = get(L, 'pa-settings', {}) || {}; if (a[from] && from !== to) { a[to] = a[from]; delete a[from]; put(L, 'pa-settings', a) } };
