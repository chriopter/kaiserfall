// The view: the 3D map in the look of an early-2000s strategy game (three.js), the HUD and the human player's input.
// The rules live in game.js; the land, the sea, the figures, the effects and the HUD's drawn parts in gfx/.
//
//   click ──▶ pick territory ──▶ reinforce: place │ attack: select, then roll (at once) │ fortify: select, then move
//                                      │
//                                      ▼
//   refresh() ── owner tints, borders, figures, labels, HUD, minimap ──▶ the computer players' turns (runAI)
//
//   per frame: camera (drag, wheel, WASD / arrows, screen-edge pan) ─ highlights ─ rings ─ turrets ─ effects ─ ambient
//              life ─ waves ─ minimap frame
//
// The effects are cosmetic and never wait: the game state and the dice result are there at once, the explosions play
// beside them (gfx/fx.js). "Effekte: hoch / niedrig / aus" is remembered; a slow machine falls from high to low itself.
//
// Nothing is tied to the board's size: camera, fog, sea, minimap and figure size derive from SQ3 * COLS and 1.5 * ROWS.
//
// === scene ===  === camera ===  === board ===  === labels ===  === hud ===  === effects ===  === input ===  === turns ===  === loop ===
import { $t, locale } from './lang/t.js';
import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';
import { bot, level as strength } from './site/bots.js?v=6';
import { playerCard } from './site/playercard.js';
import { kindred } from './maps/index.js?v=10';
import { NO_CARDS, percent, setWorth } from './site/bonus.js?v=2';
import { showTape } from './gfx/tape.js?v=2';
import * as G from './game.js?v=17';
import { clamp, dashedRing } from './gfx/geo.js?v=15';
import { buildTerrain, GLOW } from './gfx/terrain.js?v=26';
import { placeLabels, drawSigns } from './gfx/labels.js?v=3';
import { Plan } from './gfx/plan.js';
import { Claims, Zones, outline } from './gfx/claim.js';
import { Battles } from './gfx/battle.js?v=19';
import { makeWater } from './gfx/water.js?v=19';
import { FX, PSCALE, PARTICLES, cue } from './gfx/fx.js?v=15';
import { Ambient } from './gfx/ambient.js?v=18';
import { Army } from './gfx/units.js?v=17';
import { banter } from './gfx/banter.js?v=4';
import { Minimap, dieSVG, ICON } from './gfx/hud.js?v=22';
import { Near, DOWN } from './gfx/near.js';
import { noiseUniform } from './gfx/ground.js?v=1';
import { Dive, Scale } from './gfx/dive.js';
import { daylight } from './gfx/daylight.js?v=14';
import * as UI from './gfx/ui.js?v=32';
import { Pace, storedLevel, storeLevel, fpsMeter } from './gfx/pace.js?v=1';
import { quiet, warm, rewarm, idly } from './gfx/warm.js';
import { GpuClock } from './gfx/gpu.js';
import { Still, Smooth } from './gfx/still.js';
import { Planet } from './gfx/planet.js';
import { now, since, together } from './site/clock.js?v=1';
import { familyOf } from './maps/families.js?v=1';

/** the tutorial leads this game (tutorial/tutorial.js), on its own little map; else null */
const tutor = G.MAP === 'tutorial' ? await import('./tutorial/tutorial.js?v=13') : null;

const $ = id => document.getElementById(id);

// === scene ===
const THEME = G.MAP_DATA?.theme || null, [SKY, ZENITH] = THEME?.sky || ['#7d9fc2', '#3d6fb8'];      // a fictional map's look (maps/README.md); the haze at the horizon, the sky above
const renderer = new THREE.WebGLRenderer({ canvas: $('board'), antialias: false });      // smoothed by gfx/still.js; which graphics card a laptop takes is its own choice: the large one is loud
let pixelCap = /[?&]sim=1(&|$)/.test(location.search) ? 2 : Math.min(innerWidth, innerHeight) < 700 ? 1.25 : 1.75;      // sim: the small board on the table's page
renderer.setPixelRatio(Math.min(devicePixelRatio, pixelCap));
const SOFT = (() => { try { const gl = renderer.getContext(), e = gl.getExtension('WEBGL_debug_renderer_info'); return !!e && /swiftshader|llvmpipe|software|basic render/i.test(String(gl.getParameter(e.UNMASKED_RENDERER_WEBGL))); } catch { return false; } })();      // no graphics card behind WebGL
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.06;
// one shadow map from the sun over what the camera sees; it is redrawn only when something in it changed
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; quiet(renderer);
// what casts the shadows are the plain models: at that size nobody sees a difference, and the fine ones are drawn once, not twice. Called by three.js
// between the choice of what is drawn and the drawing, so the picture itself keeps its fine models
const plainShadows = () => { const cast = renderer.shadowMap.render.bind(renderer.shadowMap); renderer.shadowMap.render = (...a) => {
  if (!renderer.shadowMap.needsUpdate || !a[0].length) return cast(...a);      // (no lights: a sheet by itself, gfx/still.js)
  const part = splitNow; split();                      // everything casts its shadow, also into a layer of what stands alone
  const pairs = [[battles.fine, battles.plain], ...board ? [[board.army.hiG, board.army.loG]] : []].filter(([fine]) => fine.visible);
  for (const [fine, plain] of pairs) { fine.visible = false; plain.visible = true; }
  try { cast(...a); } finally { for (const [fine, plain] of pairs) { fine.visible = true; plain.visible = false; } still.bind(); booth.sheet.bind(); if (part !== undefined) split(part); }
}; };
plainShadows();
const scene = new THREE.Scene();
scene.background = new THREE.Color(SKY);
scene.fog = new THREE.Fog(SKY, 100, 300);
// the parts of a picture (gfx/still.js): the 'land' with all that stands, the 'sea', the 'rest', which moves; nothing: all of it
const still = new Still(renderer, scene), away = []; let splitNow, seaAt = 0, growing = 0, landAt = 0, flows = 0, below = null;      // below: what stands and what moves down there (gfx/near.js), or null
let standers = [], movers = [], partsOf = '', partsFor = null;
/** what of the board stands and what moves; asked three times a picture, gathered anew only when it is another board or there is more or less on it */
function gather() {
  const lanes = ambient.board.children, { hiG, loG, crowd } = board.army, key = [lanes, hiG.children, loG.children].map(l => l.length + ':' + l[0]?.id + ':' + l.at(-1)?.id).join() + crowd?.group.id; if (key === partsOf && board === partsFor) return; partsOf = key; partsFor = board;
  movers = [fx.scorches, fx.rings, fx.points, ambient.sky, battles.group, board.sel, board.tgt, ...board.army.flying, ...lanes.filter(o => o.userData.moves)];
  standers = [sky, water.bed, board.land.group, ...board.army.standing, ...lanes.filter(o => !o.userData.moves)];
}
const setAside = list => { for (const o of list) if (o.visible) { o.visible = false; away.push(o); } };
function split(part) {
  splitNow = part; for (const o of away) o.visible = true; away.length = 0; water.uniforms.uPart.value = part === undefined ? 0 : part === 'land' ? 1 : 2; if (board) board.land.paint.uMark.value = part === 'land' && !below ? 1 : 0;
  if (part === undefined) return;
  gather();
  if (part !== 'rest') { setAside(movers); if (below) setAside(below.moves); }
  if (part !== 'land') { setAside(part === 'rest' && below ? standers.filter(o => o !== sky) : standers);      /* (the clouds go on behind it all) */ if (below) setAside(below.stands); }
  if (part === 'rest' && water.mesh.visible) { water.mesh.visible = false; away.push(water.mesh); }
}
// The film beside the game (story/board.js) draws with the game's graphics context: models, pictures and shaders are there once. It is drawn on a surface of its own, goes
// through a corner of the game's canvas into the film's (from graphics memory to graphics memory), and the board's picture then covers that corner before anybody sees it
const booth = {
  renderer, sheet: new Smooth(renderer), next: null, now: false, stained: false,
  /** next(now): the small film's picture, right before the board's */
  turn(now) { const f = this.next; if (!f) return; this.next = null; this.now = true; try { f(now); } finally { this.now = false; } },
  /** the board zooms: every picture belongs to it. The small film's time goes on, its next picture waits */
  get busy() { return zooming(); },
  /** the largest picture there can be */
  get room() { return renderer.domElement; },
  /** draw() once for the film's canvas (`pen`: its 2D context) */
  shoot(pen, draw) {
    if (renderer.getContext().isContextLost()) return;
    const { width: w, height: h } = pen.canvas, k = renderer.getPixelRatio(), light = renderer.toneMappingExposure, was = renderer.getViewport(new THREE.Vector4()), { sheet } = this, due = renderer.shadowMap.needsUpdate;
    sheet.size(w, h); sheet.on = true; sheet.bind(); renderer.toneMappingExposure = 1.06;
    try { renderer.setViewport(0, 0, w / k, h / k); draw(); } finally { renderer.setViewport(was); renderer.toneMappingExposure = light; sheet.end(); if (due) shadowDirty = true; }
    pen.drawImage(renderer.domElement, 0, renderer.domElement.height - h, w, h, 0, 0, w, h); this.stained = true;
    if (!this.now && !unseen() && board) this.clean();
  },
  /** the board's own picture again, at once */
  clean() { if (!this.stained) return; drawnAt = performance.now(); drawScene(drawnAt, 0); },
  /** the film is over */
  leave() { this.clean(); if (!this.next) this.sheet.size(1, 1); },
  /** what the game needs as well: geometries, materials and pictures the film must leave alone when it goes */
  kept() {
    const all = new Set(); scene.traverse(o => { if (o.geometry) all.add(o.geometry); for (const m of [o.material].flat()) if (m) { all.add(m); for (const t of [m.map, ...Object.values({ ...m.uniforms, ...renderer.properties.get(m).uniforms }).map(u => u?.value)]) if (t?.isTexture) all.add(t); } });
    return all;
  },
};
/** the corner of the canvas in which the layer is out of date: [x, y, w, h], 'all', or null: nowhere */
const worn = new THREE.Vector3(); let fought = null;
function wear() {
  if (!board.land.touched.size && !board.army.touched.size && !(renderer.shadowMap.needsUpdate && sun.castShadow)) return null;
  const lands = [board.land.touched, board.army.touched], S = board.S, W2 = still.w, H2 = still.h; let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const box = (a, c, b, d, high) => { for (const x of [a, b]) for (const z of [c, d]) for (const y of [-.5, high]) { worn.set(x, y, z).project(camera); x0 = Math.min(x0, worn.x); x1 = Math.max(x1, worn.x); y0 = Math.min(y0, worn.y); y1 = Math.max(y1, worn.y); } };
  for (const set of lands) { for (const i of set) box(...extent(i), 4 + 2 * S); set.clear(); }
  // the men who fight cast shadows on the land: round them now, and round where they were
  if (renderer.shadowMap.needsUpdate && sun.castShadow) {
    let now = null; for (const a of battles.actors) { now ||= [Infinity, Infinity, -Infinity, -Infinity]; now[0] = Math.min(now[0], a.x); now[1] = Math.min(now[1], a.z); now[2] = Math.max(now[2], a.x); now[3] = Math.max(now[3], a.z); }
    for (const b of [now, fought]) if (b) box(b[0] - 2.5 * S, b[1] - 2.5 * S, b[2] + 2.5 * S, b[3] + 2.5 * S, 4 + 2 * S); fought = now;
  }
  if (x0 === Infinity) return null;
  const px = v => Math.round((v + 1) / 2 * W2), py = v => Math.round((v + 1) / 2 * H2), a = clamp(px(x0) - 3, 0, W2), b = clamp(py(y0) - 3, 0, H2), w = clamp(px(x1) + 3, 0, W2) - a, h = clamp(py(y1) + 3, 0, H2) - b;
  return w < 1 || h < 1 ? null : w * h > 0.7 * W2 * H2 ? 'all' : [a, b, w, h];
}
/** a land's extent with its shadows: [x0, z0, x1, z1] */
function extent(i) {
  const b = board.terr[i]; if (b.extent) return b.extent; let x0 = Infinity, z0 = Infinity, x1 = -Infinity, z1 = -Infinity;
  for (const [c, r] of state.terr[i].cells) { const { x, z } = G.cellPos(c, r); x0 = Math.min(x0, x); z0 = Math.min(z0, z); x1 = Math.max(x1, x); z1 = Math.max(z1, z); }
  return (b.extent = [x0 - 2.5, z0 - 2.5, x1 + 2.5, z1 + 2.5]);
}
/** the land looks different everywhere */
function stale() { still.valid = false; }
THREE.DefaultLoadingManager.onLoad = stale;            // a picture has come after all
renderer.domElement.addEventListener('webglcontextrestored', () => { plainShadows(); gpu.reset(); near?.anew(); shadowDirty = true;      /* three.js has made a new shadow map */ shadowKey = ''; stale(); stir(); });
const W = G.SQ3 * G.COLS, D = 1.5 * G.ROWS, CX = W / 2, CZ = D / 2;
/** where the camera stands with the whole board in sight: over the middle of the land between the bars (=== camera ===) */
const home = { x: CX, z: CZ };
const camera = new THREE.PerspectiveCamera(42, 1, 0.5, 2000);
const closeCam = new THREE.PerspectiveCamera(43, 2, 0.06, 2000);
camera.layers.enable(1); // tactical counters and selection marks stay out of the close-up
const hemi = new THREE.HemisphereLight('#e6efff', '#3a3424', 1.7);
scene.add(hemi);
const sun = new THREE.DirectionalLight('#fff0d0', 2.3);
sun.position.set(CX - 0.45 * W, 0.8 * W, CZ + 0.4 * W);
sun.target.position.set(CX, 0, CZ);
scene.add(sun, sun.target);

sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.06;
// the sky: a dome around the camera, hazy at the horizon, blue above, a glow where the sun stands
const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 12), new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { uHorizon: { value: new THREE.Color(SKY) }, uZenith: { value: new THREE.Color(ZENITH) }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uNoise: noiseUniform(), uClouds: { value: 0 }, uStars: { value: 0 }, uNight: { value: 0 }, uTime: { value: 0 } },
  vertexShader: `varying vec3 vDir;
    void main() { vDir = position; vec4 p = modelViewMatrix * vec4(position, 0.0); gl_Position = projectionMatrix * vec4(p.xyz, 1.0); gl_Position.z = gl_Position.w; }`,
  fragmentShader: `uniform vec3 uHorizon, uZenith, uSunDir, uSunCol; uniform sampler2D uNoise; uniform float uClouds, uStars, uNight, uTime; varying vec3 vDir;
    // heaped clouds on a ceiling high above: how thick they are there
    float heap(vec2 p) { vec4 a = texture2D(uNoise, p * 0.16), b = texture2D(uNoise, p * 0.61 + 0.3), c = texture2D(uNoise, p * 2.3); return a.r * 0.56 + b.r * 0.28 + c.r * 0.16; }
    void main() {
      vec3 d = normalize(vDir);
      vec3 c = mix(uHorizon, uZenith, smoothstep(0.0, 0.6, d.y));
      float s = max(dot(d, uSunDir), 0.0);
      if (uClouds > 0.0) {                                  // seen from the ground: paler towards the horizon, and clouds with a light and a shaded side
        c = mix(c, mix(mix(uHorizon, vec3(0.80, 0.88, 0.96) * uSunCol, 0.62 * (1.0 - 0.85 * uNight)), uZenith * 1.05, pow(clamp(d.y, 0.0, 1.0), 0.42)), uClouds);
        if (d.y > 0.015) { vec2 p = d.xz / (d.y + 0.11) * 0.62 + vec2(uTime * 0.0016, uTime * 0.0005); float h = heap(p), to = heap(p + normalize(uSunDir.xz) * 0.05), k = smoothstep(0.50, 0.66, h) * smoothstep(0.015, 0.14, d.y); vec3 lit = mix(vec3(0.50, 0.56, 0.66), vec3(1.02, 1.0, 0.96), clamp(0.62 + (h - to) * 5.0 - (h - 0.5) * 1.3, 0.0, 1.0)) * uSunCol * (1.0 - 0.72 * uNight); c = mix(c, lit, k * 0.92 * uClouds); }
      }
      if (uStars > 0.0 && d.y > -0.05) {                     // stars, fewer near the horizon; at night the light that shines is the moon's
        vec3 q = d * 80.0, at = floor(q); float h = fract(sin(dot(at, vec3(12.9898, 78.233, 37.719))) * 43758.5453), n = step(0.982, h) * (1.0 - smoothstep(0.05, 0.34, length(fract(q) - 0.5))) * (0.35 + 0.65 * fract(h * 917.0));
        c += uStars * n * vec3(0.85, 0.92, 1.0) * smoothstep(-0.05, 0.25, d.y) * (1.0 - 0.8 * uClouds * smoothstep(0.5, 0.66, heap(d.xz / (d.y + 0.11) * 0.62 + vec2(uTime * 0.0016, uTime * 0.0005)))) + uNight * vec3(0.9, 0.93, 1.0) * smoothstep(0.99935, 0.9996, s);
      }
      c += uSunCol * (pow(s, 90.0) * 0.6 + pow(s, 9.0) * 0.14);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }` }));
sky.frustumCulled = false; sky.renderOrder = -100;
scene.add(sky);

// the time of day: one day in DAY_S seconds, starting in the morning; the lights, the sky, the sea and the haze follow
// it (gfx/daylight.js). It is set twice a second, not every frame. With the effects off the sun stands still at noon.
let dayFixed = null;                   // a test may hold the clock: window.bollwerk.setDay(0..1 | null)
// Night falls only where it decided something: Hannibal's torches on the oxen and the burning camps at Utica; Wolfe's
// landing below Québec. Everywhere else it stays noon.
const NIGHTS = ['mittelmeer', 'nordamerika'];
const DAY_S = 420, DAY_START = 0.14, SKY_DAY = new THREE.Color(SKY), SKY_NIGHT = new THREE.Color('#2b3c63'), ZEN_DAY = new THREE.Color(ZENITH), ZEN_NIGHT = new THREE.Color('#0b1430');
const sunDir = new THREE.Vector3(-0.45, 0.8, 0.4).normalize();
let shadowDirty = true, dayAt = -1, dayShown = -1, dark = 0;      // dark: how much of a night it is, 0 .. 1
function setDaylight(t) {
  const d = daylight(t); dark = d.night;
  sunDir.set(d.dir[0], d.dir[1], d.dir[2]).normalize();
  sun.color.setRGB(d.sun[0], d.sun[1], d.sun[2]); sun.intensity = 2.85;
  hemi.color.setRGB(d.amb[0] / 0.66, d.amb[1] / 0.66, d.amb[2] / 0.66); hemi.intensity = 1.55;
  scene.background.copy(SKY_DAY).lerp(SKY_NIGHT, d.night); scene.fog.color.copy(scene.background);
  sky.material.uniforms.uHorizon.value.copy(scene.background); sky.material.uniforms.uZenith.value.copy(ZEN_DAY).lerp(ZEN_NIGHT, d.night);
  sky.material.uniforms.uSunDir.value.copy(sunDir); sky.material.uniforms.uSunCol.value.copy(sun.color);
  water.uniforms.uFog.value.copy(scene.background); water.setLight(sun, sunDir, hemi);
  water.uniforms.uSky.value.copy(sky.material.uniforms.uZenith.value).lerp(scene.background, 0.45);
  shadowDirty = true; stale();
}
/** the shadow map covers what the camera sees; the light moves with the view in steps, so the edges do not crawl */
let shadowKey = '', shadowAt = 0;
function fitShadow(dist) {
  if (!sun.castShadow) return;
  const low = deep(dist), cam = sun.shadow.camera, r = low ? Math.max(14 / near.M, Math.min(14, dist * 1.5)) : clamp(dist * 0.8, 14, Math.max(W, D) * 0.62), L = low ? r * 6 : 2 * Math.max(W, D);
  if (Math.abs(cam.right - r) > r * 0.05) { cam.left = -r; cam.right = r; cam.top = r; cam.bottom = -r; cam.near = low ? r : 1; cam.far = 2 * L; sun.shadow.normalBias = low ? r * 0.004 : 0.06; cam.updateProjectionMatrix(); }
  if (shadowKey && performance.now() - shadowAt < (performance.now() - movedAt <= 250 && !shadowsCoarse ? 30 : dist > 45 ? 160 : 66)) return;      // a moving view redraws them 30 times a second, a fight 15 times, from afar six: the land round it is drawn anew with them (gfx/still.js)
  const step = cam.right / 128, tx = Math.round(controls.target.x / step) * step, tz = Math.round(controls.target.z / step) * step;
  const ty = low ? controls.target.y : 0, key = low ? [tx / step, tz / step, cam.right / step, ty / step].map(Math.round).join() : tx.toFixed(2) + ',' + tz.toFixed(2) + ',' + cam.right.toFixed(1);
  if (key !== shadowKey || shadowDirty) {
    shadowKey = key; shadowDirty = false; shadowAt = performance.now();
    sun.target.position.set(tx, ty, tz); sun.position.set(tx + sunDir.x * L, ty + sunDir.y * L, tz + sunDir.z * L); sun.updateMatrixWorld(); sun.target.updateMatrixWorld();
    renderer.shadowMap.needsUpdate = true;
  }
}
const water = makeWater(W, D, SKY, THEME);
scene.add(water.bed, water.mesh);
const fx = new FX(scene), ambient = new Ambient(scene, W, D, fx, THEME), battles = new Battles(scene, fx);

// === camera ===
// The strategy camera: tilted, looking north. Drag pans over the ground, the right button turns, the wheel zooms to the
// cursor; WASD / the arrow keys and the mouse at the screen's edge pan too.
const TILT = 0.55;                       // the start angle from the vertical
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;           // a short glide; its factor is set from the frame time (=== loop ===)
controls.zoomSpeed = 1.7; controls.panSpeed = 1.15; controls.rotateSpeed = 0.9;
controls.screenSpacePanning = false;
controls.zoomToCursor = true;
controls.minPolarAngle = 0.12; controls.maxPolarAngle = Math.PI * 0.42;
controls.mouseButtons = { LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
controls.touches = { ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN };
controls.minDistance = 0.8;                // near enough to see the men of a territory (gfx/crowd.js)
const TILT_NEAR = 7;                     // the tilt keeps its old curve from here out; nearer it holds its flattest angle
// below the board (gfx/near.js): the same zoom goes on to the ground in the map's true measure; not without a graphics card
let near = null, planet = null, overviewMax = 100;
const scale = new Scale([$t`Übersicht`, () => toOverview()]), deep = d => near?.ready && !plan.on && d < DOWN, dive = new Dive(camera, controls, { groundY: (x, z) => near && !plan.on ? near.groundY(x, z) : 0, get ceiling() { return near && !plan.on ? near.ceiling : 4; } }, () => [!near || plan.on ? 0.8 : near.ready ? near.floor(controls.target.x, controls.target.z) : DOWN * 1.02, controls.maxDistance], () => near && !near.ready);
const toOverview = () => { if (!near && !planet) return; foot?.off(true); touched = true; glide = null; dive.fly(false); dive.goal = wholeView(); stir(); };
/** towards the ground the view lifts to the horizon, whatever angle it has above */
const STEEP = 0.7;                     // from the vertical: so one looks down until the ground is near; then, between 800 m and a man's height, the horizon comes
let ownTilt = 0;                       // how much the player has tilted the view himself down there: it stays while he zooms on, until he is back on the board
const lift = (phi, d) => { if (!deep(d)) { ownTilt = 0; return phi; } const D = d * near.M, s = (from, to, x) => { const t = clamp(Math.log(from / x) / Math.log(from / to), 0, 1); return t * t * (3 - 2 * t); }, top = phi + (STEEP - phi) * s(DOWN, Math.max(2, 4000 / near.M), d); return clamp(Math.min(top + (1.48 - top) * s(1060, 32, D), Math.max(STEEP, Math.acos(Math.min(1, 1.9 / D)))) + ownTilt, 0.05, 1.5); };
const wholeAt = {};                    // for each view (VIEWS) the distance from which the whole land is in the picture
let fit = 100, placed = false, touched = false;      // touched: somebody has moved the view; until then it keeps the whole map in the picture

/** the distance from which every territory stands free between the top bar and what lies at the bottom (the bar, its tabs,
 *  the order's line: FOOT), and the point to look at for it (home) */
const FOOT = (w, h) => w > 960 && h > 550 ? 84 : 54, HEAD = 58;      // px; HEAD: a counter over the northernmost land, and some air above it
let reach = null;                      // the land's outline, as far as the camera needs it: [x, z] of the cells at the edge of every row
function fitDistance(w, h, barH, hudH, phi = TILT) {
  reach ||= (() => { const rows = new Map(); for (const t of state.terr) for (const [c, r] of t.cells) { const { x, z } = G.cellPos(c, r), o = rows.get(r) || rows.set(r, [x, x, z]).get(r); o[0] = Math.min(o[0], x); o[1] = Math.max(o[1], x); } return [...rows.values()].flatMap(([a, b, z]) => [[a - 1, z], [b + 1, z]]); })();
  const tv = Math.tan(camera.fov * Math.PI / 360), th = tv * w / h, mid = (barH + h - hudH) / 2;              // mid: the row of the picture's centre (setViewOffset)
  const top = Math.max(0.08, (mid - barH - HEAD) / (h / 2)), low = Math.max(0.08, (h - hudH - FOOT(w, h) - mid) / (h / 2)), ct = Math.cos(phi), st = Math.sin(phi);
  const xs = reach.map(p => p[0]); home.x = (Math.min(...xs) + Math.max(...xs)) / 2;
  // at a distance: how far the view may move north and south without losing a piece of land
  const room = d => {
    let lo = -Infinity, hi = Infinity, wide = true;
    for (const [x, z] of reach) {                        // y on the picture = -(z - t) ct / ((d - (z - t) st) tv), between -low and top
      lo = Math.max(lo, z - low * tv * d / (ct + low * tv * st)); hi = Math.min(hi, z + top * tv * d / (ct - top * tv * st));
    }
    const t = lo <= hi ? middle(phi, d) : 0;                        // seen from there every row must fit in the width too
    for (const [x, z] of reach) if (Math.abs(x - home.x) > 0.97 * th * (d - (z - t) * st)) wide = false;
    return lo <= hi && wide;
  };
  let a = 10, b = 20 * Math.max(W, D);
  for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (room(m)) b = m; else a = m; }
  home.z = middle(phi, b);
  return b;
}
/** the row to look at from the angle `phi` and the distance `d` so that the land has as much room above as below, between the two bars; but
 *  never under what lies at the bottom (FOOT). The picture's rows grow with it, so it is found by halving */
let level = '';                        // for which view home.z was found last
function middle(phi, d) {
  const w = innerWidth, h = innerHeight, tv = Math.tan(camera.fov * Math.PI / 360), ct = Math.cos(phi), st = Math.sin(phi), half = (h - mapTop - mapBottom) / h, head = 2 * HEAD / h, foot = 2 * FOOT(w, h) / h;
  let a = -D, b = 2 * D;
  for (let i = 0; i < 30; i++) {
    const t = (a + b) / 2; let north = -Infinity, south = Infinity;
    for (const [, z] of reach) { const y = -(z - t) * ct / (Math.max(.1, d - (z - t) * st) * tv); north = Math.max(north, y); south = Math.min(south, y); }
    if (south + half - (half - head - north) < 0 || south + half < foot) a = t; else b = t;
  }
  return (a + b) / 2;
}
function lookAt(x, z, dist) {
  controls.target.set(x, 0, z);
  camera.position.set(x, dist * Math.cos(TILT), z + dist * Math.sin(TILT));
  controls.update();
}
/** move the view so that it looks at (x, z), keeping angle and zoom */
function goTo(x, z) {
  touched = true;
  const dx = clamp(x, 0, W) - controls.target.x, dz = clamp(z, 0, D) - controls.target.z;
  controls.target.x += dx; controls.target.z += dz; camera.position.x += dx; camera.position.z += dz;
}

/** from how far a view shows the whole map, with air round it */
const wholeView = () => Math.min(overviewMax, 1.12 * (wholeAt[settings.view] || fit));
const BEYOND = .16;                    // how far past the map's edge the view may look, as a share of its length: the country round it goes on
/** the further out, the less room to move: with the whole world in the picture it stands still in the middle, at whatever angle */
function keepInside() {
  const off = camera.position.distanceTo(controls.target), dx0 = camera.position.x - controls.target.x;
  if (reach && off > fit * .6 && off <= overviewMax && Math.abs(dx0) < off * .02) {
    const phi = Math.acos(clamp((camera.position.y - controls.target.y) / off, -1, 1)), key = [off.toFixed(1), phi.toFixed(3), innerWidth, innerHeight, mapTop, mapBottom].join();
    if (key !== level) { level = key; home.z = middle(phi, off); }
  }
  const free = clamp(3 * (1.15 - camera.position.distanceTo(controls.target) / fit), 0, 1), t = controls.target, over = BEYOND * Math.max(W, D);
  const dx = clamp(t.x, home.x - (home.x + over) * free, home.x + (W + over - home.x) * free) - t.x, dz = clamp(t.z, home.z - (home.z + over) * free, home.z + (D + over - home.z) * free) - t.z;
  if (dx || dz) { t.x += dx; t.z += dz; camera.position.x += dx; camera.position.z += dz; }
}

/** near by the point looked at lies on the ground and the camera keeps above it (also above a hill between the two); the
 *  near plane comes along, so that nothing close is cut. Far out (more than 12) it is as it always was */
function hug(dt) {
  if (!board) return;
  if (deep(camera.position.distanceTo(controls.target))) return hugEarth();
  const t = controls.target, p = camera.position, d = p.distanceTo(t), w = clamp((12 - d) / 6, 0, 1), k = 1 - Math.exp(-dt * 10);
  const dy = ((w ? board.land.groundAt(t.x, t.z).y * w : 0) - t.y) * k;
  if (Math.abs(dy) > 1e-5) { t.y += dy; p.y += dy; }
  if (d < 12) {
    const mx = (p.x + t.x) / 2, mz = (p.z + t.z) / 2, low = Math.max(board.land.groundAt(p.x, p.z).y + 0.06 + 0.1 * d - p.y, 2 * (board.land.groundAt(mx, mz).y + 0.04 + 0.01 * d - (p.y + t.y) / 2));
    if (low > 0) { p.y += low; camera.lookAt(t); }
  }
  const near = clamp(d * 0.06, 0.03, 0.5);
  if (Math.abs(camera.near - near) > near * 0.1) { camera.near = near; camera.updateProjectionMatrix(); }
}

/** the same below the board: at once, and never lower than a man's eyes */
function hugEarth() {
  const t = controls.target, p = camera.position, d = p.distanceTo(t), M = near.M, dy = near.groundY(t.x, t.z) - t.y; t.y += dy; p.y += dy;
  const high = p.y - near.groundY(p.x, p.z), least = 1.7 / M + 0.02 * d; if (high < least) { p.y += least - high; camera.lookAt(t); }
  const close = clamp(Math.min(d * 0.06, Math.max(high, least) * 0.5), 0.1 / M, 0.5); if (Math.abs(camera.near - close) > close * 0.1) { camera.near = close; camera.updateProjectionMatrix(); }
}

const keys = new Set(), edge = { on: false, x: 0, y: 0 };
const PAN_KEYS = { KeyW: [0, -1], ArrowUp: [0, -1], KeyS: [0, 1], ArrowDown: [0, 1], KeyA: [-1, 0], ArrowLeft: [-1, 0], KeyD: [1, 0], ArrowRight: [1, 0] };
addEventListener('keydown', e => { if (!document.querySelector('dialog[open]:not(.small)') && PAN_KEYS[e.code] && !e.ctrlKey && !e.metaKey && !e.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) { touched = true; keys.add(e.code); e.preventDefault(); } });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); edge.on = false; });
addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { edge.on = e.buttons === 0; edge.x = e.clientX; edge.y = e.clientY; } });
document.documentElement.addEventListener('mouseleave', () => { edge.on = false; });

const _f = new THREE.Vector3();
function pan(dt) {
  if (SIM) return;
  let dx = 0, dz = 0;
  for (const k of keys) { dx += PAN_KEYS[k][0]; dz += PAN_KEYS[k][1]; }
  if (edge.on) {
    if (edge.x <= 3) dx -= 1; else if (edge.x >= innerWidth - 4) dx += 1;
    if (edge.y <= 3) dz -= 1; else if (edge.y >= innerHeight - 4) dz += 1;
  }
  if (!dx && !dz) return;
  camera.getWorldDirection(_f); _f.y = 0;
  if (_f.lengthSq() < 1e-6) _f.set(0, 0, -1);
  _f.normalize();
  const sp = camera.position.distanceTo(controls.target) * 1.15 * dt;
  const mx = (-_f.z * dx - _f.x * dz) * sp, mz = (_f.x * dx - _f.z * dz) * sp;
  controls.target.x += mx; controls.target.z += mz; camera.position.x += mx; camera.position.z += mz; dive.stop();
}

// === board ===
let state = null, board = null;        // board: {group, land, army, spots, terr: [{top, border, label, y, flash, key, tint}], picks, ...}
let colors = [];                       // the players' colours as THREE.Color

/** what the map brings along (rivers, mountain ranges, cities), its points as {x, z}: from state.map.features or G.FEATURES */
function mapFeatures() {
  const f = state.map.features || G.FEATURES || null;
  if (!f) return null;
  const pt = p => !p ? null : Array.isArray(p) ? { x: p[0], z: p[1] } : p.x !== undefined ? p : p.c !== undefined ? G.cellPos(p.c, p.r) : null;
  const line = r => ({ ...r, points: (r.points || r.cells || (Array.isArray(r) ? r : [])).map(pt).filter(Boolean) });
  return { rivers: (f.rivers || []).map(line), mountains: (f.mountains || []).map(r => r.points || r.cells || Array.isArray(r) ? line(r) : { points: [pt(r)].filter(Boolean) }), scenery: f.scenery,
           cities: (f.cities || []).map(c => ({ ...c, name: $t(c.name), ...(pt(c) || {}) })) };
}

let landCache = null;
async function buildBoard() {
  // the land is built once per map
  const t0 = performance.now(), feats = mapFeatures(), mapKey = G.COLS + 'x' + G.ROWS + ':' + state.terr.map(t => t.cells.length).join(',');
  if (!landCache || landCache.key !== mapKey) { landCache?.land.dispose(); $('phase').textContent = $t`Die Karte wird aufgebaut …`; landCache = { key: mapKey, land: await buildTerrain(G, state) }; }
  still.land(landCache.land.paint);
  const land = landCache.land, S = land.S, old = board;
  if (old?.land === land) { battles.clear(); near?.garrison(old.army, old.spots, i => colors[state.terr[i].owner]); return false; }      // the next game on the same map: the board stands, refresh() gives it its owners and armies
  const group = new THREE.Group();
  group.add(land.group);
  const spots = state.terr.map(t => land.spots(t));
  const army = new Army(state.terr.length, spots, S, land);
  army.crowd?.setLevel(crowdLevel());
  group.add(army.group);

  const signposts = new THREE.Group(); group.add(signposts);
  const terr = state.terr.map((t, i) => {
    const label = new THREE.Sprite(new THREE.SpriteMaterial({ depthTest: false, depthWrite: false, transparent: true, fog: false, toneMapped: false }));
    label.renderOrder = 10;
    label.layers.set(1);
    signposts.add(label);
    return { u: { uGlow: { value: new THREE.Color() }, uDim: { value: 1 } }, label, y: spots[i].banner.y, flash: 0, key: '', tint: new THREE.Color(), dim: 1 };
  });

  // the sea, the effects and the shipping lanes belong to this board's land
  water.setField(land.field);
  fx.setLand(land.groundAt, S, THEME?.sea);
  ambient.setBoard(land, state.map.links, S, feats, state.terr);
  battles.setBoard(land, army, S);
  land.setLevel(landLevel()); shadowDirty = true; stale();
  mini.setLand(land.raster);

  // the selection circle and the target markers lie on the ground: drawn after the land, before the figures
  const ringMat = c => new THREE.MeshBasicMaterial({ color: c, depthTest: false, depthWrite: false, fog: false });
  const sel = new THREE.Mesh(dashedRing(0.86, 1, 10, 0.72), ringMat('#ffe066'));
  const tgt = new THREE.InstancedMesh(dashedRing(0.78, 1, 4, 0.74), ringMat('#ffffff'), state.terr.length);
  sel.layers.set(1); tgt.layers.set(1);
  sel.renderOrder = tgt.renderOrder = 1; sel.visible = false; tgt.count = 0; tgt.frustumCulled = sel.frustumCulled = false;
  group.add(sel, tgt);

  near?.dispose(); near = SOFT || SIM ? null : new Near(land, G.MAP, G.MAP_DATA, feats?.cities || [], feats?.rivers || []);
  if (near) { near.setLevel(crowdLevel()); near.garrison(army, spots, i => colors[state.terr[i].owner]); near.adopt([...land.near.flora, land.near.blobs, ...ambient.board.children, ambient.shadows]); group.add(near.group); }
  planet?.dispose(); planet = SOFT || SIM ? null : Planet.forMap(G.MAP, G.MAP_DATA, state, W, D, land.raster);
  if (old) { scene.remove(old.group); old.dispose(); }
  scene.add(group);
  perf.buildMs = Math.round(performance.now() - t0);
  board = {
    group, land, army, terr, signposts, spots, sel, tgt, S, near,
    dispose() {
      army.dispose();
      for (const b of terr) { b.label.material.map?.dispose(); b.label.material.dispose(); }
      sel.geometry.dispose(); sel.material.dispose(); tgt.geometry.dispose(); tgt.material.dispose();
    },
  };
  return true;
}

// === labels ===
// Compact owner-coloured counters. gfx/labels.js places them after the camera moves.
function drawLabel(b, t) {
  const k = state.players[t.owner].color + ':' + t.armies;
  if (b.key === k) return;
  b.key = k; signNo++;
  // Keep the figures legible in the late game without stretching the type.
  const wide = 128 + 34 * clamp(String(t.armies).length - 2, 0, 3), mat = b.label.material;
  if (mat.map?.image.width !== wide) {
    const made = document.createElement('canvas'); made.width = wide; made.height = 128;
    mat.map?.dispose(); mat.map = new THREE.CanvasTexture(made); mat.map.colorSpace = THREE.SRGBColorSpace; mat.needsUpdate = true;
  }
  const cv = mat.map.image; mat.map.needsUpdate = true;
  b.labelAspect = cv.width / cv.height;
  const x = cv.getContext('2d'), col = state.players[t.owner].color;
  const plate = (inset, r) => {
    x.beginPath();
    if (x.roundRect) x.roundRect(10 + inset, 26 + inset, cv.width - 20 - 2 * inset, 76 - 2 * inset, r);
    else x.rect(10 + inset, 26 + inset, cv.width - 20 - 2 * inset, 76 - 2 * inset);
  };
  x.clearRect(0, 0, cv.width, cv.height);
  plate(0, 25); x.fillStyle = '#08121e'; x.fill();
  plate(4, 21); x.fillStyle = col; x.fill();
  const shade = x.createLinearGradient(0, 30, 0, 98);
  shade.addColorStop(0, '#09192b50'); shade.addColorStop(1, '#031020bb');
  plate(8, 17); x.fillStyle = shade; x.fill();
  x.font = 'bold 62px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillStyle = '#fff'; x.fillText(t.armies, cv.width / 2, 67, cv.width - 41);
}

// === hud ===
let selected = null, targets = new Set(), hover = null, over = false;
let chosen = null;                     // how many troops the player picked in the row of figures
let follow = null;                     // the last conquest, while more troops may still move in: {from, to, min, max, n}
let step = '';                         // whose turn and which phase the HUD shows
const muster = $('muster'), ranks = $('ranks');
/** a large army in a short row: one to five single figures in front, so that small numbers can be chosen, then the rest in
 *  decorations of 5 up to 10000, the small ones first -> [what each piece of the row counts] */
function pieces(count) {
  const ones = (count - 1) % 5 + 1, row = Array(ones).fill(1), rest = [];
  for (let left = count - ones; left; ) { const v = [10000, 5000, 1000, 500, 200, 100, 50, 25, 10, 5].find(m => m <= left); rest.unshift(v); left -= v; }
  return row.concat(rest);
}
// three signs in all: the soldier (hud.css), one medal up to 500, one crowned shield from 1000 on; only the number changes
const MEDAL = '<path d="M9 0h22v17l-11 6-11-6z" fill="#a82a2a"/><path d="M9 0h3.500v19L9 17zM27.500 0H31v17l-3.500 2z" fill="#f3dfae"/><circle cx="20" cy="31.500" r="16" fill="#e8b94e" stroke="#7d5514" stroke-width="1.500"/><circle cx="20" cy="31.500" r="13" fill="none" stroke="#fff0c0" stroke-width="1.200"/>';
const CREST = '<path d="M5 15h30v17c0 8-8 12.500-15 16C13 44.500 5 40 5 32z" fill="#a3212f" stroke="#f0c75c" stroke-width="2.200"/><path d="M7 15L4 3l8 5 8-7 8 7 8-5-3 12z" fill="#f0c75c" stroke="#7d5514" stroke-width="1.300"/><path d="M18 10l2-3 2 3-2 3z" fill="#b3263a"/>';
const medal = v => `<svg viewBox="0 0 40 49" aria-hidden="true">${v < 1000 ? MEDAL : CREST}<text x="20" y="${v < 1000 ? 36.5 : 35}"${v > 50 && v < 1000 || v > 5000 ? ' textLength="22" lengthAdjust="spacingAndGlyphs"' : ''}>${v < 1000 ? v : v / 1000 + 'k'}</text></svg>`;
const FINGER = matchMedia('(pointer: coarse)').matches;
function showRanks() {
  if (!state || presentation) return;
  const placing = state.phase === 'reinforce', attacking = state.phase === 'attack';
  const source = state.terr[selected];
  const count = follow ? follow.max : placing ? state.left : !source ? 0 : attacking ? source.armies - 1 : source.movable;
  // an attack is a click, a number is a key held down (gfx/ui.js): only a finger, which has no keys, is asked how many move
  muster.hidden = !myTurn() || !count || state.mustTrade || !placing && (!FINGER || attacking && !follow);
  if (muster.hidden) return;
  const n = follow ? follow.n : UI.amount(count, chosen ?? (attacking ? 0 : 1));
  muster.style.setProperty('--coat', state.players[state.cur].color);
  muster.querySelector('b').textContent = !placing ? '' : n === count ? count : `${n}/${count}`;
  muster.classList.toggle('placing', placing);
  muster.classList.toggle('wearing', attacking && !follow && wearing());
  ranks.title = follow ? $t`Wie viele rücken nach?` : $t`Wie viele Truppen?`;
  // figures are armies still to be placed, nothing else. Whoever attacks or moves sees his men in the land: here he says only how many move
  ranks.classList.toggle('shares', !placing);
  if (!placing) {
    const one = follow ? [follow.min, String(follow.min)] : [1, '1'], half = Math.ceil(count / 2), all = [one, [half, '½'], [count, $t`Alle`]].filter(([v], k, l) => !l.slice(0, k).some(x => x[0] === v) && (k !== 1 || v > one[0] && v < count));
    ranks.dataset.count = ''; ranks.replaceChildren(...(all.length < 2 ? [] : all).map(([v, word]) => { const i = document.createElement('i'); i.dataset.upto = v; i.textContent = word; i.classList.toggle('on', v === n || v === count && n > count); return i; }));
    return;
  }
  if (ranks.dataset.count !== String(count)) {
    let sum = 0; ranks.dataset.count = count;
    ranks.replaceChildren(...pieces(count).map(v => { const i = document.createElement('i'); i.dataset.upto = sum += v; i.dataset.worth = v; if (v > 1) { i.className = v < 1000 ? 'medal' : 'medal crest'; i.innerHTML = medal(v); } return i; }));
  }
  for (const i of ranks.children) { const before = i.dataset.upto - i.dataset.worth; i.classList.toggle('reserve', before >= n); i.classList.toggle('part', before < n && i.dataset.upto > n); }
}
// wearing down: the fights go on until hardly anybody is left over there, and the land is not taken (core/src/play.rs
// Mode::Weardown), while Ctrl is held
const wearing = () => !tutor && state.phase === 'attack' && UI.wears();
/** can anything be worn down there? A fight stops before a throw that could take the last of them */
const wearable = (from, to) => state.terr[to].armies > Math.min(2, state.terr[from].armies - 1);
ranks.onclick = e => {
  if (presentation || acting || !myTurn()) return;
  const piece = e.target.closest('i'), n = Number(piece?.dataset.upto);      // everything up to the piece that was pressed
  if (!piece) return;
  if (follow) return advance(Math.max(follow.min, n));
  chosen = n || null;
  showRanks();
};
const YOU = $t`Du`;
const human = () => state.players.find(p => p.human);
const myTurn = () => state.winner === null && state.players[state.cur].human && !G.resting(state) && !G.sitsOut(state);
const mini = new Minimap($('minimap'), G, (x, z) => goTo(x, z));
const worth = ci => G.continentBonus ? G.continentBonus(state, ci) : G.CONTINENTS[ci].bonus;
/** a number of the realm: its sign and the value; the words are the tooltip and what is read aloud */
const esc = t => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const res = (icon, value, word, meaning) => `<div class="res" title="${meaning}" role="img" aria-label="${meaning}: ${String(value).replace(/<[^>]*>/g, '')}">${ICON[icon]}<b>${value}</b><span>${word}</span></div>`;
const multiplayer = () => state.players.filter(p => p.kind === 'human' || p.human).length > 1;
const WHITE = new THREE.Color(1, 1, 1);

const ROMAN = ['', 'I', 'II', 'III', 'IV'];
/** a computer player's name; more of the same at the table are counted, as there (lobby/tisch.js number) */
const botName = p => { const twins = state.players.filter(q => q.bot === p.bot); return bot(p.bot).name + (twins.length > 1 ? ' ' + (twins.indexOf(p) + 1) : ''); };
/** the board's lands, figures and numbers as `s` has them: the game's state, or a moment of a turn that is being told (tellTurn) */
function paintLand(s) {
  s.terr.forEach((t, i) => {
    const b = board.terr[i], oc = colors[t.owner];
    b.tint.copy(oc);
    board.land.setOwner(i, oc);
    drawLabel(b, t);
  });
  board.army.update(s, colors); near?.touch(); shadowDirty = shelf.dirty = true;
  if (bonusOn) bareBoard();
  mini.draw(s);
  planet?.update(s);
}
function refresh() {
  if (presentation) return;
  stir(1200);
  paintLand(state);

  const now = state.turnNo + state.phase;
  if (now !== step) { step = now; chosen = follow = null; UI.letGo(); }
  const cur = state.players[state.cur], me = human(), round = state.round + 1;
  const identity = me || cur;
  $('identity').style.setProperty('--team', identity.color);
  // who one is, then what is played; with dealt lands one is only a colour, so the scenario's name stands alone
  const who = state.tape ? $t`Aufzeichnung` : !me ? $t`Zuschauer` : state.mode === 'scenario' && me.name !== YOU ? me.name : '', played = tutor ? '' : $t(G.MAP_DATA?.title || '');
  $('commander').textContent = who || played; $('faction').textContent = who ? played : ''; $('identity').title = played; $('identity').classList.toggle('dealt', !who);
  const phase = { reinforce: $t`Verstärken`, attack: $t`Angreifen`, fortify: $t`Verlegen` }[state.phase];
  const stage = state.winner !== null ? $t`Spielende` : phase || $t`Zugwechsel`;
  if (me) {
    const own = G.owned(state, me.id), placing = myTurn() && state.phase === 'reinforce';
    $('res').innerHTML = res('terr', `${own.length}<small>/${state.terr.length}</small>`, $t`Gebiete`, $t`Deine Gebiete von allen Gebieten`)
      + res('troops', own.reduce((a, t) => a + t.armies, 0), $t`Truppen`, $t`Deine Truppen auf der Karte`)
      + res('plus', '+' + (placing ? state.left : me.alive ? G.reinforcements(state, me.id) : 0), $t`Nachschub`, placing ? $t`Truppen, die du jetzt setzt` : $t`Neue Truppen in jeder Runde`)
      + (state.config?.cards === NO_CARDS ? '' : res('cards', state.hand?.length || 0, $t`Handkarten`, $t`Handkarten`));
  }
  $('round').textContent = $t`Runde` + ' ' + round;
  $('hud').classList.toggle('solo', !multiplayer());
  feed?.refresh(state);
  let before = null;                                   // with teams the list is in their order, each marked
  $('players').classList.toggle('teams', state.players.some(p => p.side));
  $('players').replaceChildren(...state.players.slice().sort((a, b) => (a.side || 9) - (b.side || 9) || a.id - b.id).map(p => {
    const own = G.owned(state, p.id), armies = own.reduce((a, t) => a + t.armies, 0);
    const row = document.createElement('div');
    row.className = `player${p.human ? ' me' : ''}${p.id === state.cur && state.winner === null ? ' cur' : ''}${p.alive ? '' : ' dead'}`;
    row.innerHTML = `<i></i><b></b><em></em><span title="${$t`Gebiete`}">${ICON.terr}${own.length}</span><span title="${$t`Truppen`}">${ICON.troops}${armies}</span>
      ${state.config?.cards === NO_CARDS ? '' : `<span class="held" title="${$t`Karten`}">${ICON.cards}${p.cards || 0}</span>`}<span class="plus" title="${$t`Verstärkung`}">${p.alive ? '+' + G.reinforcements(state, p.id) : ''}</span>`;
    row.firstChild.style.background = p.color;
    const who = row.querySelector('em');                 // who leads it: a column of its own
    if (p.side) { row.classList.toggle('first', before !== null && before !== p.side); before = p.side; const team = document.createElement('var'); team.className = 'side'; team.textContent = ROMAN[p.side]; team.title = p.union; team.dataset.side = (familyOf(state.players.filter(q => q.side === p.side).map(q => q.color)) ?? p.side - 1) + 1; row.firstChild.after(team); }
    else if (state.players.some(q => q.side)) { const none = document.createElement('var'); row.firstChild.after(none); }      // who stands on nobody's side keeps the column free
    if (p.id === state.cur) { const tick = document.createElement('time'); tick.className = 'tick'; row.querySelector('em').append(tick); }
    const name = row.querySelector('b');
    // in a war of history the power stands first, then who leads it; in a dealt game there are only the names
    const war = state.mode === 'scenario' && p.name !== YOU, leader = !war ? '' : p.person || (p.bot ? botName(p) : '');
    name.textContent = war ? p.name : p.person || p.name;
    const status = [leader !== p.name ? leader : '', p.human && name.textContent !== YOU ? YOU : '', p.kind === 'human' && !p.human && !p.present ? $t`weg` : '',
      p.label?.endsWith(' · ' + $t`Spätphase`) ? $t`Spätphase` : ''].filter(Boolean);
    who.append(status.join(' · ')); const b = p.bot && bot(p.bot); if (b) who.append(status.length ? '\u2002' : '', strength(b));      // a computer player's strength, as at the table
    row.dataset.seat = p.id; row.setAttribute('aria-label', [p.name, p.label].filter(Boolean).join(' · '));
    return row;
  }));
  if (state.mapId) document.documentElement.dataset.theme = kindred(state.mapId);      // the scenario's material (themes.css)
  const { growth = 0, levy = 0, cards = 0 } = state.config || {};
  const every = { 101: 5, 102: 2 }[growth], more = percent.growth(growth), sets = percent.cards(cards);
  document.querySelector('#bonus-map .grow').textContent = [!growth ? $t`Die Boni bleiben gleich.` : !more ? (every ? $t`Boni wachsen alle ${every} Runden um 1.` : $t`Boni wachsen jede Runde um 1.`) : cards ? $t`Boni wachsen jede Runde um ${more} %.` : $t`Boni und Kartensätze wachsen jede Runde um ${more} %.`,
    cards === NO_CARDS ? $t`Ohne Karten: Niemand zieht oder tauscht welche.` : sets ? $t`Kartensätze: 5, mit jedem Satz +${sets} %.` : cards ? $t`Kartensätze: ${[0, 1, 2, 3, 4, 5].map(n => setWorth(cards, n)).join(' ') + ' …'}` : '',
    !levy ? '' : percent.levy(levy) ? $t`Truppen für Länder wachsen jede Runde um ${levy} %.` : levy === 103 ? $t`Truppen für Länder wachsen jede Runde um 1.` : $t`Truppen für Länder wachsen alle ${levy === 101 ? 5 : 2} Runden um 1.`].filter(Boolean).join(' ');
  $('continents').innerHTML = G.CONTINENTS.map((k, ci) => {
    const all = G.holderOf(state, ci), holder = all && state.players[all.id], who = all?.shared ? holder.union : holder?.name;      // allies hold it together: their side's name
    if (holder && holders[ci] !== holder.id && holders[ci] !== undefined) {
      claims.add(state, ci, holder.color, performance.now());
      UI.toast({ icon: 'notice-group', text: $t`${who}: ${k.name} vollständig (+${worth(ci)})`, color: holder.color, kind: 'group', terr: state.terr.find(t => t.cont === ci)?.id });
    } else if (!holder && holders[ci] !== null && holders[ci] !== undefined)
      UI.toast({ icon: 'bad', text: $t`${k.name} ist nicht mehr in einer Hand`, color: state.players[holders[ci]]?.color, kind: 'group' });
    holders[ci] = holder ? holder.id : null;
    return `<div class="${holder ? 'held' : 'free'}" style="--land:${zoneColour(ci) || '#8b929a'}"><i></i><b>+${worth(ci)}</b><span class="words">${k.name}${holder ? `<small><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 3h16v9c0 5-4 8-8 10-4-2-8-5-8-10z"/></svg>${esc(all.shared ? who : holder.person || holder.name)}</small>` : ''}</span></div>`;
  }).join('');
  if (bonusOn) tintBonuses();                          // somebody has won or lost a whole group meanwhile
  const winner = state.players[state.winner], team = winner?.side && winner.union;
  const [order, instruction] = winner ? [team || winner.name, $t`Spiel gewonnen`]
    : !cur.human ? [cur.name, $t`ist am Zug …`]
    : state.phase === 'reinforce' ? [state.mustTrade ? $t`Karten tauschen` : $t`Gebiet wählen`, '']
    : follow ? [state.terr[follow.to].name, follow.n < follow.max ? $t`Klick: nachrücken` : '']
    : selected !== null ? [state.terr[selected].name, '']
    : [$t`Startgebiet wählen`, ''];
  tellOrder(stage, order, instruction);
  // the player's turn always has its button: it is also the sign that he is to move
  $('next').hidden = !myTurn();
  $('next').textContent = state.phase === 'attack' ? $t`Angriff beenden` : state.phase === 'fortify' ? $t`Zug beenden` : state.mustTrade ? $t`Karten tauschen` : $t`Zufällig verteilen`;
  $('hint-now').hidden = !myTurn() || !G.suggest;
  showRanks();
  tipFor = '';                                         // the tooltip's action line may have changed
  const end = state.tape ? '' : state.winner !== null ? 'won' : me && !me.alive ? 'out' : '';
  if (end && over !== end) {
    over = end;
    const won = end === 'won' && !!me && G.victor(state, me.id), others = company(), mates = !!me && state.players.some(p => p.alive && G.ally(state, me.id, p.id)), watch = end === 'out' && (others || mates);      // among people nobody leaves: he watches, the next round is everybody's
    const side = team ? new Intl.ListFormat(locale).format(state.players.filter(p => G.victor(state, p.id)).map(p => (p.human ? YOU : p.person || p.name))) : '';
    $('overTitle').textContent = won ? $t`Sieg!` : $t`Besiegt`;
    $('overText').textContent = won ? (team ? $t`Die Welt gehört deinem Team: ${side}.` : $t`Die Welt gehört dir.`) : end === 'won' ? (team ? $t`${team} hat gewonnen: ${side}.` : $t`${winner.name} hat gewonnen.`) : watch && mates ? $t`Dein Team kämpft weiter. Gewinnt es, gewinnst auch du.` : watch ? $t`Du schaust zu. Die nächste Runde spielt ihr wieder zusammen.` : $t`Dein letztes Gebiet ist gefallen.`;
    $('overAsk').hidden = end !== 'won' || !others;
    $('overAsk').textContent = $t`Gemeinsam weiterspielen?`;
    $('again').textContent = end === 'won' && others ? $t`Gemeinsam an den Tisch` : $t`Erneut spielen`; if (end === 'won' && others) whoWaits(state);
    $('again').hidden = watch;
    // the next map of the list, against the same opponents; among people the next round is everybody's
    $('next-map').hidden = end !== 'won' || others || !!tutor; $('again').classList.toggle('primary', $('next-map').hidden);
    // a card at the top right: the board stays in sight. The last blow is seen first, then what it decided
    const game = state; setTimeout(() => { if (state === game && over === end) { $('over').classList.remove('small'); $('over').hidden = false; if (document.querySelector('.cinema.small:not(.docked)')) dispatchEvent(new Event('bollwerk:film-park')); } }, 1500);
  }
}

// The dice in the order card: the attacker's above, the defender's below, each pair in one column; the lower die of a
// pair is dimmed, the losses stand at the end of each row. They lie there as soon as the result is known; the fight on the map follows.
let duel = null, cleared = 0;
/** one throw, and what that throw cost; a fight of several says below what they came to together */
function throwDice(one, count, allA, allD) {
  const n = Math.min(one.a.length, one.d.length), lossD = one.a.filter((a, i) => i < n && a > one.d[i]).length, lossA = n - lossD;
  const side = (name, mine, other, wins, loss) => `<div class="${name}">${mine.map((v, i) => `<i style="--n:${i}" class="${i >= n ? '' : wins(v, other[i]) ? 'up' : 'down'}${i >= n ? ' spare' : ''}">${dieSVG(v, name)}</i>`).join('')}<b>${loss ? '−' + loss : ''}</b></div>`;
  const who = p => p ? `<span style="--team:${p.color}">${esc(p.person || p.name)}</span>` : '';
  $('dice').innerHTML = side('att', one.a, one.d, (a, d) => a > d, lossA).replace('>', '>' + who(duel?.[0])) + side('def', one.d, one.a, (d, a) => d >= a, lossD).replace('>', '>' + who(duel?.[1]));
  if (count > 1) { const sum = document.createElement('p'); sum.textContent = $t`Alle ${count} Würfe: −${allA} gegen −${allD}`; $('dice').append(sum); }
  $('dice').hidden = false;
  clearTimeout(cleared); cleared = setTimeout(() => { $('dice').hidden = true; }, 7000);      // a fight of the past says nothing any more
}
function showDice(from, to, r) {
  const rolls = r.rolls && r.rolls.length ? r.rolls : [r.last];
  throwDice(rolls[rolls.length - 1], rolls.length, r.lossA, r.lossD);
  $('dice').title = `${state.terr[from].name} → ${state.terr[to].name}: ${$t`−${r.lossA} gegen −${r.lossD}`}${r.conquered ? ', ' + $t`erobert` : ''}`;
  cue('dice', state.terr[to].x, state.terr[to].z, 0.5);
}

// === effects ===
// the quality: 2 high, 1 low, 0 off; always automatic, a small screen starts low
const FXQ = ['aus', 'niedrig', 'hoch'];
let holders = [];
const claims = new Claims();
const FX_START = Math.min(innerWidth, innerHeight) < 700 || matchMedia('(pointer: coarse)').matches ? 1 : 2;
let fxLevel = FX_START;                // the governor lowers and raises it (=== loop ===)
/** real shadows on "hoch" (unless the governor took them); otherwise the soft blobs under the figures */
let shadowsOff = false, shadowsCoarse = false, lowDetail = false, plainWater = false, fxCap = 2;      // set by the governor (=== loop ===)
/** near the ground the pieces part into their men on every machine with a graphics card, on a slow one fewer of them */
function crowdLevel() { return lowDetail ? (SOFT ? 0 : 1) : SOFT ? fxLevel : Math.max(1, fxLevel); }
function landLevel() { return lowDetail ? 0 : sun.castShadow ? 2 : Math.min(1, fxLevel); }
function applyShadows() {
  sun.castShadow = fxLevel === 2 && !shadowsOff;
  if (board) { board.army.shadow.visible = !sun.castShadow; board.land.setLevel(landLevel()); board.army.crowd?.setLevel(crowdLevel()); near?.setLevel(crowdLevel()); }
  shadowDirty = true; stale();
}
// What the player can set is little (the gear in the top bar): the sound, the hints, the keys. The graphics look after
// themselves. ?perf=1 shows the numbers.
let tiltLocked = false, lockPhi = null;                // the player set the angle himself: zooming keeps it until the camera is reset
// ?film&sim=1: a recorded game as a picture that plays by itself, the board alone (the lobby shows it: tisch.js)
const SIM = new URLSearchParams(location.search).get('sim') === '1'; if (SIM) {
  document.documentElement.classList.add('sim');
  // the mouse turns and tilts it; the wheel belongs to the page around it
  controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: null, RIGHT: THREE.MOUSE.ROTATE }; controls.enableZoom = controls.enablePan = false; controls.minAzimuthAngle = -.7; controls.maxAzimuthAngle = .7; controls.minPolarAngle = .15; controls.maxPolarAngle = .95; tiltLocked = true;
}
/** the lands stand in the picture exactly as in the map's photograph (maps/photo.js, aim: 93 % of the place, in its middle), so the one melts into the other */
function simFrame(w, h) {
  camera.clearViewOffset(); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
  const x = [], y = [], v = new THREE.Vector3();
  for (const t of state.terr) for (const [c, r] of t.cells) { const at = G.cellPos(c, r); v.set(at.x, 0, at.z).project(camera); x.push((v.x + 1) / 2 * w); y.push((1 - v.y) / 2 * h); }
  const l = Math.min(...x), r = Math.max(...x), t = Math.min(...y), b = Math.max(...y), k = Math.max((r - l) / (.93 * w), (b - t) / (.93 * h));
  camera.setViewOffset(w, h, (l + r - w * k) / 2, (t + b - h * k) / 2, w * k, h * k); camera.updateProjectionMatrix();
}
/** the armies are there or not */
function simArmies(on) { board.army.group.visible = on; if (on) camera.layers.enable(1); else camera.layers.disable(1); shadowDirty = true; stale(); }
const settings = { view: 'top', hints: false }, SHOW_PERF = new URLSearchParams(location.search).get('perf') === '1';
try { const s = JSON.parse(localStorage.getItem('bollwerk.set') || '{}'); if (typeof s.view === 'string') settings.view = s.view; settings.hints = s.hints === true; } catch { /* the defaults */ }
const saveSettings = () => { try { localStorage.setItem('bollwerk.set', JSON.stringify(settings)); } catch { /* not remembered */ } };
const prefs = $('preferences'), rulesBox = $('rules');
document.body.append(prefs, rulesBox);

function setFx(l) {
  fxLevel = l;
  fx.setLevel(l); ambient.setLevel(l); battles.setLevel(l);
  applyShadows();
  applyWater();
}
function applyWater() { stale(); water.uniforms.uQ.value = lowDetail ? 0 : plainWater ? Math.min(1, fxLevel) : fxLevel; }
setFx(fxLevel);

// The core commits immediately. Keep its old board and HUD on screen until the
// last clash (or the flag change), including when several AI fights run together.
let presentation = null;
/** the player's own fight once its result stands on the board: its show goes on beside the game and holds nothing up; his next attack ends it */
let parade = null;
function beginBattle() {
  stir();
  if (parade) skipCombat();
  if (presentation) return;
  const pending = { game: state, playing: false, speed: 1 };
  pending.finished = new Promise(resolve => { pending.resolve = resolve; });
  presentation = pending;
  $('dice').hidden = tipEl.hidden = true;
  $('next').disabled = true;
  hover = hint = null;
}
function finishBattle() {
  if (parade) { parade = null; $('battle-window').hidden = true; document.body.classList.remove('fighting'); }
  if (!presentation) return;
  const pending = presentation;
  presentation = null;
  $('battle-window').hidden = true;
  document.body.classList.remove('fighting');
  $('next').disabled = false;
  ptr.dirty = true;
  pending.resolve();
}
/** the result is on the board: from here on the fight is only shown */
function letDance() {
  if (!presentation) return;
  parade = presentation; presentation = null; $('next').disabled = false; ptr.dirty = true; parade.resolve();
}
/** what goes on, at one place: the title line says the phase and what is to do in it; a narrow screen, whose title line has
 *  no room for it, shows it above the buttons (hud.css shows the one or the other) */
function tellOrder(stage, order, instruction) {
  const line = () => { const b = document.createElement('b'), s = document.createElement('span'); b.textContent = order; s.textContent = instruction; return instruction ? [b, ' · ', s] : [b]; };
  const now = document.createElement('strong'), todo = document.createElement('span'); now.textContent = stage; todo.append(...line());
  $('turn-phase').replaceChildren(now, todo); $('phase').replaceChildren(now.cloneNode(true), ...line().filter(n => n !== ' · '));
}
/** the click on an enemy land, the shown battle's beginning and its skipping, for the sound */
const tellBattle = detail => dispatchEvent(new CustomEvent('bollwerk:battle', { detail }));
function revealAfterCombat(mine, seconds = mine ? 3.2 : 1.1) {
  if (!presentation) return;
  const pending = presentation;
  pending.playing = true;
  if (document.hidden || unseen() || pending.rush) battles.clear();
  if (!battles.resolving) finishBattle();
  else {
    const active = battles.battles.filter(b => !b.done);
    pending.subject = active.find(b => b.colorD === colors[human()?.id]) || active[0];
    tellOrder($t`Gefecht`, `${state.terr[pending.subject.from].name} → ${state.terr[pending.subject.to].name}`, $t`Klick überspringt`);
    const duration = Math.max(...active.map(b => b.T + (b.conquered ? 1.5 : 0)));
    pending.speed = Math.max(1, duration / seconds);
    pending.ms = 1000 * duration / pending.speed;
    setTimeout(() => { if (presentation === pending || parade === pending) skipCombat(); }, pending.ms * 1.5 + 400);      // a slow screen does not hold the game up: by the clock it is over now
    tellBattle({ state: 'start', ms: pending.ms, mine, force: pending.subject.force });
  }
  return pending.finished;
}
function skipCombat() {
  const now = presentation || parade;
  if (!now?.playing) return;
  tellBattle({ state: 'skip', conquered: !!now.subject?.conquered });
  battles.clear();
  finishBattle();
}
/** a click goes on: the fight on the screen ends at once, its result stands */
function rush() { if (presentation) { presentation.rush = true; skipCombat(); } }
document.addEventListener('visibilitychange', () => { if (document.hidden) skipCombat(); });
$('hud').addEventListener('click', rush);

// A second viewport on the existing scene: no duplicate simulation or WebGL context. It shows only what concerns the player: his own
// attacks and those on him. Everybody else's fights are seen on the map; cut from one to the next they only made the corner restless
let closeRect = null;                  // the window's place on the page, asked for once a fight and after every resize
const concerns = bt => { const me = human(); return !!me && !!bt && [bt.colorA, bt.colorD].includes(colors[me.id]); };
function closeUp(dt, hide = false) {
  const pending = presentation || parade;
  if (!pending?.playing) return;
  let bt = pending.subject;
  if (!bt || (bt.done && bt.t >= bt.revealAt)) {
    bt = battles.battles.find(b => !b.done || b.t < b.revealAt);
    pending.subject = bt;
  }
  if (hide || foot?.on || !concerns(bt)) { $('battle-window').hidden = true; document.body.classList.remove('fighting'); pending.tracking = null; return; }
  if (!bt.a.length) return;
  const frame = $('battle-window'), S = board.S;
  if (pending.tracking !== bt) {
    pending.tracking = bt; closeRect = null;
    frame.textContent = `${state.terr[bt.from].name} → ${state.terr[bt.to].name}`;
    frame.hidden = false;
    document.body.classList.add('fighting');        // the close view takes the hand's place
    pending.follow = new THREE.Vector3(bt.a[0].x, bt.a[0].y, bt.a[0].z);
  }
  const lead = pending.follow;
  let x = 0, y = 0, z = 0, count = 0;
  for (const a of bt.a) {
    if (a.state === 'gone' || a.state === 'fallen') continue;
    x += a.x; y += a.y; z += a.z; count++;
  }
  if (count) {
    const ease = 1 - Math.exp(-dt * 4);      // the camera follows calmly
    lead.x += (x/count - lead.x) * ease;
    lead.y += (y/count - lead.y) * ease;
    lead.z += (z/count - lead.z) * ease;
  }
  const { ux, uz } = bt;
  const cx = lead.x - (1.65*ux + .65*uz)*S, cz = lead.z - (1.65*uz - .65*ux)*S;
  const cy = Math.max(lead.y + 1.32*S, board.land.groundAt(cx,cz).y + .92*S);
  closeCam.position.set(cx,cy,cz);
  closeCam.lookAt(lead.x + ux*1.6*S, lead.y + .54*S, lead.z + uz*1.6*S);
  const rect = closeRect ||= frame.getBoundingClientRect();
  const w = Math.round(rect.width), h = Math.round(rect.height);
  if (!w || !h) return;
  closeCam.aspect = w/h;
  closeCam.updateProjectionMatrix();
  const scale = PSCALE.value, armyVisible = board.army.group.visible; let lend = null;
  try {
    // Hide the stationary garrison, which would obscure the moving figures.
    board.army.group.visible = false; lend = near?.on ? near.lend(scene, water, battles.group, fx.points) : null;
    PSCALE.value = h * renderer.getPixelRatio() / (2 * Math.tan(closeCam.fov * Math.PI / 360));
    const left = Math.round(rect.left), bottom = Math.round(innerHeight - rect.bottom);
    renderer.setViewport(left,bottom,w,h);
    renderer.setScissor(left,bottom,w,h);
    renderer.setScissorTest(true);
    renderer.render(scene,closeCam);
    perf.calls += renderer.info.render.calls; perf.tris += renderer.info.render.triangles;
  } finally {
    renderer.setScissorTest(false);
    renderer.setViewport(0,0,innerWidth,innerHeight);
    board.army.group.visible = armyVisible; lend?.();
    PSCALE.value = scale;
  }
}

/** the battle between two territories, as a show beside the game: r is the result of attack() / blitz(), defender the
 *  player who held the target when it was attacked; mine: the human's own battle (the battle camera may follow it) */
function battleFx(from, to, r, rounds, defender, mine = false, force = 0, garrison = 0) {
  battles.start({ from, to, lossA: r.lossA || 0, lossD: r.lossD || 0, conquered: !!r.conquered, rounds, force, garrison, colorA: colors[state.terr[from].owner], colorD: colors[defender], focus: null });
}

function select(tid) {
  signNo++; stir();
  chosen = follow = null;
  selected = tid; targets = new Set();
  if (tid === null) return;
  if (state.phase === 'attack') G.around(state, tid).forEach(o => { const p = state.terr[o].owner; if (p !== state.cur && !G.ally(state, state.cur, p)) targets.add(o); });
  if (state.phase === 'fortify') targets = G.reachable(state, tid);
}

// === input ===
const ray = new THREE.Raycaster(), mouse = new THREE.Vector2();
/** the territory under a pointer event: a march of the ray over the height field (no mesh is tested) */
function pick(ev) {
  if (plan.on) return plan.pick(ev.clientX, ev.clientY);
  const hit = board.terr.findIndex(b => b.label.visible && b.rect && Math.abs(ev.clientX - b.rect.x) <= b.rect.w / 2 && Math.abs(ev.clientY - b.rect.y) <= b.rect.h / 2);
  if (hit >= 0) return hit;
  mouse.set(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2);
  ray.setFromCamera(mouse, camera);
  if (deep(camera.position.distanceTo(controls.target))) { const p = dive.hit(ray.ray), tid = p && board.land.tidAt(p.x, p.z); return tid === -1 ? null : tid; }
  return board.land.pick(ray.ray);
}

// How many troops an attack may cost (gfx/ui.js amount), as the core takes it (game.js attack(s, from, to, {mode})):
// none named: one roll; all: to the end; else at most that many. Every roll of a fight is its own 'attack' action of
// the core: the dice get them from there, for the player's fights and for everybody else's.
function stake(from) { if (wearing()) return 'weardown'; const count = state.terr[from].armies - 1, n = UI.amount(count, chosen ?? 0); return !n ? 'once' : n >= count ? 'all' : { commit: n }; }
const stakeText = m => m === 'once' ? $t`ein Wurf` : m === 'all' ? UI.onward() ? $t`bis zum Sieg, alle ziehen weiter` : $t`bis zum Sieg` : m === 'weardown' ? $t`niederringen` : $t`mit ${m.commit}`;
let rollLog = null;                    // the rolls of the player's running fight
const foreign = [];                    // the rolls of the others' fights since their turn began (runAI shows them)
const raised = [];                     // [land, troops]: what the others placed in the turn being fetched, before their fights
if (G.onAction) G.onAction(d => {
  if (aiBusy && d?.t === 'place') raised.push([d.terr, d.n]);
  if (aiBusy && d?.t === 'trade') for (const t of d.bonus || []) raised.push([t, 2]);
  if (d?.t !== 'attack' || !Array.isArray(d.a)) return;
  plan.strike(d.from, d.to);
  if (rollLog) rollLog.push(d);
  else if (human() && d.p === human().id) return;      // fought at the player's other window: the board has the result
  else {
    if (aiBusy) beginBattle();
    if (foreign.length < 400) foreign.push(d);
  }
});
/** one fight in a mode -> {rounds, lossA, lossD, conquered, eliminated, last, rolls: [every roll]} or null when refused */
async function fight(from, to, mode) {
  rollLog = [];
  try {
    const r = await G.attack(state, from, to, { mode, move: 'min' });       // who else moves in is the next click's (advance)
    if (!r || !r.rolls) return null;
    const rolls = rollLog.filter(d => d.from === from && d.to === to);
    return { rounds: r.rounds || rolls.length || 1, lossA: r.lossA, lossD: r.lossD, conquered: r.conquered, eliminated: r.eliminated, last: r.last, rolls: rolls.length ? rolls : [r.last], stop: r.stop };
  } finally { rollLog = null; }
}

// Every click goes on. While an order is still at work (the core's worker, or its fight on the screen) the next click
// waits for it; a fight on the screen ends at once for it. So quick clicks are quick attacks.
let acting = null;
const clicks = [];
async function click(tid) {
  if (acting) {                                // none is dropped: until the server has thrown the dice a quick player has clicked the next land and its target
    if (clicks.length < 20) clicks.push(tid);
    rush();
    return acting;
  }
  if (presentation) return rush();             // somebody else's fight
  acting = order(tid);
  try { await acting; } finally { acting = null; }
  if (!myTurn()) clicks.length = 0;
  else if (clicks.length) return click(clicks.shift());
}
/** `n` troops in all moved into the last conquest (until the next command the core lets us change it) */
async function advance(n) {
  const f = follow;
  if (!f || n === f.n || !await G.moveIn(state, n) || follow !== f) return;
  f.n = n;
  board.terr[f.to].flash = 1;
  fx.fortify(board.spots[f.from].banner, board.spots[f.to].banner, colors[state.cur]);
  const keep = f; select(f.to); follow = keep;
  refresh();
}
async function order(tid) {                    // async: the game's commands answer from the core's worker (game.js)
  if (tutor && !tutor.allows(tid)) return;
  $('dice').hidden = true;                      // the last fight stays until the next order
  if (!myTurn() || tid === null) { select(null); return refresh(); }
  const game = state, t = state.terr[tid], mine = t.owner === state.cur;
  if (state.phase === 'reinforce') {
    const n = mine ? await G.place(state, tid, UI.amount(state.left, chosen ?? 1, 'set' + state.turnNo)) : 0;
    if (state !== game) return;
    if (n) { board.terr[tid].flash = 1; fx.place(t.x, board.terr[tid].y, t.z, colors[t.owner], n); }
    if (n && state.phase === 'attack' && t.armies >= 2) select(tid);      // the last one placed is ready to attack
  } else if (state.phase === 'attack') {
    if (follow && tid === follow.to && follow.n < follow.max) return advance(Math.max(follow.min, follow.n + UI.amount(follow.max - follow.n, 1)));      // one more a click, with a key five, a share or all of the rest
    // the next attack starts from the conquest, or from where the troops stayed
    const from = [selected, follow?.from].find(id => id != null && G.canAttack(state, id, tid));
    if (mine) select(t.armies >= 2 ? tid : null);
    else if (from !== undefined && wearing() && !wearable(from, tid)) UI.toast({ icon: 'bad', text: $t`${t.name} ist schon niedergerungen`, terr: tid, kind: 'worn' });
    else if (from !== undefined) {
      const defender = t.owner, force = state.terr[from].armies - 1, garrison = t.armies, onward = UI.onward();      // the keys as they are now: the fight takes its time
      beginBattle(); duel = [human(), state.players[defender]]; tellBattle({ state: 'strike', x: t.x, z: t.z, force });      // the sound answers the click itself, not the next picture
      if (!plan.on) fx.strike(t.x, board.terr[tid].y, t.z, stake(from) === 'once' ? Math.min(3, force) : force, ['welt', 'nordamerika', 'weltraum'].includes(board.army.epoch), clamp(camera.position.distanceTo(controls.target) / 38, 1, 3));      // the click hits at once, as hard as the army is strong
      let r;
      try {
        // the server throws the dice (led.js): the men run at once, how it ends is put in when it is known
        const mode = stake(from), charge = state.led && battles.charge({ from, to: tid, force, garrison, rounds: mode === 'once' ? 1 : clamp(Math.round((force + garrison) / 2), 2, 9), colorA: colors[state.cur], colorD: colors[defender] });
        const shown = charge && revealAfterCombat(true);
        r = await fight(from, tid, mode);
        if (state !== game) return;
        if (!r) battles.clear();
        else {
          if (charge) battles.settle(charge, r); else battleFx(from, tid, r, r.rounds, defender, true, force, garrison);
          if (!shown) revealAfterCombat(true);
          if (onward && r.conquered && state.winner === null && r.last.max > r.last.min && await G.moveIn(state, r.last.max)) r.last.moved = r.last.max;      // Ctrl and Shift: everybody moves on with the result, not after the show
          showDice(from, tid, r); letDance();      // the result at once, the show beside it
        }
      } finally { if (presentation?.game === game) finishBattle(); }
      if (state !== game) return;
      if (!r) return refresh();                 // refused by the core: state.error says why (cards.js shows it)
      if (r.eliminated != null) fx.eliminated(t.x, board.terr[tid].y, t.z, colors[r.eliminated]);
      if (r.conquered) UI.toast({ icon: 'notice-taken', text: $t`${t.name} erobert`, color: state.players[state.terr[tid].owner].color, terr: tid, kind: 'take' });
      if (r.eliminated !== null && r.eliminated !== undefined) UI.toast({ icon: 'notice-out', text: $t`${state.players[r.eliminated].name} ist besiegt`, color: state.players[r.eliminated].color, kind: 'out', ttl: 8000 });
      board.terr[from].flash = board.terr[tid].flash = 1;
      // a conquest carries the selection along: the next attack starts from the new territory
      if (state.winner !== null) select(null);
      else if (r.conquered) {
        const { min, max, moved } = r.last;
        select(max > min || state.terr[tid].armies >= 2 ? tid : null);
        if (max > min) follow = { from, to: tid, min, max, n: moved };
      }
      else select(state.terr[from].armies >= 2 ? from : null);
    }
  } else if (state.phase === 'fortify') {
    if (selected !== null && targets.has(tid)) {
      const from = selected;
      const moved = await G.fortify(state, from, tid, UI.amount(state.terr[from].movable, chosen ?? 1, 'move' + from));
      if (state !== game) return;
      if (moved) {
        board.terr[from].flash = board.terr[tid].flash = 1;
        select(state.terr[from].movable > 0 ? from : null);      // one a click: the next click sends the next one
        fx.fortify(board.spots[from].banner, board.spots[tid].banner, colors[t.owner]);
      }
    } else select(mine && t.movable > 0 && tid !== selected ? tid : null);      // the source once more: let go of it
  }
  refresh(); drawOverlay(performance.now());
  if (!myTurn()) runAI();
}

let down = null, turning = 0;
const tips = new Map();
renderer.domElement.addEventListener('pointerdown', e => {
  if (e.pointerType === 'touch') return;
  down = [e.clientX, e.clientY];
  if (e.button === 2) { turning++; tiltLocked = true; glide = null; }      // he turns or tilts the view himself: that angle stays
});
/** back to the default view of this zoom: north up, the angle that belongs to the distance; the tilt follows the zoom again */
// the last is the board as the computer players see it (gfx/plan.js); a game never begins with it
const VIEWS = [['top', $t`Draufsicht`, 0.13], ['tilt', $t`Schräg`, null], ['flat', $t`Flach`, 1.22], ['plan', $t`Schema`, 0.13]], plan = new Plan(renderer.domElement);
let glide = null;                      // {phi, theta, centre}: where the camera's angle is gliding to
const tiltOf = dist => lift(0.55 + (near && !plan.on ? STEEP - 0.55 : 0.6) * Math.pow(1 - clamp((dist - TILT_NEAR) / Math.max(1, fit - TILT_NEAR), 0, 1), 1.5), dist);
/** a view mode: its angle from the vertical (the tilted one: the angle that belongs to the zoom), north up */
function setView(id, centre = false) {
  const m = VIEWS.find(x => x[0] === id) || VIEWS[0];
  settings.view = m[0]; if (m[0] !== 'plan') saveSettings(); plan.on = m[0] === 'plan'; controls.enableRotate = !plan.on; if (mini.flat !== plan.on) { mini.flat = plan.on; if (mini.state) mini.draw(mini.state); }
  if (centre) dive.stop();
  if (planet) { if (plan.on) planet.hide(camera, fit); controls.maxDistance = plan.on ? overviewMax : planet.far(overviewMax, camera, innerWidth, innerHeight, mapTop, mapBottom); }
  lockPhi = m[2]; tiltLocked = m[2] !== null;            // top and flat hold their angle through every zoom; the tilted view follows the zoom again
  glide = { phi: m[2] ?? tiltOf(camera.position.distanceTo(controls.target)), theta: 0, centre };       // centre: back to the whole world as well
  viewBtn.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h12v10H3zM15 10.800 21 7.500v9l-6-3.300"/></svg>`; viewBtn.setAttribute('aria-label', $t`Ansicht` + ': ' + m[1]);
}
const viewBtn = document.createElement('button'); viewBtn.id = 'viewmode'; viewBtn.title = $t`Ansicht wechseln: Draufsicht, Schräg, Flach, Schema`;
viewBtn.onclick = () => setView(VIEWS[(VIEWS.findIndex(x => x[0] === settings.view) + 1) % VIEWS.length][0], true);
addEventListener('pointerup', () => { turning = 0; down = null; });
addEventListener('pointercancel', () => { turning = 0; down = null; });
renderer.domElement.addEventListener('pointerup', e => {
  if (e.pointerType === 'touch') return;
  if (tiltLocked && !glide && e.button === 2) {
    const phi = _sph.setFromVector3(_off.copy(camera.position).sub(controls.target)).phi; if (!deep(_sph.radius)) lockPhi = phi; else { const d = _sph.radius; lockPhi ??= STEEP; ownTilt = 0; ownTilt = phi - lift(lockPhi, d); }
  }
  if (e.button === 0 && down && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 6) { idle(); if (planet?.fade > 0.25) { if (planet.hit(e, camera)) toOverview(); } else click(pick(e)); }
  down = null;
});
// The pointer is the system's own cursor (a CSS cursor image): the browser moves it, never this code. A move only
// remembers where it is and shifts the tooltip (a transform, no layout); what lies under it is looked up once per
// display frame (updateHover), however many move events arrived in between.
const ptr = { x: 0, y: 0, on: false, dirty: false }, tipEl = $('tip');
let tipW = 0, tipH = 0, tipFor = '';
tipEl.style.left = tipEl.style.top = '0';
function moveTip() {
  const x = ptr.x + 16 + tipW > innerWidth ? ptr.x - 12 - tipW : ptr.x + 16, y = ptr.y + 16 + tipH > innerHeight ? ptr.y - 12 - tipH : ptr.y + 16;
  tipEl.style.transform = `translate(${x}px,${y}px)`;
}
renderer.domElement.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; ptr.x = e.clientX; ptr.y = e.clientY; ptr.on = true; ptr.dirty = true; if (!tipEl.hidden) moveTip(); });
renderer.domElement.addEventListener('pointerleave', () => { ptr.on = false; ptr.dirty = false; hover = null; tipFor = ''; tipEl.hidden = true; });
/** what a click on a territory would do right now: [the words, possible?, a number 0..1 for the strength bar or null] */
function actionFor(tid) {
  const t = state.terr[tid], mine = t.owner === state.cur;
  if (!myTurn()) return ['', false, null];
  if (state.phase === 'reinforce') { const n = UI.amount(state.left, chosen ?? 1, 'set' + state.turnNo); return mine ? [n === 1 ? $t`Truppe setzen` : $t`${n} Truppen setzen`, true, null] : ['', false, null]; }
  if (state.phase === 'attack') {
    if (follow && tid === follow.to && follow.n < follow.max) return [$t`Truppen nachrücken`, true, null];
    if (mine) return t.armies >= 2 ? [tid === selected ? $t`ausgewählt` : $t`${t.name} auswählen`, true, null] : [$t`zu wenig Truppen`, false, null];
    if (G.ally(state, state.cur, t.owner)) return [$t`kein Angriff auf Verbündete`, false, null];
    if (selected === null) return [$t`erst ein eigenes Gebiet wählen`, false, null];
    if (!targets.has(tid)) return [$t`nicht benachbart`, false, null];
    const a = state.terr[selected].armies - 1;
    if (wearing()) return wearable(selected, tid) ? [$t`${t.name} niederringen`, true, a / Math.max(1, a + t.armies)] : [$t`schon niedergerungen`, false, null];
    return [$t`${t.name} angreifen · ${stakeText(stake(selected))}`, true, a / Math.max(1, a + t.armies)];
  }
  if (selected !== null && targets.has(tid)) { const n = UI.amount(state.terr[selected].movable, chosen ?? 1, 'move' + selected); return [n === 1 ? $t`Truppe hierher verlegen` : $t`${n} Truppen hierher verlegen`, true, null]; }
  if (mine) return t.armies >= 2 ? [$t`Truppen aus ${t.name} verschieben`, true, null] : [$t`zu wenig Truppen`, false, null];
  return ['', false, null];
}
const chances = new Map();                 // 'from>to:a:d' -> the chance to take it (from the core, when it offers the query)
function updateHover() {
  ptr.dirty = false;
  if (foot?.on || play?.hover()) { hover = null; tipFor = ''; tipEl.hidden = true; return; }
  if (presentation || !ptr.on || !board) return;
  if (planet?.fade > 0.15) { if (!tipEl.hidden) tipEl.hidden = true; hover = null; tipFor = ''; return; }
  const was = hover; hover = pick({ clientX: ptr.x, clientY: ptr.y }); if (hover !== was) drawnAt = 0;
  // while he attacks no box lies over the lands: the ring and the marked targets say enough (the lesson still explains)
  if (hover === null || (state.phase === 'attack' && myTurn() && !tutor)) { if (!tipEl.hidden) tipEl.hidden = true; tipFor = ''; return; }
  const t = state.terr[hover], [act, ok, bar] = actionFor(hover);
  let pct = '';
  if (bar !== null && G.chance) {
    const mode = stake(selected), ck = `${selected}>${hover}:${state.terr[selected].armies}:${t.armies}:${stakeText(mode)}`;
    if (chances.has(ck)) { const c = chances.get(ck); if (c !== null) pct = mode === 'once' || mode === 'weardown' ? '' : ` · ${Math.round(c * 100)} %`; }
    else { chances.set(ck, null); Promise.resolve(G.chance(state, selected, hover, { mode })).then(c => { chances.set(ck, typeof c === 'number' ? c : c?.take ?? c?.p ?? null); tipFor = ''; ptr.dirty = true; }).catch(() => {}); }
  }
  const key = `${hover}|${t.owner}|${t.armies}|${act}|${pct}`;
  if (key !== tipFor) {                                // the text changes only with the territory, its state or the action
    tipFor = key;
    const k = G.CONTINENTS[t.cont], p = state.players[t.owner];
    tipEl.hidden = false;
    tipEl.innerHTML = `<b>${t.name}</b>
      <div class="sym"><span title="${esc(p.name)}"><i style="background:${p.color}"></i>${human() && G.ally(state, human().id, t.owner) ? `<em>${$t`Verbündet`}</em>` : ''}</span><span title="${$t`Truppen`}">${ICON.troops}${t.armies}</span><span title="${k ? k.name : ''}">${ICON.plus}+${k ? worth(t.cont) : 0}</span></div>
      ${act ? `<div class="act${ok ? '' : ' no'}">${act}${pct}${bar !== null ? `<span class="bar" title="${$t`Stärke des Angriffs gegen die Besatzung`}"><i style="width:${Math.round(bar * 100)}%"></i></span>` : ''}</div>` : ''}`;
    tipW = tipEl.offsetWidth; tipH = tipEl.offsetHeight;
  }
  moveTip();
}

// the move suggestion: after five idle seconds on the player's turn the core is asked what its computer player would
// do now (G.suggest, when the core offers it); shown as an arrow in its own colour and one line of text, gone with the
// player's next input, once per position. It never acts by itself.
// === at hand === near the ground men, tents, trees and stones can be taken, thrown, shaken (gfx/play.js): asked for only there, and nothing of the game
let play = null, playing = null, foot = null, talk = null, table = null;
function atHand(dist, dt) {
  if (inPicture) return false;                         // a picture for somebody else (the film, the small one on the title page): down there nothing happens meanwhile
  foot?.offer(!!near?.on && !plan.on && dist * near.M < foot.HIGH && !dive.flying && !landing);      // at every height, also far up: there he does not stand
  if (table?.waits(dt) && !near?.on) return false;     // one has just gone through his board and may come back to the chair: down there all stands as it was
  const close = !!near?.on && !plan.on && !inPicture && !SIM && near.now.true > .9;
  if (play) { const busy = play.tick(dt, close && dist * near.M < play.reach * (play.live ? 1.6 : 1)); talk?.tick(dt); return busy; }
  if (near?.on && !plan.on && !inPicture && !SIM && dist * near.M < 6000) playing ||= import('./gfx/play.js').then(m => { play = new m.Play({ near: () => near, camera, canvas: renderer.domElement, sun: sun.color, on: () => !foot?.on && !plan.on && !dive.flying && !document.querySelector('dialog[open]:not(.small)'),
    shadow() { shadowDirty = true; }, stir, drop() { down = null; tips.clear(); }, pressed() { touched = true; dive.stop(); if (glide) glide = null; }, held(on) { controls.enabled = !on; if (on) { hover = null; tipFor = ''; tipEl.hidden = true; } }, make: o => renderer.compileAsync(o, camera, scene) }); play.reach = m.REACH; if (window.bollwerk) window.bollwerk.play = play; return import('./gfx/walk.js'); }).then(m => { foot = new m.Walk({ play, near: () => near, camera, controls, canvas: renderer.domElement, map: G.MAP, colour: () => new THREE.Color((human() || state.players[0]).color), stir, lens, centre: () => [innerWidth / 2, ((mapTop + innerHeight - mapBottom) * (1 - sunk) + innerHeight * sunk) / 2],
    high: () => dive.dist * near.M, below: () => !!near?.on && !dive.flying, descend,
    may: () => !plan.on && !document.querySelector('dialog[open]:not(.small)'), pressed() { touched = true; }, settle() { resize(); lastDist = 0; controls.update(); stir(); } }); foot.HIGH = m.HIGH; foot.NEAR = m.NEAR; foot.spot = m.spot; play.host.fired = (...a) => foot.fired(...a); play.host.foe = () => foot.foe(); play.host.corner = () => foot.corner(); if (window.bollwerk) window.bollwerk.foot = foot; return import('./gfx/talk.js'); }).then(m => { talk = new m.Talk({ play, foot: () => foot, state: () => state, stir, accept: b => table.begin(b) }); play.host.talk = hit => talk.open(hit); play.host.scold = (b, calm) => talk.scold(b, calm); foot.host.key = (c, on) => talk.key(c, on); return import('./gfx/table.js'); }).then(m => { table = new m.Table({ play, foot: () => foot, talk: () => talk, overview, through, mine: () => myTurn(), stir }); play.host.gone = () => table.clear(); foot.host.what = eye => table.near(eye) ? { text: $t`Hinsetzen`, use: () => table.sit() } : null; if (window.bollwerk) window.bollwerk.table = table; }).catch(e => console.error(e));
}
/** "Stiefel an!" from high up: with the zoom's own flight down to the middle of the picture, or where somebody stands near it, or the nearest land; there one steps out */
let landing = null;
function descend() {
  const p = dive.under(0, (mapBottom - mapTop) / innerHeight) || controls.target, to = foot.spot(near, p.x, p.z, dive.dist); if (!to) return; landing = to; touched = true; glide = null; dive.fly(true); stir(2000);
}
/** on the way there the view is led over the place; whoever takes the wheel or the mouse flies himself again */
function land(dt) {
  const t = controls.target; if (!dive.flying && dive.dist * near.M > foot.NEAR) { landing = null; return; }
  const k = 1 - Math.exp(-dt * 3.2), x = (landing.x - t.x) * k, z = (landing.z - t.z) * k; t.x += x; t.z += z; camera.position.x += x; camera.position.z += z; dive.hold.copy(t); dive._at.copy(t).project(camera);
  if (dive.dist * near.M < foot.NEAR * .95 && play.live) { t.x = landing.x; t.z = landing.z; landing = null; dive.stop(); foot.enter(); }
}
// === the board on the soldier's table === (gfx/table.js) a window into the same scene, seen from above: the whole picture is drawn twice, first as that camera
// sees it, kept as a picture, then the ground. At the end both cameras are one, and the view goes on there
let nested = false, returning = false;
/** the view above as it would stand now, and the glass it is seen through; what is nearly flat (or the plan) becomes the tilted one */
function overview() {
  const steep = VIEWS.find(v => v[0] === settings.view && v[2] && v[2] < 1 && v[0] !== 'plan'), phi = steep ? steep[2] : 0.55, d = Math.min(overviewMax, 1.12 * (wholeAt[steep ? settings.view : 'tilt'] || fit)), w = innerWidth, h = innerHeight; home.z = middle(phi, d);
  return { x: home.x, z: home.z, d, phi, fov: w / h < 1 ? 56 : 42, aspect: w / h, shift: 2 * Math.round((mapBottom - mapTop) / 2) / h };
}
/** the sun's shadows of the one picture are put aside for the other's */
let shelf = { map: null, key: '', at: 0, dirty: true };
function swapShade() {
  const s = sun.shadow, c = s.camera, now = { map: s.map, key: shadowKey, at: shadowAt, dirty: shadowDirty, matrix: s.matrix.clone(), sun: sun.position.clone(), to: sun.target.position.clone(), box: [c.left, c.right, c.top, c.bottom, c.near, c.far], bias: s.normalBias }, n = shelf; shelf = now;
  s.map = n.map; shadowKey = n.key; shadowAt = n.at; shadowDirty = n.dirty || shadowDirty; if (!n.box) return; s.matrix.copy(n.matrix); sun.position.copy(n.sun); sun.target.position.copy(n.to); sun.target.updateMatrixWorld(); [c.left, c.right, c.top, c.bottom, c.near, c.far] = n.box; s.normalBias = n.bias; c.updateProjectionMatrix();
}
function inside(now) {
  const l = table.inner(now, state.terr.map(t => t.owner + ':' + t.armies).join() + (battles.busy ? Math.floor(now / 350) : '')); if (!l) return table.ready();
  const p = camera.position.clone(), r = camera.quaternion.clone(), t = controls.target.clone(), close = camera.near; nested = near.aside = true; swapShade();
  try {
    camera.position.copy(l.p); camera.quaternion.copy(l.q); camera.near = 0.5; camera.updateProjectionMatrix(); _f.set(0, 0, -1).applyQuaternion(l.q); controls.target.copy(_f).multiplyScalar(Math.min(_f.y < -1e-3 ? -l.p.y / _f.y : 1e9, table.o.d)).add(l.p);
    if (ptr.on && table.w > .25) { ray.setFromCamera(mouse.set(ptr.x / innerWidth * 2 - 1, 1 - ptr.y / innerHeight * 2), camera); hover = board.land.pick(ray.ray); }
    camera.updateMatrixWorld(true); const a = table.pane(camera), w = innerWidth, h = innerHeight; if (a) { const x = Math.floor(a[0] * w) - 2, y = Math.floor(a[1] * h) - 2; renderer.setScissor(x, y, Math.ceil(a[2] * w) + 5, Math.ceil(a[3] * h) + 5); renderer.setScissorTest(true); }      // what lies beside the board nobody sees
    drawScene(now, 0); table.kept(still.kept, camera);
  } finally { renderer.setScissorTest(false); nested = near.aside = false; swapShade(); camera.position.copy(p); camera.quaternion.copy(r); controls.target.copy(t); camera.near = close; camera.updateProjectionMatrix(); camera.updateMatrixWorld(true); near.touch(); }
  table.ready();
}
/** through the board: the window's camera is the view's own from now on; over: how much nearer the wheel still wants to go, in doublings */
function through(o, over) {
  foot.through(); foot.offer(false); swapShade(); camera.near = .5; camera.fov = o.fov; lens(0); controls.target.set(o.x, 0, o.z); camera.position.set(o.x, o.d * Math.cos(o.phi), o.z + o.d * Math.sin(o.phi)); controls.update(); touched = false; lastDist = 0; glide = null; dive.stop(); drawnAt = 0; signKey = '';
  if (!['top', 'tilt'].includes(settings.view)) setView(settings.view === 'flat' ? 'flat' : 'top', true);
  if (over > 0) { const n = v => v / innerWidth * 2 - 1; touched = true; dive.wheel(-Math.min(400, over / 0.0026), ptr.on ? n(ptr.x) : 0, ptr.on ? 1 - ptr.y / innerHeight * 2 : 0); } stir(1500);
}
/** the glass before the eye: k 0: the board's, its middle between the bars, 1: a person's, wide, its middle the window's; close: the near plane */
let sunk = 0, bent = 0;                                 // bent: degrees more or less, when one aims or runs
function lens(k, close, by = 0) {
  if (close && Math.abs(camera.near - close) > close * .01) camera.near = close; else if (k === sunk && k && Math.abs(by - bent) < .02) return;
  sunk = k; bent = by; const w = innerWidth, h = innerHeight; camera.fov = (w / h < 1 ? 56 : 42) + (w / h < 1 ? 14 : 20) * k + by; camera.setViewOffset(w, h, 0, Math.round((mapBottom - mapTop) / 2 * (1 - k)), w, h); camera.updateProjectionMatrix(); PSCALE.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
}
let idleAt = performance.now(), hint = null, hintKey = '', hintBusy = false;
function idle() { idleAt = performance.now(); hint = null; }
// The player is to move and does nothing: after ten seconds a sound and a sign, after a minute once more, then peace. In a
// covered tab its title says so too.
// Somebody has left a live game: a great countdown in the middle below, then the computer plays for him (game-core.js).
let drawnRev = -1, drawnMine = false;
/** shown or not; nothing is said to the page when it is so already */
const show = (el, on) => { if (el.hidden === on) el.hidden = !on; };
function farewell() {
  const gone = state?.winner === null && !state.tape && !G.resting(state) ? state.players.filter(p => p.awaySince && !p.deputy && p.alive !== false) : [], box = $('away');
  show(box, gone.length > 0);
  if (!gone.length) return;
  const p = gone.sort((a, b) => a.awaySince - b.awaySince)[0], left = Math.max(0, Math.ceil((G.AWAY_MS - (Date.now() - p.awaySince)) / 1000));
  box.style.setProperty('--team', p.color); box.style.setProperty('--part', left / (G.AWAY_MS / 1000));
  box.querySelector('b').textContent = left;
  const text = $t`${p.person || p.name} hat das Spiel verlassen`; if (box.querySelector('strong').textContent !== text) box.querySelector('strong').textContent = text;
}
// A break for all (game-core.js rest): one asks, the others agree, then the game lies still until somebody goes on.
let restKey = '';
function drawRest() {
  const r = state.rest, live = state.config?.kind === 'live' && !state.tape && state.winner === null && state.room?.role === 'player' && !state.room.local;
  const asked = r && !r.on && Date.now() - r.seen < 60000, on = !!r?.on && live;
  show($('rest'), live && !on);
  if (document.body.classList.contains('resting') !== on) document.body.classList.toggle('resting', on);
  const box = $('break'), people = state.players.filter(p => p.kind === 'human'), key = live && (asked || on) ? JSON.stringify([r, people.map(p => p.present)]) : '';
  if (key === restKey) return;
  restKey = key; box.hidden = !key; box.classList.toggle('on', on);
  if (!key) return;
  const name = p => p.person || p.name, mine = r.by === state.me, agreed = r.yes.includes(state.me), missing = people.filter(p => !p.present && p.id !== state.me);
  box.querySelector('strong').textContent = on ? $t`Pause` : mine ? $t`Pause vorgeschlagen` : $t`${name(state.players[r.by])} möchte eine Pause`;
  box.querySelector('ul').replaceChildren(...people.map(p => { const li = document.createElement('li'); li.style.setProperty('--team', p.color); li.className = (on ? p.id === state.me || p.present : r.yes.includes(p.id)) ? 'yes' : ''; li.textContent = name(p); return li; }));
  box.querySelector('small').textContent = on ? $t`Alles ist gespeichert. Ihr könnt die Seite schließen und später über denselben Link weiterspielen.` : agreed ? $t`Warte auf die anderen …` : $t`Einverstanden?`;
  const button = (text, what, cls) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.className = cls || ''; b.onclick = async () => { b.disabled = true; try { await G.rest(state, what); } catch { b.disabled = false; } restKey = null; drawRest(); refresh(); if (!myTurn()) runAI(); }; return b; };
  box.querySelector('p').replaceChildren(...(on ? [button(missing.length ? $t`Ohne ${new Intl.ListFormat(locale).format(missing.map(name))} weiterspielen` : $t`Weiterspielen`, 'go', 'primary')] : agreed ? [button($t`Doch nicht`, 'no')] : [button($t`Weiterspielen`, 'no'), button($t`Pause machen`, 'yes', 'primary')]));
}
$('rest').onclick = () => G.rest(state, 'ask').then(() => { drawRest(); refresh(); }).catch(() => UI.toast({ icon: 'bad', text: $t`Die Pause hat nicht geklappt. Bitte die Seite neu laden.`, kind: 'rest' }));
setInterval(() => {
  if (!board || window.bollwerk?.state !== state) return;                 // the game is still being set up
  farewell(); drawRest(); drawClock();
  if (myTurn() && !presentation && !aiBusy) G.ready(state);                                // he sees his turn: his seconds run
  if (state.rev !== drawnRev && !presentation && !acting && !aiBusy) {      // somebody came or went; or the player has ended his turn at his other window
    const was = drawnMine; drawnRev = state.rev; drawnMine = myTurn(); refresh(); if (was && !drawnMine && state.winner === null) runAI();
  }
}, 250);
// The clock of a live game (game-core.js): quietly in the bar and beside the name of whoever is to move; the last ten seconds
// of one's own turn large in the middle. Who let it run out twice without a move is told how to take over again.
let warned = '';
function drawClock() {
  const me = human(), ms = state.tape ? null : G.timeLeft(state), sec = ms === null ? null : Math.ceil(ms / 1000), mine = !!me && state.cur === me.id, idle = !!me?.idle && me.alive && state.winner === null;
  const text = sec === null ? '' : `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')}`, last = sec !== null && sec <= 10;
  for (const n of [$('tick'), ...document.querySelectorAll('#players .tick')]) { if (n.textContent !== text) n.textContent = text; if (n.classList.contains('last') !== last) n.classList.toggle('last', last); }
  show($('tick'), sec !== null);
  const box = $('clock'), big = idle || mine && last;
  show(box, big);
  if (!big) return;
  $('away').hidden = true;
  box.classList.toggle('idle', idle);
  box.style.setProperty('--part', idle ? 1 : sec / 10);
  box.querySelector('b').textContent = idle ? '' : sec;
  const [head, line] = idle ? [$t`Der Computer spielt für dich`, $t`Klicke irgendwo, dann übernimmst du wieder`] : sec ? [$t`Deine Zeit läuft ab`, $t`Danach werden übrige Truppen gesetzt und der Nächste ist dran`] : [$t`Deine Zeit ist um`, ''];
  if (box.querySelector('strong').textContent !== head) { box.querySelector('strong').textContent = head; box.querySelector('small').textContent = line; }
  if (!idle && sec && warned !== state.turnNo + '') { warned = state.turnNo + ''; dispatchEvent(new CustomEvent('bollwerk:nudge')); }
}
const PATIENCE = [10000, 60000], TITLE = document.title;
let acted = Date.now(), nudges = 0, hisTurn = false, told = null;      // told: the turn whose bonuses were shown
const active = () => { acted = Date.now(); nudges = 0; $('next').classList.remove('call'); document.title = TITLE; if (state && !state.tape) G.awake(state); };
for (const type of ['pointerdown', 'keydown', 'wheel']) addEventListener(type, active, { capture: true, passive: true });
setInterval(() => {
  const turn = !!state && !state.tape && myTurn() && !presentation && !acting;
  if (turn !== hisTurn) {
    // his time ran out (or another page of his played on): the game goes on without him
    if (hisTurn && !acting && !presentation && !myTurn()) { select(null); refresh(); ptr.dirty = true; runAI(); }
    hisTurn = turn; nudges = 0; acted = Date.now(); $('next').classList.remove('call'); document.title = TITLE;
  }
  if (turn && state.phase === 'reinforce' && told !== state.turnNo) { told = state.turnNo; tellBonuses(); }
  if (!turn || nudges >= PATIENCE.length || Date.now() - acted < PATIENCE[nudges]) return;
  nudges++;
  dispatchEvent(new CustomEvent('bollwerk:nudge'));
  UI.toast({ icon: 'notice-turn', text: $t`Du bist am Zug`, color: human()?.color, kind: 'nudge', ttl: 6000 });
  $('next').classList.add('call');
  if (document.hidden) document.title = '● ' + $t`Du bist am Zug`;
}, 1000);
addEventListener('keydown', idle); addEventListener('pointerdown', idle);
async function askHint(force = false) {
  if (presentation) return;
  if (!G.suggest || hintBusy || !state || !myTurn() || (!settings.hints && !force)) return;
  const game = state, keyOf = () => `${state.turnNo}|${state.phase}|${state.left}|${state.terr.map(t => t.armies).join()}`, key = keyOf();
  if (key === hintKey && !force) return;
  hintKey = key; hintBusy = true;
  try {
    const sug = await G.suggest(state);
    if (!sug || state !== game || keyOf() !== key || presentation || !myTurn()) return;
    const x = sug.action || {}, name = id => state.terr[id]?.name ?? '?', from = x.from ?? null, to = x.to ?? x.terr ?? null, kind = x.k || '';
    const pct = typeof sug.chance?.take === 'number' ? `, ${Math.round(sug.chance.take * 100)} %` : '';
    const text = sug.text || (/attack/.test(kind) ? $t`${name(to)} angreifen` + (from !== null ? ', ' + $t`${state.terr[from].armies - 1} gegen ${state.terr[to].armies}` : '') + pct
      : /place/.test(kind) ? $t`${sug.n ?? ''} auf ${name(to)} setzen`.trim() : /fortify|move/.test(kind) ? $t`Truppen von ${name(from)} nach ${name(to)} verschieben`
      : /trade/.test(kind) ? $t`Karten eintauschen` : /turn/.test(kind) ? $t`Zug beenden` : /end|phase/.test(kind) ? $t`Angriff beenden` : '');
    if (!text) return;
    hint = { from: from !== null && state.terr[from] ? from : null, to: to !== null && state.terr[to] ? to : null };
    UI.toast({ icon: 'endphase', text: $t`Vorschlag: ${text}`, terr: hint.to, kind: 'hint', ttl: 7000 });
  } catch { /* no suggestion then */ } finally { hintBusy = false; }
}

// the overlay: a 2D canvas over the scene for what follows the pointer (the ring around the territory under it, the
// selected one, its targets). It is drawn every display frame, also when the scene itself skips frames.
const over2d = document.createElement('canvas');
over2d.id = 'overlay'; over2d.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;pointer-events:none;z-index:1';
renderer.domElement.after(over2d);
// the signs with the armies and the towns' names: sharp at any price (gfx/labels.js, drawSigns); whoever takes the board's own picture has them in it (inPicture)
const signs = document.createElement('canvas'); signs.id = 'signs'; signs.style.cssText = over2d.style.cssText; renderer.domElement.after(signs);
const sctx = signs.getContext('2d'); let signNo = 0, signKey = '', inPicture = false;      // signNo: a number, the selection or the board is another one
function renderBoard() {
  if (nested) { board.signposts.visible = false; for (const s of ambient.names) s.visible = false; return still.draw(camera); }
  board.signposts.visible = inPicture; for (const s of ambient.names) s.visible = inPicture;
  if (inPicture) { placeLabels(board, state, camera, selected, hover, targets, innerWidth, innerHeight, mapTop, mapBottom); if (signKey !== 'none') { sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, signs.width, signs.height); signKey = 'none'; } return still.draw(camera); }
  const k = Math.min(devicePixelRatio || 1, 3), w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
  // nothing has moved and no number has changed: the signs stand as they are
  const key = [eyeNo, w, h, camera.layers.mask, signNo, selected, hover, board.terr[0].label.material.opacity, shaking ? performance.now() : 0].join();
  if (key !== signKey) { signKey = key; placeLabels(board, state, camera, selected, hover, targets, innerWidth, innerHeight, mapTop, mapBottom); if (signs.width !== w || signs.height !== h) { signs.width = w; signs.height = h; } sctx.setTransform(k, 0, 0, k, 0, 0); drawSigns(sctx, board, ambient.names, camera, innerWidth, innerHeight); }
  // the camera has stood for a moment: the layer
  const t = performance.now(), dist = camInfo.dist, low = deep(dist); if (low && (near.growing || board.land.ground.visible || play?.wild)) growing = t;      // (whatever somebody has in his hand moves what else stands)
  let stands = !shaking && t - movedAt > 120 && !(near && !low && dist < DOWN);
  // down on the ground all the more is alike from picture to picture. But what has just come grows for a moment, and a land's glow is in the ground's own paint there
  if (low) stands = stands && t - growing > 900 && t - board.land.paint.uMark.at > 300;
  below = stands && low ? near.split(innerHeight / (2 * dist * near.M * Math.tan(camera.fov * Math.PI / 360))) : null; if (below && play?.live) below.moves.push(play.group);
  if (!stands) { seaAt = t; return still.draw(camera); }
  let dirty = wear(); if (low && (dirty || renderer.shadowMap.needsUpdate)) dirty = 'all';
  if (low && !still.valid) flows = flowing(dist);
  if (low && flows && t - landAt > flows) dirty = 'all';
  if (dirty === 'all' || !still.valid) landAt = t;
  // from afar the sea moves by less than a pixel in this time; among the stars it stands still
  const sea = !water.mesh.visible ? null : t - seaAt > (THEME?.sea === 'space' ? Infinity : dist > 60 ? 85 : 50); if (sea || dirty) seaAt = t;
  still.draw(camera, split, dirty, sea);
}
/** down there rivers and the sea are the ground's own paint: how often (ms) it has to be drawn anew for them to flow, a third of a metre a second, by less than a
 *  pixel at a time; 0: no water in the picture */
function flowing(dist) {
  camera.updateMatrixWorld(); const ground = near.groundY(controls.target.x, controls.target.z);      // asked right when a zoom ends: a look at the ground's height there, no walk along every ray
  for (let y = -0.9; y < 1; y += 0.36) for (let x = -0.9; x < 1; x += 0.3) { const p = dive.glance(x, y, ground); if (p && near.wet(p.x, p.z)) return clamp(2 * dist * near.M / innerHeight * 2000, foot?.on ? 160 : 33, 250); }
  return 0;
}
const octx = over2d.getContext('2d'), _v = new THREE.Vector3();
let overKey = '';
function ringAt(tid, color, width, now, dash) {
  const t = state.terr[tid], y = board.terr[tid].y;
  let x, yy, rx, ry;
  if (plan.on && plan.frame) { [x, yy] = plan.place(t.x, t.z); rx = ry = clamp(board.S * 1.9 * plan.frame.k, 12, 140); }
  else {
    _v.set(t.x, y, t.z).project(camera);
    if (_v.z > 1) return;
    x = (_v.x + 1) / 2 * innerWidth; yy = (1 - _v.y) / 2 * innerHeight;
    _v.set(t.x + board.S * 1.9, y, t.z).project(camera);
    rx = clamp(Math.abs((_v.x + 1) / 2 * innerWidth - x), 12, 140);
    _v.set(t.x, y, t.z + board.S * 1.9).project(camera);
    ry = clamp(Math.abs((1 - _v.y) / 2 * innerHeight - yy), 6, 140);
  }
  octx.beginPath(); octx.ellipse(x, yy, rx, ry, 0, 0, Math.PI * 2);
  octx.setLineDash(dash ? [rx * 0.5, rx * 0.28] : []); octx.lineDashOffset = -now / 40;
  octx.lineWidth = width + 2; octx.strokeStyle = 'rgba(0,0,0,.45)'; octx.stroke();
  octx.lineWidth = width; octx.strokeStyle = color; octx.stroke();
}
/** a place on the ground -> where it stands on the screen, null: behind the camera */
function onScreen(x, z) {
  if (plan.on && plan.frame) return plan.place(x, z);
  _v.set(x, board.land.groundAt(x, z).y + .05, z).project(camera); return _v.z > 1 ? null : [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight];
}
function drawOverlay(now) {
  const k = (window.devicePixelRatio || 1) > 1.5 ? 1.5 : 1, w = Math.round(innerWidth * k), h = Math.round(innerHeight * k);
  if (over2d.width !== w || over2d.height !== h) { over2d.width = w; over2d.height = h; overKey = ''; }
  const claimed = claims.busy(now), busy = (hover !== null && hover !== selected) || hint !== null || claimed;
  if (!busy && overKey === 'empty') return;
  over2d.hidden = !busy;                               // an empty one is no layer for the browser to lay over the board
  const key = !busy ? 'empty' : claimed || hint ? '' : [hover, selected, eyeNo].join();      // a ring that stands still is not drawn again
  if (key && key === overKey) return;
  octx.setTransform(k, 0, 0, k, 0, 0); octx.clearRect(0, 0, innerWidth, innerHeight);
  overKey = key;
  if (!busy || !board) return;
  if (claimed && !bonusOn) claims.draw(octx, now, onScreen, eyeNo);
  if (hover !== null && hover !== selected) ringAt(hover, 'rgba(255,246,208,.9)', 2, now, false);
  if (hint) {                                          // the suggestion: its own light blue, an arrow from source to target
    const pt = id => { const t = state.terr[id]; if (plan.on && plan.frame) return plan.place(t.x, t.z); _v.set(t.x, board.terr[id].y, t.z).project(camera); return [(_v.x + 1) / 2 * innerWidth, (1 - _v.y) / 2 * innerHeight]; };
    if (hint.to !== null) ringAt(hint.to, 'rgba(120,200,255,.95)', 3, now, true);
    if (hint.from !== null && hint.to !== null) {
      const [ax, ay] = pt(hint.from), [bx, by] = pt(hint.to), a = Math.atan2(by - ay, bx - ax);
      octx.setLineDash([]); octx.lineWidth = 4; octx.strokeStyle = 'rgba(120,200,255,.95)'; octx.fillStyle = 'rgba(120,200,255,.95)';
      octx.beginPath(); octx.moveTo(ax, ay); octx.lineTo(bx - Math.cos(a) * 14, by - Math.sin(a) * 14); octx.stroke();
      octx.beginPath(); octx.moveTo(bx, by); octx.lineTo(bx - Math.cos(a - 0.4) * 18, by - Math.sin(a - 0.4) * 18); octx.lineTo(bx - Math.cos(a + 0.4) * 18, by - Math.sin(a + 0.4) * 18); octx.closePath(); octx.fill();
    }
  }
}

// --- the HUD's own controls (gfx/ui.js): the mode buttons, the keys, the rail of helpers, the notices, "minimieren" ---
UI.initToasts({ on: true });
const storyApi = () => window.bollwerk?.story;                 // the story module's own door (story.js): open, credits, facts
playerCard($('players'), seat => { const p = state?.players[seat]; return !p || p.kind === 'neutral' ? null : { bot: p.kind === 'human' ? null : p.bot, person: p.person, me: p.human, color: p.color, away: p.kind === 'human' && !p.human && !p.present }; });
UI.initHud({ onChange: () => { if (state) showRanks(); tipFor = ''; ptr.dirty = true; } });
const keysUi = UI.initKeys(id => {
  if (presentation && ['next', 'deselect'].includes(id)) rush();
  else if (id === 'next') { if (!$('next').hidden) $('next').click(); }      // whatever the button says, the scattering of the armies too
  else if (id === 'bonuses') showBonuses(!bonusOn);
  else if (id === 'deselect') { if (!presentation && selected !== null) { select(null); refresh(); } else if (near?.on || planet?.active) toOverview(); }
  else if (id === 'hint') askHint(true);
  else if (id === 'view') viewBtn.click();
});
$('options').append(keysUi.el);
function openSheet(box) {
  if (box.open) return;
  keys.clear(); edge.on = false;
  box.showModal();
}
function openRules() {
  const page = $('rules-page');
  if (!page.src) page.src = '/rules?v=20';
  openSheet(rulesBox);
}
$('regeln').onclick = openRules;
$('rail-toggle').onclick = () => {
  const story = storyApi()?.available();
  $('set-hints').checked = settings.hints;
  for (const row of prefs.querySelectorAll('[data-story]')) row.hidden = !story;
  if (story) $('set-facts').checked = storyApi().facts();
  openSheet(prefs);
};
$('set-hints').onchange = e => { settings.hints = e.target.checked; hint = null; saveSettings(); };
$('set-facts').onchange = e => storyApi()?.setFacts(e.target.checked);
$('open-film').onclick = () => storyApi()?.film();
// the small pane at the left: the map or the film (story/film.js says which of the two stands there)
for (const b of document.querySelectorAll('#mini-tabs button')) b.onclick = () => { if (b.dataset.mini === 'film') storyApi()?.film(); else dispatchEvent(new Event('bollwerk:film-park')); b.blur(); };
addEventListener('bollwerk:film', e => { document.body.classList.toggle('film-on', e.detail.on); for (const b of document.querySelectorAll('#mini-tabs button')) b.setAttribute('aria-selected', String((b.dataset.mini === 'film') === e.detail.on)); });
$('hint-now').onclick = () => askHint(true);
// the cards' number in the title line: a press spreads the hand, on one's turn or not (cards.js)
$('res').onclick = e => { if (e.target.closest('.res:nth-child(4)') && state.hand?.length) { e.stopPropagation(); $('cards').classList.toggle('show'); } };
// the whole screen for the board; where a browser cannot (an iPhone), the button is not there
$('fullscreen').hidden = !document.fullscreenEnabled;
$('fullscreen').onclick = () => { (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => {}); $('fullscreen').blur(); };
document.addEventListener('fullscreenchange', () => { const word = document.fullscreenElement ? $t`Vollbild beenden` : $t`Vollbild`; $('fullscreen').setAttribute('aria-label', word); $('fullscreen').querySelector('.word').textContent = word; });
for (const box of [prefs, rulesBox]) box.onclick = e => { if (e.target === box || e.target.closest('[data-shut]')) box.close(); };

// === the bonuses === over the whole map, and nothing else on it: no armies, no numbers, no players' colours. Every group of lands is one calm tone
// (its neighbours have others), one in somebody's hand shines in his colour; on each what it brings
let bonusOn = false, bonusSheets = [], bonusTint = [], bonusAt = [], bonusEdge = [], bonusSize = [], bonusSeen = -1, bonusFoot = 0;
const edges = new Zones($('bonus-edge')), TONES = ['#6a8db0', '#bf9f63', '#5aa394', '#a37bab', '#8fae5e', '#bd7f66', '#7f8fc0'];
let bonusTone = [];
/** colour means that somebody has the whole group: his own; a free one is grey */
function zoneColour(c) { const holder = G.holderOf(state, c); return holder ? state.players[holder.id].color : ''; }
/** the board without armies and numbers, the lands in their groups' tones; or as the game has it */
function bareBoard() {
  if (!board?.terr) return;                            // the board is still being made: paintLand() comes back to it
  simArmies(!bonusOn); signs.style.opacity = bonusOn ? 0 : 1;
  for (const [i, t] of state.terr.entries()) board.land.setOwner(i, bonusOn ? bonusTint[t.cont] : colors[t.owner]);
}
function tintBonuses() {
  const colours = G.CONTINENTS.map((_, c) => zoneColour(c));
  bonusTint = colours.map((c, i) => new THREE.Color(c || bonusTone[i])); bonusEdge = bonusEdge.map((e, c) => ({ ...e, colour: colours[c] || bonusTone[c], still: !colours[c] })); bonusSeen = -1;
  bareBoard();
  bonusSize = [...$('continents').children].map(n => { const w = n.querySelector('.words'); return [w.offsetWidth, w.offsetHeight]; }); bonusFoot = document.querySelector('#bonus-map .grow').offsetHeight;
}
let brief = 0, known = false;             // known: "Erneut spielen", he has just seen them
/** the game begins: what the groups of lands bring shows for a moment, over the view as it is; whatever he does next ends it. Not while a group's
 *  border flashes (gfx/claim.js): that says it already */
function tellBonuses() {
  // once, as a new game begins: not with the turns that follow, not when the page is loaded anew
  const game = String(state.room?.id || state.seed); let last = null; try { last = localStorage.getItem('bollwerk.boni'); localStorage.setItem('bollwerk.boni', game); } catch { /* then it shows */ }
  if (known || last === game || state.turnNo > state.players.length) { known = false; return; }
  if (bonusOn || claims.busy(performance.now()) || tutor || SIM || state.tape || document.hidden || unseen() || document.querySelector('dialog[open]')) return;
  showBonuses(true, true); brief = setTimeout(() => { if (brief) showBonuses(false); }, 2500);
}
for (const type of ['pointerdown', 'wheel', 'keydown']) addEventListener(type, e => { if (brief && !e.target.closest?.('#bonuses') && !(type === 'keydown' && (e.key === 'Escape' || e.key.toLowerCase() === 'b'))) showBonuses(false); }, { capture: true, passive: true });
function showBonuses(on, short = false) {
  const was = bonusOn;
  clearTimeout(brief); brief = 0; $('bonus-map').classList.toggle('brief', short);
  stir(); bonusOn = on; if (!on) bareBoard(); $('bonus-map').hidden = !on; $('bonuses').setAttribute('aria-expanded', String(on));
  if (on && !was) {
    bonusSheets = ['overview', 'talk'].filter(id => $(id)?.getAttribute('aria-expanded') === 'true');
    if (bonusSheets.length) { for (const id of bonusSheets) $(id).setAttribute('aria-expanded', 'false'); resize(); }
  } else if (!on && bonusSheets.length) {
    for (const id of bonusSheets.splice(0)) $(id)?.setAttribute('aria-expanded', 'true');
    resize();
  }
  if (!on) return;
  if (!short) { select(null); setView(settings.view, true); }
  // two groups that touch never wear the same tone
  bonusTone = []; for (const c of G.CONTINENTS.keys()) { const beside = new Set(state.terr.filter(t => t.cont === c).flatMap(t => t.adj.map(o => bonusTone[state.terr[o].cont]))); bonusTone[c] = [...TONES.slice(c % TONES.length), ...TONES].find(t => !beside.has(t)) || TONES[c % TONES.length]; }
  bonusEdge = G.CONTINENTS.map((_, c) => ({ loops: outline(state.terr, c) })); tintBonuses();
  // every tile of a group and how far it lies from the group's rim, in the world's measure: once, the camera only looks at them from elsewhere
  bonusAt = G.CONTINENTS.map((_, c) => {
    const rim = bonusEdge[c].loops.flat(), all = state.terr.filter(t => t.cont === c).flatMap(t => t.cells.map(([q, r]) => G.cellPos(q, r))), mx = all.reduce((n, p) => n + p.x, 0) / all.length, mz = all.reduce((n, p) => n + p.z, 0) / all.length;
    return all.map(({ x, z }) => ({ x, z, deep: rim.reduce((d, p) => Math.min(d, Math.hypot(p[0] - x, p[1] - z)), 1e9), far: Math.hypot(x - mx, z - mz) }));
  });
}
/** every group's shining border, above the darkened map (gfx/claim.js) */
function edgeBonuses(now) {
  edges.draw(bonusEdge, now, onScreen, eyeNo, innerWidth, innerHeight, (window.devicePixelRatio || 1) > 1.5 ? 1.5 : 1);
}
/** where the bonuses stand: the disc in its own group's land, its name at it. Where the land is too narrow for one, disc and name stand outside together, as
 *  on a printed map, and a dashed line leads to the land they mean. Nothing ever lies on another group's disc or name */
function placeBonuses() {
  if (bonusSeen === eyeNo) return; bonusSeen = eyeNo;
  const top = mapTop + 4, foot = innerHeight - mapBottom - 24 - bonusFoot, nodes = [...$('continents').children], FULL = innerWidth <= 720 || innerHeight <= 720 ? 38 : 54;
  const groups = nodes.map((n, c) => {
    const at = (bonusAt[c] || []).flatMap(({ x, z, deep, far }) => { const p = onScreen(x, z), q = p && onScreen(x + 1, z); if (!q) return []; const k = Math.hypot(q[0] - p[0], q[1] - p[1]) * .9; return [{ x: p[0], y: p[1], d: deep * k, far: far * k }]; });
    return { n, b: n.querySelector('b'), words: n.querySelector('.words'), line: n.querySelector('i'), size: bonusSize[c] || [0, 0], at };
  }).filter(g => g.at.length);
  let r = FULL / 2; const order = [...groups].sort((a, b) => Math.max(...b.at.map(p => p.d)) - Math.max(...a.at.map(p => p.d)));
  for (const k of [1, .92, .85]) {                       // a little smaller, if then all have room at home
    r = FULL / 2 * k; const put = [];
    for (const g of order) {
      const free = g.at.filter(p => p.d > r * .8 && p.y > top + r && p.y < foot - r && p.x > r + 4 && p.x < innerWidth - r - 4 && put.every(o => Math.hypot(o.x - p.x, o.y - p.y) > 2 * r + 6)), worth = p => Math.min(p.d, r * 1.25) * 3 - p.far * .5;
      g.p = free.length ? free.reduce((a, p) => (worth(p) > worth(a) ? p : a)) : null; if (g.p) put.push(g.p);
    }
    if (put.length === order.length) break;
  }
  const taken = groups.filter(g => g.p).map(g => ({ x: g.p.x, y: g.p.y, w: 2 * r, h: 2 * r })), lines = [];
  const hit = (x, y, w, h) => x - w / 2 < 6 || x + w / 2 > innerWidth - 6 || y - h / 2 < top || y + h / 2 > foot || taken.some(o => Math.abs(o.x - x) < (o.w + w) / 2 + 3 && Math.abs(o.y - y) < (o.h + h) / 2 + 2);
  const show = (g, x, y, k) => {
    g.n.style.transform = `translate(${g.p.x}px,${g.p.y}px)`; g.b.style.transform = `translate(-50%,-50%) scale(${2 * r / FULL})`; g.words.style.transform = `translate(${x}px,${y}px) translate(-50%,-50%) scale(${k})`;
  };
  const out = groups.filter(g => !g.p);
  for (const g of groups) if (g.p) {                     // at home: the name below it, always, else above
    let best = null;
    for (const k of [1, .84, .7]) {
      const w = g.size[0] * k, h = g.size[1] * k, sides = [[0, r + h / 2 + 3], [0, -r - h / 2 - 3]].filter(([x, y]) => !hit(g.p.x + x, g.p.y + y, w, h));
      if (sides.length) { const [x, y] = sides[0]; best = [x, y, k, w, h]; break; }
    }
    if (!best) { taken.splice(taken.findIndex(o => o.x === g.p.x && o.y === g.p.y), 1); g.p = null; out.push(g); continue; }
    const [x, y, k, w, h] = best; taken.push({ x: g.p.x + x, y: g.p.y + y, w, h }); show(g, x, y, k); g.line.hidden = true;
  }
  // --- outside --- as near as there is room off every land, the dashed lines apart from each other
  const side = (a, b, c) => Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x)), cross = (a, b, c, d) => side(a, b, c) !== side(a, b, d) && side(c, d, a) !== side(c, d, b);
  const near = (a, b, o) => { const x = b.x - a.x, y = b.y - a.y, t = clamp(((o.x - a.x) * x + (o.y - a.y) * y) / (x * x + y * y || 1), 0, 1); return Math.hypot(a.x + x * t - o.x, a.y + y * t - o.y); };
  const tiles = groups.flatMap(g => g.at.map(p => ({ x: p.x, y: p.y, g })));
  for (const g of out.sort((a, b) => a.at[0].y - b.at[0].y)) {
    const home = g.at.reduce((a, p) => (p.d * 3 - p.far > a.d * 3 - a.far ? p : a)); let best = null;
    for (const k of [1, .84, .7]) {
      const ww = g.size[0] * k, hh = g.size[1] * k, w = Math.max(2 * r, ww), h = 2 * r + hh + 3;
      for (let d = r + 16; d < 620 && !(best?.cost < d); d += 15) for (let a = 0; a < 32; a++) {
        const p = { x: home.x + Math.cos(a * .19635) * d, y: home.y + Math.sin(a * .19635) * d }, my = p.y + (hh + 3) / 2; if (hit(p.x, my, w, h)) continue;
        if (tiles.some(q => Math.abs(q.x - p.x) < w / 2 + 4 && Math.abs(q.y - my) < h / 2 + 4)) continue;      // on no land whatever
        const cost = d + 250 * (1 - k) + 30 * tiles.filter(q => q.g !== g && near(p, home, q) < 5).length + (near(p, home, { x: p.x, y: p.y + r + hh / 2 + 3 }) < hh / 2 + 2 ? 300 : 0) + lines.reduce((n, l) => n + (cross(p, home, l[0], l[1]) ? 400 : 0), 0) + taken.reduce((n, o) => n + (near(p, home, o) < Math.min(o.w, o.h) / 2 + 4 ? 900 : 0), 0);
        if (!best || cost < best.cost) best = { cost, p, k, w, h, my, hh };
      }
    }
    if (!best) { r = Math.min(r, FULL * .3); best = { p: home, k: .7, w: 2 * r, h: 2 * r, my: home.y, hh: g.size[1] * .7 }; }
    g.p = best.p; taken.push({ x: best.p.x, y: best.my, w: best.w, h: best.h }); lines.push([best.p, home]); show(g, 0, r + best.hh / 2 + 3, best.k);
    const long = Math.hypot(home.x - g.p.x, home.y - g.p.y) - r; g.line.hidden = long < 6;
    g.line.style.width = Math.max(0, long) + 'px'; g.line.style.transform = `rotate(${Math.atan2(home.y - g.p.y, home.x - g.p.x)}rad) translateX(${r}px)`;
  }
}
$('bonuses').onclick = () => showBonuses(!bonusOn);
$('bonus-map').onclick = () => showBonuses(false);
addEventListener('keydown', e => { if (bonusOn && e.key === 'Escape') { e.stopImmediatePropagation(); showBonuses(false); } }, true);


// leaving: to the title page, where "Fortsetzen" leads back into the room; its card there gets a small picture of the whole map
const unseen = () => !!storyApi()?.watching();      // the film covers the board (or draws it: filmWay): nothing to draw
const miniBtn = document.createElement('button'); miniBtn.id = 'minimise'; miniBtn.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg> ' + $t`verlassen`; miniBtn.title = $t`Zu deinen Spielen (diese Partie bleibt erhalten)`;
$('bar').append(viewBtn, miniBtn);
/** a small picture of the whole map as it stands now (a JPEG data URL), taken with the world camera */
function snapshot() {
  if (!board) return null;
  const p = camera.position.clone(), t = controls.target.clone();
  try {
    lookAt(home.x, home.z, fit); inPicture = true; drawScene(performance.now(), 0);
    const cv = document.createElement('canvas'), src = renderer.domElement; cv.width = 420; cv.height = Math.round(420 * src.height / src.width);
    cv.getContext('2d').drawImage(src, 0, 0, cv.width, cv.height);
    return cv.toDataURL('image/jpeg', 0.72);
  } catch { return null; } finally { inPicture = false; camera.position.copy(p); controls.target.copy(t); controls.update(); }
}
function minimise() {
  skipCombat();
  try { window.bollwerkSite?.setPreview?.(state.room?.id ?? state.roomId ?? String(state.seed), snapshot()); } catch { /* the card does without a picture */ }
  location.href = '/';
}
miniBtn.onclick = minimise;
// the view and the sound are signs beside the menu; the eye on the small map shows the bonuses on the large one;
// everything else that is not the game itself stands in one menu, in words
const gameMenu = document.createElement('div'); gameMenu.id = 'game-menu'; gameMenu.hidden = true; gameMenu.setAttribute('role', 'menu');
const openMenu = on => { if (on) giveUp(); gameMenu.hidden = !on; $('menu-open').setAttribute('aria-expanded', String(on)); };
// what helps, how it looks, what becomes of the game: three groups, the last ends it
for (const group of [[['hint-now', $t`Tipp`], ['regeln', $t`Anleitung`]], [['fullscreen', $t`Vollbild`], ['rail-toggle', $t`Einstellungen`]], [['rest', $t`Pause`], ['minimise', $t`Spiel verlassen`]]]) {
  const box = document.createElement('div'); box.setAttribute('role', 'group'); gameMenu.append(box);
  for (const [id, word] of group) {
    const b = $(id); if (!b) continue;
    for (const n of [...b.childNodes]) if (n.nodeType === 3) n.remove();
    const w = document.createElement('span'); w.className = 'word'; w.textContent = word; b.append(w); b.setAttribute('role', 'menuitem'); b.removeAttribute('title'); box.append(b);
  }
}
$('bar').append(gameMenu); { const signs = document.createElement('span'); signs.id = 'sound-signs'; signs.append($('snd-tune'), $('snd')); $('menu-open').before($('viewmode'), signs); } $('bonuses').append(Object.assign(document.createElement('span'), { className: 'word', textContent: $t`Boni` })); $('bonuses').title += ' (B)'; $('res').after($('bonuses'));
// a game with a room of its own can be given up: the same small flag as on the title page, in the menu's last group; it asks once more
let flag = null;
async function giveUp() {
  const id = state?.room?.id, can = id && state.room.role === 'player' && state.winner === null && !state.tape;
  flag?.remove(); flag = null; if (!can) return;
  const { surrender } = await import('./site/mygames.js?v=22'); if (gameMenu.hidden) return;
  flag?.remove(); flag = surrender(id, () => { location.href = '/'; }); flag.id = 'surrender'; flag.setAttribute('role', 'menuitem'); $('minimise').after(flag);
}
$('menu-open').onclick = e => { e.stopPropagation(); openMenu(gameMenu.hidden); };
gameMenu.addEventListener('click', e => { if (e.target.closest('button')) openMenu(false); });
addEventListener('pointerdown', e => { if (!gameMenu.hidden && !e.target.closest('#game-menu,#menu-open')) openMenu(false); }, true);
addEventListener('keydown', e => { if (e.key === 'Escape' && !gameMenu.hidden) { e.stopImmediatePropagation(); openMenu(false); } }, true);
const flashEl = document.createElement('div'); flashEl.id = 'flash'; document.body.append(flashEl);
addEventListener('bollwerk:nuke', e => {
  const tid = e.detail?.terr, t = state?.terr[tid];
  flashEl.classList.remove('on'); void flashEl.offsetWidth; flashEl.classList.add('on');
  if (t) { board.terr[tid].flash = 3; UI.toast({ icon: 'strategic', text: $t`Atomschlag auf ${t.name}`, color: state.players[t.owner]?.color, terr: tid, kind: 'nuke', ttl: 9000 }); }
});

// A new game begins at its table (site/newroom.js, lobby/tisch.js): there the map and the opponents are chosen and the
// others arrive. After a game everybody who played it is asked to go on together: the same people's next table.
const newTable = () => import('./site/newroom.js?v=22').then(m => m.openNewRoom());
/** alone against computers: the next game begins right here, with the same seats, and the land, the camera and every setting
 *  stay as they are. false: not possible, then by the table */
async function replay(room) {
  if (company() || state.config.teams) return false;
  try {
    const { bot, botSeat } = await import('./site/bots.js');
    const seats = state.config.seats.map(x => { const b = bot(x.bot || x.net); return x.kind === 'human' ? { kind: 'human', from: 0, color: x.color } : { ...(b ? botSeat(b) : { kind: x.kind }), name: x.name, color: x.color }; });
    const r = await fetch(`/api/rooms/${room}/start`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify({ seats }) });
    if (!r.ok) return false;
    history.replaceState(null, '', '/' + room);
    const next = await G.joinGame(room, null); next.resumed = '';
    $('again').disabled = false; told = null; known = true; foreign.length = 0;
    await start(undefined, next);
    return true;
  } catch (e) { console.warn('replay:', e); return false; }
}
/** the game among people is over: whoever has gone on to the next table already is told here, until one follows (or stays) */
async function whoWaits(game) {
  const id = game.room?.id, read = async room => { const r = await fetch('/api/rooms/' + room); return r.ok ? r.json() : null; }; if (!id) return;
  while (state === game && !$('again').disabled) {
    if (!document.hidden) try {
      const next = (await read(id))?.config?.again, table = next && await read(next.room), mine = next?.seats[human()?.id];
      const there = (table?.state === 'waiting' ? table.seats : []).filter(s => s.kind === 'human' && s.present && s.seat !== mine).map(s => $name(s.name));
      if (state !== game) return;
      $('overAsk').textContent = there.length ? $t`Schon am Tisch: ${new Intl.ListFormat(locale).format(there)}` : $t`Gemeinsam weiterspielen?`; $('overAsk').classList.toggle('there', there.length > 0);
    } catch { /* the next time */ }
    await new Promise(done => setTimeout(done, 3000));
  }
}
async function playOn() {
  // the room may have let go of this page when the game ended: its name still stands in the address; whether he sat in it, the server knows
  const id = state.room?.id || /^\/([a-z]+-[a-z]+-\d{3})\/?$/.exec(location.pathname)?.[1], go = $('again');
  if (!id || state.room && state.room.role !== 'player') return newTable();
  go.disabled = true; go.textContent = $t`Einen Moment …`;
  if (state.winner === null) await fetch(`/api/rooms/${id}/giveup`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: '{}' }).catch(() => {});      // he is out, the computers alone are left: their game ends
  for (let i = 0; i < 12; i++) {                        // the room learns of the game's end a moment after this page
    const r = await fetch(`/api/rooms/${id}/again`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: '{}' }).catch(() => null);
    if (r?.ok) {
      const next = await r.json();
      (await import('./site/room.js?v=16')).remember(next.room, next.seat, human()?.person || human()?.name || 'Gast');
      if (await replay(next.room)) return;
      location.href = next.url + (company() ? '' : '?go');      // against computers alone it begins at once, as it was (lobby/tisch.js)
      return;
    }
    if (r && r.status !== 409) break;
    await new Promise(done => setTimeout(done, 700));
  }
  newTable();
}

/** the armies in hand, scattered by chance over the own lands at the front (no front: over all) */
async function scatter() {
  const game = state, own = G.owned(state, state.cur), front = own.filter(t => [...G.around(state, t.id)].some(o => state.terr[o].owner !== state.cur && !G.ally(state, state.cur, state.terr[o].owner))), pool = front.length ? front : own, share = new Map();
  for (let i = state.left; i > 0; i--) { const t = pool[Math.floor(Math.random() * pool.length)]; share.set(t, (share.get(t) || 0) + 1); }
  for (const [t, n] of share) {
    if (state !== game || !myTurn() || state.phase !== 'reinforce' || !await G.place(state, t.id, n) || state !== game) break;
    board.terr[t.id].flash = 1; fx.place(t.x, board.terr[t.id].y, t.z, colors[t.owner], n);
  }
}
let moving = false;                        // the last press is still on its way: a held key presses faster than the core answers
$('next').onclick = async () => { if (moving) return; moving = true; try { await goForward(); } finally { moving = false; } };
async function goForward() {
  if (presentation || acting || !myTurn()) return;
  const game = state;
  $('dice').hidden = true;
  if (state.phase === 'reinforce') {
    if (state.mustTrade) return document.querySelector('#cards .trade')?.click();
    acting = scatter(); try { await acting; } finally { acting = null; }
    if (state !== game) return;
    select(null); return refresh();
  }
  if (state.phase === 'attack') await G.endAttack(state); else if (state.phase === 'fortify') await G.endTurn(state);
  if (state !== game) return;
  select(null); refresh();
  if (!myTurn()) runAI();
}
$('new').onclick = () => { prefs.close(); newTable(); };
$('again').onclick = playOn;
$('next-map').onclick = async e => {
  const b = e.currentTarget, [{ LIST }, { openNewRoom }] = await Promise.all([import('./maps/list.js'), import('./site/newroom.js?v=22')]), at = LIST.findIndex(m => m.id === kindred(G.MAP));
  b.disabled = true; b.textContent = $t`Einen Moment …`;
  openNewRoom({ map: LIST[(at + 1) % LIST.length].id, bots: state.players.map(p => p.bot).filter(Boolean), go: true });
};
// folded up it keeps its title and its buttons: the way on stays in reach
$('look-on').onclick = () => { $('over').classList.add('small'); };

// === turns ===
let aiTimer = 0, aiBusy = false;
/** between two turns, ms; with others up to the next stroke of the common clock, so that all go on together (site/clock.js) */
const breath = () => { if (since(state) === null) return 220; const left = BEAT - now() % BEAT; return left < 120 ? left + BEAT : left; }, BEAT = 300;
/** other people play in this game */
const company = () => state.players.some(p => p.kind === 'human' && !p.human);
/** a turn of several fights is told one after the other, each land changing hands before the next fight begins: quick, but so
 *  that one can follow, half a second for each at least. A click ends the fight on the screen, the next one is told again */
async function tellTurn(fights, before, armies, still) {
  const terr = state.terr.map((t, i) => Object.assign(Object.create(Object.getPrototypeOf(t)), t, { owner: before[i], armies: armies[i] }));
  const told = Object.assign(Object.create(Object.getPrototypeOf(state)), state, { terr });
  let pace = clamp(8 / fights.length, 0.5, 1.2);
  // a few attacks on the player take their time; several people at a table: on any of them, so that all are told it alike
  const me = human(), all = together(state), mine = p => all ? state.players[p]?.kind === 'human' : !!me && p === me.id, onMe = fights.filter(g => mine(terr[g.to].owner)).length;
  for (const g of fights) {
    if (UI.racing()) return;
    const from = terr[g.from], to = terr[g.to];
    beginBattle();
    battles.start({ from: g.from, to: g.to, lossA: g.lossA, lossD: g.lossD, conquered: g.conquered, rounds: g.rolls.length, force: Math.max(0, from.armies - 1), garrison: to.armies, colorA: colors[g.p], colorD: colors[to.owner], focus: null });
    const now = presentation, long = mine(to.owner) && pace >= 0.5 ? Math.max(pace, onMe <= 3 ? 1.8 : 0.9) : pace;
    now.brief = pace < 0.5;
    // its result first, then the show
    from.armies = Math.max(1, from.armies - g.lossA); to.armies = Math.max(1, to.armies - g.lossD);
    if (g.conquered) { const moved = Math.min(from.armies - 1, g.last.moved || g.last.a.length) || 1; to.owner = g.p; to.armies = moved; from.armies = Math.max(1, from.armies - moved); board.terr[g.to].flash = 1; }
    paintLand(told);
    await revealAfterCombat(false, long);
    if (G.placedSince(state)) pace = 0.35;      // the next player has placed already: the rest in a hurry, but told
    if (!still()) return;
  }
}
async function runAI() {                        // async: a computer turn (or another player's, from the room) comes from the core's worker
  clearTimeout(aiTimer);
  if (aiBusy || presentation) return;
  const me = human(), tape = state.tape, jumps = tape?.jumps;
  if (SIM && tape && !tape.playing) { aiTimer = setTimeout(() => { tape.seek(0); tape.playing = true; tapeJumped(); }, 4000); return refresh(); }      // from the beginning again
  if (tape ? !tape.playing : state.winner !== null || myTurn() || (me && !me.alive && !company() && !state.players.some(p => p.alive && G.ally(state, me.id, p.id)))) { tapeUi?.draw(); return refresh(); }
  // the turn happens at once; its battles are shown from what changed (at most a handful per turn)
  const before = state.terr.map(t => t.owner), armies = state.terr.map(t => t.armies), alive = state.players.map(p => p.alive);
  const game = state;
  aiBusy = true; raised.length = 0;
  let touched;
  try { touched = new Set(await G.aiTurn(state)); }
  catch (e) { finishBattle(); throw e; }
  finally { aiBusy = false; }
  if (game !== state) { if (state && !myTurn()) aiTimer = setTimeout(runAI, 0); return; }                   // a new game began meanwhile
  let shown = 0, placed = 0;
  // the fights of this turn, roll by roll: one battle per run of rolls between two territories, sized by what stood there before
  const evs = foreign.splice(0), fights = [];
  for (const d of evs) {
    if (!state.terr[d.from] || !state.terr[d.to]) continue;
    let g = fights.at(-1);
    if (g?.from !== d.from || g.to !== d.to) fights.push(g = { p: d.p, from: d.from, to: d.to, foe: d.foe, lossA: 0, lossD: 0, conquered: false, rolls: [], last: null });
    g.lossA += d.lossA; g.lossD += d.lossD; g.conquered = g.conquered || d.conquered; g.rolls.push(d); g.last = d;
  }
  const fromEvents = fights.length > 0;
  // the fights begin with what stands there after placing
  const stood = armies.slice(), fresh = raised.splice(0);
  for (const [t, n] of fresh) stood[t] += n;
  let feed = null;
  const staged = fights.length > 0 && !document.hidden && !unseen() && !(tape?.pace > 1) && !UI.racing(), still = () => game === state && tape?.jumps === jumps;
  if (staged) {
    game.telling = Date.now();
    for (const [t, n] of fresh) fx.place(state.terr[t].x, board.terr[t].y, state.terr[t].z, colors[before[t]], n);
    placed = 2;
    try { await tellTurn(fights, before, stood, still); } catch (e) { console.error(e); battles.clear(); finishBattle(); } finally { game.telling = 0; }
    if (!still()) return;
    feed = fights.find(g => me && before[g.to] === me.id) || null;
  } else for (const g of fights) {
    if (me && before[g.to] === me.id) feed = g;
    if (shown++ < 3 && !UI.racing()) battleFx(g.from, g.to, { lossA: g.lossA, lossD: g.lossD, conquered: g.conquered, eliminated: null }, g.rolls.length, before[g.to], false, Math.max(0, stood[g.from] - 1), stood[g.to]);
  }
  const lastLost = {};
  const lost = [];
  for (const t of state.terr) {
    if (t.owner === before[t.id]) {
      if (touched.has(t.id) && t.armies > armies[t.id] && placed++ < 2) fx.place(t.x, board.terr[t.id].y, t.z, colors[t.owner], t.armies - armies[t.id]);
      continue;
    }
    lastLost[before[t.id]] = t.id;
    if (me && before[t.id] === me.id && shown < 4) lost.push(t);
    if (fromEvents || shown++ >= 3) continue;
    const near = t.adj.map(o => state.terr[o]).filter(o => o.owner === t.owner), src = near.find(o => touched.has(o.id)) || near[0];
    if (src) battleFx(src.id, t.id, { conquered: true, lossA: clamp(armies[src.id] - src.armies - t.armies, 0, 5), lossD: armies[t.id], eliminated: null }, 3, before[t.id]);
    else fx.conquest(t.x, board.terr[t.id].y, t.z, colors[t.owner]);
  }
  tapeUi?.draw();
  if (battles.resolving) beginBattle();
  if (tape?.pace > 1) rush();
  game.telling = Date.now(); try { await revealAfterCombat(false); } finally { game.telling = 0; }
  if (game !== state || tape?.jumps !== jumps) return;
  for (const id of touched) board.terr[id].flash = 1;
  if (fights.length) { const g = feed || fights[fights.length - 1]; duel = [state.players[g.p] || null, state.players[g.foe ?? before[g.to]]]; showDice(g.from, g.to, { ...g, rounds: g.rolls.length }); }
  for (const t of lost.slice(0, 4)) UI.toast({ icon: 'notice-lost', text: $t`${t.name} verloren an ${state.players[t.owner].name}`, color: state.players[t.owner].color, terr: t.id, kind: 'lost' });
  state.players.forEach((p, i) => {
    const tid = lastLost[i];
    if (alive[i] && !p.alive && tid !== undefined) { fx.eliminated(state.terr[tid].x, board.terr[tid].y, state.terr[tid].z, colors[i]); UI.toast({ icon: 'notice-out', text: $t`${p.name} ist besiegt`, color: p.color, kind: 'out', ttl: 8000 }); }
  });
  refresh();
  if (myTurn()) { UI.toast({ icon: 'notice-turn', text: $t`Du bist am Zug`, color: me?.color, kind: 'turn' }); idle(); }
  // between two turns of computer players a breath; another person's next move is shown as soon as it is here (aiTurn waits for it)
  const cur = state.players[state.cur], person = cur.kind === 'human' && !cur.deputy && !state.room?.stopped;
  aiTimer = setTimeout(runAI, tape ? 900 / tape.pace : person || UI.racing() ? 0 : breath());
}
/** the recording was set to another moment, or goes on */
let tapeUi = null;
function tapeJumped() {
  clearTimeout(aiTimer);
  battles.clear(); finishBattle(); foreign.length = 0; holders = []; claims.clear();
  $('dice').hidden = true;
  refresh();
  if (state.tape.playing) aiTimer = setTimeout(runAI, 300);
}

async function start(seed = Math.floor(Math.random() * 1e6), joined = null) {
  clearTimeout(aiTimer);
  state = joined || await G.newGame(tutor ? tutor.GAME : { seed, ai: 3, start: 'normal' });
  finishBattle();
  foreign.length = 0;
  colors = state.players.map(p => new THREE.Color(p.color));
  over = false; $('over').hidden = true; $('dice').hidden = true;
  holders = []; claims.clear();
  select(null); const built = await buildBoard(); refresh();
  if (built) {
    battles.warm(); if (pendingLevel !== null) { applyLevel(pendingLevel); pendingLevel = null; }
    warming = true; try { await warm(renderer, scene, camera); } finally { warming = false; }      // no picture until its shaders are there
    if (near) { const n = near; setTimeout(() => { if (n === near) n.prepare(renderer, scene, camera, () => camera.position.distanceTo(controls.target) < fit * .7).then(() => { if (n === near) return planet?.prepare(renderer, camera, stir); }).catch(e => console.error(e)); }, 300); }      // the way down is made ready once the game runs
    const now = board; idly(battles.rehearse(), () => board === now);
  }
  // for the tests: the state, the rules, the frame time, and where a territory is on the screen
  window.bollwerk = { ...(window.bollwerk || {}), state, G, seed, perf, battles, refresh() { refresh(); if (!myTurn()) runAI(); }, fx: { get level() { return fxLevel; }, particles: PARTICLES, live: () => fx.life.reduce((n, l) => n + (l > 0 ? 1 : 0), 0) },
    setDay(t) { dayFixed = t; },
    get near() { return near; }, get landing() { return landing; }, look(x, z, dist) { touched = true; glide = null; dive.stop(); lookAt(x, z, dist); stir(2000); },
    // A notice at the top right, for every module: toast({icon: an icon's name (assets/icons/<name>.svg) or one character, text, color: a player's colour, terr: a
    // territory id (a click jumps there), ttl: ms on screen (5000), kind: a word (the same kind and text within 2 s shows once)}).
    // Texts are set as plain text, never as HTML. The switch is Einstellungen > Einblendungen.
    toast: UI.toast,
    get selected() { return selected; },
    get battlePending() { return presentation?.finished; },
    minimise, snapshot, filmWay,
    // For other modules (the sound): read-only, kept current every display frame, nothing is allocated per frame.
    //   camera      {x, y, z} the camera's position, {tx, tz} the point on the ground it looks at (world units),
    //               dist: camera to that point, zoom: 0 (the whole map) .. 1 (as close as it goes)
    //   dayPhase    {phase: 0..1 through the day (0 sunrise, 0.38 noon, 0.74 sunset, 0.9 midnight), night: true in the dark part}
    //   projectPoint(x, z) -> {x, y: screen position 0..1 from the top left, off: true when outside the picture or behind
    //               the camera}: ONE shared object, overwritten by the next call (copy what you keep)
    camera: camInfo, dayPhase: dayInfo,
    projectPoint(x, z) {
      _pp.set(x, board.land.groundAt(x, z).y, z).project(camera);
      ppOut.x = (_pp.x + 1) / 2; ppOut.y = (1 - _pp.y) / 2; ppOut.off = _pp.z > 1 || ppOut.x < 0 || ppOut.x > 1 || ppOut.y < 0 || ppOut.y > 1;
      return ppOut;
    },
    project(tid) {
      if (plan.on && plan.frame) { const [x, y] = plan.place(state.terr[tid].x, state.terr[tid].z); return { x, y }; }
      const v = new THREE.Vector3(state.terr[tid].x, board.terr[tid].y, state.terr[tid].z).project(camera);
      return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight };
    } };
  if (G.chat) window.bollwerk.chat = G.chat;        // the room's chat, for every module (the box in the bottom bar uses it)
  if (!feed) feed = UI.initFeed($('log'), G.chat, () => ({ me: state.me ?? human()?.id, color: seat => state.players[seat]?.color, others: !state.tape && (multiplayer() || state.players.some(p => p.bot)), answer: () => { if (!company()) bots.answer(); } }));
  bots ||= banter(G, () => !state.tape && !company() && state.winner === null ? state : null, line => { G.chat.history.push(line); for (const cb of G.chat.listeners) cb(line); });
  feed.reset(); feed.refresh(state);
  if (state.tape && SIM) {                             // the bare land first; the page around it shows it and then lets the game begin
    const tape = state.tape, from = perf.frames; tape.pace = 2; tape.playing = false; dayFixed = .38; simArmies(false); resize(); lookAt(home.x, home.z, fit); simFrame(innerWidth, innerHeight);
    window.bollwerk.sim = { get ready() { return perf.frames > from + 5; }, play() { stir(1200); simArmies(true); for (const t of board.terr) t.label.material.opacity = 0; const t0 = performance.now(), show = now => { const k = Math.min(1, (now - t0) / 700); for (const t of board.terr) t.label.material.opacity = k; if (k < 1) requestAnimationFrame(show); else { tape.playing = true; tapeJumped(); } }; requestAnimationFrame(show); } };
    return refresh();
  }
  if (state.tape) { document.body.classList.add('taped'); tapeUi = showTape(state.tape, $('orders'), tapeJumped); }
  if (!myTurn()) runAI();
}
let feed = null, bots = null;

// === loop ===
let mapTop = 0, mapBottom = 0;
function resize() {
  const w = innerWidth, h = innerHeight, barH = $('bar').offsetHeight, hudH = $('hud').offsetHeight;
  mapTop = barH; mapBottom = hudH;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w / h < 1 ? 56 : 42;
  // the bars cover the top and the bottom: the picture's centre moves into the free part between them
  camera.setViewOffset(w, h, 0, Math.round((hudH - barH) / 2), w, h);
  if (state) { for (const [id, , phi] of VIEWS) if (phi) wholeAt[id] = fitDistance(w, h, barH, hudH, phi); wholeAt.tilt = fit = fitDistance(w, h, barH, hudH); }      // the tilted one last: it leaves `home` as it is at the start
  overviewMax = Math.max(fit * 1.15, ...['top', 'flat'].map(v => Math.min(wholeAt[v] || 0, fit * 1.5)));      // (upright on a phone the map seen from straight above never clears the film: without a bound one would look at nothing but haze)
  controls.maxDistance = planet && !plan.on ? planet.far(overviewMax, camera, w, h, barH, hudH) : overviewMax;
  camera.far = fit * 8;
  document.documentElement.style.setProperty('--hud-h', hudH + 'px'); document.documentElement.style.setProperty('--bar-h', barH + 'px');
  camera.updateProjectionMatrix();
  PSCALE.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360));
  if (!placed && state && board) {
    placed = true;
    lookAt(home.x, home.z, wholeView());      // every screen starts with the whole map
  } else if (placed && !touched && !SIM) setView(settings.view, true);      // the bars have grown or the window changed: still all of it
  if (SIM && state && placed && board) simFrame(w, h);
  mini.resize(); if (foot?.on) { const k = sunk; sunk = -1; lens(k); }
  viewKey = ''; closeRect = null; stale(); stir();
}
addEventListener('resize', resize);
if (window.ResizeObserver) {
  const bars = new ResizeObserver(() => resize());
  bars.observe($('hud')); bars.observe($('bar'));
}

// the camera's view on the ground, for the minimap
const GROUND = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), NDC = [[-1, 1], [1, 1], [1, -1], [-1, -1]], _quad = Array.from({ length: 4 }, () => new THREE.Vector3());
function viewQuad() {
  for (let i = 0; i < 4; i++) {
    ray.setFromCamera(mouse.set(NDC[i][0], NDC[i][1]), camera);
    if (!ray.ray.intersectPlane(GROUND, _quad[i])) {
      const d = ray.ray.direction, o = ray.ray.origin;       // above the horizon: far away in that direction
      _quad[i].set(o.x + d.x * fit * 6, 0, o.z + d.z * fit * 6);
    }
  }
  return _quad;
}

let last = 0, viewKey = '', warming = false;
const camInfo = { x: 0, y: 0, z: 0, tx: 0, tz: 0, dist: 0, zoom: 0 }, dayInfo = { phase: 0, night: false }, ppOut = { x: 0, y: 0, off: true }, _pp = new THREE.Vector3();
// The numbers (window.bollwerk.perf, shown with ?perf=1) and the governor: gfx/pace.js measures the display frames and
// walks this ladder down and up again so that the scene keeps 60 pictures a second.
//   px: the cap of the pixel ratio · fx: the most the automatic effects may be · shadow: 2 fine, 1 coarse and redrawn
//   less often, 0 the soft blobs · water 1: no surf · low: plain models, few plants, flat sea · every: the scene only
//   every n-th display frame (only a machine without a graphics card gets there; the interface keeps its rate)
const PX = pixelCap, rung = (px, o = {}) => ({ px: Math.min(PX, px), fx: 2, shadow: 2, water: 2, low: false, every: 1, ...o });
// the small board on the table's page (?sim=1) is looked at, not played: it stays sharp and gives up shadows, effects and pictures a second instead
const LADDER = (SIM ? [{}, { shadow: 1 }, { fx: 1, shadow: 0, water: 1 }, { fx: 1, shadow: 0, low: true }, ...[2, 3, 6].map(every => ({ fx: 1, shadow: 0, low: true, every }))].map(o => rung(2, o))
  // with a graphics card the board is never coarser than the page itself: shadows, effects and plants go first, then every second picture
  : !SOFT ? [rung(1.75), rung(1.5), rung(1.25, { shadow: 1 }), rung(1.25, { shadow: 1, water: 1 }), rung(1.25, { fx: 1, shadow: 0, water: 1 }), rung(1, { fx: 1, shadow: 0, water: 1 }), rung(1, { fx: 1, shadow: 0, low: true }), rung(1, { fx: 1, shadow: 0, low: true, every: 2 })]
  : [
  rung(1.75), rung(1.5), rung(1.25, { shadow: 1 }), rung(1, { shadow: 1 }), rung(1, { shadow: 1, water: 1 }), rung(1, { fx: 1, shadow: 0, water: 1 }),
  rung(0.85, { fx: 1, shadow: 0, water: 1 }), rung(0.7, { fx: 1, shadow: 0, water: 1 }), rung(0.6, { fx: 1, shadow: 0, low: true }), rung(0.5, { fx: 1, shadow: 0, low: true }),
  rung(0.5, { fx: 1, shadow: 0, low: true, every: 2 }), rung(0.5, { fx: 1, shadow: 0, low: true, every: 3 }), rung(0.5, { fx: 1, shadow: 0, low: true, every: 6 }),
]).filter((l, i, all) => {                              // a step that changes nothing on this display is none
  const same = (a, b) => Object.keys(a).every(k => k === 'px' ? Math.min(devicePixelRatio, a.px) === Math.min(devicePixelRatio, b.px) : a[k] === b[k]);
  return !i || !same(l, all[i - 1]);
});
const PACE = 'bollwerk.pace3' + (SIM ? '.sim' : '');      // each remembers its own level
const FLOOR = LADDER.findLastIndex(l => l.every === 1);
const perf = { ms: 0, frames: 0, calls: 0, tris: 0, fps: 0, ui: 0, uiWorst: 0, sceneMs: 0, sceneWorst: 0, js: 0, longest: 0, over83: 0, what: '',
               step: 0, pixel: pixelCap, sceneEvery: 1, buildMs: 0 };
let sceneEvery = 1, frameNo = 0, sceneDt = 0, pendingLevel = null;
let lastScene = 0;
const win = { n: 0, ui: 0, uiWorst: 0, scene: 0, sceneN: 0, sceneWorst: 0, t0: 0 };
const GOVERN = new URLSearchParams(location.search).get('gov') !== '0';      // ?gov=0: a test looks at the full picture, however slow
/** a level of the ladder; called right before a picture is drawn, because a new resolution empties the canvas */
function applyLevel(i) {
  const l = LADDER[i], coarse = l.shadow === 1;
  perf.step = i; perf.pixel = pixelCap = l.px; perf.sceneEvery = sceneEvery = l.every;
  lowDetail = l.low; plainWater = l.water < 2; shadowsOff = !l.shadow; fxCap = l.fx;
  if (coarse !== shadowsCoarse) {
    shadowsCoarse = coarse;
    sun.shadow.map?.dispose(); sun.shadow.map = null; sun.shadow.mapSize.setScalar(coarse ? 1024 : 2048); shadowKey = '';
  }
  const want = Math.min(FX_START, fxCap);
  if (fxLevel !== want) setFx(want); else { applyWater(); applyShadows(); }
  const ratio = Math.min(devicePixelRatio, pixelCap);
  if (renderer.getPixelRatio() !== ratio) { renderer.setPixelRatio(ratio); PSCALE.value = renderer.domElement.height / (2 * Math.tan(camera.fov * Math.PI / 360)); }
}
let storedPace = storedLevel(PACE), startLevel = Math.min(FLOOR, Math.max(0, storedPace ?? 0));
try {                                                  // no graphics card behind WebGL: start near the bottom
  const gl = renderer.getContext(), ext = gl.getExtension('WEBGL_debug_renderer_info');
  perf.gpu = ext ? String(gl.getParameter(ext.UNMASKED_RENDERER_WEBGL)) : '';
  if (SOFT) startLevel = FLOOR;
} catch { /* unknown: the governor finds out */ }
if (!GOVERN) startLevel = 0;
const pace = new Pace({ levels: LADDER.length, floor: FLOOR, level: startLevel, mayRise: () => !presentation && !down && !tips.size,
  onLevel: i => prepare(i) });
/** shadows or none are other shaders for every model: they are made first, the old level is drawn until they are there */
async function prepare(i) {
  while (zooming()) await new Promise(done => setTimeout(done, 120));      // never in the middle of a zoom: that is when it would be felt
  if (pace.level !== i) return;
  const l = LADDER[i], casts = Math.min(FX_START, l.fx) === 2 && !!l.shadow;
  if (casts !== sun.castShadow) await rewarm(renderer, scene, camera, () => { sun.castShadow = !sun.castShadow; });
  if (pace.level === i) pendingLevel = i;
}
if (startLevel) pendingLevel = startLevel;
document.addEventListener('visibilitychange', () => pace.pause(performance.now()));
const meter = fpsMeter(document.querySelector('#bar .bar-right') || document.body, $t`Ruhe`); document.querySelector('#bar .bar-right')?.prepend(meter.el);      // quiet, before the signs
const gpu = new GpuClock(renderer.getContext());
function measure(now, uiMs, sceneMs, rendered, resting, what) {
  if (document.hidden || unseen()) return pace.pause(now);
  if (resting) meter.rest(); else if (rendered) meter.drawn(now);
  if (rendered) lastScene = sceneMs;
  if (!GOVERN) pace.pause(now); else if (resting || rate(now) < 2) pace.skip();
  else pace.sample(now, gpu.ms && gpu.ms + uiMs + lastScene);      // only at the full rate late pictures say something
  if (pace.level !== storedPace && pace.held(now)) storeLevel(PACE, Math.min(storedPace = pace.level, FLOOR));
  perf.fps = pace.fps; perf.ms = pace.ms; perf.frames++;
  win.n++; win.ui += uiMs; win.uiWorst = Math.max(win.uiWorst, uiMs);
  if (rendered) { win.scene += sceneMs; win.sceneN++; win.sceneWorst = Math.max(win.sceneWorst, sceneMs); }
  if (uiMs + sceneMs > 8.3) { perf.over83++; perf.what = what; }
  if (now - win.t0 < 1000) return;
  perf.ui = win.ui / win.n; perf.uiWorst = win.uiWorst; perf.js = (win.ui + win.scene) / win.n;
  perf.sceneMs = win.sceneN ? win.scene / win.sceneN : 0; perf.sceneWorst = win.sceneWorst;
  win.n = win.ui = win.uiWorst = win.scene = win.sceneN = win.sceneWorst = 0; win.t0 = now;
}
// the performance readout (Einstellungen › Leistungsanzeige, or ?perf=1): the numbers on the screen, twice a second
{
  const box = document.createElement('pre');
  box.id = 'perf';
  box.style.cssText = 'position:fixed;left:8px;top:calc(var(--bar-h,40px) + 8px);z-index:6;margin:0;padding:6px 9px;font:11px/1.45 ui-monospace,Consolas,monospace;color:#d8f5c8;background:rgba(0,0,0,.72);border:1px solid #5a6a4a;pointer-events:none;white-space:pre';
  document.body.appendChild(box);
  try { new PerformanceObserver(l => { for (const e of l.getEntries()) perf.longest = Math.max(perf.longest, e.duration); }).observe({ entryTypes: ['longtask'] }); } catch { /* not available here */ }
  box.hidden = !SHOW_PERF; meter.el.hidden = SHOW_PERF;
  if (SHOW_PERF) setInterval(() => {
    box.textContent = `${perf.fps.toFixed(0)} Bilder/s · ${perf.ms.toFixed(1)} ms im Mittel\n`
      + `Oberfläche ${perf.ui.toFixed(2)} ms (max ${perf.uiWorst.toFixed(1)})\n`
      + `Szene ${perf.sceneMs.toFixed(1)} ms (max ${perf.sceneWorst.toFixed(1)}) · jedes ${sceneEvery}. Bild\n`
      + `JS je Bild ${perf.js.toFixed(1)} ms · ${perf.calls} Aufrufe · ${(perf.tris / 1000).toFixed(0)}k Dreiecke\n`
      + `Grafikkarte ${gpu.ms ? gpu.ms.toFixed(1) + ' ms je Bild' : 'ohne Angabe'}${performance.now() < awake ? '' : ' · in Ruhe'}\n`
      + `Auflösung x${pixelCap} · Stufe ${perf.step} von ${LADDER.length - 1} · Effekte ${FXQ[fxLevel]} · Schatten ${sun.castShadow ? 'an' : 'aus'}\n`
      + `längste Aufgabe ${perf.longest.toFixed(0)} ms · über 8,3 ms: ${perf.over83}${perf.what ? ' (' + perf.what + ')' : ''} · Aufbau ${perf.buildMs} ms`
      + (board?.army.crowd ? `\nHeer ${board.army.crowd.figures} Figuren · Budget ${board.army.crowd.B}` : '');
    perf.longest = 0;
  }, 500);
}
const _m = new THREE.Matrix4(), _q = new THREE.Quaternion(), _p = new THREE.Vector3(), _s = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// the wheel: one factor a notch, over the whole way (gfx/dive.js); the two-dimensional view and a machine without a graphics card keep the old one
if (!SIM) {
  const el = renderer.domElement; el.removeEventListener('wheel', controls._onMouseWheel);
  el.addEventListener('wheel', e => {
    if ((!near && !planet) || plan.on) return controls._onMouseWheel(e);
    if (table?.on) { e.preventDefault(); return table.zoom(-e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * 0.0026); }
    // out again soon after one came through the board: first to the overview as the board shows it, then back on the chair
    if (returning || e.deltaY > 0 && table?.left > 0 && !near?.on) { if (e.deltaY < 0) { returning = false; glide = null; } else { e.preventDefault(); e.stopImmediatePropagation(); if (!returning) { returning = true; dive.stop(); glide = { phi: table.o.phi, theta: 0, centre: true, d: table.o.d }; } stir(); return; } }
    e.preventDefault(); const r = el.getBoundingClientRect(); glide = null; stir();
    dive.wheel(e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1) * (e.ctrlKey ? 4 : 1), (e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2);
  }, { passive: false });
  // touch belongs to this handler alone, mouse to OrbitControls: never both at once
  el.removeEventListener('pointerdown', controls._onPointerDown); el.removeEventListener('pointercancel', controls._onPointerUp);
  el.addEventListener('pointerdown', e => { dive.stop(); if (e.pointerType !== 'touch') controls._onPointerDown(e); });
  el.addEventListener('pointercancel', e => { if (e.pointerType !== 'touch') controls._onPointerUp(e); });
  // no browser pinch-zoom on the board or across the page
  for (const type of ['touchstart', 'touchmove']) el.addEventListener(type, e => e.preventDefault(), { passive: false });
  addEventListener('touchmove', e => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  for (const type of ['gesturestart', 'gesturechange']) addEventListener(type, e => e.preventDefault(), { passive: false });
  // one finger pans or taps; two fingers pinch about their middle and pan together; no tap after a pinch
  const panPx = (dx, dy) => {
    if (!dx && !dy) return;
    camera.updateMatrixWorld();
    const k = 2 * camera.position.distanceTo(controls.target) * Math.tan(camera.fov * Math.PI / 360) / innerHeight * controls.panSpeed;
    _p.setFromMatrixColumn(camera.matrix, 0); _f.crossVectors(UP, _p);
    const mx = (-_p.x * dx + _f.x * dy) * k, mz = (-_p.z * dx + _f.z * dy) * k;
    controls.target.x += mx; controls.target.z += mz; camera.position.x += mx; camera.position.z += mz;
  };
  const two = () => { const [a, b] = [...tips.values()]; return [Math.hypot(a[0] - b[0], a[1] - b[1]), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2]; };
  let tap = null, multi = false, pinchAt = null;
  el.addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    glide = null; touched = true; stir();
    try { el.setPointerCapture?.(e.pointerId); } catch { /* synthetic event */ }
    tips.set(e.pointerId, [e.clientX, e.clientY]);
    if (tips.size === 1 && !multi) tap = [e.clientX, e.clientY, e.pointerId];
    else { multi = true; tap = null; pinchAt = tips.size === 2 ? two() : null; }
  });
  addEventListener('pointermove', e => {
    const prev = tips.get(e.pointerId); if (!prev) return;
    const dx = e.clientX - prev[0], dy = e.clientY - prev[1]; prev[0] = e.clientX; prev[1] = e.clientY;
    if (tips.size === 1) {
      if (tap && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) >= 8) tap = null;
      if (!tap) { panPx(dx, dy); stir(); }
    } else if (tips.size === 2) {
      const now = two();
      if (pinchAt) {
        const [was, ox, oy] = pinchAt;
        panPx(now[1] - ox, now[2] - oy);
        if (was > 8 && now[0] > 8 && now[0] !== was) { dive.pinch((was / now[0]) ** 1.8, now[1] / innerWidth * 2 - 1, 1 - now[2] / innerHeight * 2); zoomedAt = performance.now(); }
        stir();
      }
      pinchAt = now;
    }
  });
  for (const type of ['pointerup', 'pointercancel']) addEventListener(type, e => {
    if (!tips.delete(e.pointerId)) return;
    pinchAt = tips.size === 2 ? two() : null;
    if (!tips.size) {
      if (type === 'pointerup' && !multi && tap && tap[2] === e.pointerId && Math.hypot(e.clientX - tap[0], e.clientY - tap[1]) < 8) { idle(); if (planet?.fade > 0.25) { if (planet.hit(e, camera)) toOverview(); } else click(pick(e)); }
      tap = null; multi = false;
    }
  });
  addEventListener('blur', () => { tips.clear(); tap = null; multi = false; pinchAt = null; down = null; });
  // Bild ab / Bild auf: the whole way down to where the pointer is, the whole way up again (and out to the planet on a second press)
  addEventListener('keydown', e => {
    if ((!near && !planet) || plan.on || !['PageDown', 'PageUp'].includes(e.code) || document.querySelector('dialog[open]:not(.small)') || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target?.tagName || '')) return;
    e.preventDefault(); touched = true; glide = null; stir();
    if (e.code === 'PageDown') {
      if (planet && dive.dist > overviewMax * 1.02) { dive.fly(false); dive.goal = wholeView(); }
      else if (near) dive.fly(true, ptr.on ? ptr.x / innerWidth * 2 - 1 : 0, ptr.on ? 1 - ptr.y / innerHeight * 2 : 0);
    } else {
      const atTop = dive.dist >= wholeView() * 0.97 && (dive.goal === null || dive.goal <= overviewMax * 1.01);
      dive.fly(false); if (!planet || !atTop) dive.goal = overviewMax;
    }
  });
}
// near the ground the camera looks flatter, from far up steeper (one curve from the distance); it only follows while
// the player zooms, so a view he turned himself stays until the next zoom
const _off = new THREE.Vector3(), _sph = new THREE.Spherical();
let lastDist = 0, zoomedAt = -1e9;
const zooming = () => dive.goal !== null || performance.now() - zoomedAt < 160;
renderer.domElement.addEventListener('wheel', () => { zoomedAt = performance.now(); }, { passive: true });
for (const type of ['wheel', 'pointerdown']) renderer.domElement.addEventListener(type, () => { touched = true; if (glide) glide.centre = false; }, { passive: true });      // his hand goes first
function tiltWithZoom(dt) {
  const dist = camera.position.distanceTo(controls.target);
  if (tiltLocked && lockPhi !== null && !turning && !glide && performance.now() - zoomedAt < 500) {       // zooming to the cursor shifts the angle a little: put it back
    _sph.setFromVector3(_off.copy(camera.position).sub(controls.target)); _sph.phi = lift(lockPhi, dist);
    camera.position.copy(controls.target).add(_off.setFromSpherical(_sph)); camera.lookAt(controls.target); lastDist = dist; return;
  }
  // only while the wheel (or a pinch) is zooming, and never while the player turns the view himself
  if (tiltLocked || turning || performance.now() - zoomedAt > 350 || !lastDist) { lastDist = dist; return; }
  lastDist = dist;
  const z = clamp((dist - TILT_NEAR) / Math.max(1, fit - TILT_NEAR), 0, 1), want = tiltOf(dist);
  _sph.setFromVector3(_off.copy(camera.position).sub(controls.target));
  _sph.phi += (clamp(want, controls.minPolarAngle, controls.maxPolarAngle) - _sph.phi) * (1 - Math.exp(-dt * 9));
  camera.position.copy(controls.target).add(_off.setFromSpherical(_sph));
  camera.lookAt(controls.target);
}

// === the beat === a picture for every one the display shows only while the camera moves; sixty a second in a fight one looks at from near by, thirty while anything
// else happens; and at rest no loop at all: a timer asks for some twenty pictures a second, which carry the waves, the clouds and the ships, ten when nobody has touched anything for a while or the
// window is not the one worked in. In a tab behind nothing runs. Whatever moves on the board, or whoever touches it, wakes it at once (stir)
const SIXTY = 13, THIRTY = 22, REST = 38, SLEEP = 92, SLEEPY = 30000, eye = new Float64Array(13), _eye = new Float64Array(13);      // ms between two pictures at least, or of the nap before one
let awake = 0, movedAt = 0, touchedAt = performance.now(), beatAt = 0, drawnAt = 0, eyeNo = 0, shaking = false, raf = 0, nap = 0, begun = false;      // eyeNo: counts the camera's moves, for all that only depends on where it stands
/** ms between two pictures at rest: from afar ships and clouds move by a few pixels a second; the film beside it wants its pace */
const calm = () => (camInfo.dist > 60 && !booth.next ? 62 : REST);
function wake() { if (raf || !board?.terr || !begun) return; clearTimeout(nap); nap = 0; raf = requestAnimationFrame(frame); }
function stir(ms = 500) { awake = Math.max(awake, performance.now() + ms); wake(); }
for (const type of ['pointerdown', 'pointerup', 'keydown', 'wheel']) addEventListener(type, () => { touchedAt = performance.now(); stir(); }, { capture: true, passive: true });
addEventListener('pointermove', () => { const t = performance.now(); touchedAt = t; if (edging() || t - beatAt > 24) wake(); }, { capture: true, passive: true });      // what lies under the pointer
/** the pointer at the window's edge moves the view */
const edging = () => edge.on && !SIM && (edge.x <= 3 || edge.y <= 3 || edge.x >= innerWidth - 4 || edge.y >= innerHeight - 4);
/** 2: the display's own rate (the camera moves, a fight near by), 1: less is enough */
const rate = t => t - movedAt < 250 || glide || keys.size || edging() || down || tips.size || play?.busy || foot?.on || battles.busy && camInfo.dist < 45 ? 2 : 1;
function frame(now) {
  raf = 0; beatAt = performance.now(); let idle = false;
  try { idle = beat(now); } finally {
    if (document.hidden || rate(beatAt) === 2) wake(); else nap = setTimeout(wake, !idle ? THIRTY : !SIM && !booth.next && (beatAt - touchedAt > SLEEPY || !document.hasFocus()) ? SLEEP : calm());
  }
}
function watchEye() {
  const p = camera.position, q = camera.quaternion;
  _eye[0] = p.x; _eye[1] = p.y; _eye[2] = p.z; _eye[3] = q.x; _eye[4] = q.y; _eye[5] = q.z; _eye[6] = q.w; _eye[7] = camera.fov; _eye[8] = innerWidth; _eye[9] = innerHeight; _eye[10] = mapTop; _eye[11] = mapBottom; _eye[12] = plan.on ? 1 : 0;
  let same = true; for (let i = 0; i < 13; i++) if (Math.abs(_eye[i] - eye[i]) > 1e-6) same = false;
  if (!same) { eye.set(_eye); eyeNo++; movedAt = performance.now(); stir(300); }
}
/** near the ground the men move all the time */
const resting = t => t > awake && camInfo.dist > 30 && !down && !tips.size && !glide && dive.goal === null && !keys.size && !edging() && !warming && !presentation && !parade && !bonusOn && !battles.busy && !board.army.turning && !fx.queue.length && !claims.list.length && !pace.testing(t);
/** does the picture's upper edge look past the sea's end? Else the sky behind it all need not be painted */
function horizon() {
  _v.set(1, 1, .5).unproject(camera).sub(camera.position);
  return _v.y >= 0 || camera.position.y * Math.hypot(_v.x, _v.z) / -_v.y > 2.5 * Math.max(W, D);
}

/** the camera goes on: by his keys, the edge, a glide, the wheel. At rest nothing of it is asked */
function moveCamera(now, dt) {
  if (!foot?.drive(dt)) steer(now, dt);                // on foot the camera is led from there (gfx/walk.js)
  camInfo.x = camera.position.x; camInfo.y = camera.position.y; camInfo.z = camera.position.z; camInfo.tx = controls.target.x; camInfo.tz = controls.target.z;
  camInfo.dist = camera.position.distanceTo(controls.target); camInfo.zoom = 1 - clamp((camInfo.dist - controls.minDistance) / Math.max(1, fit - controls.minDistance), 0, 1);
  watchEye();
  const p = camera.position, q = controls.target;
  const key = `${p.x.toFixed(1)},${p.y.toFixed(1)},${p.z.toFixed(1)},${q.x.toFixed(1)},${q.z.toFixed(1)}`;
  if (key !== viewKey) { viewKey = key; mini.view(viewQuad()); }
}
function steer(now, dt) {
  pan(dt);
  controls.dampingFactor = 1 - Math.exp(-dt * 17);     // the glide after a drag: the same at 60 and at 120 Hz, over in a fifth of a second
  if (!SIM) { const d = camera.position.distanceTo(controls.target), low = deep(d); controls.minDistance = !near || plan.on ? 0.8 : near.ready ? 4 / near.M : DOWN; controls.enableZoom = (!near && !planet) || plan.on; controls.maxPolarAngle = low ? Math.max(Math.PI * 0.42, 1.5) : Math.PI * 0.42; }
  controls.update();
  if (dive.tick(dt)) zoomedAt = now; if (landing) land(dt);
  tiltWithZoom(dt); dive.keep();
  if (glide) {                                         // a view mode was chosen: the angle and the heading glide there in a third of a second
    _sph.setFromVector3(_off.copy(camera.position).sub(controls.target));
    const k = 1 - Math.exp(-dt * 12), dth = Math.atan2(Math.sin(glide.theta - _sph.theta), Math.cos(glide.theta - _sph.theta));
    _sph.phi += (glide.phi - _sph.phi) * k; _sph.theta += dth * k;
    const t = controls.target, c = glide.centre, whole = glide.d ?? wholeView(), far = c ? Math.abs(whole - _sph.radius) + Math.hypot(home.x - t.x, home.z - t.z) : 0;
    if (c) {
      if (settings.view === 'tilt') glide.phi = tiltOf(fit);
      _sph.radius += (whole - _sph.radius) * k; t.x += (home.x - t.x) * k; t.z += (home.z - t.z) * k;
    }
    if (far < 0.1 && Math.abs(glide.phi - _sph.phi) < 0.004 && Math.abs(dth) < 0.004) { _sph.phi = glide.phi; _sph.theta = glide.theta; glide = null; }
    camera.position.copy(controls.target).add(_off.setFromSpherical(_sph)); camera.lookAt(controls.target);
  }
  keepInside();
  hug(dt);
  if (returning && !glide?.centre) { const there = !glide; returning = false; if (there && table.back()) { swapShade(); foot.drive(dt); } }      // (a hand on the view has stopped it)
}
/** one beat: the interface, and the scene as the governor allows; -> is it at rest? */
function beat(now) {
  const raw = now - last, dt = Math.min(0.05, raw / 1000), idle = resting(now); last = now;
  const t0 = performance.now();
  if (!idle) moveCamera(now, dt);
  if (ptr.dirty) updateHover();
  if (bonusOn) { placeBonuses(); edgeBonuses(performance.now()); }
  drawOverlay(now);
  const t1 = performance.now();
  // --- the scene ---
  sceneDt += Math.min(0.1, raw / 1000);
  let rendered = false, what = 'Oberfläche';
  if (pendingLevel !== null && !unseen() && !warming && !zooming()) { applyLevel(pendingLevel); pendingLevel = null; frameNo = -1; drawnAt = 0; }
  const gap = now - drawnAt;                           // the camera's own moves at the display's rate, all else at sixty, at rest at the beat's
  if (!unseen() && !warming && ++frameNo % sceneEvery === 0 && (now - movedAt < 250 || gap >= (idle ? calm() - 4 : rate(now) === 2 ? SIXTY : THIRTY))) { drawnAt = now; booth.turn(now); what = drawScene(now, Math.min(0.1, sceneDt), idle); sceneDt = 0; rendered = true; }
  if (now - idleAt > 5000 && !hint && settings.hints && G.suggest && state && myTurn()) askHint();
  const t2 = performance.now();
  measure(now, t1 - t0, t2 - t1, rendered, idle, t2 - t1 > t1 - t0 ? what : 'Oberfläche');
  return idle;
}

// === the film's way === the board turns into the film and back (story/film.js, fly()): both boards are drawn through one lens, the
// game's view at one end, the film's at the other. The player's own camera is never moved: it is put aside for the picture
const filmWay = {
  booth,
  get mapId() { return state?.mapId; },
  /** the view as the player has it: {x, y, z: the point looked at, dist, tilt, turn, fov, shift} */
  lens() {
    _sph.setFromVector3(_off.copy(camera.position).sub(controls.target)); const t = controls.target;
    return { x: t.x, y: t.y, z: t.z, dist: _sph.radius, tilt: _sph.phi, turn: _sph.theta, fov: camera.fov, shift: camera.view?.offsetY || 0 };
  },
  /** one picture through `l`; `labels` 0..1: how present the armies' numbers are */
  draw(l, dt, labels = 1) {
    if (!board) return; const p = camera.position.clone(), r = camera.quaternion.clone(), t = controls.target.clone(), { fov, far } = camera, shift = camera.view?.offsetY || 0;
    const glass = (angle, down, deep) => { camera.fov = angle; camera.far = deep; camera.setViewOffset(innerWidth, innerHeight, 0, down, innerWidth, innerHeight); camera.updateProjectionMatrix(); PSCALE.value = renderer.domElement.height / (2 * Math.tan(angle * Math.PI / 360)); };
    try {
      controls.target.set(l.x, l.y, l.z); camera.position.copy(controls.target).add(_off.setFromSpherical(_sph.set(l.dist, l.tilt, l.turn))); camera.lookAt(controls.target); glass(l.fov, l.shift, Math.max(far, l.dist * 6));
      for (const b of board.terr) b.label.material.opacity = labels;
      inPicture = true; drawScene(performance.now(), dt);
    } finally { inPicture = false; for (const b of board.terr) b.label.material.opacity = 1; camera.position.copy(p); camera.quaternion.copy(r); controls.target.copy(t); glass(fov, shift, far); }
  },
  /** the film has the whole picture: a fight that is being shown ends, its result stands */
  rest() { skipCombat(); },
};

/** one picture of the scene; -> what took the longest (for the perf readout) */
/** the flat view's frame: the camera's distance as a scale, the point it looks at in the middle between the bars */
function planFrame(dist) {
  return { k: innerHeight / (2 * Math.tan(camera.fov * Math.PI / 360) * dist), x: controls.target.x, z: controls.target.z, left: innerWidth / 2, top: (mapTop + innerHeight - mapBottom) / 2 };
}
/** what the way down changes about the rest of the picture: the sea's sheet, the haze, the marks, the names, the scale's bar */
let wasLow = false; const _haze = new THREE.Color();
function earthly(low, dist) {
  const c = near.now, k = low ? clamp(Math.log(DOWN / dist) / Math.log(DOWN), 0, 1) : 0, S = board.S; water.uniforms.uStay.value = (1 - (low ? c.true : 0)) ** 2; water.mesh.visible = water.bed.visible = !low || c.true < 1;
  if (low) { const far = 22000 / near.M + 9 * dist; scene.fog.far = Math.exp(Math.log(scene.fog.far) * (1 - k) + Math.log(far) * k); scene.fog.near = Math.exp(Math.log(scene.fog.near) * (1 - k) + Math.log(far * 0.04) * k); }
  // the haze is of the colour the sky has at its rim (the sky's shader), or a band would show between them; fog is laid on after the tone mapping, so it is reckoned here
  if (low || wasLow) { const K = renderer.toneMappingExposure, t = low ? c.true * near.realm.clouds * 0.62 * (1 - 0.85 * dark) : 0; scene.fog.color.copy(scene.background); if (low) { _haze.setRGB(0.80, 0.88, 0.96).multiply(sun.color); scene.fog.color.lerp(_haze, t); const f = scene.fog.color, o = k => Math.max(0, f[k] * K - 0.04 * c.true); f.setRGB(o('r') * c.true + f.r * (1 - c.true), o('g') * c.true + f.g * (1 - c.true), o('b') * c.true + f.b * (1 - c.true)); } }
  if (low || wasLow) {
    for (const [i, s] of board.spots.entries()) board.terr[i].y = low ? near.groundY(s.banner.x, s.banner.z) : s.banner.y;
    board.camp = low ? c.camp : 1; board.reach = dist; board.home = low ? board.land.tidAt(controls.target.x, controls.target.z) ?? near.home : null; if (board.home < 0) board.home = near.home; board.sel.scale.multiplyScalar(board.camp); if (selected !== null) board.sel.position.y = board.terr[selected].y + 0.2 * board.camp; board.tgt.visible = !low || c.camp > 0.3;
    for (const s of ambient.names) { const f = low ? dist / DOWN : 1; s.scale.set(3.2 * S * f, 0.6 * S * f, 1); s.userData.y ??= s.position.y - 0.75 * S; s.position.y = (low ? near.groundY(s.position.x, s.position.z) : s.userData.y) + 0.75 * S * f; }
    battles.group.visible = fx.points.visible = !low || c.symbol > 0;
  }
  wasLow = low;
  if (nested) return;
  if (plan.on || inPicture || dist > fit * 0.8 || state.tape) scale.hide(); else scale.show(2 * dist * near.M * Math.tan(camera.fov * Math.PI / 360) / innerHeight, (camera.position.y - near.groundY(camera.position.x, camera.position.z)) * near.M, low);
}
// the board's print for the sheet that bends into the globe (gfx/planet.js): all that lies and stands on it, without haze, marks, signs and what flies over it
const boardSheet = { renderer, draw(cam) {
  const { fog } = scene, w = water.uniforms, was = [fog.near, fog.far, w.uNear.value, w.uFar.value, renderer.shadowMap.needsUpdate, scene.matrixWorldAutoUpdate], gone = [sky, fx.scorches, fx.rings, fx.points, ambient.sky, battles.group, board.sel, board.tgt, board.signposts, ...ambient.names].filter(o => o?.visible);
  for (const o of gone) o.visible = false; fog.near = w.uNear.value = 1e6; fog.far = w.uFar.value = 2e6; renderer.shadowMap.needsUpdate = false; scene.matrixWorldAutoUpdate = true;
  try { renderer.render(scene, cam); } finally { for (const o of gone) o.visible = true; [fog.near, fog.far, w.uNear.value, w.uFar.value, renderer.shadowMap.needsUpdate, scene.matrixWorldAutoUpdate] = was; stale(); }
} };
const nearLight = { dir: sunDir, sun: sun.color, sky: scene.background };
function drawScene(now, dt, idle = false) {
  if (table?.on && !nested && !inPicture) inside(now);
  const a0 = performance.now();
  const S = board.S, dist = camera.position.distanceTo(controls.target);
  const pulse = 0.2 + 0.14 * Math.sin(now / 160), attack = state.phase === 'attack', ease = 1 - Math.exp(-dt * 11);
  let nt = 0;
  for (let i = 0; i < state.terr.length; i++) {
    const t = state.terr[i], b = board.terr[i];
    b.flash *= Math.exp(-dt * 4.4);
    let e = b.flash * 0.28 + (i === hover ? 0.09 : 0);
    if (i === selected) e += 0.22;
    // what cannot be chosen while a territory is selected stands in the shade (as unexplored land does in the old games)
    if (bonusOn) {                                       // the groups of lands in their colours, the rest of the world dark
      const c = bonusTint[t.cont], own = G.ownsContinent(state, t.owner, t.cont) ? 0.4 : 0.1;
      b.dim += (0.62 - b.dim) * ease; b.u.uGlow.value.setRGB(c.r * own, c.g * own, c.b * own); board.land.setState(i, b.u.uGlow.value, b.dim);
      continue;
    }
    b.dim += ((selected !== null && i !== selected && !targets.has(i) ? 0.6 : 1) - b.dim) * ease;
    const m = b.u.uGlow.value, o = b.tint, k = GLOW;
    if (targets.has(i)) {
      attack ? m.setRGB(o.r * k + e + pulse, o.g * k + e + pulse * 0.2, o.b * k + e + pulse * 0.15)
             : m.setRGB(o.r * k + e + pulse * 0.3, o.g * k + e + pulse, o.b * k + e + pulse * 0.4);
      const sc = S * (1.0 + 0.09 * Math.sin(now / 160));
      board.tgt.setMatrixAt(nt++, _m.compose(_p.set(t.x, b.y + 0.2, t.z), _q.setFromAxisAngle(UP, now / 900), _s.setScalar(sc)));
    } else m.setRGB(o.r * k + e, o.g * k + e, o.b * k + e);
    board.land.setState(i, m, b.dim);
  }
  board.land.flush();
  if (nt || board.tgt.count) { board.tgt.count = nt; board.tgt.instanceMatrix.needsUpdate = true; board.tgt.material.color.set(attack ? '#ff4030' : '#5cf07c'); }
  board.sel.visible = selected !== null;
  if (selected !== null) {
    const t = state.terr[selected];
    board.sel.position.set(t.x, board.terr[selected].y + 0.2, t.z);
    board.sel.rotation.y = -now / 1400; board.sel.scale.setScalar(S * (1.22 + 0.05 * Math.sin(now / 210)));
  }
  // always the detailed models, the further away the fewer; the border band is narrow near by, wide from afar
  board.army.setDetail(!(SOFT && lowDetail));
  const far = board.army.most === undefined || board.army.most > 5 ? 34 : 30, most = dist < far && !(SOFT && lowDetail) ? 12 : dist < Math.max(far + 8, fit * .6) ? 5 : 3;      // fewer, not poorer; the two distances lie apart, so that nothing flickers
  const above = !table?.on || nested;                  // what only the board from above shows stays as that picture wants it
  if (above && most !== board.army.most && !battles.resolving) board.army.setMost(most);
  // the ground keeps its grain at every distance (its mip-maps take what is smaller than a pixel); near by it grows
  const close = 1 - .4 * clamp((dist - 40) / 80, 0, 1) + (1 - clamp((dist - 10) / 10, 0, 1));
  if (above) board.land.setClose(close, dist < 47); water.uniforms.uClose.value = landLevel() > 1 ? close : landLevel() ? Math.min(close, 1) : 0;
  if (above) board.land.setBand(clamp(0.08 + dist * 0.0035, 0.14, 0.6));
  scene.fog.near = Math.max(fit * 1.6, dist * 2.2) * (dist < fit * 0.5 ? 0.55 : 1); scene.fog.far = Math.max(fit * 4.5, dist * 7);
  water.uniforms.uNear.value = scene.fog.near; water.uniforms.uFar.value = scene.fog.far;
  const low = deep(dist); if (near) { near.swift = zooming(); near.tick(dt, camera, controls.target, plan.on ? DOWN + 1 : dist, Object.assign(nearLight, { sky: scene.background, night: dark })); if (!nested) atHand(dist, dt); near.paint(renderer); earthly(low, dist); }
  if (planet && !inPicture && !plan.on) planet.tick(dt, camera, controls.target, dist, scene.fog, sunDir, fit, stir, boardSheet);
  if (now - dayAt > 500) { dayAt = now; const dp = dayFixed !== null ? dayFixed : fxLevel > 0 && NIGHTS.includes(state.mapId) ? DAY_START + now / 1000 / DAY_S : 0.38; dayInfo.phase = ((dp % 1) + 1) % 1; dayInfo.night = dayInfo.phase > 0.78 && dayInfo.phase < 0.985; if (dp !== dayShown) setDaylight(dayShown = dp); }      // where the sun stands still, so do the shadows
  water.uniforms.uTime.value = now / 1000;
  const a1 = performance.now();
  if (!nested) board.army.tick(dt, camera, dist, battles.battles); else if (board.army.crowd) { const U = board.army.crowd.uniforms; U.uZoom.value = dist; U.uEye.value.copy(camera.position); }
  // Keep the flag, actors and effects on the same clock, even on slow devices.
  let remaining = dt * ((presentation || parade)?.speed || 1), bDirty = battles.dirty;
  while (remaining > 0) {
    const step = Math.min(remaining, 0.05);
    battles.close = dist < 16 && !!board.army.crowd?.B; battles.tick(step); bDirty ||= battles.dirty; fx.tick(step);
    remaining -= step;
  }
  if ((presentation || parade)?.playing && !battles.resolving) finishBattle();
  else if (presentation?.playing && !presentation.brief && !acting && !state.tape && G.placedSince(state)) skipCombat();      // the others are further on already
  ambient.tick(dt, now / 1000);
  if (board.army.dirty || bDirty) { shadowDirty ||= !nested; board.army.dirty = false; }      // (nested: the board on the table has shadows of its own, made anew when an army changes)
  sky.material.uniforms.uStars.value = low ? Math.max(near.realm.stars, dark) * near.now.true : 0; sky.material.uniforms.uNight.value = low ? dark : 0; sky.material.uniforms.uClouds.value = low ? near.now.true * near.realm.clouds : 0; sky.material.uniforms.uTime.value = now / 1000;
  renderer.toneMappingExposure = low ? 1.06 + 0.24 * near.now.true : 1.06;
  const inSpace = !inPicture && !plan.on && !!planet?.opaque;
  if (!inSpace) { fitShadow(dist); if (low) { sun.shadow.updateMatrices(sun); near.shade(sun, sun.shadow.camera.right); } }
  const a2 = performance.now();
  // the camera shake moves the picture only, never the camera the controls know
  const sh = fxLevel > 0 ? fx.shake * dist * 0.012 : 0, sx = (Math.random() - 0.5) * sh, sy = (Math.random() - 0.5) * sh, sz = (Math.random() - 0.5) * sh;
  camera.position.x += sx; camera.position.y += sy; camera.position.z += sz;
  signs.hidden = plan.on && !inPicture || inSpace; shaking = sh > 1e-5;
  if (plan.on && !inPicture) plan.draw(state, planFrame(dist), bonusOn ? { selected: null, hover: null, targets: new Set(), now, groups: bonusEdge.map(e => e.colour) } : { selected, hover, targets, attack, now });
  else if (inSpace) { camera.updateMatrixWorld(); gpu.begin(); still.begin(); planet.render(renderer, camera); booth.stained = false; }
  else { camera.updateMatrixWorld(); sky.visible = horizon(); scene.matrixWorldAutoUpdate = !idle; if (idle) board.sel.updateMatrixWorld(); if (!nested) gpu.begin(); still.begin(); renderBoard(); booth.stained = false; if (!inPicture) planet?.render(renderer, camera); }      // at rest nothing stands elsewhere than before, but the ring that turns
  perf.calls = renderer.info.render.calls; perf.tris = renderer.info.render.triangles;
  if (nested) still.keep(); else { closeUp(dt, inSpace || (plan.on && !inPicture)); if (still.on) still.end(); gpu.end(); }
  camera.position.x -= sx; camera.position.y -= sy; camera.position.z -= sz;
  if (!nested) table?.passed();
  const a3 = performance.now(), dm = a1 - a0, de = a2 - a1, dz = a3 - a2;
  return dm >= de && dm >= dz ? 'Markierungen' : de >= dz ? 'Effekte' : 'Zeichnen';
}

const q = new URLSearchParams(location.search).get('seed');
await start(q ? Number(q) : undefined);
resize();
setView(settings.view);
begun = true; wake();
tutor?.begin();
