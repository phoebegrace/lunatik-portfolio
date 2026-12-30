/* snake.js
 * Real footage of a green tree python whose head follows the pointer, wherever it is.
 * No libraries. Frames come from build/build-frames.sh (see docs/frames/manifest.json).
 *
 *   Snake.mount(document.querySelector('.hero-snake'));
 *   Snake.ready.then(function (info) { ... });      // info.mode is 'frames' or 'still'
 *   Snake.lookAt(0.8, 0.4);                         // fractions of the mounted element
 *   Snake.lookAtElement(button);  Snake.lookAtElement(null);   // keyboard focus
 *   Snake.setIdle(true);          // face the camera; false: follow the pointer again
 *   Snake.flick();  Snake.pause();  Snake.resume();  Snake.state();
 *
 * In a 3D scene (see snake-layer.js, which does all of this for three.js):
 *
 *   Snake.mountTexture(sceneElement, { head: function () { return { x, y, w, right, down }; } });
 *   each frame:  Snake.update(dt);  if (Snake.texture.dirty) { upload Snake.texture.canvas; Snake.texture.dirty = false; }
 *
 * The frames are cut out (WebP with alpha): snake only. The filmed branch is one picture of its own.
 *
 * How it moves. The frames lie on a closed ring, ordered by the compass direction the snout
 * points in. The pointer's angle around the resting head picks the place on the ring, and a
 * critically damped spring carries the playhead there through the frames in between, the
 * shorter way round. A short side strip leads from the ring (up and left) to the pose that
 * faces the camera. One frame is on screen at a time: there are no dissolves between poses.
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
    keepX: 0.69,            // share of the frame width that must stay inside the element
    centreX: 0.5,           // which part of the frame width sits in the middle of the element
    offsetY: 0,             // shift of the picture, in element heights
    alignTop: null,         // px from the top of the element to the top of the picture; null = centred
    follow: 11,             // spring stiffness while following (1/s): arrives in about 0.35 to 0.6 s
    calm: 3.2,              // the same when it looks around by itself
    holdRadius: 0.05,       // closer than this to the resting head (in picture widths) the direction is held
    wanderAfterTouch: 10,   // seconds after the last touch before it looks around by itself
    breath: 0.0035,         // size of the breathing motion
    interactive: true,      // listen to pointer and touch by itself
    lite: null,             // the smaller frames (606x438 in place of 808x584); null = on phones
    head: null,             // texture mode: returns the resting head on screen, see mountTexture
    autoplay: false         // texture mode: true = run on its own clock, false = the scene calls update(dt)
  };

  // ---- state -----------------------------------------------------------------
  var el = null, canvas = null, ctx = null, still = null, stillWrap = null, bgColor = '';
  var M = null;                                  // manifest
  var N = 0, R = 0, F = 0, K = 0;                // frames in all, on the ring, to the front pose, of the flick
  var ringAt = null, L = 0, sideAt = null, SF = 0;   // px travelled up to each frame of the ring / side strip
  var ang = null;                                // unwrapped angle of each ring frame, ang[R] = ang[0] + 360
  var readyResolve, readyDone = false;
  var ready = new Promise(function (res) { readyResolve = res; });
  var mode = 'loading';                          // loading | frames | still
  var mounted = false, booted = false, shown = false;
  var reduced = false, hoverDevice = true;
  var visible = true, onScreen = true, userPaused = false, rafId = 0, lastT = 0, now = 0;
  var geom = { w: 0, h: 0, pr: 1, dx: 0, dy: 0, dw: 0, dh: 0 };

  var u = 0, s = 0, v = 0;                       // playhead: place on the ring, on the side strip, speed (px)
  var aim = { front: false, u: 0, angle: 0 };    // where it is going
  var pt = { has: false, x: 0, y: 0, touch: false, down: false, t: -1e9 };   // last pointer, client px
  var virt = null, lockEl = null;                // lookAt() point; focused element
  var forcedIdle = false;
  var flick = { on: false, t: 0, last: -1e9, want: -1e9 };
  var wander = { next: 0 };
  var frameNow = -1, lastDraw = -1, lastKey = '', dirty = true;
  var tex = null, lite = false, FW = 808, FH = 584, plate = null, plateImg = null, pin = null;
  var stats = { draws: 0, near: 0, maxStep: 0 };

  function clamp(x, a, b) { return x < a ? a : x > b ? b : x; }
  function mod(a, n) { return ((a % n) + n) % n; }

  // ---- the ring -----------------------------------------------------------------
  function setup(m) {
    var i;
    M = m; FW = lite ? m.lite[0] : m.crop[2]; FH = lite ? m.lite[1] : m.crop[3];
    R = m.ring.count; F = m.front.count; K = m.front.flick; N = R + F + K;
    ringAt = [0]; ang = [];
    for (i = 0; i < R; i++) ringAt.push(ringAt[i] + Math.max(1, m.ring.px[i]));
    L = ringAt[R];
    for (i = 0; i < R; i++) { var a = m.ring.angle[i]; while (i && a < ang[i - 1] - 180) a += 360; ang.push(a); }
    ang.push(ang[0] + 360);
    sideAt = [0];
    for (i = 0; i < F; i++) sideAt.push(sideAt[i] + Math.max(1, m.front.px[i]));
    SF = sideAt[F];
    u = aim.u = ringAt[m.poster]; aim.angle = mod(ang[m.poster], 360);
    items = new Array(N); near = new Int16Array(N);
    for (i = 0; i < N; i++) near[i] = -1;
  }
  function seek(tb, x) {                         // fractional index of x in an ascending table
    var lo = 0, hi = tb.length - 1, m;
    if (x <= tb[0]) return 0;
    if (x >= tb[hi]) return hi;
    while (hi - lo > 1) { m = (lo + hi) >> 1; if (tb[m] <= x) lo = m; else hi = m; }
    return lo + (x - tb[lo]) / ((tb[hi] - tb[lo]) || 1);
  }
  function lerpAt(tb, f) { var i = Math.min(tb.length - 2, Math.floor(f)); return tb[i] + (tb[i + 1] - tb[i]) * (f - i); }
  function angleToU(a) { return mod(lerpAt(ringAt, seek(ang, ang[0] + mod(a - ang[0], 360))), L); }
  function uToAngle(x) { return mod(lerpAt(ang, seek(ringAt, mod(x, L))), 360); }

  // ---- loading -------------------------------------------------------------------
  // Single WebP files. Coarse first (every 16th frame round the ring, then every 8th), then the gaps, then the
  // side strip. A frame that has not arrived is stood in for by its nearest neighbour.
  var items = [], near = null, got = 0, queue = [], active = 0, useImg = false, failed = 0;

  function nameOf(i) { var r = i < R, k = r ? i : i - R; return (r ? 'ring-' : 'front-') + ('00' + k).slice(-3) + '.webp'; }
  function renear() {
    var i, d, a, b;
    for (i = 0; i < R; i++) {
      near[i] = -1;
      for (d = 0; d <= R / 2; d++) {
        a = mod(i + d, R); b = mod(i - d, R);
        if (items[a]) { near[i] = a; break; }
        if (items[b]) { near[i] = b; break; }
      }
    }
    for (i = R; i < N; i++) {
      near[i] = -1;
      for (d = 0; d < N; d++) {
        if (i - d >= R && items[i - d]) { near[i] = i - d; break; }
        if (i + d < N && items[i + d]) { near[i] = i + d; break; }
      }
      if (near[i] < 0) near[i] = near[0];
    }
  }
  function fetchFrame(i) {
    var url = CFG.base + (lite ? 'lite/' : '') + nameOf(i);
    if (!useImg && root.fetch) {
      return fetch(url, { priority: got < 20 ? 'high' : 'auto' }).then(function (r) { if (!r.ok) throw new Error('http ' + r.status); return r.blob(); })
        .catch(function (e) { if (/^http/.test(e.message)) throw e; useImg = true; return imgFrame(url); });
    }
    return imgFrame(url);
  }
  function imgFrame(url) {
    return new Promise(function (res, rej) {
      var im = new Image(); im.onload = function () { res(im); }; im.onerror = function () { rej(new Error('img')); };
      if (tex && !/^blob:/.test(url)) im.crossOrigin = 'anonymous';   // a canvas that feeds WebGL must stay clean
      im.src = url;
    });
  }
  function loadAll() {
    var seen = {}, first = 0, k = 0, st, i;
    function add(i) { if (!seen[i]) { seen[i] = 1; queue.push(i); } }
    add(M.poster);
    [16, 8, 4].forEach(function (step) { for (var j = 0; j < R; j += step) add(j); if (step === 16) first = queue.length; });
    for (i = R; i < N; i += 4) add(i);
    add(R + F - 1);
    for (st = 2; st >= 1; st--) for (i = 0; i < R; i += st) add(i);
    for (i = R; i < N; i++) add(i);
    var total = queue.length;
    function next() {
      while (active < 8 && k < total) one(queue[k++]);
    }
    function one(i) {
      active++;
      fetchFrame(i).then(function (b) { items[i] = b; got++; renear(); dirty = true; }, function () { failed++; }).then(function () {
        active--;
        if (mode === 'loading') {
          if (got >= first) { mode = 'frames'; kick(); root.setTimeout(function () { if (!tex && !shown && running()) toStill(); }, 8000); }
          else if (failed > 6) { toStill(); return; }
        }
        next();
      });
    }
    next();
  }

  // ---- decoded frames ----------------------------------------------------------------
  // The files stay in memory as they came. Decoded pictures are kept for an even coarse pass of
  // the ring (so any turn, however fast, has pictures) and for a window around the playhead.
  var cache = new Map(), inflight = 0, decodeW = 0, cacheCap = 44, pinStep = 4, epoch = 0, badDecodes = 0;

  function pinned(i) { return i < R && i % pinStep === 0; }
  function decode(i) {
    var e = { bmp: null, used: now, pending: true, epoch: epoch }, it = items[i], p;
    cache.set(i, e); inflight++;
    if (root.createImageBitmap) {
      p = decodeW && decodeW < FW
        ? root.createImageBitmap(it, { resizeWidth: decodeW, resizeHeight: Math.round(decodeW * FH / FW), resizeQuality: 'high' }).catch(function () { return root.createImageBitmap(it); })
        : root.createImageBitmap(it);
    } else if (it instanceof Image) p = Promise.resolve(it);
    else p = (function () { var url = URL.createObjectURL(it); return imgFrame(url).then(function (im) { URL.revokeObjectURL(url); return im; }); })();
    p.then(function (b) {
      inflight--;
      if (e.epoch !== epoch || cache.get(i) !== e) { if (b.close) b.close(); return; }
      e.bmp = b; e.pending = false; dirty = true;
    }, function () { inflight--; e.pending = false; if (++badDecodes > 12 && mode === 'frames') toStill(); });
  }
  function want(i) {
    var e;
    i = near[i]; if (i < 0) return;
    e = cache.get(i);
    if (e) { e.used = now; return; }
    if (inflight < 6) decode(i);
  }
  function trim() {
    if (cache.size <= cacheCap + Math.ceil(R / pinStep)) return;
    var arr = [];
    cache.forEach(function (e, i) { if (!e.pending && !pinned(i) && now - e.used > 0.3) arr.push([e.used, i, e]); });
    arr.sort(function (a, b) { return a[0] - b[0]; });
    for (var k = 0; k < arr.length && cache.size > cacheCap + Math.ceil(R / pinStep); k++) {
      if (arr[k][2].bmp && arr[k][2].bmp.close) arr[k][2].bmp.close();
      cache.delete(arr[k][1]);
    }
  }
  function clearCache() {
    epoch++;
    cache.forEach(function (e) { if (e.bmp && e.bmp.close) e.bmp.close(); });
    cache.clear();
  }
  // the frame asked for, or the closest one that is decoded
  function picture(i) {
    var d, e, a, b, lo = i < R ? -1e9 : R, hi = N;
    for (d = 0; d < 40; d++) {
      a = i < R ? mod(i + d, R) : i + d; b = i < R ? mod(i - d, R) : i - d;
      if ((e = cache.get(a)) && e.bmp && a < hi) return { b: e.bmp, i: a };
      if (b >= lo && (e = cache.get(b)) && e.bmp) return { b: e.bmp, i: b };
    }
    return null;
  }

  // ---- layout --------------------------------------------------------------------------
  function layout() {
    if (!el) return;
    // client size, so a CSS transform on the element (the page zooms it) does not change the layout
    var w = Math.max(1, el.clientWidth), h = Math.max(1, el.clientHeight);
    var mem = root.navigator && root.navigator.deviceMemory, low = !!(mem && mem <= 4);
    if (tex) {                                   // the canvas is the shipped crop, pixel for pixel
      geom.w = w; geom.h = h; geom.dx = 0; geom.dy = 0; geom.dw = w; geom.dh = h;
      if (M && (canvas.width !== FW || canvas.height !== FH)) { canvas.width = tex.width = FW; canvas.height = tex.height = FH; lastKey = ''; }
      decodeW = 0; cacheCap = low ? 20 : hoverDevice ? 44 : 28; pinStep = low ? 6 : hoverDevice ? 3 : 4;
      dirty = true;
      return;
    }
    var fw = M ? M.width : 1200, fh = M ? M.height : 640;
    var k = Math.min(w / (fw * CFG.keepX), h / fh, CFG.maxScale), dw = fw * k, dh = fh * k;
    geom.w = w; geom.h = h; geom.dw = dw; geom.dh = dh;
    geom.dx = w / 2 - dw * CFG.centreX; geom.dy = (CFG.alignTop != null ? CFG.alignTop : (h - dh) / 2) + CFG.offsetY * h;
    var dpr = Math.min(root.devicePixelRatio || 1, 2);
    geom.pr = Math.max(0.5, Math.min(dpr, (fw * 1.25) / dw));
    bgColor = findBackground();
    if (stillWrap) {
      stillWrap.style.left = geom.dx + 'px'; stillWrap.style.top = geom.dy + 'px';
      stillWrap.style.width = dw + 'px'; stillWrap.style.height = dh + 'px';
      stillWrap.style.background = bgColor || 'transparent';
    }
    if (canvas) {
      var cw = Math.round(w * geom.pr), ch = Math.round(h * geom.pr);
      if (canvas.width !== cw || canvas.height !== ch) { canvas.width = cw; canvas.height = ch; }
      var need = Math.max(416, Math.min(FW, Math.ceil(dw * geom.pr * (M ? M.crop[2] / fw : 1) / 64) * 64));
      if (need > FW * 0.9) need = FW;
      if (need !== decodeW) { decodeW = need; clearCache(); }
      cacheCap = low ? 20 : hoverDevice ? 44 : 28;
      pinStep = low ? 6 : hoverDevice ? 3 : 4;
    }
    dirty = true;
  }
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

  // ---- input ---------------------------------------------------------------------------
  // The last pointer place is kept in window coordinates and turned into an angle on every
  // tick, so it stays right while the page scrolls or zooms the picture.
  function point(x, y, isTouch) {
    pt.has = true; pt.x = x; pt.y = y; pt.touch = isTouch; pt.t = now; virt = null; lockEl = null;
  }
  // (after a tap a phone may report a mouse 'over' the page that nobody moved: not a pointer to follow)
  function onPointer(e) { if (e.pointerType !== 'touch' && (hoverDevice || e.type !== 'pointerover')) point(e.clientX, e.clientY, false); }
  function onTouch(e) {
    var t = e.touches && e.touches[0];
    if (t) { point(t.clientX, t.clientY, true); pt.down = true; }
  }
  function onTouchEnd(e) { if (!e.touches || !e.touches.length) { pt.down = false; pt.t = now; } }

  function takeAim() {
    var r, x, y, ax, ay, b, a;
    if (pin !== null) {                          // held for a still picture
      aim.front = pin === 'front'; v = 0;
      if (aim.front) { u = 0; s = SF; } else { aim.angle = mod(pin, 360); aim.u = u = angleToU(aim.angle); s = 0; }
      return CFG.follow;
    }
    if (forcedIdle) { aim.front = true; return CFG.follow * 0.6; }
    aim.front = false;
    if (!pt.has && !virt && !lockEl || (pt.touch && !pt.down && !virt && !lockEl && now - pt.t > CFG.wanderAfterTouch)) {
      // nobody is steering: look around, unhurried
      if (now > wander.next) { wander.next = now + 3.5 + Math.random() * 3; aim.angle = 195 + Math.random() * 160; aim.u = angleToU(aim.angle); }
      return CFG.calm;
    }
    wander.next = now + 3;
    r = el.getBoundingClientRect();
    var k = r.width / (geom.w || 1), hd = CFG.head ? CFG.head() : null, wide = geom.dw * k;
    if (tex && !hd) return CFG.follow;           // the scene is not ready to say where the head is
    if (hd) { ax = hd.x; ay = hd.y; wide = hd.w || 1; }
    else { ax = r.left + (geom.dx + M.anchor[0] * geom.dw) * k; ay = r.top + (geom.dy + M.anchor[1] * geom.dh) * k; }
    if (lockEl) {
      b = lockEl.getBoundingClientRect();
      if (!b.width && !b.height) { lockEl = null; return CFG.follow; }
      x = b.left + b.width / 2; y = b.top + b.height / 2;
    } else if (virt) { x = r.left + virt[0] * r.width; y = r.top + virt[1] * r.height; }
    else { x = pt.x; y = pt.y; }
    x -= ax; y -= ay;
    if (hd && hd.right && hd.down) {             // undo the tilt of the picture: screen offset to picture offset
      var p = hd.right, q = hd.down, det = p[0] * q[1] - p[1] * q[0];
      if (Math.abs(det) > 1e-6) {
        a = (x * q[1] - y * q[0]) / det; b = (y * p[0] - x * p[1]) / det;
        x = a * M.width; y = b * M.height; wide = M.width;
      }
    }
    if (Math.sqrt(x * x + y * y) < CFG.holdRadius * wide) return CFG.follow;   // on the head itself: keep looking where it looks
    a = mod(Math.atan2(y, x) * 180 / Math.PI, 360);
    aim.angle = a; aim.u = angleToU(a);
    return CFG.follow;
  }

  // ---- motion ----------------------------------------------------------------------------
  function ringWay(to) {                         // signed way round the ring, the shorter one
    var d = mod(to - u + L / 2, L) - L / 2, o = d > 0 ? d - L : d + L;
    // nearly as far both ways: carry on in the direction it is already moving
    if (Math.abs(v) > 60 && v * d < 0 && Math.abs(o) - Math.abs(d) < 0.24 * L) return o;
    return d;
  }
  function step(dt, w) {
    var n = Math.max(1, Math.ceil(dt / 0.004)), h = dt / n, i, d, rem, side;
    for (i = 0; i < n; i++) {
      if (s > 0 || (aim.front && Math.abs(mod(u + L / 2, L) - L / 2) < 0.01)) {
        rem = aim.front ? SF - s : -(s + Math.abs(mod(aim.u + L / 2, L) - L / 2));
        v += (w * w * rem - 2 * w * v) * h; s += v * h;
        if (s >= SF) { s = SF; if (v > 0) v = 0; }
        if (s <= 0) {                            // back on the ring: go on toward the target
          side = mod(aim.u + L / 2, L) - L / 2 < 0 ? -1 : 1;
          u = mod(aim.front ? 0 : side * -s, L); v = aim.front ? 0 : side * Math.abs(v); s = 0;
        }
      } else {
        d = ringWay(aim.front ? 0 : aim.u);
        rem = aim.front ? d + (d < 0 ? -SF : SF) : d;
        v += (w * w * rem - 2 * w * v) * h;
        var mv = v * h;
        if (aim.front && Math.abs(mv) >= Math.abs(d) && mv * d >= 0) { s = Math.max(0.01, Math.abs(mv) - Math.abs(d)); u = 0; v = Math.abs(v); }
        else u = mod(u + mv, L);
      }
    }
    if (Math.abs(v) < 0.5 && Math.abs(rem) < 0.3) v = 0;
  }
  function frameAt() {
    var i;
    if (flick.on) {
      i = flick.t * 24 / 2; i = i % (2 * (K - 1)); if (i > K - 1) i = 2 * (K - 1) - i;
      return R + F + Math.round(i);
    }
    if (s > 0) { i = Math.round(seek(sideAt, s)); return i < 1 ? 0 : R + i - 1; }
    return Math.round(seek(ringAt, u)) % R;
  }

  function behave(dt) {
    var w = takeAim();
    if (flick.on) {
      flick.t += dt;
      if (flick.t > 2 * (K - 1) * 2 / 24 * 2 || (!forcedIdle && flick.t > 0.1)) flick.on = false;
      if (flick.on) return;
    }
    step(dt, w);
    if (now - flick.want < 2.5 && forcedIdle && s > SF - 4) { flick.on = true; flick.t = 0; flick.last = now; flick.want = -1e9; }
  }

  // ---- drawing ---------------------------------------------------------------------------
  function draw() {
    var i = frameAt(), k, dir, p, key, breath, still_ = i === frameNow;
    frameNow = i;
    want(i);
    dir = (v >= 0 ? 1 : -1);
    var ahead = Math.min(9, 2 + Math.round(Math.abs(v) / 400));
    for (k = 1; k <= ahead; k++) {
      if (i < R && s <= 0) { want(mod(i + dir * k, R)); if (k < 3) want(mod(i - dir * k, R)); }
      else { if (i + dir * k >= R && i + dir * k < N) want(i + dir * k); if (i + k < N) want(i + k); if (i - k >= R) want(i - k); }
    }
    if (inflight < 3) for (k = 0; k < R; k += pinStep) if (!cache.has(near[k])) { want(k); if (inflight >= 4) break; }
    if (aim.front) for (k = 0; k < 4 && inflight < 6; k++) want(R + k);
    trim();
    p = picture(i);
    if (!p) return false;
    if (p.i !== i) stats.near++;
    breath = CFG.breath * (0.5 - 0.5 * Math.cos(now * 1.45));
    if (tex) {
      tex.breath = breath;                       // the scene swells the plane; the picture is only redrawn when the frame changes
      if (p.i === tex.frame && !dirty) return true;
      dirty = false;
      if (p.i === tex.frame) return true;
      paintTexture(p.b, p.i);
      return true;
    }
    key = p.i + ':' + Math.round(breath * 1e5 / 4);
    if (key === lastKey && !dirty) return true;
    if (still_ && !dirty && now - lastDraw < 0.03) return true;       // breathing alone needs no more than 30 pictures a second
    lastKey = key; dirty = false; lastDraw = now;

    var pr = geom.pr, W = geom.dw * pr, H = geom.dh * pr, X = geom.dx * pr, Y = geom.dy * pr;
    var gx = W * breath * 0.45, gy = H * breath;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    if (plate) ctx.drawImage(plate, X, Y, W, H);
    var c = M.crop, fx = (W + gx) / M.width, fy = (H + gy) / M.height;   // swells from the branch, which stays where it is
    ctx.drawImage(p.b, X - gx * 0.5 + c[0] * fx, Y - gy * 0.55 + c[1] * fy, c[2] * fx, c[3] * fy);
    if (X < 0) {                                                      // narrow screens: ease the branch out at the edge
      var cw = canvas.width, ch = canvas.height, fw = Math.round(Math.min(cw * 0.05, 18 * pr)), gr;
      ctx.globalCompositeOperation = 'destination-out';
      gr = ctx.createLinearGradient(0, 0, fw, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(0, 0, fw, ch);
      gr = ctx.createLinearGradient(cw, 0, cw - fw, 0); gr.addColorStop(0, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = gr; ctx.fillRect(cw - fw, 0, fw, ch);
    }
    ctx.globalCompositeOperation = 'source-over';
    stats.draws++;
    return true;
  }

  function paintTexture(b, i) {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(b, 0, 0, canvas.width, canvas.height);
    tex.frame = i; tex.dirty = true; tex.version++; tex.ready = true; stats.draws++;
  }
  // The filmed branch for the flat page, faded out at both sides of the picture.
  function makePlate() {
    imgFrame(CFG.base + M.branch.file).then(function (im) {
      var c = doc.createElement('canvas'), x, g, r = M.branch.rect, W = M.width;
      c.width = W; c.height = M.height; x = c.getContext('2d');
      x.drawImage(im, r[0], r[1], r[2], r[3]);
      x.globalCompositeOperation = 'destination-in';
      g = x.createLinearGradient(0, 0, W, 0);
      [[0.005, 0], [0.06, 0.06], [0.11, 0.32], [0.16, 0.72], [0.213, 1], [0.841, 1], [0.88, 0.72], [0.918, 0.32], [0.956, 0.06], [0.995, 0]].forEach(function (q) { g.addColorStop(q[0], 'rgba(0,0,0,' + q[1] + ')'); });
      x.fillStyle = g; x.fillRect(0, 0, W, M.height);
      plate = c; dirty = true;
    }, function () {});
  }

  // ---- loop ---------------------------------------------------------------------------
  function running() { return mode === 'frames' && visible && onScreen && !userPaused && mounted && !reduced; }
  function tick(t) {
    rafId = 0;
    if (!running()) return;
    var ts = t / 1000, dt = lastT ? Math.min(0.1, Math.max(0.001, ts - lastT)) : 0.016;
    lastT = ts; now += dt;
    behave(dt);
    if (draw() && !shown && (tex || plate || now > 4)) reveal();
    rafId = root.requestAnimationFrame(tick);
  }
  function kick() { if (tex && !CFG.autoplay) { lastT = 0; return; } if (!rafId && running()) { lastT = 0; dirty = true; rafId = root.requestAnimationFrame(tick); } }
  function done(m) { if (!readyDone) { readyDone = true; readyResolve({ mode: m }); } }
  function reveal() {                            // the poster is the same frame, so this change is not visible
    shown = true; if (!tex) canvas.style.opacity = '1';
    if (stillWrap) stillWrap.style.visibility = 'hidden';
    done('frames');
  }
  function toStill() {
    mode = 'still';
    if (tex) { stillTexture(); return; }
    if (canvas) canvas.style.display = 'none';
    if (stillWrap) stillWrap.style.visibility = 'visible';
    clearCache(); done('still');
  }
  function stillTexture() {                      // reduced motion, or the frames would not load: one good frame
    var fin = function () { done('still'); };
    clearCache();
    (M ? Promise.resolve(M) : manifest()).then(function (m) {
      if (!M) setup(m);
      layout();
      return imgFrame(CFG.base + (lite ? 'lite/' : '') + nameOf(M.poster)).then(function (im) { if (!shown) { frameNow = M.poster; paintTexture(im, M.poster); } });
    }).then(fin, fin);
  }
  function manifest() {
    // a sandboxed page may not fetch; the same data is there as a script
    return fetch(CFG.base + 'manifest.json?v=4').then(function (r) { if (!r.ok) throw new Error('http'); return r.json(); }).catch(function () {
      useImg = true;
      return new Promise(function (res, rej) {
        var sc = doc.createElement('script'); sc.src = CFG.base + 'manifest.js?v=4';
        sc.onload = function () { if (root.SnakeFrames) res(root.SnakeFrames); else rej(new Error('manifest')); };
        sc.onerror = rej; doc.head.appendChild(sc);
      });
    });
  }
  function boot() {
    if (booted) return;
    booted = true;
    manifest().then(function (m) { setup(m); layout(); if (!tex) makePlate(); loadAll(); }).catch(function () { if (mode === 'loading') toStill(); });
  }

  // what the flat page needs: the still picture and, over it, the canvas
  function flatParts() {
    if (root.getComputedStyle(el).position === 'static') el.style.position = 'relative';
    el.style.overflow = 'hidden';

    still = doc.createElement('img');
    still.alt = ''; still.decoding = 'async'; still.draggable = false; still.setAttribute('aria-hidden', 'true');
    // the still sits in its own box painted with the page colour and is screened onto it,
    // so its black background takes the page colour too
    stillWrap = doc.createElement('div');
    stillWrap.style.cssText = 'position:absolute;isolation:isolate;pointer-events:none;';
    still.style.cssText = 'display:block;width:100%;height:100%;max-width:none;user-select:none;opacity:0;transition:opacity .5s ease;mix-blend-mode:screen;';
    still.onload = function () { still.style.opacity = '1'; };
    still.src = CFG.base + 'poster.jpg';
    stillWrap.appendChild(still); el.appendChild(stillWrap);

    canvas.setAttribute('aria-hidden', 'true');
    canvas.style.cssText = 'position:absolute;left:0;top:0;width:100%;height:100%;display:block;pointer-events:none;opacity:0;';
    el.appendChild(canvas);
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
      var scr = root.screen, short = scr ? Math.min(scr.width, scr.height) : 1000;
      lite = CFG.lite == null ? short < 600 : !!CFG.lite; if (lite) { FW = 606; FH = 438; }
      canvas = doc.createElement('canvas');
      if (!tex) flatParts();
      try { ctx = canvas.getContext('2d', { alpha: true }); } catch (e) { ctx = null; }
      if (tex) { tex.canvas = canvas; canvas.width = tex.width = FW; canvas.height = tex.height = FH; }
      if (!el.getAttribute('role') && !el.getAttribute('aria-label')) {
        el.setAttribute('role', 'img');
        el.setAttribute('aria-label', 'A green tree python coiled on a branch. Its head turns to follow your pointer.');
      }
      hoverDevice = !root.matchMedia || root.matchMedia('(hover: hover)').matches;
      var mq = root.matchMedia ? root.matchMedia('(prefers-reduced-motion: reduce)') : null;
      reduced = !!(mq && mq.matches);

      layout();
      if (root.ResizeObserver) new ResizeObserver(layout).observe(el);
      root.addEventListener('resize', layout);
      if (root.IntersectionObserver) new IntersectionObserver(function (en) { onScreen = en[en.length - 1].isIntersecting; kick(); }, { rootMargin: '80px' }).observe(el);
      visible = doc.visibilityState !== 'hidden';
      doc.addEventListener('visibilitychange', function () { visible = doc.visibilityState !== 'hidden'; kick(); });

      if (CFG.interactive) {
        var o = { passive: true, capture: true };   // capture: nothing on the page can swallow the pointer
        ['pointermove', 'pointerdown', 'pointerover'].forEach(function (n) { root.addEventListener(n, onPointer, o); });
        ['touchstart', 'touchmove'].forEach(function (n) { root.addEventListener(n, onTouch, o); });
        ['touchend', 'touchcancel'].forEach(function (n) { root.addEventListener(n, onTouchEnd, o); });
      }
      if (!ctx || !root.fetch) { toStill(); return api; }
      if (reduced) { if (tex) stillTexture(); else done('still'); } else boot();      // reduced motion: the photograph, nothing else is loaded
      if (mq && mq.addEventListener) mq.addEventListener('change', function () { reduced = mq.matches; if (!reduced) { boot(); kick(); } });
      return api;
    },

    /** For a 3D scene. Nothing is put on the page: the snake, cut out, is drawn on Snake.texture.canvas.
     *  `element` is the scene's own canvas or its box (used to pause off screen and for lookAt fractions).
     *  options.head: function returning where the resting head is, in window px, measured each time:
     *    { x, y        the picture's anchor point projected to the screen
     *      w           width of the whole 1200 px picture on screen
     *      right, down optional [dx, dy]: the picture's full width and height as screen vectors, for a tilted plane }
     *    or null while it is not known. */
    mountTexture: function (element, options) {
      if (mounted) return api;
      tex = api.texture = { canvas: null, width: FW, height: FH, dirty: false, version: 0, ready: false, frame: -1, breath: 0 };
      return api.mount(element, options);
    },

    /** Leave texture mode: the snake goes on as a flat picture in the mounted element, with the frames it already has.
     *  For a scene that cannot go on (lost graphics context). */
    toPage: function () {
      if (!tex) return api;
      tex = api.texture = null; CFG.head = null; clearCache();
      canvas = doc.createElement('canvas'); flatParts();
      try { ctx = canvas.getContext('2d', { alpha: true }); } catch (e) { ctx = null; }
      decodeW = 0; lastKey = ''; dirty = true; shown = false; frameNow = -1;
      layout(); if (M) makePlate();
      if (!ctx) toStill(); else if (mode === 'frames') kick();
      return api;
    },

    /** null, or in texture mode { canvas, width, height, dirty, version, ready, breath }. Set dirty to false after an upload. */
    texture: null,

    /** Texture mode: advance by dt seconds. Call once a frame. Returns true when the picture must be uploaded. */
    update: function (dt) {
      if (!tex) return false;
      if (running()) {
        dt = clamp(dt || 0, 0, 0.1); now += dt;
        if (dt) behave(dt); else takeAim();
        if (draw() && !shown) reveal();
      }
      return tex.dirty;
    },

    /** Picture geometry in picture px (1200x640): anchor, crop, branch, body, contact. null until the manifest is in. */
    picture: function () {
      return M ? { width: M.width, height: M.height, anchor: [M.anchor[0] * M.width, M.anchor[1] * M.height], crop: M.crop.slice(), branch: M.branch, body: M.body, contact: M.contact, base: CFG.base } : null;
    },

    /** Where the snout is now, in picture px, within about 15 px. angle is null when it faces the camera. */
    head: function () {
      if (!M) return null;
      var f, i, a, b, w, q;
      if (s > 0) { q = M.snout.front; f = clamp(seek(sideAt, s), 0, F); i = Math.floor(f); a = i < 1 ? M.snout.ring[0] : q[i - 1]; b = q[Math.min(i, F - 1)]; w = f - i; }
      else { q = M.snout.ring; f = seek(ringAt, u); i = Math.floor(f); a = q[i % R]; b = q[(i + 1) % R]; w = f - i; }
      return { x: a[0] + (b[0] - a[0]) * w, y: a[1] + (b[1] - a[1]) * w, angle: s > 0 ? null : uToAngle(u) };
    },

    /** Hold one direction at once, for still pictures: degrees, 'front', or null to let go. */
    hold: function (a) { pin = a == null ? null : a; },

    /** Look toward a point given as fractions of the mounted element (0,0 top left; 1,1 bottom right). */
    lookAt: function (xf, yf) { virt = [xf, yf == null ? 0.5 : yf]; lockEl = null; },

    /** Look at an element (keyboard focus) until lookAtElement(null) or the pointer moves. */
    lookAtElement: function (target) { lockEl = target || null; },

    /** true: turn to the camera. false: follow the pointer again. */
    setIdle: function (on) { forcedIdle = !!on; },

    /** A tongue flick. Only while it faces the camera (setIdle), never while it follows the pointer. */
    flick: function () {
      if (reduced || mode !== 'frames' || !forcedIdle || flick.on || now - flick.last < 3) return false;
      flick.want = now; return true;
    },

    /** Where the picture sits inside the element, in CSS px (before any CSS transform). */
    rect: function () { return { x: geom.dx, y: geom.dy, w: geom.dw, h: geom.dh, W: geom.w, H: geom.h }; },
    /** Re-read the element size and the config (after changing Snake.config). */
    layout: function () { if (mounted) layout(); },

    pause: function () { userPaused = true; },
    resume: function () { userPaused = false; kick(); },

    /** For tests and debugging. angle: where the snout points now, in degrees, 0 right, 90 down,
     *  180 left, 270 up; null while it faces the camera or is on its way there. */
    state: function () {
      return {
        mode: reduced ? 'still' : mode, running: running() && !!rafId, reduced: reduced,
        angle: M && s <= 0 ? +uToAngle(u).toFixed(1) : null, target: aim.front ? 'front' : +aim.angle.toFixed(1),
        frame: frameNow < 0 ? null : nameOf(frameNow).replace('.webp', ''), index: frameNow, ringFrames: R,
        speed: +v.toFixed(1), front: M ? +(s / SF).toFixed(3) : 0, flick: flick.on,
        loaded: got, frames: N, lite: lite, steady: !!M && frameNow >= 0 && near[frameNow] === frameNow && !!cache.get(frameNow) && !!cache.get(frameNow).bmp, cache: cache.size, decodeW: decodeW, draws: stats.draws, substituted: stats.near,
        background: bgColor, canvas: canvas ? [canvas.width, canvas.height] : null
      };
    },
    config: CFG
  };

  root.Snake = api;
})(window);
