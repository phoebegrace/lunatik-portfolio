// The top line of every page: the mark, the events with their drop-down, the seat plan, the cart, and the account with its own menu.
// On phones and in narrow windows the lists live in one sheet that comes down from the top. It keeps nothing; app.js gives it the
// numbers through paint() and hears back through `on`. Classes start with m-.
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), num = n => Number(n).toLocaleString('en-US');
const line = (w, h, d) => `<svg width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const DOWN = line(14, 9, '<path d="M2 2l5 5 5-5"/>'), FACE = line(18, 18, '<circle cx="9" cy="6" r="3.4"/><path d="M2.500 16c.8-3.300 3.400-4.700 6.500-4.700s5.700 1.400 6.500 4.700"/>'), BARS = line(20, 14, '<path d="M2 2h16M2 12h16"/>'), CROSS = line(14, 14, '<path d="M2 2l10 10M12 2L2 12"/>');

/** host: the header element. root: where the panels go (the end of the page).
 *  on: { tickets(id), signOut(), top() }     paint({ events, me, known, show, mode, plan, back, cart, lose, account, small, bare }) */
const LEFT = '<svg width="16" height="12" viewBox="0 0 16 12" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 6H2M6.5 1.5L2 6l4.5 4.5"/></svg>';
export function openMenu({ host, root = document.body, on }) {
  host.innerHTML = `<a class="brand" href="#home" aria-label="Phoebe’s Arena, home"><svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true"><path fill-rule="evenodd" d="M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.5 7l-4 3.6v5l4 3.6h7l4-3.6v-5l-4-3.6z" fill="#f3f5f8"/></svg><span>Phoebe’s Arena</span></a>
    <nav class="m-nav" aria-label="Main"><button class="m-b" id="evb" aria-expanded="false" aria-controls="m-events">Events ${DOWN}</button><a class="m-b" id="planb" href="#">Seat plan</a></nav>
    <div class="topr"><a class="btn q s" id="back" href="#events" hidden></a><div id="cart"></div><div id="acc"></div><button class="btn q s" id="mnb" aria-expanded="false" aria-controls="m-sheet" aria-label="Menu">${BARS}</button></div>`;
  const $ = s => host.querySelector(s), box = document.createElement('div'), scrim = document.createElement('div'); box.id = 'm-box'; scrim.className = 'm-scrim'; scrim.hidden = true; root.append(scrim, box);
  let D = null, open = '', sure = false, panel = null, html = '', byHover = 0, tm = 0; const btn = () => open === 'events' ? $('#evb') : open === 'account' ? $('#acc button') : open === 'sheet' ? $('#mnb') : null;
  const set = (e, h) => { if (e.h_ === h) return false; const f = e.contains(document.activeElement); e.innerHTML = h; e.h_ = h; if (f) e.querySelector('a,button')?.focus({ preventScroll: true }); return true };

  const event = e => `<li class="${e.id === D.show && D.current ? 'm-now' : ''}"><a class="m-ev" href="#${esc(e.id)}"${e.id === D.show && D.current ? ' aria-current="true"' : ''}><span class="m-pic"><img src="${esc(e.img)}" alt="" loading="lazy" decoding="async"></span><span class="m-tx"><b>${esc(e.name)}${e.title ? `<span>${esc(e.title)}</span>` : ''}</b><span class="m">${esc(e.short).replace(/(, [^,]*)$/, '<span class="m-t">$1</span>')}</span><span class="m">${e.sale ? e.left ? `From ${esc(e.from)}<span class="m-t">, </span><br class="m-l">${num(e.left)} ${e.unit}${e.left === 1 ? '' : 's'} left` : 'Sold out' : 'Tickets not on sale yet'}</span></span></a>${e.sale && e.left ? `<button class="btn q s" data-m="tickets" data-id="${esc(e.id)}" aria-label="Get tickets, ${esc(e.name)}">Get tickets</button>` : ''}</li>`;
  const events = () => `<ul class="m-evs">${D.events().map(event).join('')}</ul>`, all = '<a class="m-row" href="#events">All events</a>';
  const mine = () => sure ? `<div class="m-sure"><p>${D.lose ? `<b>${esc(D.lose)}</b> ` : ''}Log out? Your tickets wait on this device. To come back you need a one-time code.</p><button class="btn w" data-act="out" data-m="out">Log out</button><button class="btn q w" data-m="stay">Stay</button></div>`
    : `<div class="m-who"><b>${esc(D.me.name)}</b><span class="m sm">${esc(D.me.email)}</span></div><a class="m-row" href="#profile/tickets">My tickets</a><a class="m-row" href="#profile/details">Profile and settings</a><button class="m-row" data-act="signout" data-m="signout">Log out</button>`;
  const body = () => open === 'events' ? events() + all : open === 'account' ? mine()
    : `<div class="m-head"><span class="brand">${$('.brand svg').outerHTML}<span>Phoebe’s Arena</span></span><button class="ic" data-m="close" aria-label="Close the menu">${CROSS}</button></div><div class="m-scroll"><h2>Events</h2>${events()}${all}<a class="m-row" href="${D.plan}">Seat plan</a><div class="m-me">${D.me ? mine() : `<a class="btn w" href="#account">Sign in</a>`}</div></div>`;

  function paint(d) {
    D = { ...D, ...d }; if (open === 'account' && !D.me) close(); if (open && open !== 'sheet' && D.small || open === 'sheet' && !D.small) close();
    host.classList.toggle('m-small', !!D.small); host.classList.toggle('m-bare', !!D.bare); $('.m-nav').hidden = !!D.small || !!D.bare; $('#mnb').hidden = !D.small || !!D.bare; const p = $('#planb'); p.href = D.plan; p.toggleAttribute('aria-current', D.mode === 'plan');
    const b = $('#back'); b.hidden = !D.back; if (D.back) { b.href = '#' + D.back[0]; if (b.textContent !== D.back[1]) b.innerHTML = `${LEFT}<span>${esc(D.back[1])}</span>`; b.dataset.act = D.back[2] || ''; b.setAttribute('aria-label', /^(Section|VIP|Premier|Whole)/.test(D.back[1]) ? 'Back to ' + D.back[1] : D.back[1]) } host.classList.toggle('m-way', !!D.back && ['section', 'seat'].includes(D.mode) && !D.back[2]);
    // the time in the cart button ticks by itself; it is not a reason to draw it again
    const c = $('#cart'), k = (D.cart || '').replace(/\d+:\d\d/, ''); if (c.dataset.for !== k) { const f = c.contains(document.activeElement); c.innerHTML = D.cart || ''; c.dataset.for = k; if (f) c.querySelector('a')?.focus({ preventScroll: true }) }
    const a = $('#acc'); a.hidden = !!D.small || !!D.bare || !D.account; const one = esc(String(D.me?.name || '').split(' ')[0]);
    set(a, D.me ? `<button class="btn q s abtn" data-act="menu" aria-expanded="false" aria-controls="amenu" aria-label="Your account, ${one}">${FACE}<span>${one}</span>${DOWN}</button>` : '<a class="btn s m-in" href="#account" data-k="acc">Sign in</a>'); if (open === 'account') btn()?.setAttribute('aria-expanded', 'true');
    if (open) draw();
  }
  function draw() { const h = body(); if (h === html) return; html = h; const f = panel.contains(document.activeElement), i = f ? items().indexOf(document.activeElement) : -1, s = panel.querySelector('.m-scroll,.m-evs')?.scrollTop; panel.innerHTML = h; const e = panel.querySelector('.m-scroll,.m-evs'); if (e && s) e.scrollTop = s; if (f) (sure ? panel.querySelector('[data-m=out]') : items()[Math.max(0, i)])?.focus({ preventScroll: true }) }
  const items = () => [...panel.querySelectorAll('a,button')];
  function show(what, hover) {
    if (open === what) return; const had = open; if (had) close(true); open = what; sure = false; byHover = hover ? performance.now() : 0; html = ''; panel = document.createElement('div'); panel.id = { events: 'm-events', account: 'amenu', sheet: 'm-sheet' }[what]; panel.className = 'm-p'; if (what === 'sheet') { panel.setAttribute('role', 'dialog'); panel.setAttribute('aria-modal', 'true'); panel.setAttribute('aria-label', 'Menu') }
    box.append(panel); draw(); btn()?.setAttribute('aria-expanded', 'true');
    if (what === 'sheet') { scrim.hidden = false; document.documentElement.classList.add('m-held'); panel.querySelector('[data-m=close]').focus({ preventScroll: true }) } else place();
  }
  // under its button, inside the window
  function place() { const b = btn().getBoundingClientRect(), W = document.documentElement.clientWidth, w = panel.offsetWidth; panel.style.top = b.bottom + 10 + 'px'; panel.style.left = Math.round(Math.max(12, Math.min(W - w - 12, open === 'events' ? b.left - 10 : b.right - w))) + 'px'; panel.style.maxHeight = innerHeight - b.bottom - 26 + 'px' }
  function close(quiet, focus) { clearTimeout(tm); if (!open) return; const b = btn(); panel.remove(); panel = null; open = ''; sure = false; b?.setAttribute('aria-expanded', 'false'); scrim.hidden = true; document.documentElement.classList.remove('m-held'); if (focus && b?.offsetWidth) b.focus({ preventScroll: true }) }

  const press = what => { if (open !== what) return show(what); if (byHover && performance.now() - byHover < 500) { byHover = 0; return } close(false, true) };   // a click that follows the pointer onto the button must not shut what the pointer has just opened
  host.addEventListener('click', e => { if (e.target.closest('#evb')) press('events'); else if (e.target.closest('.abtn')) press('account'); else if (e.target.closest('#mnb')) press('sheet'); else if (e.target.closest('a')) close() });
  box.addEventListener('click', e => {
    const a = e.target.closest('a,button'); if (!a) return; const m = a.dataset.m; if (m === 'signout') { sure = true; draw(); panel.querySelector('[data-m=out]').focus({ preventScroll: true }); return } if (m === 'stay') { sure = false; draw(); panel.querySelector('[data-m=signout]').focus({ preventScroll: true }); return }
    const id = a.dataset.id; close(false, m === 'close'); if (m === 'tickets') on.tickets(id); else if (m === 'out') on.signOut();
  });
  // with a mouse the lists also open under the pointer; the way from the button to the list is not a reason to close
  const mouse = e => e.pointerType === 'mouse' && !matchMedia('(hover:none)').matches;
  // a page that opens under a resting mouse opens no list: only a mouse that has moved on it counts
  let rest = ''; const spot = e => e.clientX + ',' + e.clientY; addEventListener('pointerdown', e => { rest = spot(e) }, true); addEventListener('pointermove', e => { if (rest !== spot(e)) rest = '' }, true);
  for (const el of [host, box]) { el.addEventListener('pointerover', e => { if (!mouse(e) || rest === spot(e)) return; clearTimeout(tm); const w = e.target.closest('#evb') ? 'events' : e.target.closest('.abtn') ? 'account' : ''; if (w && w !== open && open !== 'sheet') tm = setTimeout(() => show(w, true), 90); else if (!w && open && open !== 'sheet' && !box.contains(e.target)) tm = setTimeout(close, 260) }); el.addEventListener('pointerleave', e => { clearTimeout(tm); if (mouse(e) && open && open !== 'sheet' && !sure) tm = setTimeout(close, 260) }) }
  document.addEventListener('pointerdown', e => { if (open && !box.contains(e.target) && !btn()?.contains(e.target)) { close(); if (e.target === scrim) e.preventDefault() } }, true);
  document.addEventListener('focusin', e => { if (!open || box.contains(e.target) || host.contains(e.target)) return; if (open === 'sheet') items()[0].focus({ preventScroll: true }); else close() });
  addEventListener('keydown', e => {
    if (!open) { if (e.key === 'ArrowDown' && e.target.matches?.('#evb,.abtn')) { e.preventDefault(); show(e.target.id === 'evb' ? 'events' : 'account'); items()[0].focus() } return }
    if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); return close(false, true) } const I = items(), i = I.indexOf(document.activeElement);
    if (['ArrowDown', 'ArrowUp', 'Home', 'End'].includes(e.key)) { e.preventDefault(); e.stopPropagation(); I[e.key === 'Home' ? 0 : e.key === 'End' ? I.length - 1 : i < 0 ? 0 : (i + (e.key === 'ArrowDown' ? 1 : -1) + I.length) % I.length].focus() }
    else if (e.key === 'Tab') { const b = btn(); if (open === 'sheet') { if (e.shiftKey ? i <= 0 : i === I.length - 1) { e.preventDefault(); I[e.shiftKey ? I.length - 1 : 0].focus() } } else if (document.activeElement === b && !e.shiftKey) { e.preventDefault(); I[0].focus() } else if (i === 0 && e.shiftKey) { e.preventDefault(); b.focus() } else if (i === I.length - 1 && !e.shiftKey) { b.focus({ preventScroll: true }); close() } }   // from the end of the list on to what follows the button
  }, true);
  addEventListener('resize', () => { if (open && open !== 'sheet') close() });
  return { paint, close: () => close(), get open() { return open } };
}

// pages that scroll under the top line: it gets a solid back as soon as something is under it, so words never lie on words, on pages that scroll in the window and in pages that scroll by themselves
const under = new Set(), solid = () => { for (const e of under) if (!e.isConnected || e.scrollTop < 5) under.delete(e); document.querySelector('.top')?.classList.toggle('solid', under.size > 0 || scrollY > 6) };
document.addEventListener('scroll', e => { const t = e.target; if (t === document) return solid(); if (t.nodeType !== 1 || t.scrollTop < 5 && !under.has(t)) return; const r = t.getBoundingClientRect(); if (r.top < 60 && r.width > innerWidth * .4 && !t.closest('.top')) under.add(t); solid() }, { capture: true, passive: true });
new MutationObserver(() => { if (under.size || scrollY > 6 || document.querySelector('.top.solid')) solid() }).observe(document.body, { childList: true, subtree: true });
