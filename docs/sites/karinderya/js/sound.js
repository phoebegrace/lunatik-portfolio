// Every sound is made here with Web Audio; there are no sound files. Nothing starts before the first touch.
const R = Math.random;
export class Sound {
  constructor() { this.on = true; this.ctx = null; this.pans = {}; this.live = 0; }
  // called inside a real touch or key press
  wake() {
    if (!this.ctx) { const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; this.ctx = new AC({ latencyHint: 'interactive' }); this.make(); }
    if (this.ctx.state === 'suspended' && this.run) this.ctx.resume();
  }
  set(on) { this.on = on; if (this.ctx) this.main.gain.setTargetAtTime(on ? .9 : 0, this.ctx.currentTime, .04); }
  hold(run) { this.run = run; if (!this.ctx) return; if (run) this.ctx.resume(); else { for (const k in this.pans) this.pans[k].g.gain.value = 0; this.ctx.suspend(); } }
  make() {
    const c = this.ctx, sr = c.sampleRate; this.main = c.createGain(); this.main.gain.value = this.on ? .9 : 0;
    const lim = c.createDynamicsCompressor(); lim.threshold.value = -14; lim.ratio.value = 5; lim.attack.value = .004; lim.release.value = .18; const up = c.createGain(); up.gain.value = 1.9; /* phone speakers are small */ this.main.connect(lim); lim.connect(up); up.connect(c.destination);
    // a short wooden room, so that things do not sound glued to the ear
    const ir = c.createBuffer(2, sr * .28 | 0, sr); for (let h = 0; h < 2; h++) { const d = ir.getChannelData(h); let y = 0; for (let i = 0; i < d.length; i++) { const t = i / sr; y += (R() * 2 - 1 - y) * .45; d[i] = y * Math.exp(-t * 19) * (i < 90 ? i / 90 : 1); } } this.room = c.createConvolver(); this.room.buffer = ir; const rg = c.createGain(); rg.gain.value = .5; this.room.connect(rg); rg.connect(this.main);
    this.noise = this.buf(2, d => { for (let i = 0; i < d.length; i++) d[i] = R() * 2 - 1; });
    // frying: noise whose loudness flickers quickly, with hundreds of tiny pops of boiling water in it
    this.fry = this.buf(3.1, d => { let m = .5, tm = .5, n = 0, lp = 0; for (let i = 0; i < d.length; i++) { if (n-- <= 0) { tm = .25 + R() * R() * 1.1; n = sr * (.004 + R() * .03); } m += (tm - m) * .006; const w = R() * 2 - 1; lp += (w - lp) * .55; d[i] = (w * .6 + lp * .5) * m * .34; } this.pops(d, sr, 330, .0009, .004, .5); this.loop(d); });
    this.dry = this.buf(3.7, d => { for (let i = 0; i < d.length; i++) d[i] = (R() * 2 - 1) * .018; this.pops(d, sr, 26, .0012, .007, .95); this.loop(d); });
    this.street();
  }
  buf(s, f) { const b = this.ctx.createBuffer(1, this.ctx.sampleRate * s | 0, this.ctx.sampleRate); f(b.getChannelData(0)); return b; }
  loop(d) { const n = 2000; for (let i = 0; i < n; i++) { const k = i / n; d[i] = d[i] * k + d[d.length - n + i] * (1 - k); } for (let i = 0; i < n; i++) d[d.length - n + i] *= 1; }
  pops(d, sr, per, a, b, amp) { const n = per * d.length / sr; for (let j = 0; j < n; j++) { const s = R() * d.length | 0, tau = (a + R() * (b - a)) * sr, v = amp * (.08 + R() ** 4 * .92), f = (1800 + R() * 6200) / sr * 6.283, l = tau * 5 | 0; for (let i = 0; i < l && s + i < d.length; i++) d[s + i] += Math.sin(i * f) * (R() * .5 + .5) * Math.exp(-i / tau) * v; } }
  play(buffer, o = {}) { const c = this.ctx, s = c.createBufferSource(); s.buffer = buffer; s.loop = !!o.loop; s.playbackRate.value = o.rate || 1; return s; }
  out(pan = 0, wet = .25) { const c = this.ctx, g = c.createGain(); let t = g; if (c.createStereoPanner) { const p = c.createStereoPanner(); p.pan.value = pan; g.connect(p); t = p; } t.connect(this.main); if (wet) { const w = c.createGain(); w.gain.value = wet; t.connect(w); w.connect(this.room); } return g; }
  get ok() { return this.ctx && this.on && this.run && this.ctx.state === 'running' && this.live < 16; }
  // bursts of filtered noise: from and to are filter centres
  hiss(o) { if (!this.ok) return; const c = this.ctx, t = c.currentTime + (o.at || 0), s = this.play(this.noise), f = c.createBiquadFilter(), g = this.out(o.pan, o.wet); f.type = o.type || 'bandpass'; f.Q.value = o.q || .8; f.frequency.setValueAtTime(o.from, t); f.frequency.exponentialRampToValueAtTime(o.to || o.from, t + o.d); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(o.v, t + (o.a || .004)); g.gain.exponentialRampToValueAtTime(.0004, t + o.d); s.connect(f); f.connect(g); s.start(t, R() * 1.5, o.d + .05); this.count(s); }
  // struck things: a few partials that die away at their own speed
  hit(P, o = {}) { if (!this.ok) return; const c = this.ctx, t = c.currentTime + (o.at || 0), g = this.out(o.pan, o.wet ?? .3); g.gain.value = (o.v || .2); let last; for (const [f, a, d, slide] of P) { const s = c.createOscillator(), e = c.createGain(); s.frequency.setValueAtTime(f * (o.rate || 1), t); if (slide) s.frequency.exponentialRampToValueAtTime(slide, t + d); e.gain.setValueAtTime(0, t); e.gain.linearRampToValueAtTime(a, t + .0015); e.gain.exponentialRampToValueAtTime(.0003, t + d); s.connect(e); e.connect(g); s.start(t); s.stop(t + d + .02); last = last && last.d > d ? last : { s, d }; } this.count(last.s); }
  count(n) { this.live++; n.onended = () => this.live--; }
  // ---- kitchen
  sizzle(id, pan, h) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; let p = this.pans[id];
    if (!p) { if (!h.b) return; p = this.pans[id] = { g: this.out(pan, .18), hp: c.createBiquadFilter(), pk: c.createBiquadFilter(), fg: c.createGain(), dg: c.createGain() }; p.g.gain.value = 0; p.hp.type = 'highpass'; p.hp.frequency.value = 2200; p.pk.type = 'peaking'; p.pk.frequency.value = 5600; p.pk.Q.value = .6; p.pk.gain.value = 5; p.a = this.play(this.fry, { loop: true, rate: .92 + R() * .16 }); p.b = this.play(this.dry, { loop: true, rate: .9 + R() * .2 }); p.a.connect(p.hp); p.hp.connect(p.pk); p.pk.connect(p.fg); p.fg.connect(p.g); p.b.connect(p.dg); p.dg.connect(p.g); p.a.start(0, R() * 2); p.b.start(0, R() * 2); }
    const fry = h.b * (1 - h.smoke * .85) * (.72 + h.wet * .28), v = (h.type === 'rice' ? .5 : 1) * (.8 + .12 * (h.n || 0));
    p.g.gain.setTargetAtTime(h.b ? .36 * v : 0, t, h.b ? .09 : .25); p.fg.gain.setTargetAtTime(fry, t, .15); p.dg.gain.setTargetAtTime(.25 + h.smoke * .9, t, .2); p.hp.frequency.setTargetAtTime(1300 + 1500 * (1 - h.wet), t, .3); p.pk.frequency.setTargetAtTime(4200 + 2600 * (1 - h.wet), t, .3);
  }
  drop(pan) { this.hiss({ from: 7600, to: 2800, d: .5, v: .42, pan, type: 'bandpass', q: .5 }); this.hiss({ from: 3200, to: 1800, d: .16, v: .25, pan }); this.hit([[150, .5, .09, 90]], { v: .25, pan }); }
  turn(pan) { this.scrapeS(pan); this.hiss({ from: 6800, to: 3800, d: .42, v: .3, pan, at: .17, q: .5 }); this.hit([[1870, .5, .16], [3120, .35, .11], [4680, .2, .07]], { v: .07, pan, at: .16, rate: .96 + R() * .08 }); }
  scrapeS(pan) { this.hiss({ from: 2300, to: 3900, d: .17, v: .2, pan, q: 2.4, a: .05 }); this.hit([[1910, .4, .13], [3090, .3, .1]], { v: .05, pan }); }
  nudge(pan) { this.hiss({ from: 2600, to: 2200, d: .09, v: .1, pan, q: 2.4, a: .02 }); }
  crack(pan) { this.hiss({ from: 3600, to: 2400, d: .028, v: .55, pan, q: .7, a: .001 }); this.hit([[182, .8, .05, 120], [640, .35, .03]], { v: .3, pan }); this.hiss({ from: 4300, to: 2500, d: .035, v: .5, pan, at: .055, a: .001 }); this.hiss({ from: 900, to: 380, d: .15, v: .28, pan, at: .11, q: 1.2, a: .03 }); this.hiss({ from: 6400, to: 3400, d: .5, v: .28, pan, at: .17, q: .5 }); }
  toss(pan) { for (let i = 0; i < 9; i++) this.hiss({ from: 2600 + R() * 2200, to: 1700, d: .07 + R() * .05, v: .11 + R() * .1, pan, at: .04 + i * .034 + R() * .015, q: .8 }); this.scrapeS(pan); this.hit([[420, .6, .1], [1340, .4, .13], [2510, .25, .09]], { v: .17, pan, at: .36 }); }
  tick() { this.hit([[2210, 1, .2], [3980, .35, .12]], { v: .30 }); }
  plate(pan) { this.hit([[905, .6, .11], [2105, .5, .15], [3710, .3, .1], [5230, .14, .06]], { v: .39, pan, rate: .97 + R() * .07 }); this.hiss({ from: 2600, d: .014, v: .47, pan, a: .001 }); }
  scoop(pan) { this.hiss({ from: 1500, to: 2400, d: .15, v: .30, pan, a: .05, q: .9 }); this.hit([[760, .5, .09], [1820, .4, .12]], { v: .18, pan, at: .17 }); }
  // ---- the trash cans: the plastic flap knocks twice, and what falls in sounds like itself
  lid(pan) { this.hit([[310, .6, .05, 240], [860, .3, .03]], { v: .2, pan }); this.hiss({ from: 900, to: 500, d: .06, v: .12, pan }); [[.15, .1], [.27, .05]].forEach(([at, v]) => this.hit([[340, .6, .04, 270], [930, .3, .025]], { v, pan, at })); }
  bin(k, pan) {
    if (k === 'bottle') { this.hit([[1180, .5, .09], [2740, .4, .07], [4150, .2, .04]], { v: .13, pan, at: .05 }); this.hit([[1240, .4, .06], [2860, .3, .05]], { v: .05, pan, at: .17 }); }
    else if (k === 'shells') for (let i = 0; i < 6; i++) this.hiss({ from: 5200 + R() * 2000, to: 3800, d: .025, v: .08 + R() * .07, pan, at: .03 + i * .022 + R() * .01, q: 1.6 });
    else if (k === 'cup') { this.hit([[640, .5, .05], [1490, .4, .035]], { v: .15, pan, at: .05 }); this.hit([[700, .4, .035], [1600, .3, .025]], { v: .07, pan, at: .14 }); }
    else if (k === 'wrap') for (let i = 0; i < 9; i++) this.hiss({ from: 3600 + R() * 3600, to: 3000, d: .03 + R() * .03, v: .05 + R() * .08, pan, at: R() * .2, q: 1.2 });
    else { this.hit([[120, .6, .08, 75]], { v: .22, pan, at: .05 }); this.hiss({ from: 800, to: 380, d: .11, v: .16, pan, at: .04 }); }
  }
  soft(pan) { this.hiss({ from: 1100, to: 700, d: .07, v: .17, pan, a: .006 }); }
  gas(pan) { for (let i = 0; i < 2; i++) this.hiss({ from: 3900, d: .012, v: .26, pan, at: i * .09, a: .001 }); this.hiss({ from: 210, to: 420, d: .42, v: .34, pan, at: .19, a: .07, q: .7 }); }
  cap(pan) { this.hit([[2600, .7, .05], [4300, .5, .04]], { v: .2, pan }); this.hiss({ from: 5200, to: 7600, d: .42, v: .2, pan, at: .03, q: .5 }); [.22, .3, .36, .4].forEach((t, i) => this.hit([[3300 + i * 130, .6, .05], [5900, .4, .035]], { v: .07 / (1 + i * .4), pan, at: t })); this.hit([[1480, .5, .14], [2960, .3, .1]], { v: .08, pan, at: .5 }); }
  pour(on) {
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!on) { const p = this.pr; if (p) { p.g.gain.setTargetAtTime(0, t, .04); p.s.stop(t + .3); this.pr = null; } return; } if (!this.ok || this.pr) return;
    const s = this.play(this.noise, { loop: true }), f = c.createBiquadFilter(), g = this.out(.45, .2); f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.setValueAtTime(900, t); f.frequency.linearRampToValueAtTime(2300, t + 1.7); g.gain.value = 0; g.gain.setTargetAtTime(.16, t, .05); s.connect(f); f.connect(g); s.start(); this.pr = { s, g, n: 0 };
  }
  pourLevel(l) { // blips climb as the glass fills: the level can be heard
    if (this.pr && this.pr.n++ % 4 === 0) { const f = 330 + l * 620 + R() * 130; this.hit([[f, .9, .07, f * 1.35]], { v: .075, pan: .45 }); }
  }
  ice(pan) { [0, .06, .15].forEach(t => this.hit([[3500 + R() * 1400, .7, .12], [6100 + R() * 900, .4, .08]], { v: .11, pan, at: t + R() * .03 })); }
  coin() { const r = .92 + R() * .16; this.hit([[3180, .6, .32], [4870, .5, .26], [6930, .3, .17], [7810, .2, .1]], { v: .30, rate: r }); this.hit([[140, .5, .05]], { v: .42 }); }
  paper() { this.hiss({ from: 3200, to: 5200, d: .11, v: .1, q: .7, a: .03 }); }
  drawer() { this.hiss({ from: 380, to: 620, d: .24, v: .25, a: .08, q: 1.2, pan: -.5 }); this.hit([[142, 1, .1, 105]], { v: .34, at: .2, pan: -.5 }); [0, .03].forEach(t => this.hit([[4100, .4, .1], [5900, .3, .08]], { v: .03, at: .22 + t, pan: -.5 })); }
  bell() { this.hit([[1208, .7, .95], [2916, .5, .7], [5120, .28, .42], [6890, .14, .22]], { v: .44, wet: .5 }); this.hit([[2400, .5, .012]], { v: .52 }); }
  money() { [0, .07, .12].forEach(t => setTimeout(() => this.coin(), t * 1000)); }
  bad() { this.hit([[196, .8, .16, 160], [392, .2, .1]], { v: .48 }); }
  // a customer's tone of voice without words: two or three hummed syllables through a mouth-shaped filter
  voice(kind, look, pan) {
    if (!this.ok) return; const c = this.ctx, base = look === 'kuya' ? 118 : 205, M = { impatient: [1.15, .95, 1.2], changer: [1.3, 1], picky: [.95, 1.1, .85], haggler: [1, 1.2, 1.45], phone: [1.1, 1.35], critic: [.9, .82], bill: [1.2, 1.25, 1.1], lista: [1.05, 1.3, 1.1], jumper: [1.3, 1.05, 1.15] }[kind] || [1, 1.1]; let t = c.currentTime + .03;
    const o = c.createOscillator(), a = c.createBiquadFilter(), b = c.createBiquadFilter(), g = c.createGain(), e = this.out(pan, .5); o.type = 'sawtooth'; a.type = b.type = 'bandpass'; a.Q.value = 5; b.Q.value = 7; a.frequency.value = 430; b.frequency.value = 1150; g.gain.value = 0; o.connect(a); o.connect(b); a.connect(g); b.connect(g); g.connect(e); e.gain.value = .5; o.start(t);
    for (const m of M) { const d = .11 + R() * .07; o.frequency.setValueAtTime(base * m, t); o.frequency.linearRampToValueAtTime(base * m * .9, t + d); a.frequency.linearRampToValueAtTime(380 + R() * 320, t + d); b.frequency.linearRampToValueAtTime(950 + R() * 700, t + d); g.gain.linearRampToValueAtTime(.5, t + .03); g.gain.linearRampToValueAtTime(0, t + d); t += d + .035; } o.stop(t + .05); this.count(o);
  }
  drum(pan) { [0, .075, .15, .225, .52, .595, .67].forEach((t, i) => this.hit([[320 + (i % 4) * 34, .7, .045, 210], [880, .25, .02]], { v: .13, pan, at: t })); }
  // ---- the ref: the rubber lets go with a soft smack, bottles in the door knock together; shutting is a thump
  door(open, pan) {
    if (open) { this.hiss({ from: 520, to: 900, d: .09, v: .4, pan, a: .012, q: .9 }); this.hit([[118, .9, .07, 82], [310, .3, .04]], { v: .3, pan }); this.hiss({ from: 2600, to: 5200, d: .38, v: .07, pan, at: .08, a: .12, q: .5 }); [.13, .17, .24].forEach((t, i) => this.hit([[2350 + i * 420, .6, .09], [4300 + i * 300, .35, .06]], { v: .06, pan, at: t })); }
    else { this.hit([[96, 1, .11, 62], [205, .5, .06]], { v: .42, pan }); this.hiss({ from: 700, to: 320, d: .1, v: .34, pan, a: .004, q: .8 }); [.03, .08].forEach((t, i) => this.hit([[2500 + i * 500, .6, .08], [4700, .3, .05]], { v: .055, pan, at: t })); }
  }
  fridge(on, pan) { // the motor, heard only while the door is open
    if (!this.ctx) return; const c = this.ctx, t = c.currentTime; if (!on) { const f = this.fr; if (f) { f.g.gain.setTargetAtTime(0, t, .06); f.o.forEach(o => o.stop(t + .5)); this.fr = null; } return; } if (this.fr || !this.ok) return;
    const g = this.out(pan, .1), o = [[60, .5], [120, 1], [181, .35], [240, .22], [361, .1]].map(([f, a]) => { const s = c.createOscillator(), q = c.createGain(); s.type = 'sine'; s.frequency.value = f; q.gain.value = a; s.connect(q); q.connect(g); s.start(); return s; }); g.gain.value = 0; g.gain.setTargetAtTime(.05, t, .18); this.fr = { g, o };
  }
  refHum(pan) { const f = this.fr; if (f) { const t = this.ctx.currentTime; f.g.gain.setTargetAtTime(.1, t, .5); } [0, .42].forEach(at => this.hit([[660, .6, .26], [1320, .12, .2], [120, .5, .3]], { v: .13, pan, at })); }
  spill() { this.hiss({ from: 1600, to: 500, d: .5, v: .28, pan: .45, a: .02 }); }
  // ---- the street behind the customers
  street() {
    const c = this.ctx, sr = c.sampleRate; const bed = this.buf(6.3, d => { let y = 0, z = 0; for (let i = 0; i < d.length; i++) { y = y * .985 + (R() * 2 - 1) * .11; z += (y - z) * .2; d[i] = z * (.75 + .25 * Math.sin(i / d.length * 6.283 * 2)); } this.loop(d); });
    // murmur: several low voices without words, syllables as swells of a vowel-shaped tone
    const mur = this.buf(7.9, d => { for (let v = 0; v < 6; v++) { const f0 = (v % 2 ? 185 : 112) * (1 + R() * .2), F1 = 420 + R() * 260, F2 = 1050 + R() * 700; let i = R() * sr * .4 | 0; while (i < d.length) { const l = (.09 + R() * .16) * sr | 0, a = (.25 + R() * .75) * (R() < .16 ? 0 : 1), fr = f0 * (.88 + R() * .28), q = F1 * (.8 + R() * .4), w = F2 * (.8 + R() * .4); for (let k = 0; k < l && i + k < d.length; k++) { const t = k / sr, ph = fr * t * 6.283, e = Math.sin(Math.PI * k / l); let s = 0; for (let h = 1; h < 12; h++) { const f = fr * h; s += Math.sin(ph * h) / h * (Math.exp(-(((f - q) / 170) ** 2)) + .5 * Math.exp(-(((f - w) / 260) ** 2)) + .05); } d[i + k] += s * e * a * .12; } i += l + (R() < .2 ? (.2 + R() * .7) * sr : .02 * sr) | 0; } } this.loop(d); });
    const a = this.play(bed, { loop: true }), g = this.out(0, 0), f = c.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = 700; g.gain.value = .12; a.connect(f); f.connect(g); a.start();
    const b = this.play(mur, { loop: true }), h = this.out(.1, .7), l = c.createBiquadFilter(); l.type = 'lowpass'; l.frequency.value = 1500; h.gain.value = .07; b.connect(l); l.connect(h); b.start(); this.mur = h; this.nextPass = 6; this.nextBird = 3;
  }
  crowd(n) { if (this.mur) this.mur.gain.setTargetAtTime(.05 + n * .03, this.ctx.currentTime, 1); }
  ambient(dt, fan) {
    if (!this.ok) return; if ((this.nextPass -= dt) < 0) { this.nextPass = 22 + R() * 28; this.tricycle(); } if ((this.nextBird -= dt) < 0) { this.nextBird = 7 + R() * 16; const p = R() * 2 - 1, f = 3600 + R() * 1400; for (let i = 0; i < 2 + R() * 3; i++) this.hit([[f, .6, .07, f * (1.2 + R() * .2)]], { v: .022, pan: p, at: i * .13, wet: .8 }); }
    if (fan && !this.fan) { const c = this.ctx, s = this.play(this.noise, { loop: true }), f = c.createBiquadFilter(), g = this.out(-.3, .1), m = c.createOscillator(), mg = c.createGain(); f.type = 'bandpass'; f.frequency.value = 420; f.Q.value = .5; g.gain.value = .022; m.frequency.value = 6; mg.gain.value = .006; m.connect(mg); mg.connect(g.gain); s.connect(f); f.connect(g); s.start(); m.start(); this.fan = 1; }
  }
  tricycle() {
    const c = this.ctx, t = c.currentTime, d = 7 + R() * 3, g = c.createGain(), lp = c.createBiquadFilter(), p = c.createStereoPanner ? c.createStereoPanner() : c.createGain(), dir = R() < .5 ? 1 : -1, am = c.createGain(), put = c.createOscillator(), pg = c.createGain(); lp.type = 'lowpass'; lp.frequency.setValueAtTime(260, t); lp.frequency.linearRampToValueAtTime(900, t + d * .5); lp.frequency.linearRampToValueAtTime(220, t + d);
    const f = 74 + R() * 26; for (const [m, a] of [[1, .5], [2.01, .3], [.5, .4]]) { const o = c.createOscillator(), q = c.createGain(); o.type = 'sawtooth'; o.frequency.setValueAtTime(f * m * 1.05, t); o.frequency.linearRampToValueAtTime(f * m * .93, t + d); q.gain.value = a; o.connect(q); q.connect(am); o.start(t); o.stop(t + d); } const n = this.play(this.noise, { loop: true }), ng = c.createGain(); ng.gain.value = .35; n.connect(ng); ng.connect(am); n.start(t); n.stop(t + d);
    am.gain.value = .6; put.type = 'square'; put.frequency.value = 23; pg.gain.value = .35; put.connect(pg); pg.connect(am.gain); put.start(t); put.stop(t + d); am.connect(lp); lp.connect(g); g.connect(p); p.connect(this.main); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.1, t + d * .5); g.gain.linearRampToValueAtTime(0, t + d); if (p.pan) { p.pan.setValueAtTime(-dir, t); p.pan.linearRampToValueAtTime(dir, t + d); }
  }
}
