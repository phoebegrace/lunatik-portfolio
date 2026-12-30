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
    b.onclick = () => { $$('.it').forEach((x, j) => x.setAttribute('aria-pressed', j === i)); $$('img', pics).forEach((x, j) => { x.classList.toggle('was', x.classList.contains('on') && j !== i); x.classList.toggle('on', j === i); }); const r = $$('input[name=s]')[i]; r.checked = true; say(); };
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
  const seen = new Set(), dock = $('#dock'), show = () => dock.classList.toggle('on', !seen.size && scrollY > 200);
  const io = new IntersectionObserver(es => { es.forEach(e => e.isIntersecting ? seen.add(e.target) : seen.delete(e.target)); show(); });
  [$('.hero .big'), $('#tight'), $('#f'), $('footer')].forEach(e => io.observe(e)); addEventListener('scroll', show, { passive: true });

  // Knots: thick fibres pulled tight in four places. Holding one lets it go.
  (() => {
    const box = $('#tight'), cv = $('#fib'), c = cv.getContext('2d'), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const K = [['Neck', .56, .3, .63, .31], ['Shoulders', .83, .42, .27, .44], ['Lower back', .3, .66, .7, .57], ['Feet', .66, .78, .3, .69]].map(([name, x, y, mx, my]) => ({ name, d: [x, y], m: [mx, my], t: 1, v: 0, p: 0, hold: false, done: false, min: 0 }));
    let W, H, S, on = false, last = 0, time = 0, raf = 0;
    K.forEach(k => {
      const b = k.b = document.createElement('button'); b.type = 'button'; b.className = 'k'; b.innerHTML = '<span></span>'; b.firstChild.textContent = k.name; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-describedby', 'k-help'); $('#kb').append(b);
      const down = () => { if (k.done) return; k.hold = true; k.min = Math.min(1, k.p + .34); b.classList.add('on'); if (navigator.vibrate) navigator.vibrate(12); }, up = () => { k.hold = false; b.classList.remove('on'); };
      b.addEventListener('pointerdown', e => { if (e.button === 0) { down(); try { b.setPointerCapture(e.pointerId); } catch (_) {} } }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, up)); b.addEventListener('contextmenu', e => e.preventDefault());
      b.addEventListener('click', e => { if (e.detail === 0 && !k.done) k.min = 1; }); // keyboard and screen readers
    });
    const size = () => { const r = box.getBoundingClientRect(), q = Math.min(devicePixelRatio || 1, 1.75); W = r.width; H = r.height; S = W < 821; cv.width = W * q; cv.height = H * q; c.setTransform(q, 0, 0, q, 0, 0); K.forEach(k => { [k.x, k.y] = S ? k.m : k.d; k.x *= W; k.y *= H; k.b.style.left = k.x + 'px'; k.b.style.top = k.y + 'px'; }); draw(); };
    const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
    const draw = () => {
      const gap = S ? 21 : 25, rx = S ? 92 : 170, ry = S ? 88 : 128, n = Math.ceil(H / gap) + 2, step = S ? 9 : 12; c.clearRect(0, 0, W, H); c.lineCap = 'round'; c.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const y0 = (i - .5) * gap, base = i % 3 === 0 ? [48, 110, 130] : i % 3 === 1 ? [36, 90, 108] : [28, 74, 91], g = c.createLinearGradient(0, 0, W, 0);
        for (let q = 0; q <= 36; q++) { const px = q / 36 * W; let h = 0; for (const k of K) h += Math.max(0, k.t) * Math.exp(-(((px - k.x) / (rx * .8)) ** 2) - (((y0 - k.y) / ry) ** 2)); g.addColorStop(q / 36, `rgb(${mix(base, i % 2 ? [226, 84, 52] : [244, 128, 66], Math.min(1, h)).map(Math.round)})`); }
        c.strokeStyle = g; c.beginPath(); let lw = gap * .74;
        for (let x = -20; x <= W + 20; x += step) {
          let y = y0 + Math.sin(x * .0042 + i * .32 + time * .7) * 7 + Math.sin(x * .011 - i * .2 + time * .45) * 2.5;
          for (const k of K) { const dx = x - k.x, dy = y0 - k.y, w = Math.exp(-((dx / rx) ** 2)), s = Math.exp(-((dy / ry) ** 2)), pull = w * s; y -= dy * pull * k.t * .9; y += Math.sin(dx * .034 + i * 2.2) * pull * k.t * 13; if (k.hold) y += (dy >= 0 ? 1 : -1) * w * w * s * 9; }
          x < 0 ? c.moveTo(x, y) : c.lineTo(x, y);
        }
        c.lineWidth = lw; c.stroke();
      }
    };
    const result = () => {
      const d = K.filter(k => k.done).map(k => k.name), r = $('#kr'); r.hidden = !d.length; if (!d.length) return;
      const id = d.length > 2 ? 'swedish' : d.length === 1 && d[0] === 'Feet' ? 'foot' : d.includes('Feet') ? 'swedish' : 'back', i = Math.max(0, G.services.findIndex(s => s.id === id));
      $('#kr-t').textContent = `${d.length > 3 ? 'All loose.' : 'Feels better.'} Ask Ging for: ${G.services[i].name}`; $('#kr-go').onclick = () => $$('.it')[i].click();
    };
    const tick = t => {
      raf = 0; const real = Math.min(.25, (t - last) / 1000 || .016), dt = Math.min(.04, real); last = t; if (!calm) time += dt;
      K.forEach(k => {
        if (!k.done) { if (k.hold) k.p += real / 1.15; else if (k.p < k.min) k.p = Math.min(k.min, k.p + dt * 1.2); if (calm && k.min) k.p = 1;
          if (k.p >= 1) { k.done = true; k.hold = false; k.b.classList.remove('on'); k.b.classList.add('done'); k.b.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate([18, 40, 30]); result(); } }
        const goal = k.done ? 0 : 1 - k.p * .62; if (calm) { k.t = goal; return; } k.v += ((goal - k.t) * (k.done ? 62 : 120) - k.v * (k.done ? 5.2 : 16)) * dt; k.t += k.v * dt;
      });
      draw(); if (on) raf = requestAnimationFrame(tick);
    };
    $('#kr-x').onclick = () => { K.forEach(k => { k.done = false; k.p = k.min = 0; k.b.classList.remove('done'); k.b.setAttribute('aria-pressed', 'false'); }); result(); K[0].b.focus({ preventScroll: true }); };
    new ResizeObserver(size).observe(box); size();
    new IntersectionObserver(([e]) => { on = e.isIntersecting; if (on && !raf) { last = performance.now(); raf = requestAnimationFrame(tick); } }).observe(box);
  })();

  if (window.gsap && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.timeline({ defaults: { ease: 'expo.out' } }).from('.mega i', { yPercent: 118, duration: 1.15, stagger: .055 }).from('.me', { yPercent: 22, autoAlpha: 0, duration: 1.2 }, .25).from('.rest,.hero-b', { y: 34, autoAlpha: 0, duration: .9, stagger: .1 }, .65);
    const out = { trigger: '.hero', start: 'top top', end: 'bottom top', scrub: true };
    gsap.fromTo('.mega', { yPercent: 0 }, { yPercent: 34, ease: 'none', scrollTrigger: out });
    $$('.fx img,.frame img').forEach(i => gsap.fromTo(i, { scale: 1.14 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: i.parentNode, start: 'top bottom', end: 'center center', scrub: true } }));
    gsap.fromTo('.who>img', { yPercent: 22 }, { yPercent: 0, ease: 'none', scrollTrigger: { trigger: '.who', start: 'top 90%', end: 'center center', scrub: true } });
    gsap.fromTo('.num', { xPercent: 12 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
  }
})();
