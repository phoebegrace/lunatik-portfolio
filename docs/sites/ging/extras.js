(() => {
  const { $, $$, calm } = window.Ging, box = $('.extras'), cv = $('#fib'), help = $('#x-help'); let mode = 'cup', first = true, level = 2, drag = false;
  const cups = [], marks = [], KN = [[.64, .56, .6, .44], [.87, .44, .28, .56], [.34, .7, .74, .66]].map(m => ({ m, x: 0, y: 0, r: 150, t: 0, v: 0, soft: 0 })), pad = { x: 0, y: 0, tx: 0, ty: 0 };
  const put = (x, y) => { const S = F.W < 821; if (cups.filter(c => c.want).length >= 5) lift(cups.find(c => c.want)); if (cups.length >= 5) { const i = cups.findIndex(c => !c.want); if (i >= 0) cups.splice(i, 1); } cups.push({ x, y, r: (S ? 52 : 78) * (.9 + Math.random() * .25), k: 0, v: 0, want: 1 }); if (navigator.vibrate && navigator.userActivation?.hasBeenActive) navigator.vibrate(14); };
  const lift = c => { if (!c || !c.want) return; c.want = 0; marks.unshift({ x: c.x, y: c.y, r: c.r, k: .95 }); marks.length = Math.min(8, marks.length); };
  const step = (f, dt) => {
    cups.forEach(c => { c.v += ((c.want - c.k) * 80 - c.v * 7.5) * dt; c.k = Math.max(0, c.k + c.v * dt); if (calm) c.k = c.want; }); for (let i = cups.length; i--;) if (!cups[i].want && cups[i].k < .02) cups.splice(i, 1);
    marks.forEach(m => { m.k *= Math.exp(-dt * (mode === 'pad' ? 3 : .11)); }); const B = f.pad, on = mode === 'pad' ? level / 3 : 0, e = 1 - Math.exp(-dt * 8); pad.x += (pad.tx - pad.x) * e; pad.y += (pad.ty - pad.y) * e; B.x = pad.x; B.y = pad.y; B.k += (on - B.k) * (1 - Math.exp(-dt * 2.2));
    KN.forEach(k => { const near = Math.exp(-(((k.x - B.x) / (B.w + 60)) ** 2) - (((k.y - B.y) / (B.h + 70)) ** 2)) * B.k; if (mode === 'pad') k.soft = Math.min(1, k.soft + near * dt * .8); const goal = mode === 'pad' ? .9 - k.soft * .9 : .0; k.v += ((goal - k.t) * 20 - k.v * 5) * dt; k.t += k.v * dt; });
  };
  const F = Fibre(cv, { gap: f => f.W < 821 ? 30 : 46, step, layout: f => { const S = f.W < 821; KN.forEach(k => { k.x = f.W * k.m[S ? 2 : 0]; k.y = f.H * k.m[S ? 3 : 1]; k.r = S ? 90 : 150; }); f.knots = KN; f.cups = cups; f.marks = marks; f.pad.w = S ? 92 : 190; f.pad.h = S ? 62 : 118; if (!pad.x) { pad.x = pad.tx = KN[0].x; pad.y = pad.ty = KN[0].y; } } });
  if (!F) { $('.tools').hidden = true; help.textContent = 'Ventosa and a heat pad, if you want them.'; return; }
  const spots = () => F.W < 821 ? [[.66, .5], [.3, .54], [.72, .67], [.36, .7], [.5, .6]] : [[.87, .33], [.7, .56], [.88, .68], [.53, .7], [.72, .82]]; let si = 0;
  const add = () => { const [x, y] = spots()[si++ % 5]; put(x * F.W, y * F.H); };
  setTimeout(() => { add(); setTimeout(add, calm ? 0 : 320); setTimeout(add, calm ? 0 : 640); }, 700);
  const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  let sx, sy; cv.addEventListener('pointerdown', e => { [sx, sy] = at(e); if (mode === 'pad') { drag = true; pad.tx = sx; pad.ty = sy; } });
  cv.addEventListener('pointermove', e => { if (mode === 'pad' && (drag || e.pointerType === 'mouse')) { [pad.tx, pad.ty] = at(e); } }, { passive: true });
  addEventListener('pointerup', () => { drag = false; });
  cv.addEventListener('click', e => { if (mode !== 'cup') return; const [x, y] = at(e); const c = cups.find(c => c.want && Math.hypot(c.x - x, c.y - y) < c.r); c ? lift(c) : put(x, y); });
  $('#add').onclick = add; $('#lift').onclick = () => cups.slice().forEach(lift);
  const heat = $('#heat'), names = ['Off', 'Low', 'Medium', 'High']; heat.oninput = () => { level = +heat.value; $('#heat-o').textContent = names[level]; };
  $$('.seg button').forEach(b => b.onclick = () => { mode = b.dataset.m; $$('.seg button').forEach(x => x.setAttribute('aria-pressed', x === b)); $('.t-cup').hidden = mode !== 'cup'; $('.t-pad').hidden = mode !== 'pad'; box.classList.toggle('pad', mode === 'pad'); if (mode === 'pad') { cups.slice().forEach(lift); KN.forEach(k => { k.soft = 0; }); pad.tx = KN[0].x; pad.ty = KN[0].y; } help.textContent = mode === 'cup' ? 'Tap anywhere to put a cup. Tap the cup to take it off.' : 'Move the warmth over a knot and wait. It melts.'; });
})();
