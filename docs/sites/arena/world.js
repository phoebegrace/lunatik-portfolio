// Phoebe's Arena in real time. See createWorld at the end; the page talks to nothing else.
import * as THREE from './vendor/three.module.min.js';
import { loadPack } from './world/load.js?v=2';
import * as G from './world/glsl.js?v=11';
import { aerialCam, seatCam, hold, sectionCam, standCam, suiteCam, loungeCam, suiteSeat, suiteAt, roomAt, makePath, viewProj, basis, frameBox, roofed, EYE } from './world/flight.js?v=9';

const NSEAT = 11544, V = '?v=5', clamp = (x, a, b) => Math.min(b, Math.max(a, x)), lerp = (a, b, t) => a + (b - a) * t, sstep = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// what differs between the events. look = light levels of a place that are this event's own; closed sections, standing areas and people come with the event's file
const SHOWS = {
  // rings: y, height of the middle, radius, half width of the light; ball: the big mirror ball (its place and all lamps come with the file)
  nuit: { kind: 3, arms: 1, A: [1, .60, .24], B: [.13, .27, 1], K: [1, .86, .66], stick: [1, .66, .28], air: [1, .72, .40], strip: [1, .60, .24], halo: [1, .66, .31], wall: .75, box: [4.85, 2.4, 7.6, 27.2], cab: [44.8, 18], aud: .7, bulb: [1, .70, .36],
    rings: [[21.1, 6.5, 9, .27], [23, 5.98, 7.55, .25], [24.9, 5.52, 6.2, .23], [26.8, 5.11, 4.95, .21]],
    look: { aerial: { wall: 2.7, stick: 3.6, beam: .09, strip: 2.5, halo: 1, lens: 40, bulb: 4, dots: 3293 }, section: { strip: 2.5, halo: 1.1, lens: 65, bulb: 4, dots: 3293, beam: .07 }, seat: { ribbon: 1.1, stick: 7, strip: 2.5, halo: 1.15, lens: 80, beam: .10, bulb: 5, dots: 3293 }, stand: { ribbon: 1, strip: 2.5, halo: 1.1, lens: 65, beam: .06, bulb: 4.5, dots: 1800 } } },
  afterlight: { kind: 0, arms: 1, A: [.42, .74, 1], B: [.36, .16, 1], K: [.86, .93, 1], stick: [.16, .50, 1], air: [.46, .60, .88], strip: [.64, .835, 1], halo: [.68, .85, 1], wall: 1, box: [16.6, 5.95, 7.2, 25.2], cab: [68, 14], aud: .5, look: {} },
  rosewire: { kind: 1, arms: 1, A: [1, .035, .36], B: [1, .13, .42], K: [1, .84, .90], stick: [1, .035, .30], air: [1, .16, .34], strip: [1, .035, .36], halo: [1, .5, .6], wall: 1.25, box: [15.2, 5.9, 8.8, 26.6], cab: [55, 17], aud: .5, look: { seat: { ribbon: 1.1 } } },
  // aisle: the soft lamp behind the seats of the upper rings, as in build/render_views.py
  // pool: strength of the lamps straight above the walkway on the deck, from above and during the show (watts / 4 pi^2 / distance^2); accent: the one orange light
  parallane: { kind: 4, arms: 1, A: [.93, .965, 1], B: [1, .20, .018], K: [.95, .975, 1], stick: [.86, .93, 1], air: [1, .97, .93], strip: [.93, .965, 1], halo: [.942, .971, 1], accent: [1, .20, .018], wall: 1, box: [13.6, 4.5, 9.7, 24.7], cab: [51, 19], aud: .6, aisle: { 4: .10, 5: .32, S: .2 }, pool: [.71, 1.99],
    look: { aerial: { wall: 2.2, stick: 2.4, beam: .10, strip: 2, halo: 2, accent: 2.6, lens: 40 }, section: { wall: 1.5, strip: 4, halo: 5, lens: 65, beam: .14, ribbon: .5 }, seat: { wall: 1.5, ribbon: .42, flat: 1, stick: 1.7, strip: 4, halo: 6, lens: 80, beam: .24 }, stand: { wall: 1.5, ribbon: .42, flat: 1, stick: 2, strip: 4, halo: 5, lens: 65, beam: .14 } } },
  // watt: strength of the hard lamps from above and during the show; rib: colour of the ribbon boards during the show (from above they are plain, as at every event); halo: the wall of light in the gap; accent: the lines on the steps; fog: thickness of the low fog
  sablemere: { kind: 5, arms: 1, A: [.84, .97, .92], B: [.012, .52, .235], K: [.90, .97, 1], stick: [.16, .82, .50], air: [.50, .86, .68], strip: [.84, .97, .92], halo: [.90, .985, .97], accent: [.84, .97, .92], rib: [.004, .30, .125], watt: [1500, 4200], aisle: { 2: 0, 4: .20, 5: .32, S: .2, back: .10 }, wall: 1, box: [14.9, 5.28, 14, 27.5], cab: [60, 28], aud: .6,
    look: { aerial: { wall: 3, stick: 2, beam: .04, strip: 5, halo: 9, accent: 2.2, lens: 40, fog: .16 }, section: { wall: 1.6, strip: 3.2, halo: 9, accent: 1.3, lens: 65, beam: .16, ribbon: .22, fog: .38 }, seat: { wall: 1.6, ribbon: .20, flat: 1, stick: 1.8, strip: 3.2, halo: 9, accent: 1.3, lens: 80, beam: .26, fog: .42 }, stand: { wall: 1.6, ribbon: .20, flat: 1, stick: 1.5, strip: 3.2, halo: 9, accent: 1.3, lens: 65, beam: .16, fog: .40 } } },
  court: { kind: 2, A: [.62, .74, 1], B: [.62, .74, 1], K: [1, .97, .93], stick: [0, 0, 0], strip: [0, 0, 0], halo: [0, 0, 0], wall: 1, box: [1, 0, 1, -1e4], cab: [1, 1], aud: 1, flat: [0, .014, 1], still: .12,
    look: { aerial: { ribbon: .62, wall: 1 }, section: { ribbon: .62, flat: 1, exp: .55, wall: .9, step: .3 }, seat: { ribbon: .62, flat: 1, wall: .8, exp: .6, lens: 60, step: .3, crisp: 1.3 } } },
};
const MINE = [.05, .26, .72], FLAT = [.86, .91, 1];                   // the visitor's own seats and the plain ribbon seen from above are the same for every event
// surface colours of the path-traced materials: colour, gloss 0 shiny .. 1 matt
const lin = h => [1, 3, 5].map(i => { const c = parseInt(h.slice(i, i + 2), 16) / 255; return c <= .04045 ? c / 12.92 : Math.pow((c + .055) / 1.055, 2.4); });
const k3 = (c, k) => c.map(x => x * k);
const ALB = {
  tread: [[.135, .136, .140], .8], riser: [[.092, .094, .098], .85], fascia: [k3(lin('#aeaebc'), .84), .55], navy: [k3(lin('#141b3a'), .8), .75], wall: [k3(lin('#23262f'), .8), .9], dark: [[.012, .012, .014], .9], black: [[.02, .02, .022], .6], steel: [[.40, .40, .39], .2], truss: [k3(lin('#8b8e97'), .8), .55], deck: [k3(lin('#5a5d64'), .8), .8],
  nosing: [k3(lin('#c3a32c'), .82), .7], step: [[0, 0, 0], .5], ribbon: [[0, 0, 0], .4], suite: [k3(lin('#8d8781'), .8), .7], warm: [[0, 0, 0], 1], warm2: [[0, 0, 0], 1], conc: [[0, 0, 0], 1], exit: [[0, 0, 0], 1], sign: [lin('#1d3f9a'), .5], white: [[0, 0, 0], 1], glass: [[0, 0, 0], .1], floor: [[.135, .137, .142], .5],
  paint: [k3(lin('#c3c1c4'), .84), .65], curtain: [k3(lin('#101a3c'), .8), .95], woodwall: [k3(lin('#5a4126'), .8), .7], white100: [k3(lin('#e6e4df'), .88), .55], tile: [k3(lin('#2d2627'), .8), .45], rail: [k3(lin('#c9c9cd'), .9), .5], lamp: [[0, 0, 0], 1], panel: [k3(lin('#1b2563'), .9), .5],
  st_cloth_black: [[.0105, .0102, .0100], .95], st_ctruss: [[.33, .33, .35], .5], st_court: [[1, 1, 1], .3], st_tiles: [[.048, .040, .041], .4], st_shell: [[.014, .014, .016], .55], st_pad: [[.018, .032, .26], .42], st_corner: [[.008, .016, .13], .4], st_seatpale: [[.42, .47, .60], .5], st_seatblue: [[.020, .036, .16], .5], st_belt: [[.02, .035, .22], .6], st_white: [[.78, .78, .76], .5], st_ring: [[.75, .14, .02], .4], st_clockled: [[0, 0, 0], 1], st_endpanel: [[0, 0, 0], 1], st_ball: [[.50, .15, .035], .65], st_cloth: [[.7, .7, .68], .9],
  st_board: [[.5, .5, .5], .42], st_pale: [[.46, .465, .47], .48], st_accent: [[0, 0, 0], .5], st_bar: [[.055, .055, .058], .4], st_stone: [[.018, .019, .019], .4],
  st_marble: [[.5, .5, .5], .16], st_brass: [[.62, .40, .16], .30], st_greenmetal: [[.012, .040, .030], .34], st_velvet: [[.016, .026, .040], .95],
  st_speaker: [[.012, .012, .013], .7], st_rig: [[.022, .022, .025], .5], st_barricade: [[.09, .09, .095], .5], st_booth: [[.03, .03, .032], .7], st_desk: [[0, 0, 0], .6], st_drape: [[.006, .006, .007], 1], st_crew: [[.012, .011, .01], 1], st_deck: [[.010, .010, .012], .25], st_strip: [[0, 0, 0], .5], st_halo: [[0, 0, 0], .5], st_truss: [[.045, .045, .05], .4], st_led_floor: [[.006, .006, .007], .28], st_metal: [[.02, .02, .022], .4],
};
// light levels per view; a = work-light bake, s = show bake (each on its own exposure)
const TOP = { bowl: 1, seat: 1 };   // brings the bowl seen from above to the brightness of the path-traced plate
const LOOK = {   // sat and lift: the same last step the plates get; crisp: colour before the film look
  aerial: { a: 1, s: 0, exp: 1.36, wall: 3.6, floor: 2.4, beam: .12, stick: 3.2, strip: 5, halo: 2.2, lens: 50, ribbon: 1.1, flat: 1, glow: .08, veil: .025, vig: 0, key: 0, crowd: 0, others: 0, near: 5, rise: 0, sat: 1.18, lift: .014, crisp: 1, step: .66, dots: 0, bulb: 4, accent: 4, fog: 0, su: 0, dim: 0 },
  section: { a: .33, s: .8, exp: .68, wall: 2.8, floor: 1.3, beam: .10, stick: 2.6, strip: 6, halo: 5, lens: 90, ribbon: .8, flat: 1, glow: .05, veil: .015, vig: .12, key: 1, crowd: 0, others: 1, near: 7, rise: 0, sat: 1.06, lift: .005, crisp: 1, step: 2.2, dots: 0, bulb: 4, accent: 4, fog: 0, su: 0, dim: 0 },
  seat: { a: 0, s: 1, exp: .75, wall: 2.8, floor: 1.3, beam: .15, stick: 5.5, strip: 6, halo: 7, lens: 110, ribbon: 1.6, flat: 0, glow: .11, veil: .03, vig: .12, key: 0, crowd: 1, others: 1, near: 0, rise: 1, sat: 1, lift: 0, crisp: 1, step: 2.2, dots: 0, bulb: 4, accent: 4, fog: 0, su: 0, dim: 0 },
  stand: { a: .25, s: .9, exp: .8, wall: 2.8, floor: 1.3, beam: .08, stick: 4, strip: 6, halo: 5, lens: 90, ribbon: 1.2, flat: .5, glow: .07, veil: .02, vig: .12, key: 0, crowd: 0, others: 1, near: 6, rise: 0, sat: 1.03, lift: 0, crisp: 1, step: 2.2, dots: 0, bulb: 4, accent: 4, fog: 0, su: 0, dim: 0 },
};
const Q = [   // quality steps, best first
  { dpr: 2, msaa: 4, n0: 13, n1: 30, p0: 15, p1: 34, crowd: 1, shadow: 2048, beams: 1 },
  { dpr: 1.5, msaa: 4, n0: 9, n1: 24, p0: 11, p1: 26, crowd: 1, shadow: 2048, beams: 1 },
  { dpr: 1.15, msaa: 2, n0: 7, n1: 18, p0: 8, p1: 19, crowd: .85, shadow: 1536, beams: 1 },
  { dpr: 1, msaa: 0, n0: 5, n1: 13, p0: 6, p1: 13, crowd: .6, shadow: 1024, beams: 1 },
  { dpr: .72, msaa: 0, n0: 4, n1: 10, p0: 5, p1: 10, crowd: .5, shadow: 1024, beams: 1 },
];
const pad4 = (a, n, C, fill) => { const o = new C(n * 4); for (let i = 0; i < n; i++) { o[i * 4] = a[i * 3]; o[i * 4 + 1] = a[i * 3 + 1]; o[i * 4 + 2] = a[i * 3 + 2]; o[i * 4 + 3] = fill ? fill[i] : 0; } return o; };
const rnd = seed => () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

export async function createWorld({ canvas, base = '', show = 'afterlight', reduced = false, quality = null, onProgress = () => {}, onSeatHover = () => {}, onSeatTap = () => {}, onSectionTap = () => {}, onSectionHover = () => {}, onView = null, suites = [], onSuiteHover = () => {}, onSuiteTap = () => {}, free: free_ = () => null }) {
  const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, depth: false, stencil: false, powerPreference: 'high-performance' });
  if (!gl) throw new Error('WebGL2 is not available');
  const hdr = !!(gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'));
  if (!hdr) throw new Error('This device cannot draw the 3D arena');
  const W = base + 'world/', touch = matchMedia('(pointer:coarse)').matches;
  let got = 0; const TOTAL = 3.1e6, bytes = n => { got += n; onProgress(Math.min(.92, got / TOTAL)); };
  const bitmap = async u => { const im = new Image(); im.decoding = 'async'; im.src = W + u + V; await im.decode(); bytes(9e4); return im; };
  const r = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false });
  r.autoClear = false; r.info.autoReset = false; r.outputColorSpace = THREE.LinearSRGBColorSpace; r.toneMapping = THREE.NoToneMapping;
  const aniso = Math.min(8, r.capabilities.getMaxAnisotropy());
  const tex = (im, o = {}) => { const t = new THREE.Texture(im); t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; Object.assign(t, o); t.needsUpdate = true; return t; };
  const mkShow = async name => {
    const [d, wall, floor] = await Promise.all([loadPack(W + name + '.bin' + V, bytes), bitmap(name + '-wall.webp'), bitmap(name + '-floor.webp')]);
    return { d, wall: tex(wall, { colorSpace: THREE.SRGBColorSpace, anisotropy: aniso }), floor: tex(floor, { colorSpace: THREE.SRGBColorSpace, anisotropy: aniso }) };
  };
  const packs = {}; const needShow = n => packs[n] ||= mkShow(n).catch(e => { delete packs[n]; throw e; });
  const [core, detail, film, first] = await Promise.all([loadPack(W + 'core.bin' + V, bytes), bitmap('detail.webp'), bitmap('film.png'), needShow(show)]);
  if (gl.isContextLost()) throw new Error('The 3D view was lost');

  // ---------------------------------------------------------------- shared values
  const v3 = (a = 0, b = 0, c = 0) => new THREE.Vector3(a, b, c), U = {
    uVP: { value: new THREE.Matrix4() }, uCam: { value: v3() }, uTime: { value: 0 }, uW: { value: new THREE.Vector4(1, 0, 0, 0) }, uNear: { value: 0 }, uDetail: { value: tex(detail, { wrapS: THREE.RepeatWrapping, wrapT: THREE.RepeatWrapping, anisotropy: aniso, premultiplyAlpha: false }) },
    uKeyP: { value: v3() }, uKeyD: { value: v3() }, uKeyC: { value: v3(1, .95, .9) }, uRimP: { value: v3() }, uRimC: { value: v3() }, uKeyOn: { value: 0 }, uSVP: { value: new THREE.Matrix4() }, uShadow: { value: null }, uSoft: { value: 3 },
    uColA: { value: v3() }, uColB: { value: v3() }, uColK: { value: v3() }, uWall: { value: null }, uWallBox: { value: new THREE.Vector4() }, uWallE: { value: 3 }, uShowKind: { value: 0 },
    uAlb: { value: [] }, uEmi: { value: [] }, uPool: { value: 0 }, uAisle: { value: 0 }, uRise: { value: 0 }, uFade: { value: 1 }, uAmp: { value: 1 }, uFloor: { value: null }, uFloorE: { value: 1 }, uCab: { value: new THREE.Vector2() },
    uPlace: { value: null }, uLight0: { value: null }, uLight1: { value: null }, uState: { value: null }, uPeople: { value: null }, uCrowd: { value: 0 }, uClearR: { value: 12.5 }, uClear: { value: v3(0, 0, -99) }, uSway: { value: reduced ? 0 : 1 }, uGone: { value: new THREE.Vector4(99, 99, 99, 99) },
    uMine: { value: v3(...MINE) }, uRib: { value: new THREE.Vector4() }, uAud: { value: .5 }, uShade: { value: 0 }, uSit: { value: 0 }, uStand: { value: 0 }, uNV: { value: 20 }, uLampR: { value: .118 }, uTint: { value: 1 }, uFocal: { value: 1000 }, uMaxPt: { value: gl.getParameter(gl.ALIASED_POINT_SIZE_RANGE)[1] }, uStickE: { value: 2.6 }, uStickA: { value: v3() }, uStick: { value: v3() }, uLampE: { value: 110 }, uBeam: { value: .15 },
    uRing: { value: [0, 1, 2, 3].map(() => new THREE.Vector4()) }, uBall: { value: new THREE.Vector4(0, 0, 0, 1) }, uHaloC: { value: v3() }, uDots: { value: 0 }, uFog: { value: 0 }, uSpotP: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uSpotD: { value: Array.from({ length: 16 }, () => new THREE.Vector4()) }, uSpotE: { value: 0 }, uBulbC: { value: v3() },
    uCardC: { value: null }, uCardN: { value: null },
    uCutA: { value: new THREE.Vector4() }, uCutB: { value: new THREE.Vector4() }, uFree: { value: 0 }, uKeyTop: { value: 99 }, uBand: { value: 0 }, uPlate: { value: 0 }, uSuE: { value: 1 }, uPlates: { value: null }, uRoom: { value: new THREE.Vector4(1, 1, 0, 0) }, uRoomL: { value: 1 }, uHall: { value: v3() },
  };
  /* the last ones came after core.bin was made */ const MATS = [...new Set([...core.meta.mats, 'st_marble', 'st_brass', 'st_greenmetal', 'st_velvet', 'st_board', 'st_pale', 'st_accent', 'st_bar', 'st_stone'])]; for (const m of MATS) { const [c, g] = ALB[m]; U.uAlb.value.push(new THREE.Vector4(...c, g)); U.uEmi.value.push(new THREE.Vector4(0, 0, 0, 0)); }
  while (U.uAlb.value.length < 68) { U.uAlb.value.push(new THREE.Vector4()); U.uEmi.value.push(new THREE.Vector4()); }
  const mat = (vs, fs, own = {}, o = {}) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: vs, fragmentShader: fs, uniforms: { ...U, ...own }, ...o });
  const scene = new THREE.Scene(); scene.matrixWorldAutoUpdate = false; const cam0 = new THREE.Camera();
  const attr = (a, n, norm = false) => new THREE.BufferAttribute(a, n, norm), u = value => ({ value });
  const ball = new THREE.Sphere(new THREE.Vector3(), 90), put = (g, m, order = 0, parent = scene) => { g.boundingSphere = ball; const o = new THREE.Mesh(g, m); o.frustumCulled = false; o.matrixAutoUpdate = false; o.renderOrder = order; parent.add(o); return o; };

  // ---------------------------------------------------------------- the bowl, in sixteen directions so only what is in view is drawn
  const chunks = [];
  function solid(P, N, M, F, ch, parent, stage, defines = {}) {
    const n = P.length / 3, pos = attr(pad4(P, n, Int16Array), 4, true), nor = attr(pad4(N, n, Int8Array), 4, true), idx = attr(F, 1), ls = u(new THREE.Vector2(1, 1)), A = { aA: null, aB: null };
    const light = (a, b, sa, sb) => { A.aA = attr(pad4(a, n, Uint8Array, M), 4, true); A.aB = attr(pad4(b, n, Uint8Array), 4, true); ls.value.set(sa, sb); for (const c of list) { c.o.geometry.setAttribute('aA', A.aA); c.o.geometry.setAttribute('aB', A.aB); } };
    const byClass = {}, list = [];
    for (const [cls, start, count, x, y, z, rad] of ch) {
      const g = new THREE.BufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setIndex(idx); g.setDrawRange(start, count);
      const part = stage ? 5 : cls, m = byClass[cls] ||= mat(G.staticVS, cls === 3 && !stage ? G.glassFS : G.staticFS, { uPart: u(part), uLS: ls, uFade: u(1) }, cls === 3 && !stage ? { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor } : { side: THREE.DoubleSide, defines });
      const o = put(g, m, cls === 3 && !stage ? 20 : 0, parent); list.push({ o, cls, c: [x, y, z], rad, stage });
    }
    chunks.push(...list); return { light, byClass, list };
  }
  const bowl = solid(core.bP, core.bN, core.bM, core.bF, core.meta.bch, scene, false);

  // ---------------------------------------------------------------- seats
  const PI1 = 10000, PH_ = 64, place = new Float32Array(256 * PH_ * 4), seats = [], SEC = {}, NS = core.suite.length / 4, NN = NSEAT + NS;
  const rec = (src, i, o) => { place[o * 4] = src[i * 4] / 32767 * 60; place[o * 4 + 1] = src[i * 4 + 1] / 32767 * 60; place[o * 4 + 2] = src[i * 4 + 2] / 32767 * 60; place[o * 4 + 3] = src[i * 4 + 3] / PI1; };
  for (let i = 0; i < NSEAT; i++) rec(core.seat, i, i); for (let i = 0; i < NS; i++) { rec(core.suite, i, NSEAT + i); place[(NSEAT + i) * 4 + 3] += 100; }   // a turn of +100 per kind of seat: red, blue in the suites, dark and pale in the floor stands
  const addSecs = (secs, at0, out) => { for (const [name, a0, count, R] of secs) {
    const rows = R.map(([row, a, n]) => [row, a + at0, n]), S = SEC[name] = { name, start: a0 + at0, count, rows, list: [] };
    for (const [row, a, n] of rows) for (let k = 0; k < n; k++) { const i = a + k, s = { i, sec: name, row, n: k + 1, x: place[i * 4], y: place[i * 4 + 1], z: place[i * 4 + 2], yaw: place[i * 4 + 3] % 100, ring: name[0], k: row.charCodeAt(0) - 65 }; out.push(s); S.list.push(s); }
  } };
  addSecs(core.meta.secs, 0, seats);
  // the floor stands of the game, 101 to 122: they come with its file and stand behind the seats of the suites in every list. `said`: states that came while they were not there
  let extra = []; const said = {};
  const dataTex = (a, w, h, type, fmt = THREE.RGBAFormat) => { const t = new THREE.DataTexture(a, w, h, fmt, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };
  U.uPlace.value = dataTex(place, 256, PH_, THREE.FloatType);
  const st = new Uint8Array(256 * PH_ * 4).fill(0), NI = 256 * PH_, stF = new Float32Array(NI * 4), stT = new Float32Array(NI * 4); U.uState.value = dataTex(st, 256, PH_, THREE.UnsignedByteType);
  const firstSeat = new Uint8Array(NI); for (const s of seats) firstSeat[s.i] = s.n === 1 ? 1 : 0;
  for (let i = 0; i < NS; i++) { st[(NSEAT + i) * 4] = 255; stF[(NSEAT + i) * 4] = stT[(NSEAT + i) * 4] = 1; }
  const kindOf = new Uint8Array(NI), shut = new Uint8Array(NI), sat = new Uint8Array(NI), chair = new Uint8Array(NI); let NALL = NSEAT + NS;   // kindOf: 0 free, 1 taken, 2 mine; shut: under the cloth; sat: somebody sits there; chair: does not fold
  const inst = (g, cap) => { const a = new THREE.InstancedBufferAttribute(new Float32Array(cap), 1); a.setUsage(THREE.DynamicDrawUsage); g.setAttribute('sid', a); g.instanceCount = 0; return a; };
  const seatLod = [0, 1, 2].map(l => {
    const n = core[`s${l}P`].length / 3, g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', attr(pad4(core[`s${l}P`], n, Int16Array), 4, true)); g.setAttribute('normal', attr(pad4(core[`s${l}N`], n, Int8Array), 4, true));
    g.setAttribute('aM', attr(Float32Array.from(core[`s${l}M`]), 1)); g.setAttribute('aO', attr(core[`s${l}A`] || new Uint8Array(n * 2).fill(190), 2, true)); g.setIndex(attr(core[`s${l}F`], 1));
    const ids = inst(g, l === 0 ? 900 : 256 * PH_), o = put(g, null, 1); return { g, ids, o, cap: ids.array.length };
  });
  const seatLS = u(new THREE.Vector2(1, 1)), seatMat = mat(G.seatVS, G.seatFS, { uLS: seatLS }, { side: THREE.DoubleSide }); seatLod.forEach(l => l.o.material = seatMat);

  // ---------------------------------------------------------------- people: meshes near, cards far, drawn from the same figures. Concerts share one set (standing), the game brings its own (seated)
  const PMAX = 256 * 52, ppl = new Float32Array(256 * 104 * 4), pV = new Uint8Array(PMAX), pK = new Uint8Array(PMAX), pX = new Float32Array(PMAX * 3); let NP = 0, NPS = 0, NP0 = 0, body = null;
  const addPerson = (x, y, z, yaw, sx, sz, v, kind, li, ph, floor) => { if (NP >= PMAX) return; const i = NP++, a = (i >> 7) * 256 * 4 + (i & 127) * 8; ppl.set([x, y, z, yaw, floor === -1 ? -sx : sx + floor, sz, li, ph], a); pV[i] = v; pK[i] = kind; pX.set([x, y, z], i * 3); };
  U.uPeople.value = dataTex(ppl, 256, 104, THREE.FloatType);
  const bodyMat = mat(G.bodyVS, G.bodyFS, { uLS: seatLS });
  function figures(d, seated) {
    const names = d.meta.people, NV = names.length, find = t => names.map((n, i) => n.startsWith(t) ? i : -1).filter(i => i >= 0), F = { seated, NV, UPV: find('fan_up'), PH: find('fan_phone'), names, meta: d.meta, arms: names.map(n => /^fan_(up|both|phone)/.test(n)) };
    F.body = [0, 1].map(l => {
      const n = d[`h${l}P`].length / 3, pos = attr(pad4(d[`h${l}P`], n, Int16Array), 4, true), nor = attr(pad4(d[`h${l}N`], n, Int8Array), 4, true), col = attr(pad4(d[`h${l}C`], n, Uint8Array), 4, true), idx = attr(d[`h${l}F`], 1), SF = d.meta[`h${l}SF`];
      return Array.from({ length: NV }, (_, v) => { const g = new THREE.InstancedBufferGeometry(); g.setAttribute('position', pos); g.setAttribute('normal', nor); g.setAttribute('aC', col); g.setIndex(idx); g.setDrawRange(SF[v] * 3, (SF[v + 1] - SF[v]) * 3); const ids = inst(g, l ? 420 : 90); return { g, ids, n: 0, cap: ids.array.length, o: put(g, bodyMat, 2) }; });
    });
    if (seated) { const w = { sit: 3.2, lean: 2.6, clap: 1.7, talk: 1.8, sitphone: 1, cheer: .28, fold: .12 }; let t = 0; F.cum = names.map(n => { const [k, p] = n.split('_'); return t += k === 'fan' ? w[p] : 0; }).map(x => x / t); F.up = names.map(n => /fan_(cheer|fold)/.test(n)); }
    makeCards(F); F.hide = () => F.body.flat().forEach(b => { b.o.visible = false; }); allFigures.push(F); return F;
  }
  const quad = new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]);
  const cardG = new THREE.InstancedBufferGeometry(); cardG.setAttribute('position', attr(quad, 3)); cardG.setIndex([0, 1, 2, 0, 2, 3]); const cardId = inst(cardG, PMAX), cardVA = new THREE.InstancedBufferAttribute(new Float32Array(PMAX), 1); cardVA.setUsage(THREE.DynamicDrawUsage); cardG.setAttribute('aV', cardVA);
  const cards = put(cardG, mat(G.cardVS, G.cardFS, { uLS: seatLS }, { side: THREE.DoubleSide }), 3);
  const stG = new THREE.BufferGeometry(), stId = new THREE.BufferAttribute(new Float32Array(PMAX), 1), stK = new THREE.BufferAttribute(new Float32Array(PMAX), 1); stId.setUsage(THREE.DynamicDrawUsage); stK.setUsage(THREE.DynamicDrawUsage); stG.setAttribute('position', stId); stG.setAttribute('sid', stId); stG.setAttribute('aKind', stK);
  const sticks = new THREE.Points(stG, mat(G.stickVS, G.stickFS, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false })); sticks.frustumCulled = false; stG.boundingSphere = ball; sticks.renderOrder = 12; scene.add(sticks);
  function makeCards(F) { // the card sheet: every figure x 8 directions x 2 heights
    const big = F.NV > 24 ? .8 : 1, cw = Math.round((touch ? 48 : 64) * big), chh = Math.round((touch ? 88 : 116) * big), NV = F.NV, SF = F.meta.h0SF, W_ = cw * NV, H_ = chh * 16, sc = new THREE.Scene(), g = new THREE.BufferGeometry(), src = F.body[0][0].g, m = new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.sheetVS, fragmentShader: G.sheetFS, uniforms: { uAz: u(0), uEl: u(0), uCell: u(new THREE.Vector4()), uPass: u(0) }, side: THREE.DoubleSide });
    for (const k of ['position', 'normal', 'aC']) g.setAttribute(k, src.getAttribute(k)); g.setIndex(src.index); const o = new THREE.Mesh(g, m); o.frustumCulled = false; sc.add(o); r.setClearColor(0, 0); F.rt?.forEach(t => t.dispose());
    F.rt = [0, 1].map(pass => { const t = new THREE.WebGLRenderTarget(W_, H_, { depthBuffer: true, generateMipmaps: false, minFilter: THREE.LinearFilter, samples: 4 }); r.setRenderTarget(t); r.clear(true, true, true); m.uniforms.uPass.value = pass;
      for (let v = 0; v < NV; v++) for (let c = 0; c < 8; c++) for (let e = 0; e < 2; e++) { g.setDrawRange(SF[v] * 3, (SF[v + 1] - SF[v]) * 3); m.uniforms.uAz.value = c * Math.PI / 4; m.uniforms.uEl.value = e ? .87 : .17; m.uniforms.uCell.value.set((v + .5) / NV * 2 - 1, (c + 8 * e + .5) / 8 - 1, .97 / NV, .0625 * .97); r.render(sc, cam0); }
      t.texture.generateMipmaps = true; t.texture.minFilter = THREE.LinearMipmapLinearFilter; t.texture.needsUpdate = false; r.setRenderTarget(null); const id = r.properties.get(t.texture).__webglTexture; gl.bindTexture(gl.TEXTURE_2D, id); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAX_LEVEL, 3); gl.generateMipmap(gl.TEXTURE_2D); r.resetState(); return t; });
    r.setClearColor(0, 1); m.dispose();
  }
  const useCards = F => { U.uCardC.value = F.rt[0].texture; U.uCardN.value = F.rt[1].texture; U.uNV.value = F.NV; };
  let concertPeople = null; const allFigures = [];

  // ---------------------------------------------------------------- what changes with the show
  const LS = { a: null, b: null }; let SH = null, showName = null; const built = {};
  function buildShow(name, k) {
    const d = k.d, g = new THREE.Group(); g.matrixAutoUpdate = false; g.visible = false; scene.add(g); const game = !!d.s100, b = { g, k, meta: d.meta, floorN: d.fl.length / 5, extraN: game ? d.s100.length / 4 : 0, closed: new Set(d.meta.closed) };
    b.people = game ? figures(d, true) : concertPeople ||= figures(core, false);
    b.stands = Object.fromEntries((d.meta.pens || []).map((p, i) => ['V' + (i + 1), standArea(p)]));
    const ls = d.meta.ls; b.stage = solid(d.P, d.N, d.M, d.F, d.meta.ch, g, true, d.meta.spot ? { WET: 1 } : {}); b.stage.light(d.aerial_stage, d.seat_stage, ls.aerial_stage, ls.seat_stage);
    const wg = new THREE.BufferGeometry(); wg.setAttribute('position', attr(d.wP, 3, true)); wg.setAttribute('uv', attr(d.wU, 2, true)); wg.setIndex(attr(d.wF, 1)); put(wg, mat(G.wallVS, G.wallFS, {}, SHOWS[name].kind === 4 ? { side: THREE.DoubleSide } : {}), 0, g);
    // performers use the static shader's sister with colour per vertex
    const pn = d.pP.length / 3, pg = new THREE.BufferGeometry(); pg.setAttribute('position', attr(pad4(d.pP, pn, Int16Array), 4, true)); pg.setAttribute('normal', attr(pad4(d.pN, pn, Int8Array), 4, true)); pg.setAttribute('aC', attr(pad4(d.pC, pn, Uint8Array), 4, true)); pg.setAttribute('aA', attr(pad4(d.aerial_perf, pn, Uint8Array, d.pI), 4, true)); pg.setAttribute('aB', attr(pad4(d.seat_perf, pn, Uint8Array), 4, true)); pg.setIndex(attr(d.pF, 1));
    put(pg, mat(G.perfVS, G.perfFS, { uLS: u(new THREE.Vector2(ls.aerial_perf, ls.seat_perf)) }), 0, g);
    if (d.gP) { const n = d.gP.length / 3, fg = new THREE.InstancedBufferGeometry(); fg.setAttribute('position', attr(d.gP, 3, true)); fg.setAttribute('aF', attr(d.gA, 1, true)); fg.setAttribute('aA', attr(pad4(d.aerial_fog, n, Uint8Array), 4, true)); fg.setAttribute('aB', attr(pad4(d.seat_fog, n, Uint8Array), 4, true)); fg.setIndex(attr(d.gF, 1)); fg.instanceCount = 3;      // low fog
      put(fg, mat(G.fogVS, G.fogFS, { uLS: u(new THREE.Vector2(ls.aerial_fog, ls.seat_fog)) }, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 9, g); }
    const lam = (arr, w) => { const q = new Float32Array(arr.length * 4), e = new Float32Array(arr.length * 4); arr.forEach((a, i) => { q.set([a[0], a[1], a[2], w ? a[6] / 26 : 1], i * 4); e.set([a[3], a[4], a[5], a[w ? 7 : 6]], i * 4); }); return [q, e]; };
    const [lp, ld] = lam(d.meta.lens, 0), lg = new THREE.BufferGeometry(); lg.setAttribute('position', attr(lp, 4)); lg.setAttribute('aP', attr(lp, 4)); lg.setAttribute('aD', attr(ld, 4)); lg.setDrawRange(0, d.meta.lens.length);
    const lamps = new THREE.Points(lg, mat(G.lampVS, G.stickFS, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false })); lamps.frustumCulled = false; lg.boundingSphere = ball; lamps.renderOrder = 11; g.add(lamps); b.lamps = lamps;
    const rear = a => a[2] < 3 && a[1] > 26, BM = [...d.meta.beam.filter(a => !rear(a)), ...d.meta.beam.filter(rear)]; b.front = BM.findIndex(rear); if (b.front < 0) b.front = BM.length; b.all = BM.length; // upward lamps behind the screen come last, seats behind the stage do without them
    const [bp, bd] = lam(BM, 1), bg = new THREE.InstancedBufferGeometry(), nS = 20, nL = 9, cp = [], ci = []; for (let j = 0; j <= nL; j++) for (let i = 0; i <= nS; i++) { const a = i / nS * Math.PI * 2; cp.push(Math.cos(a), Math.sin(a), Math.pow(j / nL, 1.8)); } for (let j = 0; j < nL; j++) for (let i = 0; i < nS; i++) { const a = j * (nS + 1) + i; ci.push(a, a + 1, a + nS + 2, a, a + nS + 2, a + nS + 1); }
    bg.setAttribute('position', attr(new Float32Array(cp), 3)); bg.setIndex(ci); bg.setAttribute('aP', new THREE.InstancedBufferAttribute(bp, 4)); bg.setAttribute('aD', new THREE.InstancedBufferAttribute(bd, 4)); bg.instanceCount = d.meta.beam.length; if (!BM.length) { b.all = b.front = 0; }
    b.beams = put(bg, mat(G.beamVS, G.beamFS, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, depthWrite: false, side: THREE.DoubleSide }), 14, g); b.beams.visible = BM.length > 0;
    if (d.meta.bulb) { const L = new Float32Array(d.meta.bulb.flat()), lg2 = new THREE.BufferGeometry(); lg2.setAttribute('position', attr(L, 4)); lg2.setAttribute('aP', attr(L, 4)); lg2.setDrawRange(0, d.meta.bulb.length); lg2.boundingSphere = ball;
      const o = new THREE.Points(lg2, mat(G.bulbVS, G.stickFS, {}, { transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, depthWrite: false })); o.frustumCulled = false; o.renderOrder = 10; g.add(o); }
    if (d.meta.ball) { put(mirrors(d.meta.ball), mat(G.mirrorVS, G.mirrorFS), 0, g); b.ball = d.meta.ball[0]; }
    // light for seats, boxes and floor, brought to one scale
    b.lt = ['aerial', 'seat'].map(s => { const tags = [['seat', 0, NSEAT], ['suite', NSEAT, NS], ['floor', NSEAT + NS + b.extraN, b.floorN], ...(game ? [['s100', NSEAT + NS, b.extraN]] : [])], M = Math.max(...tags.flatMap(([t]) => ['f', 'u', 'r'].map(c => ls[`${s}_${t}_${c}`]))), h = Math.ceil((NSEAT + NS + b.extraN + b.floorN) / 340), o = new Uint8Array(1020 * h * 4);
      for (const [t, at, n] of tags) ['f', 'u', 'r'].forEach((c, j) => { const a = d[`${s}_${t}_${c}`], q = Math.pow(ls[`${s}_${t}_${c}`] / M, .4); for (let i = 0; i < n; i++) { const w = (Math.floor((at + i) / 340) * 1020 + ((at + i) % 340) * 3 + j) * 4; for (let e = 0; e < 3; e++) o[w + e] = Math.round(a[i * 3 + e] * q); } });
      return { t: dataTex(o, 1020, h, THREE.UnsignedByteType), M }; });
    return b;
  }
  // mirror balls: rows of small flat glasses, each a touch out of line, over a dark core
  function mirrors(list) {
    const P = [], N = [], A = [], X = [], I = [], R = rnd(3); let n = 0;
    const add = (q, nn, b, g, h, sp) => { for (const p of q) { P.push(...p); N.push(...nn); A.push(...b); X.push(g, h, sp); } I.push(n, n + 1, n + 2, n, n + 2, n + 3); n += 4; }, on3 = (a, t) => [Math.cos(a) * Math.cos(t), Math.sin(a) * Math.cos(t), Math.sin(t)];
    list.forEach((b, bi) => { const r = b[3], tile = bi ? .09 : .17, m = Math.max(10, Math.round(Math.PI * r / tile)), d = Math.PI / m, sp = bi ? 1.7 + .2 * bi : 1;
      for (let i = 0; i < m; i++) { const t0 = -Math.PI / 2 + i * d, k = Math.max(4, Math.round(2 * Math.PI * r * Math.cos(t0 + d / 2) / tile)), da = 2 * Math.PI / k; for (let j = 0; j < k; j++) { const a = j * da + i * .37, e = .045, w = on3(a + da / 2, t0 + d / 2).map(v => v + (R() + R() + R() - 1.5) * .045), l = Math.hypot(...w);
        add([[e, e], [1 - e, e], [1 - e, 1 - e], [e, 1 - e]].map(([x, y]) => on3(a + x * da, t0 + y * d)), w.map(v => v / l), b, 1, R(), sp); } }
      for (let i = 0; i < 10; i++) for (let j = 0; j < 20; j++) add([[0, 0], [1, 0], [1, 1], [0, 1]].map(([x, y]) => on3((j + x) * Math.PI / 10, -Math.PI / 2 + (i + y) * Math.PI / 10).map(v => v * .972)), [0, 0, 1], b, -1, 0, sp); });
    const g = new THREE.BufferGeometry(); g.setAttribute('position', attr(new Float32Array(P), 3)); g.setAttribute('normal', attr(new Float32Array(N), 3)); g.setAttribute('aP', attr(new Float32Array(A), 4)); g.setAttribute('aG', attr(new Float32Array(X), 3)); g.setIndex(attr(new Uint32Array(I), 1)); return g;
  }
  function useShow(name, b) {
    if (SH) { SH.g.visible = false; SH.people.hide(); } SH = b; body = b.people.body; useCards(b.people); showName = name; b.g.visible = true; const S = SHOWS[name], d = b.k.d, ls = d.meta.ls;
    bowl.light(d.aerial_bowl, d.seat_bowl, ls.aerial_bowl * TOP.bowl, ls.seat_bowl); U.uLight0.value = b.lt[0].t; U.uLight1.value = b.lt[1].t; seatLS.value.set(b.lt[0].M * TOP.seat, b.lt[1].M);
    (d.meta.spot || []).forEach((p, i) => { U.uSpotP.value[i].set(p[0], p[1], p[2], p[6]); U.uSpotD.value[i].set(p[3], p[4], p[5], p[7]); }); U.uWall.value = b.k.wall; U.uFloor.value = b.k.floor; U.uWallBox.value.set(...S.box); U.uShowKind.value = S.kind; U.uCab.value.set(...S.cab); if (S.rings) { S.rings.forEach((q, i) => U.uRing.value[i].set(...q)); U.uBall.value.set(...b.ball); } U.uColA.value.set(...S.A); U.uColB.value.set(...S.B); U.uColK.value.set(...S.K); U.uRib.value.set(...(S.flat || FLAT), 1); U.uAud.value = S.aud; U.uSit.value = b.people.seated ? 1 : 0; U.uSway.value = reduced ? 0 : S.still ?? 1; U.uLampR.value = S.kind === 2 ? .28 : .118; U.uStickA.value.set(...(S.air || [0, 0, 0])); U.uStick.value.set(...S.stick); U.uRimC.value.set(...k3(S.A, .16));
    for (const n in SEC) if (SEC[n].start >= NN) delete SEC[n]; extra = [];
    for (const n in SEC) shut.fill(b.closed.has(n) ? 1 : 0, SEC[n].start, SEC[n].start + SEC[n].count);
    NALL = NSEAT + NS + b.extraN; for (let i = 0; i < b.extraN; i++) { const o = NSEAT + NS + i, k = d.s100k[i]; rec(d.s100, i, o); chair[o] = (k & 7) === 3 ? 1 : 0; }
    if (b.extraN) { addSecs(d.meta.secs, NN, extra); for (const s of extra) { const o = s.i * 4; place[o + 3] += (chair[s.i] ? 3 : 2) * 100; firstSeat[s.i] = s.n === 1 ? 1 : 0; stF.fill(0, o, o + 4); stF[o] = stT[o] = 1 - chair[s.i]; } for (const n in said) if (SEC[n]) { SEC[n].list.forEach(s => mark(s, said[n])); delete said[n]; } U.uPlace.value.needsUpdate = true; settling = true; }
    NP = 0; sat.fill(0); const F = b.people, R = rnd(5), g = () => { let s = 0; for (let i = 0; i < 6; i++) s += R(); return (s - 3) / .707; }, full = {}; let li0 = NSEAT + NS + b.extraN;
    for (const s of seats) { const fx = -Math.sin(s.yaw), fy = Math.cos(s.yaw);
      if (shut[s.i]) continue;
      if (F.seated) { if (R() > (full[s.sec] ||= Math.min(.97, .95 * (.9 + .18 * R())))) continue; const p = R(), v = F.cum.findIndex(c => p <= c), up = F.up[v] ? .25 : 0, h = .975 + .04 * g(); sat[s.i] = up ? 0 : 1; addPerson(s.x + fx * up, s.y + fy * up, s.z, s.yaw + Math.PI + g() * .13, h, h, v, 0, s.i, R(), 0); continue; }
      if ((Math.abs(s.x) < 15 && s.y > 30) || R() > .74) continue; const up = R() < .35, v = up ? F.UPV[Math.floor(R() * F.UPV.length)] : Math.floor(R() * F.NV), h = .94 + .045 * g();
      addPerson(s.x + fx * .24 + g() * .04, s.y + fy * .24 + g() * .04, s.z, s.yaw + Math.PI + g() * .2, h, h, v, F.UPV.includes(v) ? 1 : F.PH.includes(v) && R() < .6 ? 2 : 0, s.i, R(), 0);
    } NPS = NP;
    // in the floor stands the crowd of the stills sits seat by seat (fs); whoever works at the court is there in every view
    { const R = rnd(9), ph = Array.from({ length: b.floorN }, R); for (const own of d.fs ? [true, false] : [false]) { if (!own) NP0 = NP; for (let i = 0; i < b.floorN; i++) { const q = d.fs ? d.fs[i] : 0; if (!!q !== own) continue; if (own) sat[NN + q - 1] = F.up[d.fk[i]] ? 0 : 1; const f = d.fl.subarray(i * 5, i * 5 + 5), k = d.fk[i]; addPerson(f[0] / 32767 * 60, f[1] / 32767 * 60, d.fz ? d.fz[i] / 32767 * 60 : 0, f[2] / PI1, f[3] / PI1, f[4] / PI1, F.seated ? k : k & 31, F.seated ? 0 : k >> 5, li0 + i, ph[i], own ? 4 : -1); } } }
    U.uPeople.value.needsUpdate = true; lodDirty = shadowDirty = dirty = true; if (booted) aimStates();
  }
  let booted = false;

  // ---------------------------------------------------------------- Premier Suites: fields, number plates and glass in the colours of the sections, and one lounge that is loaded when a suite is opened
  const SUI = {}, WORDS = ['free', 'taken', 'mine', 'pending', 'resale', 'closed'], LETTER = { f: 0, t: 1, m: 2, p: 3, r: 4, c: 5 }; let suitesOn = false, layer = null, plates = null;
  for (const s of suites) SUI[s.id] = { ...s, k: 0, hot: 0, first: NSEAT + s.first, label: suiteAt(s, 0, 1.22, 14.9), at: suiteAt(s, 0, 0, 12), field: [[-1, 1.84], [1, 1.84], [1, .6], [-1, .6]].map(([a, y]) => suiteAt(s, a * (s.w / 2 - .18), y, 14.9)), front: [[-1, 11], [1, 11], [1, 12.95], [-1, 12.95]].map(([a, z]) => suiteAt(s, a * (s.w / 2 - .1), .7, z)) };
  const SL = Object.values(SUI); if (SL.length) {
    const g = new THREE.InstancedBufferGeometry(), P = [], I = [], n = SL.length, A = new Float32Array(n * 4); for (let k = 0; k < 3; k++) { for (const [x, y] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) P.push(x, y, k); I.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3); }
    SL.forEach((s, i) => A.set([s.x, s.y, ...s.f], i * 4)); g.setAttribute('position', attr(new Float32Array(P), 3)); g.setIndex(I); g.setAttribute('aP', new THREE.InstancedBufferAttribute(A, 4)); g.setAttribute('aN', new THREE.InstancedBufferAttribute(Float32Array.from(SL, (s, i) => i), 1)); const aS = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4); aS.setUsage(THREE.DynamicDrawUsage); g.setAttribute('aS', aS); g.instanceCount = n;
    layer = put(g, mat(G.suiteVS, G.suiteFS, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 22); layer.visible = false; layer.aS = aS;
  }
  function plate(i) { // number and sign of one suite; the sign says the same as the colour
    const c = plates, u_ = c.width / 6 / 288, g = c.getContext('2d'), s = SL[i], k = s.k, dark = k === 1 || k === 3, ink = k === 2 ? '#04121f' : dark ? '#c3c8d2' : '#fff', t = 'Suite ' + s.n; g.setTransform(u_, 0, 0, u_, (i % 6) * 288 * u_, Math.floor(i / 6) * 80 * u_);
    g.fillStyle = k === 2 ? '#8ccbff' : dark ? '#23252d' : '#b32c40'; g.fillRect(0, 0, 288, 80); g.font = '600 50px HG,"Host Grotesk",system-ui,sans-serif'; g.textBaseline = 'middle'; g.fillStyle = g.strokeStyle = ink; g.lineWidth = 5.5; g.lineCap = g.lineJoin = 'round'; const w = g.measureText(t).width, m = k ? 48 : 0, x = (288 - w - m) / 2, X = x + 17, L = (...p) => { g.moveTo(p[0], p[1]); for (let j = 2; j < p.length; j += 2) g.lineTo(p[j], p[j + 1]); }; g.fillText(t, x + m, 42);
    g.beginPath(); if (k === 1) L(X - 13, 53, X + 13, 27); else if (k === 2) L(X - 14, 41, X - 4, 52, X + 14, 29); else if (k === 3) { g.arc(X, 40, 16, 0, 7); L(X, 31, X, 41, X + 7, 45); } else if (k === 4) { L(X - 15, 33, X + 13, 33, X + 5, 25); L(X + 15, 47, X - 13, 47, X - 5, 55); } g.stroke();
  }
  function suiteLook(all) { if (!layer) return; const A = layer.aS; SL.forEach((s, i) => A.array.set([s.k, s.hot, roomOf === s && room ? 1 : 0, s.w], i * 4)); A.needsUpdate = true; if (!suitesOn) return;
    if (!plates) { plates = document.createElement('canvas'); const u_ = touch ? .6 : 1; plates.width = 1728 * u_; plates.height = 720 * u_; U.uPlates.value = tex(plates, { colorSpace: THREE.NoColorSpace, flipY: false, anisotropy: aniso }); all = true; document.fonts?.load('600 50px HG').then(f => { if (f.length) { suiteLook(true); wake(); } }).catch(() => {}); }
    if (all) { SL.forEach((s, i) => plate(i)); U.uPlates.value.needsUpdate = true; } dirty = true; }
  // the lounge: wide or narrow room, stretched a little to the exact width. roomOf: the suite it stands in now
  let room = null, roomOf = null, inRoom = false; const rooms = {};
  const roomKey = s => s.w > 4 ? 'w' : 'n', needRoom = s => rooms[roomKey(s)] ||= loadPack(W + 'lounge-' + roomKey(s) + '.bin' + V).then(d => {
    const g = new THREE.BufferGeometry(), n = d.P.length / 3, M = d.meta, own = { uMat: u([]), uPat: u([]), uLamp: u([]) }; for (let i = 0; i < 24; i++) { const m = M.mats[i] || [0, 0, 0, 1, 0]; own.uMat.value.push(new THREE.Vector4(m[0], m[1], m[2], m[3])); own.uPat.value.push(m[4]); } for (let i = 0; i < 8; i++) own.uLamp.value.push(new THREE.Vector4(...(M.lamps[i] || [0, 0, 99, 0])));
    g.setAttribute('position', attr(pad4(d.P, n, Int16Array), 4, true)); g.setAttribute('normal', attr(pad4(d.N, n, Int8Array), 4, true)); g.setAttribute('aL', attr(pad4(d.L, n, Uint8Array), 4, true)); g.setAttribute('aM', attr(Float32Array.from(d.M), 1)); g.setIndex(attr(d.F, 1));
    const o = put(g, mat(G.roomVS, G.roomFS, own, { side: THREE.DoubleSide }), 0), q = M.pane, X = [-q, -q + (M.door + q) / 2, M.door, q], P = [], I = []; for (let i = 0; i < 3; i++) { for (const [x, z] of [[X[i], .03], [X[i + 1], .03], [X[i + 1], M.head - .03], [X[i], M.head - .03]]) P.push(x / 8, 0, z / 8); I.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3); }
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', attr(new Float32Array(P), 3)); for (const [k, c] of [['normal', 3], ['aL', 3], ['aM', 1]]) pg.setAttribute(k, attr(new Float32Array(12 * c), c)); pg.setIndex(I); const pane = put(pg, mat(G.roomVS, G.paneFS, {}, { transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }), 23); o.visible = pane.visible = false;
    return { o, pane, hw: M.hw, ls: M.ls };
  }).catch(e => { delete rooms[roomKey(s)]; throw e; });
  function setRoom(s, pack) { // put the room into this suite and open the back of its balcony; null: the hall as always
    if (room) room.o.visible = room.pane.visible = false; roomOf = s; room = s ? pack || (roomOf_?.key === roomKey(s) ? roomOf_.pack : null) : null; if (room) roomOf_ = { key: roomKey(s), pack: room }; U.uCutB.value.y = room ? 1 : 0; suiteLook(); shadowDirty = dirty = true; if (!s || room) { if (!room) return; } else { needRoom(s).then(p => { if (roomOf === s && !room) { setRoom(s, p); wake(); } }, () => {}); return; }
    const g = roomAt(s); room.o.visible = room.pane.visible = true; U.uCutA.value.set(g[0], g[1], ...s.f); U.uCutB.value.x = s.w / 2; U.uCutB.value.z = at.seat?.lounge ? 1 : 0; U.uRoom.value.set(loungeCam(s, showName, 1.78).mirror, (s.w / 2 - .1) / room.hw, 0, 0); U.uRoomL.value = room.ls; U.uHall.value.set(...(SHOWS[showName].kind === 2 ? [.17, .18, .20] : k3(SHOWS[showName].A, .022)));
  }
  let roomOf_ = null;

  // ---------------------------------------------------------------- picture chain
  let q = quality ?? (touch ? 2 : 1), qs = Q[q], scale = 1, w = 2, h = 2, cssW = 2, cssH = 2; const T_ = {};
  const RT = (a, b, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, a), Math.max(1, b), { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
  const fs = new THREE.Scene(), fq = put(new THREE.BufferGeometry().setAttribute('position', attr(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3)), null, 0, fs), post = (f, un) => new THREE.RawShaderMaterial({ glslVersion: THREE.GLSL3, vertexShader: G.fsqVS, fragmentShader: f, uniforms: un, depthTest: false, depthWrite: false });
  const lutC = document.createElement('canvas'); lutC.width = 1089; lutC.height = 33; const lx = lutC.getContext('2d', { willReadFrequently: true }); lx.drawImage(film, 0, 0); const ld = lx.getImageData(0, 0, 1089, 33).data, l3 = new Uint8Array(33 * 33 * 33 * 4);
  for (let b = 0; b < 33; b++) for (let g = 0; g < 33; g++) for (let i = 0; i < 33; i++) { const s = ((32 - g) * 1089 + b * 33 + i) * 4, o = (b * 1089 + g * 33 + i) * 4; for (let c = 0; c < 4; c++) l3[o + c] = ld[s + c]; }
  const lut = new THREE.Data3DTexture(l3, 33, 33, 33); lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.needsUpdate = true;
  const mDown = post(G.downFS, { uT: u(null), uPx: u(new THREE.Vector2()), uFirst: u(0) }), mUp = post(G.upFS, { uT: u(null), uU: u(null), uPx: u(new THREE.Vector2()), uA: u(1), uB: u(1) }), mFilm = post(G.filmFS, { uT: u(null), uG: u(null), uLut: u(lut), uExp: u(1), uGlow: u(.1), uVig: u(0), uGrade: u(new THREE.Vector3(1, 0, 1)) }), mEdge = post(G.edgeFS, { uT: u(null), uPx: u(new THREE.Vector2()), uGrain: u(.02), uSeed: u(0) });
  const NB = 7; let still_ = false;
  function targets() {
    for (const k in T_) [].concat(T_[k]).forEach(t => t.dispose()); const pr = still_ ? 1 : Math.min(devicePixelRatio || 1, qs.dpr) * scale; w = Math.max(2, Math.round(cssW * pr)); h = Math.max(2, Math.round(cssH * pr)); const lim = 3.7e6; if (w * h > lim) { const k = Math.sqrt(lim / w / h); w = Math.round(w * k); h = Math.round(h * k); }
    r.setPixelRatio(1); r.setSize(w, h, false); T_.main = RT(w, h, { depthBuffer: true, samples: qs.msaa }); T_.film = RT(w, h, { type: THREE.UnsignedByteType }); T_.d = []; T_.u = []; for (let i = 0; i < NB; i++) { const a = Math.ceil(w / 2 ** (i + 1)), b = Math.ceil(h / 2 ** (i + 1)); T_.d.push(RT(a, b)); if (i < NB - 1) T_.u.push(RT(a, b)); }
    if (U.uShadow.rt?.width !== qs.shadow) { U.uShadow.rt?.dispose(); U.uShadow.rt?.depthTexture.dispose(); const t = new THREE.WebGLRenderTarget(qs.shadow, qs.shadow, { depthBuffer: true, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }); t.depthTexture = new THREE.DepthTexture(qs.shadow, qs.shadow, THREE.UnsignedIntType); t.depthTexture.minFilter = t.depthTexture.magFilter = THREE.NearestFilter; U.uShadow.rt = t; shadowDirty = true; }
    dirty = lodDirty = true;
  }
  const pass = (m, t) => { fq.material = m; r.setRenderTarget(t); r.render(fs, cam0); };
  function finish(L) {
    // four soft radii like a lens: small, wide, wider, and a thin veil over everything
    let src = T_.main; for (let i = 0; i < NB; i++) { mDown.uniforms.uT.value = src.texture; mDown.uniforms.uPx.value.set(1 / src.width, 1 / src.height); mDown.uniforms.uFirst.value = i ? 0 : 1; pass(mDown, T_.d[i]); src = T_.d[i]; }
    const g = L.glow, k = Math.log2(w / 1600), W_ = [0, .55, .0, .30, .05, .10, 0].map(x => x * g), veil = L.veil; W_[6] = veil + .02 * g; W_[0] = k < -.6 ? .3 * g : 0; let up = T_.d[NB - 1], ub = W_[6];
    for (let i = NB - 2; i >= 0; i--) { mUp.uniforms.uT.value = T_.d[i].texture; mUp.uniforms.uU.value = up.texture; mUp.uniforms.uPx.value.set(1 / up.width, 1 / up.height); mUp.uniforms.uA.value = W_[i]; mUp.uniforms.uB.value = ub; pass(mUp, T_.u[i]); up = T_.u[i]; ub = 1; }
    const f = mFilm.uniforms; f.uT.value = T_.main.texture; f.uG.value = up.texture; f.uExp.value = Math.pow(2, L.exp) * (1 - L.dim) ** 2; f.uGlow.value = g; f.uVig.value = L.vig; f.uGrade.value.set(L.sat, L.lift, L.crisp); pass(mFilm, T_.film); const e = mEdge.uniforms; e.uT.value = T_.film.texture; e.uPx.value.set(1 / w, 1 / h); e.uGrain.value = reduced ? 0 : .03; e.uSeed.value = (frameNo % 64) * 1.37; pass(mEdge, null);
  }

  // ---------------------------------------------------------------- camera, levels of detail
  let cur = aerialCam(16 / 9), look = { ...LOOK.aerial }, mode = 'aerial', at = { kind: 'aerial', seat: null, sec: null }, fly = null, frame = { left: 0, right: 0, top: 0, bottom: 0 }, dirty = true, lodDirty = true, shadowDirty = true, frameNo = 0, time = 0, active = null, clear = null;
  const free = { yaw: 0, pitch: 0, ty: 0, tp: 0, px: 0, py: 0, tx: 0, tz: 0, zoom: 1, tzoom: 1, ox: 0, oy: 0 }; let vel = [0, 0, 0];
  const aspect = () => cssW / cssH, box = () => frameBox(frame, cssW, cssH), VP = new Float32Array(16);
  const seatOf = s => { const S = SEC[s?.sec], R = S?.rows.find(x => x[0] === s.row); return R && s.n >= 1 && s.n <= R[2] ? S.list[R[1] - S.start + s.n - 1] : null; };
  // a standing visitor is handled like a seat whose eye height is already right
  const spotOf = s => { if (!s || !Number.isFinite(s.x) || !Number.isFinite(s.y)) return null; const yaw = (s.yaw || 0) * Math.PI / 180, z = Number.isFinite(s.z) ? s.z : 1.62; return { i: -1, sec: Object.keys(SH.stands).find(k => k === s.sec) || 'V', row: '', n: 0, x: s.x + Math.sin(-yaw) * .02, y: s.y - Math.cos(yaw) * .02, z: z - EYE, yaw: -yaw, ring: 'V', k: 0, spot: { x: s.x, y: s.y, yaw } }; };
  const lean = o => o.yaw !== undefined && o.pitch !== undefined ? { yaw: o.yaw * Math.PI / 180, pitch: o.pitch * Math.PI / 180 } : {};
  const lookOf = p => ({ ...LOOK[p.stand ? 'stand' : p.kind], ...SHOWS[showName].look[p.kind], ...(p.kind === 'section' ? { near: p.near } : {}), ...(p.kind === 'section' && p.suite ? { su: 1, ribbon: .3, a: .27 } : {}) });   // whatever hangs between the camera and the section steps aside
  function goal() { // the camera the current place asks for, at this window size
    const a = aspect(); if (at.kind === 'aerial') return aerialCam(a);
    if (at.kind === 'section') return at.suite ? suiteCam(at.suite, showName, a, box()) : at.stand ? standCam(at.stand, showName, a, box()) : sectionCam(SEC[at.sec].list, at.sec, a, box(), showName);
    if (at.seat.lounge) { const c = loungeCam(at.suite, showName, a, box()); if (at.yaw !== undefined) { c.yaw = at.yaw; c.pitch = at.pitch; } return c; }
    const c = seatCam(at.seat, showName, a, box(), at.seat.spot || at.suite ? '' : at.seat.sec + at.seat.row + at.seat.n); if (at.seat.spot) c.yaw = at.seat.spot.yaw + c.turn; if (at.yaw !== undefined) { c.yaw = at.yaw + c.turn; c.pitch = at.pitch; } const w_ = still_ ? null : free_(); return hold(c, showName, w_ && [...w_, c.f / a]);
  }
  function posed(c) { // look-around and gentle parallax on top
    const o = { ...c, p: c.p.slice() }; if (mode === 'seat') { o.yaw += free.yaw + free.px * .018; o.pitch = clamp(o.pitch + free.pitch - free.py * .012, -1.2, 1.1); const b = basis(o); for (let i = 0; i < 3; i++) o.p[i] += b.r[i] * free.px * .05 + (i === 2 ? -free.py * .025 : 0); }
    else if (mode === 'section') { const z = free.zoom, bx = box(); o.f *= z; o.sx = bx.x + (o.sx - bx.x) * z + free.ox; o.sy = bx.y + (o.sy - bx.y) * z + free.oy; const b = basis(o); for (let i = 0; i < 3; i++) o.p[i] += b.r[i] * free.px * .22 - b.u[i] * free.py * .12; }
    return o;
  }
  const send = (a, n) => { a.clearUpdateRanges(); a.addUpdateRange(0, n); a.needsUpdate = true; };
  const planes = new Float32Array(24);
  function frustum() { const m = VP; for (let i = 0; i < 3; i++) for (let s = 0; s < 2; s++) { const k = (i * 2 + s) * 4, g = s ? -1 : 1; let l = 0; for (let j = 0; j < 4; j++) planes[k + j] = m[j * 4 + 3] + g * m[j * 4 + i]; l = Math.hypot(planes[k], planes[k + 1], planes[k + 2]); for (let j = 0; j < 4; j++) planes[k + j] /= l; } }
  const inView = (x, y, z, rad) => { for (let i = 0; i < 24; i += 4) { if (i === 20) continue; if (planes[i] * x + planes[i + 1] * y + planes[i + 2] * z + planes[i + 3] < -rad) return false; } return true; };
  function lod(p, fl) { // sort everything that repeats into near, middle and far
    lodDirty = false; const nz = fl / (cssH / 2) / 2.0, n0 = (qs.n0 * nz) ** 2, n1 = (qs.n1 * nz) ** 2, p0 = (qs.p0 * nz * (SH.people.seated ? 1.5 : 1)) ** 2, p1 = (qs.p1 * nz) ** 2, c = [0, 0, 0], [cx, cy, cz] = p;
    for (let i = 0; i < NALL; i++) { if (shut[i]) continue; const o = i * 4, x = place[o], y = place[o + 1], z = place[o + 2]; if (!inView(x, y, z + .5, 1.2)) continue; const d = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2; let l = d < n0 ? 0 : d < n1 ? 1 : 2; if (l === 0 && c[0] >= seatLod[0].cap) l = 1; seatLod[l].ids.array[c[l]++] = i; }
    seatLod.forEach((l, i) => { l.g.instanceCount = c[i]; send(l.ids, c[i]); l.o.visible = c[i] > 0; });
    let nc = 0, ns = 0; for (const L of body) for (const b of L) b.n = 0; const full = look.crowd > .01, cr = clear ? (clear.suite ? 4.4 : SH.people.seated ? 9.4 : 12.4) ** 2 : 0, spot_ = clear?.spot, calm = SHOWS[showName].arms, low = clear?.ring === '1';
    for (let i = full ? 0 : NP0; i < NP; i++) {
      const x = pX[i * 3], y = pX[i * 3 + 1], z = pX[i * 3 + 2]; if (qs.crowd < 1 && (i * 7919 % 100) / 100 > qs.crowd) continue; if (!inView(x, y, z + 1, 1.3)) continue; if (i >= NP0 && spot_ && (blocks(x, y, spot_) || calm && ahead(x, y, spot_, SH.people.arms[pV[i]] ? 5.5 : 2.6))) continue; if (full && cr && SH.people.up?.[pV[i]] && (x - clear.x) ** 2 + (y - clear.y) ** 2 + (z - clear.z) ** 2 < 400) continue; if (low && i >= NP0 && SH.people.names[pV[i]].startsWith('coach') && inFront(x, y, clear)) continue; if (i < (low ? NP0 : NPS) && cr && (x - clear.x) ** 2 + (y - clear.y) ** 2 + (z - clear.z) ** 2 < cr) continue;
      const d = (x - cx) ** 2 + (y - cy) ** 2 + (z - cz) ** 2, L = d < p0 ? 0 : d < p1 ? 1 : 2, B = L < 2 && body[L][pV[i]];
      if (B && B.n < B.cap) B.ids.array[B.n++] = i; else { cardId.array[nc] = i; cardVA.array[nc++] = pV[i]; } if (pK[i]) { stId.array[ns] = i; stK.array[ns++] = pK[i]; }
    }
    for (const L of body) for (const b of L) { b.g.instanceCount = b.n; b.o.visible = b.n > 0; if (b.n) send(b.ids, b.n); }
    cardG.instanceCount = nc; for (const a of [cardId, cardVA]) send(a, nc); stG.setDrawRange(0, ns); for (const a of [stId, stK]) send(a, ns);
    counts = { seats: c, people: [body[0].reduce((a, b) => a + b.n, 0), body[1].reduce((a, b) => a + b.n, 0), nc], points: ns };
  }
  // around a standing visitor: nobody within an arm's length, and nobody close whose head would fill the view towards the stage
  const blocks = (x, y, s) => { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy); if (d < .95 || (d < 1.35 && dx * Math.sin(s.yaw) + dy * Math.cos(s.yaw) > .2)) return true; const along = dx * Math.sin(s.yaw) + dy * Math.cos(s.yaw); return d < 3.4 && along > 0 && Math.acos(clamp(along / d, -1, 1)) < .5 - d * .07; };
  const ahead = (x, y, s, r) => { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy); return d < r && dx * Math.sin(s.yaw) + dy * Math.cos(s.yaw) > d * .3; };      // no head and no raised arm large in front of the eye, as in render_views.py
  const inFront = (x, y, s) => { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy), c = (dx * -s.x + dy * -s.y) / d / Math.hypot(s.x, s.y); return d < 7 && c > .75 || d < 16 && c > .93; };      // a coach on his feet between the first rows and the middle of the court
  // the two referees at the side lines: not close in front of a visitor at the court, and not over the players round the middle. courtside() in render_views.py leaves out the same ones
  const REFS = [[6.9, 4.2], [-6.9, -5.2]], refAway = ([x, y], s) => { const dx = x - s.x, dy = y - s.y, d = Math.hypot(dx, dy), D = Math.hypot(s.x, s.y), a = Math.acos(clamp((dx * -s.x + dy * -s.y) / d / D, -1, 1)); return d < 6.5 && a < .8 || d < 13 && a < Math.asin(Math.min(1, 3.1 / D)) + .4 / d; };
  let counts = null;
  // seats turn towards their new state: folding, dimming, lighting up
  let settling = true, hovered = null;
  // from above and over a section every seat that is gone is dark, in every section, so that the picture with its dark rows and the moving hall are the same
  function aimStates() { const all = at.kind === 'aerial' || at.kind === 'section', tinted = mode === 'moving' ? at.kind === 'section' : mode === 'section'; for (let i = 0; i < NALL; i++) { if (i === NSEAT) i = NN; if (i >= NALL) break; const on = active && i >= active.start && i < active.start + active.count, k = kindOf[i], o = i * 4, s = at.kind === 'section'; stT[o] = at.kind === 'aerial' ? 0 : s && on ? (k === 1 ? 1 : 0) : at.kind === 'seat' && sat[i] && Math.hypot(place[i * 4] - at.seat.x, place[i * 4 + 1] - at.seat.y, place[i * 4 + 2] - at.seat.z) > (at.suite ? 4.6 : 9.6) ? 0 : 1; if (chair[i]) stT[o] = 0; stT[o + 1] = all && k === 1 ? 1 : 0; stT[o + 2] = k === 2 && (on || all) ? 1 : 0; stT[o + 3] = hovered && hovered.i === i ? 1 : 0; }
    const seen_ = suitesOn && (at.kind === 'aerial' || at.kind === 'section' && !!at.suite); for (const s of SL) for (let j = 0; j < s.seats; j++) { const o = (s.first + j) * 4, off = seen_ && (s.k === 1 || s.k === 3 || s.k === 5); stT[o] = seen_ && !off ? 0 : 1; stT[o + 1] = off ? 1 : 0; stT[o + 2] = seen_ && s.k === 2 ? 1 : 0; stT[o + 3] = seen_ && hotS === s ? .6 : 0; } settling = true; dirty = true; }
  function settle(dt, snap) { if (!settling) return false; let left = false; const k = snap ? 1 : 1 - Math.exp(-dt * 7); for (let i = 0; i < NALL * 4; i++) { const d = stT[i] - stF[i]; if (d === 0) continue; if (Math.abs(d) < .004) stF[i] = stT[i]; else { stF[i] += d * k; left = left || k < 1; } }
    for (let i = 0; i < NALL; i++) { const o = i * 4; st[o] = stF[o] * 255; st[o + 1] = stF[o + 1] * 255; st[o + 2] = stF[o + 2] * 255; st[o + 3] = Math.round(stF[o + 3] * 127) * 2 + firstSeat[i]; } U.uState.value.needsUpdate = true; settling = left; if ((active || at.suite) && at.kind === 'section') shadowDirty = true; return true; }
  function mark(s, fn) { const v = fn(s.row, s.n); kindOf[s.i] = v === 'mine' ? 2 : v === 'taken' ? 1 : 0; }
  // a standing area of the floor: outline, middle, and corner points for the camera
  function standArea(poly) { const n = poly.length; let a = 0, cx = 0, cy = 0; poly.forEach(([x, y], i) => { const [u_, v_] = poly[(i + 1) % n], c = x * v_ - u_ * y; a += c; cx += (x + u_) * c; cy += (y + v_) * c; }); return { poly, x: cx / a / 3, y: cy / a / 3 }; }

  function sectionLight(c, low) { const m = c.mid, d = c.dir, z = low ? 16.6 : Math.max(26.5, m[2] + 15), K = [m[0] + d[0] * 15, m[1] + d[1] * 15, z], l = Math.hypot(m[0] - K[0], m[1] - K[1], m[2] - K[2]); U.uKeyP.value.set(...K); U.uKeyD.value.set((m[0] - K[0]) / l, (m[1] - K[1]) / l, (m[2] - K[2]) / l); U.uRimP.value.set(m[0] * .35 - d[1] * 20, m[1] * .35 + d[0] * 20, 24);
    U.uKeyC.value.set(1, .95, .9).multiplyScalar(low ? .42 : 1); U.uKeyTop.value = low ? 13.4 : 99; const L = { p: K, yaw: Math.atan2(m[0] - K[0], m[1] - K[1]), pitch: Math.asin((m[2] - K[2]) / l), f: 1 / Math.tan(.43), sx: 0, sy: 0 }; U.uSVP.value.fromArray(viewProj(L, 1, 6, 55)); shadowDirty = true; }
  function drawShadow() { shadowDirty = false; const keep = { vp: U.uVP.value.clone(), near: U.uNear.value, key: U.uKeyOn.value }; U.uVP.value.copy(U.uSVP.value); U.uNear.value = 0; U.uKeyOn.value = 0; U.uShadow.value = null;
    const hide = [sticks, SH.g, cards]; hide.forEach(o => o.visible = false); const L_ = layer?.visible, sec_ = active || { list: [], start: 0, count: 0 }; if (layer) layer.visible = false; const vis = chunks.map(c => c.o.visible); chunks.forEach(c => { if (!c.stage) c.o.visible = c.cls < 2 && Math.hypot(c.c[0] - U.uKeyP.value.x, c.c[1] - U.uKeyP.value.y) < c.rad + 34; });
    const ids = seatLod.map(l => l.g.instanceCount), a1 = seatLod[1].ids.array.slice(0, ids[1]), v1 = seatLod.map(l => l.o.visible); let n = 0; for (const s of sec_.list) seatLod[1].ids.array[n++] = s.i; for (let i = 0; i < NALL; i++) { if (i === NSEAT && !at.suite) i = NN; if (i >= NALL) break; if (shut[i] || i >= sec_.start && i < sec_.start + sec_.count) continue; const o = i * 4; if (Math.hypot(place[o] - mid[0], place[o + 1] - mid[1]) < 13) seatLod[1].ids.array[n++] = i; }
    seatLod.forEach((l, i) => { l.o.visible = i === 1; }); seatLod[1].g.instanceCount = n; send(seatLod[1].ids, n); r.setRenderTarget(U.uShadow.rt); r.clear(true, true, false); r.render(scene, cam0);
    seatLod[1].ids.array.set(a1); send(seatLod[1].ids, Math.max(n, ids[1])); seatLod.forEach((l, i) => { l.g.instanceCount = ids[i]; l.o.visible = v1[i]; }); hide.forEach(o => o.visible = true); if (layer) layer.visible = L_; chunks.forEach((c, i) => c.o.visible = vis[i]);
    U.uVP.value.copy(keep.vp); U.uNear.value = keep.near; U.uKeyOn.value = keep.key; U.uShadow.value = U.uShadow.rt.depthTexture; }
  let mid = [0, 0, 0];

  // ---------------------------------------------------------------- one picture
  const setE = (n, c, k, kind = 1) => { const i = MATS.indexOf(n); if (i >= 0) U.uEmi.value[i].set(c[0] * k, c[1] * k, c[2] * k, kind); };
  function draw() {
    const c = posed(cur), S = SHOWS[showName], a = aspect(), z = c.p[2]; frameNo++;
    viewProj(c, a, mode === 'seat' ? .12 : z > 40 ? 6 : .25, 420, VP); U.uVP.value.fromArray(VP); U.uCam.value.set(...c.p); U.uTime.value = time; U.uFocal.value = c.f * h / 2; U.uW.value.set(look.a, look.s, 0, 0); U.uNear.value = look.near;
    const inside = roofed(z) * look.rise; U.uRise.value = inside; for (const m of [bowl.byClass[2], S.kind === 2 && SH.stage.byClass[2]]) if (m) m.uniforms.uFade.value = inside;
    { const g = showName === 'court' && clear?.ring === '1' ? REFS.map(r => refAway(r, clear) ? r : [99, 99]) : [[99, 99], [99, 99]]; U.uGone.value.set(...g[0], ...g[1]); }
    U.uWallE.value = look.wall * S.wall; U.uShade.value = S.arms && clear?.spot ? look.crowd : 0; U.uFloorE.value = look.floor; U.uDots.value = S.rings ? look.dots : 0; if (S.rings || S.kind === 5) U.uHaloC.value.set(...S.halo).multiplyScalar(look.halo); U.uFog.value = look.fog; U.uSpotE.value = S.watt ? (look.a * S.watt[0] + look.s * S.watt[1]) / 12.566 : 0; if (S.rings) { U.uBulbC.value.set(...S.bulb).multiplyScalar(look.bulb); } U.uPool.value = S.pool ? look.a * S.pool[0] + look.s * S.pool[1] : 0; U.uAisle.value = at.kind === 'seat' && S.aisle ? (S.aisle.back && at.seat.ring === '2' && at.seat.y > 17 ? S.aisle.back : S.aisle[at.seat.ring] || 0) * look.crowd : 0; U.uBeam.value = look.beam; U.uStickE.value = look.stick; U.uLampE.value = look.lens * (S.kind === 2 ? inside : 1); SH.lamps.visible = S.kind !== 2 || inside > .01; U.uKeyOn.value = look.key; U.uCrowd.value = look.crowd; U.uStand.value = clear?.ring === '1' ? 1 : 0; U.uClearR.value = clear?.suite ? 4.5 : SH.people.seated ? 9.5 : 12.5; if (clear) U.uClear.value.set(clear.x, clear.y, clear.z + 1); else U.uClear.value.set(0, 0, -999);
    setE('ribbon', [look.ribbon, 0, 0], 1, 2); U.uRib.value.w = look.flat; if (S.rib) U.uRib.value.set(...FLAT.map((v, i) => lerp(v, S.rib[i], sstep(0, .6, look.s))), look.flat); setE('step', [1, .84, .64], look.step); setE('warm', [1, .74, .46], 5); setE('warm2', [1, .92, .82], 1); setE('lamp', [1, .97, .92], 6 * inside); setE('st_clockled', [1, .10, .03], 3.5); setE('st_endpanel', [.80, .87, 1], .55); setE('conc', [1, .86, .68], 1.5); setE('exit', [.05, .9, .35], .5); setE('white', [.85, .88, .95], .75); setE('st_desk', [.45, .62, 1], 1.2); setE('st_strip', S.strip, look.strip); setE('st_halo', S.halo, look.halo); if (S.accent) setE('st_accent', S.accent, look.accent); setE('st_led_floor', [0, 0, 0], 1, 3);
    if (layer) { const b = suitesOn ? sstep(34, 66, z) : 0; U.uBand.value = b; U.uPlate.value = suitesOn ? look.su : 0; U.uFree.value = b; U.uSuE.value = 1.25 / Math.pow(2, look.exp); layer.visible = b > .003 || U.uPlate.value > .003; }
    SH.beams.geometry.instanceCount = at.kind === 'seat' && at.seat.y > 17 ? SH.front : SH.all;
    frustum(); for (const k of chunks) k.o.visible = (k.cls !== 2 || (k.stage && S.kind !== 2) || inside > .003) && inView(k.c[0], k.c[1], k.c[2], k.rad + (k.stage ? 0 : 1.2));
    if (lodDirty) lod(c.p, c.f * cssH / 2 * 1); if (look.key > .001 && (active || at.suite)) { if (shadowDirty) drawShadow(); U.uShadow.value = U.uShadow.rt.depthTexture; }
    r.info.reset(); r.setRenderTarget(T_.main); r.clear(true, true, false); r.render(scene, cam0); stats = { calls: r.info.render.calls, tris: r.info.render.triangles }; finish(look); onView && onView();
  }
  let stats = null;

  // ---------------------------------------------------------------- moving
  function depart(place_, o = {}) {
    let from = { ...posed(cur) }, was = at, wasK = fly ? 'free' : at.kind, dip = null; fly?.done(false); at = place_; const instant = o.instant || reduced; if (at.kind !== 'aerial') active = SEC[at.kind === 'section' ? at.sec : at.seat.sec] || null; hover(null);
    // a lounge is entered and left in the dark, never through its glass: out of it the flight starts on the balcony in front
    if (!instant && inRoom && !(at.seat?.lounge && at.suite === roomOf)) { const old = from; if (at.seat?.lounge) dip = { old, pre: .5 }; else { const s = suiteSeat(roomOf); from = seatCam(s, showName, aspect(), box(), ''); was = { kind: 'seat', seat: s, suite: roomOf }; wasK = 'seat'; dip = { old, pre: .38 }; } } else if (!instant && !inRoom && at.seat?.lounge) dip = { old: from, pre: .5 };
    const to = goal(), L0 = { ...look }, sNear = at.kind === 'section' && (at.near = Math.min(...(at.suite ? [{ x: at.suite.at[0], y: at.suite.at[1], z: 11.5 }] : at.stand ? at.stand.poly.map(([x, y]) => ({ x, y, z: 1.5 })) : SEC[at.sec].list).map(s => Math.hypot(s.x - to.p[0], s.y - to.p[1], s.z + .5 - to.p[2]))) - (at.suite ? 1.5 : .8)), L1 = lookOf(at); if (at.kind === 'section' && !at.stand) { mid = to.mid; sectionLight(to, !!at.suite); } if (at.kind === 'seat' && !dip) clear = at.seat; if (at.suite && !inRoom && !dip) setRoom(at.suite);
    mode = 'moving'; aimStates(); Object.assign(free, { yaw: 0, pitch: 0, ty: 0, tp: 0, zoom: 1, tzoom: 1, ox: 0, oy: 0 }); if (at.kind !== 'seat') { free.px *= 0; free.py *= 0; }
    return new Promise(res => {
      const land = () => { inRoom = !!at.seat?.lounge; U.uCutB.value.z = inRoom ? 1 : 0; if ((at.suite || null) !== roomOf) setRoom(at.suite || null); if (at.kind === 'seat') clear = at.seat; cur = goal(); look = lookOf(at); mode = at.kind; if (at.kind !== 'seat') clear = null; if (at.kind === 'aerial') active = null; fly = null; vel = [0, 0, 0]; lodDirty = dirty = true; res(true); };
      if (instant) { aimStates(); settle(0, true); land(); wake(); return; }
      if (at.seat?.lounge) { // inside: the picture goes dark, and comes up standing in the room, still settling back a little
        if (!dip) { dip = { pre: .001, old: from }; } const { old, pre } = dip, d0 = basis(old).f, d1 = basis(to).f, k0 = inRoom ? 0 : .35; let t = -pre, off = [0, 0, 0], there = false; const dim0 = L0.dim;
        fly = { to, T: pre + .8, done: k => res(k), aim() { cur = there ? goal() : cur; }, step: dt => { t += dt; if (t >= .8) return land(); if (t < 0) { const e = 1 + t / pre; cur = { ...old, p: old.p.map((v, i) => v + d0[i] * k0 * e * e) }; look.dim = Math.max(dim0, sstep(0, .85, e)); }
          else { if (!there) { there = inRoom = true; setRoom(at.suite); clear = at.seat; Object.assign(look, L1); } const g = goal(), e = 1 - (1 - t / .8) ** 3; cur = { ...g, p: g.p.map((v, i) => v - d1[i] * .3 * (1 - e)) }; look.dim = 1 - sstep(.05, .75, t / .8); } lodDirty = true; } };
        wake(); return;
      }
      const path = makePath(from, to, wasK, at.kind, was.seat, at.seat, showName), v0 = dip ? [0, 0, 0] : vel.slice(); let t = 0, off = null, wait_ = dip ? -dip.pre : 0, shade = L0.dim; if (dip) vel = [0, 0, 0];
      fly = { to, T: path.T, done: k => res(k), aim() { const g = goal(); off = {}; for (const k of ['yaw', 'pitch', 'f', 'sx', 'sy']) off[k] = (g[k] || 0) - (to[k] || 0); off.yaw = Math.atan2(Math.sin(off.yaw), Math.cos(off.yaw)); off.p = g.p.map((x, i) => x - to.p[i]); }, step: dt => { if (wait_ < 0) { wait_ += dt; cur = dip.old; look.dim = Math.max(L0.dim, sstep(0, .9, 1 + wait_ / dip.pre)); lodDirty = true; if (wait_ >= 0) { inRoom = false; U.uCutB.value.z = 0; if (at.suite && at.suite !== roomOf) setRoom(at.suite); clear = at.kind === 'seat' ? at.seat : null; cur = from; shade = 1; look.crowd = L0.crowd; } return; } t += dt / path.T; if (t >= 1) return land(); const c = path.at(t), e = c.e, tt = t * path.T, dec = tt < .7 ? tt * (1 - tt / .7) ** 3 : 0; vel = c.p.map((x, i) => (x - cur.p[i]) / Math.max(dt, .001)); for (let i = 0; i < 3; i++) c.p[i] += v0[i] * dec; if (off) { for (let i = 0; i < 3; i++) c.p[i] += off.p[i] * e; for (const k of ['yaw', 'pitch', 'f', 'sx', 'sy']) c[k] = (c[k] || 0) + off[k] * e; } cur = c;
        for (const k in L1) look[k] = lerp(L0[k], L1[k], e); look.dim = shade * (1 - sstep(0, .4, t * path.T)); const q1 = at.kind === 'seat'; look.crowd = lerp(L0.crowd, L1.crowd, q1 ? sstep(.38, .82, e) : sstep(0, .45, e)); look.key = lerp(L0.key, L1.key, at.kind === 'section' && !at.stand ? sstep(.45, 1, e) : sstep(0, .6, e)); look.near = at.kind === 'seat' ? 5 * (1 - sstep(.8, 1, e)) : L1.near; look.rise = q1 ? 1 : lerp(L0.rise, L1.rise, sstep(0, .5, e)); lodDirty = true; } };
      wake();
    });
  }

  // ---------------------------------------------------------------- the clock
  let raf = 0, last = 0, paused = false, ms = [], lost = false, acc = 0, slow = 0;
  const wake = () => { if (!raf && !paused && !lost && !document.hidden) { last = 0; raf = requestAnimationFrame(tick); } };
  function tick(now) {
    raf = 0; if (paused || lost || document.hidden) return; const dt = last ? Math.min(.1, (now - last) / 1000) : 1 / 60, calm = !fly && !settling && !pointerBusy(); 
    if (calm && !dirty && last && now - last < 30) { raf = requestAnimationFrame(tick); return; } last = now; if (!reduced) time += dt;
    if (fly) fly.step(dt); if (settle(dt, reduced)) dirty = true; if (ease_(dt)) { dirty = true; }
    if (!reduced || dirty || fly) { dirty = false; draw(); measure(dt, calm); }
    if (!reduced || fly || settling || pointerBusy()) raf = requestAnimationFrame(tick);
  }
  // slower machines get fewer pixels first, then simpler pictures
  function measure(dt, calm) { if (quality !== null) return; const less = () => { targets(); draw(); };   // a new size empties the canvas, so it is filled again before anyone sees it
    ms.push(dt); if (ms.length < 24) return; const m = ms.slice().sort((a, b) => a - b)[12]; ms = []; const bad = calm ? .046 : .027; if (m > bad) slow++; else slow = Math.max(0, slow - 1); if (slow >= 2 && !fly) { slow = 0; if (scale > .8 && q < 3) { scale = .8; less(); } else if (q < Q.length - 1) { q++; qs = Q[q]; scale = 1; less(); } } }
  const pointerBusy = () => Math.abs(free.ty - free.yaw) + Math.abs(free.tp - free.pitch) + Math.abs(free.tx - free.px) + Math.abs(free.tz - free.py) + Math.abs(free.tzoom - free.zoom) > .0015;
  function ease_(dt) { if (mode === 'moving' || !pointerBusy()) return false; const k = 1 - Math.exp(-dt * 9), s = 1 - Math.exp(-dt * 4); free.yaw += (free.ty - free.yaw) * k; free.pitch += (free.tp - free.pitch) * k; free.px += (free.tx - free.px) * s; free.py += (free.tz - free.py) * s; free.zoom += (free.tzoom - free.zoom) * k; limit(); lodDirty = true; return true; }
  const limit = () => { const m = (free.zoom - 1) * .95; free.ox = clamp(free.ox, -m, m); free.oy = clamp(free.oy, -m, m); };

  // ---------------------------------------------------------------- pointing
  const pj = (x, y, z) => { const m = VP, W_ = m[3] * x + m[7] * y + m[11] * z + m[15]; return [(m[0] * x + m[4] * y + m[8] * z + m[12]) / W_ * .5 + .5, .5 - (m[1] * x + m[5] * y + m[9] * z + m[13]) / W_ * .5, W_]; };
  // the suite under the pointer: its field from above, its open front from the hall
  function suiteUnder(eye_, x, y) { if (!suitesOn) return null; let best = null, bd = 1e9; const f = basis(eye_).f; for (const s of SL) { if (s.k === 5) continue; const Q = mode === 'aerial' ? s.field : s.front, d = Math.hypot(...s.at.map((v, i) => v - eye_.p[i])); if (mode !== 'aerial' && (d > 45 || (eye_.p[0] - s.x) * s.f[0] + (eye_.p[1] - s.y) * s.f[1] < 1)) continue; const P = Q.map(p => pj(...p)); if (P.some(p => p[2] < .3)) continue;
    let in_ = false; for (let i = 0, j = 3; i < 4; j = i++) { const [ax, ay] = [P[i][0] * cssW, P[i][1] * cssH], [bx, by] = [P[j][0] * cssW, P[j][1] * cssH]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) in_ = !in_; } if (in_ && d < bd) { bd = d; best = s; } } return best && { suite: best }; }
  function pick(x, y) { if ((mode !== 'aerial' && mode !== 'section') || at.stand) return null; const eye_ = posed(cur), k = eye_.f * cssH / 2, inS = mode === 'section'; viewProj(eye_, aspect(), .25, 420, VP); { const s = (mode === 'aerial' || at.suite) && suiteUnder(eye_, x, y); if (s) return s; } let best = null, bd = 1e9; const reach = inS ? .5 : 1.5;
    for (const L of [seats, extra]) for (const s of L) { if (shut[s.i]) continue; const [a, b, d] = pj(s.x, s.y, s.z + .55); if (d < .5) continue; const e = Math.hypot(a * cssW - x, b * cssH - y), lim = Math.max(inS && touch ? 15 : 4, reach * k / d); if (e < lim) { const v = e / lim + d * .012; if (v < bd) { bd = v; best = s; } } } if (!best) best = inS ? suiteUnder(eye_, x, y) : floorAt(eye_, x, y); return best; }
  function floorAt(c, x, y) { // the standing area under the pointer, met at shoulder height
    const b = basis(c), X = (x / cssW * 2 - 1 - c.sx) * aspect() / c.f, Y = (1 - y / cssH * 2 - c.sy) / c.f, d = [0, 1, 2].map(i => b.f[i] + b.r[i] * X + b.u[i] * Y); if (d[2] > -.01) return null; const t = (1.4 - c.p[2]) / d[2], px = c.p[0] + d[0] * t, py = c.p[1] + d[1] * t;
    for (const id in SH.stands) { let in_ = false; const P = SH.stands[id].poly; for (let i = 0, j = P.length - 1; i < P.length; j = i++) if ((P[i][1] > py) !== (P[j][1] > py) && px < (P[j][0] - P[i][0]) * (py - P[i][1]) / (P[j][1] - P[i][1]) + P[i][0]) in_ = !in_; if (in_) return { sec: id, stand: true }; } return null; }
  const pub = s => s && { sec: s.sec, row: s.row, n: s.n }; let hs = null, hotS = null;
  function hover(s) { const q_ = s?.suite || null; if (q_ !== hotS) { if (hotS) hotS.hot = 0; hotS = q_; if (q_) q_.hot = 1; suiteLook(); onSuiteHover(q_ && q_.id); aimStates(); wake(); } if (q_) s = null; const t = s && mode === 'section' && s.sec === at.sec ? s : null, sec = s && (mode === 'aerial' || s.sec !== at.sec) ? s.sec : null; if (t !== hovered) { hovered = t; onSeatHover(pub(t)); aimStates(); wake(); } if (sec !== hs) { hs = sec; onSectionHover(sec); } }
  const pts = new Map(); let down = null, pinch = 0; const xy = e => { const b = canvas.getBoundingClientRect(); return [(e.clientX - b.left) * cssW / b.width, (e.clientY - b.top) * cssH / b.height]; };
  const on = [];const listen = (t, n, f, o) => { t.addEventListener(n, f, o); on.push([t, n, f, o]); };
  canvas.style.touchAction = 'none';
  listen(canvas, 'pointerdown', e => { const p = xy(e); pts.set(e.pointerId, p); try { canvas.setPointerCapture(e.pointerId); } catch {} if (pts.size === 1) down = { x: p[0], y: p[1], t: e.timeStamp, move: 0, ty: free.ty, tp: free.tp, ox: free.ox, oy: free.oy }; else { down && (down.move = 99); const [a, b] = [...pts.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]) / free.tzoom; } });
  listen(canvas, 'pointermove', e => { const p = xy(e); if (pts.has(e.pointerId)) pts.set(e.pointerId, p);
    if (pts.size === 2 && mode === 'section') { const [a, b] = [...pts.values()]; free.tzoom = clamp(Math.hypot(a[0] - b[0], a[1] - b[1]) / pinch, 1, 3); wake(); return; }
    if (down && pts.size === 1) { const dx = p[0] - down.x, dy = p[1] - down.y; down.move = Math.max(down.move, Math.hypot(dx, dy)); if (down.move > 5) { const k = 2 / (cur.f * cssH); if (mode === 'seat') { free.ty = clamp(down.ty - dx * k, -1.75, 1.75); free.tp = clamp(down.tp + dy * k, -.75 - cur.pitch * .5, .8 - cur.pitch * .5); } else if (mode === 'section' && free.zoom > 1.02) { free.ox = down.ox + dx / cssW * 2; free.oy = down.oy - dy / cssH * 2; limit(); dirty = lodDirty = true; } wake(); } return; }
    if (e.pointerType !== 'touch') { if (!reduced && mode !== 'aerial') { free.tx = p[0] / cssW * 2 - 1; free.tz = p[1] / cssH * 2 - 1; } hover(pick(...p)); canvas.style.cursor = hovered || hs || hotS ? 'pointer' : mode === 'seat' ? 'grab' : ''; wake(); } });
  const up_ = e => { const d = down; pts.delete(e.pointerId); if (pts.size) return; down = null; if (e.type === 'pointerup' && d && d.move < 8 && e.timeStamp - d.t < 1500) { const s = pick(...xy(e)); if (s?.suite) onSuiteTap(s.suite.id); else if (s) { if (mode === 'section' && s.sec === at.sec) onSeatTap(pub(s)); else onSectionTap(s.sec); } } };
  listen(canvas, 'pointerup', up_); listen(canvas, 'pointercancel', up_); listen(canvas, 'pointerleave', () => { if (!down) hover(null); });
  listen(canvas, 'wheel', e => { if (mode !== 'section') return; e.preventDefault(); const b = box(), p = xy(e), z = clamp(free.tzoom * Math.exp(-e.deltaY * .0016), 1, 3), nx = p[0] / cssW * 2 - 1 - b.x, ny = 1 - p[1] / cssH * 2 - b.y, k = z / free.tzoom; free.ox = nx - (nx - free.ox) * k; free.oy = ny - (ny - free.oy) * k; free.tzoom = z; limit(); wake(); }, { passive: false });
  listen(document, 'visibilitychange', () => { if (!document.hidden) { dirty = true; wake(); } });
  listen(canvas, 'webglcontextlost', e => { e.preventDefault(); lost = true; }); listen(canvas, 'webglcontextrestored', () => { lost = false; allFigures.forEach(makeCards); useCards(SH.people); targets(); shadowDirty = true; wake(); });

  // ---------------------------------------------------------------- what the page uses
  function resize() { const b = canvas.clientWidth, c = canvas.clientHeight; if (!b || !c) return; const fresh = b !== cssW || c !== cssH; if (fresh) { cssW = b; cssH = c; targets(); } if (!fly) cur = goal(); else fly.aim(); lodDirty = dirty = true; if (fresh && frameNo && !lost) draw(); wake(); }   // a window that changes shape mid-flight bends the flight to its new end
  let showTok = 0;
  const world = {
    get mode() { return mode; }, get show() { return showName; }, sections: SEC,
    async setShow(n) { if (!SHOWS[n]) return; const t = ++showTok; if (n === showName) return; const k = await needShow(n); if (t !== showTok) return; useShow(n, built[n] ||= buildShow(n, k)); if (roomOf) setRoom(roomOf); if (!fly) { cur = goal(); look = lookOf(at); } wake(); },
    setStates(sec, fn) { const S = SEC[sec]; if (!S) { said[sec] = fn; return; } for (const s of S.list) mark(s, fn); if (active === S) { aimStates(); wake(); } },
    refresh(sec) { aimStates(); if (active?.name === sec) shadowDirty = true; wake(); },
    // Premier Suites. Everything here is off until setSuiteStates is called once: a string with one letter for each suite (f t m p r c = free, taken, yours, pending, resale, closed), or a function (id, n) => one of those words
    suites: SUI, get place() { return at.suite ? { kind: at.kind === 'section' ? 'suite' : at.seat.lounge ? 'lounge' : 'suite-seat', id: at.suite.id } : { kind: at.kind, id: at.sec || null }; },
    setSuiteStates(v) { if (!SL.length) return; suitesOn = v !== null; let ch = !plates; SL.forEach((s, i) => { const x = typeof v === 'string' ? LETTER[v[i]] : v ? WORDS.indexOf(v(s.id, s.n)) : 0, k = x >= 0 ? x : 1; if (k !== s.k) { s.k = k; ch = true; } }); suiteLook(ch); aimStates(); wake(); },
    // its front with number and chairs; from a chair of its balcony; standing in its lounge. A closed suite cannot be opened. The lounge needs its room file: false when that does not come, then the finished picture is the way
    toSuite(id, o) { const s = SUI[id] || SUI['S' + id]; return s && s.k !== 5 ? depart({ kind: 'section', sec: null, suite: s }, o) : Promise.resolve(false); },
    toSuiteSeat(id, o = {}) { const s = SUI[id] || SUI['S' + id]; return s && s.k !== 5 ? depart({ kind: 'seat', seat: suiteSeat(s, o.n), sec: null, suite: s, ...lean(o) }, o) : Promise.resolve(false); },
    async toLounge(id, o = {}) { const s = SUI[id] || SUI['S' + id]; if (!s || s.k === 5) return false; const load = needRoom(s).catch(() => null), go = { kind: 'seat', seat: { ...suiteSeat(s), lounge: true }, sec: null, suite: s, ...lean(o) }; let mine = at;
      if (!o.instant && !reduced && !inRoom && at.suite !== s) { const way = { kind: 'seat', seat: suiteSeat(s), sec: null, suite: s }; mine = way; if (!await depart(way, o)) return false; }
      const p = await load; if (!p || at !== mine) return false; if (roomOf === s && !room) setRoom(s, p); else roomOf_ = { key: roomKey(s), pack: p }; return depart(go, o); },
    // V1, V2 ...: the standing areas of this event; sections under the cloth cannot be opened
    get stands() { return Object.fromEntries(Object.entries(SH.stands).map(([k, v]) => [k, v.poly])); }, get closed() { return [...SH.closed]; },
    toAerial: o => depart({ kind: 'aerial' }, o), toSection: (sec, o) => SH.stands[sec] ? depart({ kind: 'section', sec, stand: SH.stands[sec] }, o) : SEC[sec] && !SH.closed.has(sec) ? depart({ kind: 'section', sec }, o) : Promise.resolve(false),
    toSeat: (s, o = {}) => { const q_ = seatOf(s); return q_ && !shut[q_.i] ? depart({ kind: 'seat', seat: q_, sec: q_.sec, ...(o.yaw !== undefined ? { yaw: o.yaw * Math.PI / 180, pitch: (o.pitch || 0) * Math.PI / 180 } : {}) }, o) : Promise.resolve(false); },
    // a standing place on the floor: eye point in metres, yaw and pitch in degrees (yaw to the right of +Y)
    toSpot: (s, o = {}) => { const q_ = spotOf(s); return q_ ? depart({ kind: 'seat', seat: q_, sec: q_.sec, ...lean({ ...s, ...o }) }, o) : Promise.resolve(false); },
    project(s) { const q_ = seatOf(s); if (!q_) return { x: 0, y: 0, visible: false }; viewProj(posed(cur), aspect(), .25, 420, VP);   /* where the camera is now, not at the last drawn frame */ const [x, y, d] = pj(q_.x - Math.sin(q_.yaw) * .02, q_.y + Math.cos(q_.yaw) * .02, q_.z + .74); return { x: x * cssW, y: y * cssH, visible: d > .3 && x > -.02 && x < 1.02 && y > -.02 && y < 1.02 }; },
    // any point of the hall (metres) on the canvas for the picture being drawn, so page labels can travel with the arena; depth in metres from the camera
    points(list) { viewProj(posed(cur), aspect(), .25, 420, VP); return list.map(p => { const [x, y, d] = pj(p[0], p[1], p[2]); return { x: x * cssW, y: y * cssH, depth: d, visible: d > 1 && x > -.1 && x < 1.1 && y > -.1 && y < 1.1 }; }); },
    // where a still taken from this seat with the same lens (vertical focal length f) lies on the canvas, in shares of its size
    still(f = 2 * 20.5 / 36 * 16 / 9) { const c = at.kind === 'seat' ? goal() : cur, h = c.f / f; const y = free.yaw + free.px * .018 + (at.kind === 'seat' ? c.turn || 0 : 0), p = free.pitch - free.py * .012; return { x: .5 + c.sx / 2, y: .5 - c.sy / 2, h, dx: -c.f / aspect() * Math.tan(clamp(y, -1.2, 1.2)) / 2, dy: c.f * Math.tan(clamp(p, -1, 1)) / 2 }; },
    // a wide still from any seat, taken between two frames: whatever is on screen, even a flight, carries on untouched
    photo(s, o = {}) {
      const su = s && (SUI[s.suite] || SUI['S' + s.suite]), q_ = su ? { ...suiteSeat(su, s.n), lounge: s.view === 'lounge' } : s && s.sec && s.row !== undefined ? seatOf(s) : spotOf(s); if (!q_ || lost || q_.lounge && roomOf_?.key !== roomKey(su)) return null; const wasRoom = roomOf, keep = [at, mode, cur, look, clear, active, cssW, cssH, frame, hovered], f0 = { ...free }, s0 = stF.slice(); let src = null;
      try {
        at = { kind: 'seat', seat: q_, sec: q_.sec, ...(su ? { suite: su } : {}), ...lean(q_.spot ? { ...s, ...o } : o) }; if (su && roomOf !== su) setRoom(su); mode = 'seat'; look = lookOf(at); clear = q_; active = SEC[q_.sec] || null; hovered = null; cssW = 1280; cssH = 720; frame = { left: 0, right: 0, top: 0, bottom: 0 }; still_ = true;
        Object.assign(free, { yaw: 0, pitch: 0, px: 0, py: 0, zoom: 1, ox: 0, oy: 0 }); aimStates(); settle(0, true); cur = goal(); targets(); draw(); const c = document.createElement('canvas'); c.width = 960; c.height = 540; c.getContext('2d').drawImage(canvas, 0, 0, 960, 540); src = c.toDataURL('image/jpeg', .74);
      } finally { [at, mode, cur, look, clear, active, cssW, cssH, frame, hovered] = keep; Object.assign(free, f0); still_ = false; if (roomOf !== wasRoom) setRoom(wasRoom); aimStates(); stF.set(s0); settle(0); settling = true; if (active) shadowDirty = true; targets(); draw(); wake(); }
      return src;
    },
    look(yaw, pitch) { if (mode !== 'seat') return; free.ty = clamp(yaw, -1.75, 1.75); free.tp = clamp(pitch, -.8, .8); wake(); },
    setFrame(f) { const n = { left: 0, right: 0, top: 0, bottom: 0, ...f }; if (['left', 'right', 'top', 'bottom'].every(k => Math.abs(n[k] - frame[k]) < 1)) return; frame = n; if (!fly) { cur = goal(); lodDirty = dirty = true; wake(); } else fly.aim(); },
    resize, pause() { paused = true; cancelAnimationFrame(raf); raf = 0; }, resume() { if (!paused) return; paused = false; dirty = lodDirty = true; wake(); },
    dispose() { paused = true; cancelAnimationFrame(raf); fly?.done(false); on.forEach(([t, n, f, o]) => t.removeEventListener(n, f, o)); for (const k in T_) [].concat(T_[k]).forEach(t => t.dispose()); scene.traverse(o => { o.geometry?.dispose(); o.material?.dispose?.(); }); r.dispose(); },
    // for checks and pictures
    _: { pick: (x, y) => { const s = pick(x, y); return s && (s.suite ? s.suite.id : s.stand ? s.sec : [s.sec, s.row, s.n]); }, draw: (t = time) => { time = t; draw(); }, get cam() { return posed(cur); }, freeze(c, L) { cur = c; Object.assign(look, L || {}); mode = 'moving'; lodDirty = true; }, step(sec) { for (let t = 0; t < sec; t += 1 / 60) { if (fly) fly.step(1 / 60); settle(1 / 60); } lodDirty = true; draw(); }, get info() { return { ...stats, ...counts, q, w, h, scale }; }, look, get lookNow() { return look; }, set quality(v) { q = v; qs = Q[v]; targets(); }, U },
  };
  useShow(show, built[show] = buildShow(show, first)); resize(); if (cssW === 2) targets(); booted = true; cur = goal(); look = lookOf(at); aimStates(); settle(0, true); draw(); onProgress(1); wake();
  return world;
}
