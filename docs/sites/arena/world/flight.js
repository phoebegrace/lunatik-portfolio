// Cameras and flight paths. Plain numbers only, so the same code is checked outside the browser.
import { busy } from './clear.js?v=1';
// camera = {p:[x,y,z], yaw (right of +Y), pitch, f (1/tan of half the vertical angle), sx, sy (picture shift, -1..1)}
export const EYE = 1.18, PHONE = 0.8, R = Math.PI / 180;
const A0 = { p: [-33.4334259, -89.8575821, 118.4517288], yaw: 20 * R, pitch: -49 * R, fx: 2 * 28 / 36, sx: .164, sy: .008 * 16 / 9, ap: 16 / 9 };
const A1 = { p: [0, -93, 170.5448303], yaw: 0, pitch: -60 * R, fx: 1.5 * 2340 / 1080, sx: 0, sy: .012, ap: 1080 / 2340 };
export const cover = (c, a) => a >= c.ap ? { f: c.fx * a, sx: c.sx, sy: c.sy * a / c.ap } : { f: c.fx * c.ap, sx: c.sx * c.ap / a, sy: c.sy };
export function aerialCam(a) { const c = a < PHONE ? A1 : A0; return { p: c.p.slice(), yaw: c.yaw, pitch: c.pitch, ...cover(c, a) }; }
export const fwd = (y, p) => [Math.sin(y) * Math.cos(p), Math.cos(y) * Math.cos(p), Math.sin(p)];
export function basis(c) { const f = fwd(c.yaw, c.pitch), r = [Math.cos(c.yaw), -Math.sin(c.yaw), 0], u = [r[1] * f[2] - r[2] * f[1], r[2] * f[0] - r[0] * f[2], r[0] * f[1] - r[1] * f[0]]; return { r, u, f }; }
// column-major view-projection
export function viewProj(c, a, near, far, out) {
  const { r, u, f } = basis(c), p = c.p, d = v => -(v[0] * p[0] + v[1] * p[1] + v[2] * p[2]), fx = c.f / a, A = (far + near) / (far - near), B = -2 * far * near / (far - near), o = out || new Float32Array(16);
  const w = [f[0], f[1], f[2], d(f)], X = [r[0], r[1], r[2], d(r)], Y = [u[0], u[1], u[2], d(u)];
  for (let i = 0; i < 4; i++) { o[i * 4] = fx * X[i] + c.sx * w[i]; o[i * 4 + 1] = c.f * Y[i] + c.sy * w[i]; o[i * 4 + 2] = A * w[i] + (i === 3 ? B : 0); o[i * 4 + 3] = w[i]; }
  return o;
}
export function frameBox(fr, W, H) {                               // free area in clip units: centre and half size
  const l = fr.left / W * 2 - 1, r = 1 - fr.right / W * 2, b = fr.bottom / H * 2 - 1, t = 1 - fr.top / H * 2;
  return { x: (l + r) / 2, y: (b + t) / 2, w: Math.max(.2, (r - l) / 2), h: Math.max(.2, (t - b) / 2) };
}
const FOCUS = { afterlight: [0, -4, 3.3], rosewire: [0, 9.2, 3.3] };
// seat = {x,y,z,yaw,ring,k(row index)}; same line of sight as the path-traced views
export function seatCam(s, show, a, box, id) {
  const fx = -Math.sin(s.yaw), fy = Math.cos(s.yaw), e = [s.x + fx * .02, s.y + fy * .02, s.z + EYE]; let yaw, pitch;
  if (id === '203J10') { const d = [-e[0], 8 - e[1], 1 - e[2]]; yaw = Math.atan2(d[0], d[1]); pitch = Math.atan2(d[2], Math.hypot(d[0], d[1])); }
  else {
    const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, F = FOCUS[show] || FOCUS.afterlight, t = Math.min(1, Math.max(0, (e[1] - 8) / 20)), m = [0, 27.7 * (1 - t) + 14 * t, 9 * (1 - t) + 2 * t];
    const d1 = n(F.map((v, i) => v - e[i])), d2 = n(m.map((v, i) => v - e[i])), d = n(d1.map((v, i) => v + d2[i])); yaw = Math.atan2(d[0], d[1]); pitch = Math.asin(d[2]) - 4.5 * R;
  }
  const c = cover({ fx: 2 * 20.5 / 36, sx: 0, sy: 0, ap: 16 / 9 }, a); c.turn = 0;
  if (a < 1.2) { const k = Math.min(1, (1.2 - a) / .5);
    // a narrow window cannot hold both the performers and the screen from the side, so it keeps the performers in and leans to the screen
    const F = FOCUS[show] || FOCUS.afterlight; let t = Math.atan2(F[0] - e[0], F[1] - e[1]) - yaw; t = Math.atan2(Math.sin(t), Math.cos(t)); c.turn = Math.sign(t) * Math.min(26 * R, Math.max(0, Math.abs(t) - 9 * R)) * k; yaw += c.turn; c.f += (1.42 - c.f) * k; c.sy = box ? box.y * .85 * k : 0; }
  return { p: e, yaw, pitch, ...c };
}
// S = seats of one section. Looks at the section from the floor side and fits it into the free area.
export function sectionCam(S, name, a, box) {
  let cx = 0, cy = 0, cz = 0, fx = 0, fy = 0; for (const s of S) { cx += s.x; cy += s.y; cz += s.z; fx -= Math.sin(s.yaw); fy += Math.cos(s.yaw); }
  const n = S.length, l = Math.hypot(fx, fy); cx /= n; cy /= n; cz = cz / n + .5; fx /= l; fy /= l;
  const ring = name[0], num = +name.slice(1, 3), behind = ring === '2' && num >= 10 && num <= 13;
  const turn = (cx * fy - cy * fx > 0 ? -1 : 1) * (Math.abs(fy) > .95 ? .5 : 1) * 13 * R * (fy < -.3 ? -1 : 1), el = behind ? 56 * R : ({ 2: 30, 4: 25, 5: 22 }[ring] * R);
  const ax = Math.atan2(fx, fy) + turn, dx = Math.sin(ax), dy = Math.cos(ax);                    // from the section towards the camera
  const c = { yaw: Math.atan2(-dx, -dy), pitch: -el, f: a < 1 ? 1.95 + (a - .46) * 1.6 : Math.min(3.11, 1.75 * a), sx: 0, sy: 0 }, b = basis({ ...c, p: [0, 0, 0] });
  const pts = []; for (const s of S) for (const h of [0, 1]) { const q = [s.x - cx, s.y - cy, s.z + h - cz]; pts.push([b.r, b.u, b.f].map(v => v[0] * q[0] + v[1] * q[1] + v[2] * q[2])); }
  const ext = D => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y, z] of pts) { const w = D + z; if (w < 2) return null; const X = c.f / a * x / w, Y = c.f * y / w; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return [x0, x1, y0, y1]; };
  let lo = 7, hi = 70; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, e = ext(m); if (!e || e[1] - e[0] > box.w * 1.86 || e[3] - e[2] > box.h * 1.80) lo = m; else hi = m; }
  const e = ext(hi); c.sx = box.x - (e[0] + e[1]) / 2; c.sy = box.y - (e[2] + e[3]) / 2; c.p = [cx - b.f[0] * hi, cy - b.f[1] * hi, cz - b.f[2] * hi]; c.dist = hi; c.mid = [cx, cy, cz]; c.dir = [fx, fy];
  return c;
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// how much of the roof and upper wall is there: only once the camera is below the roof steel
export const roofed = z => { const t = Math.min(1, Math.max(0, (28.7 - z) / 3.6)); return t * t * (3 - 2 * t); };
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
// how a seat is reached from above: nearly straight down, leaning away from walls and overhangs
function above(s, h) { const ox = Math.sin(s.yaw), oy = -Math.cos(s.yaw), o = s.ring === '2' ? (s.k < 8 ? 3.4 : s.k < 11 ? 1.2 : -2.2) : s.ring === '4' ? 1.2 : -3, k = h / 22; return [ox * o * k, oy * o * k, h]; }
// from, to: cameras; ka, kb: 'aerial' | 'section' | 'seat' | 'free'; sa, sb: seat records when known
const DETOUR = [[0, 0, 0]]; for (const h of [0, -3, 3, -6, 6, 10, -10]) for (const s of [0, 4, -4, 8, -8, 13, -13, 19, -19]) for (const e of [0, 6, -6, 14, -14]) if (h || s || e) DETOUR.push([s, h, e]); DETOUR.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
export function makePath(from, to, ka, kb, sa, sb) {
  const P0 = from.p, P3 = to.p, D = dst(P0, P3); let P1, P2, T;
  const up = h => [0, 0, h];
  if (kb === 'seat' && ka === 'seat') { // stays under the roof; short hops lean out over the row in front
    const h = Math.max(1.2, Math.min(24, D * .55, (27.4 - Math.max(P0[2], P3[2])) / .75)), far = D > 9, lean = (s, k) => [-Math.sin(s.yaw) * k, Math.cos(s.yaw) * k, h * .5], k = Math.min(1.7, D * 1.3);
    P1 = add(P0, far ? above(sa, h) : lean(sa, k)); P2 = add(P3, far ? above(sb, h) : lean(sb, k)); T = Math.min(2.2, .75 + D * .045); }
  else if (kb === 'seat' && P0[2] > 34) { P2 = add(P3, above(sb, 22)); P1 = mix(P0, P2, .55); T = 2.6; }
  else if (kb === 'seat') { const h = Math.min(6, D * .3); P2 = add(P3, [-Math.sin(sb.yaw) * h * .55, Math.cos(sb.yaw) * h * .55, h]); P1 = add(mix(P0, P2, .3), up(1.2)); T = Math.min(2.2, 1.35 + D * .03); }
  else if (ka === 'seat' && kb === 'aerial') { P1 = add(P0, above(sa, 22)); P2 = mix(P1, P3, .45); T = 2.3; }
  else if (ka === 'seat') { const h = Math.min(6, D * .3); P1 = add(P0, [-Math.sin(sa.yaw) * h * .55, Math.cos(sa.yaw) * h * .55, h]); P2 = add(mix(P1, P3, .7), up(1.2)); T = Math.min(2, 1.2 + D * .03); }
  else if (kb === 'section' && P0[2] > 40) { P2 = add(P3, up(16)); P1 = mix(P0, P2, .5); T = 1.9; }
  else if (kb === 'aerial') { P1 = add(P0, up(Math.min(16, D * .3))); P2 = mix(P1, P3, .5); T = 1.8; }
  else { const h = Math.min(18, D * .35); P1 = add(P0, up(h)); P2 = add(P3, up(h)); T = Math.min(1.9, .9 + D * .02); }
  const B = t => { const q = 1 - t; return [0, 1, 2].map(i => q * q * q * P0[i] + 3 * q * q * t * P1[i] + 3 * q * t * t * P2[i] + t * t * t * P3[i]); };
  // go round whatever hangs over the stage: keep the plain curve if it is clear, else the smallest detour that is
  { const A1 = P1, A2 = P2, dx = P3[0] - P0[0], dy = P3[1] - P0[1], l = Math.hypot(dx, dy) || 1, sx = -dy / l, sy = dx / l; let best = 1e9, b1 = P1, b2 = P2;
    const top = kb === 'seat' && ka === 'seat' ? 27.4 : 1e3;
    for (const [s, h, e] of DETOUR) { P1 = add(A1, [sx * s, sy * s, h]); P2 = add(A2, [sx * (s + e), sy * (s + e), h]); let n = Math.abs(s) * .001 + Math.abs(h) * .001 + Math.abs(e) * .001, m = 0;
      for (let i = 1; i < 90; i++) { const p = B(i / 90); if (p[2] > top) n += 1; const u = i / 90; if (busy(p) && !(ka === 'section' && u < .02) && !(kb === 'section' && u > .98)) { n += 1; m++; } } if (n < best) { best = n; b1 = P1; b2 = P2; } if (n - Math.floor(n) === n && !m) break; }
    P1 = b1; P2 = b2; }
  // even pace in proportion to the distance still to go, so 100 m and the last metre both read
  const N = 80, pts = [P0], w = [0]; let tot = 0; for (let i = 1; i <= N; i++) { const p = B(i / N); tot += dst(p, pts[i - 1]); pts.push(p); }
  const downwards = kb !== 'aerial', a = Math.max(.8, tot * .10); let run = 0, acc = 0;
  for (let i = 1; i <= N; i++) { const d = dst(pts[i], pts[i - 1]); run += d; const rest = downwards ? tot - run + d / 2 : run - d / 2; acc += d / (a + rest); w.push(acc); }
  for (let i = 0; i <= N; i++) w[i] = acc ? w[i] / acc : i / N;
  const pos = q => { if (q <= 0) return P0.slice(); if (q >= 1) return P3.slice(); let lo = 0, hi = N; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (w[m] <= q) lo = m; else hi = m; } return B((lo + (q - w[lo]) / (w[hi] - w[lo])) / N); };
  // keep an arm's length from the four round columns behind the end stands
  const round = (p, q) => { if (p[2] > 18 && Math.abs(p[1]) > 48) for (const x of [-16.55, -7.39, 7.39, 16.55]) { const dx = p[0] - x, dy = Math.abs(p[1]) - 51.95, d = Math.hypot(dx, dy); if (d < 1.9) p[1] -= Math.sign(p[1]) * (1.9 - d) * 1.5 * Math.min(1, 25 * q * (1 - q)); } return p; };
  let dy = (to.yaw - from.yaw) % (2 * Math.PI); if (dy > Math.PI) dy -= 2 * Math.PI; if (dy < -Math.PI) dy += 2 * Math.PI;
  const late = ka === 'section' && kb === 'seat' ? .12 : 0;
  const at = t => { const e = ease(t), g = smooth(Math.min(1, Math.max(0, (e - late) / (1 - late)))) * .55 + e * .45, k = late ? g : e; return { p: round(pos(e), e), yaw: from.yaw + dy * k, pitch: from.pitch + (to.pitch - from.pitch) * k, f: from.f * Math.pow(to.f / from.f, k), sx: from.sx + (to.sx - from.sx) * k, sy: from.sy + (to.sy - from.sy) * k, e }; };
  return { at, T, len: tot };
}
// gentle start, long soft landing
export function ease(t) { const k = .40; return t <= 0 ? 0 : t >= 1 ? 1 : t < k ? t * t / k : 1 - (1 - t) * (1 - t) / (1 - k); }
