// Our own small QR code maker: no library, no service. Byte mode, error correction level M (15 percent), versions 1 to 40.
//   qr(text) -> {size, version, mask, get(x, y)}             get is true for a dark module; size leaves the quiet zone out
//   drawQr(ctx, text, x, y, size, {dark, light, quiet = 4})  the square x, y, size includes the quiet zone; light: null leaves the ground as it is
//   ticketText(code)                                         the only words a ticket's code may hold: no name, no email, no link
export const ticketText = code => `PHOEBES ARENA SAMPLE TICKET, NOT VALID FOR ENTRY ${code}`;

// level M: correction bytes in each block, and the number of blocks, for versions 1 to 40
const ECC = [10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, ...Array(19).fill(28)], BLOCKS = [1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23, 25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49];
/** centres of the small alignment squares along one side */
const spots = v => { if (v === 1) return []; const n = Math.floor(v / 7) + 2, step = v === 32 ? 26 : Math.ceil((v * 4 + 4) / (n * 2 - 2)) * 2, L = [6]; for (let p = v * 4 + 10; L.length < n; p -= step) L.splice(1, 0, p); return L };
/** bytes that fit beside the fixed patterns, data and correction together */
const room = v => { let n = (16 * v + 128) * v + 64; if (v > 1) { const a = Math.floor(v / 7) + 2; n -= (25 * a - 10) * a - 55; if (v > 6) n -= 36 } return n >> 3 };

// arithmetic in the field of 256 elements that the correction bytes live in
const EXP = [], LOG = []; for (let i = 0, a = 1; i < 255; i++) { EXP[i] = a; LOG[a] = i; a = a << 1 ^ (a > 127 ? 0x11d : 0) } const mul = (a, b) => a && b ? EXP[(LOG[a] + LOG[b]) % 255] : 0;
const divisor = n => { let g = [1]; for (let i = 0; i < n; i++) { const o = Array(g.length + 1).fill(0); g.forEach((c, j) => { o[j] ^= c; o[j + 1] ^= mul(c, EXP[i]) }); g = o } return g.slice(1) };
const rest = (D, g) => { const r = Array(g.length).fill(0); for (const b of D) { const f = b ^ r.shift(); r.push(0); g.forEach((c, i) => r[i] ^= mul(c, f)) } return r };
const MASK = [(x, y) => (x + y) % 2, (x, y) => y % 2, x => x % 3, (x, y) => (x + y) % 3, (x, y) => ((x / 3 | 0) + (y / 2 | 0)) % 2, (x, y) => x * y % 2 + x * y % 3, (x, y) => (x * y % 2 + x * y % 3) % 2, (x, y) => ((x + y) % 2 + x * y % 3) % 2];

const made = new Map();
export function qr(text) {
  text = String(text); if (made.has(text)) return made.get(text);
  const B = [...new TextEncoder().encode(text)]; let v = 1; const holds = v => room(v) - ECC[v - 1] * BLOCKS[v - 1], head = v => v < 10 ? 12 : 20; while (v <= 40 && B.length * 8 + head(v) > holds(v) * 8) v++; if (v > 40) throw RangeError('Too long for a QR code');
  // the bits: mode, length, bytes, end mark, then the two filler bytes in turn
  const bits = [], put = (a, n) => { while (n--) bits.push(a >> n & 1) }; put(4, 4); put(B.length, head(v) - 4); B.forEach(b => put(b, 8)); const cap = holds(v) * 8; put(0, Math.min(4, cap - bits.length)); put(0, -bits.length & 7); for (let f = 0xec; bits.length < cap; f ^= 0xec ^ 0x11) put(f, 8);
  const data = []; for (let i = 0; i < cap; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(''), 2));
  // blocks with their correction bytes, dealt out in turn
  const nb = BLOCKS[v - 1], ne = ECC[v - 1], short = Math.floor(data.length / nb), few = nb - data.length % nb, g = divisor(ne), D = [], E = []; for (let i = 0, k = 0; i < nb; i++) { const d = data.slice(k, k += short + (i >= few)); D.push(d); E.push(rest(d, g)) }
  const out = []; for (let i = 0; i <= short; i++) for (const d of D) i < d.length && out.push(d[i]); for (let i = 0; i < ne; i++) for (const e of E) out.push(e[i]);

  const n = v * 4 + 17, M = new Uint8Array(n * n), fixed = new Uint8Array(n * n), set = (x, y, on) => { if (x >= 0 && y >= 0 && x < n && y < n) { M[y * n + x] = on ? 1 : 0; fixed[y * n + x] = 1 } };
  for (let i = 0; i < n; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0) }
  for (const [X, Y] of [[3, 3], [n - 4, 3], [3, n - 4]]) for (let y = -4; y <= 4; y++) for (let x = -4; x <= 4; x++) { const d = Math.max(Math.abs(x), Math.abs(y)); set(X + x, Y + y, d !== 2 && d !== 4) }
  const S = spots(v), z = S.length - 1; S.forEach((Y, j) => S.forEach((X, i) => { if ((!i && !j) || (!i && j === z) || (i === z && !j)) return; for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(X + x, Y + y, Math.max(Math.abs(x), Math.abs(y)) !== 1) }));
  const kind = m => { let r = m; for (let i = 0; i < 10; i++) r = r << 1 ^ (r >> 9) * 0x537; const b = (m << 10 | r) ^ 0x5412, on = i => b >> i & 1; for (let i = 0; i < 6; i++) set(8, i, on(i)); set(8, 7, on(6)); set(8, 8, on(7)); set(7, 8, on(8)); for (let i = 9; i < 15; i++) set(14 - i, 8, on(i)); for (let i = 0; i < 8; i++) set(n - 1 - i, 8, on(i)); for (let i = 8; i < 15; i++) set(8, n - 15 + i, on(i)); set(8, n - 8, 1) };
  kind(0); if (v > 6) { let r = v; for (let i = 0; i < 12; i++) r = r << 1 ^ (r >> 11) * 0x1f25; const b = v << 12 | r; for (let i = 0; i < 18; i++) { const a = n - 11 + i % 3, c = i / 3 | 0; set(a, c, b >> i & 1); set(c, a, b >> i & 1) } }
  // the snake: two columns at a time from the right, up and down in turn
  let k = 0; for (let r = n - 1; r > 0; r -= 2) { if (r === 6) r = 5; const up = (r + 1 & 2) === 0; for (let i = 0; i < n; i++) for (const x of [r, r - 1]) { const y = up ? n - 1 - i : i; if (!fixed[y * n + x]) { M[y * n + x] = k < out.length * 8 ? out[k >> 3] >> (7 - (k & 7)) & 1 : 0; k++ } } }

  const flip = m => { for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (!fixed[y * n + x] && !MASK[m](x, y)) M[y * n + x] ^= 1 };
  /** how hard a pattern is to read: long runs, plain squares, false corner marks, too much of one shade */
  const cost = () => { let c = 0, dark = 0; const bad = [[1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], [0, 0, 0, 0, 1, 0, 1, 1, 1, 0, 1]];
    for (const at of [(i, j) => M[i * n + j], (i, j) => M[j * n + i]]) for (let i = 0; i < n; i++) for (let j = 0, run = 0; j < n; j++) { run = j && at(i, j) === at(i, j - 1) ? run + 1 : 1; c += run === 5 ? 3 : run > 5 ? 1 : 0; for (const p of bad) if (j + 11 <= n && p.every((b, q) => at(i, j + q) === b)) c += 40 }
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const a = M[y * n + x]; dark += a; if (x && y && a === M[y * n + x - 1] && a === M[y * n - n + x] && a === M[y * n - n + x - 1]) c += 3 } return c + Math.floor(Math.abs(dark * 20 - n * n * 10) / (n * n)) * 10 };
  let best = 0, low = Infinity; for (let m = 0; m < 8; m++) { flip(m); kind(m); const c = cost(); if (c < low) { low = c; best = m } flip(m) } flip(best); kind(best);
  const q = { size: n, version: v, mask: best, get: (x, y) => x >= 0 && y >= 0 && x < n && y < n && M[y * n + x] === 1 }; if (made.size > 60) made.clear(); made.set(text, q); return q;
}

export function drawQr(ctx, text, x, y, size, { dark = '#000', light = '#fff', quiet = 4 } = {}) {
  const q = qr(text), u = size / (q.size + 2 * quiet), m = ctx.getTransform?.(), flat = m && !m.b && !m.c && m.a > 0 && m.d > 0;
  // edges land on whole pixels where the drawing is upright, so that small codes stay sharp and no seams show
  const X = a => { const p = x + (a + quiet) * u; return flat ? (Math.round(p * m.a + m.e) - m.e) / m.a : p }, Y = a => { const p = y + (a + quiet) * u; return flat ? (Math.round(p * m.d + m.f) - m.f) / m.d : p };
  ctx.save(); if (light) { ctx.fillStyle = light; ctx.fillRect(x, y, size, size) } ctx.fillStyle = dark; ctx.beginPath();
  for (let j = 0; j < q.size; j++) for (let i = 0; i < q.size; i++) if (q.get(i, j)) { let e = i; while (q.get(e + 1, j)) e++; ctx.rect(X(i), Y(j), X(e + 1) - X(i), Y(j + 1) - Y(j)); i = e }
  ctx.fill(); ctx.restore(); return q;
}
