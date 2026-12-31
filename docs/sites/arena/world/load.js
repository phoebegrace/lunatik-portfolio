// Reads the packed geometry files: gzip( u32 length, JSON header, arrays as zigzag deltas in byte planes ).
async function inflate(buf) {
  const u = new Uint8Array(buf);
  if (u[0] !== 0x1f || u[1] !== 0x8b) return buf;                 // the server already unpacked it
  if (typeof DecompressionStream === 'function')
    return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer();
  const { gunzipSync } = await import('./gunzip.js');
  const o = gunzipSync(u); return o.buffer.slice(o.byteOffset, o.byteOffset + o.byteLength);
}
export async function fetchBytes(url, onBytes) {
  const r = await fetch(url);
  if (!r.ok) throw new Error('Could not load ' + url);
  if (!r.body || !onBytes) { const b = await r.arrayBuffer(); if (onBytes) onBytes(b.byteLength); return b; }
  const rd = r.body.getReader(), parts = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; parts.push(value); n += value.length; onBytes(value.length); }
  const o = new Uint8Array(n); let k = 0; for (const p of parts) { o.set(p, k); k += p.length; }
  return o.buffer;
}
const T = { i1: Int8Array, u1: Uint8Array, i2: Int16Array, u2: Uint16Array, i4: Int32Array, u4: Uint32Array };
const U = { 1: Uint8Array, 2: Uint16Array, 4: Uint32Array };
export async function loadPack(url, onBytes) {
  const buf = await inflate(await fetchBytes(url, onBytes)), dv = new DataView(buf), hl = dv.getUint32(0, true);
  const h = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, hl))), all = new Uint8Array(buf, 4 + hl), out = { meta: h.m };
  for (const name in h.a) {
    const [t, comp, n, off, delta] = h.a[name], w = +t[1], N = n * comp, a = new U[w](N);
    for (let b = 0; b < w; b++) { const p = off + b * N, s = 8 * b; for (let c = 0; c < comp; c++) for (let i = 0, k = p + c * n, o = c; i < n; i++, k++, o += comp) a[o] |= all[k] << s; }
    if (delta) for (let c = 0; c < comp; c++) { let v = 0; for (let o = c; o < N; o += comp) { const z = a[o]; v = (v + ((z >>> 1) ^ -(z & 1))) | 0; a[o] = v; } }
    // 2: light colours kept as brightness and two colour differences (build/shrink.py)
    if (delta === 2) for (let o = 0; o < N; o += 3) { const y = a[o] * 2, p = (a[o + 1] << 24 >> 24) * 4, q = (a[o + 2] << 24 >> 24) * 4, e = y - (q >> 1), l = e - (p >> 1), r = l + p, g = q + e; a[o] = r < 0 ? 0 : r > 255 ? 255 : r; a[o + 1] = g < 0 ? 0 : g > 255 ? 255 : g; a[o + 2] = l < 0 ? 0 : l > 255 ? 255 : l; }
    out[name] = new T[t](a.buffer);
  }
  return out;
}
