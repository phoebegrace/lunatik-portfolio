(() => {
  const { G, $, $$ } = window.Ging, row = $('#row');
  G.services.forEach((s, i) => {
    const a = document.createElement('article'); a.className = 'arch' + (i ? '' : ' on');
    a.innerHTML = '<button type="button"><img width="1100" height="1375"><b></b></button><div class="info"><h2></h2><p></p><em></em><a class="btn call"><span>Book this</span></a></div>';
    const im = $('img', a), b = $('button', a); im.src = `img/${s.img}.webp`; im.alt = s.alt; $('b', a).textContent = s.name; $('h2', a).textContent = s.name; $('p', a).textContent = s.text; $('em', a).textContent = s.price || 'Ask Ging for the price when you call'; $('.btn', a).href = 'book.html?m=' + s.id;
    b.setAttribute('aria-expanded', !i); $('.info', a).inert = !!i; row.append(a);
    const open = () => $$('.arch').forEach(x => { const on = x === a; x.classList.toggle('on', on); $('button', x).setAttribute('aria-expanded', on); $('.info', x).inert = !on; });
    b.onclick = open; let t; if (matchMedia('(hover:hover) and (min-width:821px)').matches) { a.onmouseenter = () => { t = setTimeout(open, 130); }; a.onmouseleave = () => clearTimeout(t); }
  });
  requestAnimationFrame(() => requestAnimationFrame(() => row.classList.add('in')));
})();
