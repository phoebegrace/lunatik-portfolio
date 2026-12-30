(() => {
  const { G, $, $$, tel, ph, hr, calm } = window.Ging, f = $('#f'), T = $('#t'), Q = new URLSearchParams(location.search);
  G.services.forEach((s, i) => { const l = document.createElement('label'); l.innerHTML = '<input type="radio" name="s"><span></span>'; l.firstChild.value = s.name; l.firstChild.checked = Q.get('m') ? s.id === Q.get('m') : !i; l.lastChild.textContent = s.name; $('#c-s').append(l); });
  if (!$('input[name=s]:checked')) $('input[name=s]').checked = true; (Q.get('x') || '').split(',').forEach(v => { const i = $$('input[name=x]').find(i => i.value === v); if (i) i.checked = true; });
  const { h, d } = ph(), first = h + 1 < G.close ? 0 : 1; for (let i = first; i < first + 7; i++) { const x = new Date(+d + i * 864e5), n = i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : x.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'short', month: 'short', day: 'numeric' }), l = document.createElement('label'); l.innerHTML = '<input type="radio" name="d"><span></span>'; l.firstChild.value = i; l.firstChild.dataset.say = i < 2 ? n.toLowerCase() : 'on ' + x.toLocaleDateString('en-US', { timeZone: 'UTC', weekday: 'long', month: 'long', day: 'numeric' }); l.firstChild.checked = i === first; l.lastChild.textContent = n; $('#d').append(l); }
  T.min = G.open; T.max = G.close - 1; let cur = 0, vel = 0, raf = 0, last = 0;
  const arc = $('#arc'), sun = $('#sun'), night = $('#night'), cl = v => Math.max(0, Math.min(1, v));
  const paint = v => { const u = (v - G.open) / (G.close - 1 - G.open), x = u, y = (1 - u) * (1 - u) * 290 + 2 * u * (1 - u) * -230 + u * u * 290; sun.style.left = x * 100 + '%'; sun.style.top = y / 3 + '%'; const n = cl((v - 16) / 2.6); night.style.opacity = n; night.style.filter = v > 18.6 ? `brightness(${1 - (v - 18.6) * .13})` : ''; sun.style.setProperty('--n', n); };
  const move = t => { const dt = Math.min(.05, (t - last) / 1000 || .016); last = t; if (calm) cur = +T.value; else { vel += ((+T.value - cur) * 60 - vel * 9) * dt; cur += vel * dt; } if (Math.abs(+T.value - cur) < .003 && Math.abs(vel) < .02) { cur = +T.value; vel = 0; } paint(cur); raf = cur === +T.value ? 0 : requestAnimationFrame(move); };
  const say = () => {
    const v = n => f.elements[n].value, day = $('input[name=d]:checked'), min = day.value === '0' ? Math.max(G.open, ph().h + 1) : G.open; if (+T.value < min) T.value = min;
    const t = hr(+T.value), x = $$('input[name=x]:checked', f).map(i => i.value), s = v('s'), where = v('w') === 'nearby' ? 'near San Jose or Hamtic' : `in ${v('w')}`; $('#to').textContent = t; T.setAttribute('aria-valuetext', t);
    const msg = `Hi Ging, I want to book a ${s === 'Hilot' ? 'hilot' : s.toLowerCase().replace('swedish', 'Swedish')}${/massage|Hilot/.test(s) ? '' : ' massage'}${x.length ? ', with ' + x.join(' and ') : ''}, ${day.dataset.say} at ${t}. I am ${where}. Are you free, and how much is it?`;
    $('#say').textContent = msg; $('#sms').href = `sms:${tel}${/iP(hone|ad|od)/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(msg)}`; if (!raf) { last = performance.now(); raf = requestAnimationFrame(move); }
  };
  const sms = $('#sms span'); $('#sms').addEventListener('click', () => { sms.textContent = 'Opening your messages'; setTimeout(() => { sms.textContent = 'Text it instead'; }, 2600); });
  T.value = 9; cur = calm ? 9 : 14; say(); f.addEventListener('input', say); T.addEventListener('input', say); f.addEventListener('submit', e => e.preventDefault());
})();
