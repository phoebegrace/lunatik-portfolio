// Lunatik Marketing: the page that shows the sites. Each project holds a real, working copy of its site.
{
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth > 900;

/* ---------- the work ---------- */
const $$ = s => [...document.querySelectorAll(s)], N = SITES.length, two = n => String(n).padStart(2, '0');
$('#ticker').innerHTML = SITES.map(s => `<li><a href="#p-${s.id}" style="--c:${s.dot}"><i></i>${s.name}</a></li>`).join('');
$('#projects').innerHTML = SITES.map((s, i) => `<span class="anchor" id="p-${s.id}"></span><article class="proj" style="--tint:${s.tint};--on:${s.on}">
  <div class="proj-in"><span class="num" aria-hidden="true">${two(i + 1)}</span>
    <div class="info"><p class="kind"><b>${two(i + 1)} / ${two(N)}</b>${s.kind}</p><h3 data-split>${s.name}</h3><p class="line">${s.line}</p>
      <ul class="feats">${s.feats.map(f => `<li>${f}</li>`).join('')}</ul>
      <div class="row"><button class="btn" data-open="${i}">Open full screen</button><a class="btn line" href="${siteUrl(s)}" target="_blank" rel="noopener">Open on its own</a>${s.film ? `<button class="btn line watch" data-film="${i}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.5v13l10.5-6.5z"/></svg>Watch the video</button>` : ''}</div></div>
    <div class="frame-wrap"><div class="frame"><div class="chrome"><i></i><i></i><i></i><span>${s.url ? "Live website" : s.real ? "Real business" : "Concept site"} · ${s.name}</span>
        ${s.land ? '' : `<div class="seg" role="group" aria-label="Screen size for ${s.name}"><button data-size="desk" aria-pressed="true">Desktop</button><button data-size="phone" aria-pressed="false">Phone</button></div>`}</div>
      <div class="screen" data-i="${i}"><img src="shots/${s.id}.jpg?v=10" alt="${s.name} website" loading="lazy"><iframe title="${s.name}, live" loading="lazy"></iframe><button class="play" data-play="${i}">Play it live</button></div></div></div>
  </div></article>`).join('');

/* ---------- a site's promo video: tall on a phone, wide elsewhere ---------- */
{ const dlg = $('#film'), v = dlg.querySelector('video');
  $('#projects').addEventListener('click', e => { const b = e.target.closest('[data-film]'); if (!b) return; const s = SITES[b.dataset.film], shape = innerWidth < innerHeight ? 'tall' : 'wide';
    stop(); dlg.className = shape; v.poster = `${s.film}-${shape}.jpg`; v.src = `${s.film}-${shape}.mp4`; v.setAttribute('aria-label', `${s.name}, promo video`); dlg.showModal(); v.play().catch(() => {}); });
  dlg.addEventListener('click', e => { if (e.target === dlg || e.target.closest('.film-x')) dlg.close(); });
  dlg.addEventListener('close', () => { v.pause(); v.removeAttribute('src'); v.load(); }); }

/* ---------- the stack of cards in the hero ---------- */
const deck = $('#deck'); let front = 0, deckT, deckHover = false, deckSeen = true;
deck.innerHTML = SITES.map((s, i) => `<button class="card" type="button" data-i="${i}"><span class="cbar"><i></i><i></i><i></i><b>${s.name}</b></span><img src="shots/${s.id}.jpg?v=10" alt="" draggable="false"><span class="ctag" style="--c:${s.dot}">${s.kind}</span></button>`).join('');
const cards = [...deck.children], ticks = $$('#ticker a');
function lay() { cards.forEach((c, i) => { let k = ((i - front) % N + N) % N; if (k > N / 2) k -= N; c.style.setProperty('--k', k); c.style.setProperty('--a', Math.abs(k)); c.style.zIndex = 10 - Math.abs(k); c.classList.toggle('front', !k); c.classList.toggle('back', Math.abs(k) > 2);
    c.setAttribute('aria-label', k ? `Bring ${SITES[i].name} to the front` : `${SITES[i].name}, ${SITES[i].kind}. Go to this site`); }); ticks.forEach((t, i) => t.classList.toggle('on', i === front)); }
function turn(i) { front = (i % N + N) % N; lay(); auto(); }
function auto() { clearTimeout(deckT); if (!calm && deckSeen && !deckHover && !document.hidden) deckT = setTimeout(() => turn(front + 1), 3200); }   // the stack deals itself a new card every few seconds while you watch
const goTo = id => document.getElementById(id).scrollIntoView({ behavior: calm ? 'auto' : 'smooth' });
{ let d = null, moved = false;
  deck.addEventListener('pointerdown', e => { d = { x: e.clientX, y: e.clientY }; moved = false; });
  addEventListener('pointerup', e => { if (!d) return; const dx = e.clientX - d.x; if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - d.y)) { moved = true; turn(front + (dx < 0 ? 1 : -1)); } d = null; });
  deck.addEventListener('click', e => { const c = e.target.closest('.card'); if (!c || moved) return; const i = +c.dataset.i; i === front ? goTo('p-' + SITES[i].id) : turn(i); });
  deck.addEventListener('keydown', e => { if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') { e.preventDefault(); turn(front + (e.key === 'ArrowRight' ? 1 : -1)); cards[front].focus(); } });
  deck.addEventListener('pointerenter', () => { deckHover = true; auto(); }); deck.addEventListener('pointerleave', () => { deckHover = false; auto(); });
  deck.addEventListener('focusin', () => { deckHover = true; auto(); }); deck.addEventListener('focusout', () => { deckHover = false; auto(); });
  $('#ticker').addEventListener('pointerover', e => { const a = e.target.closest('a'); if (a) turn(ticks.indexOf(a)); });
  new IntersectionObserver(es => { deckSeen = es[0].isIntersecting; auto(); }, { threshold: .2 }).observe(deck); document.addEventListener('visibilitychange', auto);
  if (!calm && matchMedia('(hover:hover) and (pointer:fine)').matches) { const hero = $('#home');   // the stack leans toward the pointer
    hero.addEventListener('pointermove', e => { const r = deck.getBoundingClientRect(); deck.style.setProperty('--ry', Math.max(-1, Math.min(1, (e.clientX - r.left - r.width / 2) / innerWidth * 2)) * 12 + 'deg'); deck.style.setProperty('--rx', Math.max(-1, Math.min(1, (e.clientY - r.top - r.height / 2) / innerHeight * 2)) * -9 + 'deg'); }, { passive: true });
    hero.addEventListener('pointerleave', () => { deck.style.setProperty('--rx', '0deg'); deck.style.setProperty('--ry', '0deg'); }); }
  lay(); setTimeout(() => { deck.classList.remove('closed'); auto(); }, calm ? 0 : 1150); }

const screens = [...document.querySelectorAll('.screen')]; let live = -1, timer, due = -1;
// every live site gets a 1280 by 800 window (390 by 780 as a phone), scaled to fit its frame
const fit = () => { screens.forEach(sc => { sc.style.setProperty('--k', sc.clientWidth / 1280); sc.style.setProperty('--kp', sc.clientHeight / 780); })
  document.querySelectorAll('.proj').forEach(p => p.style.top = Math.min(0, innerHeight - p.offsetHeight) + 'px'); };   // a project taller than the window pins by its bottom edge, so nothing is cut off
new ResizeObserver(fit).observe($('#projects')); addEventListener('resize', fit); fit();
// a site is unloaded by swapping in a fresh frame, so stopping one never adds a step to the Back button
const fresh = f => { const n = f.cloneNode(false); n.removeAttribute('src'); f.replaceWith(n); return n; };
// a menu link pressed inside a live site moves that site without adding a step to the Back button (where the frame cannot be reached, it is left as it is)
const tame = f => { try { const w = f.contentWindow; w.document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || a.getAttribute('href').length < 2) return; e.preventDefault(); w.location.replace(a.href); }); } catch (err) {} };
// while a site is on its way its Play button says so and cannot be pressed again
const busy = (i, on) => { const b = screens[i].querySelector('.play'); b.textContent = on ? 'Loading…' : 'Play it live'; on ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled'); };
function play(i, hands) {                            // only one site runs at a time, to keep the page light
  if (live !== i) { stop(); const sc = screens[i], f = sc.querySelector('iframe'), b = sc.querySelector('.play'); busy(i, true); f.src = siteUrl(SITES[i]); live = i;
    f.onload = () => { tame(f); const had = document.activeElement === b; sc.classList.add('live'); busy(i, false); if (had) f.focus({ preventScroll: true }); }; }   // the button hides now, so keyboard focus moves into the site
  if (hands) screens[i].classList.add('hands');      // a site that started by itself leaves the wheel to the page until it is clicked
}
function stop() { clearTimeout(timer); due = -1; if (live < 0) return; const sc = screens[live]; sc.classList.remove('live', 'hands'); busy(live, false); fresh(sc.querySelector('iframe')); live = -1; }
$('#projects').addEventListener('click', e => {
  const a = e.target.closest('a[target=_blank]'), p = e.target.closest('[data-play]'), o = e.target.closest('[data-open]'), z = e.target.closest('[data-size]'), sc0 = e.target.closest('.screen.live');
  if (a) { e.preventDefault(); let w = null; try { w = window.open(a.href, '_blank'); } catch (err) {}   // where a new tab is not allowed, show the site full screen instead
    if (w) { try { w.opener = null; } catch (err) {} } else openViewer(+a.previousElementSibling.dataset.open); }
  else if (sc0) sc0.classList.add('hands');
  else if (p) wide() ? play(+p.dataset.play, true) : openViewer(+p.dataset.play);
  else if (o) openViewer(+o.dataset.open);
  else if (z) { const seg = z.parentElement, sc = seg.closest('.frame').querySelector('.screen'); [...seg.children].forEach(b => b.setAttribute('aria-pressed', b === z)); sc.classList.toggle('phone', z.dataset.size === 'phone'); if (wide()) play(+sc.dataset.i, true); }
});
// a site starts by itself once its frame fills the view, and stops when you scroll away
{ const io = new IntersectionObserver(es => es.forEach(e => { const i = +e.target.dataset.i;
  if (e.intersectionRatio > .7) { if (!calm && wide() && $('#viewer').hidden && live !== i) { clearTimeout(timer); due = i; timer = setTimeout(() => { due = -1; if ($('#viewer').hidden) play(i); }, 700); } }
  else { if (due === i) { clearTimeout(timer); due = -1; } if (e.intersectionRatio < .08 && live === i) stop(); } }), { threshold: [0, .08, .7, 1] }); screens.forEach(s => io.observe(s)); }

/* ---------- full screen ---------- */
const viewer = $('#viewer'); let back = null, vt;
const behind = on => ['#top', '#home', 'main', 'footer'].forEach(s => $(s).inert = on);   // nothing behind the viewer can take focus
const loaded = yes => { clearTimeout(vt); viewer.classList.toggle('loading', !yes); if (!yes) vt = setTimeout(loaded, 8000, true); };   // the viewer says Loading until its site has arrived, eight seconds at most
function openViewer(i) { if (SITES[i].land && matchMedia('(pointer:coarse)').matches) { location.href = siteUrl(SITES[i]); return; }   // a game held sideways gets the whole phone; Back returns here
  stop(); back = document.activeElement; $('#vName').textContent = SITES[i].name; { const sg = viewer.querySelector('.seg'); sg.hidden = !!SITES[i].land; if (SITES[i].land) sg.firstElementChild.click(); } loaded(false); $('#vFrame').onload = () => { tame($('#vFrame')); loaded(true); }; $('#vFrame').src = siteUrl(SITES[i]); viewer.hidden = false; document.body.style.overflow = 'hidden'; behind(true); $('#vClose').focus(); }
function closeViewer() { viewer.hidden = true; loaded(true); fresh($('#vFrame')); document.body.style.overflow = ''; behind(false); back?.focus(); }
$('#vClose').onclick = closeViewer; addEventListener('keydown', e => { if (e.key === 'Escape' && !viewer.hidden) closeViewer(); });
viewer.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-size]'); if (!b) return; [...b.parentElement.children].forEach(x => x.setAttribute('aria-pressed', x === b)); $('.vstage').classList.toggle('phone', b.dataset.size === 'phone'); };

/* ---------- what we build, how we work ---------- */
const ico = d => `<div class="feature-icon" aria-hidden="true"><svg viewBox="0 0 24 24">${d}</svg></div>`;
$('#craftGrid').innerHTML = `<article class="feature feature-main reveal"><h3>Looks right.<br>Everywhere.</h3><p>Every site is built for the phone first, then stretched to tablets and big screens.</p><div class="device" aria-hidden="true"><div>${SITES.slice(0, 5).map(s => `<img src="shots/${s.id}.jpg?v=10" alt="" loading="lazy">`).join('')}</div></div></article>` + [
  ['<path d="M5 19L19 5M5 5h14v14"/>', 'Things to play with', 'A tower you can enter, a burger you can stack, a rope you can drag. People stay on a site that answers back.', 'Play before you buy.'],
  ['<circle cx="12" cy="12" r="8"/><circle cx="12" cy="12" r="3"/>', 'Pictures made for you', 'Rooms, food and products rendered in 3D from code, or your own photographs, graded to match.', 'No stock clichés.'],
  ['<path d="M3 13c3-9 5 9 9 0s6 9 9-2"/>', 'Motion with manners', 'Animation that guides the eye, runs smoothly on a phone and steps aside for people who prefer less.', 'Smooth, never dizzy.'],
  ['<path d="M12 3l9 9-9 9-9-9z"/>', 'The path to yes', 'Booking, ordering and inquiry flows that add up prices and write the message for your customer.', 'Fewer steps, more orders.'],
].map(c => `<article class="feature reveal">${ico(c[0])}<h3>${c[1]}</h3><p>${c[2]}</p><span class="feature-mini">${c[3]}</span></article>`).join('');
$$('.feature').forEach(f => f.addEventListener('pointermove', e => { const r = f.getBoundingClientRect(); f.style.setProperty('--mx', e.clientX - r.left + 'px'); f.style.setProperty('--my', e.clientY - r.top + 'px'); }, { passive: true }));
$('#steps').innerHTML = [
  ['<path d="M4 5h16v11H9l-5 4z"/>', 'Listen', 'Tell us about your business.', 'One call. We ask what you sell, who buys it and what a great week looks like for you.', 'One conversation'],
  ['<path d="M4 17l1-5L16 1l6 6L11 18l-7 1z"/>', 'Sketch', 'See a working screen in days.', 'You get a first screen you can click, not a slideshow about one. Tell us what feels right.', 'Something real, early'],
  ['<path d="M8 6l-6 6 6 6M16 6l6 6-6 6"/>', 'Build', 'We write the whole site.', 'Every page, every button, tested on a phone and a laptop. We fix what we find before you see it.', 'Hand-written code'],
  ['<path d="M7 15C7 7 15 3 21 3c0 6-4 14-12 14l-2-2zM7 12l-4 1-2 5 6-1M12 17l-1 4-5 2 1-6"/><circle cx="16" cy="8" r="2"/>', 'Launch', 'Go live. Relax.', 'Your domain, your logo and favicon, and a short guide so you can update the site yourself.', 'Yours to keep'],
].map((s, i) => `<article class="process-panel"><div class="step-symbol" aria-hidden="true"><svg viewBox="0 0 24 24">${s[0]}</svg></div><span class="panel-number" aria-hidden="true">0${i + 1}</span><h3>${s[2]}</h3><p>${s[3]}</p><span class="step-tag">${s[1]} · ${s[4]}</span></article>`).join('');

/* ---------- the brief ---------- */
const chips = (id, list, multi) => { const box = $(id); box.innerHTML = list.map((t, i) => `<button type="button" aria-pressed="${!multi && i === 0}">${t}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (multi) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); else [...box.children].forEach(x => x.setAttribute('aria-pressed', x === b)); letter(); }; };
chips('#kinds', ['Hotel or resort', 'Restaurant or café', 'Clinic', 'Shop or brand', 'Tourism or events', 'Something else']);
chips('#goals', ['Take bookings', 'Take orders', 'Show prices clearly', 'Tell our story', 'Collect inquiries', 'Work well on phones'], true);
chips('#likes', SITES.map(s => ({ hotel: 'The floor picker', antique: 'The interactive map', burgers: 'The burger builder', dental: 'The smile studio', atelier: 'The clothes line', plumbing: 'The problem finder', serpentarium: 'The snake that follows the mouse', ging: 'The puffy word you can press', gehjemon: 'The fan community', hallyuscope: 'The concert tracker', arena: 'The fly-to-your-seat view', karinderya: 'The cooking game' }[s.id])), true);
const picked = id => [...$(id).querySelectorAll('[aria-pressed=true]')].map(b => b.textContent);
const join = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';
function letter() {
  const biz = $('#f-biz').value.trim(), kind = picked('#kinds')[0], goals = picked('#goals'), likes = picked('#likes'), when = $('#f-when').value.toLowerCase();
  $('#letter').textContent = `Hello Lunatik Marketing,\n\n${biz ? `We are ${biz}, a` : 'We run a'} ${kind === 'Something else' ? 'business' : kind === 'Tourism or events' ? 'tourism or events business' : kind.toLowerCase()}${goals.length ? `, and we need a website that can ${join(goals.map(g => g[0].toLowerCase() + g.slice(1)))}` : ', and we need a new website'}.${likes.length ? ` From your portfolio we liked ${join(likes.map(l => l[0].toLowerCase() + l.slice(1)))}.` : ''} ${when === 'no rush' ? 'There is no rush.' : `We would like it ${when}.`}\n\nCan we talk?`;
}
$('#form').addEventListener('input', letter); $('#form').addEventListener('submit', e => e.preventDefault()); letter();
$('#copy').onclick = async () => { const b = $('#copy'); try { await navigator.clipboard.writeText($('#letter').textContent); b.textContent = 'Copied'; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#letter')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy it'; } setTimeout(() => b.textContent = 'Copy the brief', 2400); };

/* ---------- motion ---------- */
const top = $('#top'); let lastY = 0;
addEventListener('scroll', () => { const y = scrollY; top.classList.toggle('solid', y > 40); top.classList.toggle('hide', y > lastY && y > 320 && !top.contains(document.activeElement)); lastY = y; }, { passive: true });   // the menu ducks away on the way down and returns on the way up
{ const links = $$('.top nav a'), io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) links.forEach(l => l.classList.toggle('on', l.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-45% 0px -50% 0px' }); ['work', 'craft', 'process', 'brief', 'home'].forEach(id => io.observe($('#' + id))); }
if (window.gsap && window.ScrollTrigger && !calm) {
  gsap.registerPlugin(ScrollTrigger);
  // headings are cut into words so each can rise out of its own slot
  const split = el => { const walk = n => [...n.childNodes].forEach(c => { if (c.nodeType === 3) { const f = document.createDocumentFragment(); c.textContent.split(/(\s+)/).forEach(t => { if (!t.trim()) return f.append(t); const w = document.createElement('span'); w.className = 'w'; w.innerHTML = '<span></span>'; w.firstChild.textContent = t; f.append(w); }); c.replaceWith(f); } else if (c.nodeType === 1 && c.tagName !== 'BR') walk(c); }); el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim()); walk(el); return el.querySelectorAll('.w>span'); };
  gsap.from(split($('h1')), { yPercent: 118, rotate: 7, duration: 1.1, ease: 'power4.out', stagger: .08, delay: 1 });
  gsap.from('.hero .eyebrow, .hero-desc > *, .hero-act > *, .ticker li', { y: 26, opacity: 0, duration: .8, ease: 'power3.out', stagger: .05, delay: 1.35 });
  gsap.from('.rib-l', { xPercent: -30, opacity: 0, duration: 1.6, ease: 'power3.out', delay: .7 }); gsap.from('.rib-r', { xPercent: 30, opacity: 0, duration: 1.6, ease: 'power3.out', delay: .7 });
  const hs = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
  gsap.to('.ribbons', { yPercent: 14, scale: 1.1, ease: 'none', scrollTrigger: hs }); gsap.to('.deck-wrap', { yPercent: -14, scale: .9, ease: 'none', scrollTrigger: hs }); gsap.to('h1', { yPercent: 30, opacity: .2, ease: 'none', scrollTrigger: hs });
  gsap.to('.progress', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .2 } });
  gsap.to('.marq .r1', { xPercent: -32, ease: 'none', scrollTrigger: { trigger: '.marq', start: 'top bottom', end: 'bottom top', scrub: .4 } });
  gsap.to('.marq .r2', { x: 0, xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.marq', start: 'top bottom', end: 'bottom top', scrub: .4 } });
  $$('main [data-split]').forEach(h => gsap.from(split(h), { yPercent: 118, duration: .95, ease: 'power4.out', stagger: .05, scrollTrigger: { trigger: h.closest('.proj') ? h.closest('.proj').previousElementSibling : h, start: h.closest('.proj') ? 'top 55%' : 'top 88%', once: true } }));
  $$('.reveal').forEach((el, i) => gsap.from(el, { y: 44, opacity: 0, duration: .9, ease: 'power3.out', delay: el.classList.contains('feature') ? (i % 3) * .08 : 0, scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
  const mm = gsap.matchMedia(), projs = $$('.proj');
  projs.forEach((p, i) => { const mark = p.previousElementSibling;   // the unpinned marker above each project tells us where it really sits on the page
    gsap.from(p.querySelector('.frame'), { rotationX: 24, scale: .8, y: 90, ease: 'none', scrollTrigger: { trigger: mark, start: 'top 96%', end: 'top 14%', scrub: .6 } });
    gsap.from(p.querySelector('.num'), { xPercent: 40, ease: 'none', scrollTrigger: { trigger: mark, start: 'top bottom', end: 'top top', scrub: true } });
    gsap.from(p.querySelectorAll('.kind, .line, .feats li, .info .row'), { y: 34, opacity: 0, duration: .8, ease: 'power3.out', stagger: .06, scrollTrigger: { trigger: mark, start: 'top 55%', once: true } }); });
  mm.add('(min-width:1100px) and (min-height:700px)', () => { projs.slice(0, -1).forEach((p, i) => gsap.to(p.querySelector('.proj-in'), { scale: .88, yPercent: -6, opacity: .15, ease: 'none', scrollTrigger: { trigger: projs[i + 1].previousElementSibling, start: 'top 92%', end: 'top 4%', scrub: true } })); });
  $$('[data-count]').forEach(el => { const o = { v: 0 }, end = +el.dataset.count; if (!end) return; el.textContent = 0; gsap.to(o, { v: end, duration: 1.8, ease: 'power2.out', onUpdate: () => el.textContent = Math.round(o.v), scrollTrigger: { trigger: el, start: 'top 92%', once: true } }); });
  gsap.from('.facts-in div', { y: 40, opacity: 0, duration: .8, ease: 'power3.out', stagger: .1, scrollTrigger: { trigger: '.facts-in', start: 'top 88%', once: true } });
  mm.add('(min-width:801px) and (min-height:651px)', () => { const panels = $$('.process-panel'); panels.slice(0, -1).forEach((panel, i) => gsap.to(panel, { scale: .94, y: -8, ease: 'none', scrollTrigger: { trigger: panels[i + 1], start: 'top 75%', end: 'top 25%', scrub: .7 } })); });
  gsap.from('.process-panel', { x: 80, opacity: 0, duration: .9, ease: 'power3.out', stagger: .1, scrollTrigger: { trigger: '#steps', start: 'top 80%', once: true } });
  gsap.from('.builder fieldset, .builder .two', { y: 36, opacity: 0, duration: .8, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: '.builder', start: 'top 82%', once: true } });
  gsap.from('.letter', { y: 80, rotate: 8, opacity: 0, duration: 1.1, ease: 'back.out(1.4)', clearProps: 'transform', scrollTrigger: { trigger: '.builder', start: 'top 75%', once: true } });
  gsap.from('footer .logo.big', { yPercent: 60, opacity: 0, duration: 1, ease: 'power4.out', scrollTrigger: { trigger: 'footer', start: 'top 92%', once: true } });
  mm.add('(hover:hover) and (pointer:fine)', () => {   // a small moon follows the pointer and tilts with it, a soft glow lights what is under it, and a click sends out a ripple
    const ring = $('.cursor-ring'), glow = document.createElement('div'); glow.className = 'cursor-glow'; glow.setAttribute('aria-hidden', 'true'); document.body.append(glow);
    const x = gsap.quickTo(ring, 'x', { duration: .3, ease: 'power3.out' }), y = gsap.quickTo(ring, 'y', { duration: .3, ease: 'power3.out' }), tilt = gsap.quickTo(ring, 'rotation', { duration: .6, ease: 'power3.out' });
    const gx = gsap.quickTo(glow, 'x', { duration: .9, ease: 'power3.out' }), gy = gsap.quickTo(glow, 'y', { duration: .9, ease: 'power3.out' }); let px = 0, still;
    const move = e => { ring.style.opacity = 1; glow.style.opacity = 1; x(e.clientX); y(e.clientY); gx(e.clientX); gy(e.clientY);
      const t = e.target.closest ? e.target : null, word = !!t && !!(t.closest('.deck') || t.closest('.screen:not(.live)')), hot = !word && t && t.closest('a,button,summary,input,select');
      ring.classList.toggle('active', word); ring.classList.toggle('hot', !!hot); tilt(word ? 0 : Math.max(-55, Math.min(55, (e.clientX - px) * 3))); px = e.clientX; clearTimeout(still); still = setTimeout(() => tilt(0), 140); };
    const leave = () => { ring.style.opacity = 0; glow.style.opacity = 0; };
    const down = e => { for (let i = 0; i < 2; i++) { const r = document.createElement('span'); r.className = 'ripple'; r.style.left = e.clientX + 'px'; r.style.top = e.clientY + 'px'; document.body.append(r);
        gsap.fromTo(r, { scale: .2, opacity: .7 }, { scale: 1, opacity: 0, duration: .75 + i * .3, delay: i * .09, ease: 'power2.out', onComplete: () => r.remove() }); }
      gsap.fromTo(ring, { scale: .6 }, { scale: 1, duration: .6, ease: 'elastic.out(1,.4)' }); };
    document.addEventListener('pointermove', move, { passive: true }); document.documentElement.addEventListener('pointerleave', leave); document.addEventListener('pointerdown', down, { passive: true });
    $$('.btn').forEach(b => { const tx = gsap.quickTo(b, 'x', { duration: .5, ease: 'elastic.out(1,.6)' }), ty = gsap.quickTo(b, 'y', { duration: .5, ease: 'elastic.out(1,.6)' }); b.addEventListener('pointermove', e => { const r = b.getBoundingClientRect(); tx((e.clientX - r.left - r.width / 2) * .12); ty((e.clientY - r.top - r.height / 2) * .2); }); b.addEventListener('pointerleave', () => { tx(0); ty(0); }); });
  });
  document.fonts?.ready.then(() => ScrollTrigger.refresh()); addEventListener('load', () => ScrollTrigger.refresh());
}
window.__lunatik = { play, stop, openViewer, closeViewer, get live() { return live; } };
}
