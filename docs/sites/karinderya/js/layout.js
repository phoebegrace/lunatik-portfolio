// Same rules as sim/layout.py: a fixed work table (750 x 265 units) scaled as a whole, and a strip above it that takes the rest.
const BOX = [750, 265], STRIP = 84;
const T = { warmer: [0, 0, 61, 64], raw7: [65, 0, 61, 64], raw5: [0, 67, 61, 64], raw6: [65, 67, 61, 64], raw3: [0, 134, 61, 64], raw4: [65, 134, 61, 64], raw1: [0, 201, 61, 64], raw2: [65, 201, 61, 64], egg_pan: [130, 10, 112, 95], pipino: [246, 4, 56, 108], kawaliA: [130, 119, 172, 146], plateA: [306, 0, 154, 131], plateB: [306, 134, 154, 131], atchara: [464, 4, 56, 108], burner3: [524, 10, 112, 95], kawaliB: [464, 119, 172, 146], drink1: [640, 0, 53, 76], drink2: [697, 0, 53, 76], drink3: [640, 80, 53, 76], drink4: [697, 80, 53, 76], rice_pot: [640, 160, 110, 105] };
const OVER = { 'money:200': 'warmer', 'money:100': 'raw7', 'money:50': 'raw5', 'money:20': 'raw6', 'money:10': 'raw3', 'money:5': 'raw4', bawi: 'raw1', sukli: 'raw2' };
export function makeLayout(W, H, safe, places, left) {
  const m = W < 1000 ? 4 : 16, side = Math.max(safe.l, safe.r, m), bottom = Math.max(safe.b, m), uw = W - 2 * side;
  const s = Math.min(uw / BOX[0], (H - bottom - STRIP) / BOX[1]), ox = (W - BOX[0] * s) / 2, oy = H - bottom - BOX[1] * s;
  const mx = (x, w = 0) => left ? 750 - x - w : x;
  const f = r => [ox + mx(r[0], r[2]) * s, oy + r[1] * s, r[2] * s, r[3] * s];
  const S = oy, c = .14 * S, tarp = Math.max(8, .1 * S), hud = 96, pw = (uw - 2 * hud) / places, sw = Math.min(.54 * pw, 140), sh = Math.min(S - 14, sw < 70 ? 104 : 1.3 * sw), wide = S >= 160, top = wide ? tarp : 6;
  const r = {}, slips = [], cust = [];
  for (let i = 0; i < places; i++) { const x = side + hud + i * pw; slips.push([x + 1, top, sw - 2, sh]); cust.push([x + sw + 1, top, pw - sw - 3, S - top - 4]); }
  for (const k in T) r[k] = f(T[k]);
  for (const k in OVER) r[k] = f(T[OVER[k]]);
  r.pour = f([464, 4, 56, 108]);
  const b = 46; // money on the left, buttons on the right, never swapped: they are not part of the work table
  return { W, H, s, ox, oy, wide, side, bottom, places, left, r, slips, cust, tarp, counter: [0, S - c, W, c], money: [side + 2, 6, 88, 28], clock: [side + 2, 38, 88, 28], lista: [side + 2, 70, 88, 28], sound: [W - side - 2 * b - 1, 4, b, b], pause: [W - side - b, 4, b, b], x: u => ox + mx(u) * s, y: u => oy + u * s };
}
