// The homepage: an ordinary page that scrolls like any other. The featured events, a search, all events, a film to watch, the sections with the
// fewest places left, the view from each level, the account. Nothing is pinned and nothing moves by itself; pictures fade when something is pressed.
// It keeps nothing and sends nothing; what a visitor presses goes back to the page through the callbacks. Classes start with h-.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), peso = n => '₱' + Number(n).toLocaleString('en-US'), num = n => Number(n).toLocaleString('en-US');
const V = '?v=4', LOGO = '<svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true"><path fill-rule="evenodd" d="M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.5 7l-4 3.6v5l4 3.6h7l4-3.6v-5l-4-3.6z" fill="#f3f5f8"/></svg>';
const FACE = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="5.6" r="3.4"/><path d="M2.6 16c.7-3.2 3.2-5 6.4-5s5.7 1.8 6.4 5"/></svg>';
// The picture of an event. An event that brings its own `home` with `img` and `small` in model.js needs no line here.
const PICS = { nuit: { small: 'nuit/event-wide-small.webp' }, afterlight: { img: 'home/afterlight-wide.webp', small: 'home/afterlight-small.webp' }, rosewire: { img: 'home/rosewire-wide.webp', small: 'home/rosewire-small.webp' }, court: { img: 'home/court-wide.webp', small: 'home/court-small.webp' } };
// One seat for each level, the first section that the event sells.
const LOOK = { 2: [['219', '205', '221'], 'Closest to the floor.'], 4: [['420B', '403A', '422'], 'Above the suites, the whole floor in view.'], 5: [['503B', '520A', '501'], 'The highest seats and the lowest price.'] };
// A film of an event: wide file, its picture, what it shows
const WATCH = { nuit: ['nuit/teaser-wide.mp4', 'nuit/teaser-wide-last.webp', 'First Light, the teaser'] };

/** events and views for openHome, out of model.js. `M` is the module, `index` is views/index.json (may be empty) */
export function homeData(M, index = {}) {
  const all = M.LISTED || M.SHOWS;
  const events = Object.entries(all).map(([id, e]) => { const sale = !!M.SHOWS[id], s = sale ? M.sum(id) : {}; return { id, name: e.name, title: e.title, logo: e.logo, kind: e.kind + (e.note ? ', ' + e.note.toLowerCase() : ''), date: e.date, sale, from: s.lo, left: s.left, unit: M.isGame(id) ? 'seat' : 'place', img: (e.home || PICS[id] || { img: `img/aerial-${id}.webp` }).img, small: e.home?.small || PICS[id]?.small } });
  // the first event that has a picture from every level. Without the list: one whose pictures have long been there
  const has = (id, secs) => secs.find(s => index[id]?.[s] && M.isOpen(s, id)), show = (events.find(e => e.sale && Object.values(LOOK).every(([secs]) => has(e.id, secs))) || events.find(e => e.sale && PICS[e.id]?.img))?.id;
  const views = !show ? [] : Object.entries(LOOK).flatMap(([l, [secs, note]]) => {
    const sec = has(show, secs) || secs.find(s => M.SECTIONS[s] && M.isOpen(s, show)); if (!sec) return []; const i = index[show]?.[sec];
    return [{ event: show, eventName: all[show].name, level: M.LEVELS[l], note, sec, row: i?.row, n: i?.n, from: M.info(sec, show).lo, img: `views/${i?.file || `${show}/${sec}.webp`}` }];
  });
  // the six sections with the fewest places left, over all events on sale
  const last = events.filter(e => e.sale).flatMap(e => M.openOf(e.id).map(sec => ({ event: e.id, name: e.name, sec, img: `views/${index[e.id]?.[sec]?.file || `${e.id}/${sec}.webp`}`, level: M.LEVELS[sec[0]], ...M.info(sec, e.id) }))).filter(x => x.left > 0 && x.level && index[x.event]?.[x.sec]).sort((a, b) => a.left - b.left).filter((x, i, L) => L.findIndex(y => y.event === x.event && y.level === x.level) === i).slice(0, 4);
  return { events, views, last };
}

export function openHome({ host, events = [], views = [], last = [], me = null, reduced = false, bar = true, onEvent, onAbout, onPlan, onView, onSignIn, onTickets, onAccount }) {
  const off = new AbortController(), on = (el, t, f, o) => el.addEventListener(t, f, { signal: off.signal, ...o }), root = document.createElement('div'), $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const first = events.find(e => e.sale !== false)?.id; let gone = false, seen = 0, slide = 0, turn = 0, note = 0;
  const seat = v => `Section ${v.sec}${v.row ? `, row ${v.row}, seat ${v.n}` : ''}`, own = s => /\?/.test(s) ? s : s + (/^(img\/aerial|views)/.test(s) ? '?v=3' : V);
  // Every link has its real address, so it can be opened in a new tab; a plain press goes through the callbacks.
  const who = () => me ? `<a class="h-tk" href="#profile/tickets" data-go="tickets">My tickets</a><a class="btn q s h-me" href="#profile" data-go="account" aria-label="Your account, ${esc(me.name)}">${FACE}<span>${esc(String(me.name || '').trim().split(/\s+/)[0] || 'Account')}</span></a>` : '<a class="btn s h-in" href="#account" data-go="signin">Sign in</a>';
  const left = e => e.sale === false ? '<span>Tickets not on sale yet</span>' : `<b>From ${peso(e.from)}</b><span>${e.left ? `${num(e.left)} ${esc(e.unit || 'place')}${e.left === 1 ? '' : 's'} left` : 'Sold out'}</span>`;
  const acc = () => me ? '<a class="btn" href="#profile/tickets" data-go="tickets">My tickets</a>' : '<a class="btn" href="#account" data-go="signin">Create your account</a>';
  const card = (e, i) => { const id = esc(e.id), name = esc(e.name), sale = e.sale !== false; return `<li class="h-ev" data-find="${esc([e.name, e.title, e.kind, e.date].join(' ').toLowerCase())}"><a class="h-pic" href="#${id}" data-go="event" data-id="${id}" tabindex="-1" aria-hidden="true"><img src="${esc(own(e.small || e.img))}" alt="" ${i ? 'loading="lazy"' : ''} decoding="async"></a>
    <div class="h-txt"><h3>${name}${e.title ? ` <span>${esc(e.title)}</span>` : ''}</h3><p class="h-dt">${esc(e.kind)}<br>${esc(e.date)}</p><p class="h-left" data-left="${id}">${left(e)}</p>
    <div class="h-act"><a class="btn" href="#${id}" data-go="event" data-id="${id}" aria-label="${sale ? 'Get tickets' : 'More info'}, ${name}">${sale ? 'Get tickets' : 'More info'}</a>${sale ? `<a class="btn q" href="#${id}/plan" data-go="plan" data-id="${id}" aria-label="Seat plan and prices, ${name}">Seat plan</a>` : ''}</div></div></li>` };
  root.className = 'h-home' + (reduced ? ' h-calm' : '');
  root.innerHTML = `${bar ? `<header class="h-top"><a class="brand" href="#home" data-go="top" aria-label="Phoebe’s Arena, to the top">${LOGO}<span>Phoebe’s Arena</span></a><span class="h-who">${who()}</span></header>` : ''}
<section class="h-hero" aria-label="Featured events"><h1 id="h-name" class="vh" tabindex="-1">Phoebe’s Arena</h1>
  ${events.map((e, i) => { const id = esc(e.id), sale = e.sale !== false; return `<div class="h-slide" ${i ? 'hidden' : ''} role="group" aria-label="${esc(e.name)}, ${i + 1} of ${events.length}"><picture>${e.small ? `<source media="(max-width:820px)" srcset="${esc(own(e.small))}">` : ''}<img class="h-bg" src="${esc(own(e.img))}" alt="" ${i ? 'loading="lazy"' : 'fetchpriority="high"'} decoding="async"></picture>
  <div class="h-say"><p class="h-new">${sale ? 'On sale now' : 'Just announced'}</p><h2>${e.logo ? `<img src="${esc(own(e.logo))}" alt="${esc(e.name)}">` : esc(e.name)}${e.title ? `<span>${esc(e.title)}</span>` : ''}</h2><p>${esc(e.date)}</p><div class="h-act"><a class="btn" href="#${id}" data-go="event" data-id="${id}" aria-label="${sale ? 'Get tickets' : 'More info'}, ${esc(e.name)}">${sale ? 'Get tickets' : 'More info'}</a>${sale ? `<a class="btn q" href="#${id}/plan" data-go="plan" data-id="${id}" aria-label="Seat plan, ${esc(e.name)}">Seat plan</a>` : ''}</div></div></div>` }).join('')}
  ${events.length > 1 ? `<div class="h-tabs">${events.map((e, i) => `<button data-slide="${i}" aria-pressed="${!i}"><img src="${esc(own(e.small || e.img))}" alt="" decoding="async"><span>${esc(e.name)}</span></button>`).join('')}</div>` : ''}</section>
<section class="h-sec h-up" aria-labelledby="h-on"><div class="h-find"><h2 id="h-on" tabindex="-1">Upcoming events</h2><label><span class="vh">Search events</span><svg width="20" height="20" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><circle cx="8.6" cy="8.6" r="5.9"/><path d="m13.2 13.2 4.3 4.3"/></svg><input type="search" placeholder="Search by artist, event or month" autocomplete="off" enterkeyhint="search"></label></div><ul class="h-evs">${events.map((e, i) => card(e, i + 1)).join('')}</ul><p class="h-none" role="status" hidden></p></section>
${events.filter(e => WATCH[e.id]).map(e => { const [mp4, poster, title] = WATCH[e.id]; return `<section class="h-sec h-watch" aria-labelledby="h-see-${esc(e.id)}"><h2 id="h-see-${esc(e.id)}">Watch</h2><video controls playsinline muted preload="none" width="1280" height="720" poster="${own(poster)}" src="${own(mp4)}" aria-label="${esc(e.name)}: ${esc(title)}"></video><div class="h-cap"><p>${esc(e.name)}: ${esc(title)}</p><a class="btn q s" href="#${esc(e.id)}${e.sale === false ? '' : '/about'}" data-go="about" data-id="${esc(e.id)}">More about ${esc(e.name)}</a></div></section>` }).join('')}
${last.length ? `<section class="h-sec" aria-labelledby="h-few"><h2 id="h-few">Almost full</h2><ul class="h-last">${last.map((x, i) => `<li><a href="#${esc(x.event)}/${esc(x.sec)}" data-go="section" data-i="${i}"><img src="${esc(own(x.img))}" alt="" loading="lazy" decoding="async"><b>${esc(x.name)}, section ${esc(x.sec)}</b><span>${esc(x.level)}, from ${peso(x.lo)}</span><em>${x.left} ${x.left === 1 ? 'seat' : 'seats'} left</em></a></li>`).join('')}</ul></section>` : ''}
${views.length ? `<section class="h-sec h-view" aria-labelledby="h-see"><h2 id="h-see">See the view before you buy</h2><div class="h-two"><div class="h-side"><fieldset class="h-lv"><legend class="vh">Level</legend>${views.map((v, i) => `<label><input type="radio" name="h-level" value="${i}"${i ? '' : ' checked'}><span><b>${esc(v.level)}</b><em>from ${peso(v.from)}</em><small>${esc(v.note)}</small></span></label>`).join('')}</fieldset></div>
  <div class="h-shot"><div class="h-frame"><img alt="" loading="lazy" decoding="async"></div><div class="h-cap"><p class="h-seat" aria-live="polite"></p>${onView ? '<a class="btn q s" data-go="view">Look around</a>' : ''}</div></div></div></section>` : ''}
<section class="h-sec h-join" aria-labelledby="h-acc"><div><h2 id="h-acc">Make your account before the line opens</h2><p>Verify your email and mobile once. When tickets open, you go straight into the line, and your tickets wait for you in one place.</p><div class="h-act h-acc">${acc()}</div></div><img src="img/home-step-ticket.webp${V}" width="780" height="1040" alt="My tickets, with a ticket for each event" loading="lazy" decoding="async"></section>
<footer class="h-foot"><nav aria-label="Footer"><a href="#events" data-go="events">All events</a><a href="#${esc(first)}/plan" data-go="plan">Seat plan</a><a href="#profile/tickets" data-go="tickets">My tickets</a></nav><p>This is a demo. Phoebe’s Arena and its events are samples, and so are the prices and the places left. Nothing is sold here and no payment is taken. What you type stays in this browser.</p></footer>`;

  // the view from each level: the old picture stays until the new one is ready, and a slow one never lands on a later choice
  function look(i, start) {
    const v = views[i], my = ++turn, frame = $('.h-frame'), alt = `The stage at ${v.eventName} seen from ${seat(v).toLowerCase()}`; seen = i; $('.h-seat').textContent = seat(v);
    const link = $('.h-cap .btn'); if (link) { link.href = `#${v.event}/${v.sec}${v.row ? `/${v.row}-${v.n}` : ''}`; link.setAttribute('aria-label', 'Look around from ' + seat(v)) }
    if (start) { Object.assign(frame.firstChild, { src: own(v.img), alt }); return }
    const im = new Image(); im.src = own(v.img); im.alt = alt;
    im.decode().then(() => { if (gone || my !== turn) return; const old = [...frame.children]; frame.append(im); const end = () => old.forEach(o => o.remove()); if (reduced) end(); else im.animate([{ opacity: 0 }, { opacity: 1 }], 220).finished.then(end, end) }, () => { if (!gone && my === turn) $('.h-seat').textContent += '. The picture did not load.' });
  }
  function turnTo(i) {
    slide = i; $$('.h-slide').forEach((x, k) => { x.hidden = k !== i; if (k === i && !reduced) x.animate([{ opacity: .25 }, { opacity: 1 }], 260) }); $$('[data-slide]').forEach((b, k) => b.setAttribute('aria-pressed', k === i));
    const b = $$('[data-slide]')[i], row = b?.parentElement; if (row && row.scrollWidth > row.clientWidth) { const r = row.getBoundingClientRect(), q = b.getBoundingClientRect(); row.scrollBy({ left: q.left < r.left + 40 ? q.left - r.left - 60 : q.right > r.right - 40 ? q.right - r.right + 60 : 0 }) }      // the chosen one is never half outside
  }
  // the search: every word must be in the name, the kind or the date
  function find(q) {
    const w = q.toLowerCase().split(/\s+/).filter(Boolean); let n = 0; for (const li of $$('.h-ev')) n += !(li.hidden = !w.every(x => li.dataset.find.includes(x)));
    const p = $('.h-none'); p.hidden = !!n; p.textContent = n ? '' : `No event matches “${q.trim()}”. Try an artist or a month.`;
  }
  const to = (y, el) => { scrollTo({ top: y, behavior: reduced ? 'instant' : 'smooth' }); el?.focus({ preventScroll: true }) };
  on(root, 'change', e => { if (e.target.name === 'h-level') look(+e.target.value) });
  on($('.h-find input'), 'input', e => find(e.target.value)); on($('.h-find input'), 'keydown', e => { if (e.key === 'Enter') { e.preventDefault(); e.target.blur() } });
  on(root, 'click', e => {
    const s = e.target.closest('[data-slide]'); if (s) return turnTo(+s.dataset.slide);
    const a = e.target.closest('[data-go]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); const id = a.dataset.id || first;
    ({ events: () => { const h = $('#h-on'); to(h.getBoundingClientRect().top + scrollY - 104, h) }, top: () => to(0, $('#h-name')), event: () => onEvent?.(id), about: () => (onAbout || onEvent)?.(id), plan: () => onPlan?.(id), view: () => onView?.(views[seen].event, views[seen]), section: () => { const x = last[a.dataset.i]; onView?.(x.event, { event: x.event, sec: x.sec }) }, signin: onSignIn, tickets: onTickets, account: onAccount })[a.dataset.go]?.();
  });
  host.append(root); if (views.length) look(0, true);

  // a reload, or coming back with the browser's own button, returns to the same place. It is written into the browser's own note for this entry, nowhere else
  const at = history.state?.home, restore = history.scrollRestoration; history.scrollRestoration = 'manual'; if (at > 1) scrollTo({ top: at, behavior: 'instant' });
  on(window, 'scroll', () => { clearTimeout(note); note = setTimeout(() => history.replaceState({ ...history.state, home: Math.round(scrollY) }, ''), 150) }, { passive: true });
  return {
    /** back to the top */
    top() { to(0, $('#h-name')) },
    /** me: the account or null. events: the same list with new places left */
    update(o = {}) {
      if (gone) return; if ('me' in o) { me = o.me; if (bar) $('.h-who').innerHTML = who(); $('.h-acc').innerHTML = acc() }
      for (const e of o.events || []) { const el = $(`[data-left="${CSS.escape(e.id)}"]`); if (el) el.innerHTML = left(e) }
    },
    destroy() { if (gone) return; gone = true; off.abort(); clearTimeout(note); history.scrollRestoration = restore; root.remove() },
  };
}
