/* Phoebe's Plumbing. Plain script, no build step. */
(function () {
  'use strict';
  var D = window.PP_DATA;
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var RM = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var G = window.gsap || null;
  var ST = window.ScrollTrigger || null;
  if (G && ST) { G.registerPlugin(ST); ST.config({ ignoreMobileResize: true }); }
  var ANIM = !!(G && ST && !RM);
  var isDesktop = function () { return window.innerWidth >= 1000; };

  var svcById = {};
  D.services.forEach(function (s) { svcById[s.id] = s; });
  var peso = function (n) { return '₱' + Math.round(n).toLocaleString('en-US'); };
  var range = function (lo, hi) { return lo === hi ? peso(lo) : peso(lo) + ' to ' + peso(hi); };
  var esc = function (s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); };
  var X_ICON = '<svg viewBox="0 0 16 16" aria-hidden="true"><path d="M3 3l10 10M13 3L3 13"/></svg>';
  var TICK = '<span class="tick" aria-hidden="true"><svg viewBox="0 0 20 20"><path d="M4.5 10.5l3.5 3.5 7.5-8"/></svg></span>';

  /* ---------- state and draft ---------- */
  var KEY = 'pp-plumbing-draft-1';
  var state = {
    quote: {}, emergency: false,
    room: 'bathroom', filter: 'all', sel: null,
    meter: { dpm: 30, preset: null, rate: 35 },
    book: { step: 1, day: '', slot: -1, name: '', brgy: '', town: '' },
    ticket: null, again: false
  };
  function saveDraft() {
    try { window.sessionStorage.setItem(KEY, JSON.stringify({ quote: state.quote, emergency: state.emergency, book: state.book })); } catch (e) { /* storage may be blocked */ }
  }
  function clearDraft() { try { window.sessionStorage.removeItem(KEY); } catch (e) { /* ignore */ } }
  function loadDraft() {
    var d = null;
    try { var raw = window.sessionStorage.getItem(KEY); d = raw ? JSON.parse(raw) : null; } catch (e) { d = null; }
    if (!d || typeof d !== 'object') return;
    if (d.quote && typeof d.quote === 'object') {
      Object.keys(d.quote).forEach(function (id) { var q = parseInt(d.quote[id], 10); if (svcById[id] && q >= 1 && q <= 5) state.quote[id] = q; });
    }
    state.emergency = !!d.emergency;
    if (d.book && typeof d.book === 'object') {
      var b = d.book;
      state.book.name = String(b.name || '').slice(0, 40);
      state.book.brgy = String(b.brgy || '').slice(0, 60);
      state.book.town = D.towns.indexOf(b.town) >= 0 ? b.town : '';
      state.book.day = typeof b.day === 'string' ? b.day : '';
      state.book.slot = (b.slot >= 0 && b.slot < 4) ? b.slot | 0 : -1;
      state.book.step = (b.step >= 1 && b.step <= 4) ? b.step | 0 : 1;
    }
  }

  /* ---------- small helpers ---------- */
  var toastT = 0;
  function toast(msg) {
    var t = $('#toast'); t.textContent = msg; t.classList.add('is-on');
    clearTimeout(toastT); toastT = setTimeout(function () { t.classList.remove('is-on'); }, 2800);
  }
  function goTo(id) {
    var el = document.getElementById(id); if (!el) return;
    el.scrollIntoView({ behavior: RM ? 'auto' : 'smooth', block: 'start' });
  }
  function tweenNum(el, to, fmt) {
    if (!el) return;
    if (!G || RM || !el._o) { el._o = { v: to }; el.textContent = fmt(to); return; }
    G.killTweensOf(el._o);
    G.to(el._o, { v: to, duration: 0.6, ease: 'power2.out', onUpdate: function () { el.textContent = fmt(el._o.v); }, onComplete: function () { el.textContent = fmt(to); } });
  }
  function debounce(fn, ms) { var t; return function () { clearTimeout(t); t = setTimeout(fn, ms); }; }

  /* ---------- quote ---------- */
  function quoteIds() { return Object.keys(state.quote); }
  /* The inspection fee is credited to the job, so it only counts when it is the only thing booked. */
  function inspectCredited() { return !!state.quote.inspect && quoteIds().length > 1; }
  function linePrice(id) { var s = svcById[id], q = state.quote[id]; return id === 'inspect' && inspectCredited() ? peso(s.lo) + ', credited to the job' : range(s.lo * q, s.hi * q); }
  function totals() {
    var lo = 0, hi = 0, n = 0;
    var credited = inspectCredited();
    quoteIds().forEach(function (id) { var q = state.quote[id], s = svcById[id]; n += q; if (id === 'inspect' && credited) return; lo += s.lo * q; hi += s.hi * q; });
    if (state.emergency) { lo += D.emergencyFee; hi += D.emergencyFee; }
    return { lo: lo, hi: hi, n: n };
  }
  function addJob(id, quiet) {
    var fresh = !state.quote[id];
    if (fresh) state.quote[id] = 1;
    if (!quiet) toast(fresh ? svcById[id].name + ' added to your quote.' : svcById[id].name + ' is already in your quote.');
    render();
    return fresh;
  }
  function removeJob(id) { delete state.quote[id]; render(); }
  function setEmergency(on) { state.emergency = !!on; render(); }

  function buildServices() {
    var host = $('#services'), html = '';
    D.groups.forEach(function (g) {
      html += '<div class="sgroup"><h3>' + g + '</h3><div class="sgrid" data-stagger>';
      D.services.filter(function (s) { return s.group === g; }).forEach(function (s) {
        html += '<div class="svc" data-svc="' + s.id + '"><label class="svc-label"><input type="checkbox" value="' + s.id + '">' + TICK +
          '<span class="svc-name">' + s.name + '</span><span class="svc-note">' + s.note + '</span><span class="svc-price">' + range(s.lo, s.hi) + '</span></label>' +
          '<div class="stepper" role="group" aria-label="How many: ' + s.name + '"><button type="button" data-step="-1" aria-label="One less">&minus;</button><output aria-live="polite">1</output><button type="button" data-step="1" aria-label="One more">+</button></div></div>';
      });
      html += '</div></div>';
    });
    host.innerHTML = html;
    host.addEventListener('change', function (e) {
      var cb = e.target; if (cb.type !== 'checkbox') return;
      if (cb.checked) state.quote[cb.value] = state.quote[cb.value] || 1; else delete state.quote[cb.value];
      render();
    });
    host.addEventListener('click', function (e) {
      var b = e.target.closest('[data-step]'); if (!b) return;
      var id = b.closest('.svc').getAttribute('data-svc');
      var q = (state.quote[id] || 1) + parseInt(b.getAttribute('data-step'), 10);
      state.quote[id] = Math.max(1, Math.min(5, q));
      render();
      var again = b.disabled ? b.parentNode.querySelector('button:not([disabled])') : b; if (again) again.focus();
    });
  }
  function lineHtml(id, cls) {
    var s = svcById[id], q = state.quote[id];
    return '<li><span class="' + (cls || 'ln-name') + '">' + s.name + (q > 1 ? ' &times; ' + q : '') + '</span><span class="ln-price">' + linePrice(id) + '</span>' +
      '<button type="button" class="ln-x" data-remove="' + id + '" aria-label="Remove ' + s.name + '">' + X_ICON + '</button></li>';
  }
  function renderQuote() {
    var ids = quoteIds(), t = totals();
    $$('.svc').forEach(function (c) {
      var id = c.getAttribute('data-svc'), q = state.quote[id] || 0;
      c.classList.toggle('is-on', q > 0);
      $('input', c).checked = q > 0;
      $('output', c).textContent = q || 1;
      var bs = $$('.stepper button', c); bs[0].disabled = q <= 1; bs[1].disabled = q >= 5;
    });
    $('#lines').innerHTML = ids.map(function (id) { return lineHtml(id); }).join('');
    $('#lines-empty').hidden = ids.length > 0;
    $('#tot-to').hidden = $('#tot-hi').hidden = t.lo === t.hi;
    tweenNum($('#tot-lo'), t.lo, peso); tweenNum($('#tot-hi'), t.hi, peso);
    $('#receipt-sum').textContent = t.n ? t.n + (t.n === 1 ? ' job, ' : ' jobs, ') + range(t.lo, t.hi) : (state.emergency ? 'Emergency on, no jobs ticked yet' : 'Nothing ticked yet');
    // booking step 1
    $('#bjobs').innerHTML = ids.map(function (id) {
      var s = svcById[id], q = state.quote[id];
      return '<li><span class="bj-t"><b>' + s.name + (q > 1 ? ' &times; ' + q : '') + '</b><span>' + linePrice(id) + '</span></span><button type="button" class="ln-x" data-remove="' + id + '" aria-label="Remove ' + s.name + '">' + X_ICON + '</button></li>';
    }).join('');
    $('#bjobs-empty').hidden = ids.length > 0;
    if (ids.length) $('#err-jobs').hidden = true;
    var sel = $('#job-add'), opts = '<option value="">Choose a job</option>';
    D.services.forEach(function (s) { if (!state.quote[s.id]) opts += '<option value="' + s.id + '">' + s.name + ', ' + range(s.lo, s.hi) + '</option>'; });
    sel.innerHTML = opts;
    // emergency, everywhere
    $$('[data-emergency-toggle]').forEach(function (c) { c.checked = state.emergency; });
    $$('.bar [data-emergency]').forEach(function (b) { b.classList.toggle('is-on', state.emergency); b.setAttribute('aria-pressed', state.emergency ? 'true' : 'false'); });
    $('#when-normal').hidden = state.emergency;
    $('#when-emergency').hidden = !state.emergency;
  }
  function wireQuote() {
    document.addEventListener('click', function (e) {
      var r = e.target.closest('[data-remove]'); if (!r) return;
      var list = r.closest('ul'), items = $$('[data-remove]', list), i = items.indexOf(r);
      removeJob(r.getAttribute('data-remove'));
      var next = $$('[data-remove]', list); (next[Math.min(i, next.length - 1)] || (list.id === 'bjobs' ? $('#job-add') : $('#book-list'))).focus();
    });
    document.addEventListener('change', function (e) {
      if (e.target.matches && e.target.matches('[data-emergency-toggle]')) {
        setEmergency(e.target.checked);
        toast(state.emergency ? 'Emergency visit on. ₱800 added.' : 'Emergency visit off.');
      }
    });
    $('#job-add').addEventListener('change', function () { if (this.value) { addJob(this.value, true); $('#job-add').focus(); } });
    $('#book-list').addEventListener('click', function () { collapseReceipt(); goBook(); });
    $('#receipt-bar').addEventListener('click', function () {
      var r = $('#receipt'), open = !r.classList.contains('is-open');
      r.classList.toggle('is-open', open); this.setAttribute('aria-expanded', open ? 'true' : 'false');
    });
    $$('[data-emergency]').forEach(function (b) {
      b.addEventListener('click', function () {
        var fresh = !!state.ticket && !state.again;
        setEmergency(true);
        goBook();
        toast(fresh ? 'New emergency request started. Close the main valve first.' : 'Emergency visit on. Close the main valve first.');
      });
    });
  }
  function collapseReceipt() { $('#receipt').classList.remove('is-open'); $('#receipt-bar').setAttribute('aria-expanded', 'false'); }

  /* ---------- first aid band ---------- */
  function wireAid() {
    var boxes = $$('#steps input');
    var upd = function () {
      var n = boxes.filter(function (b) { return b.checked; }).length;
      $('#aid-text').textContent = n + ' of 4 done';
      $('#aid-bar').style.width = (n * 25) + '%';
    };
    boxes.forEach(function (b) { b.addEventListener('change', upd); });
    upd();
  }

  /* ---------- problem finder ---------- */
  var lastOpener = null;
  function roomItems() {
    return D.rooms[state.room].items.map(function (it, i) { return { id: it.id, x: it.x, y: it.y, n: i + 1, p: D.problems[it.id] }; });
  }
  function visibleItems() {
    return roomItems().filter(function (it) { return state.filter === 'all' || it.p.tag === state.filter; });
  }
  function renderFinder() {
    var items = roomItems(), vis = visibleItems();
    if (state.sel && !vis.some(function (i) { return i.id === state.sel; })) state.sel = null;
    $$('.tab').forEach(function (t) { t.setAttribute('aria-pressed', t.getAttribute('data-room') === state.room ? 'true' : 'false'); });
    $$('#filters .chip').forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-filter') === state.filter ? 'true' : 'false'); });
    $('#stage-bathroom').classList.toggle('is-on', state.room === 'bathroom');
    $('#stage-kitchen').classList.toggle('is-on', state.room === 'kitchen');
    $('#spots').innerHTML = items.filter(function (i) { return i.x != null; }).map(function (i) {
      var on = vis.some(function (v) { return v.id === i.id; });
      return '<button type="button" class="spot' + (on ? '' : ' is-dim') + '" data-pick="' + i.id + '" style="left:' + i.x + '%;top:' + i.y + '%" aria-pressed="' + (state.sel === i.id) + '" aria-label="' + i.n + ', ' + esc(i.p.title) + '"' + (on ? '' : ' tabindex="-1"') + '>' + i.n + '</button>';
    }).join('');
    $('#problems').innerHTML = vis.map(function (i) {
      return '<li><button type="button" class="problem" data-pick="' + i.id + '" aria-pressed="' + (state.sel === i.id) + '"><span class="pn">' + i.n + '</span><span class="pt">' + esc(i.p.title) + '</span>' +
        (i.p.emergency ? '<span class="pe">Emergency</span>' : '<span class="pp">from ' + peso(i.p.lo) + '</span>') + '</button></li>';
    }).join('') || '<li class="empty">Nothing in this room for that filter. Try the other room.</li>';
    var inner = $('#stage-inner'), cur = state.sel && items.filter(function (i) { return i.id === state.sel; })[0];
    if (cur && cur.x != null) {
      /* Zoom towards the chosen spot, but never so far that another spot is pushed past the photo edge. */
      var sw = $('#stage').clientWidth || 340, sh = $('#stage').clientHeight || 255, mx = 30 / sw * 100, my = 30 / sh * 100, z = 1.12;
      var fits = function (k) { return items.every(function (i) { if (i.x == null) return true; var nx = cur.x + (i.x - cur.x) * k, ny = cur.y + (i.y - cur.y) * k; return nx >= mx && nx <= 100 - mx && ny >= my && ny <= 100 - my; }); };
      while (z > 1.001 && !fits(z)) z -= 0.02;
      inner.style.transformOrigin = cur.x + '% ' + cur.y + '%'; inner.style.transform = z > 1.001 ? 'scale(' + z.toFixed(2) + ')' : 'none';
    }
    else inner.style.transform = 'none';
    renderPanel();
  }
  function renderPanel() {
    var host = $('#fpanel');
    if (!state.sel) {
      var hasI = !!state.quote.inspect;
      host.innerHTML = '<div class="fp-idle"><p class="fp-empty"><i aria-hidden="true"></i><span>Pick a spot on the photo or a problem from the list.</span></p>' +
        '<div class="fp-more"><p class="fp-l">Each answer gives you</p><ul class="fp-gets">' +
        '<li><b>What it probably is</b><span>The usual cause, in plain words.</span></li>' +
        '<li><b>What to do right now</b><span>Three steps that limit the damage before anyone arrives.</span></li>' +
        '<li><b>What not to do</b><span>The common mistake that makes it worse.</span></li>' +
        '<li><b>A sample price range</b><span>Labour in pesos, ready to add to your quote.</span></li></ul>' +
        '<div class="fp-unsure"><p><b>Not on the photo or the list?</b> Book an inspection. It is ' + peso(D.inspection) + ' and is credited to the job.</p>' +
        '<button type="button" class="btn btn-ghost" data-fadd="inspect"' + (hasI ? ' disabled' : '') + '>' + (hasI ? 'Inspection in your quote' : 'Add an inspection') + '</button></div></div></div>';
      return;
    }
    var vis = visibleItems(), idx = -1;
    vis.forEach(function (i, k) { if (i.id === state.sel) idx = k; });
    var it = vis[idx], p = it.p, inQ = !!state.quote[p.service];
    host.innerHTML =
      '<div class="fp-in"><div class="fp-head"><span class="tag">' + D.tags[p.tag] + '</span>' + (p.emergency ? '<span class="tag tag-em">Emergency</span>' : '') +
      '<div class="fp-nav"><button type="button" class="ibtn" data-nav="-1" aria-label="Previous problem"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M12 4l-6 6 6 6"/></svg></button>' +
      '<span class="fp-count">' + (idx + 1) + ' of ' + vis.length + '</span>' +
      '<button type="button" class="ibtn" data-nav="1" aria-label="Next problem"><svg viewBox="0 0 20 20" aria-hidden="true"><path d="M8 4l6 6-6 6"/></svg></button>' +
      '<button type="button" class="ibtn" data-close aria-label="Close">' + X_ICON.replace('viewBox="0 0 16 16"', 'viewBox="-2 -2 20 20"') + '</button></div></div>' +
      '<h3 id="fp-title" tabindex="-1">' + esc(p.title) + '</h3><p class="fp-where">' + esc(p.where) + '</p>' +
      '<div class="fp-sec"><p class="fp-l">Probably</p><p>' + esc(p.probably) + '</p></div>' +
      '<div class="fp-sec"><p class="fp-l">Do this now</p><ol class="fp-now">' + p.now.map(function (s) { return '<li><span>' + esc(s) + '</span></li>'; }).join('') + '</ol></div>' +
      '<div class="fp-sec"><p class="fp-l">Do not</p><p class="fp-dont">' + esc(p.dont) + '</p></div>' +
      '<div class="fp-sec"><p class="fp-l">Sample price range</p><p class="fp-price">' + range(p.lo, p.hi) + (p.priceNote ? '<small>' + esc(p.priceNote) + '</small>' : '') + '</p></div>' +
      '<div class="fp-actions"><button type="button" class="btn btn-ghost" data-fadd="' + p.service + '"' + (inQ ? ' disabled' : '') + '>' + (inQ ? 'In your quote' : 'Add to my quote') + '</button>' +
      (p.emergency ? '<button type="button" class="btn btn-copper" data-fem="' + p.service + '">Request an emergency visit</button>' : '<button type="button" class="btn btn-copper" data-fbook="' + p.service + '">Book this</button>') + '</div></div>';
  }
  function pick(id, opener, viaNav) {
    if (opener) lastOpener = { id: id, spot: opener.classList.contains('spot') };
    state.sel = id; renderFinder();
    var inn = $('.fp-in');
    if (ANIM && inn) G.fromTo(inn, { x: viaNav ? 28 * viaNav : 28, opacity: 0 }, { x: 0, opacity: 1, duration: 0.45, ease: 'power3.out', clearProps: 'transform' });
    var h = $('#fp-title'); if (h) h.focus({ preventScroll: true });
    if (!isDesktop() && !viaNav) {
      /* On a phone the panel sits between the photo and the list. Bring its top to just under the header
         when it is hidden there or picked from the list, and into view when it is below the fold. */
      var r = $('#fpanel').getBoundingClientRect(), under = $('#bar').getBoundingClientRect().bottom + 12;
      var fromList = !!(opener && !opener.classList.contains('spot'));
      if (fromList || r.top < under) { if (Math.abs(r.top - under) > 6) window.scrollBy({ top: r.top - under, behavior: RM ? 'auto' : 'smooth' }); }
      else if (r.top > window.innerHeight * 0.55) window.scrollBy({ top: r.top - window.innerHeight * 0.42, behavior: RM ? 'auto' : 'smooth' });
    }
  }
  function closePanel() {
    var back = lastOpener; state.sel = null; renderFinder();
    var el = back && ($('.' + (back.spot ? 'spot' : 'problem') + '[data-pick="' + back.id + '"]') || $('.problem[data-pick="' + back.id + '"]'));
    (el || $('#problems button') || $('.tab')).focus({ preventScroll: true });
  }
  function navPanel(dir) {
    var vis = visibleItems(), idx = -1; vis.forEach(function (i, k) { if (i.id === state.sel) idx = k; });
    if (idx < 0 || vis.length < 2) return;
    var keep = document.activeElement && document.activeElement.getAttribute && document.activeElement.getAttribute('data-nav');
    pick(vis[(idx + dir + vis.length) % vis.length].id, null, dir);
    if (keep) { var b = $('[data-nav="' + keep + '"]'); if (b) b.focus({ preventScroll: true }); }
  }
  function setFilter(f) { state.filter = f; renderFinder(); }
  function wireFinder() {
    var app = $('#finder-app');
    app.addEventListener('click', function (e) {
      var t = e.target.closest('button'); if (!t) return;
      if (t.hasAttribute('data-room')) { state.room = t.getAttribute('data-room'); state.sel = null; renderFinder(); }
      else if (t.hasAttribute('data-filter')) setFilter(t.getAttribute('data-filter'));
      else if (t.hasAttribute('data-pick')) { var id = t.getAttribute('data-pick'); if (state.sel === id) closePanel(); else pick(id, t); }
      else if (t.hasAttribute('data-nav')) navPanel(parseInt(t.getAttribute('data-nav'), 10));
      else if (t.hasAttribute('data-close')) closePanel();
      else if (t.hasAttribute('data-fadd')) { addJob(t.getAttribute('data-fadd')); var b = $('[data-fbook],[data-fem]') || $('#problems button'); if (b) b.focus({ preventScroll: true }); }
      else if (t.hasAttribute('data-fbook')) { addJob(t.getAttribute('data-fbook'), true); goBook(); }
      else if (t.hasAttribute('data-fem')) { state.emergency = true; addJob(t.getAttribute('data-fem'), true); goBook(); toast('Emergency visit on. Close the main valve first.'); }
    });
    app.addEventListener('keydown', function (e) {
      if (!state.sel) return;
      if (e.key === 'Escape') { e.preventDefault(); closePanel(); }
      else if (e.key === 'ArrowRight') { e.preventDefault(); navPanel(1); }
      else if (e.key === 'ArrowLeft') { e.preventDefault(); navPanel(-1); }
    });
    $$('[data-go-filter]').forEach(function (b) {
      b.addEventListener('click', function () {
        setFilter(b.getAttribute('data-go-filter'));
        goTo('finder');
        var f = $('#filters [aria-pressed="true"]'); if (f) f.focus({ preventScroll: true });
      });
    });
  }

  /* ---------- leak meter ---------- */
  var PRESETS = { slow: { dpm: 20 }, fast: { dpm: 120 }, stream: { lpd: 720, label: 'Thin stream, 0.5 litres a minute', short: '0.5 litres a minute' }, toilet: { lpd: 700, label: 'Running toilet, 700 litres a day', short: '700 litres a day' } };
  function meterCalc() {
    var m = state.meter, pr = m.preset && PRESETS[m.preset];
    var lpd = pr && pr.lpd ? pr.lpd : m.dpm * 1440 / 4000;
    return { lpd: lpd, lpm: lpd * 30, cost: lpd * 30 / 1000 * m.rate, pails: lpd / 16 };
  }
  var fmtL = function (v) { return v < 100 ? (Math.round(v * 10) / 10).toFixed(1) : Math.round(v).toLocaleString('en-US'); };
  var fmtI = function (v) { return Math.round(v).toLocaleString('en-US'); };
  var srMeter = debounce(function () {
    var c = meterCalc();
    $('#meter-sr').textContent = fmtL(c.lpd) + ' litres a day, ' + fmtI(c.lpm) + ' litres a month, ' + fmtI(c.cost) + ' pesos a month.';
  }, 700);
  function renderMeter() {
    var m = state.meter, c = meterCalc(), pr = m.preset && PRESETS[m.preset];
    var label = pr && pr.label ? pr.label : m.dpm + (m.dpm === 1 ? ' drip a minute' : ' drips a minute');
    var sl = $('#dpm');
    sl.value = m.dpm; sl.style.setProperty('--p', ((m.dpm - 1) / 119 * 100) + '%');
    sl.setAttribute('aria-valuetext', pr && pr.label ? label + '. Move the slider to go back to counting drips.' : label);
    $('#dpm-out').textContent = pr && pr.short ? pr.short : label; $('#meter-rate-pill').textContent = label;
    $('#dpm-l').textContent = m.preset === 'stream' ? 'Thin stream' : m.preset === 'toilet' ? 'Running toilet' : 'Drip rate';
    $('#fix-drip').textContent = m.preset === 'toilet' ? 'Fix this running toilet' : m.preset === 'stream' ? 'Fix this leak' : 'Fix this drip';
    $$('[data-preset]').forEach(function (b) { b.setAttribute('aria-pressed', b.getAttribute('data-preset') === m.preset ? 'true' : 'false'); });
    tweenNum($('#ro-day'), c.lpd, fmtL); tweenNum($('#ro-month'), c.lpm, fmtI); tweenNum($('#ro-cost'), c.cost, peso);
    $('#pails-n').textContent = c.pails < 10 ? (Math.round(c.pails * 10) / 10).toFixed(1) : fmtI(c.pails);
    $$('#pails .pf').forEach(function (r, i) { r.style.transform = 'scaleY(' + Math.max(0, Math.min(1, c.pails - i)).toFixed(3) + ')'; });
    var more = $('#pails-more'), extra = Math.round(c.pails - 12);
    more.hidden = extra < 1; if (extra >= 1) more.textContent = 'and ' + extra + ' more';
    srMeter(); restartDrip();
  }
  var dripT = 0, meterSeen = false, dropPos = { x: 0, y: 0, h: 0 };
  function placeDrop() {
    var box = $('#meter-photo'), img = $('img', box), w = box.clientWidth, h = box.clientHeight; if (!w || !h) return;
    var py = parseFloat((getComputedStyle(img).objectPosition || '50% 50%').split(' ')[1]) / 100; if (isNaN(py)) py = 0.5;
    var sc = Math.max(w / 1280, h / 1707), dw = 1280 * sc, dh = 1707 * sc;
    dropPos.x = (w - dw) * 0.5 + 0.414 * dw; dropPos.y = (h - dh) * py + 0.775 * dh; dropPos.h = h;
    [$('#drop'), $('#stream')].forEach(function (el) { el.style.left = dropPos.x + 'px'; el.style.top = dropPos.y + 'px'; });
  }
  function restartDrip() {
    clearTimeout(dripT);
    var c = meterCalc(), dpm = c.lpd * 4000 / 1440, stream = dpm > 200;
    $('#stream').classList.toggle('is-on', stream);
    if (!ANIM || !meterSeen || stream) return;
    var gap = Math.max(380, 60000 / dpm);
    dripT = setTimeout(function fall() {
      var drop = $('#drop');
      G.fromTo(drop, { y: 0, opacity: 1, scaleY: 0.8 }, { y: dropPos.h - dropPos.y + 24, scaleY: 1.2, duration: 0.5, ease: 'power2.in', overwrite: true, onComplete: function () { G.set(drop, { opacity: 0 }); } });
      dripT = setTimeout(fall, gap);
    }, Math.min(gap, 500));
  }
  function wireMeter() {
    var pails = '';
    for (var i = 0; i < 12; i++) {
      pails += '<svg class="pail" viewBox="0 0 28 36"><defs><clipPath id="pc' + i + '"><path d="M4.5 10 L7 31.5 Q7.3 34 9.8 34 H18.2 Q20.7 34 21 31.5 L23.5 10 Z"/></clipPath></defs>' +
        '<path class="ph" d="M4.5 10 Q14 -5 23.5 10"/><g clip-path="url(#pc' + i + ')"><rect class="pf" x="3" y="11" width="22" height="23"/></g>' +
        '<path class="po" d="M4.5 10 L7 31.5 Q7.3 34 9.8 34 H18.2 Q20.7 34 21 31.5 L23.5 10 Z"/></svg>';
    }
    $('#pails').innerHTML = pails;
    $('#dpm').addEventListener('input', function () { state.meter.dpm = Math.max(1, Math.min(120, parseInt(this.value, 10) || 1)); state.meter.preset = state.meter.dpm === 20 ? 'slow' : state.meter.dpm === 120 ? 'fast' : null; renderMeter(); });
    $$('[data-preset]').forEach(function (b) {
      b.addEventListener('click', function () {
        var k = b.getAttribute('data-preset'); state.meter.preset = k;
        state.meter.dpm = PRESETS[k].dpm || 120; renderMeter();
      });
    });
    var rate = $('#rate');
    rate.addEventListener('input', function () { var v = parseFloat(this.value); if (v >= 1 && v <= 500) { state.meter.rate = v; renderMeter(); } });
    rate.addEventListener('change', function () { var v = parseFloat(this.value); if (isNaN(v)) v = 35; v = Math.max(1, Math.min(500, v)); state.meter.rate = v; this.value = v; renderMeter(); });
    $('#fix-drip').addEventListener('click', function () { addJob(state.meter.preset === 'toilet' ? 'flush' : 'tap'); });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { meterSeen = en[0].isIntersecting; placeDrop(); restartDrip(); }, { threshold: 0.1 }).observe($('#meter-photo'));
    } else meterSeen = true;
  }

  /* ---------- booking ---------- */
  var DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  var MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var STEP_NAMES = ['Jobs', 'When', 'You', 'Review'];
  var dayList = [];
  function iso(d) { return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2); }
  function dayLong(v) { var p = v.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]); return DAYS[d.getDay()] + ', ' + d.getDate() + ' ' + MONTHS[d.getMonth()]; }
  function buildBooking() {
    var html = '', now = new Date();
    for (var i = 1; i <= 14; i++) {
      var d = new Date(now.getFullYear(), now.getMonth(), now.getDate() + i), v = iso(d); dayList.push(v);
      html += '<label class="pick"><input type="radio" name="day" value="' + v + '" aria-label="' + dayLong(v) + '"><span><small>' + DAYS[d.getDay()].slice(0, 3) + '</small><b>' + d.getDate() + '</b><small>' + MONTHS[d.getMonth()].slice(0, 3) + '</small></span></label>';
    }
    $('#days').innerHTML = html;
    $('#slots').innerHTML = D.slotShort.map(function (s, k) { return '<label class="pick"><input type="radio" name="slot" value="' + k + '" aria-label="' + D.slots[k] + '"><span>' + s + '</span></label>'; }).join('');
    if (dayList.indexOf(state.book.day) < 0) state.book.day = '';
  }
  function whenText() {
    if (state.emergency) return 'Emergency: next available today';
    if (!state.book.day || state.book.slot < 0) return 'Not picked yet';
    return dayLong(state.book.day) + ', ' + D.slots[state.book.slot];
  }
  function jobsText(sep) { return quoteIds().map(function (id) { var q = state.quote[id]; return svcById[id].name + (q > 1 ? ' x ' + q : ''); }).join(sep); }
  function renderBooking() {
    var b = state.book;
    $$('#bsteps li').forEach(function (li) {
      var s = +li.getAttribute('data-s');
      li.classList.toggle('is-done', s < b.step); li.classList.toggle('is-now', s === b.step);
      if (s === b.step) li.setAttribute('aria-current', 'step'); else li.removeAttribute('aria-current');
    });
    $$('.bpanel').forEach(function (p) { p.hidden = +p.getAttribute('data-step') !== b.step; });
    $('#b-back').style.visibility = b.step === 1 ? 'hidden' : 'visible';
    $('#b-next').textContent = b.step === 4 ? 'Confirm booking' : 'Next';
    $$('#days input').forEach(function (r) { r.checked = r.value === b.day; });
    $$('#slots input').forEach(function (r) { r.checked = +r.value === b.slot; });
    if (document.activeElement !== $('#f-name')) $('#f-name').value = b.name;
    if (document.activeElement !== $('#f-brgy')) $('#f-brgy').value = b.brgy;
    $('#f-town').value = b.town;
    $$('[data-town]').forEach(function (c) { c.setAttribute('aria-pressed', c.getAttribute('data-town') === b.town ? 'true' : 'false'); });
    var t = totals(), n = quoteIds().length;
    $('#bsum-rows').innerHTML =
      '<div><dt>Jobs</dt><dd>' + (n ? esc(jobsText(', ')) : 'None yet') + '</dd></div>' +
      '<div><dt>When</dt><dd>' + (state.emergency ? 'Emergency: next available today' : (b.day && b.slot >= 0 ? esc(whenText()) : b.day ? dayLong(b.day) + ', time not picked' : 'Not picked yet')) + '</dd></div>' +
      '<div><dt>Where</dt><dd>' + (b.town ? esc((b.brgy.trim() ? 'Barangay ' + b.brgy.trim() + ', ' : '') + b.town) : 'Not given yet') + '</dd></div>' +
      '<div><dt>Estimated range</dt><dd class="big">' + (n || state.emergency ? range(t.lo, t.hi) : 'Add a job') + '</dd></div>';
    var onlyTicket = !!state.ticket && !state.again;
    $('#bsum').hidden = onlyTicket;
    $('#book-grid').classList.toggle('is-ticket', onlyTicket);
    if (b.step === 4) {
      $('#review').innerHTML =
        '<div><dt>Jobs</dt><dd>' + (n ? esc(jobsText(', ')) : 'None yet') + '</dd><button type="button" class="edit" data-edit="1" aria-label="Edit jobs">Edit</button></div>' +
        '<div><dt>When</dt><dd>' + esc(whenText()) + '</dd><button type="button" class="edit" data-edit="2" aria-label="Edit day and time">Edit</button></div>' +
        '<div><dt>Where</dt><dd>' + esc(b.name.trim()) + ', Barangay ' + esc(b.brgy.trim()) + ', ' + esc(b.town) + '</dd><button type="button" class="edit" data-edit="3" aria-label="Edit your details">Edit</button></div>' +
        '<div><dt>Estimated range</dt><dd class="big">' + range(t.lo, t.hi) + '</dd><dd class="note">' + (state.emergency ? 'Includes the ₱800 emergency fee. ' : '') + 'Inspection ₱350, credited when you go ahead. Parts are quoted on site.</dd></div>';
    }
    setHead(state.ticket && !state.again ? 'Here is your booking ticket.' : 'Pick a day and a time.');
  }
  var headNow = '';
  function setHead(text) {
    if (text === headNow) return; headNow = text;
    var h = $('#book h2'); if (!h) return;
    ($('.rise > span', h) || h).textContent = text;
  }
  function setStep(n, focus) {
    state.book.step = n; render();
    if (focus) {
      var lg = $('.bpanel[data-step="' + n + '"] legend'); if (lg) lg.focus({ preventScroll: true });
      $('#book-sr').textContent = 'Step ' + n + ' of 4: ' + STEP_NAMES[n - 1];
      var p = $('.bpanel[data-step="' + n + '"]');
      if (ANIM && p) G.fromTo(p, { x: 20, opacity: 0 }, { x: 0, opacity: 1, duration: 0.4, ease: 'power3.out', clearProps: 'transform,opacity' });
      var r = $('#booking').getBoundingClientRect(); if (r.top < 0) goTo('book');
    }
  }
  function showErr(id, on, field) {
    $('#' + id).hidden = !on;
    if (field) { if (on) field.setAttribute('aria-invalid', 'true'); else field.removeAttribute('aria-invalid'); }
    return on;
  }
  /* Silent check of one step, used before the review and the ticket so no step can be skipped. */
  function stepOk(step) {
    var b = state.book;
    if (step === 1) return quoteIds().length > 0;
    if (step === 2) return state.emergency || (!!b.day && b.slot >= 0);
    if (step === 3) return !!(b.town && b.brgy.trim() && b.name.trim());
    return true;
  }
  function firstBadStep(upTo) { for (var s = 1; s < upTo; s++) if (!stepOk(s)) return s; return 0; }
  function advance() {
    var s = state.book.step;
    if (!validate(s)) return;
    var bad = firstBadStep(s + 1);
    if (bad) { setStep(bad, true); validate(bad); return; }
    if (s < 4) setStep(s + 1, true); else submitBooking();
  }
  function validate(step) {
    var b = state.book, bad = null;
    if (step === 1) { if (showErr('err-jobs', !quoteIds().length)) bad = $('#job-add'); }
    if (step === 2 && !state.emergency) {
      if (showErr('err-slot', b.slot < 0)) bad = $('#slots input');
      if (showErr('err-day', !b.day)) bad = $('#days input');
    }
    if (step === 3) {
      if (showErr('err-town', !b.town, $('#f-town'))) bad = $('#f-town');
      if (showErr('err-brgy', !b.brgy.trim(), $('#f-brgy'))) bad = $('#f-brgy');
      if (showErr('err-name', !b.name.trim(), $('#f-name'))) bad = $('#f-name');
    }
    if (bad) { bad.focus(); return false; }
    return true;
  }
  function goBook() {
    /* A confirmed ticket stays on the page as the earlier booking while a new one is filled in. */
    if (state.ticket && !state.again) { state.again = true; renderTicket(false); }
    state.book.step = quoteIds().length ? Math.max(2, state.book.step === 1 ? 2 : state.book.step) : 1;
    state.book.step = firstBadStep(state.book.step) || state.book.step;
    render();
    goTo('book');
    var lg = $('.bpanel[data-step="' + state.book.step + '"] legend');
    if (lg) lg.focus({ preventScroll: true });
  }
  function makeRef() {
    var a = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789', s = '';
    for (var i = 0; i < 5; i++) s += a.charAt(Math.floor(Math.random() * a.length));
    return 'PP-' + s;
  }
  function ticketText(t) {
    return ["Phoebe's Plumbing booking (demonstration)", 'Reference: ' + t.ref, 'Name: ' + t.name, 'Where: Barangay ' + t.brgy + ', ' + t.town, 'Jobs: ' + t.jobs, 'When: ' + t.when,
      'Estimated range: ' + t.range + (t.emergency ? ' (includes the ₱800 emergency fee)' : ''), 'Inspection ₱350, credited when you go ahead. Parts are quoted on site.', 'While you wait:'].concat(t.wait.map(function (w) { return '- ' + w; })).concat(['This is a demonstration. Nothing was sent.']).join('\n');
  }
  function submitBooking() {
    var t = totals(), b = state.book;
    state.ticket = { ref: makeRef(), name: b.name.trim(), brgy: b.brgy.trim(), town: b.town, jobs: jobsText(', '), when: whenText(), range: range(t.lo, t.hi), emergency: state.emergency, wait: state.emergency ? D.waitEmergency : D.waitNormal };
    /* The ticket keeps its own copy. The quote and the form start clean so later picks belong to a new booking. */
    state.quote = {}; state.emergency = false; state.again = false;
    state.book = { step: 1, day: '', slot: -1, name: '', brgy: '', town: '' };
    $('#f-name').value = ''; $('#f-brgy').value = '';
    renderTicket(true); render(); clearDraft();
  }
  function renderTicket(fresh) {
    var t = state.ticket, wrap = $('#ticket-wrap'), form = $('#book-form');
    form.hidden = !!t && !state.again; wrap.hidden = !t;
    wrap.classList.toggle('is-earlier', !!t && state.again);
    if (!t) { wrap.innerHTML = ''; return; }
    wrap.innerHTML = '<div class="ticket" id="ticket" tabindex="-1" role="group" aria-label="Booking confirmation">' +
      '<p class="t-label">' + (state.again ? 'Your earlier booking' : 'Booking reference') + '</p><p class="t-ref" id="t-ref">' + t.ref + '</p><p class="t-hello">Thank you, ' + esc(t.name) + '. This is your visit.</p>' +
      '<div class="t-tear" aria-hidden="true"></div>' +
      '<dl class="t-rows"><div><dt>Jobs</dt><dd>' + esc(t.jobs) + '</dd></div><div><dt>When</dt><dd>' + esc(t.when) + '</dd></div><div><dt>Where</dt><dd>Barangay ' + esc(t.brgy) + ', ' + esc(t.town) + '</dd></div>' +
      '<div><dt>Estimated range</dt><dd class="big">' + t.range + '</dd><dd class="note">' + (t.emergency ? 'Includes the ₱800 emergency fee. ' : '') + 'Inspection ₱350, credited when you go ahead.</dd></div></dl>' +
      '<div class="t-wait"><h4>While you wait</h4><ul>' + t.wait.map(function (w) { return '<li>' + esc(w) + '</li>'; }).join('') + '</ul></div>' +
      '<div class="t-actions"><button type="button" class="btn btn-copper" id="t-copy">Copy details</button><button type="button" class="btn btn-ghost" id="t-again">' + (state.again ? 'Remove this ticket' : 'Start again') + '</button></div>' +
      '<p class="t-demo">This is a demonstration. Nothing was sent.</p></div>';
    var tk = $('#ticket');
    if (fresh) {
      if (ANIM) G.fromTo(tk, { y: -tk.offsetHeight - 20 }, { y: 0, duration: 1.2, ease: 'power2.out', clearProps: 'transform' });
      tk.focus({ preventScroll: true });
      $('#book-sr').textContent = 'Booking confirmed. Reference ' + t.ref + '. This is a demonstration. Nothing was sent.';
      goTo('book');
    }
    $('#t-copy').addEventListener('click', function () {
      var btn = this, text = ticketText(t);
      var fallback = function () {
        try { var r = document.createRange(); r.selectNodeContents(tk); var s = window.getSelection(); s.removeAllRanges(); s.addRange(r); } catch (e) { /* ignore */ }
        btn.textContent = 'Select and copy';
      };
      try {
        if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text).then(function () { btn.textContent = 'Copied'; }, fallback);
        else fallback();
      } catch (e) { fallback(); }
    });
    $('#t-again').addEventListener('click', function () {
      if (state.again) { state.ticket = null; state.again = false; renderTicket(false); render(); $('#b-next').focus({ preventScroll: true }); return; }
      state.ticket = null; state.quote = {}; state.emergency = false;
      state.book = { step: 1, day: '', slot: -1, name: '', brgy: '', town: '' };
      clearDraft(); renderTicket(false); render();
      goTo('book'); var lg = $('.bpanel[data-step="1"] legend'); if (lg) lg.focus({ preventScroll: true });
    });
  }
  function wireBooking() {
    var form = $('#book-form');
    /* Next is a plain button with a click handler: a sandboxed frame without allow-forms never fires submit. */
    form.addEventListener('submit', function (e) { e.preventDefault(); });
    $('#b-next').addEventListener('click', advance);
    form.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && e.target.matches && e.target.matches('input[type="text"]')) { e.preventDefault(); advance(); }
    });
    $('#b-back').addEventListener('click', function () { if (state.book.step > 1) setStep(state.book.step - 1, true); });
    form.addEventListener('change', function (e) {
      var t = e.target;
      if (t.name === 'day') { state.book.day = t.value; showErr('err-day', false); render(); }
      else if (t.name === 'slot') { state.book.slot = +t.value; showErr('err-slot', false); render(); }
      else if (t.id === 'f-town') { state.book.town = t.value; if (t.value) showErr('err-town', false, t); render(); }
    });
    form.addEventListener('input', function (e) {
      var t = e.target;
      if (t.id === 'f-name') { state.book.name = t.value; if (t.value.trim()) showErr('err-name', false, t); saveDraft(); }
      else if (t.id === 'f-brgy') { state.book.brgy = t.value; if (t.value.trim()) showErr('err-brgy', false, t); render(); }
    });
    form.addEventListener('click', function (e) { var ed = e.target.closest('[data-edit]'); if (ed) setStep(+ed.getAttribute('data-edit'), true); });
    $$('[data-town]').forEach(function (c) {
      c.addEventListener('click', function () {
        var town = c.getAttribute('data-town'); state.book.town = state.book.town === town ? '' : town;
        if (state.book.town) { showErr('err-town', false, $('#f-town')); toast(town + ' set for your booking.'); }
        render();
      });
    });
  }

  /* ---------- faq, menu, dock ---------- */
  function wireFaq() {
    $$('#faq .q button').forEach(function (b) {
      b.addEventListener('click', function () {
        var open = b.getAttribute('aria-expanded') !== 'true', a = document.getElementById(b.getAttribute('aria-controls')), q = b.closest('.q');
        b.setAttribute('aria-expanded', open ? 'true' : 'false'); q.classList.toggle('is-open', open);
        if (!ANIM) { a.hidden = !open; return; }
        G.killTweensOf(a);
        if (open) { a.hidden = false; G.fromTo(a, { height: 0 }, { height: 'auto', duration: 0.45, ease: 'power3.out', clearProps: 'height' }); }
        else G.to(a, { height: 0, duration: 0.35, ease: 'power2.inOut', onComplete: function () { a.hidden = true; G.set(a, { clearProps: 'height' }); } });
      });
    });
  }
  function wireMenu() {
    var btn = $('#menu-btn'), sheet = $('#sheet');
    var set = function (open) {
      btn.setAttribute('aria-expanded', open ? 'true' : 'false'); sheet.hidden = !open;
      if (open && ANIM) G.fromTo(sheet, { y: -12, opacity: 0 }, { y: 0, opacity: 1, duration: 0.3, ease: 'power3.out', clearProps: 'transform,opacity' });
    };
    btn.addEventListener('click', function () { set(sheet.hidden); if (!sheet.hidden) $('a', sheet).focus(); });
    sheet.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !sheet.hidden) { set(false); btn.focus(); } });
    document.addEventListener('click', function (e) { if (!sheet.hidden && !e.target.closest('#sheet,#menu-btn')) set(false); });
    window.addEventListener('resize', function () { if (isDesktop() && !sheet.hidden) set(false); });
  }
  function wireDock() {
    if (!('IntersectionObserver' in window)) return;
    new IntersectionObserver(function (en) { $('#dock').classList.toggle('is-hidden', en[0].isIntersecting); }, { rootMargin: '0px 0px -25% 0px' }).observe($('#booking'));
    new IntersectionObserver(function (en) {
      var on = en[0].isIntersecting; $('#receipt').classList.toggle('is-shown', on); if (!on) collapseReceipt();
    }, { rootMargin: '-40% 0px -40% 0px' }).observe($('#prices'));
  }

  /* ---------- pipe spine ---------- */
  var spine = { len: 0, ys: [], fits: [], p: { v: 0 }, N: 400, ready: false };
  function buildSpine() {
    var svg = $('#spine-svg'), bg = $('#spine-bg'), line = $('#spine-line'), sy = window.scrollY || window.pageYOffset;
    var secs = $$('[data-n]'); if (!secs.length) return;
    var wl = $('#top .wrap').getBoundingClientRect().left, desk = isDesktop();
    var xa = desk ? Math.max(24, wl - 56) : 9, xb = desk ? Math.max(24, wl - 30) : 9, r = 11;
    var x = xa, d = 'M' + x + ' 46', fits = [];
    secs.forEach(function (s, i) {
      var top = s.getBoundingClientRect().top + sy, eb = $('.eyebrow .num', s).getBoundingClientRect(), fy = eb.top + sy + eb.height / 2;
      var nx = i % 2 ? xb : xa;
      if (i > 0 && nx !== x) {
        var jy = top + (desk ? 26 : 10), sg = nx > x ? 1 : -1;
        d += 'L' + x + ' ' + (jy - r) + 'Q' + x + ' ' + jy + ' ' + (x + sg * r) + ' ' + jy + 'L' + (nx - sg * r) + ' ' + jy + 'Q' + nx + ' ' + jy + ' ' + nx + ' ' + (jy + r);
        x = nx;
      }
      d += 'L' + x + ' ' + fy; fits.push({ x: x, y: fy });
    });
    /* The line ends at a closed valve in the clear band above the footer. */
    var ft = $('#foot').getBoundingClientRect().top + sy, ey = ft - (desk ? 46 : 24);
    d += 'L' + x + ' ' + ey;
    bg.setAttribute('d', d); line.setAttribute('d', d);
    var len = line.getTotalLength(); spine.len = len; spine.ys = [];
    for (var k = 0; k <= spine.N; k++) spine.ys.push(line.getPointAtLength(len * k / spine.N).y);
    line.style.strokeDasharray = len + ' ' + (len + 10);
    $('#spine-fits').innerHTML = fits.map(function (f) { return '<circle class="spine-fit" cx="' + f.x + '" cy="' + f.y + '" r="7"/>'; }).join('');
    spine.fits = $$('.spine-fit').map(function (el, i) { return { el: el, len: lenAtY(fits[i].y) }; });
    $('#spine-valve').setAttribute('transform', 'translate(' + x + ' ' + ey + ') scale(' + (desk ? 1.15 : 0.72) + ')');
    spine.ready = true; drawSpine();
  }
  function lenAtY(y) {
    var ys = spine.ys, lo = 0, hi = ys.length - 1;
    if (y <= ys[0]) return 0; if (y >= ys[hi]) return spine.len;
    while (hi - lo > 1) { var m = (lo + hi) >> 1; if (ys[m] < y) lo = m; else hi = m; }
    var f = (y - ys[lo]) / ((ys[hi] - ys[lo]) || 1);
    return spine.len * (lo + f) / spine.N;
  }
  function drawSpine() {
    if (!spine.ready) return;
    var line = $('#spine-line'), dot = $('#spine-dot'), L;
    if (RM) L = spine.len;
    else {
      var max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight), p = ANIM ? spine.p.v : Math.min(1, (window.scrollY || 0) / max);
      L = lenAtY(p * max + window.innerHeight * (0.56 + 0.44 * Math.pow(p, 8)));
    }
    line.style.strokeDashoffset = spine.len - L;
    spine.fits.forEach(function (f) { f.el.classList.toggle('on', L >= f.len - 1); });
    $('#spine-valve').classList.toggle('on', L >= spine.len - 2);
    if (!RM) { var pt = line.getPointAtLength(L); dot.setAttribute('cx', pt.x); dot.setAttribute('cy', pt.y); dot.style.opacity = L >= spine.len - 2 ? 0 : 1; }
  }
  function wireSpine() {
    buildSpine();
    if (ANIM) ST.create({ start: 0, end: 'max', scrub: 0.6, animation: G.fromTo(spine.p, { v: 0 }, { v: 1, ease: 'none', onUpdate: drawSpine }) });
    else window.addEventListener('scroll', drawSpine, { passive: true });
    var lastScroll = 0, idleT = 0;
    window.addEventListener('scroll', function () { lastScroll = Date.now(); }, { passive: true });
    /* ScrollTrigger.refresh() stops a native smooth scroll, so it waits until the page is still. */
    var refreshIdle = function () { clearTimeout(idleT); if (!ST) return; if (Date.now() - lastScroll < 300) idleT = setTimeout(refreshIdle, 300); else ST.refresh(); };
    var rebuild = debounce(function () { buildSpine(); placeDrop(); refreshIdle(); }, 140);
    window.addEventListener('resize', rebuild);
    window.addEventListener('load', rebuild);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(rebuild);
    if ('ResizeObserver' in window) { var lastH = 0; new ResizeObserver(function () { var h = document.documentElement.scrollHeight; if (Math.abs(h - lastH) > 1) { lastH = h; rebuild(); } }).observe($('#main')); }
  }

  /* ---------- motion ---------- */
  function wireMotion() {
    if (!ANIM) return;
    $$('[data-rise]').forEach(function (h) {
      h.innerHTML = '<span class="rise"><span>' + h.innerHTML + '</span></span>';
      var inner = h.firstChild.firstChild, hero = !!h.closest('.hero');
      G.set(inner, { y: 24, opacity: 0 });
      G.to(inner, { y: 0, opacity: 1, duration: 0.9, ease: 'power3.out', delay: hero ? 0.15 : 0, scrollTrigger: hero ? null : { trigger: h, start: 'top 88%', once: true } });
    });
    G.from($$('[data-hero-fade]'), { y: 22, opacity: 0, duration: 0.8, ease: 'power3.out', stagger: 0.09, delay: 0.3, clearProps: 'transform,opacity' });
    G.from('.hero-photo', { y: 30, opacity: 0, duration: 1, ease: 'power3.out', delay: 0.2, clearProps: 'transform,opacity' });
    G.from('.bar', { y: -24, opacity: 0, duration: 0.7, ease: 'power3.out', clearProps: 'transform,opacity' });
    $$('[data-reveal]').forEach(function (el) {
      G.from(el, { y: 26, opacity: 0, duration: 0.8, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    $$('[data-stagger]').forEach(function (el) {
      G.from(el.children, { y: 28, opacity: 0, duration: 0.7, ease: 'power3.out', stagger: 0.08, clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 90%', once: true } });
    });
    $$('[data-photo]').forEach(function (f) {
      G.fromTo($('img', f), { scale: 1.06 }, { scale: 1, ease: 'none', scrollTrigger: { trigger: f, start: 'top bottom', end: 'top 20%', scrub: true } });
    });
  }

  /* ---------- render and start ---------- */
  function render() { renderQuote(); renderBooking(); renderPanelKeepFocus(); saveDraft(); }
  function renderPanelKeepFocus() {
    var a = document.activeElement, key = a && a.closest && a.closest('#fpanel') ? (a.getAttribute('data-nav') ? '[data-nav="' + a.getAttribute('data-nav') + '"]' : a.id ? '#' + a.id : null) : null;
    renderPanel(); if (key) { var el = $(key, $('#fpanel')); if (el) el.focus({ preventScroll: true }); }
  }

  loadDraft();
  buildServices(); buildBooking();
  wireQuote(); wireAid(); wireFinder(); wireMeter(); wireBooking(); wireFaq(); wireMenu(); wireDock();
  state.book.step = firstBadStep(state.book.step) || state.book.step;
  renderFinder(); render(); placeDrop(); renderMeter();
  wireMotion(); wireSpine();
})();
