/* snake.js
 * Real footage of a green tree python, scrubbed so its head follows the pointer.
 * No libraries. Frame sets come from build/build-frames.sh (see docs/frames/manifest.json).
 *
 *   Snake.mount(document.querySelector('.hero-snake'));
 *   Snake.ready.then(function (info) { ... });      // info.mode is 'frames' or 'still'
 *   Snake.lookAt(0.8, 0.4);                         // fractions of the mounted element
 *   Snake.lookAtElement(button);  Snake.lookAtElement(null);
 *   Snake.setIdle(true);  Snake.pause();  Snake.resume();  Snake.flick();
 */
(function (root) {
  'use strict';

  var doc = root.document;
  var scriptSrc = (doc.currentScript && doc.currentScript.src) || '';
  var BASE = scriptSrc ? scriptSrc.replace(/[^\/]*$/, '') + 'frames/' : 'frames/';

  // ---- tunables ------------------------------------------------------------
  var CFG = {
    base: BASE,
    background: null,       // page colour behind the snake; null = read it from the element or its parents
    maxScale: 1.25,         // CSS px per footage px at most
    keepX: 0.80,            // middle share of the frame width that must stay inside the element
    offsetY: 0,             // shift of the picture, in element heights
    alignTop: null,         // px from the top of the element to the top of the picture; null = centred
    followOmega: 7.0,       // spring stiffness while following the pointer (1/s)
    followMax: 135,         // fastest head travel, in footage frames of the mid sweep per second
    calmOmega: 3.0,         // returning to centre, wandering
    calmMax: 46,
    reducedOmega: 2.0,      // prefers-reduced-motion
    reducedMax: 26,
    rowFade: 0.18,          // seconds, dissolve between rows when there is no short way round
    detour: 45,             // longest way round through real footage (in mid frames) taken instead of a dissolve
    calmDetour: 400,        // same when nobody is steering
    idleAfter: 2.6,         // seconds of stillness before it turns back to the camera and breathes
    wanderAfterHover: 10,   // seconds without input before it looks around (mouse devices)
    wanderAfterTouch: 4,    // same on touch devices
    idleSpeed: 0.9,         // playback speed of the breathing clip
    flickGap: 3.5,          // seconds between click reactions at most
    interactive: true       // listen to pointer and touch by itself
  };

  var ROWS = ['mid', 'up', 'down'];
  var LOAD_ORDER = ['idle', 'up', 'down'];

  // ---- state -----------------------------------------------------------------
  var el = null, canvas = null, ctx = null, still = null;
  var manifest = null, sets = {};
  var readyResolve, readyDone = false;
  var ready = new Promise(function (res) { readyResolve = res; });
  var mode = 'loading';              // loading | frames | still
  var mounted = false;

  var reduced = false, hoverDevice = true;
  var visible = true, onScreen = true, userPaused = false, rafId = 0, lastT = 0;

  var geom = { w: 0, h: 0, pr: 1, dx: 0, dy: 0, dw: 0, dh: 0 };
  var needsDraw = true, lastSig = '';

  // gaze
  var tx = 0.5, tv = 0;              // target: x fraction, v = vertical offset from the head in picture heights
  var tracks = {}, links = [];       // mid / up / down as paths measured in "units" (mid frames)
  var cur = 'mid', vel = 0, planId = '', planLink = null;
  var row = 'mid';                   // row the gaze asks for
  var want = 'mid';                  // set that should be fully visible now
  var weight = { mid: 1, up: 0, down: 0, idle: 0 };
  var fadeDur = CFG.rowFade;
  var lastInput = -1e9, everInput = false, now = 0;
  var forcedIdle = false, lockEl = null;
  var pointer = { x: 0, y: 0, t: 0, has: false };
  var accepted = { x: -1, y: -1 };   // reduced motion: last pointer spot that was acted on
  var startle = 0;
  var phase = 'rest';                // follow | settle | rest | wander | flick
  var wander = { next: 0, until: 0 };
  var idle = { p: 116, dir: -1, lo: 78, hi: 116, boost: 1 };
  var flick = { stage: 0, last: -1e9 };

  // ---- small helpers -----------------------------------------------------------
  function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
  function rand(a, b) { return a + Math.random() * (b - a); }

  function srcToIdx(set, s) {
    var a = set.src, n = a.length, i;
    var inc = a[n - 1] >= a[0];
    if (inc ? s <= a[0] : s >= a[0]) return 0;
    if (inc ? s >= a[n - 1] : s <= a[n - 1]) return n - 1;
    for (i = 0; i < n - 1; i++) {
      var lo = a[i], hi = a[i + 1];
      if (inc ? (s >= lo && s <= hi) : (s <= lo && s >= hi)) return i + (hi === lo ? 0 : (s - lo) / (hi - lo));
    }
    return n - 1;
  }

  function buildLut(set) {
    var N = 256, t = new Float32Array(N + 1), lut = set.lut, i, k;
    if (!lut || lut.length < 2) lut = [[0, set.src[0]], [1, set.src[set.src.length - 1]]];
    for (i = 0; i <= N; i++) {
      var xf = i / N;
      k = 0;
      while (k < lut.length - 2 && xf > lut[k + 1][0]) k++;
      var a = lut[k], b = lut[k + 1];
      var f = b[0] === a[0] ? 0 : clamp((xf - a[0]) / (b[0] - a[0]), 0, 1);
      t[i] = srcToIdx(set, a[1] + (b[1] - a[1]) * f);
    }
    set.table = t;
  }

  function rowPos(name, xf) {
    var s = sets[name], t = s.table, N = t.length - 1;
    var p = clamp(xf, 0, 1) * N, i = Math.floor(p);
    if (i >= N) return t[N];
    return t[i] + (t[i + 1] - t[i]) * (p - i);
  }

  // A track is a row of footage measured in units: one unit is about as much movement as one
  // frame of the mid sweep, so speeds and distances compare across sets.
  function makeTrack(set) {
    var cost = manifest.sets[set.name].cost || 1, cum = new Float32Array(set.count), i;
    for (i = 0; i < set.count; i++) cum[i] = Math.abs(set.src[i] - set.src[0]) * cost;
    var t = { name: set.name, set: set, cum: cum, max: cum[set.count - 1], s: 0, cost: cost };
    t.s = xToS(t, 0.5);
    tracks[set.name] = t;
    links = [];
    (manifest.links || []).forEach(function (l) {
      var a = tracks[l.a[0]], b = tracks[l.b[0]];
      if (!a || !b) return;
      links.push({ a: a.name, sa: idxToS(a, srcToIdx(a.set, l.a[1])), b: b.name, sb: idxToS(b, srcToIdx(b.set, l.b[1])), fade: l.fade || 0.18 });
    });
  }
  function idxToS(t, idx) {
    var i = Math.floor(idx), n = t.cum.length;
    if (i >= n - 1) return t.cum[n - 1];
    if (i < 0) return 0;
    return t.cum[i] + (t.cum[i + 1] - t.cum[i]) * (idx - i);
  }
  function sToIdx(t, s) {
    var c = t.cum, n = c.length, lo = 0, hi = n - 1, m;
    if (s <= 0) return 0;
    if (s >= c[hi]) return hi;
    while (hi - lo > 1) { m = (lo + hi) >> 1; if (c[m] <= s) lo = m; else hi = m; }
    return lo + (s - c[lo]) / (c[hi] - c[lo] || 1);
  }
  function xToS(t, xf) { return idxToS(t, rowPos(t.name, xf)); }
  // which way (0 left .. 1 right) the head points at a place on a track
  function sToX(t, s) {
    var idx = sToIdx(t, s), tb = t.set.table, N = tb.length - 1, inc = tb[N] >= tb[0], lo = 0, hi = N, m;
    if (inc ? idx <= tb[0] : idx >= tb[0]) return 0;
    if (inc ? idx >= tb[N] : idx <= tb[N]) return 1;
    while (hi - lo > 1) { m = (lo + hi) >> 1; if (inc ? tb[m] <= idx : tb[m] >= idx) lo = m; else hi = m; }
    return (lo + (idx - tb[lo]) / ((tb[hi] - tb[lo]) || 1)) / N;
  }

  // ---- loading -------------------------------------------------------------------
  function loadSet(name) {
    var s = manifest.sets[name];
    if (!s) return Promise.reject(new Error('no set ' + name));
    var urls = [], n;
    for (n = 0; n < s.count; n++) urls.push(CFG.base + name + '-' + ('00' + n).slice(-3) + '.webp');
    var blobs = new Array(s.count), at = 0;
    function worker() {
      if (at >= urls.length) return Promise.resolve();
      var k = at++;
      return fetch(urls[k]).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); })
        .then(function (b) { blobs[k] = b; return worker(); });
    }
    var pool = []; for (n = 0; n < 12; n++) pool.push(worker());
    return Promise.all(pool).then(function () {
      var set = { name: name, count: s.count, src: s.src, lut: s.lut, blobs: blobs };
      sets[name] = set;
      if (name !== 'idle') { buildLut(set); makeTrack(set); }
      needsDraw = true;
      return set;
    });
  }

  function loadRest() {
    var i = 0;
    (function next() {
      if (i >= LOAD_ORDER.length) return;
      var name = LOAD_ORDER[i++];
      if (!manifest.sets[name]) return next();
      loadSet(name).then(next, next);
    })();
  }

  // ---- decoded frame cache -----------------------------------------------------------
  // Blobs stay in memory (about 5 MB). Only a window of frames around the playhead is kept
  // decoded, so memory stays flat however long the page is open.
  var cache = new Map(), inflight = 0, decodeW = 0, cacheCap = 48, epoch = 0;

  function decode(key, set, i) {
    var entry = { bmp: null, used: now, pending: true, epoch: epoch };
    cache.set(key, entry);
    inflight++;
    var blob = set.blobs[i], p;
    var full = !decodeW || decodeW >= manifest.width;
    if (root.createImageBitmap) {
      if (full) p = root.createImageBitmap(blob);
      else {
        try {
          p = root.createImageBitmap(blob, {
            resizeWidth: decodeW, resizeHeight: Math.round(decodeW * manifest.height / manifest.width), resizeQuality: 'medium'
          }).catch(function () { return root.createImageBitmap(blob); });
        } catch (e) { p = root.createImageBitmap(blob); }
      }
    } else {
      p = new Promise(function (res, rej) {
        var img = new Image(), url = URL.createObjectURL(blob);
        img.onload = function () { URL.revokeObjectURL(url); res(img); };
        img.onerror = function () { URL.revokeObjectURL(url); rej(new Error('decode')); };
        img.src = url;
      });
    }
    p.then(function (bmp) {
      inflight--;
      if (entry.epoch !== epoch || cache.get(key) !== entry) { if (bmp.close) bmp.close(); return; }
      entry.bmp = bmp; entry.pending = false; needsDraw = true;
    }, function () {
      inflight--; entry.pending = false; entry.failed = true;
      decodeFails++;
      if (decodeFails > 12 && mode === 'frames') toStill();
    });
  }
  var decodeFails = 0;

  function clearCache() {
    epoch++;
    cache.forEach(function (e) { if (e.bmp && e.bmp.close) e.bmp.close(); });
    cache.clear();
  }

  function getFrame(set, i) {
    var e = cache.get(set.name + ':' + i);
    if (e) { e.used = now; return e.bmp; }
    return null;
  }

  // nearest decoded frame to i (so a missed decode shows a neighbour, never a hole)
  function nearestFrame(set, i) {
    var b = getFrame(set, i), d;
    if (b) return b;
    for (d = 1; d < 10; d++) {
      if (i - d >= 0 && (b = getFrame(set, i - d))) return b;
      if (i + d < set.count && (b = getFrame(set, i + d))) return b;
    }
    return null;
  }

  var wantList = [];
  function wantFrame(set, i) {
    if (i < 0 || i >= set.count) return;
    wantList.push(set, i);
  }

  function pump() {
    var k, key, e;
    for (k = 0; k < wantList.length; k += 2) {
      key = wantList[k].name + ':' + wantList[k + 1];
      e = cache.get(key);
      if (e) { e.used = now; continue; }
      if (inflight < 6) decode(key, wantList[k], wantList[k + 1]);
    }
    if (cache.size > cacheCap) {
      var arr = [];
      cache.forEach(function (v, kk) { if (!v.pending) arr.push([v.used, kk, v]); });
      arr.sort(function (a, b) { return a[0] - b[0]; });
      for (k = 0; k < arr.length && cache.size > cacheCap; k++) {
        if (now - arr[k][0] < 0.25) break;
        if (arr[k][2].bmp && arr[k][2].bmp.close) arr[k][2].bmp.close();
        cache.delete(arr[k][1]);
      }
    }
    wantList.length = 0;
  }

  // ---- layout --------------------------------------------------------------------------
  function layout() {
    if (!el) return;
    // client size, so a CSS transform on the element (the page zooms it) does not change the layout
    var w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    var fw = manifest ? manifest.width : 960, fh = manifest ? manifest.height : 640;
    var s = Math.min(w / (fw * CFG.keepX), h / fh, CFG.maxScale);
    var dw = fw * s, dh = fh * s;
    geom.w = w; geom.h = h; geom.dw = dw; geom.dh = dh;
    geom.dx = (w - dw) / 2; geom.dy = (CFG.alignTop != null ? CFG.alignTop : (h - dh) / 2) + CFG.offsetY * h;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    geom.pr = Math.max(0.5, Math.min(dpr, (fw * 1.1) / dw));
    bgColor = findBackground();
    if (stillWrap) {
      stillWrap.style.left = geom.dx + 'px'; stillWrap.style.top = geom.dy + 'px';
      stillWrap.style.width = dw + 'px'; stillWrap.style.height = dh + 'px';
      stillWrap.style.background = bgColor || 'transparent';
    }
    if (canvas) {
      var cw = Math.round(w * geom.pr), ch = Math.round(h * geom.pr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      // decode no larger than the screen can show; phones keep fewer frames decoded
      var px = dw * geom.pr, need = px <= 760 ? 640 : px <= 1060 ? 768 : fw;
      if (need !== decodeW) { decodeW = need; clearCache(); }
      var mem = root.navigator && root.navigator.deviceMemory;
      cacheCap = ((mem && mem <= 4) || !hoverDevice) ? 34 : 48;
    }
    needsDraw = true; lastSig = '';
  }

  // where the head sits inside the element, as fractions (used to read "above" and "below")
  // The pointer has to be this far above or below the head (in picture heights) before the
  // raised or lowered footage is used; the two values per side give hysteresis.
  var HEAD_Y = 0.30, UP_IN = -0.13, UP_OUT = -0.07, DOWN_IN = 0.40, DOWN_OUT = 0.31;
  function vertical(yf) { return (yf * geom.h - (geom.dy + HEAD_Y * geom.dh)) / (geom.dh || 1); }

  // ---- input ---------------------------------------------------------------------------
  function setTarget(xf, yf) {
    tx = clamp(0.5 + (xf - 0.5) * 1.12, 0, 1);
    tv = vertical(yf);
  }

  function pointerAt(cx, cy, kind) {
    if (!el || forcedIdle) return;
    var r = el.getBoundingClientRect();
    if (!r.width || !r.height) return;
    var t = performance.now() / 1000;
    var xf = (cx - r.left) / r.width, yf = (cy - r.top) / r.height;
    if (pointer.has && kind === 'move' && !reduced) {
      var dt = t - pointer.t;
      if (dt > 0.004 && dt < 0.12) {
        var sp = Math.abs(cx - pointer.x) / r.width / dt;
        if (sp > 4.5) startle = 0.55;
      }
    }
    pointer.x = cx; pointer.y = cy; pointer.t = t; pointer.has = true;
    if (lockEl) {
      var b = lockEl.getBoundingClientRect(), m = 48;
      if (cx < b.left - m || cx > b.right + m || cy < b.top - m || cy > b.bottom + m) lockEl = null;
      else { lastInput = now; everInput = true; return; }
    }
    if (reduced) {
      // only a deliberate move counts
      if (accepted.x >= 0 && Math.abs(xf - accepted.x) < 0.07 && Math.abs(yf - accepted.y) < 0.09) return;
      accepted.x = xf; accepted.y = yf;
    }
    if (flick.stage) { lastInput = now; everInput = true; flick.px = xf; flick.py = yf; return; }
    setTarget(xf, yf);
    lastInput = now; everInput = true;
  }

  function onPointerMove(e) { if (e.pointerType !== 'touch') pointerAt(e.clientX, e.clientY, 'move'); }
  function onPointerDown(e) {
    if (e.pointerType !== 'touch') pointerAt(e.clientX, e.clientY, 'down');
    if (!el) return;
    var r = el.getBoundingClientRect();
    if (e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom) api.flick();
  }
  function onTouch(e) {
    var t = e.touches && e.touches[0];
    if (t) pointerAt(t.clientX, t.clientY, e.type === 'touchstart' ? 'down' : 'move');
  }
  function onLeave() { pointer.has = false; }

  // ---- behaviour ---------------------------------------------------------------------------
  function setWant(name, dur) {
    if (!sets[name]) name = 'mid';
    if (want !== name) { want = name; fadeDur = dur; }
  }

  function stepWeights(dt) {
    var cur = weight[want];
    if (cur >= 1) return;
    var nw = Math.min(1, cur + dt / Math.max(0.01, fadeDur));
    var rest = 1 - cur, k = rest > 1e-6 ? (1 - nw) / rest : 0, n;
    for (n in weight) if (n !== want) weight[n] *= k;
    weight[want] = nw;
    needsDraw = true;
  }

  function stepIdle(dt) {
    // rocks back and forth over the breathing frames; turns round softly at both ends
    var span = 5;
    var dLo = idle.p - idle.lo, dHi = idle.hi - idle.p;
    var ease = Math.min(1, Math.max(0.14, Math.min(dLo, dHi) / span));
    var sp = manifest.fps * CFG.idleSpeed * ease * idle.boost;
    idle.p += idle.dir * sp * dt;
    if (idle.dir < 0 && idle.p <= idle.lo + 0.02) {
      idle.p = idle.lo + 0.02; idle.dir = 1; idle.boost = 1;
      idle.lo = manifest.rest ? manifest.rest[0] : idle.lo;
    } else if (idle.dir > 0 && idle.p >= idle.hi - 0.02) {
      idle.p = idle.hi - 0.02; idle.dir = -1;
      // now and then run on down to the tongue flick
      idle.lo = (manifest.flick && Math.random() < 0.3 && phase !== 'flick') ? manifest.flick[0] - 1 : (manifest.rest ? manifest.rest[0] : idle.lo);
    }
    if (idle.p < idle.lo) idle.lo = Math.min(idle.lo, idle.p - 0.02);
  }

  function chooseRow() {
    if (row === 'up') { if (tv > UP_OUT) row = tv > DOWN_IN ? 'down' : 'mid'; }
    else if (row === 'down') { if (tv < DOWN_OUT) row = tv < UP_IN ? 'up' : 'mid'; }
    else if (tv < UP_IN) row = 'up';
    else if (tv > DOWN_IN) row = 'down';
    if (!tracks[row]) return 'mid';
    return row;
  }

  function hop(to, s, fade) {
    tracks[to].s = clamp(s, 0, tracks[to].max);
    cur = to;
    setWant(to, fade);
  }

  function behave(dt) {
    var since = now - lastInput;
    var omega = CFG.followOmega, vmax = CFG.followMax, zeta = 1, detour = CFG.detour;
    var M = tracks.mid, centre = xToS(M, 0.5);
    var tt, ts, toIdle = false;

    if (lockEl) {
      var b = lockEl.getBoundingClientRect(), r = el.getBoundingClientRect();
      if (b.width || b.height) {
        setTarget((b.left + b.width / 2 - r.left) / r.width, (b.top + b.height / 2 - r.top) / r.height);
        lastInput = now; since = 0;
      } else lockEl = null;
    }

    if (reduced) {
      phase = 'follow';
      omega = CFG.reducedOmega; vmax = CFG.reducedMax; detour = 0;
      tt = chooseRow(); ts = xToS(tracks[tt], tx);
    } else if (flick.stage) {
      phase = 'flick';
      tt = 'mid'; ts = centre; row = 'mid';
      if (flick.stage === 1) {            // turn to the camera
        omega = 9; vmax = 230; detour = 70;
        if (cur === 'mid' && Math.abs(M.s - centre) < 2.5 && weight.mid > 0.9) {
          flick.stage = 2;
          idle.p = manifest.flick[1] + 1; idle.dir = -1; idle.lo = manifest.flick[0] - 1; idle.boost = 1.15;
        }
      }
      if (flick.stage === 2) {            // the tongue flick plays from the breathing clip
        toIdle = true; fadeDur = 0.16;
        if (idle.p <= manifest.flick[0] + 1 || idle.dir > 0) {
          flick.stage = 0; idle.boost = 1; idle.lo = manifest.flick[0] - 1; toIdle = false;
          if (flick.px != null) { setTarget(flick.px, flick.py); flick.px = null; }
          else { tx = flick.sx; tv = flick.sv; }
        }
      }
    } else if (!forcedIdle && since < CFG.idleAfter) {
      phase = 'follow';
      if (startle > 0) { startle -= dt; zeta = 0.6; omega = 9.5; vmax = CFG.followMax * 1.5; }
      tt = chooseRow(); ts = xToS(tracks[tt], tx);
    } else {
      // nobody is steering: face the camera and breathe, later look around alone
      omega = CFG.calmOmega; vmax = CFG.calmMax; detour = CFG.calmDetour;
      var wanderAfter = everInput ? (hoverDevice ? CFG.wanderAfterHover : CFG.wanderAfterTouch) : 2.5;
      if (!forcedIdle && since > wanderAfter) {
        if (!wander.next) wander.next = now + rand(2.5, 5);
        if (now > wander.next && now > wander.until) {
          var roll = Math.random();
          tx = rand(0.06, 0.94);
          tv = roll < 0.68 ? 0.1 : roll < 0.9 ? -0.4 : 0.6;
          wander.until = now + rand(2.6, 4.4);
          wander.next = wander.until + rand(4, 7.5);
        }
      } else { wander.next = 0; wander.until = 0; }
      if (now < wander.until) {
        phase = 'wander';
        tt = chooseRow(); ts = xToS(tracks[tt], tx);
      } else {
        tx = 0.5; tv = 0; row = 'mid'; tt = 'mid'; ts = centre;
        var settled = cur === 'mid' && Math.abs(M.s - centre) < 0.3 && Math.abs(vel) < 1.5;
        if (settled && sets.idle && (weight.mid > 0.985 || want === 'idle')) {
          if (want !== 'idle') { idle.p = idle.hi - 0.02; idle.dir = -1; idle.lo = manifest.rest[0]; idle.boost = 1; fadeDur = 0.6; }
          phase = 'rest'; toIdle = true;
        } else phase = 'settle';
      }
    }

    // ---- choose the way from the current pose to the wanted one
    var T = tracks[cur], goal, remaining, k, L, best = null, bestCost = 1e9, keep = null;
    if (cur === tt) { goal = ts; remaining = Math.abs(ts - T.s); planId = 'direct'; planLink = null; }
    else {
      for (k = 0; k < links.length; k++) {
        L = links[k];
        var here, there;
        if (L.a === cur && L.b === tt) { here = L.sa; there = L.sb; }
        else if (L.b === cur && L.a === tt) { here = L.sb; there = L.sa; }
        else continue;
        var c = Math.abs(T.s - here) + Math.abs(ts - there);
        var cand = { id: 'link' + k, cost: c, here: here, there: there, fade: L.fade };
        if (cand.id === planId) keep = cand;
        if (c < bestCost) { bestCost = c; best = cand; }
      }
      if (keep && keep.cost <= bestCost * 1.3 + 4) { best = keep; bestCost = keep.cost; }
      if (!best || bestCost > detour) {
        // too far round: dissolve to the same heading on the wanted row
        var landing = xToS(tracks[tt], sToX(T, T.s));
        hop(tt, landing, reduced ? 0.7 : (phase === 'follow' ? CFG.rowFade : 0.45));
        T = tracks[cur]; vel = 0.5 * Math.abs(vel) * (ts >= T.s ? 1 : -1);
        goal = ts; remaining = Math.abs(ts - T.s); planId = 'direct'; planLink = null;
      } else if (Math.abs(T.s - best.here) < 0.8) {
        // at a pose both sets share: change set here
        hop(tt, best.there, best.fade);
        T = tracks[cur]; vel = Math.abs(vel) * (ts >= T.s ? 1 : -1);
        goal = ts; remaining = Math.abs(ts - T.s); planId = 'direct'; planLink = null;
      } else {
        goal = best.here; remaining = bestCost; planId = best.id; planLink = best;
      }
    }

    // ---- critically damped spring along that way, speed limited so the head never teleports
    var dist = (goal >= T.s ? 1 : -1) * remaining;
    var acc = omega * omega * dist - 2 * zeta * omega * vel;
    vel += acc * dt;
    vel = clamp(vel, -vmax, vmax);
    var ns = T.s + vel * dt;
    if (planLink && ((T.s - goal) * (ns - goal) <= 0)) ns = goal;      // stop exactly on the shared pose, change set next tick
    if (ns < 0) { ns = 0; vel = 0; } else if (ns > T.max) { ns = T.max; vel = 0; }
    T.s = ns;
    if (!planLink && Math.abs(goal - T.s) < 0.03 && Math.abs(vel) < 0.25) { T.s = goal; vel = 0; }

    if (toIdle) setWant('idle', fadeDur);
    else if (want !== cur) setWant(cur, want === 'idle' ? 0.22 : CFG.rowFade);
    stepWeights(dt);
    if (weight.idle > 0.001 && sets.idle) stepIdle(dt);
  }

  // ---- drawing ---------------------------------------------------------------------------
  var layers = [];
  function addLayer(set, pos, w, sharpen) {
    var i0 = Math.floor(pos), f = pos - i0;
    if (i0 >= set.count - 1) { i0 = set.count - 1; f = 0; }
    if (i0 < 0) { i0 = 0; f = 0; }
    // at rest, lean on one frame instead of resting on a blend of two
    if (sharpen > 0) { var g = clamp((f - 0.5) * 7 + 0.5, 0, 1); f = f + (g - f) * sharpen; }
    if (f < 0.01) f = 0; else if (f > 0.99) { f = 0; i0++; }
    wantFrame(set, i0); if (f) wantFrame(set, i0 + 1);
    layers.push(set, i0, w * (1 - f));
    if (f) layers.push(set, i0 + 1, w * f);
    return i0;
  }

  function draw() {
    layers.length = 0;
    var n, k, s, pos, i0, t, a;
    var here = tracks[cur], hx = sToX(here, here.s);
    for (k = 0; k < ROWS.length; k++) {
      n = ROWS[k]; t = tracks[n];
      if (!t) continue;
      s = t.set;
      if (weight[n] < 0.004) {
        // keep the matching pose of the other rows warm, a dissolve may need it at once
        if (n !== cur) { i0 = Math.round(sToIdx(t, xToS(t, hx))); wantFrame(s, i0); }
        continue;
      }
      pos = sToIdx(t, t.s);
      if (n === cur) {
        var fps = Math.abs(vel) / t.cost;                     // footage frames per second
        i0 = addLayer(s, pos, weight[n], clamp(1 - fps / 9, 0, 1));
        // decode ahead, mostly in the direction of travel
        var ahead = Math.min(14, 3 + Math.round(fps * 0.14)), fdir = vel >= 0 ? 1 : -1;
        for (a = 1; a <= ahead; a++) wantFrame(s, i0 + fdir * a + (fdir > 0 ? 1 : 0));
        for (a = 1; a <= 3; a++) wantFrame(s, i0 - fdir * a);
      } else addLayer(s, pos, weight[n], 1);
    }
    if (planLink) {
      // the frames on the far side of the set change
      for (k = 0; k < links.length; k++) if ('link' + k === planId) {
        var far = tracks[links[k].a === cur ? links[k].b : links[k].a];
        i0 = Math.round(sToIdx(far, planLink.there));
        for (a = -4; a <= 4; a++) wantFrame(far.set, i0 + a);
      }
    }
    s = sets.idle;
    if (s && weight.idle >= 0.004) {
      pos = srcToIdx(s, idle.p);
      i0 = addLayer(s, pos, weight.idle, 0);
      var idir = idle.dir * (s.src[s.count - 1] >= s.src[0] ? 1 : -1), q;
      for (q = 1; q <= 7; q++) wantFrame(s, i0 + idir * q + (idir > 0 ? 1 : 0));
      wantFrame(s, i0 - idir);
    } else if (s && (phase === 'settle' || phase === 'wander')) {
      i0 = Math.round(srcToIdx(s, idle.hi));
      wantFrame(s, i0); wantFrame(s, i0 - 1); wantFrame(s, i0 - 2);
    }
    if (flick.stage === 1 && s) {
      i0 = Math.round(srcToIdx(s, manifest.flick[1] + 1));
      for (k = 0; k < 6; k++) wantFrame(s, i0 - k);
    }

    // resolve bitmaps; if the main frame is not decoded yet show its nearest neighbour
    var sig = '', list = [], tot = 0;
    for (k = 0; k < layers.length; k += 3) {
      if (layers[k + 2] < 0.003) continue;
      var bmp = getFrame(layers[k], layers[k + 1]) || nearestFrame(layers[k], layers[k + 1]);
      if (!bmp) continue;
      list.push(bmp, layers[k + 2]);
      tot += layers[k + 2];
      if (bmp !== getFrame(layers[k], layers[k + 1])) subs++;
      sig += layers[k].name + layers[k + 1] + ':' + Math.round(layers[k + 2] * 250) + (bmp === getFrame(layers[k], layers[k + 1]) ? '' : '~') + '|';
    }
    pump();
    if (!list.length) return false;
    if (sig === lastSig && !needsDraw) return true;
    lastSig = sig; needsDraw = false;

    var pr = geom.pr;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    var X = Math.round(geom.dx * pr), Y = Math.round(geom.dy * pr), W = Math.round(geom.dw * pr), H = Math.round(geom.dh * pr);
    // N-way cross-fade: each layer is laid over the ones below with alpha w / (sum so far)
    var acc = 0;
    for (k = 0; k < list.length; k += 2) {
      acc += list[k + 1];
      ctx.globalAlpha = k === 0 ? 1 : list[k + 1] / acc;
      ctx.drawImage(list[k], X, Y, W, H);
    }
    ctx.globalAlpha = 1;
    // lift the footage black to the page colour, so the picture has no visible box
    if (bgColor) {
      ctx.globalCompositeOperation = 'screen';
      ctx.fillStyle = bgColor;
      ctx.fillRect(X, Y, W, H);
      ctx.globalCompositeOperation = 'source-over';
    }
    // when the element is narrower than the picture, melt the cut edges away as well
    if (X < 0) {
      var cw = canvas.width, ch = canvas.height, fw = Math.round(Math.min(cw * 0.12, 70 * pr)), g;
      ctx.globalCompositeOperation = 'destination-out';
      g = ctx.createLinearGradient(0, 0, fw, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, fw, ch);
      g = ctx.createLinearGradient(cw, 0, cw - fw, 0); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(cw - fw, 0, fw, ch);
      ctx.globalCompositeOperation = 'source-over';
    }
    drawn++;
    return true;
  }
  var drawn = 0, subs = 0, shown = false, bgColor = '', stillWrap = null;

  function findBackground() {
    if (CFG.background) return CFG.background;
    var n = el, c;
    while (n && n.nodeType === 1) {
      c = root.getComputedStyle(n).backgroundColor;
      if (c && c !== 'transparent' && !/rgba\([^)]*,\s*0\)$/.test(c)) return c;
      n = n.parentNode;
    }
    return '';
  }

  // ---- loop ---------------------------------------------------------------------------
  function running() { return mode === 'frames' && visible && onScreen && !userPaused && mounted; }

  function tick(t) {
    rafId = 0;
    if (!running()) return;
    var ts = t / 1000;
    var dt = lastT ? Math.min(0.05, Math.max(0.001, ts - lastT)) : 0.016;
    lastT = ts; now += dt;
    behave(dt);
    var ok = draw();
    if (ok && !shown) reveal();
    rafId = root.requestAnimationFrame(tick);
  }

  function kick() {
    if (!rafId && running()) { lastT = 0; rafId = root.requestAnimationFrame(tick); }
  }

  function reveal() {
    shown = true;
    canvas.style.opacity = '1';
    root.setTimeout(function () { if (stillWrap && mode === 'frames') stillWrap.style.visibility = 'hidden'; }, 700);
    if (!readyDone) { readyDone = true; readyResolve({ mode: 'frames' }); }
  }

  function toStill() {
    mode = 'still';
    if (canvas) canvas.style.display = 'none';
    if (stillWrap) { stillWrap.style.visibility = 'visible'; still.style.opacity = '1'; }
    clearCache();
    if (!readyDone) { readyDone = true; readyResolve({ mode: 'still' }); }
  }

  // ---- public ---------------------------------------------------------------------------
  var api = {
    ready: ready,

    /** Put the snake inside `element` (it fills it; the element decides size and place). */
    mount: function (element, options) {
      if (mounted || !element) return api;
      var k;
      if (options) for (k in options) if (Object.prototype.hasOwnProperty.call(options, k)) CFG[k] = options[k];
      el = element; mounted = true;
      var cs = root.getComputedStyle(el);
      if (cs.position === 'static') el.style.position = 'relative';
      el.style.overflow = 'hidden';

      still = doc.createElement('img');
      still.alt = ''; still.decoding = 'async'; still.draggable = false;
      still.setAttribute('aria-hidden', 'true');
      // the still sits in its own box painted with the page colour and is screened onto it,
      // so its black background takes the page colour too
      stillWrap = doc.createElement('div');
      stillWrap.style.cssText = 'position:absolute;isolation:isolate;pointer-events:none;';
      still.style.cssText = 'display:block;width:100%;height:100%;max-width:none;user-select:none;opacity:0;transition:opacity .5s ease;mix-blend-mode:screen;';
      still.onload = function () { still.style.opacity = '1'; };
      still.src = CFG.base + 'poster.jpg';
      stillWrap.appendChild(still);
      el.appendChild(stillWrap);

      canvas = doc.createElement('canvas');
      canvas.setAttribute('aria-hidden', 'true');
      canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;opacity:0;transition:opacity .45s ease;';
      try { ctx = canvas.getContext('2d', { alpha: true }); } catch (e) { ctx = null; }
      el.appendChild(canvas);
      if (!el.getAttribute('role') && !el.getAttribute('aria-label')) {
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', 'A green tree python coiled on a branch. Its head turns to follow your pointer.');
      }

      var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
      reduced = !!(mq && mq.matches);
      if (mq) {
        var onMq = function () { reduced = mq.matches; accepted.x = -1; };
        if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
      }
      hoverDevice = !root.matchMedia || root.matchMedia('(hover: hover)').matches;

      layout();
      if (root.ResizeObserver) new ResizeObserver(function () { layout(); }).observe(el);
      root.addEventListener('resize', layout);
      if (root.IntersectionObserver) {
        new IntersectionObserver(function (en) {
          onScreen = en[en.length - 1].isIntersecting; kick();
        }, { rootMargin: '80px' }).observe(el);
      }
      doc.addEventListener('visibilitychange', function () { visible = doc.visibilityState !== 'hidden'; kick(); });
      visible = doc.visibilityState !== 'hidden';

      if (CFG.interactive) {
        root.addEventListener('pointermove', onPointerMove, { passive: true });
        root.addEventListener('pointerdown', onPointerDown, { passive: true });
        root.addEventListener('touchstart', onTouch, { passive: true });
        root.addEventListener('touchmove', onTouch, { passive: true });
        doc.documentElement.addEventListener('mouseleave', onLeave);
      }

      if (!ctx || !root.fetch || !root.Promise || !root.Blob) { toStill(); return api; }

      fetch(CFG.base + 'manifest.json').then(function (r) {
        if (!r.ok) throw new Error('http ' + r.status);
        return r.json();
      }).then(function (m) {
        manifest = m;
        if (m.rest) { idle.lo = m.rest[0]; idle.hi = m.rest[1]; idle.p = m.rest[1]; }
        layout();
        return loadSet('mid');
      }).then(function () {
        mode = 'frames';
        kick();
        // if nothing could be drawn after a while (decode not supported), stay on the still
        root.setTimeout(function () { if (!shown && running()) toStill(); }, 6000);
        if (root.requestIdleCallback) root.requestIdleCallback(loadRest, { timeout: 1500 }); else root.setTimeout(loadRest, 400);
      }).catch(function () { toStill(); });
      return api;
    },

    /** Look toward a point given as fractions of the mounted element (0,0 top left; 1,1 bottom right). */
    lookAt: function (xf, yf) {
      if (!mounted) return;
      lockEl = null;
      if (flick.stage) { flick.px = xf; flick.py = yf == null ? 0.5 : yf; }
      else setTarget(xf, yf == null ? 0.5 : yf);
      lastInput = now; everInput = true; accepted.x = -1;
    },

    /** Look at an element (a hovered button) until lookAtElement(null) or the pointer leaves it. */
    lookAtElement: function (target) {
      lockEl = target || null;
      if (lockEl) { lastInput = now; everInput = true; }
    },

    /** true: stop following, face the camera and breathe. false: follow again. */
    setIdle: function (on) {
      forcedIdle = !!on;
      if (forcedIdle) { lockEl = null; flick.stage = 0; }
      else lastInput = -1e9;
    },

    /** A tongue flick toward the viewer (also runs on a click or tap inside the element). */
    flick: function () {
      if (reduced || mode !== 'frames' || !sets.idle || !manifest.flick) return false;
      if (flick.stage || now - flick.last < CFG.flickGap) return false;
      flick.last = now; flick.px = null; flick.sx = tx; flick.sv = tv;
      if (want === 'idle' && weight.idle > 0.9) {
        // already breathing: just run on to the flick
        idle.dir = -1; idle.lo = manifest.flick[0] - 1; idle.boost = idle.p > manifest.flick[1] + 2 ? 2.4 : 1.15;
        return true;
      }
      if (forcedIdle) return false;   // held facing the camera: only the breathing clip may flick
      flick.stage = 1;
      return true;
    },

    /** Where the picture sits inside the element, in CSS px (before any CSS transform). */
    rect: function () { return { x: geom.dx, y: geom.dy, w: geom.dw, h: geom.dh, W: geom.w, H: geom.h }; },
    /** Re-read the element size and the config (after changing Snake.config). */
    layout: function () { if (mounted) layout(); },

    pause: function () { userPaused = true; },
    resume: function () { userPaused = false; kick(); },

    /** For tests and debugging. */
    state: function () {
      var fr = {}, n, T = tracks[cur], x = T ? sToX(T, T.s) : 0.5;
      for (n in tracks) fr[n] = +sToIdx(tracks[n], tracks[n].s).toFixed(2);
      return {
        mode: mode, phase: phase, running: running() && !!rafId, reduced: reduced,
        x: +x.toFixed(4), targetX: +tx.toFixed(4), targetV: +tv.toFixed(3), row: row, want: want,
        track: cur, plan: planId, speed: +vel.toFixed(1), src: T ? +(T.set.src[0] + (T.set.src[T.set.count - 1] >= T.set.src[0] ? 1 : -1) * T.s / T.cost).toFixed(1) : null,
        weight: { mid: +weight.mid.toFixed(3), up: +weight.up.toFixed(3), down: +weight.down.toFixed(3), idle: +weight.idle.toFixed(3) },
        frame: fr, idleSrc: +idle.p.toFixed(1), loaded: Object.keys(sets), cache: cache.size, decodeW: decodeW,
        draws: drawn, substituted: subs, background: bgColor, sig: lastSig, canvas: canvas ? [canvas.width, canvas.height] : null
      };
    },
    config: CFG
  };

  root.Snake = api;
})(window);
