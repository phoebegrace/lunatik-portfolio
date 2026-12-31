// Resale: a ticket holder who cannot go puts the ticket back on sale at the price they paid. Sold: the price comes back. Not sold: no refund.
// Rules (plain functions, a changed ticket is always a new object, a refused step hands back the very same object):
//   canList(ticket, now) -> true | false      whyNot(ticket, now) -> '' | 'listed' | 'sold' | 'cancelled' | 'closed' | 'date' | 'price'
//   list(ticket, now)  unlist(ticket, now)  expire(ticket, now) -> ticket
//   reserve(ticket, now, by, ms)  release(ticket, by) -> ticket      a buyer in checkout holds the listing
//   sell(ticket, now, {holder, by}) -> {ticket, next, refund}        the seller's void ticket, the buyer's new one, the refund line
//   stateOf(ticket, now) -> 'valid' | 'listed' | 'buying' | 'sold' | 'unsold'      right even when nobody called expire()
//   refundOf(ticket) -> pesos      settle(order) -> {paid, refund, kept, lines}      counts(ticket) -> does it use one of the 4 places
//   sampleResale(seats, seed, {can, rate}) -> Set of seat keys
//   forProfile(order, now) -> the order with item.status in profile.js's words. Work it out each time it is shown, do not store it
// Screens: openResell({host, tickets, pick, method, reduced, onList(tickets), onClose, clock}) and
//   resaleCard({host, listing, method, reduced, onUnlist(ticket), onDemoSold({ticket, next, refund}), onDemoUnsold(ticket), onBuying(ticket), clock}) -> {update(ticket), state(), destroy()}
// Marks: resaleMark(ctx, x, y, markSize(gap)) on the picture, resaleSvg(size) for keys and text, class r-seat on a seat of the list.
// A ticket is the one checkout.js knows, plus resale: {status, price, at, hold, soldAt, refund}. Nothing is stored or sent from here.
import { codeOf, peso } from './checkout.js?v=4';

// ---- rules ---------------------------------------------------------------------------------------------------------------
export const CLOSES = 3 * 36e5, HOLD = 10 * 6e4, DEMO = 1e4;
/** the hall is in Manila: the show starts at the same moment wherever the visitor's clock is set */
export function startsAt(event) { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)(\d\d)$/.exec(event?.ics || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3], m[4] - 8, +m[5], +m[6]) : NaN }
export const closesAt = ticket => startsAt(ticket.event) - CLOSES;
const held = (t, now) => !!t.resale?.hold && t.resale.hold.until > now, R = (t, r) => ({ ...t, resale: { ...t.resale, ...r } });

export function stateOf(t, now = Date.now()) {
  const s = t.resale?.status; if (s === 'sold' || s === 'unsold') return s;
  if (s !== 'listed') return 'valid'; return held(t, now) ? 'buying' : now < closesAt(t) ? 'listed' : 'unsold';
}
export function whyNot(t, now = Date.now()) {
  const s = stateOf(t, now), end = closesAt(t);
  return s === 'sold' ? 'sold' : t.status === 'cancelled' || t.void ? 'cancelled' : s === 'listed' || s === 'buying' ? 'listed' : !Number.isInteger(t.price) || t.price <= 0 ? 'price' : !Number.isFinite(end) ? 'date' : now >= end ? 'closed' : '';
}
export const canList = (t, now = Date.now()) => !whyNot(t, now);
/** the price is read from the ticket itself, so there is no way to ask for more than was paid */
export const list = (t, now = Date.now()) => canList(t, now) ? { ...t, resale: { status: 'listed', price: t.price, at: now } } : t;
export function unlist(t, now = Date.now()) { if (stateOf(t, now) !== 'listed') return t; const { resale, ...rest } = t; return rest }
export const reserve = (t, now = Date.now(), by = 'buyer', ms = HOLD) => stateOf(t, now) === 'listed' ? R(t, { hold: { by, until: now + ms } }) : t;
export function release(t, by) { if (!t.resale?.hold || t.resale.status !== 'listed' || (by && by !== t.resale.hold.by)) return t; const { hold, ...resale } = t.resale; return { ...t, resale } }
const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
function newCode(old) { const g = () => Array.from(crypto.getRandomValues(new Uint8Array(4)), b => A[b & 31]).join(''); let c; do c = `${g()}-${g()}`; while (c === old); return c }
/** a buyer who began before resale closed may finish; anybody else has to be in time, and only the buyer who holds it can buy it */
export function sell(t, now = Date.now(), { holder = 'Guest', by } = {}) {
  const s = stateOf(t, now), no = { ticket: t, next: null, refund: null }; if (!(s === 'listed' || (s === 'buying' && by === t.resale.hold.by))) return no;
  const { hold, ...was } = t.resale, { resale, order, no: number, status, entry, method, ...seat } = t, stand = t.kind === 'stand' && entry != null ? { entry } : {}, refund = { id: `refund/${t.id}/${was.at}`, amount: t.price };
  return {
    // VOID takes the place of the code, so the old QR cannot be drawn again from anything kept here
    ticket: { ...t, code: 'VOID', void: true, resale: { ...was, status: 'sold', price: t.price, soldAt: now, refund: t.price } },
    // the entry number of a standing place belongs to the place, as a seat number does: only the code is new
    next: { ...seat, ...stand, id: `${t.id}/resale-${was.at}`, holder, code: newCode(codeOf(t)), from: 'resale' }, refund,
  };
}
export const expire = (t, now = Date.now()) => { if (t.resale?.status !== 'listed') return t; if (stateOf(t, now) === 'unsold') { const { hold, ...r } = t.resale; return { ...t, resale: { ...r, status: 'unsold' } } } return t.resale.hold && !held(t, now) ? release(t) : t };
export const refundOf = t => t.resale?.status === 'sold' ? t.price : 0;
/** the money of one order after any sales. The service fee stays paid */
export function settle(order) {
  const items = order.items || [], seats = items.reduce((a, q) => a + q.price, 0), paid = order.total ?? seats + (order.fees ?? 0), lines = items.filter(refundOf).map(q => ({ id: q.id, label: 'Refund, sample', amount: refundOf(q), method: order.method, at: q.resale.soldAt })), refund = lines.reduce((a, l) => a + l.amount, 0);
  return { paid, refund, kept: paid - refund, lines };
}
const WORD = { listed: 'resale', buying: 'resale', sold: 'sold', unsold: 'unsold' };
export const forProfile = (order, now = Date.now()) => ({ ...order, items: order.items.map(t => { const s = WORD[stateOf(t, now)]; return s && t.status !== 'cancelled' ? { ...t, status: s } : t }) });
/** a listed ticket still counts towards the 4, because it may come back; a sold one does not */
export const counts = t => t.resale?.status !== 'sold' && t.status !== 'cancelled' && !t.void;
const keyOf = q => typeof q === 'string' ? q : `${q.sec}/${q.row}-${q.n}`;
/** crc32 with a final stir, one number per seat: the same in any order, and easy to repeat in Python */
function dice(s) { let c = ~0; for (let i = 0; i < s.length; i++) { c ^= s.charCodeAt(i); for (let k = 0; k < 8; k++) c = c >>> 1 ^ (c & 1 ? 0xEDB88320 : 0) } c = ~c; c ^= c >>> 16; c = Math.imul(c, 0x85ebca6b); c ^= c >>> 13; c = Math.imul(c, 0xc2b2ae35); c ^= c >>> 16; return (c >>> 0) / 4294967296 }
/** other people's listings, sample data. can(seat) names the seats somebody holds; rate is a share of ALL seats handed in */
export function sampleResale(seats, seed, { can = () => true, rate = .01 } = {}) { const L = seats.filter(can), k = L.length ? rate * seats.length / L.length : 0; return new Set(L.map(keyOf).filter(q => dice(`${seed}:${q}`) < k)) }

// ---- the mark: two arrows passing each other ---------------------------------------------------------------------------------
const ARROW = [[-1, -.62], [.2, -.62], [.2, -1.05], [1.05, -.4], [.2, .25], [.2, -.18], [-1, -.18]];
/** r is half the width of the mark. Below 5 pixels it is still two bars pointing apart, never one dot */
export function resaleMark(c, x, y, r = 6, { ink = '#fff', halo = 'rgba(10,8,12,.6)' } = {}) {
  c.save(); c.translate(x, y); c.lineJoin = 'round'; c.beginPath(); for (const s of [1, -1]) { ARROW.forEach(([a, b], i) => c[i ? 'lineTo' : 'moveTo'](a * r * s, (b - .12) * r * s)); c.closePath() }
  if (halo) { c.lineWidth = Math.max(2, r * .42); c.strokeStyle = halo; c.stroke() } c.fillStyle = ink; c.fill(); c.restore();
}
/** the right size of the mark for seats this many pixels apart */
export const markSize = gap => Math.max(4.2, Math.min(8, gap * .27));
const D = [1, -1].map(s => 'M' + ARROW.map(([a, b]) => `${(8 + a * 6.6 * s).toFixed(2)} ${(8 + (b - .12) * 6.6 * s).toFixed(2)}`).join('L') + 'z').join('');
export const resaleSvg = (size = 16) => `<svg class="r-mk" width="${size}" height="${size}" viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" stroke="currentColor" stroke-width=".6" stroke-linejoin="round" d="${D}"/></svg>`;
/** what a buyer reads, everywhere the same words */
export const BUY = 'Resale, same price, new ticket made for you';

// ---- screens -------------------------------------------------------------------------------------------------------------------
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const make = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild };
const svg = (n, d, s = 1.8) => `<svg width="${n}" height="${n}" viewBox="0 0 ${n} ${n}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = { x: svg(14, '<path d="M2 2l10 10M12 2L2 12"/>'), ok: svg(14, '<path d="M2.500 7.500l3 3 6-6.800"/>', 2.4), back: svg(20, '<path d="M4 10.500l4.200 4.200L16 6"/>', 2.2), tk: svg(20, '<path d="M3 6.500h14v2.200a1.500 1.500 0 0 0 0 2.700v2.100H3v-2.100a1.500 1.500 0 0 0 0-2.700z"/>', 1.7), wait: svg(20, '<circle cx="10" cy="10" r="7"/><path d="M10 6v4.300l2.700 1.700"/>', 1.8) };
const many = t => `${+t.guests || 1} ${+t.guests === 1 || !t.guests ? 'guest' : 'guests'}`, place = t => t.kind === 'suite' ? String(t.label || `Premier Suite ${String(t.section).replace(/\D/g, '')}`) : t.kind === 'stand' ? String(t.label || `VIP Standing ${String(t.section).replace(/\D/g, '')}`).split(',')[0] : `Row ${t.row}, seat ${t.n}`, under = t => t.kind === 'suite' ? `Whole suite, ${many(t)}` : t.kind === 'stand' ? 'Standing place' : `Section ${t.section}`, full = t => `${under(t)}, ${place(t)}`;
const pic = t => t.img ? `<img src="${esc(t.img)}" alt="" decoding="async">` : '<i></i>';
const whenText = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Asia/Manila', weekday: 'short', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: true }).formatToParts(ms).map(a => [a.type, a.value])); return `${p.weekday} ${p.day} ${p.month}, ${p.hour}:${p.minute} ${p.dayPeriod.toLowerCase()}` };
const toWhere = m => !m ? 'to how you paid' : /card/i.test(m) ? 'to your card' : /bank/i.test(m) ? 'to your bank' : /centre|store|counter/i.test(m) ? `at the ${m.toLowerCase()}` : `to your ${m}`;
const NOPE = { listed: 'On resale', sold: 'Sold', cancelled: 'Cancelled', closed: 'Resale closed', date: 'Not possible', price: 'Not possible' };
/** the second tap of a double tap must not press what has just appeared under the finger. Call the answer whenever the buttons change */
function guard(root) { let t = performance.now(); root.addEventListener('click', e => { if (e.detail && performance.now() - t < 420) { e.preventDefault(); e.stopImmediatePropagation() } }, true); return () => { t = performance.now() } }

export function openResell({ host, tickets, pick, method, reduced, onList, onClose, clock = Date.now }) {
  // an order can hold tickets for two events: only those of the event that was asked about
  const ev = t => t?.event?.id ?? t?.event?.name, mainEv = ev(tickets.find(t => t.id === pick) || tickets[0]); tickets = tickets.filter(t => ev(t) === mainEv);
  const one = tickets.length === 1, was = document.activeElement, on = new Set(tickets.filter(t => canList(t, clock()) && (one || t.id === pick)).map(t => t.id)); let gone = false, done = null, timer;
  const root = make(`<div class="r-ask${reduced ? ' r-calm' : ''}" tabindex="-1" role="dialog" aria-modal="true" aria-labelledby="r-t"><div class="r-scrim"></div><section class="r-box"><header><div><h2 id="r-t" tabindex="-1"></h2><p class="r-m r-ev"></p></div><button class="r-ic" data-r="close" aria-label="Close">${I.x}</button></header><div class="r-body"></div><footer></footer><p class="r-vh" role="status"></p></section></div>`), $ = s => root.querySelector(s);
  const chosen = () => tickets.filter(t => on.has(t.id) && canList(t, clock()));
  function paint(focus) {
    const L = chosen(), n = L.length, sum = L.reduce((a, t) => a + t.price, 0), e = tickets[0]?.event || {}, open = tickets.some(t => canList(t, clock())), how = method || tickets[0]?.method;
    $('.r-ev').textContent = [e.name, e.date].filter(Boolean).join(', ');
    if (done) {
      $('h2').textContent = done.length > 1 ? `${done.length} tickets are on resale` : 'Your ticket is on resale';
      $('.r-body').innerHTML = `<div class="r-end"><span class="r-badge">${resaleSvg(40)}</span><p>My tickets shows it as soon as somebody buys ${done.length > 1 ? 'one' : 'it'}. Until then you can take ${done.length > 1 ? 'them' : 'it'} back there.</p><p class="r-m">The QR and sharing are off while ${done.length > 1 ? 'they are' : 'it is'} on resale.</p></div>`; $('footer').innerHTML = '<button class="r-btn" data-r="close">Done</button>'; $('h2').focus({ preventScroll: true }); edge(); return;
    }
    $('h2').textContent = open ? 'Can’t go? Resell' : 'Resale is closed';
    $('.r-body').innerHTML = `<ul class="r-list">${tickets.map(t => { const no = whyNot(t, clock()), in_ = `${pic(t)}<span><b>${esc(place(t))}</b><span class="r-m">${esc(under(t))}</span></span><span class="r-pr">${no && open ? `<em>${NOPE[no]}</em>` : peso(t.price)}</span>`; return `<li>${one || no ? `<div class="r-tk${no ? ' r-off' : ''}">${one || !open ? '' : '<s></s>'}${in_}</div>` : `<label class="r-tk"><input type="checkbox" value="${esc(t.id)}" ${on.has(t.id) ? 'checked' : ''}><s>${I.ok}</s>${in_}</label>`}</li>` }).join('')}</ul>`
      + (open ? `<dl class="r-dl"><div><dt>Price</dt><dd>What you paid, fixed</dd></div><div><dt>On sale until</dt><dd>${whenText(closesAt(tickets[0]))}</dd></div></dl>`
        : `<p class="r-why">${tickets.some(t => whyNot(t, clock()) === 'closed') ? `Resale ends 3 hours before the show. ${one ? 'This ticket stays yours and is valid.' : 'These tickets stay yours and are valid.'}` : `There is nothing here to put on resale.`}</p>`);
    $('footer').innerHTML = open ? `<div class="r-two"><div><span class="r-q">${I.back}If it sells</span><strong>${n ? peso(sum) : 'Money back'}</strong><span class="r-m">${n > 1 ? 'in all, each sells on its own' : `${n ? 'back' : 'What you paid,'} ${esc(toWhere(how))}`}</span></div><div><span class="r-q">${I.tk}If nobody buys</span><strong>No refund</strong><span class="r-m">${n > 1 ? 'Those tickets stay yours' : 'The ticket stays yours'}</span></div></div><button class="r-btn" data-r="yes" aria-disabled="${!n}">${n > 1 ? `Put ${n} tickets on resale` : n ? 'Put on resale' : 'Choose a ticket'}</button><button class="r-btn r-quiet" data-r="close">${one ? 'Keep my ticket' : 'Keep my tickets'}</button><p class="r-m">The service fee is not refunded. Take it back any time until someone is buying it. Demo, no real money.</p>` : '<button class="r-btn" data-r="close">Close</button>';
    if (focus) root.querySelector(focus)?.focus({ preventScroll: true }); edge();
  }
  // a list that runs on fades at that edge
  const edge = () => { const b = $('.r-body'); b.classList.toggle('r-up', b.scrollTop > 4); b.classList.toggle('r-dn', b.scrollTop + b.clientHeight < b.scrollHeight - 4) }, size = new ResizeObserver(edge);
  const shut = tell => { if (gone) return; gone = true; clearTimeout(timer); size.disconnect(); root.remove(); was?.isConnected && was.focus({ preventScroll: true }); tell && onClose?.() };
  const fresh = guard(root);
  root.addEventListener('change', e => { const v = e.target.value; e.target.checked ? on.add(v) : on.delete(v); paint(`input[value="${CSS.escape(v)}"]`); const n = chosen().length; $('[role=status]').textContent = n ? `${n} chosen. If sold, ${peso(chosen().reduce((a, t) => a + t.price, 0))} back. If not sold, no refund.` : 'Nothing chosen.' });
  root.addEventListener('click', e => {
    if (e.target.classList.contains('r-scrim')) return shut(true); const a = e.target.closest('[data-r]')?.dataset.r; if (a === 'close') return shut(true); if (a !== 'yes' || done) return;
    // the clock may have passed the end while this was open
    const now = clock(), L = tickets.filter(t => on.has(t.id)).map(t => list(t, now)).filter((t, i, all) => t.resale?.at === now && t.resale.status === 'listed'); if (!L.length) { if (!tickets.some(t => canList(t, now))) paint('h2'); return } done = L; onList?.(L); paint(); fresh();
  });
  root.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return shut(true) } if (e.key !== 'Tab') return; const F = [...root.querySelectorAll('button,input')], i = F.indexOf(document.activeElement);
    if (e.shiftKey ? i <= 0 : i === F.length - 1) { e.preventDefault(); F[e.shiftKey ? F.length - 1 : 0].focus() }
  });
  const left = () => { const d = Math.min(...tickets.map(closesAt).filter(d => d > clock())) - clock(); if (d < 864e5) timer = setTimeout(() => { if (!done) { paint('h2'); fresh() } }, d + 50) };
  paint(); host.append(root); $('h2').focus({ preventScroll: true }); $('.r-list :checked')?.closest('li').scrollIntoView({ block: 'nearest' }); $('.r-body').addEventListener('scroll', edge, { passive: true }); size.observe($('.r-body')); left(); return { destroy: () => shut(false) };
}

export function resaleCard({ host, listing, method, reduced, onUnlist, onDemoSold, onDemoUnsold, onBuying, clock = Date.now }) {
  let t = listing, tm, watch, gone = false; const how = () => method || t.method, root = make(`<section class="r-card${reduced ? ' r-calm' : ''}"><div class="r-in"></div><p class="r-vh" role="status"></p></section>`), $ = s => root.querySelector(s), say = a => { $('[role=status]').textContent = a };
  function paint(focus) {
    clearTimeout(watch); const s = stateOf(t, clock()), P = peso(t.price); root.dataset.state = s;
    const V = {
      listed: [resaleSvg(20), 'On resale', `<p>Sold: ${P} back. Not sold: no refund.</p><p class="r-m">Open until ${whenText(closesAt(t))}. The QR and sharing are off for now.</p>`],
      buying: [I.wait, 'Someone is buying it', `<p>${P} comes back to you when they have paid.</p><p class="r-m">You cannot take it back at this moment.</p>`],
      sold: [I.back, 'Sold', `<p>${P} went back ${esc(toWhere(how()))}.</p><p class="r-m">Refund, sample. Your old QR and code no longer work.</p>`],
      unsold: [I.tk, 'Not sold', '<p>No refund, your ticket is valid again.</p><p class="r-m">The QR and sharing are back on.</p>'],
      valid: [I.tk, 'Off resale', '<p>Your ticket is valid again.</p><p class="r-m">The QR and sharing are back on.</p>'],
    }[s];
    $('.r-in').innerHTML = `<header><h3 tabindex="-1"><span class="r-st">${V[0]}</span>${V[1]}</h3>${s === 'unsold' || s === 'valid' ? '' : `<span class="r-big">${s === 'sold' ? '+' : ''}${P}</span>`}</header><div class="r-of">${pic(t)}<span><b>${esc(place(t))}</b><span class="r-m">${esc(under(t))}, ${esc(t.event?.name)}</span></span></div><div class="r-tx">${V[2]}</div>`
      + (s === 'listed' ? `<button class="r-btn r-quiet" data-r="back">Take it back</button><div class="r-demo"><button data-r="sold">Demo: someone buys it</button><button data-r="none">Demo: nobody buys it</button></div>` : '');
    if (focus) $('h3').focus({ preventScroll: true });
    if (s === 'listed' || s === 'buying') { const d = (s === 'buying' ? t.resale.hold.until : closesAt(t)) - clock(); if (d < 864e5) watch = setTimeout(() => { if (!gone) { t = expire(t, clock()); paint(); say($('h3').textContent) } }, Math.max(0, d) + 50) }
    if (s === 'buying') play();
  }
  // the demo buyer pays a moment later. Read from the ticket, so it also ends when the page redraws this card in between
  function play() {
    const h = t.resale.hold; if (tm || h.by !== 'demo') return;
    tm = setTimeout(() => { tm = 0; if (gone) return; const r = sell(t, clock(), { by: 'demo', holder: 'Sample Guest' }); if (!r.next) return paint(); t = r.ticket; tell(`Sold. ${peso(t.price)} went back ${toWhere(how())}.`); onDemoSold?.(r) }, Math.max(0, (reduced ? 1200 : 2400) - (DEMO - (h.until - clock()))));
  }
  const fresh = guard(root), tell = a => { paint(true); say(a); fresh() };
  root.addEventListener('click', e => {
    const a = e.target.closest('[data-r]')?.dataset.r; if (!a || tm) return; const now = clock();
    if (a === 'back') { const n = unlist(t, now); if (n === t) return paint(true); t = n; tell('Off resale. Your ticket is valid again.'); onUnlist?.(t) }
    // the end of resale brought forward, by the same rule as the real one
    else if (a === 'none') { t = expire(release(t), closesAt(t)); tell('Not sold. No refund, your ticket is valid again.'); onDemoUnsold?.(t) }
    else if (a === 'sold') { const n = reserve(t, now, 'demo', DEMO); if (n === t) return paint(true); t = n; tell('Someone is buying it.'); onBuying?.(t) }
  });
  paint(); host.append(root);
  return { state: () => stateOf(t, clock()), update(n) { if (tm) { clearTimeout(tm); tm = 0 } t = n; paint() }, destroy() { if (gone) return; gone = true; clearTimeout(tm); clearTimeout(watch); root.remove() } };
}
