// The share screen and the picture people post. Nothing here talks to a server: the picture is drawn, saved, copied and shared on this device.
//   openShare({host, tickets, one, reduced, onClose()}) -> {destroy()}      one: start with this ticket instead of everything bought
//   sharePicture(tickets, {shape: 'story' | 'post' | 'wide', showName = true, showSeat = true, showPrice = false, showAll = false, type}) -> Blob
//   shareCaption(tickets, {showSeat = true}) -> text                      showAll: every holder of a group, not only the buyer
// The picture never holds the code, the entry code, the entry number, the order number, an email or a mobile, and no switch can put them there.
// The price is only drawn when asked for, and is never in the caption or the file name. What lies under the sticker is a pattern made from a
// fixed word, the same on every picture: the ticket's own code is not in the file at all.
import { evOf, place, picture, fonts, when, make, esc, layer, keepFile, peso, offOf } from './checkout.js?v=4';

const PAPER = '#eff1f4', INK = '#0c0d11', GREY = '#5a606d', RED = '#9c1c26', NIGHT = '#050608', TAU = Math.PI * 2;
// z: letter sizes of event, date, place, the lines under it, name, price. text: where the words on the stub begin and must end
export const SHAPES = {
  story: { name: 'Story', W: 1080, H: 1920, photo: [0, 0, 1080, 1130], pad: 72, head: 250, z: [108, 38, 78, 42, 46, 42], text: [66, 650], mark: [38, 722], sticker: [842, 282, 150], perf: 26 },
  post: { name: 'Post', W: 1080, H: 1350, photo: [0, 0, 1080, 770], pad: 64, head: 230, z: [92, 34, 56, 34, 37, 34], text: [58, 464], mark: [34, 530], sticker: [856, 234, 136], perf: 26 },
  wide: { name: 'Wide', W: 1200, H: 630, photo: [0, 0, 762, 630], pad: 44, head: 176, z: [62, 23, 40, 24, 26, 24], text: [46, 368], mark: [23, 590], sticker: [328, 482, 78], perf: 17, side: true },
};
const and = L => L.length < 2 ? L.join('') : `${L.slice(0, -1).join(', ')} and ${L[L.length - 1]}`, cap = s => s[0].toUpperCase() + s.slice(1);
const level = t => t.level || (t.kind === 'stand' ? 'VIP Standing' : t.kind === 'suite' ? 'Premier Suites' : { 1: 'Courtside', 2: 'Lower Box', 4: 'Upper Box', 5: 'General Admission' }[String(t.section)[0]] || '');
/** the name as typed; something that is an address or a number is not a name and stays off */
const nameOn = t => { const a = String(t.holder || '').trim().replace(/\s+/g, ' '); return /@|\d{4}/.test(a) ? '' : a }, uniq = L => [...new Set(L)], key = t => { const e = evOf(t); return e.id || e.name }, whole = t => t.kind === 'stand' || t.kind === 'suite', area = t => whole(t) ? place(t) : `Section ${t.section}`;
/** the words on the picture: only what may be seen by everybody */
function words(T, { showName = true, showSeat = true, showPrice = false, showAll = false } = {}) {
  const e = evOf(T[0]), n = T.length, gone = when(e) < Date.now(), areas = uniq(T.map(area)), secs = uniq(T.filter(t => !whole(t)).map(t => t.section)).sort(), stands = uniq(T.filter(whole).map(place)), lv = uniq(T.map(level).filter(Boolean)), names = uniq(T.map(nameOn).filter(Boolean));
  const by = new Map(); for (const t of T) if (!whole(t)) { const k = `${t.section}|${t.row}`; by.has(k) || by.set(k, []); by.get(k).push(t.n) } const S = showSeat ? [...by].map(([k, N]) => { const [s, r] = k.split('|'); return { s, text: `row ${r}, ${N.length > 1 ? 'seats' : 'seat'} ${and(N.sort((a, b) => a - b))}` } }) : [], many = `${n} tickets`; let main, sub;
  if (areas.length === 1) { const what = T[0].kind === 'suite' ? `Whole suite, ${+T[0].guests || 1} ${+T[0].guests > 1 ? 'guests' : 'guest'}` : T[0].kind === 'stand' ? 'Standing area' : lv[0] || ''; main = areas[0]; sub = [...S.map(q => cap(q.text)), [what, n > 1 ? many : ''].filter(Boolean).join(', ')].filter(Boolean) }
  else { main = many; sub = S.length ? [...stands, ...S.map(q => `Section ${q.s}, ${q.text}`)] : [...stands, secs.length ? `${secs.length > 1 ? 'Sections' : 'Section'} ${and(secs)}` : ''].filter(Boolean) }
  const cost = T.map(t => +t.price), [day, time] = String(e.date || '').split(/,\s*/);
  return { name: e.name, day, time, head: gone ? n > 1 ? 'We were there' : 'I was there' : n > 1 || +T[0].guests > 1 ? 'We’re going' : 'I’m going', who: showName && names.length ? showAll ? and(names) : nameOn(T[0]) || names[0] : '', price: showPrice && cost.every(p => p > 0) ? peso(cost.reduce((a, b) => a + b, 0)) + (n > 1 ? ' in all' : '') : '', main, sub, areas };
}
export function shareCaption(tickets, o = {}) { const T = tickets.filter(t => key(t) === key(tickets[0])), w = words(T, { showName: false, showSeat: o.showSeat }); return `${w.head.replace('there', `at ${w.name}`)}${/there/.test(w.head) ? '' : ` to ${w.name}`}. ${[w.day, w.time].filter(Boolean).join(', ')}, Phoebe’s Arena. ${w.main}${w.areas.length > 1 ? ': ' : ', '}${w.sub.map(l => l.replace(/^(Row|Sections?|Standing area|Whole suite)/, a => a.toLowerCase())).join(w.areas.length > 1 ? '; ' : ', ')}.` }

const seeded = a => () => { a ^= a << 13; a ^= a >>> 17; a ^= a << 5; return (a >>> 0) / 4294967296 };
/** where the show is in the view: the light says it, so a narrow crop keeps the stage and not a wall */
function focus(im) {
  try { const w = 64, h = 36, c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d', { willReadFrequently: true }); x.drawImage(im, 0, 0, w, h); const d = x.getImageData(0, 0, w, h).data; let s = 0, a = 0; for (let j = 6; j < 26; j++) for (let i = 0; i < w; i++) { const k = (j * w + i) * 4, l = Math.max(0, (d[k] + d[k + 1] + d[k + 2]) / 765 - .3) ** 1.5; s += l; a += l * (i + .5) } return s ? a / s / w : .5 } catch { return .5 }
}
/** the seal over the code: a round vinyl sticker, put on a little crooked, one side coming off the paper */
function sticker(x, cx, cy, half, line) {
  const R = half * 1.24, r = seeded(20270313), n = 33, u = half * 2 / n; x.save(); x.translate(cx, cy);
  x.fillStyle = INK; const eye = (i, j) => { const f = (a, b) => { const d = Math.max(Math.abs(i - a), Math.abs(j - b)); return d < 5 ? d !== 4 && d !== 2 : null }; return f(3, 3) ?? f(n - 4, 3) ?? f(3, n - 4) }; for (let j = 0; j < n; j++) for (let i = 0; i < n; i++) { const on = r() > .52; if (eye(i, j) ?? on) x.fillRect(Math.round(-half + i * u), Math.round(-half + j * u), Math.round(-half + (i + 1) * u) - Math.round(-half + i * u), Math.round(-half + (j + 1) * u) - Math.round(-half + j * u)) }
  x.rotate(-.16); const at = -.86, d = R * .785, open = Math.acos(d / R), disc = () => { x.beginPath(); x.arc(0, 0, R, at + open, at - open + TAU); x.closePath() }, cast = (blur, dy, a) => { x.shadowColor = `rgba(8,9,14,${a})`; x.shadowBlur = blur; x.shadowOffsetY = dy }, still = () => { x.shadowColor = 'transparent'; x.shadowBlur = x.shadowOffsetX = x.shadowOffsetY = 0 };
  cast(R * .16, R * .06, .5); x.fillStyle = '#f7f8fa'; disc(); x.fill(); cast(R * .03, R * .012, .45); x.fill(); still();
  x.save(); disc(); x.clip(); x.fillStyle = RED; x.beginPath(); x.arc(0, 0, R * .945, 0, TAU); x.fill(); x.fillStyle = '#fff'; x.strokeStyle = '#fff'; x.lineWidth = R * .014; x.beginPath(); x.arc(0, 0, R * .63, 0, TAU); x.stroke();
  // the arena mark, the same drawing as in the page's corner
  x.save(); x.scale(R * .034, R * .034); x.translate(-15, -13); x.fill(new Path2D('M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.500 7l-4 3.600v5l4 3.600h7l4-3.600v-5l-4-3.600z'), 'evenodd'); x.restore();
  const z = R * .172; x.font = `600 ${z}px HG, Inter, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = '0px'; x.textAlign = 'center'; x.textBaseline = 'middle';
  const round = (t, mid, inside) => { const q = R * .787, gap = z * .045, W = [...t].map(c => x.measureText(c).width + gap), s = W.reduce((a, b) => a + b); let p = -s / 2; [...t].forEach((c, i) => { const a = (p + W[i] / 2) / q; p += W[i]; x.save(); x.rotate(inside ? mid - a : mid + a); x.translate(0, inside ? q : -q); x.fillText(c, 0, 0); x.restore() }) };
  round('Phoebe’s Arena', -.84, false); round(line, .16, true); x.restore();
  // the loose side, folded over: its plain back, and the shadow it throws on the front
  x.save(); disc(); x.clip(); x.rotate(at); x.beginPath(); const back = () => { x.beginPath(); x.arc(2 * d, 0, R, Math.PI - open, Math.PI + open); x.closePath() }; cast(R * .13, 0, .6); x.shadowOffsetX = -R * .035; x.fillStyle = '#d3d7de'; back(); x.fill(); still(); x.restore();
  x.save(); x.rotate(at); x.fillStyle = '#d3d7de'; x.beginPath(); x.arc(2 * d, 0, R, Math.PI - open, Math.PI + open); x.closePath(); x.fill(); x.fillStyle = '#f3f5f8'; x.beginPath(); x.arc(2 * d, 0, R, Math.PI - open, Math.PI + open); x.arc(2 * d + R * .03, 0, R, Math.PI + open, Math.PI - open, true); x.fill(); x.restore(); x.restore();
}

export async function drawShare(c, tickets, { shape = 'story', ...o } = {}) {
  const T = tickets.filter(t => key(t) === key(tickets[0])), S = SHAPES[shape] || SHAPES.story, w = words(T, o), e = evOf(T[0]); await fonts(); const im = await picture(T[0].img) || await picture(new URL(`img/aerial-${e.id}.webp`, import.meta.url).href), x = c.getContext('2d'), { W, H, pad, side } = S, [, , pw, ph] = S.photo;
  c.width = W; c.height = H; x.fillStyle = NIGHT; x.fillRect(0, 0, W, H); x.imageSmoothingQuality = 'high';
  const tx = (a, X, Y, z, wt = 400, f = INK, max = 1e4, al = 'left') => { x.fillStyle = f; x.textAlign = al; x.textBaseline = 'alphabetic'; const set = () => { x.font = `${wt} ${z}px HG, Inter, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = -z * (z > 90 ? .042 : z > 45 ? .03 : z > 30 ? .012 : 0) + 'px' }; set(); while (z > 12 && x.measureText(a).width > max) { z -= .5; set() } x.fillText(a, X, Y); return z };
  if (im) { const k = Math.max(pw / im.naturalWidth, ph / im.naturalHeight), iw = im.naturalWidth * k, ih = im.naturalHeight * k; x.save(); x.beginPath(); x.rect(0, 0, pw, ph); x.clip(); x.drawImage(im, Math.min(0, Math.max(pw - iw, pw / 2 - focus(im) * iw)), (ph - ih) / 2, iw, ih); x.restore() }
  const g = x.createLinearGradient(0, ph * .5, 0, ph); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.82)'); x.fillStyle = g; x.fillRect(0, 0, pw, ph);
  tx(w.head, pad - S.head * .03, ph - pad * (side ? 1.3 : 1.12), S.head, 600, '#fff', pw - 2 * pad);
  // the stub: paper with its fibres, the tear line, and the two notches where it would come off
  const ox = side ? pw : 0, oy = side ? 0 : ph, sw = W - ox, sh = H - oy, P = S.perf; x.fillStyle = PAPER; x.fillRect(ox, oy, sw, sh); const r = seeded(77); for (let i = 0; i < sw * sh / 420; i++) { x.fillStyle = r() > .5 ? 'rgba(60,66,80,.05)' : 'rgba(255,255,255,.55)'; x.fillRect(ox + r() * sw, oy + r() * sh, 1 + r() * 4, 1.6) }
  x.fillStyle = 'rgba(40,44,54,.42)'; const dash = P * .42; if (side) for (let i = P * 1.6; i < H - P * 1.5; i += dash * 2) x.fillRect(ox + 5, i, 3, dash); else for (let i = P * 1.6; i < W - P * 1.5; i += dash * 2) x.fillRect(i, oy + 8, dash, 4);
  x.fillStyle = NIGHT; for (const [a, b] of side ? [[ox, 0], [ox, H]] : [[0, oy], [W, oy]]) { x.beginPath(); x.arc(a, b, P, 0, TAU); x.fill() }
  const L = ox + (side ? 36 : pad), [sx, sy, half] = S.sticker, room = side ? sw - 72 : sx - half * 1.3 - L - 14;
  const len = (a, z, wt = 400) => { x.font = `${wt} ${z}px HG, Inter, sans-serif`; if ('letterSpacing' in x) x.letterSpacing = '0px'; return x.measureText(a).width };
  // text that is too wide: first a little smaller, then more lines, and only at the very end an ellipsis
  const clip = (a, z, wt) => { if (len(a, z, wt) <= room) return a; while (a && len(a + '…', z, wt) > room) a = a.slice(0, -1); return a.trimEnd() + '…' };
  const halves = (a, z, wt) => { const P = a.split(/(?<=[ -])/), o = P.slice(1).map((_, i) => [P.slice(0, i + 1).join('').trimEnd(), P.slice(i + 1).join('')]).map(q => [q, Math.max(...q.map(b => len(b, z, wt)))]).sort((a, b) => a[1] - b[1])[0]; return o ? o[0] : [a] };
  const fold = (a, z, wt, slack, least) => { const w = len(a, z, wt); if (w <= room) return [[a], z]; if (w * slack <= room) return [[a], z * room / w]; const N = halves(a, z, wt), q = Math.max(z * least, Math.min(z * (least + .18), ...N.map(b => z * room / len(b, z, wt)))); return [N.map(b => clip(b, q, wt)), q] };
  // the words in three groups: the show, the place, the person. All of it gets smaller together until it fits; spare room goes between the groups
  const [top, end] = S.text, lay = k => { const Z = S.z.map(z => z * k), R = [], add = ([L, z], wt, f, lh, g = 0, group = false) => L.forEach((a, i) => R.push({ a, z, wt, f, h: z * lh, g: i ? 0 : g, group: group && !i })); add(fold(w.name, Z[0], 600, .74, .46), 600, INK, 1.12); add(fold([w.day, w.time].filter(Boolean).join(', '), Z[1], 400, .84, .82), 400, GREY, 1.3, Z[1] * .12); add(fold(w.main, Z[2], 600, .7, .7), 600, INK, 1.2, Z[1] * .55, true); for (const l of w.sub) add(fold(l, Z[3], 400, .84, .82), 400, GREY, 1.27); if (w.who) add(fold(w.who, Z[4], 600, .8, .68), 600, INK, 1.25, Z[1] * .5, true); if (w.price) add([[w.price], Z[5]], 400, w.who ? GREY : INK, 1.27, w.who ? 0 : Z[1] * .5, !w.who); return { R, h: R.reduce((a, r) => a + r.h + r.g, 0) } };
  let k = 1, B = lay(1); while (B.h > end - top && k > .55) B = lay(k -= .03); const spare = Math.min(S.z[1] * .8, (end - top - B.h) / Math.max(1, B.R.filter(r => r.group).length)); let y = oy + top;
  for (const r of B.R) { y += r.g + (r.group ? Math.max(0, spare) : 0); tx(r.a, L - r.z * .03, y + r.z * .8, r.z, r.wt, r.f, room); y += r.h }
  const my = oy + S.mark[1], mz = S.mark[0]; x.save(); x.translate(L, my - mz * .86); x.scale(mz / 25, mz / 25); x.fillStyle = INK; x.fill(new Path2D('M9 1h12l8 7v10l-8 7H9l-8-7V8zM11.500 7l-4 3.600v5l4 3.600h7l4-3.600v-5l-4-3.600z'), 'evenodd'); x.restore(); tx('Phoebe’s Arena', L + mz * 1.42, my, mz * .92, 600, INK, (side ? sx - half * 1.3 - 36 : room) - mz * 1.55);
  sticker(x, ox + sx, oy + sy, half, T.every(t => t.kind === 'suite') ? 'Suite secured' : T.every(whole) ? 'Place secured' : 'Seat secured'); tx('Sample ticket', ox + sx, oy + (side ? 604 : S.mark[1]), side ? 19 : mz * .74, 400, GREY, 1e4, 'center'); return c;
}
export async function sharePicture(tickets, o = {}) { const c = document.createElement('canvas'); await drawShare(c, tickets, o); return new Promise((ok, no) => c.toBlob(b => b ? ok(b) : no(Error('No picture')), o.type || 'image/jpeg', .93)) }

// ---- the screen ------------------------------------------------------------------------------------------------------------
const pic = (w, h) => `<svg width="22" height="22" viewBox="0 0 22 22" aria-hidden="true"><rect x="${11 - w / 2}" y="${11 - h / 2}" width="${w}" height="${h}" rx="2.400" fill="none" stroke="currentColor" stroke-width="2"/></svg>`, ICON = { story: pic(10, 18), post: pic(14, 17), wide: pic(19, 11) };
const nameOf = (T, shape) => `${key(T[0]) || 'ticket'}-${T.length > 1 ? 'together' : 'going'}-${shape}.jpg`.toLowerCase().replace(/[^a-z0-9.-]+/g, '-');

export function openShare({ host, tickets, one, reduced, onClose }) {
  tickets = tickets.filter(t => !offOf(t)); if (!tickets.length) { onClose?.(); return { state: () => null, destroy() { } } } if (one && offOf(one)) one = undefined;           // a ticket on resale or sold is not shown off
  const all = tickets.filter(t => key(t) === key(one || tickets[0])), n = all.length, S = { pick: one && n > 1 ? all.indexOf(one) : n > 1 ? -1 : 0, shape: 'story', showName: true, showSeat: true, showPrice: false, showAll: false }; if (S.pick < 0 && n === 1) S.pick = 0;
  let gone = false, busy = false, turn = 0, file = null, ready = null; const chosen = () => S.pick < 0 ? all : [all[S.pick]], opts = () => ({ shape: S.shape, showName: S.showName, showSeat: S.showSeat, showPrice: S.showPrice, showAll: S.showAll }), named = all.some(nameOn), crowd = T => uniq(T.map(nameOn).filter(Boolean)).length > 1, sw = (nm, a, b, c = '') => `<label class="${c}"><span><em>${a} </em>${b}</span><input type="checkbox" role="switch" name="${nm}"${S[nm] ? ' checked' : ''}><i></i></label>`;
  const probe = () => { try { return !!navigator.canShare?.({ files: [new File([new Blob(['x'], { type: 'image/jpeg' })], 'x.jpg', { type: 'image/jpeg' })] }) } catch { return false } }, canFile = probe(), canShare = canFile || !!navigator.share, canCopy = !!(navigator.clipboard?.write && window.ClipboardItem);
  const same = uniq(all.map(area)).length === 1, short = t => whole(t) ? place(t) : same ? `${t.row}${t.n}` : `${t.section}, ${t.row}${t.n}`, names = all.map(short), radio = (nm, v, on, label, long) => `<label><input type="radio" name="sh-${nm}" value="${v}"${long ? ` aria-label="${esc(long)}"` : ''}${on ? ' checked' : ''}><span>${label}</span></label>`;
  if (S.pick > 0) S.pick = names.indexOf(names[S.pick]);                                                    // places in the same standing area look the same: one button for them
  const t2 = t => t.kind === 'suite' ? place(t) : t.kind === 'stand' ? `${place(t)}, one place` : `Section ${t.section}, row ${t.row}, seat ${t.n}`, root = make(`<div class="sh-out" role="dialog" aria-modal="true" aria-labelledby="sh-t"><div class="sh-stage"><div class="sh-pic"></div></div><section class="sh-side"><header><h2 id="sh-t" tabindex="-1">${n > 1 ? 'Share your tickets' : 'Share your ticket'}</h2><button class="sh-ic" data-s="close" aria-label="Close"><svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" stroke-width="1.800" stroke-linecap="round" aria-hidden="true"><path d="M2 2l10 10M12 2L2 12"/></svg></button></header>
    <p class="sh-safe">Your QR is covered. Never post the uncovered ticket.</p>
    ${n > 1 ? `<div class="sh-set sh-who" role="radiogroup" aria-label="Which tickets">${radio('pick', -1, S.pick < 0, n === 2 ? 'Both' : `All ${n}`)}${names.map((a, i) => names.indexOf(a) === i ? radio('pick', i, S.pick === i, esc(a), t2(all[i])) : '').join('')}</div>` : ''}
    <div class="sh-set sh-shape" role="radiogroup" aria-label="Shape">${Object.entries(SHAPES).map(([k, s]) => radio('shape', k, k === S.shape, ICON[k] + s.name)).join('')}</div>
    <div class="sh-sw">${named ? sw('showName', 'Show my', 'name') : ''}${sw('showSeat', 'Show my exact', all.length > 1 ? 'seats' : 'seat', 'sh-seat')}${all.every(t => +t.price > 0) ? sw('showPrice', 'Show the', 'price') : ''}${crowd(all) ? sw('showAll', 'Show', 'everyone’s name', 'sh-all') : ''}</div>
    <div class="sh-do">${canShare ? '<button class="sh-btn" data-s="share">Share</button>' : ''}<button class="sh-btn${canShare ? ' sh-q' : ''}" data-s="save">Save picture</button></div><div class="sh-do">${canCopy ? '<button class="sh-btn sh-q" data-s="copy">Copy picture</button>' : ''}<button class="sh-btn sh-q" data-s="words">Copy caption</button></div>
    <p class="sh-say" role="status"></p></section></div>`), $ = s => root.querySelector(s), box = $('.sh-pic'), stage = $('.sh-stage'), say = t => { $('.sh-say').textContent = t };

  const size = () => { const s = SHAPES[S.shape], c = getComputedStyle(stage), w = stage.clientWidth - parseFloat(c.paddingLeft) * 2, h = stage.clientHeight - parseFloat(c.paddingTop) - parseFloat(c.paddingBottom), k = Math.min(w / s.W, h / s.H, 1); box.style.width = s.W * k + 'px'; box.style.height = s.H * k + 'px' };
  /** draws what is chosen now; the file is made at once, so that Share can hand it over inside the tap */
  function show() {
    const my = ++turn, T = chosen(), o = opts(), c = document.createElement('canvas'); file = null; $('.sh-seat').hidden = T.every(whole); const every = $('.sh-all'); if (every) every.hidden = !S.showName || !crowd(T); size(); box.setAttribute('aria-busy', 'true');
    ready = drawShare(c, T, o).then(() => new Promise(r => c.toBlob(r, 'image/jpeg', .93))).then(b => { if (!b) throw Error('No picture'); if (gone || my !== turn) return ready; const w = words(T, o); c.setAttribute('role', 'img'); c.setAttribute('aria-label', `Preview. ${w.head}. ${w.name}, ${e2(w)}. ${[w.main, ...w.sub].join(', ')}.${w.who ? ` ${w.who}.` : ''}${w.price ? ` ${w.price}.` : ''} The QR is covered by a sticker.`); const old = [...box.children]; box.append(c); box.removeAttribute('aria-busy'); setTimeout(() => old.forEach(e => e.remove()), reduced ? 0 : 420); return file = { c, f: new File([b], nameOf(T, o.shape), { type: 'image/jpeg' }) } });
    ready.catch(() => { if (my === turn && !gone) { box.removeAttribute('aria-busy'); say('The picture could not be made. Try again.') } });
  }
  const e2 = w => [w.day, w.time].filter(Boolean).join(', '), png = () => Promise.resolve(file || ready).then(p => new Promise((ok, no) => p.c.toBlob(b => b ? ok(b) : no(Error('No picture')), 'image/png')));
  async function plain(t) { try { await navigator.clipboard.writeText(t) } catch { const a = make('<textarea readonly aria-hidden="true" tabindex="-1" class="sh-tmp"></textarea>'), was = document.activeElement; a.value = t; root.append(a); a.select(); const ok = document.execCommand('copy'); a.remove(); was?.focus?.({ preventScroll: true }); if (!ok) throw Error('No clipboard') } }
  const act = {
    async share() {
      const p = file || await ready, text = shareCaption(chosen(), opts());
      try { if (canFile && navigator.canShare({ files: [p.f] })) { await navigator.share({ files: [p.f], text }); say('Shared.') } else { await navigator.share({ text }); say('This browser shares only the words. Save the picture and add it yourself.') } }
      catch (e) { say(e?.name === 'AbortError' ? 'Nothing was shared.' : 'Sharing did not work here. Save the picture instead.') }
    },
    async save() { const p = file || await ready; keepFile(p.f.name, p.f); say('Picture saved. Your QR is not in it.') },
    async copy() { try { await navigator.clipboard.write([new ClipboardItem({ 'image/png': png() })]); say('Picture copied.') } catch { say('The picture could not be copied here. Save it instead.') } },
    async words() { try { await plain(shareCaption(chosen(), opts())); say('Caption copied.') } catch { say('The caption could not be copied here.') } },
  };
  const shut = () => { if (gone) return; api.destroy(); onClose?.() };
  root.addEventListener('click', async e => { const b = e.target.closest('[data-s]'); if (!b) return; if (b.dataset.s === 'close') return shut(); if (busy) return; busy = true; try { await act[b.dataset.s]() } catch { say('The picture could not be made. Try again.') } finally { busy = false } });
  root.addEventListener('change', e => { const { name, value, checked } = e.target; if (name === 'sh-pick') S.pick = +value; else if (name === 'sh-shape') S.shape = value; else if (name in S) S[name] = checked; else return; say(''); show() });
  const lift = layer(host, root, { esc: shut, first: 'h2' }), ro = new ResizeObserver(size); box.style.transition = 'none'; show(); ro.observe(stage); requestAnimationFrame(() => box.style.transition = '');
  const api = { state: () => ({ ...S, ready: !!file, busy }), destroy() { if (gone) return; gone = true; turn++; ro.disconnect(); lift() } }; return api;
}
