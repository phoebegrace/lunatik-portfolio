(() => {
  const { $, calm } = window.Ging, leaf = $('#leaf'), btn = $('#open'), porch = $('#porch'); let on = false, tw;
  const set = v => {
    on = v; leaf.setAttribute('aria-pressed', v); leaf.setAttribute('aria-label', v ? 'Close the door' : 'Open the door'); btn.firstChild.textContent = v ? 'Close the door' : 'Open the door'; porch.classList.toggle('open', v); if (tw) tw.kill();
    if (!window.gsap || calm) { leaf.style.transform = v ? 'rotateY(-104deg)' : ''; return; }
    tw = gsap.timeline(); if (v) tw.to(leaf, { rotateY: -4, duration: .18, ease: 'power2.out' }).to(leaf, { rotateY: -104, duration: 2.2, ease: 'back.inOut(1.1)' }).fromTo('.inside img', { yPercent: 7, scale: .9 }, { yPercent: 0, scale: 1, duration: 2, ease: 'elastic.out(1,.8)' }, .75); else tw.to(leaf, { rotateY: 0, duration: 1.6, ease: 'power2.inOut' });
  };
  btn.onclick = leaf.onclick = () => set(!on); let auto = setTimeout(() => set(true), calm ? 0 : 1500); [btn, leaf].forEach(b => b.addEventListener('pointerdown', () => clearTimeout(auto)));
})();
