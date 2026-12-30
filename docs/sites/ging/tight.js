(() => {
  const { G, $, calm } = window.Ging, box = $('#tight');
  const K = [['Neck', .64, .4, .66, .33], ['Shoulders', .86, .58, .28, .45], ['Lower back', .24, .66, .7, .57], ['Feet', .5, .79, .32, .7]].map(([name, x, y, mx, my]) => ({ name, d: [x, y], m: [mx, my], x: 0, y: 0, r: 150, t: 1.1, v: 0, p: 0, min: 0, hold: false, done: false }));
  K.forEach(k => {
    const b = k.b = document.createElement('button'); b.type = 'button'; b.className = 'k'; b.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="46" pathLength="1"/></svg><span></span>'; b.lastChild.textContent = k.name; b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-describedby', 'k-help'); $('#kb').append(b); k.ring = $('circle', b);
    const down = () => { if (k.done) return; k.hold = true; k.min = Math.min(1, k.p + .34); b.classList.add('on'); if (navigator.vibrate) navigator.vibrate(12); }, up = () => { k.hold = false; b.classList.remove('on'); };
    b.addEventListener('pointerdown', e => { if (e.button === 0) { down(); try { b.setPointerCapture(e.pointerId); } catch (_) {} } }); ['pointerup', 'pointercancel', 'lostpointercapture', 'blur'].forEach(n => b.addEventListener(n, up)); b.addEventListener('contextmenu', e => e.preventDefault());
    b.addEventListener('click', e => { if (e.detail === 0 && !k.done) k.min = 1; }); // keyboard and screen readers
  });
  const result = () => {
    const d = K.filter(k => k.done).map(k => k.name), r = $('#kr'); r.hidden = !d.length; box.classList.toggle('has', !!d.length); if (!d.length) return;
    const id = d.length > 2 ? 'swedish' : d.length === 1 && d[0] === 'Feet' ? 'foot' : d.includes('Feet') ? 'swedish' : 'back', s = G.services.find(s => s.id === id) || G.services[0];
    $('#kr-t').textContent = `${d.length > 3 ? 'All loose.' : 'Feels better.'} Ask Ging for: ${s.name}`; $('#kr-go').href = 'book.html?m=' + s.id;
  };
  const step = (f, dt, real) => {
    let hold = null;
    K.forEach(k => {
      if (!k.done) { if (k.hold) k.p += real / 1.3; else if (k.p < k.min) k.p = Math.min(k.min, k.p + real * 1.1); if (calm && k.min) k.p = 1; k.ring.style.strokeDashoffset = 1 - Math.min(1, k.p); if (k.hold) hold = k;
        if (k.p >= 1) { k.done = true; k.hold = false; k.b.classList.remove('on'); k.b.classList.add('done'); k.b.setAttribute('aria-pressed', 'true'); if (navigator.vibrate) navigator.vibrate([18, 40, 30]); result(); } }
      const goal = k.done ? 0 : 1.1 - k.p * .75; if (calm) { k.t = goal; return; } k.v += ((goal - k.t) * (k.done ? 46 : 90) - k.v * (k.done ? 4.2 : 14)) * dt; k.t += k.v * dt;
    });
    const P = f.press; if (hold) { P.x = hold.x; P.y = hold.y; } P.k += ((hold ? 1 : 0) - P.k) * (1 - Math.exp(-dt * 8));
  };
  const place = f => { const S = f.W < 821; f.press.r = S ? 110 : 190; K.forEach(k => { const [x, y] = S ? k.m : k.d; k.x = x * f.W; k.y = y * f.H; k.r = S ? 92 : Math.min(190, f.W * .115); k.b.style.left = k.x + 'px'; k.b.style.top = k.y + 'px'; }); f.knots = K; };
  const F = Fibre($('#fib'), { gap: f => f.W < 821 ? 19 : 25, layout: place, step });
  if (!F) { const f = { W: box.clientWidth, H: box.clientHeight, press: {} }; place(f); setInterval(() => step(f, .05, .05), 50); } // still works without graphics
  $('#kr-x').onclick = () => { K.forEach(k => { k.done = false; k.p = k.min = 0; k.b.classList.remove('done'); k.b.setAttribute('aria-pressed', 'false'); }); result(); K[0].b.focus({ preventScroll: true }); };
})();
