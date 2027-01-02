// The visitor's profile: tickets, receipts, details, payment set-up (demo only) and preferences, and the two PDFs.
//   openProfile({host, tab, account, orders, settings, reduced, onTab(tab), onSaveAccount({name, email, mobile}), onSettings(settings),
//                leaveText, onView(ticket), onShare(tickets), onResell(ticket, order), onCancel(ticket, order), onBrowse(), onLogout(), onDelete(), onClose()})   returns {update(data), state(), destroy()}
//   eticketPdf(ticket or [tickets]), receiptPdf(order, account)        both return a Promise of a Blob, application/pdf, A4
// tab:      tickets | receipts | details | payment | preferences
// orders:   {no, at, event, method, items, fees, total, status: 'paid' | 'cancelled'}. One ticket can have a state of its own, item.status:
//           'cancelled' | 'resale' (listed: its code and sharing are off) | 'sold' (gone, price refunded) | 'unsold' (listed, nobody bought it: valid again).
//           An item whose own event is an object keeps it (an order for two events). fees: pesos, or a rate below 1.
// settings: {methods: [{id, kind, nick, last4}], preferred, sound, motion, reminders}. preferred is the id of a saved method, 'bank', 'counter' or null (ask).
//           motion: true = full motion, false = less motion, undefined = as the device says.
// account:  {name, email, mobile, verified}. verified: true or {email, mobile}; left out, no mark is shown.
// onSaveAccount may return a Promise. A text is shown as the reason why nothing was saved, false means the visitor went back, an object is the new account.
// onShare, onResell and onCancel: the button is there only when the function is.
// leaveText: what logging out costs right now, for example a place in line.
// Nothing is stored or sent from here, and there is no field for a number, a password, a PIN or a code.
import { drawTicket, ticketPicture, calendarFile, sums, peso, testCard } from './checkout.js?v=4';
import { qr, ticketText } from './qr.js?v=1';

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const make = h => { const t = document.createElement('template'); t.innerHTML = h.trim(); return t.content.firstElementChild };
const svg = (w, h, d, s = 1.8) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="${s}" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const I = {
  back: svg(16, 12, '<path d="M15 6H2M6.500 1.500L2 6l4.500 4.500"/>'), next: svg(16, 12, '<path d="M1 6h13M9.500 1.500L14 6l-4.500 4.500"/>'), x: svg(14, 14, '<path d="M2 2l10 10M12 2L2 12"/>'),
  share: svg(18, 18, '<path d="M9 11.500V2.200M5.600 5.400L9 2l3.400 3.400M4 8.500H3V16h12V8.500h-1"/>'), ok: svg(14, 14, '<path d="M2 7.500l3.300 3.300L12 4"/>', 2.2), go: svg(8, 14, '<path d="M1 1l6 6-6 6"/>'), down: svg(18, 18, '<path d="M9 2v10M4.800 8L9 12.200 13.200 8M3 16h12"/>'), pen: svg(18, 18, '<path d="M3 15l.8-3.400L12 3.400a1.800 1.800 0 0 1 2.600 2.600L6.400 14.200z"/>'),
  bin: svg(18, 18, '<path d="M3 5h12M7 5V3h4v2M4.800 5l.7 10h7l.7-10M7.600 8v4.300M10.400 8v4.300"/>'), out: svg(22, 22, '<path d="M9 4H5v14h4M9.500 11H19M15 7l4 4-4 4"/>'), plus: svg(14, 14, '<path d="M7 1.500v11M1.500 7h11"/>'),
  tickets: svg(22, 22, '<path d="M3 6h16v3.200a1.900 1.900 0 0 0 0 3.700V16H3v-3.100a1.900 1.900 0 0 0 0-3.700zM13 6v2M13 10v2M13 14v2"/>'), receipts: svg(22, 22, '<path d="M5 3h12v16l-2.400-1.600L12.200 19 11 18l-1.200 1-2.400-1.600L5 19zM8.500 7.500h5M8.500 11.500h5"/>'),
  details: svg(22, 22, '<circle cx="11" cy="7.500" r="3.700"/><path d="M4 18.500c.7-3.700 3.500-5.300 7-5.300s6.300 1.600 7 5.300"/>'), payment: svg(22, 22, '<rect x="2.500" y="5" width="17" height="12.500" rx="2.600"/><path d="M2.500 9h17M6 13.800h3.500"/>'),
  preferences: svg(22, 22, '<path d="M3 7h8M16.500 7H19M3 15h2.500M11 15h8"/><circle cx="13.700" cy="7" r="2.600"/><circle cx="8.200" cy="15" r="2.600"/>'),
};
const TABS = [['tickets', 'My tickets', 'Tickets'], ['receipts', 'Receipts', 'Receipts'], ['details', 'Details', 'Details'], ['payment', 'Payment', 'Payment'], ['preferences', 'Preferences', 'Preferences']];
const KINDS = { card: ['Demo card', 'Demo card'], gcash: ['GCash', 'Demo GCash'], maya: ['Maya', 'Demo Maya'], grabpay: ['GrabPay', 'Demo GrabPay'], bank: ['Online banking', 'Demo bank transfer'], counter: ['Over the counter', 'Demo counter payment'] };
const when = s => esc(s).replace(/ (am|pm)\b/gi, '\u00a0$1'), many = n => `${n} ${n === 1 ? 'ticket' : 'tickets'}`, words = s => String(s ?? '').trim().replace(/\s+/g, ' ');
const MONTHS = 'January February March April May June July August September October November December'.split(' ');
const day = at => { const d = new Date(at); return isNaN(d) ? '' : `${d.getDate()} ${MONTHS[d.getMonth()]} ${d.getFullYear()}` }, clock = at => { const d = new Date(at); return isNaN(d) ? '' : `${d.getHours() % 12 || 12}:${String(d.getMinutes()).padStart(2, '0')} ${d.getHours() < 12 ? 'am' : 'pm'}` };
const time = s => { const m = /^(\d{4})(\d\d)(\d\d)(?:T(\d\d)(\d\d))?/.exec(s || ''); return m ? +new Date(+m[1], m[2] - 1, +m[3], +(m[4] || 23), +(m[5] || 59)) : Infinity };
const soon = e => { const t = time(e.ics); if (t === Infinity) return ''; const a = new Date(), b = new Date(t), n = Math.round((Date.UTC(b.getFullYear(), b.getMonth(), b.getDate()) - Date.UTC(a.getFullYear(), a.getMonth(), a.getDate())) / 864e5); return n < 0 ? '' : !n ? 'Today' : n === 1 ? 'Tomorrow' : `In ${n} days` };
const guests = t => `${+t.guests || 1} ${+t.guests === 1 || !t.guests ? 'guest' : 'guests'}`, suite = t => String(t.label || `Premier Suite ${String(t.section).replace(/\D/g, '')}`);
const place = t => t.kind === 'suite' ? suite(t) : t.kind === 'stand' ? String(t.label || `VIP Standing ${String(t.section).replace(/\D/g, '')}`).split(',')[0] : `Row ${t.row}, seat ${t.n}`;
const full = t => t.kind === 'suite' ? `${suite(t)}, ${guests(t)}` : t.kind === 'stand' ? `${place(t)}, standing place` : `Section ${t.section}, row ${t.row}, seat ${t.n}`;
const levelOf = t => t.level || (t.kind === 'stand' ? 'VIP Standing' : t.kind === 'suite' ? 'Premier Suites' : { 1: 'Courtside', 2: 'Lower Box', 4: 'Upper Box', 5: 'General Admission' }[String(t.section)[0]] || 'Seat');
const evOf = (t, o) => t.event && typeof t.event === 'object' ? t.event : o?.event || { id: t.event, name: '', date: '' };
const ticketsOf = o => (o.items || []).map(q => ({ ...q, event: evOf(q, o), order: o.no, key: `${o.no}|${q.id}`, status: o.status === 'cancelled' ? 'cancelled' : q.status, off: o.status === 'cancelled' || q.status === 'cancelled' || q.status === 'sold' }));
const VOID = { cancelled: 'Cancelled', resale: 'On resale', sold: 'Sold' }, refund = L => L.filter(t => t.status === 'sold').reduce((a, t) => a + (+t.price || 0), 0); // a ticket in one of these states has no entry code
const initials = n => { const w = words(n).split(' ').filter(Boolean), f = s => [...s][0]?.toLocaleUpperCase('en') || ''; return w.length ? f(w[0]) + (w.length > 1 ? f(w[w.length - 1]) : '') : '' };
const file = s => String(s).normalize('NFD').replace(/[^\w-]+/g, '-').replace(/^-+|-+$/g, '').toLowerCase() || 'file';
const slug = t => file(`${t.event.id || t.event.name}-${t.section}${t.kind === 'suite' ? '' : t.kind === 'stand' ? `-${t.entry || t.n || 1}` : `-${t.row}${t.n}`}`);
const keep = (name, blob) => { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000) };
const RULES = { // the same rules as the page's own account form
  name: v => v.length < 2 || !/\p{L}/u.test(v) ? 'Write your full name.' : '',
  email: v => !v ? 'Write your email.' : /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v) ? '' : 'This email looks incomplete.',
  mobile: v => !v ? 'Write your mobile number.' : /^(\+?63|0)9\d{9}$/.test(v.replace(/[\s().-]/g, '')) ? '' : 'Use a Philippine mobile number, like 0917 123 4567.',
};

// ---- the page ------------------------------------------------------------------------------------------------------------
export function openProfile({ host, tab = 'tickets', account, orders = [], settings = {}, reduced, leaveText = '', onTab, onSaveAccount, onSettings, onView, onShare, onResell, onCancel, onBrowse, onLogout, onDelete, onClose }) {
  let T = TABS.some(t => t[0] === tab) ? tab : 'tickets', A = account || {}, O = orders, S = tidy(settings), part = null, naming = null, dead = false; const stack = [], was = document.activeElement;
  const root = make(`<section class="u-pro" aria-label="Your profile"><div class="u-rail"><button class="u-back" data-a="close">${I.back}<span>Back<span class="u-wide"> to the arena</span></span></button><div class="u-me"></div>
    <nav aria-label="Profile"><ul>${TABS.map(([k, l, s]) => `<li><button data-a="tab" data-tab="${k}" data-k="tab-${k}" aria-label="${l}">${I[k]}<span class="u-long">${l}</span><span class="u-short">${s}</span></button></li>`).join('')}</ul></nav><button class="u-out" data-a="logout" data-k="rail-out">${I.out}<span>Log out</span></button></div>
    <div class="u-main"></div><p class="u-vh" role="status"></p><div class="u-note" aria-hidden="true" hidden></div></section>`);
  const main = root.querySelector('.u-main'), $ = s => root.querySelector(s); let noteT, sayT;
  const say = (t, show = true) => { clearTimeout(sayT); $('[role=status]').textContent = ''; sayT = setTimeout(() => { $('[role=status]').textContent = t }, 60); if (!show) return; const n = $('.u-note'); n.textContent = t; n.hidden = false; clearTimeout(noteT); noteT = setTimeout(() => { n.hidden = true }, 3600) };
  function tidy(s) { return { sound: true, reminders: false, preferred: null, ...s, methods: (s?.methods || []).map(m => ({ ...m })) } }
  const calm = () => S.motion === undefined ? !!reduced : !S.motion, set = p => { S = { ...S, ...p }; root.classList.toggle('u-calm', calm()); onSettings?.(tidy(S)) };

  // ---- tickets
  const all = () => O.flatMap(ticketsOf), where = t => t.off ? t.status : time(t.event.end || t.event.ics) < Date.now() ? 'past' : 'upcoming';
  function groups(k) { const by = new Map(); for (const t of all()) if (where(t) === k) { const id = t.event.id || t.event.name; by.has(id) || by.set(id, { e: t.event, L: [] }); by.get(id).L.push(t) } const s = k === 'upcoming' ? 1 : -1; return [...by.values()].sort((a, b) => s * (time(a.e.ics) - time(b.e.ics) || 0)) }
  const stub = t => `<li><button class="u-stub${t.kind === 'stand' || t.kind === 'suite' ? ' u-st' : ''}" data-a="open" data-id="${esc(t.key)}" data-k="${esc(t.key)}" aria-label="Open ticket, ${esc(full(t))}, ${esc(t.event.name)}${VOID[t.status] ? `, ${VOID[t.status].toLowerCase()}` : ''}"><span class="u-pic">${t.img ? `<img src="${esc(t.img)}" alt="" decoding="async">` : ''}</span><span class="u-pap">${t.kind === 'stand' || t.kind === 'suite' ? `<span class="u-cells"><span><small>${t.kind === 'suite' ? 'Whole suite' : 'Standing area'}</small><b class="u-s">${esc(place(t))}</b></span></span>` : `<span class="u-cells"><span><small>Section</small><b>${esc(t.section)}</b></span><span><small>Row</small><b>${esc(t.row)}</b></span><span><small>Seat</small><b>${esc(t.n)}</b></span></span>`}<span class="u-who"><span>${esc(t.holder || A.name || 'Guest')}</span>${VOID[t.status] ? `<em>${VOID[t.status]}</em>` : t.kind === 'suite' ? `<span>${guests(t)}</span>` : t.kind === 'stand' ? `<span>Entry ${esc(t.entry || t.n || 1)}</span>` : ''}</span></span></button></li>`;
  function pTickets() {
    const n = { upcoming: 0, past: 0, sold: 0, cancelled: 0 }; for (const t of all()) n[where(t)]++; if (part === 'sold' && !n.sold || part === 'cancelled' && n.sold && !n.cancelled) part = null; const k = part || (n.upcoming || !n.past ? 'upcoming' : 'past'), G = groups(k);
    const none = { upcoming: ['No tickets yet.', 'Pick an event, look from the seat and choose it. Your ticket lands here.'], past: ['No past events.', 'After the show your tickets move here, as a keepsake.'], sold: ['', ''], cancelled: ['Nothing cancelled.', 'If a ticket is cancelled, you find it here.'] }[k];
    if (k === 'upcoming' && !n.upcoming && (n.past || n.cancelled || n.sold)) none[0] = 'Nothing coming up.';
    return `<header class="u-h"><h1 tabindex="-1">My tickets</h1></header><div class="u-seg${n.sold && n.cancelled ? ' u-four' : ''}" role="group" aria-label="Which tickets">${[['upcoming', 'Upcoming'], ['past', 'Past'], ...(n.sold ? [['sold', 'Sold']] : []), ...(n.cancelled || !n.sold ? [['cancelled', 'Cancelled']] : [])].map(([v, l]) => `<button data-a="part" data-part="${v}" data-k="part-${v}" aria-pressed="${v === k}">${l}${n[v] ? `<i>${n[v]}</i>` : ''}</button>`).join('')}</div>
      ${G.map((g, i) => { const ok = g.L.filter(t => !VOID[t.status]).length; return `<section class="u-grp${k !== 'upcoming' ? ' u-old' : ''}${g.L.length === 1 && !i ? ' u-one' : ''}"><header><div><h2>${esc(g.e.name)}</h2><p><span>${when(g.e.date)}</span>${k === 'upcoming' && soon(g.e) ? `<span class="u-soon">${soon(g.e)}</span>` : ''}</p></div>${VOID[k] ? '' : `<div class="u-acts">${ok ? `<button class="u-btn u-q" data-a="pdfs" data-i="${i}" data-k="pdf-${esc(g.e.id)}">${I.down}<span>${ok === 1 ? 'E-ticket' : ok < g.L.length ? `${ok} e-tickets` : ok === 2 ? 'Both e-tickets' : `All ${ok} e-tickets`}</span></button>` : ''}${k === 'upcoming' ? `<button class="u-btn u-q" data-a="cal" data-id="${esc(g.L[0].key)}">Add to calendar</button>${ok && onShare ? `<button class="u-btn u-q u-sq" data-a="shares" data-i="${i}" data-k="share-${esc(g.e.id)}" aria-label="Share ${ok === 1 ? 'your ticket' : `your ${ok} tickets`} for ${esc(g.e.name)}">${I.share}</button>` : ''}` : ''}</div>`}</header><ul class="u-tks">${g.L.map(t => stub(t)).join('')}</ul></section>` }).join('') || `<div class="u-none"><span class="u-ghost" aria-hidden="true"><i></i><i></i></span><h2>${none[0]}</h2><p>${none[1]}</p>${k === 'upcoming' ? '<button class="u-btn" data-a="browse" data-k="browse">Choose an event</button>' : ''}</div>`}`;
  }
  // ---- receipts
  const paid = o => sums(o.items || [], o.fees ?? .05), rows = o => ticketsOf(o), evs = o => [...new Map(rows(o).map(t => [t.event.id || t.event.name, t.event])).values()], gone = o => rows(o).length > 0 && rows(o).every(t => t.status === 'cancelled');
  const tag = o => { const L = rows(o), c = L.some(t => t.status === 'cancelled'), n = L.filter(t => t.status === 'sold').length; return gone(o) ? 'Cancelled' : [c && 'Part cancelled', n && `${n} sold`].filter(Boolean).join(', ') };
  function pReceipts() {
    const L = [...O].sort((a, b) => new Date(b.at) - new Date(a.at)); return `<header class="u-h"><h1 tabindex="-1">Receipts</h1>${L.length ? '<p>One for every order. These are samples, not official receipts.</p>' : ''}</header>
      ${L.length ? `<ul class="u-recs">${L.map(o => `<li><button class="u-rec" data-a="receipt" data-no="${esc(o.no)}" data-k="rec-${esc(o.no)}"><span class="u-rt"><b>${esc(evs(o).map(e => e.name).join(' and '))}</b><span>${day(o.at) ? `<span class="u-nb">${day(o.at)}, </span>` : ''}<span class="u-nb">${[many(rows(o).length), esc(o.method)].filter(Boolean).join(', ')}</span></span></span><span class="u-ra"><b>${peso(paid(o).total)}</b>${tag(o) ? `<em>${tag(o)}</em>` : ''}</span></button><button class="u-ic" data-a="rpdf" data-no="${esc(o.no)}" data-k="rp-${esc(o.no)}" aria-label="Download receipt ${esc(o.no)}">${I.down}</button></li>`).join('')}</ul>` : `<div class="u-none"><h2>No receipts yet.</h2><p>Every order you check out gets a sample receipt here, ready to download.</p><button class="u-btn" data-a="browse" data-k="browse">Choose an event</button></div>`}`;
  }
  // ---- details
  const sure = k => A.verified === true || !!A.verified?.[k], mark = (k, v) => A.verified === undefined || k === 'name' ? '' : words(v) !== words(A[k]) ? 'Needs a new code' : sure(k) ? `${I.ok}Verified` : 'Not verified yet';
  const field = (k, l, type, ac, extra) => `<div class="u-fld"><div><label for="u-${k}">${l}</label><span class="u-ver" id="u-v-${k}">${mark(k, A[k])}</span></div><input id="u-${k}" name="${k}" type="${type}" autocomplete="${ac}" ${extra} value="${esc(A[k])}" aria-describedby="u-v-${k} u-e-${k}"><p class="u-er" id="u-e-${k}"></p></div>`;
  const face = () => `<span class="u-face" aria-hidden="true">${esc(initials(A.name)) || I.details}</span>`;
  const pDetails = () => `<header class="u-h"><h1 tabindex="-1">Details</h1></header><div class="u-pair"><form class="u-form u-box" novalidate><div class="u-id">${face()}<p>Your picture is made from your initials. Your name goes on every new ticket.</p></div>${field('name', 'Full name', 'text', 'name', 'autocapitalize="words" maxlength="80" required')}${field('email', 'Email', 'email', 'email', 'autocapitalize="none" spellcheck="false" maxlength="120" required')}${field('mobile', 'Mobile number', 'tel', 'tel', 'maxlength="24" required')}
      <button class="u-btn" type="submit" data-k="save" aria-disabled="true">Save changes</button><p class="u-fine">Sample site. Your details stay on this device.</p></form>
      <section class="u-box u-leave"><div><h2>Log out</h2><p>Your tickets wait on this device. To come back you need a one-time code.</p></div><button class="u-btn u-q" data-a="logout" data-k="out">Log out</button><div><h2>Delete my account and data</h2><p>Clears everything this site keeps on this device, tickets and receipts too. It cannot be undone.</p></div><button class="u-btn u-bad" data-a="delete" data-k="del">Delete everything</button></section></div>`;
  // ---- payment
  const face2 = m => `<span class="u-card u-${esc(m.kind)}" aria-hidden="true">${m.kind === 'card' ? '<i></i><small>' + esc(m.last4) + '</small>' : m.kind === 'bank' || m.kind === 'counter' ? svg(26, 24, m.kind === 'bank' ? '<path d="M3 9l10-6 10 6zM6 12v6M11 12v6M15 12v6M20 12v6M3 21h20"/>' : '<path d="M4 10v11h18V10M3 10l2-6h16l2 6M3 10a3.300 3.300 0 0 0 6.600 0 3.400 3.400 0 0 0 6.800 0 3.300 3.300 0 0 0 6.600 0M10 21v-6h6v6"/>') : `<small>${KINDS[m.kind]?.[0] || ''}</small>`}</span>`;
  const mine = m => ['card', 'gcash', 'maya', 'grabpay'].includes(m.kind) ? `<span class="u-nb">${KINDS[m.kind][1]}${m.last4 ? ',</span> <span class="u-nb">ends in ' + esc(m.last4) : ''}</span>` : KINDS[m.kind]?.[1] || '';
  const pref = () => S.methods.some(m => m.id === S.preferred) || S.preferred === 'bank' || S.preferred === 'counter' ? S.preferred : '';
  function pPayment() {
    const p = pref(), opt = (id, m, title, sub, more = '') => `<li class="u-way${p === id ? ' u-on' : ''}"><label><input type="radio" name="u-pref" value="${esc(id)}" data-k="pref-${esc(id)}" ${p === id ? 'checked' : ''}><span class="u-dot"></span>${m ? face2(m) : `<span class="u-card u-ask" aria-hidden="true">${svg(26, 24, '<path d="M9.500 9a3.500 3.500 0 1 1 5 3.200c-1 .5-1.500 1.100-1.500 2.300M13 18v.1"/>')}</span>`}<span class="u-wt"><b>${esc(title)}</b><span>${sub}</span></span></label>${more}</li>`;
    return `<header class="u-h"><h1 tabindex="-1">Payment</h1><p>What you choose here is picked first at checkout.</p></header><p class="u-demo">Demo only. There is no place here for a real card, number, password or PIN.</p>
      <fieldset class="u-ways"><legend class="u-vh">Pay first with</legend><ul>${S.methods.map(m => naming === m.id ? `<li class="u-way u-edit">${face2(m)}<form class="u-nick" data-id="${esc(m.id)}"><label for="u-nick">Nickname</label><input id="u-nick" data-k="nick" maxlength="24" autocomplete="off" value="${esc(m.nick)}"><button class="u-btn" type="submit">Save</button></form></li>` : opt(m.id, m, m.nick || KINDS[m.kind]?.[0], mine(m), `<span class="u-two"><button class="u-ic" data-a="name" data-id="${esc(m.id)}" data-k="name-${esc(m.id)}" aria-label="Rename ${esc(m.nick)}">${I.pen}</button><button class="u-ic" data-a="drop" data-id="${esc(m.id)}" data-k="drop-${esc(m.id)}" aria-label="Remove ${esc(m.nick)}">${I.bin}</button></span>`)).join('')}${opt('bank', { kind: 'bank' }, 'Online banking', 'Nothing to set up')}${opt('counter', { kind: 'counter' }, 'Over the counter', 'Nothing to set up')}${opt('', null, 'Ask me each time', 'No first choice')}</ul></fieldset>
      <section class="u-new"><h2>Add a demo method</h2><p>One tap makes a sample with a made-up number.</p><div>${['card', 'gcash', 'maya', 'grabpay'].map(k => `<button class="u-btn u-q" data-a="add" data-kind="${k}" data-k="add-${k}">${I.plus}<span>${KINDS[k][0]}</span></button>`).join('')}</div></section>`;
  }
  // ---- preferences
  function pPreferences() {
    const sw = (k, on, t, s) => `<li><button role="switch" aria-checked="${on}" data-a="switch" data-s="${k}" data-k="sw-${k}" aria-describedby="u-d-${k}"><span><b>${t}</b><span id="u-d-${k}">${s}</span></span><i></i></button></li>`;
    return `<header class="u-h"><h1 tabindex="-1">Preferences</h1></header><ul class="u-sws">${sw('motion', calm(), 'Less motion', 'Screens change without flying through the arena.')}${sw('sound', !!S.sound, 'Sound', 'Quiet sounds in the games and at the ticket machine.')}${sw('reminders', !!S.reminders, 'Event reminders', 'A sample switch. No message is ever sent.')}</ul>`;
  }
  const PAGE = { tickets: pTickets, receipts: pReceipts, details: pDetails, payment: pPayment, preferences: pPreferences };
  function paint({ focus, top } = {}) {
    if (dead) return; const k = focus || (main.contains(document.activeElement) && document.activeElement.dataset.k); $('.u-me').innerHTML = `${face()}<div><b>${esc(A.name || 'Guest')}</b><span>${esc(A.email || '')}</span></div>`;
    for (const b of root.querySelectorAll('[data-a=tab]')) b.dataset.tab === T ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current');
    main.innerHTML = PAGE[T](); main.dataset.tab = T; root.classList.toggle('u-calm', calm()); if (top) root.scrollTop = 0; if (k) (k === 'h1' ? $('h1') : [...main.querySelectorAll('[data-k]')].find(e => e.dataset.k === k) || $('h1'))?.focus({ preventScroll: !!top });
  }
  function go(t, tell = true) { if (!PAGE[t]) return; if (t !== T) { T = t; part = null; naming = null; paint({ top: true }); main.classList.remove('u-in'); void main.offsetWidth; main.classList.add('u-in'); if (tell) onTab?.(t) } }

  // ---- layers: one ticket, one receipt, a question
  function layer(node, { first = 'h2', shut } = {}) {
    const back = document.activeElement, key = back?.dataset?.k, under = stack.length ? stack[stack.length - 1].node : null, hide = under ? [under] : [main, $('.u-rail')]; hide.forEach(e => { e.inert = true }); root.append(node);
    const L = { node, born: performance.now(), close() { const i = stack.indexOf(L); if (i < 0) return; stack.splice(i, 1); node.remove(); hide.forEach(e => { e.inert = false }); shut?.(); if (dead) return; const f = back?.isConnected ? back : key && [...root.querySelectorAll('[data-k]')].find(e => e.dataset.k === key); (f || $('h1')).focus({ preventScroll: true }) } };
    stack.push(L); node.querySelector(first)?.focus({ preventScroll: true }); return L;
  }
  /** a question before anything is lost: the safe answer has the focus, and the other one is deaf for the first moment so that a double tap cannot give it */
  function ask({ title, text, yes, no, bad = true, act }) {
    const box = make(`<div class="u-over u-askq" role="alertdialog" aria-modal="true" aria-labelledby="u-qt" aria-describedby="u-qd"><div class="u-scrim" data-a="shut"></div><div class="u-q1"><h2 id="u-qt" tabindex="-1">${title}</h2><p id="u-qd">${text}</p><div><button class="u-btn u-q" data-a="shut">${no}</button><button class="u-btn${bad ? ' u-bad' : ''}" data-yes>${yes}</button></div></div></div>`), L = layer(box, { first: '[data-a=shut].u-btn' }); let used = false;
    box.querySelector('[data-yes]').addEventListener('click', e => { if (used || e.detail > 1 || performance.now() - L.born < 650) return; used = true; L.close(); act() });
  }
  let shown = null;
  function openTicket(key) {
    const find = k => all().find(t => t.key === k); let t = find(key); if (!t) return; const k = where(t), ring = groups(k).find(g => (g.e.id || g.e.name) === (t.event.id || t.event.name)).L.map(q => q.key), phone = () => root.clientWidth < 700 && innerHeight > innerWidth; let tall, turn = 0;
    const box = make('<div class="u-over u-tkt" role="dialog" aria-modal="true"><div class="u-scrim" data-a="shut"></div><div class="u-big"></div></div>'), big = box.firstElementChild.nextElementSibling;
    const ink = async () => { tall = phone(); const c = document.createElement('canvas'), mark = ++turn; await drawTicket(c, { ...t, holder: t.holder || A.name, code: VOID[t.status] || t.code }, { tall, scale: (tall ? 1.1 : 1.05) * Math.min(2, Math.max(1.2, devicePixelRatio || 1)) }); const old = big.querySelector('canvas'); if (mark !== turn || !old) return; c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Ticket for ${t.event.name}, ${t.event.date}. ${full(t)}. Name ${t.holder || A.name || 'Guest'}. ${VOID[t.status] ? `${VOID[t.status]}. ` : ''}Sample ticket, not valid for entry.`); old.replaceWith(c) };
    const show = f => { const i = ring.indexOf(t.key), off = VOID[t.status], b = (a, l, c = 'u-btn u-q') => `<button class="${c}" data-a="${a}" data-k="${a}">${l}</button>`, note = { resale: `On resale for ${peso(t.price)}, the price you paid. Its code and sharing are off for now.`, sold: `Sold. The old code no longer works. Refund, sample: ${peso(t.price)}.`, unsold: 'Not sold. No refund, and your ticket is valid again.' }[t.status]; box.setAttribute('aria-label', `${full(t)}, ${t.event.name}`); big.className = `u-big${off ? ' u-dim' : ''}`; const keepC = big.querySelector('canvas');
      big.innerHTML = `<header><div><h2 tabindex="-1">${esc(t.kind === 'stand' ? place(t) : full(t))}</h2><p>${esc(t.event.name)}, ${when(t.event.date)}</p></div><button class="u-ic u-f" data-a="shut" aria-label="Close ticket">${I.x}</button></header><div class="u-pw"><canvas width="${phone() ? 360 : 940}" height="${phone() ? 634 : 372}"></canvas>${off ? `<em>${off}</em>` : ''}</div>${note ? `<p class="u-say">${note}</p>` : ''}${ring.length > 1 ? `<div class="u-pn"><button class="u-ic u-f" data-a="step" data-d="-1" aria-label="Ticket before">${I.back}</button><span aria-live="polite">${i + 1} of ${ring.length}</span><button class="u-ic u-f" data-a="step" data-d="1" aria-label="Next ticket">${I.next}</button></div>` : ''}<div class="u-bar">${off ? '' : b('pdf', `${I.down}<span>Download e-ticket</span>`, 'u-btn')}${t.status === 'resale' && onResell && k === 'upcoming' ? b('resell', 'See the resale', 'u-btn') : ''}${!off && k === 'upcoming' && onShare ? b('share', `${I.share}<span>Share</span>`) : ''}${k === 'upcoming' ? b('view', 'See my view') + b('cal1', 'Add to calendar') : ''}${off ? '' : b('png', 'Save picture')}<span class="u-lk">${b('torec', 'See the receipt', off && k !== 'upcoming' ? 'u-btn u-q' : 'u-link')}${!off && k === 'upcoming' && onResell ? b('resell', 'Can’t go? Resell', 'u-link') : ''}${!off && k === 'upcoming' && onCancel ? b('cancel', 'Cancel ticket', 'u-link') : ''}</span></div>`;
      if (keepC?.width > 940) big.querySelector('canvas').replaceWith(keepC); ink(); f && big.querySelector(f)?.focus({ preventScroll: true }) };
    const rs = () => phone() !== tall && ink(); addEventListener('resize', rs); show(); const L = layer(box, { shut: () => { removeEventListener('resize', rs); shown = null } }); shown = { L, key: () => t.key, k, again: q => { const a = document.activeElement, own = big.contains(a) && a.dataset.a; t = q; show(own && `[data-a=${own}]`); if (own && !big.contains(document.activeElement)) big.querySelector('h2').focus({ preventScroll: true }) }, was: () => t.status };
    box.addEventListener('keydown', e => { const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key]; if (d && ring.length > 1) { e.preventDefault(); step(d, `[data-d="${d}"]`) } });
    const step = (d, f) => { t = find(ring[(ring.indexOf(t.key) + d + ring.length) % ring.length]) || t; show(f) };
    box.addEventListener('click', async e => {
      const b = e.target.closest('[data-a]'), a = b?.dataset.a; if (!a) return; const name = { ...t, holder: t.holder || A.name };
      if (a === 'step') step(+b.dataset.d, `[data-d="${b.dataset.d}"]`); else if (a === 'pdf') save(b, () => eticketPdf(name), `e-ticket-${slug(t)}.pdf`, 'E-ticket saved.'); else if (a === 'png') save(b, () => ticketPicture(name), `${slug(t)}.png`, onShare ? 'Picture saved. Keep this one private.' : 'Picture saved.');
      else if (a === 'cal1') { keep(`${slug(t)}.ics`, calendarFile(t)); say('Calendar file saved.') } else if (a === 'share') onShare?.([t]); else if (a === 'resell') onResell?.(t, O.find(o => o.no === t.order)); else if (a === 'view') { L.close(); onView?.(t) } else if (a === 'torec') { L.close(); go('receipts'); openReceipt(t.order) }
      else if (a === 'cancel') ask({ title: 'Cancel this ticket?', text: `${esc(full(t))} at ${esc(t.event.name)} goes free again. Your other tickets stay.`, yes: 'Cancel ticket', no: 'Keep it', act: () => { const gone = t, o = O.find(o => o.no === t.order); O = O.map(q => q.no !== t.order ? q : { ...q, items: q.items.map(i => i.id === gone.id ? { ...i, status: 'cancelled' } : i) }); L.close(); paint({ focus: 'h1' }); say(`${full(gone)} cancelled.`); onCancel?.(gone, o) } });
    });
  }
  function openReceipt(no) {
    const o = O.find(q => String(q.no) === String(no)); if (!o) return; const s = paid(o), R = rows(o), E = evs(o);
    const box = make(`<div class="u-over u-rcp" role="dialog" aria-modal="true" aria-labelledby="u-rh"><div class="u-scrim" data-a="shut"></div><div class="u-sheet"><header><h2 id="u-rh" tabindex="-1">Sample receipt</h2><button class="u-ic u-f" data-a="shut" aria-label="Close receipt">${I.x}</button></header><p class="u-warn">Demo purchase. Not an official receipt.</p>${gone(o) ? '<p class="u-warn u-red">Cancelled. No money was ever taken.</p>' : ''}<dl class="u-facts"><div><dt>Order number</dt><dd>${esc(o.no)}</dd></div><div><dt>Date</dt><dd>${day(o.at)}, ${clock(o.at)}</dd></div><div><dt>Name</dt><dd>${esc(R[0]?.holder || A.name || 'Guest')}</dd></div><div><dt>Paid with</dt><dd>${esc(o.method)}, demo</dd></div></dl>${E.map(e => `<h3>${esc(e.name)}</h3><p class="u-ed">${when(e.date)}</p><ul>${R.filter(t => t.event === e || (t.event.id || t.event.name) === (e.id || e.name)).map(t => `<li><span>${esc(full(t))}${VOID[t.status] && !gone(o) ? `<em>${VOID[t.status]}</em>` : ''}</span><span>${peso(t.price)}</span></li>`).join('')}</ul>`).join('')}<dl class="u-sum"><div><dt>${many(R.length)}</dt><dd>${peso(s.seats)}</dd></div><div><dt>Service fee, sample</dt><dd>${peso(s.fee)}</dd></div><div class="u-tot"><dt>Total</dt><dd>${peso(s.total)}</dd></div>${refund(R) ? `<div><dt>Refund, sample</dt><dd>−${peso(refund(R))}</dd></div>` : ''}</dl><button class="u-btn" data-a="rpdf" data-no="${esc(o.no)}">${I.down}<span>Download receipt</span></button></div></div>`); layer(box);
  }
  async function save(b, job, name, done) { if (b.dataset.busy) return; b.dataset.busy = 1; b.setAttribute('aria-busy', 'true'); try { const f = await job(); if (dead) return; keep(name, f); say(done) } catch (e) { say('The file could not be made. Try again.') } finally { delete b.dataset.busy; b.removeAttribute('aria-busy') } }

  // ---- everything pressed
  let lastAdd = -1e9; const ACT = {
    close: () => onClose?.(), tab: b => { go(b.dataset.tab); $('h1').focus({ preventScroll: true }) }, part: b => { part = b.dataset.part; paint() }, browse: () => onBrowse?.(), shut: () => stack[stack.length - 1]?.close(), open: b => openTicket(b.dataset.id), receipt: b => openReceipt(b.dataset.no),
    pdfs: b => { const k = main.querySelector('.u-seg [aria-pressed=true]').dataset.part, g = groups(k)[+b.dataset.i], L = g.L.filter(t => !VOID[t.status]); save(b, () => eticketPdf(L.map(t => ({ ...t, holder: t.holder || A.name }))), `e-tickets-${file(g.e.id || g.e.name)}.pdf`, L.length === 1 ? 'E-ticket saved.' : `${L.length} e-tickets saved in one file.`) },
    shares: b => onShare?.(groups('upcoming')[+b.dataset.i].L.filter(t => !VOID[t.status])),
    cal: b => { const t = all().find(q => q.key === b.dataset.id); keep(`${file(t.event.id || t.event.name)}.ics`, calendarFile(t)); say('Calendar file saved.') }, rpdf: b => { const o = O.find(q => String(q.no) === b.dataset.no); save(b, () => receiptPdf(o, A), `receipt-${file(o.no)}.pdf`, 'Receipt saved.') },
    logout: () => ask({ title: 'Log out?', text: `${leaveText ? `<b>${esc(leaveText)}</b> ` : ''}Your tickets wait on this device. To come back you need a one-time code.`, yes: 'Log out', no: 'Stay', bad: false, act: () => onLogout?.() }),
    delete: () => { const n = all().length; ask({ title: 'Delete your account and data?', text: `Your details${n ? `, ${many(n)}` : ''}, receipts and saved demo methods are cleared from this device. This cannot be undone.`, yes: 'Delete everything', no: 'Keep my account', act: () => onDelete?.() }) },
    add: b => { const now = performance.now(); if (now - lastAdd < 500) return; lastAdd = now; if (S.methods.length >= 6) return say('Six is the most. Remove one first.'); const kind = b.dataset.kind, same = S.methods.filter(m => m.kind === kind).length, m = { id: `${kind}-${Date.now().toString(36)}`, kind, nick: (kind === 'card' ? 'Demo card' : `My ${KINDS[kind][0]}`) + (same ? ` ${same + 1}` : ''), last4: testCard().n.slice(-4) }, first = !pref(); set({ methods: [...S.methods, m], preferred: first ? m.id : S.preferred }); paint(); say(`${m.nick} added${first ? ' and picked first at checkout' : ''}.`) },
    name: b => { naming = b.dataset.id; paint({ focus: 'nick' }); $('#u-nick').select() },
    drop: b => { const m = S.methods.find(q => q.id === b.dataset.id); ask({ title: `Remove ${esc(m.nick)}?`, text: 'This demo method is taken off your profile. You can add a new one at any time.', yes: 'Remove', no: 'Keep it', act: () => { set({ methods: S.methods.filter(q => q !== m && q.id !== m.id), preferred: S.preferred === m.id ? null : S.preferred }); paint({ focus: 'h1' }); say(`${m.nick} removed.`) } }) },
    switch: b => { const k = b.dataset.s, on = b.getAttribute('aria-checked') !== 'true'; b.setAttribute('aria-checked', on); set({ [k]: k === 'motion' ? !on : on }) },
  };
  let tap = { t: -1e9 }; root.addEventListener('click', e => { // the second tap of a pair counts only on the control the first one hit
    if (!e.detail) return; const now = performance.now(), el = e.target.closest('button,label,input') || e.target, twin = now - tap.t < 380 && Math.hypot(e.clientX - tap.x, e.clientY - tap.y) < 24; if (twin && el !== tap.el && !(el.matches('input') && el.closest('label') === tap.el)) { tap.t = now; e.preventDefault(); e.stopImmediatePropagation(); return } tap = { t: now, el, x: e.clientX, y: e.clientY };
  }, true);
  root.addEventListener('click', e => { const b = e.target.closest('[data-a]'); if (b && root.contains(b) && b.getAttribute('aria-disabled') !== 'true') ACT[b.dataset.a]?.(b) });
  root.addEventListener('error', e => { if (e.target.matches?.('.u-pic img')) e.target.remove() }, true); // no picture: a plain dark field, not a broken one
  root.addEventListener('change', e => { if (e.target.name !== 'u-pref') return; const v = e.target.value; set({ preferred: v || null }); for (const l of main.querySelectorAll('.u-way')) l.classList.toggle('u-on', !!l.querySelector('input[type=radio]:checked')); say(v ? `${main.querySelector('.u-on b').textContent} is picked first at checkout.` : 'You choose at checkout.', false) });
  root.addEventListener('keydown', e => {
    if (e.repeat && (e.key === 'Enter' || e.key === ' ') && e.target.closest('button')) return e.preventDefault(); // a key held down answers nothing
    const L = stack[stack.length - 1]; if (e.key === 'Escape') { if (L) { e.preventDefault(); e.stopPropagation(); L.close() } else if (naming) { e.preventDefault(); e.stopPropagation(); const id = naming; naming = null; paint({ focus: `name-${id}` }) } return }
    if (e.key !== 'Tab' || !L) return; const F = [...L.node.querySelectorAll('button')].filter(b => b.getClientRects().length), i = F.indexOf(document.activeElement); if (F.length && (e.shiftKey ? i <= 0 : i === F.length - 1)) { e.preventDefault(); F[e.shiftKey ? F.length - 1 : 0].focus() }
  });
  // the forms
  const read = f => Object.fromEntries(['name', 'email', 'mobile'].map(k => [k, words(f.elements[k].value)])), flag = (f, k, m) => { const i = f.elements[k]; m ? i.setAttribute('aria-invalid', 'true') : i.removeAttribute('aria-invalid'); $(`#u-e-${k}`).textContent = m; return !m };
  const fresh = f => ['name', 'email', 'mobile'].some(k => read(f)[k] !== words(A[k])), arm = f => f.querySelector('[type=submit]').setAttribute('aria-disabled', !fresh(f));
  root.addEventListener('input', e => {
    const f = e.target.form; if (e.target.id === 'u-nick') { const v = e.target.value, d = v.replace(/\D/g, ''); if (d.length > 4) { let n = 0; e.target.value = v.replace(/\d/g, c => ++n > 4 ? '' : c); say('A nickname only. Longer numbers are not kept.') } return }
    if (f?.matches('.u-form')) { arm(f); const m = $(`#u-v-${e.target.name}`); if (m) m.innerHTML = mark(e.target.name, e.target.value); if (e.target.hasAttribute('aria-invalid')) flag(f, e.target.name, RULES[e.target.name](words(e.target.value))) }
  });
  root.addEventListener('focusout', e => { const f = e.target.form; if (f?.matches('.u-form') && e.target.value.trim() && RULES[e.target.name]) flag(f, e.target.name, RULES[e.target.name](words(e.target.value))) });
  root.addEventListener('submit', async e => {
    e.preventDefault(); const f = e.target;
    if (f.matches('.u-nick')) { const id = f.dataset.id, v = words(f.querySelector('input').value); naming = null; set({ methods: S.methods.map(m => m.id === id ? { ...m, nick: v || KINDS[m.kind][0] } : m) }); paint({ focus: `name-${id}` }); return say('Nickname saved.') }
    const v = read(f), wrong = ['name', 'email', 'mobile'].filter(k => !flag(f, k, RULES[k](v[k]))); if (wrong.length) return f.elements[wrong[0]].focus(); if (!fresh(f)) return say('Nothing has changed.');
    const d = v.mobile.replace(/\D/g, '').replace(/^(63|0)/, ''); if (d) v.mobile = `+63 ${d.slice(0, 3)} ${d.slice(3, 6)} ${d.slice(6)}`; if (f.dataset.busy) return; f.dataset.busy = 1; const b = f.querySelector('[type=submit]'), had = A; b.setAttribute('aria-busy', 'true'); let no; try { no = await onSaveAccount?.(v) } catch (e) { no = 'This could not be saved. Try again.' } finally { delete f.dataset.busy; b.removeAttribute('aria-busy') }
    if (dead || no === false) return; if (typeof no === 'string' && no) { if (!f.isConnected) return say(no); flag(f, 'email', no); return f.elements.email.focus() }
    if (no && typeof no === 'object') A = no; else if (A === had) A = { ...A, ...v, ...(A.verified === undefined ? {} : { verified: { email: sure('email') && v.email === A.email, mobile: sure('mobile') && v.mobile === A.mobile } }) }; paint({ focus: 'save' }); say('Your details are saved.');
  });

  host.append(root); document.documentElement.classList.add('u-open'); paint({ focus: 'h1', top: true });
  const api = {
    state: () => ({ tab: T, layers: stack.length }),
    update(d = {}) {
      if (dead) return; const typed = T === 'details' && main.querySelector('.u-form'), dirty = typed && fresh(typed); if (d.account !== undefined) A = d.account || {}; if (d.orders) O = d.orders; if (d.leaveText !== undefined) leaveText = d.leaveText; if (d.settings) S = tidy(d.settings); if ('reduced' in d) reduced = d.reduced;
      if (shown) { const t = all().find(q => q.key === shown.key()); if (!t || where(t) !== shown.k) while (stack.length) stack[stack.length - 1].close(); else if (t.status !== shown.was()) shown.again(t) }
      if (d.tab && d.tab !== T) { while (stack.length) stack[stack.length - 1].close(); go(d.tab, false) } else if (!dirty) paint();
    },
    destroy() { if (dead) return; dead = true; while (stack.length) stack[stack.length - 1].close(); clearTimeout(noteT); clearTimeout(sayT); root.remove(); document.documentElement.classList.remove('u-open'); was?.isConnected && was.focus({ preventScroll: true }) },
  }; return api;
}

// ---- PDF: a small writer of our own --------------------------------------------------------------------------------------
// The letters are the site's own typeface. Each one is drawn once on a canvas, its outline is traced, and the outline goes into the file as a
// font (Type 3) with its text beside it: sharp at any size, can be searched and copied, and every accent, ñ and ₱ the screen can show prints too.
const W = 595.28, H = 841.89, EM = 384, INK = '0.047 0.051 0.067', GREY = '0.353 0.376 0.427', BLUE = '0.549 0.796 1', PALE = '0.929 0.937 0.953', face = w => `${w} ${EM}px HG, Inter, system-ui, sans-serif`;
const f2 = n => String(+n.toFixed(2)), glyphs = new Map(), kerns = new Map(); let pen;
const JOINED = /[\u0590-\u08ff\u0900-\u0dff\u0e00-\u0eff\u1000-\u109f\u1780-\u17ff]/;
/** letters as the eye counts them; scripts whose letters join stay together as words */
const cut = s => { s = String(s ?? '').normalize('NFC'); const G = globalThis.Intl?.Segmenter ? [...new Intl.Segmenter('en', { granularity: 'grapheme' }).segment(s)].map(g => g.segment) : [...s], out = []; for (const g of G) out.length && JOINED.test(g) && JOINED.test(out[out.length - 1]) ? out[out.length - 1] += g : out.push(g); return out };
function glyph(ch, w) {
  const key = w + ch; if (glyphs.has(key)) return glyphs.get(key); pen ||= document.createElement('canvas').getContext('2d', { willReadFrequently: true }); pen.font = face(w); const m = pen.measureText(ch), g = { w: m.width / EM * 1000, d: '', box: [0, 0, 0, 0] };
  if (/\S/.test(ch)) {
    const l = Math.ceil(m.actualBoundingBoxLeft) + 2, t = Math.ceil(m.actualBoundingBoxAscent) + 2, cw = l + Math.ceil(m.actualBoundingBoxRight) + 2, chh = t + Math.ceil(m.actualBoundingBoxDescent) + 2;
    if (cw > 4 && chh > 4) { pen.canvas.width = cw; pen.canvas.height = chh; pen.font = face(w); pen.fillText(ch, l, t); const k = 1000 / EM, px = pen.getImageData(0, 0, cw, chh).data; g.d = trace(px, cw, chh).map(p => p.map(([x, y], i) => `${((x + .5 - l) * k).toFixed(1)} ${((t - y - .5) * k).toFixed(1)} ${i ? 'l' : 'm'}`).join(' ') + ' h').join('\n'); g.box = [-l * k, (t - chh) * k, (cw - l) * k, t * k] }
  } glyphs.set(key, g); return g;
}
/** the outline where the ink is half there, between the pixels, then without the points a straight line does not need */
function trace(px, w, h) {
  const a = (x, y) => px[(y * w + x) * 4 + 3], next = new Map(), at = new Map(), T = 127.5, hz = (x, y) => (y * w + x) * 2, vt = (x, y) => (y * w + x) * 2 + 1;
  const on = (id, x, y, X, Y) => { if (!at.has(id)) { const p = a(x, y), q = a(X, Y), k = (T - p) / (q - p); at.set(id, [x + (X - x) * k, y + (Y - y) * k]) } };
  const WAY = { 1: ['LB'], 2: ['BR'], 3: ['LR'], 4: ['RT'], 5: ['LT', 'RB'], 6: ['BT'], 7: ['LT'], 8: ['TL'], 9: ['TB'], 10: ['TR', 'BL'], 11: ['TR'], 12: ['RL'], 13: ['RB'], 14: ['BL'] };
  for (let y = 0; y < h - 1; y++) for (let x = 0; x < w - 1; x++) {
    const c = (a(x, y) > T ? 8 : 0) | (a(x + 1, y) > T ? 4 : 0) | (a(x + 1, y + 1) > T ? 2 : 0) | (a(x, y + 1) > T ? 1 : 0); if (!c || c === 15) continue; const id = { T: hz(x, y), B: hz(x, y + 1), L: vt(x, y), R: vt(x + 1, y) };
    for (const s of WAY[c]) { for (const e of s) e === 'T' ? on(id.T, x, y, x + 1, y) : e === 'B' ? on(id.B, x, y + 1, x + 1, y + 1) : e === 'L' ? on(id.L, x, y, x, y + 1) : on(id.R, x + 1, y, x + 1, y + 1); next.set(id[s[0]], id[s[1]]) }
  }
  const out = []; while (next.size) { const s = next.keys().next().value, P = []; let i = s; do { P.push(at.get(i)); const n = next.get(i); next.delete(i); i = n } while (i !== undefined && i !== s && next.has(i)); if (P.length > 5) out.push(thin(P)) } return out;
}
function thin(P) { // Douglas and Peucker, on a closed line: split at the point furthest from the first
  const E = .16; let far = 0, best = 0; P.forEach((p, i) => { const d = Math.hypot(p[0] - P[0][0], p[1] - P[0][1]); if (d > best) { best = d; far = i } }); const Q = [...P, P[0]], keepP = new Uint8Array(Q.length); keepP[0] = keepP[far] = 1; const S = [[0, far], [far, Q.length - 1]];
  while (S.length) { const [i, j] = S.pop(), [x, y] = Q[i], dx = Q[j][0] - x, dy = Q[j][1] - y, n = Math.hypot(dx, dy) || 1; let m = 0, at = 0; for (let k = i + 1; k < j; k++) { const d = Math.abs((Q[k][0] - x) * dy - (Q[k][1] - y) * dx) / n; if (d > m) { m = d; at = k } } if (m > E) { keepP[at] = 1; S.push([i, at], [at, j]) } } return P.filter((_, i) => keepP[i]);
}
const kern = (a, b, w) => { const k = w + a + '\u0000' + b; if (!kerns.has(k)) { pen.font = face(w); const d = (pen.measureText(a + b).width - pen.measureText(a).width - pen.measureText(b).width) / EM * 1000; kerns.set(k, Math.abs(d) < 1 || Math.abs(d) > 200 ? 0 : d) } return kerns.get(k) };
const width = (s, z, w = 400, sp = 0) => { const G = cut(s); return G.reduce((n, c, i) => n + glyph(c, w).w + (i ? kern(G[i - 1], c, w) : 0), 0) * z / 1000 + G.length * sp };
/** lines no wider than max; a word that is longer than a line is broken */
function wrap(s, z, w, max) { const L = []; let l = ''; for (let q of words(s).split(' ')) { if (l && width(`${l} ${q}`, z, w) <= max) { l += ' ' + q; continue } if (l) L.push(l); while (width(q, z, w) > max) { const G = cut(q); let n = G.length - 1; while (n > 1 && width(G.slice(0, n).join(''), z, w) > max) n--; L.push(G.slice(0, n).join('')); q = G.slice(n).join('') } l = q } if (l) L.push(l); return L.length ? L : [''] }

const bytes = s => { const b = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i) & 255; return b }, hex16 = s => [...Array(s.length)].map((_, i) => s.charCodeAt(i).toString(16).padStart(4, '0')).join('');
async function pack(s) { const raw = typeof s === 'string' ? bytes(s) : s; if (typeof CompressionStream === 'undefined') return [raw, '']; try { return [new Uint8Array(await new Response(new Blob([raw]).stream().pipeThrough(new CompressionStream('deflate'))).arrayBuffer()), '/Filter /FlateDecode '] } catch (e) { return [raw, ''] } }
/** one document. y counts from the top of the page, in points; colours are 'r g b' from 0 to 1 */
function pdf(title) {
  const pages = [], used = {}, pics = []; let c;
  const code = (ch, w) => { const F = used[w] ||= new Map(); F.has(ch) || F.set(ch, F.size); const i = F.get(ch); return [`F${w}_${Math.floor(i / 220)}`, i % 220] };
  const D = {
    /** the code as one shape: runs of dark squares, a hair taller than a row so that no seam shows */
    qr(text, x, y, size) { const q = qr(text), u = size / q.size, p = []; for (let j = 0; j < q.size; j++) for (let i = 0; i < q.size; i++) if (q.get(i, j)) { let e = i; while (q.get(e + 1, j)) e++; p.push(`${(x + i * u).toFixed(3)} ${(H - y - (j + 1) * u).toFixed(3)} ${((e + 1 - i) * u).toFixed(3)} ${(u * (j ? 1.02 : 1)).toFixed(3)} re`); i = e } c.push(`${INK} rg\n${p.join('\n')}\nf`); return D },
    page() { c = []; pages.push(c); return D },
    box(x, y, w, h, r, fill) { const k = r * .5523, Y = H - y, p = [`${f2(x + r)} ${f2(Y)} m ${f2(x + w - r)} ${f2(Y)} l`, `${f2(x + w - r + k)} ${f2(Y)} ${f2(x + w)} ${f2(Y - r + k)} ${f2(x + w)} ${f2(Y - r)} c`, `${f2(x + w)} ${f2(Y - h + r)} l ${f2(x + w)} ${f2(Y - h + r - k)} ${f2(x + w - r + k)} ${f2(Y - h)} ${f2(x + w - r)} ${f2(Y - h)} c`, `${f2(x + r)} ${f2(Y - h)} l ${f2(x + r - k)} ${f2(Y - h)} ${f2(x)} ${f2(Y - h + r - k)} ${f2(x)} ${f2(Y - h + r)} c`, `${f2(x)} ${f2(Y - r)} l ${f2(x)} ${f2(Y - r + k)} ${f2(x + r - k)} ${f2(Y)} ${f2(x + r)} ${f2(Y)} c h`].join('\n'); c.push(fill ? `${fill} rg\n${p}\nf` : p); return D },
    text(s, x, y, z, { w = 400, f = INK, al = 'left', sp = z > 26 ? -z * .025 : 0 } = {}) {
      const G = cut(s), wide = width(s, z, w, sp); if (al === 'right') x -= wide; if (al === 'center') x -= wide / 2; let out = `BT ${f} rg ${f2(sp)} Tc 1 0 0 1 ${f2(x)} ${f2(H - y)} Tm`, cur, run = ''; const flush = () => { if (run) out += ` [${run}] TJ`; run = '' };
      G.forEach((g, i) => { const [F, n] = code(g, w); if (i) { const k = kern(G[i - 1], g, w); if (k) run += ` ${f2(-k)} ` } if (F !== cur) { flush(); out += ` /${F} ${f2(z)} Tf`; cur = F } run += `<${n.toString(16).padStart(2, '0')}>` }); flush(); c.push(out + ' ET'); return wide;
    },
    picture(im, x, y, w, h, r) { c.push('q'); D.box(x, y, w, h, r); c.push(`W n ${f2(w)} 0 0 ${f2(h)} ${f2(x)} ${f2(H - y - h)} cm /P${pics.push(im) - 1} Do Q`); return D },
    mark(x, y, s) { const P = (L) => L.map(([a, b], i) => `${f2(x + a * s)} ${f2(H - y - b * s)} ${i ? 'l' : 'm'}`).join(' ') + ' h'; c.push(`${INK} rg ${P([[9, 1], [21, 1], [29, 8], [29, 18], [21, 25], [9, 25], [1, 18], [1, 8]])} ${P([[11.5, 7], [7.5, 10.6], [7.5, 15.6], [11.5, 19.2], [18.5, 19.2], [22.5, 15.6], [22.5, 10.6], [18.5, 7]])} f*`); return D },
    async blob() {
      const obj = [null], add = b => obj.push(b) - 1, slot = () => obj.push(null) - 1, stream = async (d, s) => { const [b, f] = await pack(s); return [`<< ${d}${f}/Length ${b.length} >>\nstream\n`, b, '\nendstream'] }, root = slot(), tree = slot(), info = slot(), res = slot(), fonts = [];
      for (const [w, F] of Object.entries(used)) { const L = [...F.keys()]; for (let n = 0; n * 220 < L.length; n++) { const part = L.slice(n * 220, n * 220 + 220), G = part.map(q => glyph(q, w)), procs = []; for (const g of G) procs.push(add(await stream('', `${f2(g.w)} 0 ${g.box.map(f2).join(' ')} d1\n${g.d ? g.d + '\nf*' : ''}`)));
        const cmap = add(await stream('', `/CIDInit /ProcSet findresource begin 12 dict begin begincmap /CIDSystemInfo << /Registry (Adobe) /Ordering (UCS) /Supplement 0 >> def /CMapName /U def /CMapType 2 def 1 begincodespacerange <00> <ff> endcodespacerange\n${Array.from({ length: Math.ceil(part.length / 100) }, (_, k) => { const s = part.slice(k * 100, k * 100 + 100); return `${s.length} beginbfchar\n${s.map((q, i) => `<${(k * 100 + i).toString(16).padStart(2, '0')}> <${hex16(q)}>`).join('\n')}\nendbfchar` }).join('\n')}\nendcmap CMapName currentdict /CMap defineresource pop end end`));
        const box = [0, 1, 2, 3].map(i => f2(Math[i < 2 ? 'min' : 'max'](...G.map(g => g.box[i])))); fonts.push(`/F${w}_${n} ${add(`<< /Type /Font /Subtype /Type3 /Name /F${w}_${n} /FontBBox [${box.join(' ')}] /FontMatrix [0.001 0 0 0.001 0 0] /CharProcs << ${procs.map((o, i) => `/g${i} ${o} 0 R`).join(' ')} >> /Encoding << /Type /Encoding /Differences [0 ${procs.map((_, i) => '/g' + i).join(' ')}] >> /FirstChar 0 /LastChar ${G.length - 1} /Widths [${G.map(g => f2(g.w)).join(' ')}] /Resources << >> /ToUnicode ${cmap} 0 R >>`)} 0 R`) } }
      const P = pics.map((p, i) => `/P${i} ${add([`<< /Type /XObject /Subtype /Image /Width ${p.w} /Height ${p.h} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.b.length} >>\nstream\n`, p.b, '\nendstream'])} 0 R`);
      obj[res] = `<< /Font << ${fonts.join(' ')} >> /XObject << ${P.join(' ')} >> >>`; const kids = []; for (const q of pages) { const s = add(await stream('', q.join('\n'))); kids.push(add(`<< /Type /Page /Parent ${tree} 0 R /MediaBox [0 0 ${W} ${H}] /Resources ${res} 0 R /Contents ${s} 0 R >>`)) }
      obj[tree] = `<< /Type /Pages /Count ${kids.length} /Kids [${kids.map(k => k + ' 0 R').join(' ')}] >>`; obj[root] = `<< /Type /Catalog /Pages ${tree} 0 R /Lang (en-PH) /ViewerPreferences << /DisplayDocTitle true >> >>`; obj[info] = `<< /Title <feff${hex16(title)}> /Author <feff${hex16('Phoebe’s Arena, a concept site')}> >>`;
      const out = [bytes('%PDF-1.4\n%\xe2\xe3\xcf\xd3\n')], at = []; let n = out[0].length; const put = b => { b = typeof b === 'string' ? bytes(b) : b; out.push(b); n += b.length }; for (let i = 1; i < obj.length; i++) { at[i] = n; put(`${i} 0 obj\n`); for (const b of [].concat(obj[i])) put(b); put('\nendobj\n') }
      const x = n; put(`xref\n0 ${obj.length}\n0000000000 65535 f \n${at.slice(1).map(o => String(o).padStart(10, '0') + ' 00000 n \n').join('')}trailer\n<< /Size ${obj.length} /Root ${root} 0 R /Info ${info} 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(out, { type: 'application/pdf' });
    },
  }; return D;
}
/** the typeface has to be there before a letter is traced. Without its peso sign the sums say PHP */
async function ready(text) { try { await Promise.race([Promise.all([400, 500, 600].map(w => document.fonts.load(face(w), 'Aa₱' + text))), new Promise(r => setTimeout(r, 4000))]) } catch (e) { } let ok = false; try { ok = [...document.fonts].some(f => f.family.replace(/["']/g, '') === 'HG' && f.status === 'loaded' && /20b1/i.test(f.unicodeRange)) } catch (e) { } if (ready.hg !== ok) { ready.hg = ok; glyphs.clear(); kerns.clear() } return ok ? peso : n => 'PHP ' + peso(n).slice(1) }
async function photo(src, w, h) {
  const im = src && await new Promise(r => { const i = new Image(); i.onload = () => r(i); i.onerror = () => r(null); i.src = src }), c = document.createElement('canvas'), k = 1500 / w; c.width = 1500; c.height = Math.round(h * k); const x = c.getContext('2d'); x.fillStyle = '#14161b'; x.fillRect(0, 0, c.width, c.height);
  if (im) { const s = Math.max(c.width / im.naturalWidth, c.height / im.naturalHeight), a = im.naturalWidth * s, b = im.naturalHeight * s; x.imageSmoothingQuality = 'high'; x.drawImage(im, (c.width - a) / 2, (c.height - b) / 2, a, b) } const b = await new Promise(r => c.toBlob(r, 'image/jpeg', .87)); return { w: c.width, h: c.height, b: new Uint8Array(await b.arrayBuffer()) };
}
// the same entry code as on the drawn ticket; it belongs to no real ticket
const hash = s => { let h = 2166136261; for (const c of String(s)) h = Math.imul(h ^ c.charCodeAt(0), 16777619); return h >>> 0 }, seeded = s => { let a = hash(s) || 1; return () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296 } };
const codeOf = t => t.code || (() => { const r = seeded(t.id + full(t)), A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', g = () => Array.from({ length: 4 }, () => A[Math.floor(r() * A.length)]).join(''); return `${g()}-${g()}` })();
const M = 40, R = W - M, head = (D, right) => { D.mark(M, 40, .92); D.text('Phoebe’s Arena', M + 37, 58.5, 19, { w: 600 }); D.text(right, R, 58.5, 16, { f: GREY, al: 'right' }) };
const shrink = (s, z, w, max, min = 16) => { while (z > min && width(s, z, w, z > 26 ? -z * .025 : 0) > max) z -= .5; return z };

/** text in at most n lines: smaller letters first, and only then an end mark */
function fit(s, z, w, max, n, min) { let L = wrap(s, z, w, max); while (L.length > n && z > min) L = wrap(s, z -= .5, w, max); if (L.length > n) { L = L.slice(0, n); let G = cut(L[n - 1]); while (G.length && width(G.join('') + '…', z, w) > max) G.pop(); L[n - 1] = G.join('').trimEnd() + '…' } return [L, z] }
/** one A4 page for each ticket, large enough to read on a phone without zooming */
export async function eticketPdf(ticket) {
  const L = [].concat(ticket).map(t => ({ ...t, event: evOf(t) })), money = await ready(L.map(t => [t.holder, t.event.name, t.event.date, t.section, t.level].join('')).join('')), D = pdf(L.length === 1 ? `E-ticket, ${L[0].event.name}, ${full(L[0])}` : `${L.length} e-tickets, ${L[0]?.event.name}`);
  for (const [i, t] of L.entries()) {
    const e = t.event, st = t.kind === 'stand', su = t.kind === 'suite', Q = 140, C = R - Q - 28 - M, [who, wz] = fit(t.holder || 'Guest', 24, 500, C, 3, 15), one = shrink(e.name, 42, 500, R - M, 26), [name, zn] = one > 26 ? [[words(e.name)], one] : fit(e.name, 26, 500, R - M, 2, 18), extra = (who.length - 1) * wz * 1.2 + (name.length - 1) * zn * 1.04, ph = 254 - extra, code = VOID[t.status] || codeOf(t);
    D.page(); head(D, L.length > 1 ? `E-ticket ${i + 1} of ${L.length}` : 'E-ticket'); D.picture(await photo(e.ticket || t.img, R - M, ph), M, 80, R - M, ph, 20); let y = 80 + ph + 52;
    name.forEach((l, k) => D.text(l, M, y + k * zn * 1.04, zn, { w: 500 })); y += (name.length - 1) * zn * 1.04 + 33; D.text(e.date, M, y, shrink(e.date, 19, 400, R - M, 14), { f: GREY }); y += 20;
    D.box(M, y, R - M, 114, 20, BLUE); const X = M + 26, on = { w: 500, f: '0.016 0.071 0.122' }, sm = { f: '0.016 0.071 0.122' };
    if (su) { D.text('Whole suite', X, y + 32, 16, sm); D.text(place(t), X, y + 88, shrink(place(t), 48, 500, 350, 24), on); D.text('Guests', R - 26, y + 32, 16, { ...sm, al: 'right' }); D.text(String(+t.guests || 1), R - 26, y + 88, 48, { ...on, al: 'right' }) }
    else if (st) { D.text('Standing area', X, y + 32, 16, sm); D.text(place(t), X, y + 88, shrink(place(t), 48, 500, 350, 24), on); D.text('Entry number', R - 26, y + 32, 16, { ...sm, al: 'right' }); D.text(String(t.entry || t.n || 1), R - 26, y + 88, shrink(String(t.entry || t.n || 1), 48, 500, 120, 20), { ...on, al: 'right' }) }
    else [['Section', t.section, X], ['Row', t.row, M + (R - M) * .47], ['Seat', t.n, M + (R - M) * .74]].forEach(([k, v, x]) => { D.text(k, x, y + 32, 16, sm); D.text(String(v), x, y + 91, 58, on) });
    y += 114 + 34; D.qr(ticketText(code), R - Q, y - 11.500, Q); D.text('Sample', R - Q / 2, y + Q + 17, 16, { w: 600, al: 'center' });
    D.text('Name', M, y, 16, { f: GREY }); who.forEach((l, k) => D.text(l, M, y + 27 + k * wz * 1.2, wz, { w: 500 })); y += 63 + (who.length - 1) * wz * 1.2;
    [['Level', levelOf(t)], ['Entry code', code], ['Sample price', money(t.price)], ...(t.order ? [['Order number', t.order]] : [])].forEach(([k, v], n) => { const x = M + n % 2 * 205, Y = y + (n >> 1) * 60; D.text(k, x, Y, 16, { f: GREY }); D.text(v, x, Y + 25, shrink(v, 21, 500, n % 2 ? C - 205 : 190, 12), { w: 500 }) });
    D.box(M, H - 74, R - M, 40, 14, PALE); D.text('Sample ticket. Not valid for entry.', W / 2, H - 48, 17, { w: 600, al: 'center' });
  } return D.blob();
}
/** the receipt of one order: the sums are worked out from its items again, so that the lines always add up */
export async function receiptPdf(order, account = {}) {
  const T = ticketsOf(order), s = sums(order.items || [], order.fees ?? .05), who = T[0]?.holder || account?.name || 'Guest', money = await ready([who, order.no, order.method, ...T.map(t => t.event.name + t.event.date)].join('')), off = T.length > 0 && T.every(t => t.status === 'cancelled'), back = refund(T), D = pdf(`Sample receipt ${order.no}`), E = [...new Map(T.map(t => [t.event.id || t.event.name, t.event])).values()]; let y, page = 0;
  const foot = () => { D.box(M, H - 74, R - M, 40, 14, PALE); D.text('Demo purchase. Not an official receipt.', W / 2, H - 48, 17, { w: 600, al: 'center' }) }, sheet = () => { D.page(); head(D, page++ ? `Order ${order.no}, page ${page}` : 'Sample'); foot(); y = 112 }, room = n => { if (y + n > H - 96) sheet() };
  sheet(); y = 146; D.text('Sample receipt', M, y, 46, { w: 500 }); y += 46; if (off) { D.box(M, y - 22, R - M, 42, 14, PALE); D.text('Cancelled. No money was ever taken.', M + 18, y + 5, 17, { w: 600 }); y += 56 }
  const col = M + 246, [nm, nz] = fit(who, 19, 500, 230, 4, 13), md = wrap(`${order.method}, demo`, 19, 500, R - col);
  [['Order number', wrap(order.no, 19, 500, 230), M, 0, 19], ['Date', wrap([day(order.at), clock(order.at)].filter(Boolean).join(', '), 19, 500, R - col).slice(0, 1), col, 0, 19], ['Name', nm, M, 60, nz], ['Paid with', md, col, 60, 19]].forEach(([k, v, x, dy, z]) => { D.text(k, x, y + dy, 15, { f: GREY }); v.forEach((l, i) => D.text(l, x, y + dy + 24 + i * 23, z, { w: 500 })) }); y += 60 + 24 + (Math.max(nm.length, md.length) - 1) * 23 + 48;
  for (const e of E) {
    const L = T.filter(t => (t.event.id || t.event.name) === (e.id || e.name)); room(100); for (const l of fit(e.name, 26, 500, R - M, 2, 26)[0]) { D.text(l, M, y, 26, { w: 500 }); y += 28 } D.text(e.date, M, y - 5, 16, { f: GREY }); y += 28;
    for (const t of L) { room(34); const p = money(t.price), l = full(t) + (t.off && !off ? `, ${t.status}` : ''); D.text(l, M, y, shrink(l, 18, 400, R - M - 110, 12)); D.text(p, R, y, 18, { al: 'right' }); y += 30 } y += 22;
  }
  room(back ? 180 : 150); y -= 4; D.box(M, y - 6, R - M, back ? 168 : 138, 20, BLUE); const on = { f: '0.016 0.071 0.122' }, line = (a, b, z, w, dy) => { D.text(a, M + 24, y + dy, z, { ...on, w }); D.text(b, R - 24, y + dy, z, { ...on, w, al: 'right', sp: 0 }) }; line(many(T.length), money(s.seats), 18, 400, 28); line('Service fee, sample', money(s.fee), 18, 400, 55); line('Total', money(s.total), 32, 500, 106); if (back) line('Refund, sample', '−' + money(back), 18, 400, 140);
  return D.blob();
}
