(() => {
  const { $, $$, calm } = window.Ging, hero = $('.hero'), mega = $('.mega'), cv = $('#word');
  // The word is made of muscle fibre. It arrives wrung up, lets go, and gives way under your hand.
  let F = null, t0 = 0, pv = 0, over = false, touched = false, demo = calm ? 1 : 0; const to = { x: 0, y: 0 }, was = { x: 0, y: 0 };
  const start = () => {
    F = Fibre(cv, {
      gap: f => Math.max(9, f.W * .02), ry: 1.1, em: () => parseFloat(getComputedStyle(mega).fontSize),
      word: (c, f) => { const o = cv.getBoundingClientRect(), s = getComputedStyle(mega), base = $('em', mega).getBoundingClientRect().bottom - o.top; c.font = `800 ${s.fontSize} Onest`; c.textBaseline = 'alphabetic'; $$('i', mega).forEach(i => c.fillText(i.textContent, i.getBoundingClientRect().left - o.left, base)); },
      layout: f => { const w = f.W, h = f.H, y = h * .5; f.press.r = w * (w < 700 ? .17 : .085); const T = f.knots.map(k => k.t); f.knots = [[.13, .26], [.38, -.3], [.63, .28], [.86, -.26]].map(([x, k], i) => ({ x: w * x, y: y * (i % 2 ? .92 : 1.1), r: w * .105, a: k, t: T[i] ?? (calm ? 0 : k), v: 0, d: .35 + i * .12 })); },
      step: (f, dt, real) => {
        t0 += real; if (!calm) { f.go = Math.min(2, t0 * 1.55); let n = Math.ceil(real / .02), h = real / n; while (n--) { pv += ((1 + Math.sin(t0 * .9) * .1 - f.puff) * 38 - pv * 4.6) * h; f.puff = Math.max(0, f.puff + pv * h); } } const P = f.press;
        f.knots.forEach(k => { if (t0 > k.d) for (let n = Math.ceil(real / .02), h = real / n; n--;) { k.v += (-k.t * 22 - k.v * 3.6) * h; k.t += k.v * h; } });
        let on = over; if (!demo && !touched && t0 > 2.6) { const u = (t0 - 2.6) / 2.4; if (u >= 1) demo = 1; else { on = true; to.x = f.W * (.06 + u * .88); to.y = f.H * (.5 + .1 * Math.sin(u * 9)); if (u < .05) { P.x = to.x; P.y = to.y; } } }
        const e = 1 - Math.exp(-dt * 9), vx = to.x - P.x, vy = to.y - P.y; P.x += vx * e; P.y += vy * e; P.k += ((on ? 1 : 0) - P.k) * (1 - Math.exp(-dt * (on ? 6 : 3)));
        const lim = P.r * .3, c = v => Math.max(-lim, Math.min(lim, v)); P.dx += (c(vx * .55) - P.dx) * e; P.dy += (c(vy * .55) - P.dy) * e;
      }, onFail: () => hero.classList.remove('gl')
    });
    if (!F) return; if (!calm) { F.puff = .2; F.go = 0; } hero.classList.add('gl'); window.__fibre = F;
    const at = e => { const r = cv.getBoundingClientRect(); to.x = e.clientX - r.left; to.y = e.clientY - r.top; return to.y > -20 && to.y < r.height; };
    hero.addEventListener('pointermove', e => { const was = over; over = at(e); if (over) { touched = true; if (!was) { F.press.x = to.x; F.press.y = to.y; } } }, { passive: true });
    hero.addEventListener('pointerdown', e => { over = at(e); if (over) { touched = true; if (e.pointerType !== 'mouse') { F.press.x = to.x; F.press.y = to.y; } } }, { passive: true });
    ['pointerleave', 'pointercancel'].forEach(n => hero.addEventListener(n, () => { over = false; })); addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') over = false; });
  };
  document.fonts.load('800 200px Onest', 'Massage').then(start, start);

  // The visit: morning, evening, through the door, into the room. All of it follows the scroll.
  const trip = $('#trip'), cam = $('.cam', trip), night = $('.night', trip), room = $('.room', trip), rimg = $('img', room), caps = $$('.caps li', trip);
  const cl = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v)), sm = (v, a, b) => { v = cl((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const go = p => {
    const W = trip.clientWidth, H = $('.stage', trip).clientHeight, s = Math.max(W / 1800, H / 1013), pos = W < 821 ? .57 : .5, ox = (W - 1800 * s) * pos, oy = (H - 1013 * s) * .5;
    const x = ox + 1800 * s * .5635, y = oy + 1013 * s * .55, z = sm(p, .34, .74), a = sm(p, .6, .9), k = 1 + z * z * 5.2, dw = 38 * s * k, dh = 145 * s * k, my = y + 30 * s * k * .1;
    cam.style.transformOrigin = `${x}px ${y}px`; cam.style.transform = `scale(${k})`; night.style.opacity = 1 - sm(p, .08, .38);
    const l = (x - dw) * (1 - a), r = (W - x - dw) * (1 - a), t = (my - dh * .95) * (1 - a), b = (H - my - dh * .95) * (1 - a), R = (dw * 1.3) * (1 - a) + a * 0;
    room.style.visibility = p > .5 ? 'visible' : 'hidden'; room.style.opacity = sm(p, .52, .62); room.style.clipPath = `inset(${Math.max(0, t)}px ${Math.max(0, r)}px ${Math.max(0, b)}px ${Math.max(0, l)}px round ${R}px ${R}px 0 0)`; rimg.style.transform = `scale(${1.35 - .35 * sm(p, .55, 1)})`;
    const i = p < .2 ? 0 : p < .74 ? 1 : 2; caps.forEach((c, j) => c.classList.toggle('on', j === i));
  };
  if (window.gsap) {
    gsap.registerPlugin(ScrollTrigger); gsap.ticker.lagSmoothing(0); let p = 0; ScrollTrigger.create({ trigger: trip, start: 'top top', end: 'bottom bottom', scrub: calm ? true : 1.1, onUpdate: s => { p = s.progress; go(p); }, onRefresh: s => { p = s.progress; go(p); } });
    if (!calm) {
      const tl = gsap.timeline({ defaults: { ease: 'power3.out' } }).from('.me', { yPercent: 9, autoAlpha: 0, duration: 1.2 }, .1).from('.rest,.hero-b', { y: 24, autoAlpha: 0, duration: 1.2, ease: 'power3.out', stagger: .1 }, .45);
      if (scrollY > 200) tl.progress(1);
      gsap.fromTo([cv, mega], { yPercent: 0 }, { yPercent: 30, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.to('.me', { yPercent: 5, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } }); gsap.to('.hero-b,.rest', { yPercent: -28, ease: 'none', scrollTrigger: { trigger: hero, start: 'top top', end: 'bottom top', scrub: true } });
      gsap.fromTo('.num', { xPercent: 12 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: 'footer', start: 'top bottom', end: 'bottom bottom', scrub: true } });
    }
  } else go(0);
})();
