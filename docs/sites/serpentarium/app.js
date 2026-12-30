/* Phoebe's Serpentarium: page behaviour. Needs gsap, ScrollTrigger, data.js and snake.js. */
(function () {
  'use strict';

  var D = window.PS_DATA;
  var root = document.documentElement;
  var hasGsap = !!(window.gsap && window.ScrollTrigger);
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqFine = window.matchMedia('(hover: hover) and (pointer: fine)');
  var reduced = mqReduce.matches;
  root.classList.add('js');
  if (hasGsap) gsap.registerPlugin(ScrollTrigger);

  function $(s, c) { return (c || document).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || document).querySelectorAll(s)); }
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  function peso(n) { return '\u20B1' + Math.round(n).toLocaleString('en-US'); }
  function creditFor(file) { return D.credits.filter(function (c) { return c.file === file; })[0]; }
  function creditLine(file) { var c = creditFor(file); return c ? 'Photo: ' + c.author + ', ' + c.licence : ''; }

  var toastEl = $('#toast'), toastT = 0;
  function toast(msg) {
    toastEl.textContent = msg; toastEl.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2400);
  }

  /* ------------------------------------------------------------------ snake */
  var snakeEl = $('#heroSnake'), rig = $('#snakeRig'), hasSnake = !!window.Snake;
  var ANCHORS = { pit: [0.456, 0.335], eye: [0.542, 0.271], tongue: [0.501, 0.337] };
  var HEAD = [0.501, 0.27];

  // how far the head drifts during the tongue flick, frame by frame, in px of the 1200 x 640 picture:
  // the callout dots move along with it
  // the live forest: null until it runs, and it stays null on the plain page
  var forest = null, jungleOn = false, view = { k: 0 };
  // where the filmed picture lies in the forest: scale (page px per picture px) and the place of picture px (628, 336).
  // view.k goes from 0 (hero) to 1 (close on the face)
  function fitForest(W, H, v) {
    var k = v.k, s, x, y;
    if (window.innerWidth < 1024) {
      s = Math.min(W / (1200 * 0.665), Math.min(1.25, (0.56 * window.innerHeight) / 640));
      return { s: s, x: W / 2 + 10 * s, y: (W < 720 ? 40 : 56) + 336 * s };
    }
    s = Math.min(W / 1.8, H / 1.125) * 1.34 / 1200;
    y = H * 0.40; x = W / 2;
    if (k) { var s1 = s * 1.57; s = s + (s1 - s) * k; x += 27 * s1 * k; y += (H * 0.40 + 163 * s1 - y) * k; }
    return { s: s, x: x, y: y };
  }

  var FLICK = [[-2, 1], [-5, 1], [-8, 2], [-13, 4], [-14, 5], [-12, 6], [-11, 6], [-9, 7]], dotKey = '';
  function pictureRect() {
    if (!jungleOn) return Snake.rect();
    var W = snakeEl.clientWidth, H = snakeEl.clientHeight, f = fitForest(W, H, view);
    return { x: f.x - 628 * f.s, y: f.y - 336 * f.s, w: 1200 * f.s, h: 640 * f.s };
  }
  function placeAnchors() {
    var r = pictureRect(), q = Snake.state(), d = FLICK[q.index - q.ringFrames - (q.frames - q.ringFrames - FLICK.length)] || [0, 0];
    var key = [d[0], d[1], r.x, r.y, r.w].join();
    if (key === dotKey) return false;
    dotKey = key;
    $$('.anchor', rig).forEach(function (a) {
      var f = ANCHORS[a.getAttribute('data-anchor')];
      a.style.left = (r.x + (f[0] + d[0] / 1200) * r.w) + 'px';
      a.style.top = (r.y + (f[1] + d[1] / 640) * r.h) + 'px';
    });
    return true;
  }

  function fitSnake() {
    if (!hasSnake) return;
    var W = window.innerWidth, H = window.innerHeight, C = Snake.config;
    if (W < 1024) {
      C.keepX = 0.665; C.centreX = 0.515;
      C.maxScale = Math.min(1.25, (0.56 * H) / 640);
      C.alignTop = W < 720 ? 40 : 56;
      var s = Math.min(W / (1200 * C.keepX), C.maxScale);
      root.style.setProperty('--snake-zone', Math.round(C.alignTop + 640 * s * 0.97) + 'px');
    } else {
      C.keepX = 0.8; C.centreX = 0.5;
      C.maxScale = Math.min(1.25, W / 1310);
      C.alignTop = null;
    }
    Snake.layout();
    var r = pictureRect();
    placeAnchors();
    if (jungleOn) { placePoster(r); return; }
    rig.style.transformOrigin = (r.x + HEAD[0] * r.w) + 'px ' + (r.y + HEAD[1] * r.h) + 'px';
  }

  /* the forest: first the snake as a still picture, then the live snake, then the trees fade in around it */
  var poster = null, query = {};
  try { location.search.slice(1).split('&').forEach(function (p) { var q = p.split('='); query[q[0]] = q[1] || '1'; }); } catch (e) { /* no query */ }
  function placePoster(r) { if (poster) poster.style.cssText += ';left:' + r.x + 'px;top:' + r.y + 'px;width:' + r.w + 'px;height:' + r.h + 'px'; }
  function dropPoster() { if (poster && poster.parentNode) poster.parentNode.removeChild(poster); poster = null; }
  function webglOk() {
    try {
      var c = document.createElement('canvas'), g = c.getContext('webgl2');
      if (!g || !g.getExtension('EXT_color_buffer_float') && !g.getExtension('EXT_color_buffer_half_float')) return false;
      var x = g.getExtension('WEBGL_lose_context'); if (x) x.loseContext();
      return true;
    } catch (e) { return false; }
  }
  // back to the plain page: before the scene has started, or for good when it cannot go on
  function plainHero() {
    if (forest) { try { forest.stop(); } catch (e) { /* gone already */ } forest = null; }
    jungleOn = false; root.classList.remove('jungle-on', 'jungle-live', 'jungle-grown', 'jungle-bare');
    if (Snake.texture) Snake.toPage(); else Snake.mount(snakeEl);
    dotKey = ''; view.k = 0; fitSnake(); dropPoster();
    if (hasGsap) ScrollTrigger.refresh();
  }
  function firstTier() {
    if (query.tier) return query.tier;
    var phone = Math.min(screen.width, screen.height) < 600 || window.innerWidth < 640;
    if (phone) return 'phone';
    if (!mqFine.matches || (navigator.hardwareConcurrency || 8) <= 4 || (navigator.deviceMemory || 8) <= 4) return 'mid';
    return 'high';
  }
  // the smaller files on weak desktops and when the visitor saves data
  function smallFiles() { var c = navigator.connection; return query.small === '1' || (navigator.deviceMemory || 8) <= 4 || query.tier === 'held' || !!(c && c.saveData); }
  // WebGL may only use pictures that the host lets this page read; a sandboxed page on a strict host may not
  function mayRead() { try { return fetch('frames/manifest.json?v=4').then(function (r) { return r.ok; }, function () { return false; }); } catch (e) { return Promise.resolve(false); } }
  function growForest() {
    jungleOn = true; root.classList.add('jungle-on');
    poster = document.createElement('img'); poster.src = 'frames/poster.jpg'; poster.alt = ''; poster.className = 'jungle-poster';
    snakeEl.appendChild(poster); fitSnake();
    var script = new Promise(function (res) {
      var sc = document.createElement('script'); sc.src = 'jungle/scene.js?v=2';
      sc.onload = function () { res(true); }; sc.onerror = function () { res(false); };
      document.body.appendChild(sc);
    });
    Promise.all([mayRead(), script]).then(function (ok) {
      if (!ok[0] || !ok[1] || !window.PSJungle) { plainHero(); return; }
      var f;
      try {
        f = forest = window.PSJungle.start({
          host: snakeEl, view: view, fit: fitForest, tier: firstTier(), small: smallFiles(), lock: !!query.tier, still: !!query.still, reduced: reduced,
          onLost: function () { if (forest) plainHero(); }
        });
      } catch (e) { plainHero(); var dead = $('.jungle-canvas', snakeEl); if (dead) dead.parentNode.removeChild(dead); return; }
      window.PS_FOREST = f;
      f.snakeReady.then(function () {
        if (forest !== f) return;
        if (!Snake.texture || !Snake.texture.ready) { plainHero(); return; }          // nothing was drawn: do not leave an empty stage
        root.classList.add('jungle-live'); setTimeout(dropPoster, 900);
      });
      f.ready.then(function () { if (forest === f) root.classList.add('jungle-grown'); }, function () { if (forest === f) root.classList.add('jungle-bare'); });   // no forest files: the snake stays, on the plain ground
    });
  }

  if (hasSnake) {
    if (!query.flat && webglOk()) growForest(); else Snake.mount(snakeEl);
    snakeEl.setAttribute('aria-label', 'A green tree python coiled on a branch. Its head turns to follow your pointer or your finger.');
    fitSnake();
    Snake.ready.then(function (info) {
      root.classList.add('snake-' + info.mode);
      if (info.mode === 'still') { var chip = $('#heroChip span'); if (chip) chip.textContent = 'Still image'; }
    });
    var fitT = 0;
    window.addEventListener('resize', function () { clearTimeout(fitT); fitT = setTimeout(fitSnake, 120); });
    // the snake follows the pointer everywhere by itself; keyboard focus can direct it too
    document.addEventListener('focusin', function (e) { if (e.target.matches && e.target.matches('[data-look]:focus-visible')) Snake.lookAtElement(e.target); });
    document.addEventListener('focusout', function (e) { if (e.target.matches && e.target.matches('[data-look]')) Snake.lookAtElement(null); });
  }

  /* ----------------------------------------------------------------- header */
  var head = $('#siteHead'), menuBtn = $('#menuBtn'), sheet = $('#menuSheet');
  function onScroll() { head.classList.toggle('is-stuck', window.scrollY > 80); }
  window.addEventListener('scroll', onScroll, { passive: true }); onScroll();
  // one soft pill slides under the link you point at and rests on the section you are in
  (function () {
    var nav = $('.head-nav'), pill = document.createElement('span'), over = null;
    pill.className = 'nav-pill'; pill.setAttribute('aria-hidden', 'true'); nav.insertBefore(pill, nav.firstChild);
    function place() {
      var t = over || $('a.is-here', nav);
      if (!t || !t.offsetWidth) { pill.classList.remove('is-on'); return; }
      if (!pill.classList.contains('is-on')) { pill.style.transition = 'opacity .2s'; }
      pill.style.width = t.offsetWidth + 'px'; pill.style.transform = 'translateX(' + t.offsetLeft + 'px)';
      pill.offsetWidth; pill.style.transition = ''; pill.classList.add('is-on');
    }
    $$('a', nav).forEach(function (l) {
      l.addEventListener('pointerenter', function () { over = l; place(); });
      l.addEventListener('focus', function () { over = l; place(); });
      l.addEventListener('blur', function () { over = null; place(); });
      new MutationObserver(place).observe(l, { attributes: true, attributeFilter: ['class'] });
    });
    nav.addEventListener('pointerleave', function () { over = null; place(); });
    window.addEventListener('resize', place);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(place);
  })();
  function setMenu(open) {
    sheet.hidden = !open;
    menuBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
    menuBtn.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
    if (open) head.classList.add('is-stuck'); else onScroll();
    if (open && hasGsap && !reduced) gsap.fromTo(sheet, { y: -12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out' });
    else if (open) sheet.style.cssText = '';
  }
  menuBtn.addEventListener('click', function () { setMenu(sheet.hidden); });
  sheet.addEventListener('click', function (e) { if (e.target.closest('a')) setMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && !sheet.hidden) { setMenu(false); menuBtn.focus(); }
  });
  window.addEventListener('resize', function () { if (window.innerWidth >= 1024 && !sheet.hidden) setMenu(false); });

  /* ------------------------------------------------------- residents (bento) */
  var bento = $('#bento'), meetStatus = $('#meetStatus'), filter = 'all', openId = null;
  var X_ICON = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';
  var PLUS_ICON = '<svg viewBox="0 0 14 14" aria-hidden="true"><path d="M7 1.5v11M1.5 7h11" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"/></svg>';

  function tagsFor(r) {
    var venomCls = r.venomTag === 'Venomous' ? 'tag tag-venom' : r.venomTag === 'Mild venom' ? 'tag tag-mild' : 'tag';
    return '<span class="' + venomCls + '">' + esc(r.venomTag) + '</span>' +
      '<span class="tag tag-iucn" title="IUCN Red List category">IUCN: ' + esc(D.iucn[r.iucn]) + '</span>' +
      (r.glass ? '<span class="tag tag-glass">Viewed behind glass only</span>' : '');
  }

  // which row of the desktop grid each card starts on, so an opened card opens where it was
  var ROW = { gtp: 1, ret: 1, king: 1, ball: 3, tok: 3, sail: 3, par: 5, phc: 5 };
  bento.innerHTML = D.residents.map(function (r) {
    var c = r.img ? creditFor(r.img) : null;
    var fig = r.img ? '<figure class="card-fig"><img src="' + r.img + '" alt="' + esc(r.alt) + '" loading="lazy" decoding="async" style="object-position:' + r.pos + '"></figure>' : '';
    var body = r.img
      ? '<div class="card-body"><p class="card-name">' + esc(r.name) + '</p><p class="card-latin">' + esc(r.latin) + '</p><div class="card-tags">' + tagsFor(r) + '</div></div>'
      : '<div class="places"><p>Lives on these islands and nowhere else</p><ul>' + r.places.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ul></div><div class="card-body"><p class="card-name">' + esc(r.name) + '</p><p class="card-latin">' + esc(r.latin) + '</p><div class="card-tags">' + tagsFor(r) + '</div></div>';
    var second = r.img2 ? '<div class="detail-second"><img src="' + r.img2 + '" alt="' + esc(r.alt2) + '" loading="lazy" decoding="async"><p>' + esc(r.cap2) + '.<br>' + esc(creditLine(r.img2)) + '</p></div>' : '';
    var credit = c ? '<p class="detail-credit">' + esc(r.name) + ', ' + esc(r.latin) + (r.cap ? '. ' + esc(r.cap) : '') + '. Photo: ' + esc(c.author) + ', ' + esc(c.licence) + '</p>' : '';
    return '<article class="card' + (r.img ? '' : ' card--text') + '" data-id="' + r.id + '" data-group="' + r.group + '" style="--area:' + r.area + ';--row:' + (ROW[r.area] || 1) + '">' +
      fig + body +
      '<span class="card-plus" aria-hidden="true">' + PLUS_ICON + '</span>' +
      '<button type="button" class="card-open" aria-expanded="false" aria-controls="detail-' + r.id + '" aria-label="' + esc(r.name) + ': show facts"></button>' +
      '<div class="card-detail" id="detail-' + r.id + '">' +
        '<div class="detail-top"><div><h3>' + esc(r.name) + '</h3><p class="card-latin" style="margin-top:8px">' + esc(r.latin) + '</p></div>' +
        '<button type="button" class="detail-close" aria-label="Close ' + esc(r.name) + '">' + X_ICON + '</button></div>' +
        '<p class="detail-hook">' + esc(r.hook) + '</p>' +
        '<div class="card-tags">' + tagsFor(r) + '</div>' +
        '<dl class="facts">' +
          '<div><dt>Range</dt><dd>' + esc(r.range) + '</dd></div>' +
          '<div><dt>Adult length</dt><dd>' + esc(r.length) + '</dd></div>' +
          '<div><dt>Diet</dt><dd>' + esc(r.diet) + '</dd></div>' +
          '<div><dt>Venom</dt><dd>' + esc(r.venom) + (r.glass ? ' Viewed behind glass only.' : '') + '</dd></div>' +
        '</dl>' +
        '<p class="detail-note">' + esc(r.note) + '</p>' + second + credit +
      '</div></article>';
  }).join('');

  var cards = $$('.card', bento);
  function visibleCards() { return cards.filter(function (c) { return !c.hidden; }); }

  // FLIP: remember where the cards are, change the layout, then slide them from the old places
  function flip(change, grow) {
    var canAnim = hasGsap && !reduced;
    var first = new Map();
    if (canAnim) visibleCards().forEach(function (c) { gsap.set(c, { clearProps: 'transform' }); first.set(c, c.getBoundingClientRect()); });
    change();
    if (!canAnim) return;
    visibleCards().forEach(function (c) {
      var a = first.get(c), b = c.getBoundingClientRect();
      gsap.killTweensOf(c);
      if (!a) { gsap.fromTo(c, { autoAlpha: 0, y: 24, scale: 0.96 }, { autoAlpha: 1, y: 0, scale: 1, duration: 0.5, ease: 'power3.out', clearProps: 'transform,opacity,visibility' }); return; }
      var dx = a.left - b.left, dy = a.top - b.top;
      if (c === grow) {
        gsap.fromTo(c, { x: dx, y: dy, width: a.width, height: a.height, alignSelf: 'start', justifySelf: 'start' },
          { x: 0, y: 0, width: b.width, height: b.height, duration: 0.6, ease: 'power3.inOut', clearProps: 'transform,width,height,alignSelf,justifySelf' });
      } else if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
        gsap.fromTo(c, { x: dx, y: dy }, { x: 0, y: 0, duration: 0.6, ease: 'power3.inOut', clearProps: 'transform' });
      }
    });
    if (window.ScrollTrigger && !grow) setTimeout(function () { ScrollTrigger.refresh(); }, 700);
  }

  function syncBento() { bento.classList.toggle('is-filtered', filter !== 'all' || !!openId); bento.classList.toggle('has-open', !!openId);
    bento.classList.toggle('is-subset', filter !== 'all');
    bento.setAttribute('data-cols', filter === 'all' ? 4 : visibleCards().length - (openId ? 1 : 0)); }

  function setOpen(id, focusBack) {
    var prev = openId ? $('.card[data-id="' + openId + '"]', bento) : null;
    var next = id ? $('.card[data-id="' + id + '"]', bento) : null;
    flip(function () {
      if (prev) { prev.classList.remove('is-open'); $('.card-open', prev).setAttribute('aria-expanded', 'false'); }
      openId = id || null;
      if (next) { next.classList.add('is-open'); $('.card-open', next).setAttribute('aria-expanded', 'true'); }
      syncBento();
    }, next || prev);
    if (next) {
      if (hasGsap && !reduced) gsap.fromTo($$('.card-detail > *', next), { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.5, stagger: 0.05, delay: 0.25, ease: 'power2.out', clearProps: 'opacity,transform' });
      $('.detail-close', next).focus({ preventScroll: true });
      setTimeout(function () {
        if (hasGsap) ScrollTrigger.refresh();   // before the scroll: a refresh would cut a smooth scroll short
        if (!next.classList.contains('is-open')) return;
        var r = next.getBoundingClientRect();
        if (r.top < 96 || r.bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - 110, behavior: reduced ? 'auto' : 'smooth' });
      }, reduced ? 0 : 650);
    } else {
      if (prev && focusBack) $('.card-open', prev).focus({ preventScroll: true });
      if (hasGsap) setTimeout(function () { ScrollTrigger.refresh(); }, 700);
    }
  }

  bento.addEventListener('click', function (e) {
    var open = e.target.closest('.card-open'), close = e.target.closest('.detail-close');
    if (open) setOpen(open.closest('.card').getAttribute('data-id'));
    else if (close) setOpen(null, true);
  });
  bento.addEventListener('keydown', function (e) { if (e.key === 'Escape' && openId) { e.stopPropagation(); setOpen(null, true); } });

  $('#filters').addEventListener('click', function (e) {
    var b = e.target.closest('[data-filter]'); if (!b) return;
    var f = b.getAttribute('data-filter'); if (f === filter) return;
    $$('[data-filter]').forEach(function (x) { var on = x === b; x.classList.toggle('is-on', on); x.setAttribute('aria-pressed', on ? 'true' : 'false'); });
    flip(function () {
      filter = f;
      if (openId) {
        var o = $('.card[data-id="' + openId + '"]', bento);
        o.classList.remove('is-open'); $('.card-open', o).setAttribute('aria-expanded', 'false'); openId = null;
      }
      cards.forEach(function (c) { c.hidden = !(f === 'all' || c.getAttribute('data-group') === f); });
      syncBento();
    });
    var n = visibleCards().length;
    meetStatus.textContent = 'Showing ' + n + ' of ' + cards.length + ' residents';
  });

  // slight tilt toward the pointer
  if (hasGsap) cards.forEach(function (c) {
    c.addEventListener('pointermove', function (e) {
      if (reduced || !mqFine.matches || c.classList.contains('is-open') || e.pointerType === 'touch') return;
      var r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
      gsap.to(c, { rotateY: x * 5, rotateX: -y * 5, duration: 0.5, ease: 'power2.out', overwrite: 'auto' });
    });
    c.addEventListener('pointerleave', function () {
      if (reduced || !mqFine.matches) return;
      gsap.to(c, { rotateY: 0, rotateX: 0, duration: 0.7, ease: 'power3.out', overwrite: 'auto' });
    });
  });

  /* --------------------------------------------------------------- length toy */
  (function () {
    var svg = $('#toySvg'), range = $('#toyRange'), out = $('#toyVal'), text = $('#toyText'), marks = $('#toyMarks');
    var stage = $('#toyStage'), X0, X1, G, PPM, PH, body, builtW = 0;
    // closed smooth outline: the points are control points, the curve runs through their midpoints
    function smooth(p) {
      var n = p.length, d = '', i, q;
      for (i = 0; i <= n; i++) {
        q = p[(i + 1) % n]; var c = p[i % n], mx = ((c[0] + q[0]) / 2).toFixed(1), my = ((c[1] + q[1]) / 2).toFixed(1);
        d += i ? 'Q' + c[0].toFixed(1) + ' ' + c[1].toFixed(1) + ' ' + mx + ' ' + my : 'M' + mx + ' ' + my;
      }
      return d + 'Z';
    }
    function personPath() {
      var R = [[17, 88], [18, 122], [38, 134], [82, 146], [99, 178], [103, 250], [112, 330], [116, 400], [114, 440], [104, 470], [92, 458], [94, 410], [86, 340], [74, 262], [68, 206], [62, 250], [57, 300], [66, 360], [73, 420], [68, 520], [61, 580], [58, 660], [44, 755], [58, 790], [48, 800], [22, 800], [17, 780], [22, 690], [22, 590], [12, 480], [5, 424]];
      return smooth(R.concat(R.slice().reverse().map(function (q) { return [-q[0], q[1]]; })));
    }
    function build() {
      var W = Math.max(280, Math.round(stage.clientWidth)), small = W < 560;
      builtW = W;
      X0 = small ? 44 : 60; X1 = W - (small ? 16 : 30); PPM = (X1 - X0) / 7; PH = 1.6 * PPM; G = Math.round(PH + 34);
      var H = G + 40, px = X0 - 2, top = G - PH, fs = small ? 12 : 13.5, h = '', m, x;
      svg.setAttribute('viewBox', '0 0 ' + W + ' ' + H);
      h += '<line x1="' + (X0 - 40) + '" y1="' + G + '" x2="' + (X1 + 10) + '" y2="' + G + '" stroke="rgba(217,164,65,.4)" stroke-width="1"/>';
      for (m = 0; m <= 7; m++) {
        x = X0 + m * PPM;
        h += '<line x1="' + x + '" y1="' + G + '" x2="' + x + '" y2="' + (G + 8) + '" stroke="rgba(217,164,65,.6)" stroke-width="1"/>' +
          '<text x="' + x + '" y="' + (G + 27) + '" text-anchor="middle" font-family="DM Mono, monospace" font-size="' + fs + '" fill="rgba(234,226,211,.68)">' + m + (small && m ? '' : ' m') + '</text>';
      }
      // a person 1.6 m tall as a plain silhouette, drawn to the same scale (800 units = 1.6 m)
      var s = PH / 800;
      h += '<g transform="translate(' + px + ' ' + top + ') scale(' + s.toFixed(4) + ')" fill="#6E6457"><ellipse cx="0" cy="54" rx="37" ry="50"/><path d="' + personPath() + '"/></g>';
      h += '<text x="' + px + '" y="' + (top - 10) + '" font-family="DM Mono, monospace" font-size="' + fs + '" fill="rgba(234,226,211,.68)" text-anchor="middle">1.6 m</text>';
      // species markers: the two short ones sit close together, so each gets its own height and name
      D.lengths.forEach(function (L) {
        var lx = X0 + L.m * PPM, up = PH * (L.id === 'gtp' ? 0.62 : L.id === 'ball' ? 0.36 : 0.5), left = L.id === 'ball';
        h += '<g data-tick="' + L.id + '" opacity=".6"><line x1="' + lx + '" y1="' + (G - up) + '" x2="' + lx + '" y2="' + G + '" stroke="#D8CFBF" stroke-width="1" stroke-dasharray="2 4"/><circle cx="' + lx + '" cy="' + (G - up - 4) + '" r="' + (small ? 3 : 4) + '" fill="#D8CFBF"/>' +
          (W < 760 ? '' : '<text x="' + (lx + (left ? -12 : 12)) + '" y="' + (G - up + 1) + '" text-anchor="' + (left ? 'end' : 'start') + '" font-family="Instrument Sans, sans-serif" font-size="14" fill="#EAE2D3">' + esc(L.label) + '</text>') + '</g>';
      });
      h += '<path id="toyBody" fill="#EAE2D3"/>';
      svg.innerHTML = h;
      body = svg.querySelector('#toyBody');
    }
    build();
    marks.innerHTML = D.lengths.map(function (L) { return '<button type="button" class="mark-btn" data-m="' + L.m + '" data-id="' + L.id + '">' + esc(L.label) + '<span>' + esc(L.note) + '</span></button>'; }).join('');

    var shown = { v: 0 }, target = 1.5;
    function draw(v) {
      // one filled outline, tail to snout: thickness follows the length, as it does on a real snake
      if (v < 0.05) { body.setAttribute('opacity', 0); return; }
      var len = v * PPM, n = Math.max(24, Math.min(90, Math.round(len / 7))), dia = Math.max(5, len * 0.03), amp = dia * 0.42, wl = Math.max(38, len * 0.17), headL = dia * 2.1, up = [], lo = [], i, x, t, w, y;
      for (i = 0; i <= n; i++) {
        x = len * i / n; t = x / len;
        var fromSnout = (len - x) / headL;
        w = dia / 2 * Math.min(1, Math.pow(t / 0.5, 0.75)) * (1 - 0.38 * clamp((t - 0.66) / 0.24, 0, 1));
        // head: widest at the jaw, narrowing to a blunt snout
        if (fromSnout < 1) w = dia / 2 * (fromSnout > 0.6 ? 0.62 + 0.4 * (0.5 + 0.5 * Math.cos(Math.PI * (fromSnout - 0.6) / 0.4)) : 0.42 + 0.6 * Math.sin(Math.PI / 2 * fromSnout / 0.6));
        y = G - dia * 0.5 - amp - 1 + Math.sin((len - x) / wl * Math.PI + 0.6) * amp * Math.min(1, t * 4);
        up.push([X0 + x, y - w]); lo.unshift([X0 + x, y + w]);
      }
      body.setAttribute('opacity', 1);
      body.setAttribute('d', smooth(up.concat(lo)));
    }
    function describe(v) {
      var t;
      if (v < 0.05) t = 'Drag the slider to grow a snake.';
      else {
        var near = D.lengths.filter(function (L) { return Math.abs(L.m - v) < 0.16; })[0];
        var below = D.lengths.filter(function (L) { return L.m < v - 0.15; }).pop();
        var above = D.lengths.filter(function (L) { return L.m > v + 0.15; })[0];
        if (v > 6.15) t = 'Reticulated python territory. Adults over 6 m are rare, and the longest wild one formally measured was 7.22 m.';
        else if (near) t = 'About the length of a ' + near.label.toLowerCase() + ' (' + near.note + ').';
        else if (below && above) t = 'Longer than ' + (below.id === 'king' ? 'an average ' : 'a ') + below.label.toLowerCase() + ', shorter than ' + (above.id === 'king' ? 'an average king cobra' : above.id === 'retic' ? 'a very large reticulated python' : 'a ' + above.label.toLowerCase()) + '.';
        else t = 'Shorter than an adult ball python.';
        t += ' That is ' + (v / 1.6).toFixed(1) + ' times the height of a 1.6 m person.';
      }
      return t;
    }
    function set(v, instant) {
      target = clamp(Math.round(v * 10) / 10, 0, 7);
      range.value = target;
      range.setAttribute('aria-valuetext', target.toFixed(1) + ' metres');
      out.textContent = target.toFixed(1) + ' m';
      text.textContent = describe(target);
      $$('.mark-btn', marks).forEach(function (b) { b.classList.toggle('is-on', Math.abs(+b.getAttribute('data-m') - target) < 0.05); });
      $$('[data-tick]', svg).forEach(function (g) {
        var L = D.lengths.filter(function (q) { return q.id === g.getAttribute('data-tick'); })[0];
        g.setAttribute('opacity', target + 0.05 >= L.m ? 1 : 0.6);
      });
      if (hasGsap && !reduced && !instant) gsap.to(shown, { v: target, duration: 0.6, ease: 'power3.out', overwrite: true, onUpdate: function () { draw(shown.v); } });
      else { shown.v = target; draw(target); }
    }
    range.addEventListener('input', function () { set(+range.value); });
    marks.addEventListener('click', function (e) { var b = e.target.closest('.mark-btn'); if (b) set(+b.getAttribute('data-m')); });
    set(1.5, true);
    var rb = 0;
    window.addEventListener('resize', function () { clearTimeout(rb); rb = setTimeout(function () { if (Math.round(stage.clientWidth) !== builtW) { build(); set(target, true); } }, 150); });
    window.PS_toy = { set: set, grow: function () { shown.v = 0; draw(0); set(target); } };
  })();

  /* ------------------------------------------------------------------ today */
  var dayKind = (function () { var d = new Date().getDay(); return d === 0 || d === 6 ? 'we' : 'wd'; })();
  var todayKind = dayKind;
  (function () {
    var stack = $('#stack'), seg = $('#daySeg'), chip = $('#nextChip span');
    stack.innerHTML = D.schedule.map(function (s, i) {
      return '<li class="slot" data-id="' + s.id + '" style="--i:' + i + '">' +
        '<div><p class="slot-time mono"><time></time></p>' +
        '<div class="slot-meta"><span class="tag">' + esc(s.where) + '</span><span class="tag">' + s.mins + ' min</span><span class="tag tag-next" hidden>Next up</span></div>' +
        '<h3>' + esc(s.title) + '</h3><p class="slot-text">' + esc(s.text) + '</p></div>' +
        '<figure><img src="' + s.img + '" alt="' + esc(s.alt) + '" loading="lazy" decoding="async"><figcaption>' + esc(s.cap) + '. ' + esc(creditLine(s.img)) + '</figcaption></figure></li>';
    }).join('');
    function mins(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
    function show(t) { return t.replace(/^0/, ''); }
    function render(animate) {
      var now = new Date(), nowM = now.getHours() * 60 + now.getMinutes();
      var next = D.schedule.filter(function (s) { return mins(s[todayKind]) > nowM; })[0];
      $$('.slot', stack).forEach(function (li) {
        var s = D.schedule.filter(function (q) { return q.id === li.getAttribute('data-id'); })[0];
        var t = $('time', li), val = show(s[dayKind]);
        t.setAttribute('datetime', s[dayKind]);
        if (animate && hasGsap && !reduced && t.textContent !== val) {
          gsap.to(t, { yPercent: -40, autoAlpha: 0, duration: 0.18, ease: 'power2.in', onComplete: function () { t.textContent = val; gsap.fromTo(t, { yPercent: 40, autoAlpha: 0 }, { yPercent: 0, autoAlpha: 1, duration: 0.3, ease: 'power2.out' }); } });
        } else t.textContent = val;
        var isNext = !!next && next.id === s.id && dayKind === todayKind;
        li.classList.toggle('is-next', isNext);
        $('.tag-next', li).hidden = !isNext;
      });
      if (next) chip.textContent = 'Next up today: ' + show(next[todayKind]) + ', ' + next.title.split(':')[0].toLowerCase();
      else {
        var tom = new Date(now.getTime() + 864e5).getDay(), k = tom === 0 || tom === 6 ? 'we' : 'wd';
        chip.textContent = 'Done for today. First tomorrow: ' + show(D.schedule[0][k]) + ', keeper talk';
      }
    }
    function setDay(k, animate) {
      dayKind = k;
      $$('button', seg).forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-day') === k ? 'true' : 'false'); });
      render(animate);
    }
    seg.addEventListener('click', function (e) { var b = e.target.closest('[data-day]'); if (b) setDay(b.getAttribute('data-day'), true); });
    setDay(dayKind, false);
    setInterval(function () { render(false); }, 60000);
  })();

  /* ------------------------------------------------------------------ myths */
  (function () {
    var row = $('#mythRow'), dots = $('#mythDots'), count = $('#mythCount');
    var TURN = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.500 8a5.500 5.500 0 0 1 9.600-3.700M13.500 8a5.500 5.500 0 0 1-9.600 3.700" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round"/><path d="M12.300 1.800v2.800H9.500M3.700 14.200v-2.800h2.800" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linecap="round" stroke-linejoin="round"/></svg>';
    row.innerHTML = D.myths.map(function (m, i) {
      var n = ('0' + (i + 1)).slice(-2);
      return '<button type="button" class="myth" aria-pressed="false" data-i="' + i + '">' +
        '<span class="myth-in">' +
        '<span class="myth-face myth-front"><img class="myth-img" src="' + m.img + '" alt="" loading="lazy" decoding="async" style="object-position:' + m.pos + '"><span class="myth-kind"><span>Myth ' + n + '</span></span><span class="myth-q">' + esc(m.myth) + '</span><span class="myth-turn">' + TURN + 'Turn for the fact</span></span>' +
        '<span class="myth-face myth-back" aria-hidden="true"><span class="myth-kind"><span>Fact ' + n + '</span></span><span class="myth-strike">' + esc(m.myth) + '</span><span class="myth-a">' + esc(m.fact) + '</span><span class="myth-turn">' + TURN + 'Turn back</span></span>' +
        '</span></button>';
    }).join('');
    dots.innerHTML = D.myths.map(function () { return '<i></i>'; }).join('');
    if (reduced || !hasGsap) row.classList.add('fade-flip');
    var seen = {};
    row.addEventListener('click', function (e) {
      var b = e.target.closest('.myth'); if (!b) return;
      var on = b.getAttribute('aria-pressed') !== 'true';
      b.setAttribute('aria-pressed', on ? 'true' : 'false');
      $('.myth-front', b).setAttribute('aria-hidden', on ? 'true' : 'false');
      $('.myth-back', b).setAttribute('aria-hidden', on ? 'false' : 'true');
      if (!row.classList.contains('fade-flip')) gsap.to($('.myth-in', b), { rotateY: on ? 180 : 0, duration: 0.7, ease: 'power3.inOut' });
      if (on) seen[b.getAttribute('data-i')] = 1;
      count.textContent = Object.keys(seen).length + ' of ' + D.myths.length + ' turned';
    });
    function syncDots() {
      var kids = $$('.myth', row), mid = row.scrollLeft + row.clientWidth / 2, best = 0, bd = 1e9;
      kids.forEach(function (k, i) { var d = Math.abs(k.offsetLeft - row.offsetLeft + k.offsetWidth / 2 - mid); if (d < bd) { bd = d; best = i; } });
      $$('i', dots).forEach(function (d, i) { d.classList.toggle('is-on', i === best); });
    }
    row.addEventListener('scroll', syncDots, { passive: true }); syncDots();
  })();

  /* ---------------------------------------------------------------- tickets */
  (function () {
    var form = $('#bookForm'), datesEl = $('#dates'), slotsEl = $('#slots'), tRows = $('#ticketRows'), aRows = $('#addonRows');
    var sumWhen = $('#sumWhen'), sumLines = $('#sumLines'), sumTotal = $('#sumTotal'), sumMsg = $('#sumMsg'), payTotal = $('#payTotal');
    var sumCard = $('.sum-card'), pass = $('#pass'), payBar = $('#payBar'), holdBtn = $('#holdBtn');
    var WD = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], MO = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
    var days = [], i, d0 = new Date(); d0.setHours(12, 0, 0, 0);
    for (i = 1; i <= 14; i++) days.push(new Date(d0.getTime() + i * 864e5));
    var st = { date: 0, slot: 1, n: { adult: 2, child: 0, conc: 0, infant: 0, tour: 0, seat: 0 }, note: '' };
    var shown = { v: 0 }, held = false;

    datesEl.innerHTML = days.map(function (d, k) {
      return '<button type="button" class="date" role="radio" aria-checked="' + (k === 0) + '" tabindex="' + (k === 0 ? 0 : -1) + '" data-k="' + k + '" aria-label="' + WD[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()] + '"><small>' + WD[d.getDay()] + '</small><b>' + d.getDate() + '</b><small>' + MO[d.getMonth()] + '</small></button>';
    }).join('');
    slotsEl.innerHTML = D.slots.map(function (s, k) {
      return '<button type="button" class="slot-pill" role="radio" aria-checked="' + (k === 1) + '" tabindex="' + (k === 1 ? 0 : -1) + '" data-k="' + k + '">' + s + '</button>';
    }).join('');
    function rowHtml(it, sub, hint) {
      return '<div class="row" data-id="' + it.id + '"><div class="row-l"><b>' + esc(it.label) + '</b><span>' + esc(sub) + '</span>' + (hint ? '<em>' + esc(hint) + '</em>' : '') + '</div>' +
        '<div class="stepper"><button type="button" data-step="-1" aria-label="One fewer: ' + esc(it.label) + '">\u2212</button><output aria-live="polite" aria-label="' + esc(it.label) + ' count">0</output><button type="button" data-step="1" aria-label="One more: ' + esc(it.label) + '">+</button></div></div>';
    }
    tRows.innerHTML = D.tickets.map(function (t) { return rowHtml(t, t.price ? peso(t.price) : 'Free'); }).join('');
    aRows.innerHTML = D.addons.map(function (a) { return rowHtml(a, peso(a.price) + ' each', a.hint); }).join('');

    function radio(group, key) {
      group.addEventListener('click', function (e) { var b = e.target.closest('[role=radio]'); if (b) { st[key] = +b.getAttribute('data-k'); checkSeat(); update(); } });
      group.addEventListener('keydown', function (e) {
        var items = $$('[role=radio]', group), cur = st[key], n = cur;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') n = (cur + 1) % items.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') n = (cur - 1 + items.length) % items.length;
        else if (e.key === 'Home') n = 0; else if (e.key === 'End') n = items.length - 1; else return;
        e.preventDefault(); st[key] = n; checkSeat(); update(); items[n].focus();
      });
    }
    radio(datesEl, 'date'); radio(slotsEl, 'slot');

    // the touch session has a fixed time, so a seat only goes with an entry before it
    function toMin(t) { var p = t.split(':'); return +p[0] * 60 + +p[1]; }
    function session() { var w = days[st.date].getDay(), s = D.schedule.filter(function (q) { return q.id === 'meet'; })[0]; return w === 0 || w === 6 ? s.we : s.wd; }
    function seatOk() { return toMin(D.slots[st.slot]) < toMin(session()); }
    function seatHint() {
      if (seatOk()) return 'Touch session at ' + session() + ' that day';
      return 'The session is at ' + session() + '. Pick ' + D.slots.filter(function (s) { return toMin(s) < toMin(session()); }).join(' or ') + ' entry to join';
    }
    function maxFor(id) { return id === 'seat' && !seatOk() ? 0 : id === 'tour' || id === 'seat' ? visitors() : 12; }
    function visitors() { return st.n.adult + st.n.child + st.n.conc; }
    function checkSeat() {
      st.note = '';
      if (st.n.seat && !seatOk()) { st.n.seat = 0; st.note = 'The python seat was taken off: that session is over before a ' + D.slots[st.slot] + ' entry.'; if (D.slots[st.slot] === session()) st.note = 'The python seat was taken off: that session starts right at ' + session() + '.'; }
    }
    function calc() {
      var t = 0;
      D.tickets.forEach(function (x) { t += st.n[x.id] * x.price; });
      D.addons.forEach(function (x) { t += st.n[x.id] * x.price; });
      return t;
    }
    function problem() {
      if (visitors() < 1) return 'Add at least one paying visitor.';
      if (st.n.child + st.n.infant > 0 && st.n.adult + st.n.conc < 1) return 'Children need an adult with them. Add an adult, student, senior or PWD ticket.';
      return '';
    }
    form.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]'); if (!b) return;
      var id = b.closest('.row').getAttribute('data-id'), step = +b.getAttribute('data-step');
      var isAddon = id === 'tour' || id === 'seat';
      var max = maxFor(id);
      st.n[id] = clamp(st.n[id] + step, 0, max);
      st.note = '';
      if (!isAddon) ['tour', 'seat'].forEach(function (a) { if (st.n[a] > visitors()) { st.n[a] = visitors(); st.note = 'Add-ons were reduced to match the number of paying visitors.'; } });
      update();
    });
    function whenText() { var d = days[st.date]; return WD[d.getDay()] + ' ' + d.getDate() + ' ' + MO[d.getMonth()] + ', entry ' + D.slots[st.slot]; }
    function update() {
      $$('[role=radio]', datesEl).forEach(function (b, k) { b.setAttribute('aria-checked', k === st.date); b.tabIndex = k === st.date ? 0 : -1; });
      $$('[role=radio]', slotsEl).forEach(function (b, k) { b.setAttribute('aria-checked', k === st.slot); b.tabIndex = k === st.slot ? 0 : -1; });
      $$('.row', form).forEach(function (r) {
        var id = r.getAttribute('data-id');
        $('output', r).textContent = st.n[id];
        $('[data-step="-1"]', r).disabled = st.n[id] <= 0;
        $('[data-step="1"]', r).disabled = st.n[id] >= maxFor(id);
        if (id === 'seat') $('em', r).textContent = seatHint();
      });
      sumWhen.textContent = whenText();
      var lines = [];
      D.tickets.concat(D.addons).forEach(function (x) { if (st.n[x.id] > 0) lines.push('<li><span>' + st.n[x.id] + ' \u00d7 ' + esc(x.label) + '</span><span>' + (x.price ? peso(st.n[x.id] * x.price) : 'Free') + '</span></li>'); });
      sumLines.innerHTML = lines.join('') || '<li class="empty"><span>No visitors yet</span></li>';
      var total = calc(), p = problem();
      sumMsg.textContent = p || st.note;
      holdBtn.setAttribute('aria-disabled', p ? 'true' : 'false');
      sumTotal.setAttribute('data-value', total);
      if (hasGsap && !reduced) gsap.to(shown, { v: total, duration: 0.5, ease: 'power2.out', overwrite: true, onUpdate: function () { sumTotal.textContent = payTotal.textContent = peso(shown.v); } });
      else { shown.v = total; sumTotal.textContent = payTotal.textContent = peso(total); }
    }
    function ref() {
      var d = days[st.date], abc = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
      for (var k = 0; k < 4; k++) s += abc[Math.floor(Math.random() * abc.length)];
      return 'SAMPLE-' + ('0' + (d.getMonth() + 1)).slice(-2) + ('0' + d.getDate()).slice(-2) + '-' + s;
    }
    // plain buttons, not a submit: a sandboxed frame without allow-forms never fires submit
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    holdBtn.addEventListener('click', hold);
    $('#payHold').addEventListener('click', hold);
    function hold() {
      var p = problem();
      if (p) {
        sumMsg.textContent = p;
        if (hasGsap && !reduced) gsap.fromTo(sumMsg, { x: -6 }, { x: 0, duration: 0.5, ease: 'elastic.out(1,0.35)' });
        if (window.innerWidth < 720) { toast(p); $('#ticketRows').scrollIntoView({ block: 'center', behavior: reduced ? 'auto' : 'smooth' }); }
        return;
      }
      var parts = [];
      D.tickets.concat(D.addons).forEach(function (x) { if (st.n[x.id] > 0) parts.push('<li>' + st.n[x.id] + ' \u00d7 ' + esc(x.label) + '</li>'); });
      $('#passWhen').textContent = whenText();
      $('#passWho').innerHTML = parts.join('');
      $('#passRef').textContent = ref();
      $('#passTotal').textContent = peso(calc());
      held = true; sumCard.hidden = true; pass.hidden = false; syncBar();
      if (hasGsap && !reduced) gsap.fromTo(pass, { y: 30, autoAlpha: 0, rotateX: -18, transformPerspective: 900 }, { y: 0, autoAlpha: 1, rotateX: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform' });
      pass.focus({ preventScroll: true });
      var r = pass.getBoundingClientRect();
      if (r.top < 90 || r.bottom > window.innerHeight) window.scrollTo({ top: window.scrollY + r.top - 120, behavior: reduced ? 'auto' : 'smooth' });
      if (hasSnake) Snake.flick();
    }
    $('#passEdit').addEventListener('click', function () { held = false; pass.hidden = true; sumCard.hidden = false; syncBar(); holdBtn.focus({ preventScroll: true }); });
    $('#copyRef').addEventListener('click', function () {
      var code = $('#passRef').textContent, done = function () { toast('Reference copied'); }, fail = function () { toast('Copy is not available here. Select the code instead.'); };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(code).then(done, fail);
        else fail();
      } catch (err) { fail(); }
    });
    // phone: total in a sticky bar while the section is on screen
    // and it leaves as soon as the summary card shows its own total and button
    var inView = false, sumAhead = true;
    function syncBar() { payBar.hidden = false; payBar.classList.toggle('is-on', inView && sumAhead && !held); }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { inView = en[en.length - 1].isIntersecting; syncBar(); }, { rootMargin: '-25% 0px -25% 0px' }).observe(form);
      new IntersectionObserver(function (en) { var q = en[en.length - 1]; sumAhead = !q.isIntersecting && q.boundingClientRect.top > 0; syncBar(); }).observe(sumLines);
    }
    update();
    window.PS_tickets = { state: st, total: calc };
  })();

  /* ------------------------------------------------------ credits and sources */
  $('#creditList').innerHTML = D.credits.map(function (c) {
    return '<li><b>' + esc(c.shows) + '</b><br>Photo by ' + esc(c.author) + '. ' + esc(c.changes.charAt(0).toUpperCase() + c.changes.slice(1)) + '.<span class="credit-links">' +
      (c.licence_url ? '<a href="' + esc(c.licence_url) + '" target="_blank" rel="noopener noreferrer">' + esc(c.licence) + '</a>' : '<span>' + esc(c.licence) + '</span>') +
      '<a href="' + esc(c.source) + '" target="_blank" rel="noopener noreferrer">Wikimedia Commons</a></span></li>';
  }).join('') + '<li><b>The forest in the hero: scanned plants, rocks, bark and ground, and the light</b><br>Made for this page from CC0 files.<span class="credit-links">' + D.forest.map(function (f) {
    return '<a href="' + esc(f[1]) + '" target="_blank" rel="noopener noreferrer">' + esc(f[0]) + '</a>'; }).join('') + '</span></li>';
  $('#sourceList').innerHTML = D.sources.map(function (s) {
    return '<li><a href="' + esc(s.url) + '" target="_blank" rel="noopener noreferrer">' + esc(s.label) + '</a></li>';
  }).join('') + '<li>Facts were checked in December 2026. IUCN categories are as listed on each species page at that time.</li>';
  $$('a[href="#credits"]').forEach(function (a) { a.addEventListener('click', function () { $('#credits').open = true; }); });

  /* --------------------------------------------------- cursor ring and magnets */
  (function () {
    var cur = $('#cursor');
    if (!hasGsap || !mqFine.matches) return;
    var xTo = gsap.quickTo(cur, 'x', { duration: reduced ? 0.01 : 0.22, ease: 'power3.out' }), yTo = gsap.quickTo(cur, 'y', { duration: reduced ? 0.01 : 0.22, ease: 'power3.out' });
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      xTo(e.clientX); yTo(e.clientY); cur.classList.add('is-on');
      var t = e.target.closest && e.target.closest('a,button,input,summary,label,.card');
      cur.classList.toggle('is-big', !!t);
    }, { passive: true });
    document.documentElement.addEventListener('mouseleave', function () { cur.classList.remove('is-on'); });
    if (reduced) return;
    $$('[data-magnetic]').forEach(function (b) {
      var bx = gsap.quickTo(b, 'x', { duration: 0.4, ease: 'power3.out' }), by = gsap.quickTo(b, 'y', { duration: 0.4, ease: 'power3.out' });
      b.addEventListener('pointermove', function (e) {
        var r = b.getBoundingClientRect();
        bx((e.clientX - (r.left + r.width / 2)) * 0.28); by((e.clientY - (r.top + r.height / 2)) * 0.36);
      });
      b.addEventListener('pointerleave', function () { gsap.to(b, { x: 0, y: 0, duration: 0.8, ease: 'elastic.out(1,0.4)' }); });
    });
  })();

  /* ------------------------------------------------------------------ motion */
  function countTo(el, instant) {
    var end = +el.getAttribute('data-count'), dec = +(el.getAttribute('data-decimals') || 0), suf = el.getAttribute('data-suffix') || '';
    function fmt(v) { return v.toLocaleString('en-US', { minimumFractionDigits: dec, maximumFractionDigits: dec }) + suf; }
    if (instant || !hasGsap) { el.textContent = fmt(end); return; }
    var o = { v: 0 };
    gsap.to(o, { v: end, duration: 1.6, ease: 'power2.out', onUpdate: function () { el.textContent = fmt(o.v); } });
  }

  // split a heading into lines that rise from a mask; the original markup is put back afterwards
  function splitLines(el) {
    var html = el.innerHTML, words = el.textContent.trim().split(/\s+/);
    el.innerHTML = words.map(function (w) { return '<span class="w" style="display:inline-block">' + esc(w) + '</span>'; }).join(' ');
    var lines = [], top = null;
    $$('.w', el).forEach(function (w) { if (top === null || Math.abs(w.offsetTop - top) > 4) { lines.push([]); top = w.offsetTop; } lines[lines.length - 1].push(w.textContent); });
    el.setAttribute('aria-label', el.textContent.replace(/\s+/g, ' ').trim());
    el.innerHTML = lines.map(function (l) { return '<span class="line-mask" aria-hidden="true"><span>' + esc(l.join(' ')) + '</span></span>'; }).join('');
    return { inner: $$('.line-mask > span', el), restore: function () { el.innerHTML = html; el.removeAttribute('aria-label'); } };
  }

  function drawLines(lp) {
    var svg = $('#anatomyLines'); if (!svg) return;
    var o = svg.getBoundingClientRect();
    ['pit', 'eye', 'tongue'].forEach(function (k) {
      var a = $('.anchor[data-anchor="' + k + '"]').getBoundingClientRect(), c = $('.callout[data-callout="' + k + '"]').getBoundingClientRect(), line = $('line[data-line="' + k + '"]', svg);
      var ax = a.left + a.width / 2, ay = a.top + a.height / 2;
      var px = clamp(ax, c.left + 26, c.right - 26), py = clamp(ay, c.top + 26, c.bottom - 26);
      if (ax < c.left) px = c.left; else if (ax > c.right) px = c.right; else py = ay < c.top ? c.top : c.bottom;
      var p = lp[k];
      line.setAttribute('x1', ax - o.left); line.setAttribute('y1', ay - o.top);
      line.setAttribute('x2', ax - o.left + (px - ax) * p); line.setAttribute('y2', ay - o.top + (py - ay) * p);
      line.style.opacity = p > 0.01 ? 0.75 : 0;
    });
  }

  function staticState() {
    $$('[data-count]').forEach(function (el) { countTo(el, true); });
  }

  if (!hasGsap) { staticState(); return; }

  var mm = gsap.matchMedia();

  // the pin is registered first so every later trigger is measured with its spacing in place
  // desktop: the hero is pinned, the view pushes in on the head and three callouts appear
  mm.add('(min-width: 1024px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)', function () {
    root.classList.add('pin-on');
    fitSnake();
    var lp = { pit: 0, eye: 0, tongue: 0 }, idle = false, flickT = 0, tongueOn = false;
    function setIdle(on) { if (on !== idle && hasSnake) { idle = on; Snake.setIdle(on); } }
    function setTongue(on) {
      if (on === tongueOn) return; tongueOn = on;
      clearInterval(flickT);
      if (on && hasSnake) { Snake.flick(); flickT = setInterval(function () { Snake.flick(); }, 4200); }
    }
    var tl = gsap.timeline({
      defaults: { ease: 'power2.out' },
      scrollTrigger: {
        trigger: '#intro', start: 'top top', end: '+=270%', pin: true, scrub: 0.7, anticipatePin: 1, invalidateOnRefresh: true,
        onUpdate: function (self) { setIdle(self.progress > 0.24); setTongue(self.progress > 0.66 && self.progress < 0.995); },
        onRefresh: function () { fitSnake(); drawLines(lp); }
      },
      onUpdate: function () { if (jungleOn) placeAnchors(); drawLines(lp); }
    });
    function dots() { if (idle && placeAnchors()) drawLines(lp); }
    if (hasSnake) gsap.ticker.add(dots);
    tl.to('.h1-l', { xPercent: -24, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 0)
      .to('.h1-r', { xPercent: 24, autoAlpha: 0, duration: 0.9, ease: 'power2.in' }, 0)
      .to('.hero-sub, .hero-cta', { y: 50, autoAlpha: 0, duration: 0.8, ease: 'power2.in' }, 0)
      .to('#snakeRig', { scale: function () { return jungleOn ? 1 : 1.3; }, y: function () { return jungleOn ? 0 : window.innerHeight * 0.07; }, duration: 1.8, ease: 'power2.inOut' }, 0.2)
      .to(view, { k: 1, duration: 1.8, ease: 'power2.inOut' }, 0.2)
      .fromTo('.anatomy-head', { autoAlpha: 0, y: 40 }, { autoAlpha: 1, y: 0, duration: 0.8 }, 1.2);
    ['pit', 'eye', 'tongue'].forEach(function (k, i) {
      var at = 2 + i * 1.3, card = '.callout[data-callout="' + k + '"]', dot = '.anchor[data-anchor="' + k + '"]';
      tl.fromTo(dot, { autoAlpha: 0, scale: 0.2 }, { autoAlpha: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' }, at)
        .to(lp, { [k]: 1, duration: 0.55, ease: 'power2.inOut' }, at + 0.15)
        .fromTo(card, { autoAlpha: 0, y: 26 }, { autoAlpha: 1, y: 0, duration: 0.55 }, at + 0.35);
    });
    tl.fromTo('.anatomy-hint', { autoAlpha: 0 }, { autoAlpha: 1, duration: 0.4 }, 5.6)
      .to({}, { duration: 0.7 });
    return function () {
      clearInterval(flickT); setIdle(false); view.k = 0; gsap.ticker.remove(dots);
      root.classList.remove('pin-on');
      gsap.set('.h1-l, .h1-r, .hero-sub, .hero-cta, #snakeRig, .anatomy-head, .callout, .anchor, .anatomy-hint', { clearProps: 'all' });
      fitSnake();
    };
  });

  mm.add('(prefers-reduced-motion: reduce)', function () { reduced = true; staticState(); });

  mm.add('(prefers-reduced-motion: no-preference)', function () {
    reduced = false;
    // hero entrance
    // the headline arrives letter by letter once; the plain markup is put back afterwards
    var h1 = $('.hero-h1');
    if (!h1.hasAttribute('aria-label')) {
      h1.setAttribute('aria-label', h1.textContent.replace(/\s+/g, ' ').trim());
      $$('.h1-l, .h1-r', h1).forEach(function (part) { part.setAttribute('aria-hidden', 'true');
        $$(':scope > span', part).forEach(function (s) { s.innerHTML = s.textContent.split(' ').map(function (w) { return '<span class="wd">' + w.split('').map(function (c) { return '<span class="lt">' + esc(c) + '</span>'; }).join('') + '</span>'; }).join(' '); }); });
      gsap.fromTo('.hero-h1 .lt', { y: 26, opacity: 0, filter: 'blur(8px)' }, { y: 0, opacity: 1, filter: 'blur(0px)', duration: 0.6, ease: 'power3.out', stagger: 0.03, delay: 0.1, onComplete: function () {
        $$('.h1-l > span, .h1-r > span', h1).forEach(function (s) { s.textContent = s.textContent; });
        $$('.h1-l, .h1-r', h1).forEach(function (p) { p.removeAttribute('aria-hidden'); });
      } });
    }
    gsap.from('.hero-sub > *', { y: 18, autoAlpha: 0, duration: 0.55, ease: 'power2.out', stagger: 0.06, delay: 0.55 });
    gsap.from('.hero-cta > *', { y: 18, autoAlpha: 0, duration: 0.5, ease: 'power2.out', stagger: 0.06, delay: 0.7 });
    gsap.from('.head-bar', { y: -24, autoAlpha: 0, duration: 0.8, ease: 'power2.out', delay: 0.15 });

    // headings
    $$('.split').forEach(function (h) {
      ScrollTrigger.create({
        trigger: h, start: 'top 86%', once: true,
        onEnter: function () {
          var s = splitLines(h);
          gsap.from(s.inner, { yPercent: 108, duration: 0.95, ease: 'power4.out', stagger: 0.09, onComplete: s.restore });
        }
      });
    });
    // eyebrows, ledes and other small items
    gsap.utils.toArray('.eyebrow, .sec-lede, .num-line, .today-open, .seg, .next-chip, .today-note, .filters, .aid-foot').forEach(function (el) {
      if (el.closest('.hero') || el.closest('.anatomy')) return;
      gsap.from(el, { y: 20, autoAlpha: 0, duration: 0.7, ease: 'power2.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    // groups that rise in a stagger
    [['.num', '.num-grid'], ['.step', '.steps'], ['.prevent li', '.prevent'], ['.aid-col li', '.aid-cols'], ['.myth', '.myth-row'], ['.book > *', '.book'], ['.foot-list', '.foot-cols']].forEach(function (g) {
      gsap.from(g[0], { y: 36, autoAlpha: 0, duration: 0.8, ease: 'power3.out', stagger: 0.07, scrollTrigger: { trigger: g[1], start: 'top 84%', once: true }, clearProps: 'transform,opacity,visibility' });
    });
    ScrollTrigger.create({ trigger: '.num-grid', start: 'top 84%', once: true, onEnter: function () { $$('[data-count]').forEach(function (el) { countTo(el); }); } });
    // bento stagger
    gsap.from('.card', { y: 50, autoAlpha: 0, scale: 0.97, duration: 0.9, ease: 'power3.out', stagger: { each: 0.07, from: 'start' }, scrollTrigger: { trigger: '#bento', start: 'top 82%', once: true }, clearProps: 'transform,opacity,visibility' });
    // rounded clip reveals for pictures
    gsap.utils.toArray('.reveal-img, .slot figure img').forEach(function (el) {
      gsap.fromTo(el, { clipPath: 'inset(14% 14% 14% 14% round 28px)' }, { clipPath: 'inset(0% 0% 0% 0% round 16px)', duration: 1.1, ease: 'power3.out', scrollTrigger: { trigger: el, start: 'top 88%', once: true } });
    });
    // toy
    gsap.from('#lengthToy', { y: 50, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '#lengthToy', start: 'top 84%', once: true, onEnter: function () { if (window.PS_toy) window.PS_toy.grow(); } }, clearProps: 'transform,opacity,visibility' });
    // first aid panel and footer word
    gsap.from('.aid', { y: 60, autoAlpha: 0, duration: 0.9, ease: 'power3.out', scrollTrigger: { trigger: '.aid', start: 'top 98%', once: true }, clearProps: 'transform,opacity,visibility' });
    gsap.fromTo('.foot-big', { xPercent: 4 }, { xPercent: 0, ease: 'none', scrollTrigger: { trigger: '.foot', start: 'top bottom', end: 'bottom bottom', scrub: 0.6 } });
  });

  // below desktop: the anatomy block is a normal section
  mm.add('(max-width: 1023.98px) and (prefers-reduced-motion: no-preference), (max-height: 599.98px) and (prefers-reduced-motion: no-preference)', function () {
    gsap.from('.anatomy-head > *', { y: 30, autoAlpha: 0, duration: 0.8, stagger: 0.08, ease: 'power3.out', scrollTrigger: { trigger: '.anatomy', start: 'top 80%', once: true } });
    gsap.from('.callout', { y: 36, autoAlpha: 0, duration: 0.8, stagger: 0.1, ease: 'power3.out', scrollTrigger: { trigger: '.callouts', start: 'top 86%', once: true }, clearProps: 'transform,opacity,visibility' });
  });

  // desktop: timetable panels stick and stack
  mm.add('(min-width: 900px) and (min-height: 640px) and (prefers-reduced-motion: no-preference)', function () {
    root.classList.add('stack-on');
    var slots = gsap.utils.toArray('.slot');
    slots.forEach(function (s, i) {
      if (i === slots.length - 1) return;
      gsap.fromTo(s, { scale: 1, filter: 'brightness(1)' }, { scale: 1 - (slots.length - 1 - i) * 0.022, filter: 'brightness(0.6)', ease: 'none', scrollTrigger: { trigger: slots[i + 1], start: function () { return 'top ' + (108 + i * 14 + s.offsetHeight + 26) + 'px'; }, end: 'top ' + (108 + (i + 1) * 14) + 'px', scrub: true, invalidateOnRefresh: true } });
    });
    return function () { root.classList.remove('stack-on'); gsap.set(slots, { clearProps: 'all' }); };
  });

  // section link highlight (always)
  ['meet', 'today', 'myths', 'safety', 'tickets'].forEach(function (id) {
    ScrollTrigger.create({
      trigger: '#' + id, start: 'top 50%', end: 'bottom 50%',
      onToggle: function (self) { $$('.head-nav a[href="#' + id + '"]').forEach(function (a) { a.classList.toggle('is-here', self.isActive); }); }
    });
  });

  window.addEventListener('load', function () { ScrollTrigger.refresh(); });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { fitSnake(); ScrollTrigger.refresh(); });
})();
