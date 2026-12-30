// Shared by every page: phone number, menu, page change, opening hours.
(() => {
  const G = window.GING, $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const tel = '+63' + G.phone.slice(1), nice = G.phone.replace(/(\d{4})(\d{3})(\d{4})/, '$1 $2 $3');
  $$('[data-call]').forEach(a => { a.href = 'tel:' + tel; }); $('.num').textContent = nice; $('.bar .call span').textContent = nice;
  const ph = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'Asia/Manila', hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric' }).formatToParts(new Date()).map(x => [x.type, +x.value])); return { h: p.hour % 24, d: new Date(Date.UTC(p.year, p.month - 1, p.day)) }; };
  const hr = h => (h % 12 || 12) + (h < 12 ? ' am' : ' pm'), n = $('#now');
  if (n) { const now = () => { const { h } = ph(), on = h >= G.open && h < G.close; n.classList.toggle('on', on); n.textContent = on ? `Taking calls now, until ${hr(G.close)}` : `Calls open again at ${hr(G.open)}`; }; now(); setInterval(now, 60000); }
  // the next page opens from the place that was tapped
  addEventListener('click', e => { const a = e.target.closest('a[href*=".html"]'); if (a) try { const r = a.getBoundingClientRect(), x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2; sessionStorage.gingTap = JSON.stringify([x / innerWidth * 100, y / innerHeight * 100]); } catch (_) {} }, true);
  const b = $('.burger'), m = $('#menu'), set = on => { b.setAttribute('aria-expanded', on); m.inert = !on; document.documentElement.classList.toggle('menu-on', on); };
  b.onclick = () => set(m.inert); addEventListener('keydown', e => { if (e.key === 'Escape' && !m.inert) { set(false); b.focus(); } }); matchMedia('(min-width:1001px)').addEventListener('change', () => set(false)); addEventListener('pageshow', e => { if (e.persisted) set(false); });
  window.Ging = { G, $, $$, tel, ph, hr, calm: matchMedia('(prefers-reduced-motion: reduce)').matches };
})();
