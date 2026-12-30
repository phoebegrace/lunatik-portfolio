/* snake-layer.js
 * The filmed snake as a layer in a three.js scene. Needs snake.js on the page (window.Snake).
 *
 *   import * as THREE from 'three';
 *   import { createSnakeLayer } from './snake-layer.js';
 *   const snake = createSnakeLayer(THREE, { camera, dom: renderer.domElement, width: 6 });
 *   scene.add(snake.group);                 // origin: where the branch passes under the body; faces +z
 *   each frame: snake.update(dt);           // moves the head, uploads the picture only when it changed
 *
 * options
 *   width     world width of the whole 1200 px picture (the snake itself takes 56% of it)
 *   branch    true: the filmed branch, with the shading the coils throw on it. false: put your own there
 *   tone      what the renderer does to colours afterwards: 'none' or 'aces' (three's ACESFilmicToneMapping).
 *             With 'aces' the footage is passed through the inverse first, so it leaves the screen as filmed.
 *   exposure  function returning renderer.toneMappingExposure, only for 'aces'
 *   depth     true: writes depth where the picture is solid, for fog, mist and depth of field
 *   branchSrc, branchRect   another branch picture in frames/ and where it lies, in picture px (x, y, w, h)
 *   light     GLSL with vec3 snakeLight(vec3 c, vec3 world, vec2 uv); uniforms: extra uniforms for it
 *   snake     options for Snake.mountTexture (lite, follow, ...)
 */
const ORIGIN = [628, 336];                 // picture px

const VERT = /* glsl */`
varying vec2 vUv; varying vec3 vWorld;
void main() { vUv = uv; vWorld = (modelMatrix * vec4(position, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const FRAG = /* glsl */`
uniform sampler2D map; uniform vec2 uTexel;
uniform vec3 uTint, uLift, uRim, uFogColor; uniform vec2 uRimDir; uniform float uFog, uExposure, uOpacity, uSat;
varying vec2 vUv; varying vec3 vWorld;
vec3 toLinear(vec3 c) { return mix(c / 12.92, pow((c + 0.055) / 1.055, vec3(2.4)), step(0.04045, c)); }
#ifdef TONE_ACES
// exact inverse of three's ACESFilmicToneMapping
vec3 untone(vec3 y) {
  y = min(y, vec3(0.96));
  y = mat3(0.643038, 0.059269, 0.005962, 0.311187, 0.931436, 0.063929, 0.045775, 0.009295, 0.930118) * y;
  y = clamp(y, 0.0, 0.97);
  vec3 a = 1.0 - 0.983729 * y, b = 0.0245786 - 0.4329510 * y, c = -0.000090537 - 0.238081 * y;
  vec3 x = (-b + sqrt(max(b * b - 4.0 * a * c, 0.0))) / (2.0 * a);
  x = mat3(1.764741, -0.147028, -0.036337, -0.675778, 1.160252, -0.162436, -0.088963, -0.013224, 1.198773) * x;
  return max(x, 0.0) * 0.6 / uExposure;
}
#endif
// LIGHT_HOOK
void main() {
  vec4 t = texture2D(map, vUv);                       // premultiplied, still display values: divide first, then decode
  if (t.a < 0.004) discard;
  vec3 c = toLinear(clamp(t.rgb / t.a, 0.0, 1.0));
  float l = dot(c, vec3(0.2126, 0.7152, 0.0722));
  c = mix(vec3(l), c, uSat) * uTint + uLift * (1.0 - l);
  // light from the scene on the rim: the blurred outline stands in for the way the skin turns away
  if (uRim.r + uRim.g + uRim.b > 0.0) {
    vec2 d = uTexel * 7.0;
    vec2 g = vec2(texture2D(map, vUv + vec2(d.x, 0.0), 2.5).a - texture2D(map, vUv - vec2(d.x, 0.0), 2.5).a,
                  texture2D(map, vUv + vec2(0.0, d.y), 2.5).a - texture2D(map, vUv - vec2(0.0, d.y), 2.5).a);
    c += uRim * max(dot(-g, uRimDir), 0.0) * (0.25 + 1.5 * l);
  }
  #ifdef HAS_LIGHT
  c = snakeLight(c, vWorld, vUv);
  #endif
  c = mix(c, uFogColor, uFog);
  #ifdef TONE_ACES
  c = untone(c);
  #endif
  float a = t.a * uOpacity;
  gl_FragColor = vec4(c, 1.0);
  #ifdef TO_SCREEN
  #include <tonemapping_fragment>
  #endif
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a);
}`;

export function createSnakeLayer(THREE, opt) {
  const o = Object.assign({ width: 6, branch: true, tone: 'none', depth: true, light: '', branchSrc: 'branch.webp', branchRect: [0, 242, 1280, 210], uniforms: null, snake: {} }, opt);
  const S = o.Snake || window.Snake, cam = o.camera, dom = o.dom, unit = o.width / 1200;
  const group = new THREE.Group(), body = new THREE.Group();
  group.name = 'snake'; group.add(body);
  const toLocal = (x, y, z = 0) => new THREE.Vector3((x - ORIGIN[0]) * unit, (ORIGIN[1] - y) * unit, z);
  const uniforms = {                       // shared by snake and branch
    uTint: { value: new THREE.Color(1, 1, 1) },      // multiplies the footage (linear)
    uLift: { value: new THREE.Color(0, 0, 0) },      // a little light in the dark parts: scene ambient
    uSat: { value: 1 },
    uRim: { value: new THREE.Color(0, 0, 0) },       // colour and strength of scene light on the outline
    uRimDir: { value: new THREE.Vector2(0, 1) },     // where that light comes from, in the picture plane, y up
    uFogColor: { value: new THREE.Color(0, 0, 0) }, uFog: { value: 0 },
    uOpacity: { value: 1 }, uExposure: { value: 1 }
  };
  if (o.uniforms) Object.assign(uniforms, o.uniforms);   // more uniforms for the light hook

  function part(texture, rect, w, h, order) {
    const m = new THREE.ShaderMaterial({
      vertexShader: VERT, fragmentShader: o.light ? FRAG.replace('// LIGHT_HOOK', o.light) : FRAG,
      uniforms: Object.assign({ map: { value: texture }, uTexel: { value: new THREE.Vector2(1 / w, 1 / h) } }, uniforms),
      defines: Object.assign({}, o.tone === 'aces' ? { TONE_ACES: 1 } : null, o.tone === 'aces' ? { TO_SCREEN: 1 } : null, o.light ? { HAS_LIGHT: 1 } : null),
      transparent: true, premultipliedAlpha: true, depthWrite: false, toneMapped: o.tone === 'aces'
    });
    const geo = new THREE.PlaneGeometry(rect[2] * unit, rect[3] * unit), mesh = new THREE.Mesh(geo, m);
    mesh.position.copy(toLocal(rect[0] + rect[2] / 2, rect[1] + rect[3] / 2));
    const dm = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: texture, alphaTest: 0.5, side: THREE.DoubleSide });
    mesh.customDepthMaterial = dm;         // cut-out shadow: set mesh.castShadow = true if a light should see it
    if (o.depth) {
      const solid = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ map: texture, alphaTest: 0.6, colorWrite: false, transparent: true,
        polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 }));
      solid.renderOrder = order - 0.5; mesh.add(solid); mesh.userData.solid = solid;
    }
    mesh.renderOrder = order;              // branch depth, branch, snake depth, snake: soft edges always have the branch behind them
    return mesh;
  }
  function setup(tx) {
    tx.colorSpace = THREE.NoColorSpace; tx.premultiplyAlpha = true;
    tx.generateMipmaps = true; tx.minFilter = THREE.LinearMipmapLinearFilter; tx.magFilter = THREE.LinearFilter;
    tx.anisotropy = 4; return tx;
  }

  // where the resting head is on the page, for the pointer: works for any camera, tilt, or CSS zoom of the canvas
  const v = new THREE.Vector3();
  function screen(x, y, r) {
    v.copy(toLocal(x, y)); group.localToWorld(v); v.project(cam);
    return [r.left + (v.x * 0.5 + 0.5) * r.width, r.top + (0.5 - v.y * 0.5) * r.height, v.z];
  }
  function head() {
    const p = S.picture(); if (!p) return null;
    const r = dom.getBoundingClientRect(); if (!r.width) return null;
    group.updateWorldMatrix(true, false);
    const [ax, ay] = p.anchor, a = screen(ax, ay, r); if (a[2] > 1) return null;
    const e = screen(ax + 60, ay, r), w = screen(ax - 60, ay, r), n = screen(ax, ay - 60, r), s = screen(ax, ay + 60, r);
    const right = [(e[0] - w[0]) * 10, (e[1] - w[1]) * 10], down = [(s[0] - n[0]) * p.height / 120, (s[1] - n[1]) * p.height / 120];
    return { x: a[0], y: a[1], w: Math.hypot(right[0], right[1]), right, down };
  }

  S.mountTexture(o.element || dom, Object.assign({}, o.snake, { head }));
  const T = S.texture, tex = setup(new THREE.CanvasTexture(T.canvas));
  const CROP = [224, 40, 808, 584], BR = o.branchRect;
  const snakeMesh = part(tex, CROP, T.width, T.height, 2);
  snakeMesh.visible = false; body.add(snakeMesh);
  let branchMesh = null, branchReady = Promise.resolve();
  if (o.branch) {
    const bt = setup(new THREE.Texture());
    branchMesh = part(bt, BR, BR[2], BR[3], 1); branchMesh.position.z = -0.004 * o.width; branchMesh.visible = false;
    group.add(branchMesh);
    branchReady = new Promise((res) => {
      const im = new Image(); im.crossOrigin = 'anonymous';
      im.onload = () => { bt.image = im; bt.needsUpdate = true; branchMesh.visible = true; res(); }; im.onerror = () => res();
      im.src = S.config.base + o.branchSrc;
    });
  }

  return {
    group, snakeMesh, branchMesh, texture: tex, uniforms, toLocal, head,
    /** resolves when the snake is on the texture and the branch is loaded */
    ready: Promise.all([S.ready, branchReady]),
    /** the snout in world space, about 15 picture px accurate */
    snout(target = new THREE.Vector3()) { const h = S.head(); if (h) { target.copy(toLocal(h.x, h.y)); group.localToWorld(target); } return target; },
    update(dt) {
      if (o.exposure) uniforms.uExposure.value = o.exposure();
      S.update(dt);
      if (T.dirty) { tex.needsUpdate = true; T.dirty = false; snakeMesh.visible = true; }
      // breathing: the plane swells from the branch, which stays where it is
      const sx = 1 + T.breath * 0.45, sy = 1 + T.breath, c = toLocal(600, 0.55 * 640);
      body.scale.set(sx, sy, 1); body.position.set(c.x * (1 - sx), c.y * (1 - sy), 0);
    }
  };
}
