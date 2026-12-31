// The homepage. One move driven by scrolling: the lights come on, the camera goes up over the bowl, where one light is marked as yours,
// and down to it. Then it flies into the stage screen, which opens onto each event. After it: the view from each level, the four steps
// to a ticket standing one behind the other in the dark hall, and the lights coming on once more.
// It keeps nothing and sends nothing; what a visitor presses goes back to the page through the callbacks. Classes start with h-.
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), peso = n => '₱' + Number(n).toLocaleString('en-US'), num = n => Number(n).toLocaleString('en-US');
const V = '?v=3', LOGO = '<svg width="30" height="26" viewBox="0 0 30 26" aria-hidden="true"><path fill-rule="evenodd" d="M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.5 7l-4 3.6v5l4 3.6h7l4-3.6v-5l-4-3.6z" fill="#f3f5f8"/></svg>';
const FACE = '<svg width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="9" cy="5.6" r="3.4"/><path d="M2.6 16c.7-3.2 3.2-5 6.4-5s5.7 1.8 6.4 5"/></svg>';
// An event's picture, wide and tall, and the four corners of its stage screen (top left, top right, bottom right, bottom left, in shares of
// the picture): the next event opens out of it. An event that brings its own `home` in model.js needs no line here.
const PICS = {
  afterlight: { img: 'home/afterlight-wide.webp', tall: 'home/afterlight-tall.webp', win: [.483, .216, .712, .23, .71, .398, .483, .402], winT: [.27, .218, .887, .214, .887, .345, .27, .345], map: 'img/home-map-afterlight.webp' },
  rosewire: { img: 'home/rosewire-wide.webp', tall: 'home/rosewire-tall.webp', win: [.306, .14, .79, .195, .79, .425, .306, .43], winT: [0, .142, .905, .188, .905, .35, 0, .33], map: 'img/home-map-rosewire.webp' },
};
// Where the flight ends, for wide and for upright windows, and the screen as seen from there.
const LAND = { wide: { sec: '217', row: 'H', n: 10, win: [.695, .195, .993, .055, .98, .388, .695, .388] }, tall: { sec: '201', row: 'D', n: 9, win: [.23, .326, .64, .326, .64, .412, .23, .412] } };
const HERE = 'afterlight';   // the show the flight was filmed in
// One seat for each level, the first section that the event sells.
const LOOK = { 2: [['219', '205', '221'], 'Closest to the floor.'], 4: [['420B', '403A', '422'], 'Above the suites, the whole floor in view.'], 5: [['503B', '520A', '501'], 'The highest seats and the lowest price.'] };
const STEPS = [
  ['account', 'Create your account', 'Name, email and mobile number. A one-time code checks each of them.'],
  ['line', 'Wait in line', 'You see your place the whole time, and there are games to play.'],
  ['seat', 'Choose your seat', 'Look at the stage from it first. Pick up to four places.'],
  ['ticket', 'Get your ticket', 'Check out, then find it under My tickets on this device.'],
];
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), soft = (a, b, x) => (x = clamp((x - a) / (b - a))) * x * (3 - 2 * x), mix = (a, b, t) => a + (b - a) * t;

/** events, views and film for openHome, out of model.js. `M` is the module, `index` is views/index.json (may be empty) */
export function homeData(M, index = {}) {
  const name = id => (M.LISTED || M.SHOWS)[id].name;
  const events = Object.entries(M.LISTED || M.SHOWS).map(([id, e]) => { const sale = !!M.SHOWS[id], s = sale ? M.sum(id) : {}, p = e.home || PICS[id] || { img: `img/aerial-${id}.webp`, tall: `img/phone-${id}.webp` }; return { id, name: name(id), title: e.title, logo: e.logo, kind: e.kind + (e.note ? ', ' + e.note.toLowerCase() : ''), date: e.date, sale, from: s.lo, left: s.left, unit: M.isGame(id) ? 'seat' : 'place', ...p } });
  const show = events.find(e => e.map && index[e.id])?.id || events.find(e => e.map)?.id, C = M.CAMERAS?.phone;
  const at = ([x, y, z]) => { const [a, b, w] = [C[0], C[1], C[3]].map(r => r[0] * x + r[1] * y + r[2] * z + r[3]); return [(a / w + 1) * 540, (1 - b / w) * 1170].map(Math.round) };
  const views = !show ? [] : Object.entries(LOOK).flatMap(([l, [secs, note]]) => {
    const sec = secs.find(s => M.SECTIONS[s] && M.isOpen(s, show)); if (!sec) return []; const i = index[show]?.[sec], q = i && M.seatOf(sec, i.row, i.n);
    return [{ event: show, eventName: name(show), level: M.LEVELS[l], note, sec, row: i?.row, n: i?.n, from: M.info(sec, show).lo, img: `views/${i?.file || `${show}/${sec}.webp`}`, map: PICS[show].map, shape: C && M.SECTIONS[sec].outline?.map(at), dot: C && q && at([q.x, q.y, q.z + 1]) }];
  });
  const film = M.SHOWS[HERE] ? { seats: M.openOf(HERE).reduce((a, s) => a + M.SECTIONS[s].list.length, 0) } : null;
  if (film) for (const k in LAND) { const { sec, row, n } = LAND[k]; film[k] = { event: HERE, eventName: name(HERE), sec, row, n, from: M.info(sec, HERE).lo } }
  return { events, views, film };
}

export function openHome({ host, events = [], views = [], film = null, me = null, reduced = false, bar = true, onEvent, onPlan, onView, onSignIn, onTickets, onAccount }) {
  const off = new AbortController(), on = (el, t, f, o) => el.addEventListener(t, f, { signal: off.signal, ...o }), root = document.createElement('div'), $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const calm = reduced || !!navigator.connection?.saveData, first = events.find(e => e.sale !== false)?.id, S = events.length > 4 ? 3 : events.length, big = events.slice(0, S), more = events.slice(S);
  let gone = false, seen = null, turn = 0;
  const seat = v => `Section ${v.sec}${v.row ? `, row ${v.row}, seat ${v.n}` : ''}`, own = s => /^(img|views)\//.test(s) || /\?/.test(s) ? s + (/\?/.test(s) ? '' : '?v=2') : s + V;
  // Every link has its real address, so it can be opened in a new tab; a plain press goes through the callbacks.
  const nav = () => `<a href="#events" data-go="events">See events</a><a href="#${esc(first)}/plan" data-go="plan">Seat plan</a>`;
  const who = () => me ? `<a class="h-tk" href="#profile/tickets" data-go="tickets">My tickets</a><a class="btn q s h-me" href="#profile" data-go="account" aria-label="Your account, ${esc(me.name)}">${FACE}<span>${esc(String(me.name || '').trim().split(/\s+/)[0] || 'Account')}</span></a>` : '<a class="btn s h-in" href="#account" data-go="signin">Sign in</a>';
  const pic = (wide, tall, more = '') => `<picture><source media="(max-aspect-ratio:1/1)" srcset="${esc(own(tall || wide))}"><img src="${esc(own(wide))}" alt="" decoding="async" ${more}></picture>`;
  const left = e => e.sale === false ? '<span>Tickets not on sale yet</span>' : `<b>From ${peso(e.from)}</b><span>${e.left ? `${num(e.left)} ${esc(e.unit || 'place')}${e.left === 1 ? '' : 's'} left` : 'Sold out'}</span>`;
  const words = e => `<h3 style="--n:${Math.max(4, ...String(e.name).split(/\s+/).map(w => w.length))}">${e.logo ? `<img src="${esc(own(e.logo))}" alt="${esc(e.name)}">` : esc(e.name)}</h3><p class="h-dt">${e.title ? `<b>${esc(e.title)}</b><br>` : ''}${esc(e.kind)}<br>${esc(e.date)}</p><p class="h-left" data-left="${esc(e.id)}">${left(e)}</p><div class="h-act">${e.sale === false ? `<a class="btn" href="#${esc(e.id)}" data-go="event" data-id="${esc(e.id)}" aria-label="First look at ${esc(e.name)}">First look</a></div>` : `<a class="btn" href="#${esc(e.id)}" data-go="event" data-id="${esc(e.id)}" aria-label="Get tickets, ${esc(e.name)}">Get tickets</a><a class="btn q" href="#${esc(e.id)}/plan" data-go="plan" data-id="${esc(e.id)}" aria-label="Seat plan and prices, ${esc(e.name)}">Seat plan</a></div>`}`;
  const spot = (v, k) => v ? `<div class="h-${k}"><p class="h-sub">${seat(v)}, from ${peso(v.from)}</p>${onView ? `<a class="btn q" href="#${v.event}/${v.sec}/${v.row}-${v.n}" data-go="view" data-k="${k}" aria-label="Look around from ${seat(v)}">Look around</a>` : ''}</div>` : '';
  const SAY = [
    `<h1 id="h-name" tabindex="-1">Phoebe’s<br>Arena</h1><p class="h-sub">See the show from your seat before you buy it.</p><div class="h-act"><a class="btn" href="#events" data-go="events">See events</a><a class="btn q" href="#${esc(first)}/plan" data-go="plan">Seat plan and prices</a></div>`,
    `<h2>One of these lights is yours.</h2>${film ? `<p class="h-sub">${num(film.seats)} seats, and you can look at the stage from every one.</p>` : ''}`,
    `<h2>This is the view from your seat.</h2>${spot(film?.wide, 'wide')}${spot(film?.tall, 'tall')}`,
  ];
  const STILL = ['hero', 'top', 'seat'].map(k => [k === 'seat' ? 'views/afterlight/217.webp' : `home/${k}-wide.webp`, `home/${k}-tall.webp`]);
  root.className = 'h-home' + (calm ? ' h-calm' : '');
  root.innerHTML = `${bar ? `<header class="h-top"><a class="brand" href="#home" data-go="top" aria-label="Phoebe’s Arena, to the top">${LOGO}<span>Phoebe’s Arena</span></a><nav aria-label="Main">${nav()}<span class="h-who">${who()}</span></nav></header>` : ''}
<section class="h-show" aria-labelledby="h-name"><div class="h-stick">
  ${calm ? '' : `<div class="h-film" aria-hidden="true">${pic('home/dark-wide.webp', 'home/dark-tall.webp', 'class="h-dark" fetchpriority="high"')}<canvas></canvas>${STILL.map((s, i) => `<div class="h-st" data-i="${i}"></div>`).join('')}<div class="h-mine"><i></i><span></span></div></div>`}
  ${SAY.map((t, i) => `<div class="h-beat h-b${i}">${calm ? pic(...STILL[i], i ? 'loading="lazy"' : 'fetchpriority="high"') : ''}<div class="h-say">${t}</div></div>`).join('')}
  <h2 class="vh" id="h-on" tabindex="-1">Upcoming events</h2>
  <ul class="h-evs">${big.map((e, i) => `<li class="h-ev"><div class="h-pic">${calm ? pic(e.img, e.tall, 'loading="lazy"') : ''}</div><div class="h-say">${words(e)}</div></li>`).join('')}</ul>
</div></section>
${more.length ? `<section class="h-sec h-more" aria-labelledby="h-also"><h2 id="h-also">Also coming up</h2><ul>${more.map(e => `<li><div class="h-pic">${pic(e.img, e.img, 'loading="lazy"')}</div><div>${words(e)}</div></li>`).join('')}</ul></section>` : ''}
${views.length ? `<section class="h-view" aria-labelledby="h-see"><div class="h-shot"><div class="h-in2"><img alt="" loading="lazy" decoding="async"><img alt="" decoding="async" hidden></div></div>
  <div class="h-cap"><div class="h-pick"><h2 id="h-see">Pick a level, see the stage from it</h2><fieldset class="h-lv"><legend class="vh">Level</legend>${views.map((v, i) => `<label><input type="radio" name="h-level" value="${i}"${i ? '' : ' checked'}><span><b>${esc(v.level)}</b> <em>from ${peso(v.from)}</em></span></label>`).join('')}</fieldset></div>
  <div class="h-side"><div class="h-map" aria-hidden="true"><img src="${own(views[0].map)}" alt="" loading="lazy" decoding="async"><svg viewBox="0 632 1080 1041"><path/><circle r="19"/></svg></div><div class="h-what"><div aria-live="polite"><p class="h-seat"></p><p class="h-note"></p></div>${onView ? '<a class="btn q s" data-go="view">Look around</a>' : ''}</div></div></div></section>` : ''}
<div class="h-close"><div class="h-bg" aria-hidden="true">${pic('home/dark-wide.webp', 'home/dark-tall.webp', 'loading="lazy"')}<div class="h-lit">${pic('home/hero-wide.webp', 'home/hero-tall.webp', 'loading="lazy"')}</div></div>
<section class="h-how" aria-labelledby="h-buy"><div class="h-hold"><div class="h-scr" aria-hidden="true">${STEPS.map(([f]) => `<img src="img/home-step-${f}.webp${V}" width="780" height="1040" alt="" loading="lazy" decoding="async">`).join('')}</div>
  <div class="h-list"><h2 id="h-buy">Four steps to your ticket</h2><ol>${STEPS.map(([f, t, p]) => `<li><h3>${t}</h3><p>${p}</p></li>`).join('')}</ol></div></div></section>
<footer class="h-foot"><div class="h-end"><p class="h-bye">See you inside.</p><a class="btn" href="#events" data-go="events">See events</a></div>
  <div class="h-low"><nav aria-label="Footer"><a href="#${esc(first)}/plan" data-go="plan">Seat plan</a><a href="#profile/tickets" data-go="tickets">My tickets</a></nav><div><p>This is a demo. Phoebe’s Arena and its events are samples, and so are the prices and the places left.</p><p>Nothing is sold here and no payment is taken. What you type stays in this browser.</p></div></div></footer></div>${calm ? '' : '<div class="h-veil" aria-hidden="true"></div>'}`;

  // ---- the view from each level -----------------------------------------------------------------------------------------
  function look(i, start) {
    const v = views[i], [a, b] = $$('.h-in2 img'), my = ++turn; if (!v || v === seen) return; const was = seen; seen = v;
    $('.h-seat').textContent = seat(v); $('.h-note').textContent = v.note;
    const link = $('.h-side [data-go=view]'); if (link) { link.href = `#${v.event}/${v.sec}${v.row ? `/${v.row}-${v.n}` : ''}`; link.setAttribute('aria-label', 'Look around from ' + seat(v)) }
    if (v.shape) { $('.h-map path').setAttribute('d', 'M' + v.shape.join('L') + 'Z'); const d = $('.h-map circle'); d.style.display = v.dot ? '' : 'none'; if (v.dot) { d.setAttribute('cx', v.dot[0]); d.setAttribute('cy', v.dot[1]) } }
    const alt = `The stage at ${v.eventName} seen from ${seat(v).toLowerCase()}`;
    if (start) { a.src = own(v.img); a.alt = alt; return }
    b.src = own(v.img);
    // the old picture stays until the new one is ready, and a slow one never lands on top of a later choice
    const show = () => { if (gone || my !== turn) return; b.alt = alt; a.alt = ''; b.hidden = false; const end = () => { a.hidden = true; $('.h-in2').append(a) }, up = views.indexOf(was) < i; if (!reduced && b.animate) { a.animate([{ transform: 'none' }, { transform: `scale(${up ? .9 : 1.12})` }], { duration: 750, easing: 'cubic-bezier(.3,.6,.2,1)' }); b.animate([{ opacity: 0, transform: `scale(${up ? 1.14 : .9})` }, { opacity: 1, transform: 'none' }], { duration: 750, easing: 'cubic-bezier(.3,.6,.2,1)' }).finished.then(() => !gone && my === turn && end(), () => {}) } else end() };
    for (const x of $('.h-in2').getAnimations?.({ subtree: true }) || []) x.cancel(); b.hidden = true; b.decode().then(show, () => { if (!gone && my === turn) $('.h-note').textContent += ' The picture did not load.' });
  }

  // ---- the frames of the flight: one file with a small list in front, read while it arrives, unpacked only near the playhead ----
  const reel = { n: 0, open: 0, rise: 0, list: [], light: [], maps: new Map(), busy: 0, tall: null, stop: null, bad: false };
  async function load() {
    const tall = innerWidth <= innerHeight; if (reel.tall === tall) return; reel.stop?.abort(); for (const m of reel.maps.values()) m.close(); const stop = reel.stop = new AbortController();
    Object.assign(reel, { tall, n: 0, list: [], light: [], maps: new Map(), busy: 0 });
    try {
      const r = await fetch(`home/flight-${tall ? 'tall' : 'wide'}.bin${V}`, { signal: stop.signal }); if (!r.ok) throw 0; const rd = r.body.getReader(); let buf = new Uint8Array(0), sizes = null, k = 0;
      for (;;) {
        const { done, value } = await rd.read(); if (done) break; const b = new Uint8Array(buf.length + value.length); b.set(buf); b.set(value, buf.length); buf = b;
        if (!sizes) { const len = buf.length > 3 && new DataView(buf.buffer).getUint32(0); if (!len || buf.length < 4 + len) continue; const h = JSON.parse(new TextDecoder().decode(buf.subarray(4, 4 + len))); sizes = h.sizes; Object.assign(reel, { n: sizes.length, open: h.open, rise: h.rise, light: h.light || [] }); buf = buf.slice(4 + len) }
        let at = 0; while (k < sizes.length && buf.length - at >= sizes[k]) { reel.list[k] = new Blob([buf.slice(at, at + sizes[k])], { type: 'image/avif' }); at += sizes[k++] } if (at) buf = buf.slice(at); kick();
      }
      stills();   // the sharp pictures for the three places where the camera rests
    } catch { if (!stop.signal.aborted && !gone) { reel.bad = true; stills() } }
  }
  const stills = () => { for (const d of $$('.h-st')) if (!d.firstChild) d.innerHTML = pic(...STILL[d.dataset.i]); kick() };
  function want(f) {
    if (reel.bad || !reel.n) return; const c = Math.round(f), far = 12; for (const [i, m] of reel.maps) if (Math.abs(i - c) > far) { m.close(); reel.maps.delete(i) }
    for (let d = 0; d <= 8 && reel.busy < 4; d++) for (const i of d ? [c + d, c - d] : [c]) {
      if (!reel.list[i] || reel.maps.has(i) || reel.busy > 3) continue; const L = reel.list; if (L[i].wait) continue; L[i].wait = true; reel.busy++;
      createImageBitmap(L[i]).then(m => { L[i].wait = false; if (gone || L !== reel.list) return m.close(); reel.busy--; reel.maps.set(i, m); reel.dirty = true; kick() }, () => { if (gone || L !== reel.list) return; reel.busy--; reel.bad = true; stills() });
    }
  }

  // ---- the scroll ---------------------------------------------------------------------------------------------------------
  const RISE = [.12, 1.75], FALL = [2.2, 3.95], LANDED = 4.15, FILM = 4.75, OPEN = .85, EACH = 1.55;   // in window heights
  const scroller = () => { for (let e = host; e && e !== document.body && e !== document.documentElement; e = e.parentElement) if (/auto|scroll/.test(getComputedStyle(e).overflowY)) return e; return null };
  const show = $('.h-show'), stick = $('.h-stick'), how = $('.h-how'), beats = $$('.h-beat'), evs = $$('.h-ev'), close = $('.h-close'), cards = $$('.h-scr img'), lines = $$('.h-list li'), mine = $('.h-mine'), cv = $('canvas'), g = cv?.getContext('2d', { alpha: false });
  let raf = 0, last = 0, f = 0, opened = 0, started = false, box = null, H = 1, W = 1;
  const over = !!root.querySelector('.h-show+.h-view');   // the levels slide over the last event, so that one stays a window longer
  const top = () => (box ? box.getBoundingClientRect().top : 0) - show.getBoundingClientRect().top, kick = () => { if (!raf && !gone) raf = requestAnimationFrame(frame) };
  function size() { H = stick.clientHeight || 1; W = stick.clientWidth || 1; if (calm) return; const Q = film?.[T_() ? 'tall' : 'wide']; mine.lastElementChild.textContent = Q ? `Row ${Q.row}, seat ${Q.n}` : ''; mine.hidden = !Q; show.style.height = (FILM + S * EACH - (S ? .2 : .7) + (over ? 2 : 1)) * H + 'px'; const d = Math.min(devicePixelRatio || 1, W > 900 ? 1.25 : 2); cv.width = Math.round(W * d); cv.height = Math.round(H * d); reel.dirty = true; load(); kick() }
  const T_ = () => innerWidth <= innerHeight, cover = (iw, ih, px = .5, py = .4) => { const s = Math.max(W / iw, H / ih); return [(W - iw * s) * px, (H - ih * s) * py, iw * s, ih * s] };   // the same cut as object-position 50% 40%
  function paint(k) {
    const near = c => { for (let d = 0; d < 13; d++) for (const i of [c - d, c + d]) if (reel.maps.has(i)) return i; return -1 }, a = Math.floor(k), t = k - a, blend = k < reel.open && reel.maps.has(a) && reel.maps.has(a + 1);
    const put = (i, o) => { const m = reel.maps.get(i), [x, y, w, h] = cover(m.width, m.height), s = cv.width / W; g.globalAlpha = o; g.drawImage(m, x * s, y * s, w * s, h * s) };
    if (blend) { put(a, 1); put(a + 1, t); return true } const i = near(Math.round(k)); if (i < 0) return false; put(i, 1); return true;   // while the lights come on the camera is nearly still, so two frames can melt into each other
  }
  const lit = (el, v) => { const o = v < .004 ? 0 : v > .996 ? 1 : +v.toFixed(3); if (el.op !== o) { el.op = o; el.style.opacity = o; el.style.pointerEvents = o > .6 ? '' : 'none' } };
  function frame(now) {
    raf = 0; if (gone) return; const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now; const p = top() / H, film = p < FILM + OPEN + .2; let again = false;
    if (!calm && p < FILM + S * EACH + 1.2) {
      // where the playhead should be: the opening runs by itself once, the rest belongs to the finger
      const { open, rise, n } = reel, ready = n && reel.list[open];
      if (ready && opened < 1) { started = true; opened = Math.min(1, opened + dt / (p > .1 ? .8 : 3)); again = true }
      const goal = p < RISE[1] + .2 ? open * opened + rise * clamp((p - RISE[0]) / (RISE[1] - RISE[0])) : open + rise + (n - 1 - open - rise) * clamp((p - FALL[0]) / (FALL[1] - FALL[0]));
      const was = f; if (opened < 1) f = goal; else { f += (goal - f) * (1 - Math.exp(-dt * 11)); if (Math.abs(goal - f) < .02) f = goal; else again = true }
      if (film && n) { want(f); if ((reel.dirty || f !== was) && started && paint(f)) { reel.dirty = false; cv.style.opacity = 1 } }
      // a visitor who is ahead of the download, or without the film at all, gets the still pictures instead of a dark hall
      const flat = reel.bad || p > .3 && !reel.list[Math.round(goal)]; if (flat && !reel.bad) stills();
      const st = $$('.h-st'), rest = [open, open + rise];
      for (const i of [0, 1]) lit(st[i], flat ? (i ? soft(.5, 1.3, p) : 1) : n && opened === 1 && Math.abs(f - rest[i]) < .03 && p < FALL[0] + .1 ? 1 : 0);
      lit(st[2], flat ? soft(2.6, 3.4, p) : soft(FALL[1] - .02, LANDED, p) * (n && f > n - 2 ? 1 : 0));
      // your light: it stays on the seat the camera is about to land in
      const a = Math.floor(f), m0 = reel.light[a], m1 = reel.light[a + 1] || m0, on_ = m0 && !flat && opened === 1 ? soft(1.3, 1.7, p) : 0; lit(mine, on_); mine.style.pointerEvents = 'none';
      if (on_) { const u = f - a, m = m0.map((v, i) => mix(v, m1[i], u)), [x, y, w, h] = T_() ? cover(1, 2) : cover(16, 9), px = x + m[0] * w, py = y + m[1] * h, z = clamp(m[2] * h / 5, 1, 9); mine.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px)`; mine.firstElementChild.style.scale = z.toFixed(2); mine.classList.toggle('h-left_', px > W - 210); mine.lastElementChild.style.opacity = 1 - soft(2.3, 2.6, p) }
      // the words, each tied to its place in the flight
      const b = beats, out = soft(.1, .55, p); lit(b[0], 1 - out); b[0].firstElementChild.style.transform = out ? `translateY(${-out * 9}vh) scale(${1 - out * .14})` : '';
      lit(b[1], soft(1.35, 1.8, p) * (1 - soft(2.35, 2.75, p))); lit(b[2], soft(LANDED - .12, LANDED + .16, p) * (1 - soft(FILM - .12, FILM + .1, p)));
      // into the screen: the camera flies at the stage screen, and the next event stands in it, held by its four corners, until it fills the window
      const T = T_(), L = LAND[T ? 'tall' : 'wide'], back = i => i < 0 ? $('.h-film') : evs[i].firstElementChild;
      evs.forEach((el, i) => {
        const q = clamp((p - FILM - i * EACH) / OPEN), box_ = el.firstElementChild, im = box_.querySelector('img'), prev = i ? big[i - 1] : null, pi = i ? evs[i - 1].querySelector('img') : null;
        if (p > FILM + i * EACH - 1.6 && !im) { box_.innerHTML = pic(big[i].img, big[i].tall); return again = true }
        el.style.opacity = soft(0, .16, q); el.style.pointerEvents = q >= 1 ? 'auto' : 'none'; const B = back(i - 1); B.style.visibility = q >= 1 ? 'hidden' : '';   // a covered scene is not drawn, and never shines through the next one
        if (q <= 0 || q >= 1) { if (el.near) { el.near = false; B.style.transform = B.style.transformOrigin = B.style.opacity = '' } box_.style.clipPath = box_.style.transform = '' } else {
          el.near = true; const e = mix(q, q * q * (3 - 2 * q), .7), [x, y, w, h] = prev ? cover(pi?.naturalWidth || 16, pi?.naturalHeight || 9) : T ? cover(1, 2) : cover(16, 9), S4 = ((prev ? (T ? prev.winT : prev.win) : L.win) || [.32, .22, .68, .22, .68, .5, .32, .5]).map((v, j) => j % 2 ? y + v * h : x + v * w);
          const xs = S4.filter((_, j) => !(j % 2)), ys = S4.filter((_, j) => j % 2), lo = [Math.min(...xs), Math.min(...ys)], hi = [Math.max(...xs), Math.max(...ys)], Z = clamp(Math.max(W / (hi[0] - lo[0]), H / (hi[1] - lo[1])) * 1.1, 2, 5), z = Z ** e;
          const F = [W, H].map((n, j) => clamp((Z * (lo[j] + hi[j]) / 2 - n / 2) / (Z - 1), 0, n)), u = e ** 3; B.style.transformOrigin = `${F[0]}px ${F[1]}px`; B.style.transform = `scale(${z.toFixed(4)})`; B.style.opacity = (1 - .72 * e).toFixed(3);
          const P = S4.map((v, j) => mix((v - F[j % 2]) * z + F[j % 2], [0, 0, W, 0, W, H, 0, H][j], u)), px = P.filter((_, j) => !(j % 2)), py = P.filter((_, j) => j % 2), a = [Math.min(...px), Math.min(...py)], b = [Math.max(...px), Math.max(...py)];
          const s = Math.max((b[0] - a[0]) / W, (b[1] - a[1]) / H), ox = (a[0] + b[0]) / 2, oy = (a[1] + b[1]) / 2; box_.style.transform = `translate(${(ox - W / 2).toFixed(1)}px,${(oy - H / 2).toFixed(1)}px) scale(${s.toFixed(4)})`;
          box_.style.clipPath = `polygon(${[0, 2, 4, 6].map(j => `${((P[j] - ox) / s + W / 2).toFixed(1)}px ${((P[j + 1] - oy) / s + H / 2).toFixed(1)}px`).join(',')})`;
        }
        const lastOne = i === S - 1; lit(el.lastElementChild, soft(.78, 1, q) * (lastOne ? 1 : 1 - soft(FILM + (i + 1) * EACH - .14, FILM + (i + 1) * EACH + .08, p)));
      });
    }
    if (!calm) { // buying: the site's own screens stand one behind the other in the dark hall, and the camera goes past them; at the end the lights come on again
      const y0 = box ? box.getBoundingClientRect().top : 0, r = how.getBoundingClientRect(), k = clamp((y0 - r.top) / (r.height - H)) * 4, i = Math.min(3, Math.floor(k)), at = i < 3 ? i + soft(.58, 1, k - i) : 3, up = T_();
      if (r.top < H * 1.5 && r.bottom > -H) {
        cards.forEach((c, j) => { const d = j - at, far = Math.max(d, 0), gone_ = clamp(-d); c.style.transform = up ? `translate3d(${far * 34}%,${-far * 5 - gone_ * 150}%,${-far * 420 + gone_ * 260}px) rotateY(${-7 * far}deg) rotateX(${gone_ * 24}deg)` : `translate3d(${far * 62 + gone_ * 95}%,${-far * 3}%,${-far * 560 + gone_ * 820}px) rotateY(${-14 - far * 7 - gone_ * 30}deg)`; c.style.filter = far > .01 ? `brightness(${Math.max(.16, 1 - far * .5).toFixed(3)})` : ''; c.style.visibility = gone_ > .99 ? 'hidden' : ''; c.style.zIndex = 9 - j });
        lines.forEach((l, j) => { const d = at - j, o = 1 - soft(.12, .46, Math.abs(d)); l.style.opacity = o; l.style.transform = o < 1 ? `translateY(${(-d * 70).toFixed(1)}px)` : '' });
      }
      const c = close.getBoundingClientRect(); if (c.top < H * 1.5) lit($('.h-lit'), mix(.46, 1, soft(1, .25, (c.bottom - y0 - H) / H)));
    }
    if (again) kick(); else last = 0;
  }

  // ---- pressing things ---------------------------------------------------------------------------------------------------
  const sy = () => box ? box.scrollTop : scrollY, to = y => (box || window).scrollTo({ top: y, behavior: 'instant' });
  const spotOf = el => { const e = evs.indexOf(el.closest('.h-ev')), b = beats.indexOf(el.closest('.h-beat')); return e >= 0 ? FILM + e * EACH + OPEN + .02 : b >= 0 ? [0, 1.95, LANDED + .25][b] : null };
  const inShow = k => sy() - top() + k * H;
  function jump(y, el) {   // far jumps go through black, so nobody is dragged through the whole film
    const veil = $('.h-veil'), go = () => { if (gone) return; to(y()); el?.focus({ preventScroll: true }); last = 0; const p = top() / H; if (p > 1 && reel.n) { opened = 1; f = p > FALL[1] ? reel.n - 1 : f } kick() };
    if (!veil?.animate) return go(); veil.animate([{ opacity: 0 }, { opacity: 1, offset: .38 }, { opacity: 1, offset: .62 }, { opacity: 0 }], { duration: 620, easing: 'linear' }); clearTimeout(jump.t); jump.t = setTimeout(go, 270);
  }
  const events_ = () => calm ? jump(() => sy() + (evs[0]?.getBoundingClientRect().top || 0) - (box ? box.getBoundingClientRect().top : 0), $('#h-on')) : jump(() => inShow(FILM + OPEN + .02), $('#h-on'));
  on(root, 'click', e => {
    const a = e.target.closest('[data-go]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; e.preventDefault(); const id = a.dataset.id || first, v = a.dataset.k ? film[a.dataset.k] : seen;
    ({ top: () => jump(() => 0, $('#h-name')), events: events_, plan: () => id && onPlan?.(id), event: () => onEvent?.(id), view: () => onView?.(v.event, v), signin: () => onSignIn?.(), tickets: () => onTickets?.(), account: () => onAccount?.() })[a.dataset.go]();
  });
  on(root, 'change', e => { if (e.target.name === 'h-level') look(+e.target.value) });
  // moving with the keyboard brings the camera to the place a button belongs to
  on(root, 'focusin', e => { if (calm || !e.target.matches('a')) return; const k = spotOf(e.target); if (k === null) return; const l = e.target.closest('.h-beat') || e.target.closest('.h-say'); if (+getComputedStyle(l).opacity < .9) { to(inShow(k)); opened = reel.n ? 1 : opened; kick() } });
  // the other two views are fetched when the section comes near, so changing level does not wait
  const near = new IntersectionObserver(L => { if (L.some(e => e.isIntersecting)) { near.disconnect(); for (const v of views.slice(1)) new Image().src = own(v.img) } }, { rootMargin: '200px' }), sized = new ResizeObserver(size);

  host.append(root); box = scroller(); if (views.length) { look(0, true); near.observe($('.h-shot')) }
  on(box || window, 'scroll', kick, { passive: true }); on(root, 'load', kick, { capture: true }); sized.observe(stick);
  // a reload, or coming back with the browser's own button, returns to the same place. It is written into the browser's own note for this entry, nowhere else
  const at_ = history.state?.home, restore = history.scrollRestoration; history.scrollRestoration = 'manual'; size(); if (at_ > .1) { to(at_ * H); kick() }
  on(box || window, 'scroll', () => { clearTimeout(jump.n); jump.n = setTimeout(() => history.replaceState({ ...history.state, home: +(sy() / H).toFixed(3) }, ''), 250) }, { passive: true });
  return {
    /** back to the first screen */
    top() { jump(() => 0, $('#h-name')) },
    /** me: the account or null. events: the same list with new places left */
    update(o = {}) {
      if (gone) return; if ('me' in o) me = o.me; if ('me' in o && bar) { const had = $('.h-who').contains(document.activeElement); $('.h-who').innerHTML = who(); if (had) $('.h-who a:last-child').focus({ preventScroll: true }) }
      if (o.events) for (const e of events = o.events) { const el = $(`[data-left="${CSS.escape(e.id)}"]`); if (el) el.innerHTML = left(e) }
    },
    destroy() { if (gone) return; gone = true; off.abort(); near.disconnect(); sized.disconnect(); cancelAnimationFrame(raf); clearTimeout(jump.t); clearTimeout(jump.n); history.scrollRestoration = restore; reel.stop?.abort(); for (const m of reel.maps.values()) m.close(); reel.maps.clear(); reel.list = []; for (const x of root.getAnimations?.({ subtree: true }) || []) x.cancel(); root.remove() },
  };
}
