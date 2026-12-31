// The page of a group for its event: a teaser, no more. Everything a visitor reads or sees stands in the data block below.
// It loads its own style sheet, keeps nothing, sends nothing and makes no sound. Classes start with n-.
const V = '?v=3', here = p => new URL(p, import.meta.url).href;

/* `open` says what may be shown. While a part is false the page neither shows nor loads it, even if it is filled in.
   faces: `members[i].picture`    names: `members[i].name`    song: `song.title`, and a play button if there is a `song.src` */
export const ARTISTS = {
  nuit: {
    name: 'NUIT', show: 'First Light', logo: { src: 'nuit/logo.svg', w: 538, h: 391 }, line: 'NUIT is a virtual group from XYQY Entertainment.', later: 'Date to be announced', place: 'Phoebe’s Arena',
    open: { faces: false, names: false, song: false },
    members: [{ name: '', picture: '' }, { name: '', picture: '' }, { name: '', picture: '' }], song: { title: '', src: '' },
    teaser: { wide: ['nuit/teaser-wide.mp4', 'nuit/teaser-wide-first.webp', 'nuit/teaser-wide-last.webp'], tall: ['nuit/teaser-tall.mp4', 'nuit/teaser-tall-first.webp', 'nuit/teaser-tall-last.webp'], says: 'A city at night, a hall where rings of light come on one after another, three figures in the dark, and the logo.' },
    // the hall: one picture for each ring that is lit, and the word that goes with it
    rings: [['Night', 'nuit/rings-0'], ['One light', 'nuit/rings-1'], ['Then another', 'nuit/rings-2'], ['First light', 'nuit/rings-3']], ringsSay: 'Three figures standing in a hall of rings', next: 'Light the next ring', again: 'Back to night',
    stage: { title: 'A hall of rings, lit one by one.', text: 'Glowing rings stand one behind another around the stage, and a mirror ball turns above the floor. The last ring fills with the first light.', loop: 'nuit/loop-main-rings.mp4', picture: ['nuit/hall.webp', 'nuit/hall-tall.webp'] },
    between: [['nuit/shadows.webp', 'nuit/shadows.webp'], ['nuit/street.webp', 'nuit/street-tall.webp']], end: ['nuit/dawn.webp', 'nuit/dawn-tall.webp'],
    // for the event list, the cards, the queue, the tickets and the share picture
    art: { wide: 'nuit/event-wide.webp', card: 'nuit/event-card.webp', tall: 'nuit/event-tall.webp', header: 'nuit/event-header.webp', plain: { wide: 'nuit/event-wide-plain.webp', card: 'nuit/event-card-plain.webp', tall: 'nuit/event-tall-plain.webp', header: 'nuit/event-header-plain.webp' }, mark: 'nuit/logo-mark.svg' },
  },
};

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`), src = p => esc(here(p) + V);
const sheet = () => new Promise(done => { const href = here('artist.css') + V; if ([...document.styleSheets].some(s => s.href === href)) return done(); let l = document.querySelector('link[data-artist]'); if (!l) { l = document.createElement('link'); l.rel = 'stylesheet'; l.href = href; l.dataset.artist = ''; document.head.append(l) } l.addEventListener('load', done); l.addEventListener('error', done) });

/** event: {id, name, title?, date?, short?, place?, sale?}   artist: an id of ARTISTS or an object laid over one ({id, ...changes})   header: false when the site brings its own top bar */
export function openArtist({ host, event = {}, artist, reduced = false, header = true, onTickets, onPlan, onLeave }) {
  const id = typeof artist === 'string' ? artist : artist?.id || event.artist || event.id, A = { ...(ARTISTS[id] || ARTISTS.nuit), ...(typeof artist === 'object' ? artist : {}) }, may = { faces: false, names: false, song: false, ...A.open };
  const calm = reduced || !!navigator.connection?.saveData, off = new AbortController(), on = (el, t, f, o) => el.addEventListener(t, f, { signal: off.signal, ...o }), root = document.createElement('div'), $ = s => root.querySelector(s), $$ = s => [...root.querySelectorAll(s)];
  const date = event.date || A.later, place = event.place || A.place, show = event.title || A.show, buys = event.sale !== false && onTickets, up = matchMedia('(max-aspect-ratio:1/1)'), N = A.rings.length;
  const pic = (wide, tall, more = '') => `<picture><source media="(max-aspect-ratio:1/1)" srcset="${src(tall)}"><img src="${src(wide)}" alt="" decoding="async" ${more}></picture>`;
  // days until the show, counted on the calendar of the arena (the same for every visitor): D-258, D-Day, then nothing. Needs event.ics
  const left = /^(\d{4})(\d\d)(\d\d)/.exec(event.ics || ''), days = left ? Math.round((Date.UTC(left[1], left[2] - 1, left[3]) - Math.floor((Date.now() + 8 * 36e5) / 864e5) * 864e5) / 864e5) : -1;
  const count = days < 0 ? '' : `<p class="n-count"><span aria-hidden="true">${days ? 'D-' + days : 'D-Day'}</span><span class="vh">${days ? days + (days > 1 ? ' days' : ' day') + ' to go' : 'Today'}</span></p>`;
  const buy = c => buys ? `<button class="btn ${c}" data-go="tickets">Get tickets</button>` : onPlan ? `<button class="btn ${c}" data-go="plan">Seat plan</button>` : '';
  const soon = event.sale === false && !onPlan ? '<p class="n-soon">Tickets not on sale yet</p>' : '';
  const people = A.members.filter(m => may.names && m.name || may.faces && m.picture);
  root.className = 'n-page' + (calm ? ' n-calm' : '') + (header ? '' : ' n-nobar') + (buys || onPlan ? '' : ' n-nobuy');
  root.innerHTML = `
  ${header ? `<header class="n-top">${onLeave ? '<button class="n-back" data-go="leave" aria-label="Back"><svg width="22" height="22" viewBox="0 0 22 22" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M13.5 4 6.5 11l7 7"/></svg></button>' : ''}<img src="${src(A.logo.src)}" width="${A.logo.w}" height="${A.logo.h}" alt="">${buy('n-topbuy')}</header>` : ''}
  <section class="n-hero" aria-labelledby="n-name">
    <div class="n-film" role="img" aria-label="${esc(A.teaser.says)}"></div>
    <div class="n-say"><h1 id="n-name" tabindex="-1"><span class="vh">${esc(A.name)}: </span>${esc(show)}</h1><p class="n-sub">${esc(date)}<br>${esc(place)}</p>${soon}</div>${count}
    <button class="n-play btn q s" hidden></button>
  </section>
  <section class="n-rings" aria-label="${esc(A.ringsSay)}"><div class="n-stick">
    <div class="n-hall">${A.rings.map((r, i) => `<div class="n-r" data-i="${i}">${pic(r[1] + '.webp', r[1] + '-tall.webp', i ? 'loading="lazy"' : '')}</div>`).join('')}</div>
    <div class="n-words">${A.rings.map((r, i) => `<h2 data-i="${i}">${esc(r[0])}</h2>`).join('')}</div>
    <button class="n-next btn q"><span></span></button><p class="vh" role="status"></p>
  </div></section>
  ${people.length ? `<section class="n-who">${people.map(m => `<figure>${may.faces && m.picture ? `<img src="${src(m.picture)}" alt="${may.names ? esc(m.name) : ''}" loading="lazy">` : ''}${may.names && m.name ? `<figcaption>${esc(m.name)}</figcaption>` : ''}</figure>`).join('')}</section>` : ''}
  <section class="n-stage"><div class="n-loop">${pic(...A.stage.picture, 'loading="lazy"')}</div><div class="n-txt"><h2>${esc(A.stage.title)}</h2><div><p>${esc(A.stage.text)}</p>${onPlan ? '<button class="btn q" data-go="plan">Seat plan and prices</button>' : ''}</div></div></section>
  <div class="n-two">${A.between.map(p => `<div>${pic(...p, 'loading="lazy"')}</div>`).join('')}</div>
  ${may.song && A.song?.title ? `<section class="n-song"><h2>${esc(A.song.title)}</h2>${A.song.src ? `<audio controls preload="none" src="${src(A.song.src)}"></audio>` : ''}</section>` : ''}
  <section class="n-end">${pic(...A.end, 'loading="lazy"')}${count}<div class="n-say"><img class="n-logo" src="${src(A.logo.src)}" width="${A.logo.w}" height="${A.logo.h}" alt="${esc(A.name)}" loading="lazy"><h2>${esc(show)}</h2><p class="n-sub">${esc(date)}<br>${esc(place)}</p>${soon}${buy('n-endbuy')}<p class="n-line">${esc(A.line)}</p></div></section>
  <div class="n-bar"><p><b>${esc(A.name)}: ${esc(show)}</b><span>${esc(event.short || date)}</span></p>${buy('')}</div>`;
  let gone = false, step = -1, frame = 0; sheet().then(() => { if (gone) return; host.append(root); eye.observe(film); eye.observe($('.n-loop')); look() });   // styled first, so that nothing further down loads too early

  on(root, 'click', e => { const g = e.target.closest('[data-go]')?.dataset.go; if (g) ({ tickets: onTickets, plan: onPlan, leave: onLeave })[g]?.(event.id) });

  // the teaser: plays once, silent, and rests on the logo
  const film = $('.n-film'), play = $('.n-play'); let v = null, stopped = false, seen = true;
  const label = () => { play.hidden = !v; if (v) play.textContent = v.ended ? 'Watch again' : stopped ? 'Play' : 'Pause' };
  function reel() {
    const [mp4, first, last] = A.teaser[up.matches ? 'tall' : 'wide']; v?.pause(); v = null; film.innerHTML = `<img src="${src(calm ? last : first)}" alt="" fetchpriority="high">`; label(); if (calm) return;
    v = document.createElement('video'); v.muted = v.playsInline = true; v.defaultMuted = true; v.setAttribute('muted', ''); v.setAttribute('playsinline', ''); v.preload = 'auto'; v.tabIndex = -1; v.disablePictureInPicture = true; v.src = here(mp4) + V; const me = v;
    for (const t of ['play', 'pause', 'ended']) on(v, t, label); on(v, 'playing', () => me.classList.add('n-on'), { once: true }); on(v, 'error', () => { if (me === v) { v = null; me.remove(); label() } }); film.append(v); go();
  }
  const go = () => { if (v && !stopped && seen && !v.ended && !document.hidden) v.play().catch(() => { stopped = true; label() }) };
  on(play, 'click', () => { if (v.ended) { v.currentTime = 0; stopped = false } else stopped = !stopped; stopped ? v.pause() : go(); label() });
  on(up, 'change', reel); on(document, 'visibilitychange', () => document.hidden ? v?.pause() : go());

  // the loop in the stage part loads when it comes near and runs only while it is seen
  let loop = null; const eye = new IntersectionObserver(es => es.forEach(e => {
    if (e.target === film) { seen = e.isIntersecting; seen ? go() : v?.pause(); return }
    if (e.isIntersecting && !loop && !calm) { loop = document.createElement('video'); loop.muted = loop.loop = loop.playsInline = true; loop.setAttribute('muted', ''); loop.setAttribute('playsinline', ''); loop.tabIndex = -1; loop.setAttribute('aria-hidden', 'true'); loop.src = here(A.stage.loop) + V; on(loop, 'playing', () => loop.classList.add('n-on'), { once: true }); e.target.append(loop) }
    if (loop) e.isIntersecting ? loop.play().catch(() => { }) : loop.pause();
  }), { rootMargin: '0px 0px 120px' });

  // the rings: how far the section has moved says how many are lit; a tap moves on to the next
  const hall = $('.n-rings'), next = $('.n-next'), pics = $$('.n-r'), words = $$('.n-words h2');
  function light(i, tell) {
    if (i === step) return; step = i; pics.forEach((p, k) => p.classList.toggle('n-on', k <= i)); words.forEach((w, k) => { w.classList.toggle('n-on', k === i); w.ariaHidden = String(k !== i) });
    next.firstChild.textContent = i === N - 1 ? A.again : A.next; root.dataset.lit = i; if (tell) $('[role=status]').textContent = A.rings[i][0];
  }
  function look() { frame = 0; if (gone) return; if (!calm) { const r = hall.getBoundingClientRect(), room = r.height - innerHeight; light(Math.min(N - 1, Math.max(0, Math.floor(-r.top / room * (N - .25) + .12)))) } root.classList.toggle('n-past', $('.n-hero').getBoundingClientRect().bottom < innerHeight * .75) }
  const ask = () => { frame ||= requestAnimationFrame(look) }; on(document, 'scroll', ask, { capture: true, passive: true }); on(window, 'resize', ask);
  function move() {
    const i = (step + 1) % N; if (calm) return light(i, true);
    const r = hall.getBoundingClientRect(), room = r.height - innerHeight, y = r.top + (i ? room * (i + .3) / (N - .25) : 0); let box = root.parentElement; while (box && !(box.scrollHeight > box.clientHeight + 1 && /auto|scroll/.test(getComputedStyle(box).overflowY))) box = box.parentElement;
    (box && box !== document.body ? box : window).scrollBy({ top: y, behavior: 'smooth' }); $('[role=status]').textContent = A.rings[i][0];
  }
  on(next, 'click', move); on($('.n-hall'), 'click', move); light(calm ? N - 1 : 0); reel();
  return { destroy() { if (gone) return; gone = true; off.abort(); eye.disconnect(); cancelAnimationFrame(frame); for (const x of [v, loop]) if (x) { x.pause(); x.removeAttribute('src'); x.load() } root.remove() } };
}
