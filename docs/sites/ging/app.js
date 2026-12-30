(() => {
  const G = window.GING, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tel = '+63' + G.phone.slice(1), nice = G.phone.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3');
  $$('[data-call]').forEach(a => { a.href = 'tel:' + tel; });
  $('.num').textContent = nice; $('.bar .call span').textContent = nice;

  // time in the Philippines, wherever the visitor is
  const ph = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }).formatToParts(new Date()).map(x => [x.type, +x.value])); return { h: p.hour % 24, d: new Date(Date.UTC(p.year, p.month - 1, p.day)) }; };
  const hr = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm');
  const now = () => { const { h } = ph(), on = h >= G.open && h < G.close, n = $('#now'); n.classList.toggle('on', on); n.textContent = on ? `Taking calls now, until ${hr(G.close)}` : `Calls open again at ${hr(G.open)}`; };
  now(); setInterval(now, 60000);

  // massages
  const list = $('#list'), pics = $('#pics');
  G.services.forEach((s, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'it'; b.setAttribute('aria-pressed', i === 0);
    const t = document.createElement('b'); t.textContent = s.name;
    const m = document.createElement('span'); m.className = 'more'; const w = document.createElement('span'), a = document.createElement('i'), p = document.createElement('em');
    a.textContent = s.text; p.textContent = s.price || 'Ask Ging for the price when you call'; w.append(a, p); m.append(w); b.append(t, m); list.append(b);
    const im = new Image(); im.src = `img/${s.img}.webp`; im.alt = s.alt; if (!i) im.className = 'on'; pics.append(im);
    b.onclick = () => { $$('.it').forEach((x, j) => x.setAttribute('aria-pressed', j === i)); $$('img', pics).forEach((x, j) => x.classList.toggle('on', j === i)); const r = $$('input[name=s]')[i]; r.checked = true; say(); };
    const l = document.createElement('label'); l.innerHTML = '<input type="radio" name="s"><span></span>'; l.firstChild.value = s.name; l.firstChild.checked = !i; l.lastChild.textContent = s.name; $('#c-s').append(l);
  });

  // day and time
  const f = $('#f'), D = $('#d'), T = $('#t');
  const days = () => { const { h, d } = ph(), first = h + 1 < G.close ? 0 : 1; for (let i = first; i < first + 7; i++) { const x = new Date(+d + i * 864e5), o = new Option(i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : x.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'short', day: 'numeric' }), i); D.add(o); } };
  const times = () => { const keep = T.value, from = D.value === '0' ? Math.max(G.open, ph().h + 1) : G.open; T.length = 0; for (let h = from; h < G.close; h++) T.add(new Option(hr(h), h)); if ([...T.options].some(o => o.value === keep)) T.value = keep; };
  const say = () => {
    const v = n => f.elements[n].value, x = $$('input[name=x]:checked', f).map(i => i.value), day = D.selectedOptions[0].text;
    const s = v('s'), where = v('w') === 'nearby' ? 'near San Jose or Hamtic' : `in ${v('w')}`;
    const msg = `Hi Ging, I want to book a ${s === 'Hilot' ? 'hilot' : s.toLowerCase().replace('swedish', 'Swedish')}${/massage|Hilot/.test(s) ? '' : ' massage'}${x.length ? ', with ' + x.join(' and ') : ''}, ${/oday|omorrow/.test(day) ? day.toLowerCase() : 'on ' + day} at ${T.selectedOptions[0].text}. I am ${where}. Are you free, and how much is it?`;
    $('#say').textContent = msg; $('#sms').href = `sms:${tel}${/iP(hone|ad|od)/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(msg)}`;
  };
  days(); times(); say(); f.addEventListener('change', e => { if (e.target === D) times(); say(); }); f.addEventListener('submit', e => e.preventDefault());

  // phone call bar: after the first screen, and not on top of the form's own buttons
  const seen = new Set(), dock = $('#dock'); new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); dock.classList.toggle('on', !seen.size); }).observe($('.hero .big'));
  const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); dock.classList.toggle('on', !seen.size && !$('.hero .big').matches(':hover') && scrollY > 200); }); [$('#f'), $('footer')].forEach(e => io.observe(e));

  if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.timeline({ defaults: { ease: 'power3.out' } }).from('.sun', { scale: .2, duration: 1.3, ease: 'expo.out' }).from('.me', { yPercent: 14, opacity: 0, duration: 1 }, .15).from('h1 span', { y: 44, opacity: 0, duration: .8, stagger: .09 }, .1).from('.tag', { y: 24, opacity: 0, duration: .6 }, .7);
    gsap.to('.sun', { yPercent: -16, ease: 'none', scrollTrigger: { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true } });
    $$('.fx img,.how img').forEach(i => gsap.fromTo(i, { scale: 1.12 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: i.parentNode, start: 'top bottom', end: 'center center', scrub: true } }));
    gsap.from('.who>img', { yPercent: 18, ease: 'none', scrollTrigger: { trigger: '.who', start: 'top 85%', end: 'center center', scrub: true } });
    gsap.from('ol li', { x: 36, opacity: 0, duration: .7, stagger: .14, ease: 'power3.out', scrollTrigger: { trigger: 'ol', start: 'top 82%' } });
  }
})();
