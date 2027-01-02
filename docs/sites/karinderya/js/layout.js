// Same rules as sim/layout.py: a fixed work table (750 x 265 units) scaled as a whole, and a strip above it that takes the rest.
const BOX = [750, 265], STRIP = 84;
const T = { warmer: [0, 0, 61, 64], raw7: [65, 0, 61, 64], raw5: [0, 67, 61, 64], raw6: [65, 67, 61, 64], raw3: [0, 134, 61, 64], raw4: [65, 134, 61, 64], raw1: [0, 201, 61, 64], raw2: [65, 201, 61, 64], egg_pan: [130, 10, 112, 95], pipino: [246, 4, 56, 108], kawaliA: [130, 119, 172, 146], plateA: [306, 0, 154, 131], plateB: [306, 134, 154, 131], atchara: [464, 4, 56, 108], burner3: [524, 10, 112, 95], kawaliB: [464, 119, 172, 146] };
// The ref stands at the end of the table (ref/ref.json). M = marks of ref-closed.webp as parts of its width and height.
// Below the ref: the two trash cans on the floor, then the kape and the rice sack, then the rice pot. Every row stays 44 px or more.
const M = { ratio: 1.46628, top: .09358, split: .3953, foot: .8795, fl: .1028, fr: .6915, l: .0764, r: .7041 }, VW = 190, VH = 650, ROW = [77, 62];
const DRINKS = ['cola', 'orange', 'lemonlime', 'gulaman', 'calamansi', 'icedtea', 'buko', 'melon'], ULAM = ['tapa', 'tocino', 'longganisa', 'hotdog', 'bangus', 'manok', 'porkchop', 'luncheon', 'cornedbeef', 'eggs'];
function column(s, wide) { // rows of the right column in table units: e = where the ref stands, f = end of the floor, pot = height of the rice pot's place
  const can = wide ? 50 : Math.max(46, 44.4 / s), row = wide ? 56 : can, pot = wide ? 100 : s < .9 ? 74 : 82, f = 265 - pot - row; return { can, row, pot, f, e: f - can };
}
function refPlace(W, H, s, ox, oy, side, bottom, wide, left, C) { // counted for the right-handed kitchen, turned over at the end
  const edge = oy + C.e * s, foot = edge - 1.5 * s, sr = W - side, X = u => ox + u * s, room = sr - X(750);
  const bw = Math.max(50, Math.min(107 * s, (foot - 54.5) / ((M.foot - M.top) * M.ratio / (M.fr - M.fl)))), iw = bw / (M.fr - M.fl), ih = iw * M.ratio;
  const br = X(750) + (room > 2 ? Math.min(.47 * room, 25 * s) : wide ? Math.min(5.9 * s, side - 2) : 0), ix = br - M.r * iw, iy = foot - M.foot * ih, bl = ix + M.l * iw, top = iy + M.top * ih, split = iy + M.split * ih;
  const tl = Math.max(bl - 6, X(640)), tr = Math.max(Math.min(br + 6, sr), tl + 46), end = edge - 11 * s, ut = top - 3, ue = Math.max(split, ut + 44.2); // the upper door stays large enough for a finger
 
  const both = wide && (H - 72) / VH >= .95, y = both || wide ? 54 : 50, vs = both ? (H - 55.5 - bottom) / VH : Math.max(.8, Math.min(1.6, (H - y - bottom + 1) / 320, (sr - X(640) + 4.6) / 110)), x = both ? Math.max(X(640), W - VW * vs) : sr - 119 * vs;
  const f = r => left ? [W - r[0] - r[2], r[1], r[2], r[3]] : r, slots = {}, cell = (row, col, off) => f([x + (9 + 55 * col) * vs, y + (10 + (row < 4 ? ROW[0] * row : 4 * ROW[0] + ROW[1] * (row - 4)) - off) * vs, 55 * vs, ROW[+(row > 3)] * vs]), col = i => left ? 1 - i % 2 : i % 2, low = 308;
  DRINKS.forEach((d, i) => slots['drink:' + d] = { row: i >> 1, both: cell(i >> 1, col(i), 0), one: cell(i >> 1, col(i), 0) }); ULAM.forEach((m, i) => { const row = 4 + (i >> 1); slots['tub:' + m] = { row, both: cell(row, col(i), 0), one: cell(row, col(i), low) }; });
  return { edge, floor: oy + C.f * s, body: f([bl, top, br - bl, foot - top]), pic: f([ix, iy, iw, ih]), corner: f([X(640), oy - 2 * s, 260 * s * (C.f + 2) / 106, (C.f + 2) * s]), ulam: f([tl, ut, tr - tl, ue - ut]), ref: f([tl, ue, tr - tl, end - ue]), door: { ulam: [M.l, .1854, M.r, M.split], drinks: [.079, M.split + .006, .7, .843] },
    kapeAt: [left ? W - X(664) : X(664), oy + (C.f + C.row * .42) * s], sackAt: [left ? W - X(724) : X(724), oy + (C.f + C.row * .55) * s], rowScale: Math.min(1, C.row / 54), potAt: [left ? W - X(695) : X(695), oy + (265 - 53 * C.pot / 105) * s], potScale: C.pot / 105, canScale: C.can / 50, slots, view: { x: f([x, 0, VW * vs])[0], y, w: VW * vs, s: vs, both, low, sw: f([x - 50, y + 4, 46, 46]), sw2: f([sr - 143, 4, 46, 46]) } };
}
const OVER = { 'money:200': 'warmer', 'money:100': 'raw7', 'money:50': 'raw5', 'money:20': 'raw6', 'money:10': 'raw3', 'money:5': 'raw4', bawi: 'raw1', sukli: 'raw2' };
export function makeLayout(W, H, safe, places, left) {
  const m = W < 1000 ? 4 : 16, side = Math.max(safe.l, safe.r, m), bottom = Math.max(safe.b, m), uw = W - 2 * side;
  const s = Math.min(uw / BOX[0], (H - bottom - STRIP) / BOX[1]), ox = (W - BOX[0] * s) / 2, oy = H - bottom - BOX[1] * s;
  const mx = (x, w = 0) => left ? 750 - x - w : x;
  const f = r => [ox + mx(r[0], r[2]) * s, oy + r[1] * s, r[2] * s, r[3] * s];
  const S = oy, c = .14 * S, tarp = Math.max(8, .1 * S), hud = 96, C = column(s, S >= 160), ref = refPlace(W, H, s, ox, oy, side, bottom, S >= 160, left, C);
  // the customers stand between the money and the ref
  const far = W - side - hud, near = (left ? W - ref.body[0] - ref.body[2] : ref.body[0]) - (S >= 160 ? 8 : 0), V = ref.view; let len = Math.min(far, near) - side - hud;
  if (left) { const clear = far - V.x - V.w - 2; if (len > clear) len = clear; if (S >= 160) len = Math.min(len, clear - 62); if (!V.both && (clear - 48) / places >= 150) len = Math.min(len, clear - 48); } // the slips come first here: they stay beside the open ref
  const x0 = left ? Math.max(W - near, V.x + V.w + 2) + (!V.both && len < far - V.x - V.w - 40 ? 48 : 0) : side + hud, pw = len / places, sw = Math.min(.54 * pw, 140), sh = Math.min(S - 14, sw < 70 ? 104 : 1.3 * sw), wide = S >= 160, top = wide ? tarp : 6;
  const r = {}, slips = [], cust = [];
  for (let i = 0; i < places; i++) { const x = x0 + i * pw; slips.push([x + 1, top, sw - 2, sh]); cust.push([x + sw + 1, top, pw - sw - 3, S - top - 4]); }
  for (const k in T) r[k] = f(T[k]);
  for (const k in OVER) r[k] = f(T[OVER[k]]);
  const over = Math.min(4, 2.9 / s); r['can:bio'] = f([636, C.e - 10, 59, C.can + 10]); r['can:non'] = f([695, C.e - 10, 55 + over, C.can + 10]); // the lids stand a little in front of the ref's foot
   r.kape = f([636, C.f, 59, C.row]); r.sack = f([695, C.f, 55 + over, C.row]); r.rice_pot = f([640, 265 - C.pot, 110, C.pot]);
  const wb = Math.max(44, 46 / s), wh = Math.max(44, 44.5 / s); r.waste = f([left ? Math.max(323 - wb / 2, 302) : Math.min(447 - wb / 2, 466 - wb), 133 - wh / 2, wb, wh]); // on the cloth between the rims of the two plates, away from their numbers
  r.pour = f([464, 4, 56, 108]);
  r.ref = ref.ref; r.ulam = ref.ulam;
  const b = 46, h = (x, w) => left ? W - x - w : x; // money on the trays' side, buttons above the ref
  return { W, H, s, ox, oy, wide, side, bottom, places, left, r, slips, cust, tarp, counter: [0, S - c, W, c], ref, money: [h(side + 2, 88), 6, 88, 28], clock: [h(side + 2, 88), 38, 88, 28], lista: [h(side + 2, 88), 70, 88, 28], sound: [h(W - side - 2 * b - 1, b), 4, b, b], pause: [h(W - side - b, b), 4, b, b], x: u => ox + mx(u) * s, y: u => oy + u * s };
}
