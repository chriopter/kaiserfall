// What one holds in one's hands on foot (gfx/walk.js): the weapon of the time, seen from behind it, and the hands on it. In metres, the eye at the
// origin, looking along -z; nothing is loaded.
//
//   armOf(map) ─▶ a name ─▶ ARMS[name]: how it shoots (speed, fall, how long it takes to load, smoke, what one hears, what sticks)
//   weapon(name, coat) ─▶ {group, shot: what lies ready on it (an arrow, a bolt), muzzle}      missile(name) ─▶ what flies
//
// === which ===  === pieces ===  === weapons ===
import * as THREE from '../vendor/three.module.min.js';
import { part, merge, tube, lathe, bevelBox, modelMaterial, TILE } from './geo.js?v=15';

// === which ===
const OF = { odyssee: 'bow', streitende: 'crossbow', alexander: 'spear', kreuzzug: 'crossbow', hammurabi: 'bow', mesopotamien: 'bow', heraclius: 'spear', maurya: 'bow', reichskrise: 'spear', kadesch: 'bow', mongolen: 'bow', xuanzang: 'bow', burg: 'bow', kaiserstadt: 'crossbow', erben: 'bow', sternenzitadelle: 'blaster', haefen: 'crossbow', moor: 'bow', sturmfels: 'crossbow', drachenwinter: 'bow', zufall: 'bow', mittelmeer: 'spear', peloponnes: 'spear', bauernkrieg: 'crossbow', polo: 'crossbow', ibnbattuta: 'crossbow', zhenghe: 'crossbow', unterwelt: 'crossbow',
  imjin: 'musket', dreissig: 'musket', nordamerika: 'musket', napoleon: 'musket', sezession: 'musket', piraten: 'musket', weltraum: 'blaster' };
export const armOf = map => OF[String(map).replace(/^zufall-.*/, 'zufall')] || 'rifle';
/** hurt: how much of him it takes, zoom: degrees the eye narrows when one aims, v: metres a second, fall: how much of gravity, load: seconds, kick: how it throws the hands up, push: how hard one is struck (metres a second), blow: what a wall takes */
export const ARMS = {
  spear: { hurt: 0.45, zoom: 8, v: 24, fall: 1, load: 1.1, kick: 0.2, push: 7, blow: 1, sticks: true, sound: ['shot', 'javelin', 0.2] }, bow: { hurt: 0.34, zoom: 16, v: 52, fall: 0.8, load: 0.95, kick: 0.25, push: 5.5, blow: 1, sticks: true, sound: ['volley', 'arrows', 0.05] }, crossbow: { hurt: 0.42, zoom: 16, v: 66, fall: 0.6, load: 1.9, kick: 0.5, push: 7, blow: 1.3, sticks: true, sound: ['volley', 'arrows', 0.02] },
  musket: { hurt: 0.5, zoom: 16, v: 190, fall: 0.5, load: 2.6, kick: 1, push: 8, blow: 1.6, smoke: 16, sound: ['shot', null, 0.5] }, rifle: { hurt: 0.34, zoom: 22, v: 420, fall: 0.2, load: 0.85, kick: 0.7, push: 7.5, blow: 1.3, smoke: 4, sound: ['shot', null, 0.35] }, blaster: { hurt: 0.2, zoom: 18, v: 85, fall: 0, load: 0.38, kick: 0.4, push: 8, blow: 1.5, smoke: 0, sound: ['shot', 'strafe', 0.1] },
};

// === pieces ===
const I = [0, 0, 0], O = [1, 1, 1], HP = Math.PI / 2, P = (g, c, at = I, rot = I, scale = O, tile = TILE.plate) => part(g, c, at, rot, scale, false, tile), cyl = (a, b, h, n = 10) => new THREE.CylinderGeometry(a, b, h, n), box = (w, h, d, b = 0.004) => bevelBox(w, h, d, b);
const WOOD = '#6d4526', DARKWOOD = '#4a2f1b', IRON = '#6b7076', STEEL = '#9aa1a8', BRASS = '#c39a4a', SKIN = '#d9a47c', LEATHER = '#5a3d28', CORD = '#cbb98f';
const lie = [HP, 0, 0];
/** a hand closed around something that runs along `axis` through `at`, its back to the side `s`, the sleeve going off along `arm`, past the eye: its end is never seen */
function hand(at, s, arm, coat, axis = 'z') {
  const [x, y, z] = at, out = [], turn = axis === 'z' ? p => p : ([a, b, c]) => [a, c, -b];
  const put = (g, c, tile) => out.push(P(g, c, at, I, O, tile)), T = p => { const [a, b, c] = turn(p); return [a, b, c]; };
  for (let i = 0; i < 4; i++) { const k = -0.033 + i * 0.021, r = 0.0105 - 0.0008 * Math.abs(i - 1.2); put(tube([[s * 0.030, -0.012, k], [s * 0.036, 0.014, k], [s * 0.014, 0.034, k - 0.001], [-s * 0.016, 0.030, k - 0.002], [-s * 0.028, 0.008, k - 0.002], [-s * 0.017, -0.010, k - 0.001]].map(([a, b, c], j) => [...T([a, b, c]), r * [1.12, 1.15, 1.05, 1, 0.92, 0.8][j]]), 7, true), SKIN, TILE.skin); }
  put(tube([[s * 0.028, -0.022, 0.030], [s * 0.012, -0.010, 0.046], [-s * 0.012, 0.016, 0.044], [-s * 0.020, 0.030, 0.030]].map(([a, b, c], j) => [...T([a, b, c]), [0.015, 0.014, 0.0125, 0.010][j]]), 7, true), SKIN, TILE.skin);
  const palm = T([s * 0.034, -0.012, 0.004]); put(tube([[...T([s * 0.030, 0.004, -0.030]), 0.018], [...palm, 0.027], [...T([s * 0.032, -0.020, 0.034]), 0.026], [palm[0] + arm[0] * 0.07, palm[1] + arm[1] * 0.07, palm[2] + arm[2] * 0.07, 0.026]], 9, true), SKIN, TILE.skin);
  const w = k => [palm[0] + arm[0] * k, palm[1] + arm[1] * k, palm[2] + arm[2] * k]; put(tube([[...w(0.060), 0.030], [...w(0.064), 0.041], [...w(0.105), 0.043], [...w(0.109), 0.038]], 12), coat.cuff, TILE.cloth); put(tube([[...w(0.100), 0.039], [...w(0.20), 0.046], [...w(0.34), 0.054], [...w(0.52), 0.062], [...w(1.4), 0.078]], 12, true), coat.wool, TILE.cloth);
  return out;
}
const shaft = (z0, z1, r0, r1, c, x = 0, y = 0, tile = TILE.planks, n = 8) => P(tube([[x, y, z0, r0], [x, y, (z0 + z1) / 2, (r0 + r1) / 2], [x, y, z1, r1]], n, true), c, I, I, O, tile);
const feathers = z => [0, 2.094, 4.189].map(a => P(new THREE.BoxGeometry(0.0015, 0.022, 0.09), '#e9e2d0', [Math.sin(a) * 0.013, Math.cos(a) * 0.013, z], [0, 0, -a], O, TILE.cloth));
const head = (z, r = 0.011, l = 0.05) => P(new THREE.ConeGeometry(r, l, 4), STEEL, [0, 0, z], [-HP, 0, 0], [1, 1, 0.45]);
const ARROW = () => [shaft(0.05, -0.68, 0.0038, 0.0038, '#b08a58'), head(-0.70), ...feathers(0)], BOLT = () => [shaft(0.02, -0.34, 0.0055, 0.005, '#8f6a3e'), head(-0.36, 0.011, 0.045), ...feathers(-0.02).slice(0, 2)];
const SPEAR = () => [shaft(1.05, -0.78, 0.0135, 0.0125, '#8a6440'), P(tube([[0, 0, -0.74, 0.0165], [0, 0, -0.86, 0.012], [0, 0, -0.9, 0.0075], [0, 0, -1.36, 0.0055]], 8, true), IRON), P(new THREE.ConeGeometry(0.022, 0.15, 4), STEEL, [0, 0, -1.43], [-HP, 0, 0], [1, 1, 0.35]), P(lathe([[0.017, -0.03], [0.02, 0], [0.017, 0.03]], 8), BRASS, [0, 0, -0.74], lie), P(new THREE.ConeGeometry(0.015, 0.1, 6), IRON, [0, 0, 1.09], [HP, 0, 0])];

// === weapons ===
const made = {
  musket(c) {
    const stock = tube([[0, -0.052, 0.36, 0.019, 0.052], [0, -0.048, 0.28, 0.020, 0.044], [0, -0.034, 0.17, 0.018, 0.027], [0, -0.018, 0.09, 0.017, 0.021], [0, -0.012, 0.02, 0.022, 0.026], [0, -0.010, -0.10, 0.021, 0.023], [0, -0.010, -0.45, 0.0185, 0.019], [0, -0.009, -0.80, 0.016, 0.016]], 10, true);
    return [P(stock, WOOD, I, I, O, TILE.planks), P(tube([[0, 0.012, 0.03, 0.0165], [0, 0.012, -0.14, 0.0150], [0, 0.012, -0.99, 0.0115]], 10, true), STEEL), P(cyl(0.0085, 0.0085, 0.004), '#17191c', [0, 0.012, -0.993], lie), P(box(0.006, 0.012, 0.014), IRON, [0, 0.026, -0.955]), P(shaft(-0.22, -0.96, 0.004, 0.004, IRON, 0, -0.026).g, IRON),
      ...[-0.30, -0.56, -0.79].map(z => P(tube([[0, 0.001, z, 0.0235, 0.0285], [0, 0.001, z - 0.026, 0.0235, 0.0285]], 12), BRASS)), P(box(0.007, 0.032, 0.135), IRON, [0.021, -0.004, 0.015]), P(tube([[0.027, 0.004, 0.045, 0.006], [0.028, 0.034, 0.060, 0.0065], [0.024, 0.048, 0.040, 0.008], [0.020, 0.044, 0.018, 0.005]], 7, true), IRON), P(box(0.016, 0.034, 0.005, 0.002), IRON, [0.020, 0.030, -0.018], [-0.35, 0, 0]), P(box(0.016, 0.006, 0.03, 0.002), BRASS, [0.024, 0.013, 0.004]),
      P(tube([[0, -0.030, 0.085, 0.004], [0, -0.062, 0.070, 0.004], [0, -0.068, 0.035, 0.004], [0, -0.058, 0.002, 0.004], [0, -0.034, -0.006, 0.004]], 6), BRASS), P(tube([[0, -0.034, 0.045, 0.003], [0, -0.054, 0.038, 0.003]], 5, true), IRON), P(box(0.036, 0.1, 0.006, 0.002), BRASS, [0, -0.052, 0.362]),
      ...hand([0, -0.020, 0.115], 1, [0.28, -0.52, 0.80], c), ...hand([0, -0.012, -0.36], -1, [-0.42, -0.42, 0.80], c)];
  },
  rifle(c) {
    const stock = tube([[0, -0.055, 0.34, 0.019, 0.056], [0, -0.050, 0.26, 0.020, 0.046], [0, -0.034, 0.16, 0.018, 0.026], [0, -0.020, 0.09, 0.017, 0.020], [0, -0.012, 0.02, 0.023, 0.028], [0, -0.010, -0.12, 0.023, 0.025], [0, -0.008, -0.40, 0.019, 0.020], [0, -0.006, -0.58, 0.016, 0.017]], 10, true);
    return [P(stock, '#5f3d23', I, I, O, TILE.planks), P(tube([[0, 0.013, 0.05, 0.0155], [0, 0.013, -0.12, 0.0145], [0, 0.013, -0.2, 0.0105], [0, 0.013, -0.78, 0.0085]], 10, true), '#42474d'), P(tube([[0, 0.013, -0.16, 0.0165], [0, 0.013, -0.46, 0.0145]], 10, true), '#6b4628', I, I, O, TILE.planks), P(cyl(0.005, 0.005, 0.004), '#101214', [0, 0.013, -0.783], lie), P(tube([[0, 0.024, -0.745, 0.0025], [0, 0.041, -0.745, 0.0022]], 5, true), '#34383d'), P(tube([[0, 0.034, -0.737, 0.0125], [0, 0.034, -0.753, 0.0125]], 10), '#34383d'),
      P(box(0.02, 0.012, 0.045, 0.002), '#34383d', [0, 0.034, -0.10]), P(box(0.004, 0.014, 0.006, 0.001), '#34383d', [-0.006, 0.045, -0.082]), P(box(0.004, 0.014, 0.006, 0.001), '#34383d', [0.006, 0.045, -0.082]), P(cyl(0.0095, 0.0095, 0.1), STEEL, [0, 0.026, 0.02], lie), P(tube([[0.008, 0.024, 0.045, 0.0042], [0.034, 0.008, 0.050, 0.004], [0.046, -0.006, 0.053, 0.004]], 7, true), STEEL), P(new THREE.SphereGeometry(0.0085, 10, 8), STEEL, [0.048, -0.009, 0.053]),
      P(box(0.022, 0.05, 0.075, 0.004), '#42474d', [0, -0.052, -0.035]), P(tube([[0, -0.030, 0.085, 0.0038], [0, -0.060, 0.072, 0.0038], [0, -0.064, 0.035, 0.0038], [0, -0.050, 0.004, 0.0038]], 6), '#42474d'), P(tube([[0, -0.034, 0.045, 0.0028], [0, -0.052, 0.040, 0.0028]], 5, true), STEEL), ...[-0.33, -0.55].map(z => P(tube([[0, 0.001, z, 0.0225, 0.0285], [0, 0.001, z - 0.018, 0.0225, 0.0285]], 12), '#42474d')),
      P(tube([[-0.018, -0.03, -0.33, 0.009, 0.002], [-0.028, -0.085, -0.1, 0.011, 0.002], [-0.024, -0.1, 0.16, 0.010, 0.002]], 6), LEATHER, I, I, O, TILE.skin), P(box(0.034, 0.112, 0.006, 0.002), '#34383d', [0, -0.055, 0.343]), ...hand([0, -0.022, 0.110], 1, [0.28, -0.52, 0.80], c), ...hand([0, -0.010, -0.30], -1, [-0.42, -0.42, 0.80], c)];
  },
  crossbow(c) {
    const limb = s => tube([[0, 0.004, -0.40, 0.016, 0.009], [s * 0.12, 0.004, -0.405, 0.015, 0.008], [s * 0.24, 0.004, -0.37, 0.012, 0.007], [s * 0.335, 0.004, -0.30, 0.009, 0.006]], 8, true);
    return [P(tube([[0, -0.030, 0.34, 0.017, 0.038], [0, -0.024, 0.22, 0.018, 0.028], [0, -0.016, 0.08, 0.020, 0.024], [0, -0.012, -0.10, 0.020, 0.022], [0, -0.010, -0.43, 0.018, 0.020]], 10, true), WOOD, I, I, O, TILE.planks), P(box(0.014, 0.004, 0.42, 0.001), '#e2d6b8', [0, 0.011, -0.2]), P(limb(1), IRON), P(limb(-1), IRON), ...[-1, 1].map(s => P(tube([[s * 0.333, 0.006, -0.298, 0.0025], [0, 0.015, -0.02, 0.0025]], 5), CORD, I, I, O, TILE.cloth)),
      P(tube([[0.018, 0, -0.42, 0.005], [0.030, 0, -0.50, 0.005], [0, 0, -0.535, 0.005], [-0.030, 0, -0.50, 0.005], [-0.018, 0, -0.42, 0.005]], 6), IRON), P(cyl(0.015, 0.015, 0.026, 12), '#d8ccb0', [0, 0.006, 0], [0, 0, HP]), P(tube([[0, -0.034, 0.02, 0.0045], [0, -0.066, 0.06, 0.0045], [0, -0.075, 0.20, 0.004]], 7, true), IRON), ...[-0.01, 0.01].map(x => P(tube([[x, -0.02, -0.39, 0.007], [x * 2.4, 0.012, -0.41, 0.007], [x, 0.02, -0.39, 0.006]], 6), CORD, I, I, O, TILE.cloth)),
      ...hand([0, -0.030, 0.135], 1, [0.28, -0.52, 0.80], c), ...hand([0, -0.020, -0.24], -1, [-0.42, -0.42, 0.80], c)];
  },
  bow(c) {                                               // held a little aslant, the string drawn back to the right hand
    const limb = s => tube([[0, s * 0.02, -0.46, 0.0145], [0, s * 0.18, -0.475, 0.0135, 0.011], [0, s * 0.38, -0.435, 0.0115, 0.009], [0, s * 0.54, -0.345, 0.009, 0.007], [0, s * 0.60, -0.33, 0.006, 0.005]], 8, true), end = s => [0, s * 0.585, -0.333];
    return [P(limb(1), '#7c5027', I, I, O, TILE.planks), P(limb(-1), '#7c5027', I, I, O, TILE.planks), P(tube([[0, 0.055, -0.461, 0.0175], [0, -0.055, -0.461, 0.0175]], 10, true), LEATHER, I, I, O, TILE.skin), ...[1, -1].map(s => P(tube([[...end(s), 0.0018], [0, s * 0.008, 0.02, 0.0018]], 5), CORD, I, I, O, TILE.cloth)),
      ...hand([0, 0, -0.461], -1, [-0.36, -0.30, 0.88], c, 'y'), ...hand([0.004, -0.002, 0.035], 1, [0.42, -0.30, 0.86], c, 'y')];
  },
  spear(c) { return hand([0, 0, 0.05], 1, [0.30, -0.62, 0.72], c); },
  blaster(c) {
    const glow = '#7ff4ff'; return [P(box(0.052, 0.066, 0.30, 0.012), '#dfe5ea', [0, 0.004, -0.03]), P(box(0.040, 0.026, 0.24, 0.008), '#4b535c', [0, 0.050, -0.04]), P(tube([[0, 0.006, -0.17, 0.024], [0, 0.006, -0.36, 0.019]], 14, true), '#4b535c'), ...[-0.21, -0.25, -0.29, -0.33].map(z => P(new THREE.TorusGeometry(0.026 + (z + 0.33) * 0.06, 0.0055, 8, 18), glow, [0, 0.006, z])), P(lathe([[0.016, 0], [0.026, 0.012], [0.026, 0.04], [0.018, 0.045]], 14), '#eef2f5', [0, 0.006, -0.355], [-HP, 0, 0]), P(cyl(0.012, 0.012, 0.004), glow, [0, 0.006, -0.402], lie),
      P(box(0.030, 0.10, 0.042, 0.010), '#4b535c', [0, -0.066, 0.085], [-0.28, 0, 0]), P(tube([[0, -0.030, 0.052, 0.004], [0, -0.066, 0.040, 0.004], [0, -0.070, 0.066, 0.004]], 6), '#4b535c'), P(box(0.018, 0.012, 0.09, 0.003), '#e07a2e', [0.026, 0.012, 0.02]), P(tube([[0, 0.068, 0.03, 0.013], [0, 0.068, -0.10, 0.013]], 12, true), '#34383d'), P(cyl(0.011, 0.011, 0.003), glow, [0, 0.068, 0.032], lie),
      ...hand([0, -0.066, 0.088], 1, [0.22, -0.48, 0.85], c, 'y'), ...hand([0, -0.030, -0.12], -1, [-0.46, -0.44, 0.77], c)];
  },
};
const READY = { bow: ARROW, crossbow: BOLT, spear: SPEAR }, READY_AT = { bow: [0.012, 0.004, 0.02], crossbow: [0, 0.017, -0.02], spear: [0, 0, 0.05] };
/** where it is held before the eye, and how it lies there: [x, y, z], [pitch, yaw, roll]; muzzle: where the smoke comes out (its own frame) */
export const HOLD = { musket: [[0.155, -0.150, -0.34], [0.02, 0.06, 0.02], [0, 0.012, -1.0]], rifle: [[0.150, -0.145, -0.33], [0.02, 0.06, 0.02], [0, 0.013, -0.79]], crossbow: [[0.135, -0.165, -0.34], [0.03, 0.05, 0.02], [0, 0.017, -0.45]], bow: [[0.085, -0.135, -0.30], [0.02, 0.04, -0.38], [0, 0, -0.5]], spear: [[0.300, 0.020, -0.42], [0.06, 0.12, 0], [0, 0, -1.4]], blaster: [[0.165, -0.165, -0.40], [0.02, 0.07, 0], [0, 0.006, -0.41]] };
/** before the eye, over the sights: [x, y, z], [pitch, yaw, roll]; bare: it has none, a dot shows the way */
export const AIM = { musket: [[0, -0.043, -0.38], [0.010, 0, 0], true], rifle: [[0, -0.049, -0.39], [0.008, 0, 0]], crossbow: [[0, -0.062, -0.46], [0.02, 0, 0], true], bow: [[0.004, -0.085, -0.36], [0.01, 0, -0.20], true], spear: [[0.22, 0.06, -0.36], [0.03, 0.08, 0], true], blaster: [[0, -0.106, -0.48], [0.01, 0, 0], true] };
/** the coat: the owner's colour as dull as cloth */
const coatOf = own => { const l = own.r * 0.3 + own.g * 0.59 + own.b * 0.11, f = k => '#' + new THREE.Color((l + (own.r - l) * 0.7) * k, (l + (own.g - l) * 0.7) * k, (l + (own.b - l) * 0.7) * k).getHexString(); return { wool: f(0.5), cuff: f(0.85) }; };
export function weapon(name, own) {
  const group = new THREE.Group(), mat = modelMaterial(), mesh = new THREE.Mesh(merge(made[name](coatOf(own))), mat); mesh.frustumCulled = false; group.add(mesh); let shot = null;
  if (READY[name]) { shot = new THREE.Mesh(merge(READY[name]()), mat); shot.position.set(...READY_AT[name]); shot.frustumCulled = false; group.add(shot); } return { group, shot, muzzle: new THREE.Vector3(...HOLD[name][2]) };
}
const flying = {};
/** what flies: an arrow, a bolt, a spear; a ball of light; of a bullet a short bright streak */
export function missile(name) {
  if (name === 'blaster') { flying.blaster ||= [new THREE.CapsuleGeometry(0.035, 0.5, 4, 10).rotateX(HP), new THREE.MeshBasicMaterial({ color: '#9ff8ff', fog: false, toneMapped: false })]; return new THREE.Mesh(...flying.blaster); }
  if (!READY[name]) { flying.ball ||= [new THREE.BoxGeometry(0.022, 0.022, 5).translate(0, 0, 2.5), new THREE.MeshBasicMaterial({ color: '#ffdf9a', transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, fog: false, toneMapped: false })]; const m = new THREE.Mesh(...flying.ball); m.visible = false; return m; } flying[name] ||= [merge(READY[name]()), modelMaterial()]; const m = new THREE.Mesh(...flying[name]); m.castShadow = true; return m;
}
