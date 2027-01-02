// Cameras and flight paths. Plain numbers only, so the same code is checked outside the browser.
import { busy, solid } from './clear.js?v=5';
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
// ---- Premier Suites. s = a record of data.js: x, y the middle of its front row, f the direction to the floor, w its width. Heights as in build/suites.py
const Q_ = 1 / 30.7, SUITE_Z = 11, GLASS = 39 * Q_, ROOM_Z = 11.7;
// x metres to the right as seen from inside, y metres towards the floor from the front row
export const suiteAt = (s, x, y, z) => [s.x + s.f[1] * x + s.f[0] * y, s.y - s.f[0] * x + s.f[1] * y, z];
export const roomAt = s => suiteAt(s, 0, -GLASS, ROOM_Z);         // middle of the glass, on the floor of the lounge
const side = (s, x, y) => { const t = Math.atan2(x - s.x, y - s.y) - Math.atan2(s.f[0], s.f[1]); return Math.atan2(Math.sin(t), Math.cos(t)); };
// a chair of the balcony: 1 .. half are the back row from the left, the rest the front row. Without n the chair of the finished picture
export function suiteSeat(s, n = s.seat) { const per = s.seats / 2, back = n <= per, x = (((back ? n : n - per) - .5) / per - .5) * (s.w - 14 * Q_), p = suiteAt(s, x, back ? -24 * Q_ : 0, back ? SUITE_Z + .35 : SUITE_Z); return { i: -1, sec: s.id, row: '', n, x: p[0], y: p[1], z: p[2], yaw: Math.atan2(-s.f[0], s.f[1]), ring: 'S', k: back ? 1 : 0, suite: s }; }
// standing in the lounge, the same place and direction as the finished picture (lounge_cam in build/suites.py). mirror 1: counter on the left
export function loungeCam(s, show, a, box) {
  let t = side(s, 0, show === 'court' ? 0 : 9) / R, m = t <= 0 ? 1 : -1; if (Math.abs(t) < 3) m = s.x > 0 ? -1 : 1; t = -Math.abs(t);
  const c = cover({ fx: 2 * 15 / 36, sx: 0, sy: 0, ap: 16 / 9 }, a), k = Math.min(1, Math.max(0, (1.2 - a) / .5)); c.f += (1.16 - c.f) * k; c.sy = box ? box.y * .85 * k : 0;
  return { p: suiteAt(s, m * s.w * .185, -GLASS - (show === 'court' ? 2.7 : 3), ROOM_Z + 1.65), yaw: Math.atan2(s.f[0], s.f[1]) + m * Math.max(-24, Math.min(-12, t * .35 - 7)) * R * (1 - .4 * k), pitch: -9.5 * R, turn: 0, mirror: m, ...c };
}
export function frameBox(fr, W, H) {                               // free area in clip units: centre and half size
  const l = fr.left / W * 2 - 1, r = 1 - fr.right / W * 2, b = fr.bottom / H * 2 - 1, t = 1 - fr.top / H * 2;
  return { x: (l + r) / 2, y: (b + t) / 2, w: Math.max(.2, (r - l) / 2), h: Math.max(.2, (t - b) / 2) };
}
const FOCUS = { nuit: [0, -4, 3.2], afterlight: [0, -4, 3.3], rosewire: [0, 9.2, 3.3], parallane: [0, -7, 2.8], sablemere: [0, 15.9, 3.6], court: [0, 0, 0] };
const GROUP = { sablemere: [[-3.9, 18.5, 3.1], [3.9, 18.5, 3.1]] };   // the two ends of a group of performers that stands wide apart
const LOOP = { parallane: [6.2, -5.4, 20.6] };   // floor inside a walkway (half width, from y, to y): whoever stands there has the performers' other stage behind, and keeps to the main stage
// seat = {x,y,z,yaw,ring,k(row index)}; same line of sight as the path-traced views
const turnTo = (e, F, yaw) => { const t = Math.atan2(F[0] - e[0], F[1] - e[1]) - yaw; return Math.atan2(Math.sin(t), Math.cos(t)); };
// a standing visitor looks between the main stage and the performers' other stage. Where that one lies so far round that no window holds both, the main stage stays in the picture
const aside = (q, F) => turnTo([q.x, q.y], F, q.yaw);
export function seatCam(s, show, a, box, id) {
  const fx = -Math.sin(s.yaw), fy = Math.cos(s.yaw), e = [s.x + fx * .02, s.y + fy * .02, s.z + EYE], L = LOOP[show], ring = L && Math.abs(e[0]) < L[0] && e[1] > L[1] && e[1] < L[2] && e[2] < 4; let yaw, pitch;
  if (id === '203J10' && show !== 'court') { const d = [-e[0], 8 - e[1], 1 - e[2]]; yaw = Math.atan2(d[0], d[1]); pitch = Math.atan2(d[2], Math.hypot(d[0], d[1])); }
  else {
    const n = v => { const l = Math.hypot(...v); return v.map(x => x / l); }, game = show === 'court', F = FOCUS[show] || FOCUS.afterlight, t = Math.min(1, Math.max(0, (e[1] - 8) / 20)), m = game ? [0, 0, 13.6] : [0, 27.7 * (1 - t) + 14 * t, 9 * (1 - t) + 2 * t];
    const d1 = n(F.map((v, i) => v - e[i])), d2 = n(m.map((v, i) => v - e[i])), d = ring ? d2 : n(d1.map((v, i) => v + d2[i])); yaw = Math.atan2(d[0], d[1]); pitch = Math.asin(d[2]) - (game ? 1.6 : 4.5 - 3.5 * t) * R;
    if (s.ring === '1') pitch = Math.min(pitch, Math.atan2(-e[2], Math.hypot(e[0], e[1])) + 9 * R);      // at the court the game fills the picture; the scoreboard hangs too high for that, except from the last rows behind the baskets
    else if (game) pitch = Math.min(Math.max(pitch, Math.atan2(16.95 - e[2], Math.max(1, Math.hypot(e[0], e[1]) - 5.05)) - 25.7 * R), pitch + 6 * R);   // close seats look up a little, so that the scoreboard fits
  }
  if (s.ring === 'S') { const x = Math.cos(pitch), z = Math.sin(pitch) - 1.4 / 30; pitch = Math.atan2(z, x); }   // from a suite a touch lower, over its own rail
  const c = cover({ fx: 2 * 20.5 / 36, sx: 0, sy: 0, ap: 16 / 9 }, a); c.turn = 0; c.main = !!s.spot && Math.abs(aside(s.spot, FOCUS[show] || FOCUS.afterlight)) > 40 * R;
  if (a < 1.2) { const k = Math.min(1, (1.2 - a) / .5);
    // a narrow window cannot hold both the performers and the screen from the side, so it keeps the performers in and leans to the screen
    const F = FOCUS[show] || FOCUS.afterlight, t = s.spot ? aside(s.spot, c.main ? [0, 27.7] : F) : turnTo(e, F, yaw); c.turn = ring ? 0 : Math.sign(t) * Math.min(26 * R, Math.max(0, Math.abs(t) - (c.main ? 0 : 9) * R)) * k; yaw += c.turn; c.f += (1.42 - c.f) * k; c.sy = box ? box.y * .85 * k : 0; }
  return { p: e, yaw, pitch, ...c };
}
// the performers stay where the page does not cover them: [from, to] in clip units is free. The picture is shifted, not turned, so that a finished picture and the live view stay one
export function hold(c, show, free) {
  const F = FOCUS[show], L = LOOP[show], e = c.p; if (!free || !F || c.main || show === 'court' || L && Math.abs(e[0]) < L[0] && e[1] > L[1] && e[1] < L[2] && e[2] < 4) return c;
  const b = basis(c), at = P => { const v = P.map((q, i) => q - e[i]), d = v[0] * b.f[0] + v[1] * b.f[1] + v[2] * b.f[2]; return d < 1 ? null : free[2] * (v[0] * b.r[0] + v[1] * b.r[1]) / d; }, x = at(F); if (x === null) return c;
  // a group that stands wide apart: from close by both ends count; where they do not fit, the middle of the free part is shared out evenly
  const g = (GROUP[show] || []).map(at); if (g.length && !g.includes(null)) { const l = Math.min(...g), r = Math.max(...g), A = free[0] - .08, B = free[1] + .08; c.sx += r - l > B - A ? Math.min(.7, Math.max(-.7, (A + B - l - r) / 2)) : l < A ? Math.min(.7, A - l) : r > B ? Math.max(-.7, B - r) : 0; return c; }
  c.sx += x < free[0] ? Math.min(.7, free[0] - x) : x > free[1] ? Math.max(-.7, free[1] - x) : 0; return c;
}
// fits points into the free area for one direction; the camera backs off until they all fit
function fit(q, mid, yaw, el, a, box) {
  const c = { yaw, pitch: -el, f: a < 1 ? 1.95 + (a - .46) * 1.6 : Math.min(3.11, 1.75 * a), sx: 0, sy: 0 }, b = basis({ ...c, p: [0, 0, 0] }), pts = q.map(p => [b.r, b.u, b.f].map(v => v[0] * (p[0] - mid[0]) + v[1] * (p[1] - mid[1]) + v[2] * (p[2] - mid[2])));
  const ext = D => { let x0 = 9, x1 = -9, y0 = 9, y1 = -9; for (const [x, y, z] of pts) { const w = D + z; if (w < 2) return null; const X = c.f / a * x / w, Y = c.f * y / w; x0 = Math.min(x0, X); x1 = Math.max(x1, X); y0 = Math.min(y0, Y); y1 = Math.max(y1, Y); } return [x0, x1, y0, y1]; };
  let lo = 7, hi = 70; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2, e = ext(m); if (!e || e[1] - e[0] > box.w * 1.86 || e[3] - e[2] > box.h * 1.80) lo = m; else hi = m; }
  const e = ext(hi); c.sx = box.x - (e[0] + e[1]) / 2; c.sy = box.y - (e[2] + e[3]) / 2; c.p = mid.map((v, i) => v - b.f[i] * hi); c.dist = hi; c.mid = mid; return c;
}
// does anything hang within reach of this point?
const near = (p, show) => { for (const x of [-1.2, 0, 1.2]) for (const y of [-1.2, 0, 1.2]) for (const z of [-1, 0, 1]) if (busy([p[0] + x, p[1] + y, p[2] + z], show)) return true; return false; };
const TURN = [0, 6, -6, 12, -12, 18, -18, 25, -25, 32, -32, 40, -40, 50, -50];
// S = seats of one section. Looks at the section from the floor side and fits it into the free area, clear of the scoreboard and the rig.
export function sectionCam(S, name, a, box, show) {
  let cx = 0, cy = 0, cz = 0, fx = 0, fy = 0; for (const s of S) { cx += s.x; cy += s.y; cz += s.z; fx -= Math.sin(s.yaw); fy += Math.cos(s.yaw); }
  const n = S.length, l = Math.hypot(fx, fy); cx /= n; cy /= n; cz = cz / n + .5; fx /= l; fy /= l;
  const ring = name[0], num = +name.slice(1, 3), behind = show !== 'court' && ring === '2' && num >= 10 && num <= 13, q = S.flatMap(s => [[s.x, s.y, s.z], [s.x, s.y, s.z + 1]]);
  const turn = (cx * fy - cy * fx > 0 ? -1 : 1) * (Math.abs(fy) > .95 ? .5 : 1) * 13 * R * (fy < -.3 ? -1 : 1), el = behind ? 56 * R : ({ 1: 38, 2: 30, 4: 25, 5: 22 }[ring] * R); let c = null, first = null;
  for (const t of TURN) { const ax = Math.atan2(fx, fy) + turn + t * R * Math.sign(turn || 1); c = fit(q, [cx, cy, cz], Math.atan2(-Math.sin(ax), -Math.cos(ax)), el, a, box); first ||= c; if (!near(c.p, show)) break; c = null; }
  c ||= first; c.dir = [fx, fy]; return c;
}
// a standing area of the floor from behind and above, towards the stage
export function standCam(st, show, a, box) {
  const q = st.poly.flatMap(([x, y]) => [[x, y, .2], [x, y, 2]]), mid = [st.x, st.y, 1.1]; let first = null;
  for (const el of [40, 46, 34]) for (const t of TURN) { const c = fit(q, mid, -Math.sign(st.x) * 10 * R + t * R * (Math.sign(st.x) || 1), el * R, a, box); c.dir = [0, -1]; first ||= c; if (!near(c.p, show)) return c; }
  return first;
}
// one suite from the floor side, nearly level so that the 400s do not hide its glass
export function suiteCam(s, show, a, box) {
  const h = s.w / 2 + .12, q = [[-h, .8, 10.75], [h, .8, 10.75], [-h, .55, 13.25], [h, .55, 13.25]].map(p => suiteAt(s, ...p)), mid = suiteAt(s, 0, 0, 12), yaw = Math.atan2(-s.f[0], -s.f[1]), sg = side(s, 0, 0) > 0 ? -1 : 1; let first = null;
  for (const t of TURN) { const c = fit(q, mid, yaw + sg * (5 + t) * R, 4.5 * R, a, box); c.dir = s.f; first ||= c; if (Math.abs(t) < 20 && !near(c.p, show)) return c; }
  return first;
}
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t], dst = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
// how much of the roof and upper wall is there: only once the camera is below the roof steel
export const roofed = z => { const t = Math.min(1, Math.max(0, (28.7 - z) / 3.6)); return t * t * (3 - 2 * t); };
const smooth = t => t * t * t * (t * (t * 6 - 15) + 10);
// how a seat is reached from above: nearly straight down, leaning away from walls and overhangs
function above(s, h) { if (s.ring === 'S') return [-Math.sin(s.yaw) * 7, Math.cos(s.yaw) * 7, Math.min(3, h * .25)];   // out over the rail first, there is a low ceiling
  const ox = Math.sin(s.yaw), oy = -Math.cos(s.yaw), o = s.ring === 'V' ? 2 : s.ring === '2' ? (s.k < 8 ? 3.4 : s.k < 11 ? 1.2 : -2.2) : s.ring === '4' ? 1.2 : s.ring === '1' ? -1 : -3, k = h / 22; return [ox * o * k, oy * o * k, h]; }
// the light band that hangs under the roof: its radius every 5 degrees from the side to the end
const BAND = [36.95, 37.1, 37.4, 38.3, 39.4, 40.6, 42.7, 44.6, 45.5, 47.1, 47.25, 47.7, 47.5, 47.15, 46.35, 45.2, 44.2, 43.75, 43.6], bandAt = p => { const t = Math.atan2(Math.abs(p[1]), Math.abs(p[0])) / R / 5, i = Math.min(17, Math.floor(t)); return Math.hypot(p[0], p[1]) - BAND[i] - (BAND[i + 1] - BAND[i]) * (t - i); };
const LEAN = [0, 2, -2, 4, -4, 6, -6, 9, -9, 13, -13];
// from, to: cameras; ka, kb: 'aerial' | 'section' | 'seat' | 'free'; sa, sb: seat records when known
const DETOUR = [[0, 0, 0]]; for (const h of [0, -3, 3, -6, 6, 10, -10]) for (const s of [0, 4, -4, 8, -8, 13, -13, 19, -19, 27, -27]) for (const e of [0, 6, -6, 14, -14]) if (h || s || e) DETOUR.push([s, h, e]); DETOUR.sort((a, b) => Math.hypot(...a) - Math.hypot(...b));
export function makePath(from, to, ka, kb, sa, sb, show) {
  const P0 = from.p, P3 = to.p, D = dst(P0, P3); let P1, P2, T; const sS = ka === 'seat' && sa?.ring === 'S', eS = kb === 'seat' && sb?.ring === 'S', suite_ = sS || eS;
  const up = h => [0, 0, h];
  if (kb === 'seat' && ka === 'seat') { // stays under the roof; short hops lean out over the row in front
    const h = Math.max(1.2, Math.min(24, D * .55, (27.4 - Math.max(P0[2], P3[2])) / .75)), far = D > 9 || suite_, lean = (s, k) => [-Math.sin(s.yaw) * k, Math.cos(s.yaw) * k, h * .5], k = Math.min(1.7, D * 1.3);
    P1 = add(P0, far ? above(sa, h) : lean(sa, k)); P2 = add(P3, far ? above(sb, h) : lean(sb, k)); T = Math.min(2.2, .75 + D * .045); }
  else if (kb === 'seat' && P0[2] > 34) { P2 = add(P3, above(sb, 22)); P1 = mix(P0, P2, .55); T = 2.6; }
  else if (kb === 'seat') { const h = Math.min(6, D * .3); P2 = add(P3, eS ? above(sb, h) : [-Math.sin(sb.yaw) * h * .55, Math.cos(sb.yaw) * h * .55, h]); P1 = add(mix(P0, P2, .3), up(1.2)); T = Math.min(2.2, 1.35 + D * .03); }
  else if (ka === 'seat' && kb === 'aerial') { P1 = add(P0, above(sa, 22)); P2 = mix(P1, P3, .45); T = 2.3; }
  else if (ka === 'seat') { const h = Math.min(6, D * .3); P1 = add(P0, sS ? above(sa, h) : [-Math.sin(sa.yaw) * h * .55, Math.cos(sa.yaw) * h * .55, h]); P2 = add(mix(P1, P3, .7), up(1.2)); T = Math.min(2, 1.2 + D * .03); }
  else if (kb === 'section' && P0[2] > 40) { P2 = add(P3, up(16)); P1 = mix(P0, P2, .5); T = 1.9; }
  else if (kb === 'aerial') { P1 = add(P0, up(Math.min(16, D * .3))); P2 = mix(P1, P3, .5); T = 1.8; }
  else { const h = Math.min(18, D * .35); P1 = add(P0, up(h)); P2 = add(P3, up(h)); T = Math.min(1.9, .9 + D * .02); }
  // a chair in a suite is left and reached level, straight along its own direction until the camera is clear of the ceiling over the balcony
  const out = (P, s, k, h) => add(P, [-Math.sin(s.yaw) * k, Math.cos(s.yaw) * k, h]), S0 = sS && out(P0, sa, 3.6, .1), S3 = eS && out(P3, sb, 3.6, .1), T0 = sS && out(P0, sa, 6.2, .2), T3 = eS && out(P3, sb, 6.2, .2), LEG = .12;
  const B = t => { if (suite_) { if (sS && t < LEG) return mix(P0, S0, t / LEG); if (eS && t > 1 - LEG) return mix(P3, S3, (1 - t) / LEG); t = (t - (sS ? LEG : 0)) / (1 - (sS ? LEG : 0) - (eS ? LEG : 0)); let L = [S0 || P0, ...(sS ? [T0] : []), P1, P2, ...(eS ? [T3] : []), S3 || P3]; while (L.length > 1) L = L.slice(1).map((p, i) => mix(L[i], p, t)); return L[0]; } const q = 1 - t; return [0, 1, 2].map(i => q * q * q * P0[i] + 3 * q * q * t * P1[i] + 3 * q * t * t * P2[i] + t * t * t * P3[i]); };
  // go round whatever hangs over the stage: keep the plain curve if it is clear, else the smallest detour that is
  { const C1 = P1, C2 = P2, dx = P3[0] - P0[0], dy = P3[1] - P0[1], l = Math.hypot(dx, dy) || 1, sx = -dy / l, sy = dx / l; let best = 1e9, b1 = P1, b2 = P2, round_ = false;
    const top = kb === 'seat' && ka === 'seat' ? 27.4 : 1e3;
    const seat_ = kb === 'seat' ? sb : sa, under = ka === 'seat' || kb === 'seat', lx = under ? Math.sin(seat_.yaw) : 0, ly = under ? -Math.cos(seat_.yaw) : 0, both = ka === 'seat' && kb === 'seat';
    const cost = () => { let n = 0, was = null; const K = both ? 180 : 90; for (let i = 1; i < K; i++) { const u = i / K, p = B(u); if (both && D > 9 && ((dst(p, P0) < 3 && p[2] < P0[2] - .06) || (dst(p, P3) < 3 && p[2] < P3[2] - .06))) n += .2; if (p[2] > top) n++; if ((both && D > 9 || suite_) && (sS ? u > LEG : dst(p, P0) > 1.3) && (eS ? u < 1 - LEG : dst(p, P3) > 1.3) && solid(p) && !(kb === 'aerial' && p[2] > 20 || ka === 'aerial' && p[2] > 20)) n++; if (busy(p, show) && !(ka === 'section' && u < .02) && !(kb === 'section' && u > .98)) n++; if (round_ && solid(p)) n++;
      if (under && p[2] > 25.9 && p[2] < 28.8) { const d = bandAt(p); if (Math.abs(d) < .8 || (was !== null && was * d < 0)) n++; was = d; } else was = null; } return n; };
    out: for (const q of both ? [1, .6, .25, 1.4] : [1]) for (const k of both ? [0, -2, -4, -7] : under ? LEAN : [0]) for (const [s, h, e] of k ? DETOUR.slice(0, 40) : DETOUR) { if (both && h < 0 && k) continue; const A1 = mix(P0, C1, q), A2 = mix(P3, C2, q); const o1 = ka === 'seat' ? k : 0, o2 = kb === 'seat' ? k : 0; P1 = add(A1, [sx * s + lx * o1, sy * s + ly * o1, h]); P2 = add(A2, [sx * (s + e) + (both ? Math.sin(sb.yaw) : lx) * o2, sy * (s + e) - (both ? Math.cos(sb.yaw) : -ly) * o2, h]);
      if (both) P1 = add(A1, [sx * s + Math.sin(sa.yaw) * k, sy * s - Math.cos(sa.yaw) * k, h]); round_ = kb === 'seat' && sb.ring === 'V' && ka === 'section' && (s || h || e);   // a detour to a standing place stays out of the stands
      const n = cost(); if (n < best) { best = n; b1 = P1; b2 = P2; } if (!n) break out; }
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
  if (suite_) T = Math.min(2.6, Math.max(T, 1.1 + tot * .035)); return { at, T, len: tot };
}
// gentle start, long soft landing
export function ease(t) { const k = .40; return t <= 0 ? 0 : t >= 1 ? 1 : t < k ? t * t / k : 1 - (1 - t) * (1 - t) / (1 - k); }
