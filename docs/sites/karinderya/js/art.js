// Pictures: loaded, decoded, and drawn by name + state + anchor (see img/index.json).
export class Art {
  constructor(index, base) { this.p = index.pictures; this.ix = index; this.base = base; this.im = new Map(); this.miss = new Set(); }
  files(names) { const o = []; for (const n of names) { const p = this.p[n]; if (p) for (const k in p.states) o.push(p.states[k]); } return [...new Set(o)]; }
  async load(names, step) {
    const fs = this.files(names).filter(f => !this.im.has(f)); let n = 0, i = 0;
    const one = async f => {
      for (let t = 0; t < 3; t++) try {
        const im = new Image(); im.decoding = 'async'; im.src = this.base + f; await im.decode();
        // a bitmap stays decoded, so the first draw does not stutter
        this.im.set(f, self.createImageBitmap ? await createImageBitmap(im).catch(() => im) : im); return;
      } catch (e) { await new Promise(r => setTimeout(r, 250 * (t + 1))); }
      this.miss.add(f);
    };
    await Promise.all(Array.from({ length: 6 }, async () => { while (i < fs.length) { await one(fs[i++]); step && step(++n / fs.length); } }));
  }
  drop(keep) { const k = new Set(this.files(keep)); for (const [f, im] of this.im) if (!k.has(f)) { im.close && im.close(); this.im.delete(f); } }
  has(n) { return !!this.p[n] && this.files([n]).every(f => this.im.has(f)); }
  get(n, st) { const p = this.p[n]; if (!p) return null; const f = (st && p.states[st]) || p.states[(p.alias || {})[st]] || p.states.base || p.file; return this.im.get(f); }
  // draws with the anchor on 0,0 of the current transform; k = pixels per table unit
  draw(c, n, st, k, a = 1, sc = 1) {
    const p = this.p[n], im = this.get(n, st); if (!im || a <= 0) return; const w = p.units[0] * k * sc, h = p.units[1] * k * sc, o = c.globalAlpha;
    c.globalAlpha = o * a; c.drawImage(im, -p.anchor[0] * w, -p.anchor[1] * h, w, h); c.globalAlpha = o;
  }
  // crossfade: stops = [[state, second], ...] in order; the lower picture stays, the next one grows over it
  fade(c, n, stops, t, k, sc = 1, a = 1) {
    const [A, B, f] = mix(stops.filter(s => this.p[n].states[s[0]] || (this.p[n].alias || {})[s[0]]), t);
    if (!B || f <= 0 || A === B) return this.draw(c, n, A, k, a, sc);
    this.draw(c, n, A, k, a, sc); this.draw(c, n, B, k, a * f, sc);
  }
}
export function mix(stops, t) {
  if (!stops.length) return [null, null, 0]; if (t <= stops[0][1]) return [stops[0][0], null, 0];
  for (let i = 1; i < stops.length; i++) if (t < stops[i][1]) { const f = (t - stops[i - 1][1]) / (stops[i][1] - stops[i - 1][1]); return [stops[i - 1][0], stops[i][0], f * f * (3 - 2 * f)]; }
  return [stops[stops.length - 1][0], null, 0];
}
export const mainStops = m => [['raw', m.half * .25], ['half', m.half * 1.05], ['right', m.just], ['right', m.dark - .2 * (m.dark - m.just)], ['burnt', m.burnt]];
export const eggStops = e => [['crack', 0], ['raw', .25], ['half', e.set], ['right', e.malasado], ['right', e.luto - .9], ['luto', e.luto + .2], ['luto', e.brown], ['burnt', e.burnt]];

// ------------------------------------------------ small things made once in code: a frying bubble and soft steam
function canvas(w, h) { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }
export function bubble() {
  const S = 64, c = canvas(S, S), g = c.getContext('2d'), d = g.createImageData(S, S), sm = (a, b, x) => { x = Math.max(0, Math.min(1, (x - a) / (b - a))); return x * x * (3 - 2 * x); };
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const X = (x - 31.5) / 29, Y = (y - 31.5) / 27, r = Math.hypot(X, Y), ins = sm(1.04, .95, r), ring = Math.exp(-(((r - .9) / .15) ** 2)) * ins, cr = Math.exp(-(((r - .72) / .17) ** 2)) * sm(.15, .95, (X * .65 + Y * .75) / Math.max(r, .01)) * ins, gl = Math.exp(-(((X + .38) / .2) ** 2 + ((Y + .42) / .17) ** 2)) * ins;
    const light = cr * .42 + gl * .9 + .04 * ins, dark = ring * .42, a = Math.min(1, light + dark * (1 - light)), i = (y * S + x) * 4; if (a <= 0) continue;
    d.data[i] = 255 * (light * 1) / a; d.data[i + 1] = 255 * (light * (.82 + .16 * gl)) / a; d.data[i + 2] = 255 * (light * (.55 + .38 * gl)) / a; d.data[i + 3] = 255 * a;
  }
  g.putImageData(d, 0, 0); return c;
}
export function steamPic(seed, dark) {
  const W = 96, H = 128, c = canvas(W, H), g = c.getContext('2d'), d = g.createImageData(W, H); let s = seed * 9301 + 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const oct = [[4, 5], [7, 9], [13, 18]].map(([a, b]) => ({ a, b, v: Array.from({ length: (a + 1) * (b + 1) }, rnd) }));
  const n = (o, x, y) => { const X = x * o.a, Y = y * o.b, i = Math.min(o.a - 1, X | 0), j = Math.min(o.b - 1, Y | 0), e = t => t * t * (3 - 2 * t), u = e(X - i), v = e(Y - j), q = (i, j) => o.v[j * (o.a + 1) + i]; return (q(i, j) * (1 - u) + q(i + 1, j) * u) * (1 - v) + (q(i, j + 1) * (1 - u) + q(i + 1, j + 1) * u) * v; };
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const t = y / H, sh = Math.sin(t * 6 + seed) * .07, X = Math.max(0, Math.min(.999, x / W + sh * .8)), z = n(oct[0], X, t) * .55 + n(oct[1], X, t) * .3 + n(oct[2], X, t) * .15, u = (x / W - .5 + .1 * Math.sin(t * 5 + seed)) / (.15 + .17 * (1 - t));
    const e = Math.max(0, Math.min(1, x / W / .15)) * Math.max(0, Math.min(1, (1 - x / W) / .15)), a = Math.max(0, z - .33) * 1.7 * Math.exp(-u * u) * Math.min(1, t / .35) * Math.min(1, (1 - t) / .25) * e, i = (y * W + x) * 4, k = dark ? 62 : 255;
    d.data[i] = k; d.data[i + 1] = k * (dark ? .97 : .99); d.data[i + 2] = k * (dark ? .94 : .97); d.data[i + 3] = 255 * Math.min(1, a);
  }
  g.putImageData(d, 0, 0); return c;
}
