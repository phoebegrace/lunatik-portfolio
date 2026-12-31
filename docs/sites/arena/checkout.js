// Cart, checkout, ticket machine and ticket wallet. A mock-up: nothing here can take, send or keep a payment detail.
//   openCart({host, items, event, fees, holdUntil, reduced, onRemove(id), onCheckout(), onClose(), onExpire(), onDevice()})      onDevice is optional: 'Continue on another device'
//   openCheckout({host, items, account, total, event, fees, holdUntil, reduced, preferred, onStep(step), onPaid(method), onBack(), onEdit(), onExpire()})      preferred: {way: 'wallet' | 'card' | 'bank' | 'shop', wallet, card: test card} is picked first
//   printTickets({host, tickets, reduced, sound, onSound(on), onDone(), onShare(tickets)})
//   wallet({host, tickets, onOpen(t), onCalendar(t, file), onSave(t, blob), onView(t), onCancel(t), onResell(t), onBrowse(), onShare(tickets, one)})      each returns {destroy()}
// onCancel, onResell and onShare are optional: their button is there only when the function is. A ticket on resale or sold shows no working code and cannot be shared.
// onShare is optional: with it a Share button shows. tickets: everything bought for that event; one: the ticket that was open, if one was.
// items:   {id, event, kind: 'seat' | 'stand' | 'suite', section, row, n, price, img, label, guests}      a suite is one item and one ticket, with its number of guests
// tickets: an item with event as {id, name, date, kind, ics, end}, and holder, code, level when known
// fees: a rate below 1 (.05 = five percent) or an amount in pesos. holdUntil: milliseconds, as Date.now() counts them.
// onExpire is optional: without it every item is handed to onRemove when the ten minutes are over.

import { drawQr, qr, ticketText } from './qr.js?v=1';

const FEE = .05, css = new URL('.', import.meta.url).href;
export const peso = n => '₱' + Math.round(n).toLocaleString('en-US');
export function sums(items, fees = FEE) { const seats = items.reduce((a, q) => a + (+q.price || 0), 0), fee = seats ? Math.round(fees < 1 ? seats * fees : fees) : 0; return { seats, fee, total: seats + fee } }
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const make = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild };
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), mix = (a, b, k) => a + (b - a) * k, soft = k => k * k * (3 - 2 * k), out = k => 1 - (1 - k) ** 3;
const svg = (w, h, d, s = 1.8) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = { x: svg(14, 14, '<path d="M2 2l10 10M12 2L2 12"/>'), l: svg(16, 12, '<path d="M15 6H2M6.5 1.5L2 6l4.5 4.5"/>'), r: svg(16, 12, '<path d="M1 6h13M9.5 1.5L14 6l-4.5 4.5"/>'), ok: svg(40, 40, '<path d="M9 21l7.5 7.5L32 12"/>', 3.4), no: svg(40, 40, '<path d="M12 12l16 16M28 12L12 28"/>', 3.4), clock: svg(40, 40, '<circle cx="20" cy="20" r="14"/><path d="M20 12v8.500l5.500 3.500"/>', 3) };
const many = n => `${n} ${n === 1 ? 'ticket' : 'tickets'}`, DEMO = 'Demo checkout. No real payment, no real ticket.';
export const evOf = (q, event) => q.event && typeof q.event === 'object' ? q.event : event || { id: q.event, name: '', date: '' };
const guests = q => `${+q.guests || 1} ${+q.guests === 1 || !q.guests ? 'guest' : 'guests'}`, suite = q => String(q.label || `Premier Suite ${String(q.section).replace(/\D/g, '')}`);
export const place = q => q.kind === 'suite' ? suite(q) : q.kind === 'stand' ? String(q.label || `VIP Standing ${String(q.section).replace(/\D/g, '')}`).split(',')[0] : `Row ${q.row}, seat ${q.n}`;
const under = q => q.kind === 'suite' ? `Whole suite, ${guests(q)}${q.from === 'resale' ? ', resale' : ''}` : q.kind === 'stand' ? 'Standing place' : `Section ${q.section}${q.from === 'resale' ? ', resale' : ''}`;
const full = q => q.kind === 'suite' ? `${suite(q)}, ${guests(q)}` : q.kind === 'stand' ? `${place(q)}, standing place` : `Section ${q.section}, row ${q.row}, seat ${q.n}`;

/** a double tap must not press what has just appeared under the finger: the second tap counts only on the same control */
const last = { t: -1e9 }, NEAR = 24, TWICE = 380;
export function onceOnly(e) {
  if (!e.detail) return; const now = performance.now(), el = e.target.closest('button,label,summary') || e.target, again = now - last.t < TWICE && Math.hypot(e.clientX - last.x, e.clientY - last.y) < NEAR; last.t = now;
  if (again && el !== last.el) { e.preventDefault(); e.stopImmediatePropagation(); return } Object.assign(last, { el, x: e.clientX, y: e.clientY });
}
/** a layer over the page: keeps the keyboard inside, Escape leaves, focus goes back where it was */
export function layer(host, node, { esc: leave, first } = {}) {
  const was = document.activeElement; host.append(node);
  const seen = () => [...node.querySelectorAll('button,a[href],input,summary,[tabindex="0"]')].filter(e => !e.disabled && e.getClientRects().length && getComputedStyle(e).visibility !== 'hidden');
  const keys = e => {
    if (e.key === 'Escape' && leave) { e.preventDefault(); e.stopPropagation(); leave() }
    if (e.key !== 'Tab') return; const L = seen(); if (!L.length) return; const a = document.activeElement, i = L.indexOf(a);
    if (e.shiftKey ? i <= 0 : i === L.length - 1 || (i < 0 && !node.contains(a))) { e.preventDefault(); L[e.shiftKey ? L.length - 1 : 0].focus() }
  };
  node.addEventListener('keydown', keys); node.addEventListener('click', onceOnly, true); const f = first && node.querySelector(first); f && f.focus({ preventScroll: true });
  return () => { node.remove(); was?.isConnected && was.focus({ preventScroll: true }) };
}
/** calls back about four times a second with the seconds left; over() once at the end */
function hold(until, tick, over) {
  if (!until) return () => { }; let id, dead; const go = () => { if (dead) return; const s = Math.max(0, Math.ceil((until - Date.now()) / 1000)); tick(s, `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`); s ? id = setTimeout(go, 250) : over() }; go();
  return () => { dead = true; clearTimeout(id) };
}
const lines = (items, fees) => { const s = sums(items, fees); return `<dl class="c-sum"><div><dt>${many(items.length)}</dt><dd>${peso(s.seats)}</dd></div><div><dt>Service fee, sample</dt><dd>${peso(s.fee)}</dd></div><div class="c-tot"><dt>Total</dt><dd>${peso(s.total)}</dd></div></dl>` };
const pic = q => q.img ? `<img src="${esc(q.img)}" alt="" decoding="async">` : '<i></i>';

// ---- cart ----------------------------------------------------------------------------------------------------------------
export function openCart({ host, items, event, fees = FEE, holdUntil, onRemove, onCheckout, onClose, onExpire, onDevice }) {
  let L = [...items], over = false, gone = false, off = () => { };
  const root = make(`<div class="c-cart" role="dialog" aria-modal="true" aria-label="Your cart"><div class="c-scrim"></div><section class="c-side"><header><div><h2 tabindex="-1">Your cart</h2><p class="c-m c-ev"></p></div><button class="c-ic" data-c="close" aria-label="Close cart">${I.x}</button></header><p class="c-hold" hidden><span>Held for you</span><b></b></p><div class="c-body"></div><footer></footer><p class="c-vh" role="status"></p></section></div>`);
  const $ = s => root.querySelector(s), say = t => { $('[role=status]').textContent = t };
  function paint() {
    const mixed = new Set(L.map(q => evOf(q, event).name)).size > 1, e = L[0] ? evOf(L[0], event) : event || {};
    $('.c-ev').textContent = over || mixed ? '' : [e.name, e.date].filter(Boolean).join(', '); $('.c-hold').hidden = !L.length || !holdUntil || over;
    $('.c-body').innerHTML = over ? `<div class="c-none"><span class="c-badge">${I.clock}</span><h3>Your 10 minutes are up.</h3><p class="c-m">The places are free again. You can pick them once more if nobody else has taken them.</p></div>`
      : L.length ? `<ul class="c-list">${L.map(q => `<li data-id="${esc(q.id)}">${pic(q)}<div><b>${esc(place(q))}</b><span class="c-m">${esc(under(q))}${mixed ? `, ${esc(evOf(q, event).name)}` : ''}</span><span class="c-p">${peso(q.price)}</span></div><button class="c-ic" data-c="drop" aria-label="Remove ${esc(full(q))}">${I.x}</button></li>`).join('')}</ul>`
        : '<div class="c-none"><h3>Nothing in your cart.</h3><p class="c-m">Open a section, look from a seat and choose it. It lands here.</p></div>';
    $('footer').innerHTML = L.length && !over ? `${lines(L, fees)}<button class="c-btn c-w" data-c="pay">Check out</button>${onDevice ? '<button class="c-link c-dev" data-c="device" aria-haspopup="dialog">Continue on another device</button>' : ''}<p class="c-m c-fine">Up to 4 places and one Premier Suite for each event.</p>` : '<button class="c-btn c-w" data-c="close">Back to the arena</button>';
  }
  const shut = (f, ...a) => { if (gone) return; gone = true; api.destroy(); f?.(...a) };
  root.addEventListener('click', e => {
    if (e.target.classList.contains('c-scrim')) return shut(onClose); const b = e.target.closest('[data-c]'); if (!b) return;
    if (b.dataset.c === 'close') shut(onClose); else if (b.dataset.c === 'pay') shut(onCheckout); else if (b.dataset.c === 'device') onDevice?.();
    else { const id = b.closest('li').dataset.id, i = L.findIndex(q => String(q.id) === id), q = L[i]; if (!q) return; L.splice(i, 1); paint(); say(`${full(q)} removed. ${L.length ? `Total ${peso(sums(L, fees).total)}.` : 'Your cart is empty.'}`); (root.querySelectorAll('[data-c=drop]')[Math.min(i, L.length - 1)] || $('h2')).focus(); onRemove?.(q.id) }
  });
  paint(); const lift = layer(host, root, { esc: () => shut(onClose), first: 'h2' }); let told = 0;
  off = hold(holdUntil, (s, t) => { if (!L.length) return; $('.c-hold b').textContent = t; root.classList.toggle('c-late', s <= 60); if (s <= 60 && s && told < 1) { told = 1; say('One minute left to check out.') } }, () => { if (!L.length) return; const G = L; over = true; L = []; paint(); say('Your 10 minutes are up. The places are free again.'); $('h2').focus(); onExpire ? onExpire() : G.forEach(q => onRemove?.(q.id)) });
  const api = { update(n) { L = [...n]; paint() }, destroy() { gone = true; off(); lift() } }; return api;
}

// ---- checkout ------------------------------------------------------------------------------------------------------------
const WAYS = [['wallet', 'E-wallet', 'GCash, Maya or GrabPay'], ['card', 'Card', 'Credit or debit'], ['bank', 'Online bank transfer', 'Approve it with your bank'], ['shop', 'Over the counter', 'Pay in cash at a payment centre']];
const WALLETS = ['GCash', 'Maya', 'GrabPay'], SHOPS = ['Payment centre', 'Convenience store'], rnd = n => Math.floor(Math.random() * n);
const luhn = s => [...s].reverse().reduce((a, c, i) => { let d = +c; if (i % 2 && (d *= 2) > 9) d -= 9; return a + d }, 0) % 10 === 0;
/** a test number that no bank can ever have given out: it always fails the check every real card number passes */
export function testCard() { let n; do n = '424242424242' + String(rnd(1e4)).padStart(4, '0'); while (luhn(n)); return { n: n.replace(/(.{4})(?=.)/g, '$1 '), name: ['Sample Guest', 'Test Visitor', 'Demo Person', 'Sample Fan'][rnd(4)], exp: `${String(1 + rnd(12)).padStart(2, '0')}/${30 + rnd(6)}`, code: String(rnd(1000)).padStart(3, '0') } }
const CHIP = '<svg class="c-chip" viewBox="0 0 46 34" aria-hidden="true"><rect width="46" height="34" rx="6.500" fill="#b9ad92"/><rect x=".8" y=".8" width="44.400" height="32.400" rx="5.800" fill="none" stroke="#e6dcc4" stroke-width=".9"/><path d="M0 11.500h14.500M0 22.500h14.500M31.500 11.500H46M31.500 22.500H46M14.500 0v34M31.500 0v34M14.500 17h17" stroke="#6d644f" stroke-width="1.100" fill="none"/><rect x="17" y="8" width="12" height="18" rx="3.500" fill="#c8bda3" stroke="#6d644f" stroke-width="1.100"/></svg>';
const WAVES = '<svg class="c-nfc" width="22" height="26" viewBox="0 0 22 26" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M3 9.500c1.600 2.200 1.600 4.800 0 7M8 6.500c3 4 3 9 0 13M13 3.500c4.400 6 4.400 13 0 19"/></svg>';

export function openCheckout({ host, items, account = {}, total, event, fees = FEE, holdUntil, reduced, preferred, onStep, onPaid, onBack, onEdit, onExpire }) {
  const S = { step: 'details', way: 'wallet', wallet: WALLETS[0], shop: SHOPS[0], card: null, why: '', ref: '', ...preferred }, T = sums(items, fees), due = total ?? T.total, e0 = evOf(items[0] || {}, event); let gone = false, paid = false, lapsed = false, timer, off = () => { };
  const pay$ = peso(due), feeRow = due - T.seats;
  const root = make(`<div class="c-out" role="dialog" aria-modal="true" aria-label="Checkout"><header class="c-top"><button class="c-back" data-c="back">${I.l}<span>Back</span></button><ol class="c-steps" aria-label="Steps">${['Details', 'Payment', 'Done'].map(a => `<li>${a}</li>`).join('')}</ol><p class="c-hold"><span>Held for you</span><b></b></p></header><p class="c-demo">${DEMO}</p><div class="c-cols"><main class="c-main"></main><aside class="c-aside"><details open><summary><span>${many(items.length)}</span><b>${pay$}</b></summary><p class="c-evn"><b>${esc(e0.name)}</b><span class="c-m">${esc(e0.date)}</span></p><ul class="c-list">${items.map(q => `<li>${pic(q)}<div><b>${esc(place(q))}</b><span class="c-m">${esc(under(q))}</span></div><span>${peso(q.price)}</span></li>`).join('')}</ul><dl class="c-sum"><div><dt>${many(items.length)}</dt><dd>${peso(T.seats)}</dd></div><div><dt>Service fee, sample</dt><dd>${peso(feeRow)}</dd></div><div class="c-tot"><dt>Total</dt><dd>${pay$}</dd></div></dl></details></aside></div><p class="c-vh" role="status"></p></div>`);
  const $ = s => root.querySelector(s), main = $('.c-main'), say = t => { $('[role=status]').textContent = t };
  if (innerWidth < 900) $('details').open = false;
  const via = () => ({ wallet: S.wallet, card: 'Card', bank: 'Online banking', shop: S.shop })[S.way];
  const big = (cls, ic, h, p, b = '') => `<div class="c-state ${cls}"><span class="c-badge">${ic}</span><h1 tabindex="-1">${h}</h1><p class="c-m">${p}</p>${b}</div>`;
  const chips = (nm, L, on) => `<div class="c-chips" role="radiogroup" aria-label="${nm === 'w' ? 'Which e-wallet' : 'Where to pay'}">${L.map(a => `<label><input type="radio" name="c-${nm}" value="${a}" ${a === on ? 'checked' : ''}><span>${a}</span></label>`).join('')}</div>`;
  const face = c => `<div class="c-card${c ? ' c-full' : ''}" aria-hidden="true"><span class="c-cn">Test card</span>${WAVES}${CHIP}<span class="c-num">${(c?.n || '•••• •••• •••• ••••').split(' ').map(g => `<i>${g}</i>`).join('')}</span><span class="c-who"><small>Name</small>${esc(c?.name || 'No name yet')}</span><span class="c-exp"><small>Until</small>${c?.exp || '••/••'}</span></div>`;
  const inside = {
    wallet: () => `${chips('w', WALLETS, S.wallet)}<dl class="c-read"><div><dt>Sample number</dt><dd>0900 000 0000</dd></div></dl><p class="c-m">You approve it on a sample phone screen next. There is no login and no code to type.</p>`,
    card: () => `<div class="c-cg">${face(S.card)}<div class="c-cf"><dl class="c-read c-two"><div class="c-wide"><dt>Card number</dt><dd>${S.card?.n || 'Empty'}</dd></div><div class="c-wide"><dt>Name on card</dt><dd>${esc(S.card?.name || 'Empty')}</dd></div><div><dt>Until</dt><dd>${S.card?.exp || 'Empty'}</dd></div><div><dt>Code</dt><dd>${S.card?.code || 'Empty'}</dd></div></dl></div></div><button class="c-btn c-q c-w" data-c="card">${S.card ? 'Use another test card' : 'Use a random test card'}</button><p class="c-m">These boxes cannot be typed in. Please never enter a real card on a sample site.</p>`,
    bank: () => '<dl class="c-read"><div><dt>Pay with</dt><dd>Online banking</dd></div></dl><p class="c-m">A real shop would send you to your bank here. In this demo you approve it on a sample screen, with no login.</p>',
    shop: () => `${chips('s', SHOPS, S.shop)}<p class="c-m">You get a sample payment slip with a reference number, then mark it as paid yourself.</p>`,
  };
  const scr = {
    details: () => `<h1 tabindex="-1">Your details</h1><p class="c-m c-lede">The tickets are made out to this name.</p>${account?.name ? `<dl class="c-box c-who2">${[['Name', account.name], ['Email', account.email], ['Mobile', account.mobile]].filter(a => a[1]).map(([a, b]) => `<div><dt>${a}</dt><dd>${esc(b)}</dd></div>`).join('')}</dl>${onEdit ? '<button class="c-link" data-c="edit">Edit details</button>' : ''}<div class="c-act"><button class="c-btn c-w" data-c="pay">Continue to payment</button></div>` : `<p class="c-box">There is no account on this device yet.</p>${onEdit ? '<div class="c-act"><button class="c-btn c-w" data-c="edit">Create your account</button></div>' : ''}`}`,
    pay: () => `<h1 tabindex="-1">How would you like to pay?</h1><div class="c-ways" role="radiogroup" aria-label="Payment method">${WAYS.map(([id, a, b]) => `<div class="c-way${S.way === id ? ' c-on' : ''}"><label><input type="radio" name="c-way" value="${id}" ${S.way === id ? 'checked' : ''}><i></i><span><b>${a}</b><span class="c-m">${b}</span></span></label>${S.way === id ? `<div class="c-in">${inside[id]()}</div>` : ''}</div>`).join('')}</div><div class="c-act"><button class="c-btn c-w" data-c="go"${S.way === 'card' && !S.card ? ' aria-disabled="true"' : ''}>${S.way === 'shop' ? 'Get a payment slip' : S.way === 'card' ? `Pay ${pay$}` : `Continue with ${S.way === 'bank' ? 'online banking' : via()}`}</button><button class="c-link c-mid" data-c="fail">Try a failed payment</button></div>`,
    approve: () => `<div class="c-appr"><div class="c-txt"><h1 tabindex="-1">Approve it on the phone.</h1><p class="c-m c-lede">This is our own sample screen, not ${S.way === 'bank' ? 'your bank' : S.wallet}. Approve the payment to go on, or decline it to see what happens.</p></div><div class="c-ph"><div class="c-scr"><div class="c-bar"><span>9:41</span><b>Demo</b></div><p class="c-wn">${via()}</p><p class="c-m">Pay Phoebe’s Arena</p><p class="c-amt">${pay$}</p><dl><div><dt>From</dt><dd>${S.way === 'bank' ? 'Sample account' : '0900 000 0000'}</dd></div><div><dt>For</dt><dd>${many(items.length)}</dd></div></dl><div class="c-pb"><button class="c-btn c-w" data-c="yes">Approve payment</button><button class="c-btn c-q c-w" data-c="no">Decline</button></div></div></div></div>`,
    slip: () => `<div class="c-appr"><div class="c-txt"><h1 tabindex="-1">Your payment slip</h1><p class="c-m c-lede">At a real counter you would show this number and pay in cash. Here you only mark it as paid.</p><div class="c-act c-wideonly"><button class="c-btn c-w" data-c="yes">Mark as paid</button></div></div><div class="c-slip"><div class="c-sh"><b>${via()}</b><span>Demo</span></div><small>Reference number</small><strong>${S.ref}</strong><dl><div><dt>Pay to</dt><dd>Phoebe’s Arena</dd></div><div><dt>For</dt><dd>${many(items.length)}</dd></div><div><dt>Amount</dt><dd>${pay$}</dd></div></dl><p>Sample slip. No counter can take it.</p></div><div class="c-act c-narrowonly"><button class="c-btn c-w" data-c="yes">Mark as paid</button></div></div>`,
    work: () => big('c-work', '<i class="c-spin"></i>', 'Checking the payment', `${via()}, ${pay$}`),
    fail: () => big('c-bad', I.no, 'The payment did not go through.', S.why, `<div class="c-act"><button class="c-btn c-w" data-c="again">Try again</button><button class="c-btn c-q c-w" data-c="pay">Pay another way</button></div>`),
    ok: () => big('c-good', I.ok, 'Payment successful', `${pay$} ${S.way === 'shop' ? `at a ${via().toLowerCase()}` : S.way === 'bank' ? 'with online banking' : S.way === 'card' ? 'by card' : `with ${via()}`}. Your ${items.length === 1 ? 'ticket is' : 'tickets are'} going to the printer.`),
    over: () => big('c-bad', I.clock, 'Your 10 minutes are up.', 'The places are free again and nothing was paid. You can pick them once more if nobody else has taken them.', '<div class="c-act"><button class="c-btn c-w" data-c="leave">Back to the arena</button></div>'),
  };
  function show(step, focus = 'h1') {
    S.step = step; root.dataset.step = step; onStep?.(step); main.innerHTML = `<div class="c-pg">${scr[step]()}</div>`; const n = { details: 0, ok: 2 }[step] ?? 1; root.querySelectorAll('.c-steps li').forEach((l, i) => { l.toggleAttribute('data-on', i <= n); i === n ? l.setAttribute('aria-current', 'step') : l.removeAttribute('aria-current') });
    $('.c-back').hidden = /work|ok|over/.test(step); $('.c-hold').style.visibility = holdUntil && !/ok|over/.test(step) ? '' : 'hidden'; root.scrollTop = 0; main.querySelector(focus)?.focus({ preventScroll: true });
    if (/work|fail|ok|over/.test(step)) say(main.querySelector('h1').textContent);
  }
  const later = (f, ms) => { clearTimeout(timer); timer = setTimeout(() => !gone && f(), ms) };
  /** the one place a payment is decided; a second press finds it already busy */
  function settle(good, why) {
    if (S.step === 'work' || paid || lapsed) return; if (holdUntil && Date.now() >= holdUntil) return expire(); if (good) paid = true; S.why = why || 'The sample payment was refused on purpose. Nothing was charged.'; show('work');
    later(() => { if (!good) { S.step = 'fail'; return lapsed ? expire() : show('fail') } off(); S.card = null; show('ok'); later(() => { const m = via(); gone = true; onPaid?.(m) }, 1500) }, 1500);
  }
  function expire() { lapsed = true; if (gone || paid || /work|over/.test(S.step)) return; S.card = null; show('over'); onExpire?.() }
  function back() { if (/work|ok/.test(S.step)) return; if (S.step === 'details' || S.step === 'over') { if (!gone) { gone = true; api.destroy(); onBack?.() } } else show(S.step === 'pay' ? 'details' : 'pay') }
  const act = {
    back, leave: back, pay: () => show('pay'), edit: () => onEdit?.(), no: () => settle(false, 'You declined it on the sample screen. Nothing was charged.'), yes: () => /approve|slip/.test(S.step) && settle(true), fail: () => settle(false),
    card() { S.card = testCard(); keep('[data-c=card]'); say('A test card is filled in.') },
    go() { if (S.way === 'card') { if (!S.card) { say('Use a random test card first.'); main.querySelector('[data-c=card]').focus(); return } settle(true) } else if (S.way === 'shop') { S.ref = `DEMO ${1000 + rnd(9000)} ${1000 + rnd(9000)}`; show('slip') } else show('approve') },
    again() { S.way === 'card' ? show('pay', '[data-c=go]') : act.go() },
  };
  const keep = f => { const y = root.scrollTop; show('pay', f); root.scrollTop = y };
  root.addEventListener('click', e => { const b = e.target.closest('[data-c]'); b && !b.disabled && act[b.dataset.c]?.() });
  root.addEventListener('change', e => { const { name, value } = e.target; if (name === 'c-way') { S.way = value; keep(`[name=c-way][value=${value}]`) } else if (name === 'c-w') { S.wallet = value; keep(`[name=c-w][value="${value}"]`) } else if (name === 'c-s') { S.shop = value; keep(`[name=c-s][value="${value}"]`) } });
  const lift = layer(host, root, { esc: back }); show('details'); let told = 0;
  off = hold(holdUntil, (s, t) => { $('.c-hold b').textContent = t; root.classList.toggle('c-late', s <= 60); if (s && s <= 60 && !told) { told = 1; say('One minute left to pay.') } }, expire);
  const api = { state: () => S.step, destroy() { gone = true; clearTimeout(timer); off(); lift() } }; return api;
}

// ---- the ticket: one drawing for the printer, the wallet and the saved picture ----------------------------------------------
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }, seeded = s => { let a = hash(s) || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296 } };
/** the sample code printed under the QR, and the words the QR holds: nothing about the person */
export const codeOf = t => t.code || (() => { const r = seeded(t.id + full(t)), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', g = () => Array.from({ length: 4 }, () => A[Math.floor(r() * A.length)]).join(''); return `${g()}-${g()}` })();
/** a ticket that is not in use now: on resale, sold or cancelled. Its code and sharing are off. Knows the marks of resale.js and of the profile */
export const offOf = t => ({ sold: 'Sold', cancelled: 'Cancelled', resale: 'On resale', listed: 'On resale', buying: 'On resale' })[t.status === 'unsold' ? '' : t.void && t.resale?.status !== 'sold' ? 'cancelled' : t.status in { sold: 1, cancelled: 1, resale: 1 } ? t.status : t.resale?.status] || '';
const shown = t => offOf(t) ? { ...t, code: offOf(t) } : t;
const SIZE = { wide: [940, 372], tall: [360, 634] }, pics = new Map();
export const picture = src => { if (!src) return Promise.resolve(null); if (!pics.has(src)) pics.set(src, new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => { pics.delete(src); r(null) }; i.src = src })); return pics.get(src) };
export const fonts = () => Promise.race([Promise.all(['400', '500', '600'].map(w => document.fonts.load(w + ' 40px HG', 'Aa₱'))), new Promise(r => setTimeout(r, 1500))]).catch(() => { });
/** what is printed on a ticket: the event's own picture if it brings one, else the view from the seat */
const printed = async t => await picture(evOf(t).ticket) || picture(t.img);
/** the paper: die-cut round corners, the fine teeth of the feed perforation top and bottom, a notch where stub and picture meet */
function paper(x, W, H, tall, cut) {
  const R = 15, p = 6.2, r = 1.25, nt = 11, teeth = (a, b, y, up) => { const n = Math.floor(Math.abs(b - a) / p), d = Math.sign(b - a), o = a + d * (Math.abs(b - a) - n * p) / 2; for (let i = 0; i < n; i++) { const c = o + d * (i + .5) * p; if (!tall && Math.abs(c - cut) < nt + 3) { if (Math.abs(c - cut) <= p / 2 + .01) { x.lineTo(cut - d * nt, y); x.arc(cut, y, nt, up ? Math.PI : 0, up ? 0 : Math.PI, true) } continue } x.lineTo(c - d * r, y); x.arc(c, y, r, up ? Math.PI : 0, up ? 0 : Math.PI, true) } };
  x.beginPath(); x.moveTo(R, 0); teeth(R, W - R, 0, true); x.lineTo(W - R, 0); x.arcTo(W, 0, W, R, R); if (tall) { x.lineTo(W, cut - nt); x.arc(W, cut, nt, -Math.PI / 2, Math.PI / 2, true) } x.arcTo(W, H, W - R, H, R); teeth(W - R, R, H, false); x.lineTo(R, H); x.arcTo(0, H, 0, H - R, R); if (tall) { x.lineTo(0, cut + nt); x.arc(0, cut, nt, Math.PI / 2, -Math.PI / 2, true) } x.arcTo(0, 0, R, 0, R); x.closePath();
}
export async function drawTicket(c, t, { tall = false, scale = 2, no } = {}) {
  await fonts(); const im = await printed(t), [W, H] = SIZE[tall ? 'tall' : 'wide'], x = c.getContext('2d'), e = evOf(t), cut = tall ? 268 : 556, INK = '#0c0d11', G = '#5a606d';
  c.width = Math.round(W * scale); c.height = Math.round(H * scale); x.scale(c.width / W, c.height / H); x.save(); paper(x, W, H, tall, cut); x.clip(); x.fillStyle = '#eff1f4'; x.fillRect(0, 0, W, H);
  const pw = tall ? W : cut, ph = tall ? cut : H; x.save(); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.fillStyle = '#0c0d12'; x.fillRect(0, 0, pw, ph);
  if (im) { const k = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), w = im.naturalWidth * k, h = im.naturalHeight * k; x.imageSmoothingQuality = 'high'; x.drawImage(im, (pw - w) * .55, (ph - h) / 2, w, h) }
  const g = x.createLinearGradient(0, ph * .42, 0, ph); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.86)'); x.fillStyle = g; x.fillRect(0, 0, pw, ph); x.restore();
  const tx = (a, X, Y, z, w = 400, f = INK, al = 'left', max) => { a = String(a ?? ''); x.fillStyle = f; x.textAlign = al; const set = () => { x.font = `${w} ${z}px HG, Inter, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = z > 24 ? -z * .03 + 'px' : '0px' }; set(); while (max && z > 9 && x.measureText(a).width > max) { z -= .5; set() } x.fillText(a, X, Y); return x.measureText(a).width };
  // fibres in the stock, so that the white is paper and not a white box
  const r = seeded('stock'); for (let i = 0; i < 900; i++) { x.fillStyle = r() > .5 ? 'rgba(60,66,80,.05)' : 'rgba(255,255,255,.5)'; x.fillRect(tall ? r() * W : pw + r() * (W - pw), tall ? ph + r() * (H - ph) : r() * H, .6 + r() * 1.6, .7) }
  x.fillStyle = 'rgba(40,44,54,.34)'; if (tall) for (let i = 18; i < W - 16; i += 7) x.fillRect(i, cut - .7, 3.6, 1.4); else for (let i = 18; i < H - 16; i += 7) x.fillRect(cut - .7, i, 1.4, 3.6);
  const px = tall ? 22 : 28; tx(e.name, px, ph - (tall ? 44 : 50), tall ? 31 : 42, 500, '#fff', 'left', pw - 2 * px); tx(e.date, px, ph - (tall ? 20 : 24), tall ? 14 : 16, 400, '#dfe4ec', 'left', pw - 2 * px);
  // the stub is built around the QR: its left edge is the edge of every line above and below it, its height is the height of the four facts beside it
  const L = tall ? 22 : cut + 28, E = W - (tall ? 22 : 28), y0 = tall ? cut + 33 : 42, st = t.kind === 'stand', su = t.kind === 'suite', Q = tall ? 176 : 170, qy = tall ? cut + 128 : 142, foot = qy + Q + (tall ? 30 : 32); tx('Phoebe’s Arena', L, y0, 15.5, 600); tx(no || (su ? `Admits ${guests(t)}` : 'Admit one'), E, y0, 14, 400, G, 'right');
  const a = y0 + (tall ? 32 : 34); if (st || su) { tx(su ? 'Whole suite' : 'Standing area', L, a, 13, 400, G); tx(place(t), L, a + 39, 38, 500, INK, 'left', E - L) } else { let X = L; for (const [k, v] of [['Section', t.section], ['Row', t.row], ['Seat', t.n]]) { tx(k, X, a, 13, 400, G); X += Math.max(tx(v, X, a + 40, 44, 500), 40) + 30 } }
  const code = ticketText(codeOf(t)), edge = 4 * Q / qr(code).size; drawQr(x, code, L - edge, qy - edge, Q + 2 * edge, { dark: INK, light: null });
  // a long name takes two lines and the other facts close up, so that nothing is squeezed or runs into its neighbour
  const X = L + Q + (tall ? 18 : 24), m = E - X, wide = a => { x.font = '500 16px HG, Inter, sans-serif'; if ('letterSpacing' in x) x.letterSpacing = '0px'; return x.measureText(a).width }, clip = a => { if (wide(a) <= m) return a; while (a && wide(a + '…') > m) a = a.slice(0, -1); return a.trimEnd() + '…' };
  const N = ['']; for (const w of String(t.holder || 'Guest').trim().split(/(?<=[\s-])/)) { const l = N.length - 1; !N[l] || wide((N[l] + w).trimEnd()) <= m ? N[l] += w : N.length < 2 ? N.push(w) : N[l] += w } const two = N.length > 1, F = [['Name', clip(N[0].trimEnd())], st ? ['Entry number', t.entry || t.n || 1] : su ? ['Guests', +t.guests || 1] : ['Level', t.level || { 2: 'Lower Box', 4: 'Upper Box', 5: 'General Admission' }[String(t.section)[0]] || 'Seat'], ['Entry code', codeOf(t)], ['Sample price', peso(t.price)]];
  const step = (Q - 29 - (two ? 18 : 0)) / 3; F.forEach(([k, v], i) => { const y = qy + 10 + i * step + (i && two ? 18 : 0); tx(k, X, y, 13, 400, G); tx(v, X, y + 19, 16, 500, INK, 'left', m) }); if (two) tx(clip(N[1].trimEnd()), X, qy + 47, 16, 500);
  tx('Not valid for entry.', L + tx('Sample ticket.', L, foot, 13, 600) + 5, foot, 13, 400, G);
  x.restore(); return c;
}
const told = t => { const e = evOf(t); return `Ticket for ${e.name}, ${e.date}. ${full(t)}. Name ${t.holder || 'Guest'}. ${peso(t.price)}. Sample ticket, not valid for entry.` };
/** the ticket as a picture file, and the event as a calendar file */
export const ticketPicture = async t => { const c = document.createElement('canvas'); await drawTicket(c, t); return new Promise(r => c.toBlob(r, 'image/png')) };
export function calendarFile(t) {
  const e = evOf(t), q = v => String(v).replace(/([\\,;])/g, '\\$1').replace(/\s*\n\s*/g, ' '), fold = l => { const o = []; while (l.length > 60) { o.push(l.slice(0, 60)); l = ' ' + l.slice(60) } return [...o, l].join('\r\n') };
  return new Blob([['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Phoebes Arena//Concept//EN', 'CALSCALE:GREGORIAN', 'BEGIN:VEVENT', `UID:${hash(t.id + e.id)}@phoebes-arena.invalid`, `DTSTAMP:${new Date().toISOString().replace(/[-:]|\.\d+/g, '')}`, `DTSTART:${e.ics}`, `DTEND:${e.end || e.ics}`, `SUMMARY:${q(e.name)} at Phoebe’s Arena`, `LOCATION:${q('Phoebe’s Arena (concept)')}`, `DESCRIPTION:${q(full(t) + '. Sample ticket, not valid for entry.')}`, 'END:VEVENT', 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n'], { type: 'text/calendar;charset=utf-8' });
}
export const slug = t => `${evOf(t).id || 'ticket'}-${t.section}${t.kind === 'stand' || t.kind === 'suite' ? '' : `-${t.row}${t.n}`}`.toLowerCase();
export const keepFile = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000) };

// ---- the ticket machine -------------------------------------------------------------------------------------------------
// Everything that moves is a pure function of the time t, so it can be skipped, checked frame by frame and never drifts.
// The machine is a path-traced picture in units u; the numbers below are where its parts sit in that picture.
const RIG = { wide: { img: 'wide', w: 180, h: 62, top: 36, t: 64, disp: [20, 43], teeth: 131 }, tall: { img: 'tall', w: 60, h: 80, top: 36, t: 29, disp: [1, 16.4], teeth: 61 } }, SLOT = 3.72, HEAD = 20.1, DV = [9.33, 14.59], PITCH = .5, DEEP = .32;
/** the feed: a stepper motor pulls the paper line by line, hesitating now and then while the next lines arrive */
function feed(n, D, seed) { const r = seeded(seed), w = Array.from({ length: n }, (_, i) => (.75 + r() * .5) * (i % 11 === 10 ? 2.7 : 1)), s = w.reduce((a, b) => a + b); let t = 0; return w.map(a => { const o = { t, d: a / s * D }; t += o.d; return o }) }
function plan(n) { const T = []; let t = 1.15; for (let i = 0; i < n; i++) { const D = i ? 1.75 : 2.5, steps = feed(i ? 26 : 34, D, 'feed' + i), pull = t + D + .16, tear = pull + .2, free = tear + .34, land = free + .56; T.push({ t, D, steps, pull, tear, free, land }); t = free + .3 } return { T, end: T[n - 1].land + .45 } }
/** the picture with the QR on it is the ticket itself: said wherever it can be saved */
const PRIVATE = share => `<p class="c-m c-priv">${share ? 'Share covers your QR. ' : ''}Save picture shows it: keep this one private.</p>`;
const TILT = [-.9, .8, -.4, 1.1];

export function printTickets({ host, tickets, reduced, sound: loud = false, onSound, onDone, onShare }) {
  const n = tickets.length, P = plan(Math.max(1, n)); let gone = false, over = false, raf, t0 = 0, t = 0, fixed = false, G, top = 0, sound = null, played = 0, busy = false, tex = [], texT = null, moved;
  const root = make(`<div class="c-print" role="dialog" aria-modal="true" aria-label="Ticket machine"><div class="c-rig"><img class="c-base" alt=""><img class="c-glow" alt=""><div class="c-lcd" aria-hidden="true"><b></b><i><s></s></i></div></div><canvas class="c-fx" aria-hidden="true"></canvas><p class="c-m c-dl">Demo. No real ticket.</p><div class="c-ctl"><button class="c-btn c-q c-s" data-c="sound" aria-pressed="${!!loud}">Sound ${loud ? 'on' : 'off'}</button><button class="c-btn c-q c-s" data-c="skip">Skip</button></div><div class="c-tray" aria-hidden="true"></div><div class="c-end" hidden><div class="c-hd"><h1 tabindex="-1">${n === 1 ? 'Your ticket is ready.' : 'Your tickets are ready.'}</h1><p class="c-m">${DEMO.replace('checkout', 'tickets')}</p></div><div class="c-deck"></div><div class="c-ft">${n > 1 ? `<div class="c-pg2"><button class="c-ic" data-c="prev" aria-label="Previous ticket">${I.l}</button><span></span><button class="c-ic" data-c="next" aria-label="Next ticket">${I.r}</button></div>` : ''}<div class="c-row">${onShare ? '<button class="c-btn" data-c="share">Share</button>' : ''}<button class="c-btn c-q" data-c="save">Save picture</button><button class="c-btn${onShare ? ' c-q' : ''}" data-c="done">My tickets</button></div>${PRIVATE(onShare)}</div></div><p class="c-vh" role="status"></p></div>`);
  const $ = s => root.querySelector(s), fx = $('.c-fx'), x = fx.getContext('2d'), rig = $('.c-rig'), glow = $('.c-glow'), lcd = $('.c-lcd b'), bar = $('.c-lcd s'), deck = $('.c-deck'), say = a => { $('[role=status]').textContent = a };
  const buf = document.createElement('canvas'), shade = document.createElement('canvas');                                                                   // one soft shadow, reused by every ticket
  function layout() {
    const W = root.clientWidth, H = root.clientHeight, wide = W / H > 1, R = RIG[wide ? 'wide' : 'tall'], [a, b] = SIZE[wide ? 'wide' : 'tall'], w = Math.round(wide ? Math.min(W * .5, H * .31 * a / b, 820) : Math.min(W * .7, H * .53 * a / b)), h = w * b / a, u = w / R.t, sy = Math.round(Math.max(H * (wide ? .275 : .262), (HEAD - SLOT) * u + (wide ? 18 : 62)));
    G = { W, H, wide, R, w, h, u, cx: W / 2, sy, pile: H - h - Math.max(22, H * .042), dp: Math.min(W > 1700 ? 1.5 : 2, devicePixelRatio || 1) };
    fx.width = W * G.dp; fx.height = H * G.dp; Object.assign(rig.style, { width: R.w * u + 'px', height: R.h * u + 'px', left: W / 2 - R.w * u / 2 + 'px', top: sy - (R.top - SLOT) * u + 'px' }); rig.className = 'c-rig c-' + R.img;
    for (const [q, k] of [[$('.c-base'), 'base'], [glow, 'glow']]) { const s = `${css}img/printer-${R.img}-${k}.webp?v=1`; if (q.src !== s) q.src = s }
    Object.assign($('.c-lcd').style, { left: (R.disp[0] + R.w / 2) * u + 'px', width: (R.disp[1] - R.disp[0]) * u + 'px', top: (R.top - DV[1]) * u + 'px', height: (DV[1] - DV[0]) * u + 'px', fontSize: Math.max(9.5, u * (wide ? 1.62 : 1.5)) + 'px' });
    Object.assign($('.c-tray').style, { width: Math.min(W - 16, w * (wide ? 1.12 : 1.2)) + 'px', height: H - G.pile - h + 2 + 'px' });
    const m = G.m = Math.round(w * .09), k = .5; shade.width = (w + 2 * m) * k; shade.height = (h + 2 * m) * k; const s = shade.getContext('2d'); s.scale(k, k); s.shadowColor = 'rgba(0,0,0,.95)'; s.shadowBlur = m * .62 * k; s.shadowOffsetX = 6000 * k; s.fillRect(m - 6000, m, w, h);
    if (texT !== wide) { texT = wide; tex = tickets.map((q, i) => { const c = document.createElement('canvas'); c.width = 2; drawTicket(c, q, { tall: !wide, scale: Math.min(2, w * Math.max(1.6, G.dp) / a * 1.15), no: n > 1 ? `${i + 1} of ${n}` : '' }).then(() => { !gone && !over && (fixed || t >= P.end) && draw(t) }); return c }) }
  }
  // where ticket i is at time t: how much paper is out, how far the tear has come, how far it has fallen
  function pose(i, t) {
    const o = P.T[i]; if (t < o.t) return null; const q = t - o.t; let out_ = 0, wob = 0; for (const [j, s] of o.steps.entries()) { const l = q - s.t; if (l <= 0) break; out_ += out(clamp(l / (s.d * .6))) / o.steps.length; if (l < .7) wob += Math.exp(-7 * l) * Math.sin(l * 44) * (j % 11 === 0 ? 1.6 : .8) }
    const pull = soft(clamp((t - o.pull) / .2)), tear = clamp((t - o.tear) / .34), fall = clamp((t - o.free) / .56); return { out: out_, wob: wob * out_, pull, tear, fall, rip: tear < 1 ? soft(tear) : 1 };
  }
  function sheet(i, p) {
    const { w, h, sy, cx, u, m, dp } = G, c = tex[i]; if (!c || c.width < 9) return; const free = p.tear >= 1, len = h * p.out, k = p.fall, drop = k < .8 ? (k / .8) ** 2 : 1, bump = k > .8 ? Math.sin((k - .8) / .2 * Math.PI) : 0;
    const ang = free ? mix(-(G.wide ? 1.9 : 3), TILT[i % 4], soft(k)) : -(G.wide ? 1.9 : 3) * p.rip, a = ang * Math.PI / 180, px = free ? mix(w / 2, 0, soft(k)) : -w / 2 + w * p.rip, y = sy + p.pull * 2.5 + (free ? (G.pile - sy) * drop + bump * -2.5 + 4 * Math.min(1, k * 8) : 0);
    // the roll the paper came from still shows: the free end curls towards you, less so when it is pulled or lies flat
    const curl = (.42 * soft(clamp(p.out * 1.3)) * (1 - .55 * p.pull) + (free ? .3 * Math.sin(k * Math.PI) : 0)) * (free ? 1 - soft(k) : 1), lean = (.05 + p.wob * .035) * (free ? 1 - k : 1), f = 1500 * (w / 500), N = Math.max(8, Math.ceil(len * dp / 2)), ds = len / N, sc = c.width / w;
    x.save(); if (!free || k < .25) { x.beginPath(); const e = PITCH * u, d = DEEP * u, x0 = cx - G.R.teeth / 2 * e, up = sy; x.moveTo(0, G.H + 9); x.lineTo(0, up - d); x.lineTo(x0, up - d); for (let j = 0; j < G.R.teeth; j++) { x.lineTo(x0 + (j + .5) * e, up); x.lineTo(x0 + (j + 1) * e, up - d) } x.lineTo(G.W, up - d); x.lineTo(G.W, G.H + 9); x.clip() }
    x.translate(cx + px, y); x.rotate(a); x.translate(-px + (free ? soft(k) * [-5, 6, 3, -7][i % 4] * w / 500 : 0), free && k > 0 ? soft(k) * i * 1.5 : 0);
    const lift_ = free ? 1 - drop : 1, sx = m * (.1 + .5 * lift_), sY = m * (.22 + .75 * lift_); x.globalAlpha = .5 + .3 * (1 - lift_); const cutS = (h - len) * .5; x.drawImage(shade, 0, cutS, shade.width, shade.height - cutS, -w / 2 - m + sx * .3, -m + sY, w + 2 * m, len + 2 * m); x.globalAlpha = 1;
    // the bent sheet is built upright, one whole row of pixels after the other, and only then turned: no seams between the rows
    const bd = dp < 1.5 ? 2 : dp, pts = [], bw = Math.ceil(w * bd * 1.3), bh = Math.ceil((h * 1.15 + 4) * bd); let Y = 0, z = 0; for (let j = 0; j <= N; j++) { const q = j / N, th = lean + curl * q ** 2.4 * 1.9 - curl * .14, g = f / (f - z); pts.push([Y * g, w * g / 2, th]); Y += ds * Math.cos(th); z += ds * Math.sin(th) }
    if (buf.width !== bw || buf.height !== bh) { buf.width = bw; buf.height = bh } const s = buf.getContext('2d'); s.setTransform(1, 0, 0, 1, 0, 0); s.globalCompositeOperation = 'source-over'; s.clearRect(0, 0, bw, bh);
    const end = pts[N][0], step = bd > 1.4 ? 2 : 1; for (let r = 0, j = 0; r < end * bd; r += step) { const at = r / bd; while (j < N - 1 && pts[j + 1][0] <= at) j++; const u0 = clamp((at - pts[j][0]) / (pts[j + 1][0] - pts[j][0] || 1)), W2 = mix(pts[j][1], pts[j + 1][1], u0) * bd, v = (h - len + (j + u0) * ds) * sc; s.drawImage(c, 0, Math.min(c.height - 1, v), c.width, Math.max(1, Math.min(step / bd * sc, c.height - v)), bw / 2 - W2, r, W2 * 2, Math.min(step, end * bd - r)) }
    // light from above and in front: where the paper turns up it catches more of it, where it leans away it falls off
    s.setTransform(bd, 0, 0, bd, bw / 2, 0); s.globalCompositeOperation = 'source-atop'; const fill = (g, d) => { s.fillStyle = g; s.fillRect(-w, 0, w * 2, d) }, gr = s.createLinearGradient(0, 0, 0, Math.max(1, end)), gw = s.createLinearGradient(0, 0, 0, Math.max(1, end)); for (let j = 0; j <= 12; j++) { const th = pts[Math.round(j / 12 * N)][2], v = Math.cos(th) * .9 + Math.sin(th) * .62 - .1 * lift_; gr.addColorStop(j / 12, `rgba(4,6,12,${clamp(1 - v, 0, .7).toFixed(3)})`); gw.addColorStop(j / 12, `rgba(255,255,255,${clamp((v - .93) * .9, 0, .3).toFixed(3)})`) } fill(gr, end); fill(gw, end);
    const near = 1 - (free ? soft(clamp(k * 2)) : 0); if (near > 0) { const d1 = 17 * u / 9, d2 = Math.min(150, w * .36), q1 = s.createLinearGradient(0, 0, 0, d1), q2 = s.createLinearGradient(0, 0, 0, d2); q1.addColorStop(0, `rgba(0,2,8,${.8 * near})`); q1.addColorStop(.35, `rgba(0,4,12,${.3 * near})`); q1.addColorStop(1, 'rgba(0,4,12,0)'); q2.addColorStop(0, `rgba(96,176,255,${.4 * near})`); q2.addColorStop(.4, `rgba(96,176,255,${.1 * near})`); q2.addColorStop(1, 'rgba(96,176,255,0)'); fill(q2, d2); fill(q1, d1) }
    s.fillStyle = 'rgba(255,255,255,.35)'; s.fillRect(-w, end - 1, w * 2, 1); x.imageSmoothingQuality = 'high'; x.drawImage(buf, -bw / bd / 2, 0, bw / bd, bh / bd); x.restore();
  }
  // the few fibres that jump off the edge while it tears
  function dust(i, t) { const o = P.T[i], q = t - o.tear; if (q < 0 || q > 1) return; const r = seeded('dust' + i), { w, sy, cx } = G; for (let j = 0; j < 14; j++) { const at = r(), l = q - at * .34, vx = (r() - .5) * 46, vy = 12 + r() * 40, z = .7 + r() * 1.1; if (l <= 0 || l > .55) continue; x.fillStyle = `rgba(238,242,248,${(.85 * (1 - l / .55)).toFixed(2)})`; x.fillRect(cx - w / 2 + at * w + vx * l, sy + vy * l + 260 * l * l, z * 1.7, z) } }
  function draw(time) {
    x.setTransform(G.dp, 0, 0, G.dp, 0, 0); x.clearRect(0, 0, G.W, G.H); let i = 0; const L = [];
    for (; i < n; i++) { const p = pose(i, time); if (p) L.push([i, p]) } for (const [j, p] of L) sheet(j, p); for (const [j] of L) dust(j, time);
    // the machine wakes: the slot light strikes like a cold tube, then breathes with the motor
    const F = [[.35, 0], [.38, .7], [.44, .12], [.54, .85], [.6, .4], [.72, 1]], fl = time < .35 ? 0 : (F.filter(a => a[0] <= time).pop() || [0, 1])[1], cur = P.T.findIndex(o => time < o.free), o = P.T[cur], run = o && time >= o.t && time < o.t + o.D; let beat = 0; if (run) { const s = o.steps.filter(s => s.t <= time - o.t).pop(); beat = 1 - clamp((time - o.t - s.t) / s.d) }
    rig.style.opacity = $('.c-tray').style.opacity = soft(clamp(time / .5)); glow.style.opacity = fl * (run ? .86 + .14 * beat : 1); rig.style.transform = run ? `translateY(${(beat > .6 ? .35 : 0)}px)` : '';
    const word = time < .5 ? '' : time < 1.1 ? 'Ready' : cur < 0 ? n > 1 ? 'Take your tickets' : 'Take your ticket' : n > 1 ? `Printing ${cur + 1} of ${n}` : 'Printing'; if (lcd.textContent !== word) { lcd.textContent = word; time > 1.1 && !fixed && say(word) } const done = cur < 0 ? 1 : time < 1.1 ? 0 : (cur + (pose(cur, time)?.out || 0)) / n; bar.style.transform = `scaleX(${done})`; bar.parentNode.style.opacity = time > 1.1 ? 1 : 0;
  }
  // ---- sound: made here, off until asked for
  function click(o, g, f, d) { const a = sound; if (!a) return; const s = a.createBufferSource(), b = a.createBuffer(1, a.sampleRate * d, a.sampleRate), c = b.getChannelData(0); for (let i = 0; i < c.length; i++) c[i] = (Math.random() * 2 - 1) * (1 - i / c.length) ** 2; const q = a.createBiquadFilter(), v = a.createGain(); q.type = 'bandpass'; q.frequency.value = f; q.Q.value = 1.2; v.gain.value = g; s.buffer = b; s.connect(q).connect(v).connect(a.destination); s.start(a.currentTime + o) }
  function noises(a, b) { if (!sound) return; for (const o of P.T) { for (const s of o.steps) { const q = o.t + s.t; if (q >= a && q < b) { click(0, .16, 1500, .035); click(0, .2, 260, .05) } } if (o.tear >= a && o.tear < b) for (let j = 0; j < 22; j++) click(j * .0145, .1 + j * .004, 2600 + j * 90, .03); const l = o.free + .45; if (l >= a && l < b) click(0, .16, 420, .09) } }
  const tick = now => { if (gone || over || fixed) return; if (!t0) t0 = now - t * 1000; const was = t; t = Math.max(t, (now - t0) / 1000); if (t - was > .25) { t0 += (t - was - .016) * 1000; t = was + .016 } noises(was, t); draw(Math.min(t, P.end)); t >= P.end ? finish() : raf = requestAnimationFrame(tick) };

  // ---- the end: the machine goes, the stack comes up and can be flipped through
  function finish(now) {
    if (over || gone) return; over = true; cancelAnimationFrame(raf); draw(P.end); root.classList.add('c-over'); $('.c-end').hidden = false; $('.c-ctl').remove(); $('.c-dl').remove(); deck.replaceChildren();
    tickets.forEach((q, i) => { const c = document.createElement('canvas'), b = make(`<div class="c-tk" data-c="next" role="img" aria-label="${esc(told(q))}"></div>`); b.append(c); deck.append(b) }); size(); top = 0;
    const D = deck.getBoundingClientRect(), [w] = SIZE[G.wide ? 'wide' : 'tall'], s = G.w / deck.offsetWidth;
    if (!now && !reduced) { [...deck.children].forEach((b, i) => { b.style.transition = 'none'; b.style.zIndex = i; b.style.transform = `translate(${G.cx - D.left - D.width / 2 + [-5, 6, 3, -7][i % 4] * G.w / 500}px,${G.pile + 4 + i * 1.5 + G.h / 2 - D.top - D.height / 2}px) rotate(${TILT[i % 4]}deg) scale(${s})` }); Promise.all([...deck.children].map(b => b.ready)).then(() => { if (gone) return; deck.offsetWidth; root.classList.add('c-rise'); fx.style.opacity = 0; [...deck.children].forEach(b => { b.style.transition = '' }); stack(); $('h1').focus({ preventScroll: true }) }) }
    else { root.classList.add('c-rise', 'c-calm'); fx.style.opacity = 0; stack(); $('h1').focus({ preventScroll: true }) }
    say(`${n === 1 ? 'Your ticket is' : `Your ${n} tickets are`} ready.`);
  }
  /** the open size of the stack; also after the window has changed */
  function size() { const W = root.clientWidth, H = root.clientHeight, low = H < 560 && W > H, tall = W / H <= 1, [a, b] = SIZE[tall ? 'tall' : 'wide'], w = tall ? Math.min(W - 44, 400, (H - 300) * a / b) : low ? Math.min(W * .6, (H - 60) * a / b) : Math.min(W * .72, 980, (H - 346) * a / b); Object.assign(deck.style, { width: w + 'px', height: w * b / a + 'px' }); [...deck.children].forEach((e, i) => { e.ready = drawTicket(e.firstChild, tickets[i], { tall, scale: Math.min(2.4, w / a * Math.min(2, devicePixelRatio || 1) * 1.1), no: n > 1 ? `${i + 1} of ${n}` : '' }) }) }
  function stack() { [...deck.children].forEach((b, i) => { const d = (i - top + n) % n; b.style.zIndex = n - d; b.style.transform = d ? `translate(${[0, 7, -8, 5][d]}px,${[0, 13, 21, 30][d]}px) rotate(${[0, 1.5, -1.6, .9][d]}deg) scale(${1 - d * .012})` : 'none'; b.setAttribute('aria-hidden', d ? 'true' : 'false'); b.classList.toggle('c-back2', d > 0) }); const s = $('.c-pg2 span'); if (s) s.textContent = `${place(tickets[top])}, ${top + 1} of ${n}` }
  function flip(d) { if (n < 2 || busy || !over) return; if (reduced) { top = (top + d + n) % n; stack(); return say(full(tickets[top])) } busy = true; const go = deck.children[d > 0 ? top : (top - 1 + n) % n], W = root.clientWidth, tall = W / root.clientHeight <= 1, away = `translate(${tall ? Math.min(W * .86, 380) : W * .42}px,${-14}px) rotate(${tall ? 9 : 5}deg)`; go.style.transform = away; moved = setTimeout(() => { top = (top + d + n) % n; stack(); say(full(tickets[top])); moved = setTimeout(() => busy = false, 260) }, 230) }
  const act = { skip: () => finish(), next: () => flip(1), prev: () => flip(-1), share: () => onShare?.(tickets), save: async () => { const t = tickets[top]; keepFile(slug(t) + '.png', await ticketPicture(t)); say('Picture saved. Keep this one private.') }, done: () => { if (gone) return; api.destroy(); onDone?.() },
    sound(b) { if (sound) { sound.close?.(); sound = null } else { const A = window.AudioContext || window.webkitAudioContext; if (!A) return; sound = new A() } b.setAttribute('aria-pressed', !!sound); b.textContent = sound ? 'Sound on' : 'Sound off'; onSound?.(!!sound) } };
  if (loud) try { sound = new (window.AudioContext || window.webkitAudioContext)() } catch { /* silent */ }
  root.addEventListener('click', e => { const b = e.target.closest('[data-c]'); b && act[b.dataset.c]?.(b) }); root.addEventListener('keydown', e => { if (!over) return; const d = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; d && (e.preventDefault(), flip(d)) });
  const fit = () => { if (gone) return; layout(); if (over) { size(); stack() } else draw(t) }, ro = new ResizeObserver(() => { if (G && (G.W !== root.clientWidth || G.H !== root.clientHeight)) fit() });
  const lift = layer(host, root, { esc: () => over ? act.done() : finish() }); layout(); ro.observe(root);
  if (!n) { over = true } else if (reduced) finish(true); else { $('[data-c=skip]').focus({ preventScroll: true }); draw(0); Promise.all([$('.c-base').decode?.(), glow.decode?.(), fonts(), ...tickets.map(printed)]).catch(() => { }).then(() => { if (!gone && !over && !fixed) raf = requestAnimationFrame(tick) }) }
  const api = { plan: P, state: () => over ? 'done' : 'printing', seek(s) { fixed = true; cancelAnimationFrame(raf); t = s; draw(s) }, destroy() { gone = true; cancelAnimationFrame(raf); clearTimeout(moved); ro.disconnect(); sound?.close?.(); lift() } }; return api;
}

// ---- wallet --------------------------------------------------------------------------------------------------------------
export const when = e => { const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)/.exec(e.end || e.ics || ''); return m ? +new Date(+m[1], m[2] - 1, +m[3], +m[4], +m[5]) : Infinity };
export function wallet({ host, tickets, onOpen, onCalendar, onSave, onView, onCancel, onResell, onBrowse, onShare }) {
  let L = [...tickets], up = null, gone = false; const root = make('<section class="c-wal" aria-labelledby="c-wt"><h1 id="c-wt" tabindex="-1">My tickets</h1><div class="c-groups"></div><p class="c-vh" role="status"></p></section>'); host.append(root); root.addEventListener('click', onceOnly, true); const $ = s => root.querySelector(s), say = t => { $('[role=status]').textContent = t };
  const phone = () => innerWidth < 760;
  function paint() {
    const by = new Map(); for (const t of L) { const e = evOf(t), k = e.id || e.name; by.has(k) || by.set(k, { e, L: [] }); by.get(k).L.push(t) } const now = Date.now(), S = [...by.values()].map(g => ({ ...g, w: when(g.e) })), next = S.filter(g => g.w >= now).sort((a, b) => a.w - b.w), past = S.filter(g => g.w < now).sort((a, b) => b.w - a.w);
    const group = (g, old) => `<section class="c-grp${old ? ' c-old' : ''}"><header><div><h2>${esc(g.e.name)}</h2><p class="c-m">${esc(g.e.date)}</p></div><span class="c-m">${old ? 'Past event' : many(g.L.length)}</span>${onShare && g.L.some(t => !offOf(t)) ? `<button class="c-btn c-q c-sh1" data-g="${esc(g.e.id || g.e.name)}" aria-label="Share ${esc(g.e.name)}">Share</button>` : ''}</header><ul>${g.L.map(t => `<li><button class="c-mini" data-t="${esc(t.id)}" aria-label="Open ticket, ${esc(full(t))}, ${esc(g.e.name)}"><canvas></canvas><span><b>${esc(place(t))}</b><span class="c-m">${esc(offOf(t) || under(t))}</span></span></button></li>`).join('')}</ul></section>`;
    $('.c-groups').innerHTML = L.length ? next.map(g => group(g)).join('') + past.map(g => group(g, true)).join('') : `<div class="c-empty"><h2>No tickets yet.</h2><p class="c-m">Tickets you buy are kept here, on this device.</p>${onBrowse ? '<button class="c-btn" data-c="browse">Choose an event</button>' : ''}</div>`;
    for (const b of root.querySelectorAll('.c-mini')) { const t = find(b.dataset.t); drawTicket(b.firstElementChild, shown(t), { scale: Math.min(1.6, Math.max(.8, 460 / 940 * (devicePixelRatio || 1))) }) }
  }
  const mates = e => L.filter(q => { if (offOf(q)) return false; const f = evOf(q); return (f.id || f.name) === (e.id || e.name) });
  const find = id => L.find(t => String(t.id) === id);
  function open(t) {
    let sure = false, tall = phone(); const off = offOf(t), box = make(`<div class="c-view" role="dialog" aria-modal="true" aria-label="${esc(told(t))}"><div class="c-scrim"></div><div class="c-big"><div class="c-vt"><div><h2 tabindex="-1">${esc(place(t))}</h2><p class="c-m">${esc(evOf(t).name)}, ${esc(evOf(t).date)}</p></div><button class="c-ic" data-v="close" aria-label="Close ticket">${I.x}</button></div><canvas role="img" aria-label="${esc(told(t))}"></canvas><div class="c-vb"></div></div></div>`), bar = box.querySelector('.c-vb');
    const btns = () => { bar.innerHTML = sure ? `<p>Cancel this ticket? The place goes free again.</p><button class="c-btn c-q" data-v="keep">Keep it</button><button class="c-btn" data-v="cancel2">Yes, cancel</button>` : `${off ? `<p>${off}. ${off === 'On resale' ? 'Its code and sharing are off for now.' : 'Its code no longer works.'}</p>` : ''}${onShare && !off ? '<button class="c-btn" data-v="share">Share</button>' : ''}<button class="c-btn${onShare ? ' c-q' : ''}" data-v="view">See my view</button><button class="c-btn c-q" data-v="cal">Add to calendar</button>${off ? '' : '<button class="c-btn c-q" data-v="save">Save picture</button>'}${onResell && !['Sold', 'Cancelled'].includes(off) ? `<button class="c-link" data-v="resell">${off ? 'Resale' : 'Can’t go? Resell'}</button>` : onCancel && !off ? '<button class="c-link" data-v="cancel">Cancel ticket</button>' : ''}${off ? '' : PRIVATE(onShare)}` }, cv = box.querySelector('canvas'), ink = () => { tall = phone(); drawTicket(cv, shown(t), { tall, scale: Math.min(2.4, (tall ? 1 : 1.05) * Math.min(2, devicePixelRatio || 1)) }) }; btns(); ink();
    const shut = () => { removeEventListener('resize', rs); lift(); up = null; const b = root.querySelector(`[data-t="${CSS.escape(String(t.id))}"]`); (b || $('h1')).focus({ preventScroll: true }) }, rs = () => phone() !== tall && ink(); addEventListener('resize', rs);
    box.addEventListener('click', async e => {
      if (e.target.classList.contains('c-scrim')) return shut(); const b = e.target.closest('[data-v]'); if (!b) return; const v = b.dataset.v;
      if (v === 'close') shut(); else if (v === 'share') onShare(mates(evOf(t)), t); else if (v === 'resell') onResell(t); else if (v === 'view') { shut(); onView?.(t) } else if (v === 'cal') { const f = calendarFile(t); onCalendar ? onCalendar(t, f) : keepFile(slug(t) + '.ics', f) } else if (v === 'save') { const f = await ticketPicture(t); onSave ? onSave(t, f) : keepFile(slug(t) + '.png', f) }
      else if (v === 'cancel') { sure = true; btns(); bar.querySelector('[data-v=keep]').focus() } else if (v === 'keep') { sure = false; btns(); bar.querySelector('[data-v=cancel]').focus() } else if (v === 'cancel2') { L = L.filter(q => q !== t); shut(); paint(); $('h1').focus(); say(`${full(t)} cancelled.`); onCancel?.(t) }
    });
    const lift = layer(host, box, { esc: () => sure ? (sure = false, btns(), bar.querySelector('[data-v=cancel]').focus()) : shut(), first: 'h2' }); up = () => { removeEventListener('resize', rs); lift() }; onOpen?.(t);
  }
  root.addEventListener('click', e => { const b = e.target.closest('.c-mini'); if (b) return open(find(b.dataset.t)); const g = e.target.closest('[data-g]'); if (g) return onShare(mates({ id: g.dataset.g })); e.target.closest('[data-c=browse]') && onBrowse() });
  paint(); return { update(n) { up?.(); up = null; L = [...n]; paint() }, destroy() { if (gone) return; gone = true; up?.(); root.remove() } };
}
