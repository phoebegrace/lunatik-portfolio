// Puts the choices into one message the visitor can text or read out on the phone.
(() => {
  const { G, $, $$, tel, ph, hr } = window.Ging, f = $('#f'), D = $('#d'), T = $('#t'), Q = new URLSearchParams(location.search);
  const m = $$('input[name=s]').find(i => i.value === Q.get('m')); if (m) m.checked = true;
  (Q.get('x') || '').split(',').forEach(v => { const i = $$('input[name=x]').find(i => i.value === v); if (i) i.checked = true; });
  const { h, d } = ph(), first = h + 1 < G.close ? 0 : 1, fmt = (x, o) => x.toLocaleDateString('en-US', { timeZone: 'UTC', ...o });
  for (let i = first; i < first + 14; i++) { const x = new Date(+d + i * 864e5), day = fmt(x, { weekday: 'long', month: 'long', day: 'numeric' }), o = new Option(i === 0 ? 'Today' : i === 1 ? 'Tomorrow' : day, i); o.dataset.say = i === 0 ? 'today' : i === 1 ? 'tomorrow' : 'on ' + day; D.add(o); }
  const say = () => {
    const min = D.value === '0' ? Math.max(G.open, ph().h + 1) : G.open; [...T.options].forEach(o => { o.disabled = o.hidden = +o.value < min; }); if (+T.value < min) T.value = min;
    const x = $$('input[name=x]:checked').map(i => i.value), s = $('input[name=s]:checked').dataset.say;
    const msg = `Hi Ging, I want to book ${s}${x.length ? ', with ' + x.join(' and ') : ''}, ${D.selectedOptions[0].dataset.say} at ${hr(+T.value)}. I am ${f.elements.w.value}. Are you free, and how much is it?`;
    $('#say').textContent = msg; $('#sms').href = `sms:${tel}${/iP(hone|ad|od)/.test(navigator.userAgent) ? '&' : '?'}body=${encodeURIComponent(msg)}`;
  };
  say(); f.addEventListener('input', say); f.addEventListener('submit', e => e.preventDefault());
})();
