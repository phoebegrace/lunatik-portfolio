// Lunatik Marketing: the page that shows the sites. Each project holds a real, working copy of its site.
{
const $ = s => document.querySelector(s), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const wide = () => innerWidth > 900;

/* ---------- the work ---------- */
$('#ticker').innerHTML = SITES.map(s => `<li><a href="#p-${s.id}" style="--c:${s.dot}"><i></i>${s.name}</a></li>`).join('');
$('#work').innerHTML = '<h2 class="vh">The work</h2>' + SITES.map((s, i) => `<article class="proj${i % 2 ? ' flip' : ''}" id="p-${s.id}" style="--tint:${s.tint};--on:${s.on}">
  <div class="proj-in">
    <div class="info"><p class="kind">${s.kind}</p><h3>${s.name}</h3><p class="line">${s.line}</p>
      <ul class="feats">${s.feats.map(f => `<li>${f}</li>`).join('')}</ul>
      <div class="row"><button class="btn" data-open="${i}">Open full screen</button><a class="btn line" href="sites/${s.id}/index.html" target="_blank" rel="noopener">Open on its own</a></div></div>
    <div class="frame"><div class="chrome"><i></i><i></i><i></i><span>Concept site · ${s.name}</span>
        <div class="seg" role="group" aria-label="Screen size for ${s.name}"><button data-size="desk" aria-pressed="true">Desktop</button><button data-size="phone" aria-pressed="false">Phone</button></div></div>
      <div class="screen" data-i="${i}"><img src="shots/${s.id}.jpg" alt="${s.name} website" loading="lazy"><iframe title="${s.name}, live" loading="lazy"></iframe><button class="play" data-play="${i}">Play it live</button></div></div>
  </div></article>`).join('');
const screens = [...document.querySelectorAll('.screen')]; let live = -1, timer, due = -1;
// every live site gets a 1280 by 800 window (390 by 780 as a phone), scaled to fit its frame
const fit = () => screens.forEach(sc => { sc.style.setProperty('--k', sc.clientWidth / 1280); sc.style.setProperty('--kp', sc.clientHeight / 780); });
new ResizeObserver(fit).observe($('#work')); addEventListener('resize', fit); fit();
// a site is unloaded by swapping in a fresh frame, so stopping one never adds a step to the Back button
const fresh = f => { const n = f.cloneNode(false); n.removeAttribute('src'); f.replaceWith(n); return n; };
// a menu link pressed inside a live site moves that site without adding a step to the Back button (where the frame cannot be reached, it is left as it is)
const tame = f => { try { const w = f.contentWindow; w.document.addEventListener('click', e => { const a = e.target.closest && e.target.closest('a[href^="#"]'); if (!a || e.defaultPrevented || a.getAttribute('href').length < 2) return; e.preventDefault(); w.location.replace(a.href); }); } catch (err) {} };
// while a site is on its way its Play button says so and cannot be pressed again
const busy = (i, on) => { const b = screens[i].querySelector('.play'); b.textContent = on ? 'Loading…' : 'Play it live'; on ? b.setAttribute('aria-disabled', 'true') : b.removeAttribute('aria-disabled'); };
function play(i, hands) {                            // only one site runs at a time, to keep the page light
  if (live !== i) { stop(); const sc = screens[i], f = sc.querySelector('iframe'), b = sc.querySelector('.play'); busy(i, true); f.src = `sites/${SITES[i].id}/index.html`; live = i;
    f.onload = () => { tame(f); const had = document.activeElement === b; sc.classList.add('live'); busy(i, false); if (had) f.focus({ preventScroll: true }); }; }   // the button hides now, so keyboard focus moves into the site
  if (hands) screens[i].classList.add('hands');      // a site that started by itself leaves the wheel to the page until it is clicked
}
function stop() { clearTimeout(timer); due = -1; if (live < 0) return; const sc = screens[live]; sc.classList.remove('live', 'hands'); busy(live, false); fresh(sc.querySelector('iframe')); live = -1; }
$('#work').addEventListener('click', e => {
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
function openViewer(i) { stop(); back = document.activeElement; $('#vName').textContent = SITES[i].name; loaded(false); $('#vFrame').onload = () => { tame($('#vFrame')); loaded(true); }; $('#vFrame').src = `sites/${SITES[i].id}/index.html`; viewer.hidden = false; document.body.style.overflow = 'hidden'; behind(true); $('#vClose').focus(); }
function closeViewer() { viewer.hidden = true; loaded(true); fresh($('#vFrame')); document.body.style.overflow = ''; behind(false); back?.focus(); }
$('#vClose').onclick = closeViewer; addEventListener('keydown', e => { if (e.key === 'Escape' && !viewer.hidden) closeViewer(); });
viewer.querySelector('.seg').onclick = e => { const b = e.target.closest('[data-size]'); if (!b) return; [...b.parentElement.children].forEach(x => x.setAttribute('aria-pressed', x === b)); $('.vstage').classList.toggle('phone', b.dataset.size === 'phone'); };

/* ---------- what we build, how we work ---------- */
$('#craftGrid').innerHTML = [
  ['Things to play with', 'A tower you can enter, a burger you can stack, a rope you can drag. People stay on a site that answers back.'],
  ['Pictures made for you', 'Rooms, food and products rendered in 3D from code, or your own photographs, graded to match.'],
  ['The path to yes', 'Booking, ordering and inquiry flows that add up prices and write the message for your customer.'],
  ['Motion with manners', 'GSAP animation that guides the eye, runs smoothly on a phone and steps aside for people who prefer less.'],
].map(c => `<article><h3>${c[0]}</h3><p>${c[1]}</p></article>`).join('');
$('#steps').innerHTML = [
  ['Listen', 'One call. We ask what you sell, who buys it and what a great week looks like for you.'],
  ['Sketch', 'You get a working first screen within days, not a slideshow about one.'],
  ['Build', 'We write the whole site, test every button on a phone and a laptop, and fix what we find.'],
  ['Launch', 'Your domain, your logo and favicon, and a short guide so you can update it yourself.'],
].map(s => `<li><h3>${s[0]}</h3><p>${s[1]}</p></li>`).join('');

/* ---------- the brief ---------- */
const chips = (id, list, multi) => { const box = $(id); box.innerHTML = list.map((t, i) => `<button type="button" aria-pressed="${!multi && i === 0}">${t}</button>`).join('');
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (multi) b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); else [...box.children].forEach(x => x.setAttribute('aria-pressed', x === b)); letter(); }; };
chips('#kinds', ['Hotel or resort', 'Restaurant or café', 'Clinic', 'Shop or brand', 'Tourism or events', 'Something else']);
chips('#goals', ['Take bookings', 'Take orders', 'Show prices clearly', 'Tell our story', 'Collect inquiries', 'Work well on phones'], true);
chips('#likes', SITES.map(s => ({ hotel: 'The floor picker', antique: 'The interactive map', burgers: 'The burger builder', dental: 'The smile studio', atelier: 'The clothes line' }[s.id])), true);
const picked = id => [...$(id).querySelectorAll('[aria-pressed=true]')].map(b => b.textContent);
const join = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' and ' + a.at(-1) : a[0] || '';
function letter() {
  const biz = $('#f-biz').value.trim(), kind = picked('#kinds')[0], goals = picked('#goals'), likes = picked('#likes'), when = $('#f-when').value.toLowerCase();
  $('#letter').textContent = `Hello Lunatik Marketing,\n\n${biz ? `We are ${biz}, a` : 'We run a'} ${kind === 'Something else' ? 'business' : kind === 'Tourism or events' ? 'tourism or events business' : kind.toLowerCase()}${goals.length ? `, and we need a website that can ${join(goals.map(g => g[0].toLowerCase() + g.slice(1)))}` : ', and we need a new website'}.${likes.length ? ` From your portfolio we liked ${join(likes.map(l => l[0].toLowerCase() + l.slice(1)))}.` : ''} ${when === 'no rush' ? 'There is no rush.' : `We would like it ${when}.`}\n\nCan we talk?`;
}
$('#form').addEventListener('input', letter); $('#form').addEventListener('submit', e => e.preventDefault()); letter();
$('#copy').onclick = async () => { const b = $('#copy'); try { await navigator.clipboard.writeText($('#letter').textContent); b.textContent = 'Copied'; } catch (e) { const r = document.createRange(); r.selectNodeContents($('#letter')); getSelection().removeAllRanges(); getSelection().addRange(r); b.textContent = 'Selected, now copy it'; } setTimeout(() => b.textContent = 'Copy the brief', 2400); };

/* ---------- motion ---------- */
const top = $('#top'); addEventListener('scroll', () => top.classList.toggle('solid', scrollY > 40), { passive: true });
if (window.gsap && window.ScrollTrigger && !calm) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.from('.hero h1 span', { yPercent: 110, opacity: 0, duration: 1.1, ease: 'power4.out', stagger: .12, delay: .1 });
  gsap.from('.hero .eyebrow, .hero .lede, .hero .row, .ticker li', { y: 24, opacity: 0, duration: .8, ease: 'power3.out', stagger: .06, delay: .45 });
  gsap.fromTo('.moon i', { xPercent: 38 }, { xPercent: -78, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });   // the moon waxes as you scroll
  gsap.to('.moon', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
  document.querySelectorAll('.proj').forEach(p => {
    gsap.from(p.querySelector('.frame'), { scale: .86, y: 80, opacity: .4, ease: 'none', scrollTrigger: { trigger: p, start: 'top 92%', end: 'top 30%', scrub: .5 } });
    gsap.from(p.querySelectorAll('.info > *'), { y: 34, opacity: 0, duration: .8, ease: 'power3.out', stagger: .07, scrollTrigger: { trigger: p, start: 'top 65%', once: true } });
  });
  for (const [sel, trig] of [['.grid4 article', '#craftGrid'], ['.steps li', '#steps'], ['.builder > *', '.builder']])
    gsap.from(sel, { y: 36, opacity: 0, duration: .8, ease: 'power3.out', stagger: .08, scrollTrigger: { trigger: trig, start: 'top 82%', once: true } });
  gsap.utils.toArray('main h2').forEach(h => gsap.from(h, { y: 40, opacity: 0, duration: .9, ease: 'power3.out', scrollTrigger: { trigger: h, start: 'top 88%', once: true } }));
  addEventListener('load', () => ScrollTrigger.refresh());
}
window.__lunatik = { play, stop, openViewer, closeViewer, get live() { return live; } };
}
