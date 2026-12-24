// The figures, weapons and ships of the six epochs, and of one that never was: prop by prop out of simple bodies, built when a map first needs them.
//
//   welt          First to Second World War: steel helmets, field guns, tanks, fighters and bombers; landing craft, submarines, destroyers
//   mittelmeer    218-201 BC: legionaries, archers, horsemen, war elephants, catapults; galleys with a ram
//   mesopotamien  626-609 BC: spearmen and archers, chariots, battering rams, siege towers; river boats and biremes
//   mittelalter   13th-early 16th c.: pikemen in kettle hats, crossbowmen, steppe horse archers, bombards, barded lancers, trebuchets; cogs and galleys
//   ostasien      13th-17th c.: ashigaru spearmen and arquebusiers, brigandine horse archers, chongtong cannon, hwacha, siege catapults; junks and turtle ships
//   nordamerika   1754-1763: line infantry with tricorne and musket, rangers, dragoons, cannon, mortars; rowing boats, frigates
//   emukrieg      Western Australia, 1932: riflemen in slouch hats, a Lewis gun, a Ford with another on its bed; and emus (slots emu .. emu10, wildOf)
//   weltraum      no time at all: pressure suits, beam guns, rovers, domed bases; ferries, frigates and fighters between the worlds
//
//   slots on the board (every epoch fills them): soldier, soldier2 (1 army), gun (5), tank (10) with its turret, fort, bomber (what
//   circles over 50 armies and more: an aircraft, or an eagle where there are none yet)
//   slots of the battles only: rider, engine with its arm, boat (carries the landing), warship, sub, air, arrow, rock
//   parts(epoch, slot, lod) -> the parts of a model (or null): lod 0 the close view, 1 the far view (the same source with plain
//   bodies, small things left out; the world war's board figures have their own)
//   all models look along +z and stand on y = 0 (ships: the waterline); a soldier is 1 high
//
// === tools ===  === people and animals ===  === world war ===  === mediterranean ===  === mesopotamia ===  === north america ===  === middle ages ===  === east asia ===  === space ===  === table ===
import * as THREE from '../vendor/three.module.min.js';
import { part, TILE, hash2, lathe as latheHi, bevelBox as bevelHi, prism as prismHi, tube as tubeHi, loft, curvedPlate, sailGeo, triSail, cleanCloth as cloth, bannerGeo } from './geo.js?v=15';

// === tools ===
let LO = false;                        // the far view's bodies are built while this is set
const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const cyl = (r1, r2, h, n = 8, hs = 1) => new THREE.CylinderGeometry(r1, r2, h, LO ? Math.min(4, n) : n, hs, LO);
const ball = (r, w = 8, h = 6) => LO ? new THREE.OctahedronGeometry(r * 1.1, 0) : new THREE.SphereGeometry(r, w, h);
const dome = (r, w = 9) => new THREE.SphereGeometry(r, LO ? 5 : w, LO ? 2 : 4, 0, Math.PI * 2, 0, Math.PI / 2);
const cone = (r, h, n = 8) => new THREE.ConeGeometry(r, h, LO ? Math.min(4, n) : n, 1, LO);
const lathe = (p, n = 10) => latheHi(p, LO ? Math.min(6, n) : n);
const bevelBox = (w, h, d, b) => LO ? box(w, h, d) : bevelHi(w, h, d, b);
const prism = (p, w, b) => prismHi(p, w, LO ? 0 : b);
const tube = (p, n = 6, c = false) => tubeHi(p, LO ? Math.min(4, n) : n, !LO && c);
const T = true, F = false, I = [0, 0, 0], ONE = [1, 1, 1], HP = Math.PI / 2;
const SKIN = '#f0c39a', TAN = '#c98f62', STEEL = '#aab2ba', HELMET = '#66705c', WOOD = '#9a6c3f', BOOT = '#3c3028', TROUSER = '#6f6a55', PACK = '#8a7d58', LEATHER = '#5a4030',
      TRACK = '#56524c', WHEEL = '#8a8378', GOLD = '#f2c84e', STONE = '#ddd6c6', STONE2 = '#c9c0ac', IRON = '#6c7178', DARK = '#2a2622',
      BRONZE = '#c8964a', LINEN = '#efe6d0', BRICK = '#cfa873', BRICK2 = '#b88f5d', LOG = '#8a623c', BAY = '#7a4a2c', GREY = '#8b8680', IVORY = '#f6efdc', NAVY = '#77828c', ROPE = '#c9b185';
const tint = (hex, k) => '#' + new THREE.Color(hex).multiplyScalar(k).getHexString();
// P: a neutral part, Q: a part in the team colour (its grey is the shade of it)
const P = (g, c, at = I, rot = I, sc = ONE, tile = TILE.plate) => part(g, c, at, rot, sc, F, tile);
const Q = (g, c = '#ffffff', at = I, rot = I, sc = ONE, tile = TILE.plate) => part(g, c, at, rot, sc, T, tile);
/** small things only the close view shows */
const fine = f => LO ? [] : f();
const _a = new THREE.Vector3(), _b = new THREE.Vector3(), _y = new THREE.Vector3(0, 1, 0), _q = new THREE.Quaternion();
/** a round bar from a to b */
function bar(a, b, r1, r2 = r1, n = 6) {
  _a.set(...a); _b.set(...b).sub(_a); const l = _b.length(), g = cyl(r2, r1, l, n);
  g.applyQuaternion(_q.setFromUnitVectors(_y, _b.normalize())); return g.translate((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2);
}
const rod = (a, b, r, c, tile = TILE.planks, r2 = r, n = 5) => P(bar(a, b, r, r2, n), c, I, I, ONE, tile);
/** the parts moved, turned about y and scaled as one */
function put(parts, at, ry = 0, s = 1) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), ry), new THREE.Vector3(s, s, s));
  for (const p of parts) p.m.premultiply(m);
  return parts;
}

// === people and animals ===
/** a sculpted boot with heel, instep arch and rounded toe standing on y = 0 (30 tris) */
function bootGeo(h = 0.082, len = 0.185, rAnk = 0.044) {
  if (LO) return box(0.1, h, len);
  const ring = (y, w, zh, zm, zt) => [[0, y, zh], [w, y, zm], [w * 0.68, y, zt], [-w * 0.68, y, zt], [-w, y, zm]];
  return loft([
    ring(0.002, 0.052, -0.056, 0.018, len - 0.058),
    ring(h * 0.48, 0.05, -0.052, 0.015, len - 0.062),
    ring(h, rAnk, -0.046, -0.002, 0.046),
  ], { closed: true, cap: true, smooth: true });
}
/** a hand gripping a weapon along forearm direction e -> h: flattened palm/knuckles and opposing thumb */
function handGrip(h, e, skin = SKIN, compact = false) {
  if (LO) return [];
  let dx = h[0] - e[0], dy = h[1] - e[1], dz = h[2] - e[2];
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const pt = (s, rx, ry) => [h[0] + dx * s, h[1] + dy * s, h[2] + dz * s, rx, ry];
  const palm = P(tubeHi([pt(-0.014, 0.028, 0.024), pt(0.022, 0.036, 0.027), pt(0.05, 0.022, 0.018)], 5), skin, I, I, ONE, TILE.skin);
  if (compact) return [palm];
  const side = e[0] >= 0 ? -1 : 1;
  return [palm, P(bar(h, [h[0] + side * 0.022 + dx * 0.018, h[1] + 0.024, h[2] + dz * 0.02], 0.013, 0.01, 4), tint(skin, 0.96), I, I, ONE, TILE.skin)];
}
/** sculpted neck, jaw, cheekbones, cranium, nose bridge, recessed eyes, ears and optional tiered beard */
function headSculpt(skin = SKIN, beard = null, compact = false) {
  const seg = compact ? 7 : 9;
  const skull = P(lathe([[0.001, 0.742], [0.048, 0.745], [0.042, 0.785], [0.068, 0.806], [0.085, 0.848], [0.089, 0.886], [0.082, 0.922], [0.05, 0.947], [0.001, 0.955]], seg), skin, [0, 0, 0.006], I, [0.93, 1, 1.03], TILE.skin);
  const face = LO || compact ? [] : [
    P(tubeHi([[0, 0.878, 0.088, 0.009, 0.008], [0, 0.846, 0.105, 0.013, 0.012], [0, 0.838, 0.092, 0.006, 0.006]], 4), tint(skin, 1.04), I, I, ONE, TILE.skin),
    ...[-1, 1].map(k => P(box(0.023, 0.011, 0.012), '#2d221c', [k * 0.033, 0.873, 0.087], [0, -k * 0.2, k * 0.05])),
    ...[-1, 1].map(k => P(box(0.016, 0.034, 0.022), tint(skin, 0.92), [k * 0.083, 0.86, -0.002], [0, -k * 0.15, 0], ONE, TILE.skin)),
  ];
  const brd = !beard ? [] : LO ? [P(box(0.1, 0.12, 0.06), beard, [0, 0.785, 0.072], I, ONE, TILE.skin)] : [
    P(tube([[0, 0.842, 0.052, 0.064, 0.042], [0, 0.79, 0.072, 0.056, 0.035], [0, 0.735, 0.076, 0.044, 0.025], [0, 0.708, 0.072, 0.012, 0.008]], compact ? 5 : 6), beard, I, I, ONE, TILE.skin),
    ...(compact ? [] : [P(box(0.084, 0.018, 0.025), beard, [0, 0.834, 0.091], I, ONE, TILE.skin)]),
  ];
  return [skull, ...face, ...brd];
}
/** a man in a tunic or a coat: first four parts are the two boots and legs so seated/crew slices stay compatible */
function man({ hem = 0.3, flare = 0.19, leg = SKIN, shoe = LEATHER, skin = SKIN, stride = 0.04, belt = LEATHER, right, left, cloth: tunic = '#ffffff', sleeve = '#d2d2d2', bare = false, beard = null, chest = null, legs = true, compact = false }) {
  const seg = compact ? 8 : 11;
  const arm = (x, [e, h]) => [
    bare
      ? P(tube([[x, 0.675, -0.005, 0.045], [...e, 0.038], [...h, 0.03]], 6), skin, I, I, ONE, TILE.skin)
      : Q(cloth(tube([[x, 0.675, -0.005, 0.05], [...e, 0.043], [...h, 0.035]], 6)), sleeve, I, I, ONE, TILE.cloth),
    ...(!bare && !LO && !compact ? [P(bar([e[0] + (h[0] - e[0]) * 0.78, e[1] + (h[1] - e[1]) * 0.78, e[2] + (h[2] - e[2]) * 0.78], h, 0.04, 0.039, 5), tint(sleeve, 0.86), I, I, ONE, TILE.skin)] : []),
    ...handGrip(h, e, skin, compact),
  ];
  const limb = !legs ? [] : [-0.082, 0.082].flatMap((x, i) => {
    const st = i ? stride : -stride, kn = st * 0.65 + 0.018;
    return [
      P(bootGeo(0.082, 0.185, 0.044), shoe, [x, 0, st], [0, (i ? 1 : -1) * 0.06, 0], ONE, TILE.skin),
      P(tube([[x * 0.94, 0.41, -st * 0.25, 0.058], [x, 0.23, kn, 0.047], [x, 0.075, st, 0.038]], 6), leg, I, I, ONE, leg === skin ? TILE.skin : TILE.cloth),
    ];
  });
  return [
    ...limb,
    Q(lathe([[0.001, hem], [flare, hem + 0.006], [flare * 0.9, hem + (0.45 - hem) * 0.55], [0.142, 0.455], [0.156, 0.54], [0.172, 0.62], [0.182, 0.675], [0.126, 0.735], [0.054, 0.756], [0.001, 0.758]], seg), tunic, I, I, [1, 1, 0.76], TILE.cloth),
    ...(belt ? [
      P(cyl(0.152, 0.155, 0.036, compact ? 7 : 10), belt, [0, 0.465, 0], I, [1, 1, 0.77], TILE.skin),
      ...(LO || compact ? [] : [P(box(0.036, 0.042, 0.018), GOLD, [0, 0.465, 0.118])]),
    ] : []),
    ...(chest ? [P(lathe([[0.149, 0.468], [0.164, 0.54], [0.178, 0.62], [0.19, 0.67], [0.132, 0.742], [0.058, 0.756]], compact ? 8 : 10), chest, I, I, [1, 1, 0.78], TILE.roof)] : []),
    ...arm(0.172, right), ...arm(-0.172, left),
    ...headSculpt(skin, beard, compact),
  ];
}
/** a man for the far view: a handful of boxes */
const plain = (hat, skin = SKIN, leg = TROUSER, hem = 0.34) => [P(box(0.22, hem, 0.13), leg, [0, hem / 2, 0], I, ONE, TILE.skin), Q(cloth(box(0.34, 0.74 - hem, 0.2)), '#ffffff', [0, (0.74 + hem) / 2, 0], I, ONE, TILE.cloth), P(box(0.18, 0.18, 0.18), skin, [0, 0.83, 0], I, ONE, TILE.skin), P(box(0.23, 0.1, 0.23), hat, [0, 0.95, 0])];
const plainBow = () => [P(box(0.02, 0.8, 0.03), WOOD, [-0.06, 0.67, 0.4], I, ONE, TILE.planks), P(box(0.3, 0.07, 0.36), '#9a7a5a', [0.02, 0.66, 0.2])];
/** a composite recurve bow in the left hand at `h`, the string drawn to `s`, the fletched arrow nocked on it */
const bow = (h, s, r = 0.4) => {
  if (LO) {
    const pts = [-1.1, 0, 1.1].map(a => [h[0], h[1] + Math.sin(a) * r, h[2] - r * 0.5 + Math.cos(a) * r * 0.5]);
    return [rod(pts[0], pts[1], 0.015, WOOD, TILE.planks, 0.015, 4), rod(pts[1], pts[2], 0.015, WOOD, TILE.planks, 0.015, 4), rod(s, [h[0], h[1], h[2] + 0.16], 0.008, '#d8c08a', TILE.plate, 0.008, 3)];
  }
  const limb = [-1.28, -0.92, -0.45, 0, 0.45, 0.92, 1.28].map(a => {
    const tip = Math.max(0, Math.abs(a) - 0.85) * 0.18;
    return [h[0], h[1] + Math.sin(a) * r * 1.03, h[2] - r * 0.48 + Math.cos(a) * r * 0.48 + tip, 0.016 - 0.007 * Math.abs(a) / 1.3];
  });
  return [
    P(tube(limb, 5), WOOD, I, I, ONE, TILE.planks),
    rod([limb[0][0], limb[0][1], limb[0][2]], s, 0.0035, LINEN, TILE.skin, 0.0035, 3),
    rod([limb[6][0], limb[6][1], limb[6][2]], s, 0.0035, LINEN, TILE.skin, 0.0035, 3),
    rod(s, [h[0], h[1], h[2] + 0.16], 0.0065, '#d8c08a', TILE.planks, 0.0065, 4),
    P(cone(0.014, 0.048, 3).rotateX(HP), IRON, [h[0], h[1], h[2] + 0.18]),
  ];
};
const quiver = c => [
  P(cyl(0.048, 0.036, 0.34, 7), LEATHER, [0.07, 0.62, -0.155], [0, 0, -0.35], ONE, TILE.skin),
  ...fine(() => [
    P(cyl(0.051, 0.051, 0.025, 7), BRONZE, [0.098, 0.75, -0.155], [0, 0, -0.35]),
    Q(cloth(cyl(0.042, 0.028, 0.075, 6)), c, [0.128, 0.81, -0.155], [0, 0, -0.35], ONE, TILE.cloth),
    rod([-0.13, 0.72, 0.09], [0.09, 0.48, -0.14], 0.012, LEATHER, TILE.skin, 0.012, 4),
  ]),
];
/** an anatomical warhorse in diagonal walk stride; the saddle sits at [0, 0.83, -0.05] */
function horse(c = BAY, hasCloth = true, draft = false) {
  if (LO) return [
    P(box(0.32, 0.34, 0.86), c, [0, 0.63, 0], I, ONE, TILE.skin),
    P(box(0.17, 0.46, 0.2), c, [0, 0.86, 0.46], [0.5, 0, 0], ONE, TILE.skin),
    P(box(0.13, 0.14, 0.34), c, [0, 1.0, 0.68], [0.4, 0, 0], ONE, TILE.skin),
    P(box(0.26, 0.48, 0.1), c, [0, 0.24, 0.32], [0.16, 0, 0], ONE, TILE.skin),
    P(box(0.26, 0.48, 0.1), c, [0, 0.24, -0.34], [-0.16, 0, 0], ONE, TILE.skin),
    ...(hasCloth ? [Q(cloth(box(0.38, 0.2, 0.36)), '#ffffff', [0, 0.71, -0.06], I, ONE, TILE.cloth)] : []),
  ];
  const bSeg = draft ? 8 : 10, nSeg = draft ? 6 : 8, lSeg = draft ? 5 : 6, dark = tint(c, 0.72);
  const foreLeg = (x, z0, zk, zf) => [
    P(tube([[x * 1.04, 0.56, z0, 0.066, 0.078], [x, 0.28, zk, 0.037], [x, 0.09, zf, 0.027], [x, 0.04, zf + 0.016, 0.032]], lSeg), c, I, I, ONE, TILE.skin),
    P(cyl(0.034, 0.044, 0.052, draft ? 5 : 6), DARK, [x, 0.026, zf + 0.022], I, [0.92, 1, 1.12], TILE.skin),
  ];
  const hindLeg = (x, z0, zh, zf) => [
    P(tube([[x * 1.05, 0.59, z0, 0.08, 0.095], [x, 0.295, zh, 0.041, 0.048], [x, 0.09, zf, 0.027], [x, 0.04, zf + 0.016, 0.032]], lSeg), c, I, I, ONE, TILE.skin),
    P(cyl(0.034, 0.044, 0.052, draft ? 5 : 6), DARK, [x, 0.026, zf + 0.022], I, [0.92, 1, 1.12], TILE.skin),
  ];
  // draped curved shabraque wrapping smoothly over the back
  const shabraque = () => {
    const xs = [-0.205, -0.165, 0, 0.165, 0.205], ys = [0.555, 0.72, 0.815, 0.72, 0.555], t = 0.014;
    const rings = xs.map((x, i) => [[x, ys[i] - t, -0.26], [x, ys[i] - t, 0.15], [x, ys[i] + t, 0.15], [x, ys[i] + t, -0.26]]);
    return loft(rings, { closed: true, cap: true, smooth: false, uvV: [0.64, 0.95] });
  };
  return [
    P(tube([
      [0, 0.67, -0.45, 0.025, 0.03], [0, 0.665, -0.36, 0.164, 0.176], [0, 0.635, -0.18, 0.158, 0.172],
      [0, 0.615, 0.0, 0.176, 0.186], [0, 0.63, 0.18, 0.172, 0.198], [0, 0.642, 0.34, 0.166, 0.188],
      [0, 0.645, 0.43, 0.105, 0.12], [0, 0.65, 0.46, 0.018, 0.02],
    ], bSeg), c, I, I, ONE, TILE.skin),
    P(tube([[0, 0.63, 0.28, 0.122, 0.152], [0, 0.8, 0.41, 0.096, 0.134], [0, 0.96, 0.505, 0.074, 0.108], [0, 1.07, 0.555, 0.056, 0.08]], nSeg), c, I, I, ONE, TILE.skin),
    P(tube([[0, 1.075, 0.515, 0.06, 0.072], [0, 1.02, 0.6, 0.063, 0.078], [0, 0.945, 0.71, 0.043, 0.053], [0, 0.875, 0.805, 0.037, 0.043], [0, 0.855, 0.835, 0.014, 0.016]], nSeg), tint(c, 0.95), I, I, ONE, TILE.skin),
    P(tube([[0, 1.1, 0.5, 0.018, 0.04], [0, 0.98, 0.42, 0.022, 0.052], [0, 0.83, 0.32, 0.022, 0.048], [0, 0.72, 0.22, 0.014, 0.028]], 4), DARK, I, I, ONE, TILE.skin),
    P(cone(0.023, 0.085, 4), dark, [-0.042, 1.135, 0.535], [-0.15, 0, 0.18], ONE, TILE.skin),
    P(cone(0.023, 0.085, 4), dark, [0.042, 1.135, 0.535], [-0.15, 0, -0.18], ONE, TILE.skin),
    P(box(0.014, 0.018, 0.024), DARK, [-0.058, 1.01, 0.625]), P(box(0.014, 0.018, 0.024), DARK, [0.058, 1.01, 0.625]),
    ...(draft ? [
      P(cyl(0.044, 0.044, 0.022, 6), LEATHER, [0, 0.91, 0.755], [1.1, 0, 0], ONE, TILE.skin),
    ] : [
      P(cyl(0.044, 0.044, 0.02, 6), LEATHER, [0, 0.91, 0.755], [1.1, 0, 0], ONE, TILE.skin),
      rod([0.045, 0.89, 0.76], [0.068, 0.96, 0.08], 0.0075, LEATHER, TILE.skin, 0.0075, 4),
      rod([-0.045, 0.89, 0.76], [-0.068, 0.96, 0.08], 0.0075, LEATHER, TILE.skin, 0.0075, 4),
      rod([-0.16, 0.68, 0.34], [0, 0.64, 0.45], 0.013, LEATHER, TILE.skin, 0.013, 4),
      rod([0.16, 0.68, 0.34], [0, 0.64, 0.45], 0.013, LEATHER, TILE.skin, 0.013, 4),
    ]),
    ...foreLeg(-0.105, 0.3, 0.36, 0.41), ...foreLeg(0.105, 0.3, 0.27, 0.24),
    ...hindLeg(-0.11, -0.28, -0.41, -0.38), ...hindLeg(0.11, -0.28, -0.32, -0.23),
    P(tube([[0, 0.71, -0.43, 0.032], [0, 0.67, -0.51, 0.046], [0, 0.45, -0.57, 0.04], [0, 0.23, -0.59, 0.013]], 5), DARK, I, I, ONE, TILE.skin),
    ...(hasCloth ? [
      Q(shabraque(), '#ffffff', I, I, ONE, TILE.cloth),
      P(bevelBox(0.24, 0.085, 0.25, 0.02), LEATHER, [0, 0.825, -0.055], I, ONE, TILE.skin),
    ] : []),
  ];
}
/** the upper half of a man sitting at height y: his bent legs and boots hang into the stirrups */
function seated(head, o, y = 0.45) {
  if (LO) return put(plain(o.hat || BRONZE, o.skin, o.leg).slice(1), [0, y, -0.06]);
  const up = man({ hem: 0.41, flare: 0.175, legs: false, ...o });
  return [
    ...put([...up, ...head], [0, y, -0.06]),
    ...[-1, 1].flatMap(k => [
      P(tube([[k * 0.105, y + 0.44, -0.05, 0.058], [k * 0.21, y + 0.23, 0.105, 0.048], [k * 0.205, y + 0.05, 0.03, 0.038]], 6), o.leg || SKIN, I, I, ONE, (o.leg || SKIN) === (o.skin || SKIN) ? TILE.skin : TILE.cloth),
      P(bootGeo(0.072, 0.165, 0.04), o.shoe || LEATHER, [k * 0.205, y - 0.01, 0.015], [0.15, k * 0.12, 0], ONE, TILE.skin),
    ]),
  ];
}
function wheel(x, r = 0.235, z = 0, c = WOOD) {
  const y = r + 0.025;
  if (LO) return [P(cyl(r, r, 0.05, 8).rotateZ(HP), c, [x, y, z], I, ONE, TILE.planks)];
  const out = [
    P(new THREE.CylinderGeometry(r + 0.02, r + 0.02, 0.036, 14, 1, true).rotateZ(HP), IRON, [x, y, z]),
    P(new THREE.TorusGeometry(r - 0.004, 0.022, 5, 14), c, [x, y, z], [0, HP, 0], ONE, TILE.planks),
    P(lathe([[0.001, -0.055], [0.042, -0.055], [0.056, -0.025], [0.056, 0.025], [0.042, 0.055], [0.001, 0.055]], 8).rotateZ(HP), IRON, [x, y, z]),
  ];
  for (let i = 0; i < 4; i++) out.push(P(box(0.02, r * 1.94, 0.026), c, [x, y, z], [i * Math.PI / 4, 0, 0], ONE, TILE.planks));
  return out;
}
/** a solid wheel of planks bound with an iron tyre and cross-battens */
const disc = (x, r, z, c = WOOD) => [
  P((LO ? new THREE.CylinderGeometry(r, r, 0.07, 8) : cyl(r, r, 0.068, 12)).rotateZ(HP), c, [x, r, z], I, ONE, TILE.planks),
  ...fine(() => [
    P(new THREE.CylinderGeometry(r + 0.005, r + 0.005, 0.052, 12, 1, true).rotateZ(HP), IRON, [x, r, z]),
    P(box(0.078, r * 1.55, 0.036), tint(c, 0.82), [x, r, z], [0.4, 0, 0], ONE, TILE.planks),
    P(cyl(0.048, 0.048, 0.105, 6), IRON, [x, r, z], [0, 0, HP]),
  ]),
];
/** a fluttering flag on a pole standing at `at` */
const flag = (at, h, w = 0.34, c = WOOD) => [
  rod(at, [at[0], at[1] + h, at[2]], 0.015, c, TILE.planks, 0.011, 4),
  ...fine(() => [P(ball(0.024, 5, 4), GOLD, [at[0], at[1] + h + 0.018, at[2]])]),
  Q(bannerGeo(w, w * 0.62, 0.042, LO ? 2 : 4), '#ffffff', [at[0], at[1] + h - w * 0.33, at[2] - 0.01], [0, HP, 0], ONE, TILE.cloth),
];
/** a round-bilged ship's hull: plan [[z, half width]] from stern to bow, keel y0 and gunwale y1; flat deck at `floor` */
function hull(plan, y0, y1, c, { sheer = 0.12, floor = y1 - 0.12, rim = null, tile = TILE.planks, team = false, tuck = 0.55 } = {}) {
  const pos = [], uv = [], z0 = plan[0][0], z1 = plan[plan.length - 1][0], up = z => { const k = (z - (z0 + z1) / 2) / (z1 - z0) * 2; return y1 + sheer * k * k * k * k; };
  const quad = (a, b, d, e, v0 = 0, v1 = 1) => { for (const v of [a, b, d, b, e, d]) pos.push(...v); uv.push(0, v0, 1, v0, 0, v1, 1, v0, 1, v1, 0, v1); };
  const deck = [], bilge = 0.58 + 0.42 * tuck;
  for (let i = 0; i + 1 < plan.length; i++) {
    const [za, wa] = plan[i], [zb, wb] = plan[i + 1], ya = up(za), yb = up(zb), ma = y0 + (ya - y0) * 0.46, mb = y0 + (yb - y0) * 0.46;
    for (const k of [1, -1]) {
      const A = [k * wa * tuck, y0, za], B = [k * wb * tuck, y0, zb], Ma = [k * wa * bilge, ma, za], Mb = [k * wb * bilge, mb, zb];
      const C = [k * wa, ya, za], D = [k * wb, yb, zb], Ci = [k * wa * 0.87, ya, za], Di = [k * wb * 0.87, yb, zb], Fa = [k * wa * 0.83, floor, za], Fb = [k * wb * 0.83, floor, zb];
      if (k > 0) {
        if (LO) quad(B, A, D, C); else { quad(B, A, Mb, Ma, 0, 0.5); quad(Mb, Ma, D, C, 0.5, 1); }
        quad(D, C, Di, Ci); quad(Di, Ci, Fb, Fa);
      } else {
        if (LO) quad(A, B, C, D); else { quad(A, B, Ma, Mb, 0, 0.5); quad(Ma, Mb, C, D, 0.5, 1); }
        quad(C, D, Ci, Di); quad(Ci, Di, Fa, Fb);
      }
    }
    deck.push([za, wa * 0.83, zb, wb * 0.83]);
  }
  const geo = (p, u) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.computeVertexNormals(); return g; };
  const [zs, ws] = plan[0], ys = up(zs), ms = y0 + (ys - y0) * 0.46;
  if (LO) quad([ws * tuck, y0, zs], [-ws * tuck, y0, zs], [ws, ys, zs], [-ws, ys, zs]);
  else { quad([ws * tuck, y0, zs], [-ws * tuck, y0, zs], [ws * bilge, ms, zs], [-ws * bilge, ms, zs], 0, 0.5); quad([ws * bilge, ms, zs], [-ws * bilge, ms, zs], [ws, ys, zs], [-ws, ys, zs], 0.5, 1); }
  const dp = [], du = []; for (const [za, wa, zb, wb] of deck) { for (const v of [[-wa, floor, za], [-wb, floor, zb], [wa, floor, za], [wa, floor, za], [-wb, floor, zb], [wb, floor, zb]]) dp.push(...v); du.push(0, 0, 0, 1, 1, 0, 1, 0, 0, 1, 1, 1); }
  return [(team ? Q : P)(geo(pos, uv), c, I, I, ONE, tile), P(geo(dp, du), rim || '#b98f5c', I, I, ONE, TILE.planks)];
}
/** a band along both sides of a ship in the owner's colour (it stays off the deck) */
const strake = (hw, y, h, len, z = 0) => [-1, 1].map(k => Q(box(0.05, h, len), '#ffffff', [k * hw, y, z], I, ONE, TILE.planks));
/** a row of oars on both sides from z0 to z1 */
const oars = (n, z0, z1, w, y, len = 0.55) => Array.from({ length: LO ? Math.ceil(n / 2) : n }, (_, i, N = LO ? Math.ceil(n / 2) : n) => z0 + (z1 - z0) * (N > 1 ? i / (N - 1) : 0)).flatMap(z => [-1, 1].flatMap(k => [rod([k * w, y, z], [k * (w + len), -0.05, z - 0.16], 0.014, '#c79a62', TILE.planks, 0.011, 3), P(box(0.13, 0.012, 0.062), '#b88a52', [k * (w + len - 0.03), -0.02, z - 0.15], [0, 0, -k * 0.5], ONE, TILE.planks)]));
/** a wind-bellied square sail hung from a tapered yardarm on a mast (stripe-free cloth UVs) */
const sail = (z, h, w, t, c = LINEN, team = true, y = 0.1) => {
  const topY = y + h * 0.93;
  return [
    rod([0, y, z], [0, y + h, z], 0.03, WOOD, TILE.planks, 0.018, 6),
    rod([-w / 2 - 0.06, topY, z + 0.03], [w / 2 + 0.06, topY, z + 0.03], 0.017, WOOD, TILE.planks, 0.012, 4),
    (team ? Q : P)(sailGeo(w * 0.96, w * 1.04, t, w * 0.17, { nx: LO ? 2 : 4, ny: LO ? 1 : 3, roach: t * 0.07 }), c, [0, topY - 0.01, z + 0.035], I, ONE, TILE.cloth),
    ...fine(() => [-1, 1].map(k => rod([0, y + h * 0.99, z], [k * w * 0.46, topY, z + 0.03], 0.005, ROPE, TILE.skin, 0.005, 3))),
  ];
};

// === world war ===
/** v: 0 helmet and pack, 1 field cap and haversack, 2 the same without a hat */
function soldier(v) {
  const stride = v ? 0.065 : 0.02;
  const stock = loft([
    [[0.112, 0.41, -0.02], [0.148, 0.41, -0.02], [0.146, 0.495, -0.02], [0.114, 0.495, -0.02]],
    [[0.116, 0.44, 0.08], [0.144, 0.44, 0.08], [0.142, 0.5, 0.08], [0.118, 0.5, 0.08]],
    [[0.118, 0.468, 0.17], [0.138, 0.468, 0.17], [0.138, 0.502, 0.17], [0.118, 0.502, 0.17]],
    [[0.114, 0.48, 0.24], [0.138, 0.48, 0.24], [0.138, 0.52, 0.24], [0.114, 0.52, 0.24]],
  ], { closed: true, cap: true });
  return [
    ...man({
      hem: 0.33, flare: 0.155, leg: TROUSER, shoe: BOOT, stride, belt: LEATHER,
      right: [[0.23, 0.555, 0.02], [0.142, 0.482, 0.17]],
      left: [[-0.205, 0.565, 0.08], [0.098, 0.495, 0.31]],
    }),
    // puttees, webbing Y-straps, twin cartridge pouches, tunic collar and hip canteen
    ...[-0.082, 0.082].map((x, i) => P(cyl(0.044, 0.04, 0.095, 6), '#5c5846', [x, 0.125, i ? stride : -stride], I, ONE, TILE.cloth)),
    Q(cyl(0.064, 0.072, 0.032, 8), '#d8d8d8', [0, 0.752, 0.002], I, [0.95, 1, 0.85], TILE.cloth),
    rod([-0.085, 0.47, 0.11], [-0.075, 0.73, 0.03], 0.013, LEATHER, TILE.skin, 0.013, 4),
    rod([0.085, 0.47, 0.11], [0.075, 0.73, 0.03], 0.013, LEATHER, TILE.skin, 0.013, 4),
    P(bevelBox(0.072, 0.068, 0.048, 0.01), LEATHER, [-0.088, 0.448, 0.116], [0, 0.18, 0], ONE, TILE.skin),
    P(bevelBox(0.072, 0.068, 0.048, 0.01), LEATHER, [0.088, 0.448, 0.116], [0, -0.18, 0], ONE, TILE.skin),
    P(bevelBox(0.055, 0.085, 0.045, 0.012), PACK, [-0.145, 0.42, -0.06], [0, 0, 0.12], ONE, TILE.skin),
    ...(v ? [
      ...(v > 1 ? [] : [
      // peaked field cap, slung greatcoat roll and haversack
      Q(cloth(lathe([[0.094, 0.905], [0.096, 0.935], [0.108, 0.968], [0.072, 0.985], [0.001, 0.99]], 10)), '#c6c6c6', [0, 0, 0.004], [-0.06, 0, 0], [0.95, 1, 1.05], TILE.cloth),
      P(cyl(0.097, 0.097, 0.022, 9), LEATHER, [0, 0.914, 0.006], [-0.06, 0, 0], [0.95, 1, 1.05], TILE.skin),
      P(curvedPlate(0.135, 0.055, 0.03, 0.01, 3), DARK, [0, 0.908, 0.106], [HP + 0.2, 0, 0], ONE, TILE.skin),
      ]),
      P(tube([[-0.15, 0.72, 0.04, 0.04], [-0.06, 0.66, -0.135, 0.046], [0.06, 0.55, -0.14, 0.046], [0.155, 0.45, -0.05, 0.04], [0.12, 0.44, 0.06, 0.032]], 6), PACK, I, I, ONE, TILE.cloth),
      P(bevelBox(0.14, 0.13, 0.07, 0.018), '#7a6e4c', [0.04, 0.43, -0.125], I, ONE, TILE.cloth),
    ] : [
      // flared steel helmet with brow visor & neck skirt, field pack with horseshoe roll and mess tin
      P(lathe([[0.112, 0.888], [0.158, 0.872], [0.16, 0.88], [0.117, 0.904], [0.11, 0.938], [0.086, 0.967], [0.045, 0.982], [0.001, 0.987]], 12), HELMET, [0, -0.012, -0.004], [0.03, 0, 0], [0.95, 1, 1.06]),
      P(bevelBox(0.195, 0.2, 0.095, 0.022), PACK, [0, 0.575, -0.15], I, ONE, TILE.cloth),
      P(tube([[-0.11, 0.49, -0.15, 0.034], [-0.115, 0.68, -0.155, 0.036], [0, 0.72, -0.155, 0.038], [0.115, 0.68, -0.155, 0.036], [0.11, 0.49, -0.15, 0.034]], 5), TROUSER, I, I, ONE, TILE.cloth),
      P(cyl(0.038, 0.038, 0.075, 7), IRON, [0, 0.59, -0.205], [0, 0, HP]),
    ]),
    // bolt-action service rifle ending at MUZZLE [0.125, 0.515, 0.7]
    P(stock, WOOD, I, I, ONE, TILE.planks),
    P(bevelBox(0.028, 0.044, 0.26, 0.007), WOOD, [0.125, 0.503, 0.35], I, ONE, TILE.planks),
    P(cyl(0.015, 0.015, 0.11, 5), IRON, [0.125, 0.514, 0.235], [HP, 0, 0]),
    P(cyl(0.0105, 0.012, 0.26, 6), IRON, [0.125, 0.515, 0.57], [HP, 0, 0]),
    P(box(0.01, 0.022, 0.018), IRON, [0.125, 0.526, 0.685]),
    rod([0.125, 0.48, 0.14], [0.125, 0.485, 0.44], 0.005, LEATHER, TILE.skin, 0.005, 4),
  ];
}
const WELT = {
  soldier: () => LO ? [
    P(box(0.24, 0.3, 0.14), TROUSER, [0, 0.17, 0], I, ONE, TILE.skin), Q(cloth(box(0.34, 0.36, 0.2)), '#ffffff', [0, 0.52, 0], I, ONE, TILE.cloth),
    P(box(0.2, 0.2, 0.2), SKIN, [0, 0.83, 0], I, ONE, TILE.skin), P(box(0.25, 0.08, 0.25), HELMET, [0, 0.93, 0]), P(box(0.04, 0.05, 0.6), WOOD, [0.14, 0.5, 0.3], I, ONE, TILE.planks),
  ] : soldier(0),
  soldier2: () => LO ? WELT.soldier() : soldier(1),
  // a field gun: spoked iron-tyred wheels, split trail with spades, recoil sleigh, solid 3D curved shield in owner's colour
  gun: () => LO ? [
    P(cyl(0.26, 0.26, 0.05, 8), WOOD, [-0.3, 0.26, 0], [0, 0, HP], ONE, TILE.planks), P(cyl(0.26, 0.26, 0.05, 8), WOOD, [0.3, 0.26, 0], [0, 0, HP], ONE, TILE.planks),
    P(box(0.14, 0.07, 0.76), WOOD, [0, 0.16, -0.4], [0.24, 0, 0], ONE, TILE.planks), P(cyl(0.05, 0.075, 0.76, 6), IRON, [0, 0.46, 0.2], [HP - 0.16, 0, 0]),
    Q(box(0.56, 0.34, 0.03), '#ffffff', [0, 0.44, 0.08]),
  ] : [
    ...wheel(-0.31, 0.245), ...wheel(0.31, 0.245),
    P(cyl(0.032, 0.032, 0.68, 6), IRON, [0, 0.27, 0], [0, 0, HP]),
    ...[-1, 1].flatMap(k => [
      P(bevelBox(0.072, 0.065, 0.8, 0.012), '#5f665e', [k * 0.115, 0.16, -0.4], [0.24, k * 0.18, 0]),
      P(prism([[-0.08, 0], [0.06, 0], [0.02, 0.11]], 0.13, 0), IRON, [k * 0.185, 0.01, -0.78], [0, k * 0.18, 0]),
    ]),
    P(bevelBox(0.19, 0.1, 0.28, 0.018), IRON, [0, 0.32, -0.02], [-0.16, 0, 0]),
    P(bevelBox(0.13, 0.12, 0.12, 0.016), '#50565c', [0, 0.39, -0.21], [-0.16, 0, 0]),
    P(new THREE.TorusGeometry(0.055, 0.01, 4, 8), IRON, [-0.13, 0.36, -0.06], [0, HP, 0]),
    P(lathe([[0.001, 0], [0.072, 0], [0.08, 0.11], [0.06, 0.15], [0.048, 0.68], [0.064, 0.71], [0.064, 0.78], [0.033, 0.78], [0.033, 0.72], [0.001, 0.72]], 10), IRON, [0, 0.4, -0.16], [HP - 0.16, 0, 0]),
    P(cyl(0.028, 0.028, 0.36, 6), STEEL, [0, 0.33, 0.12], [HP - 0.16, 0, 0]),
    P(cyl(0.022, 0.022, 0.3, 6), '#585e64', [0, 0.48, 0.06], [HP - 0.16, 0, 0]),
    Q(curvedPlate(0.6, 0.35, 0.11, 0.024, 6), '#ffffff', [0, 0.43, 0.075], [-0.14, 0, 0]),
    Q(curvedPlate(0.56, 0.11, 0.09, 0.02, 4), '#e2e2e2', [0, 0.62, 0.03], [-0.52, 0, 0]),
    P(box(0.085, 0.15, 0.032), DARK, [-0.11, 0.48, 0.095], [-0.14, 0, 0]),
    P(bevelBox(0.21, 0.1, 0.14, 0.015), PACK, [0.27, 0.05, -0.48], [0, 0.38, 0], ONE, TILE.planks),
    ...[-0.04, 0, 0.04].map((o, i) => P(cyl(0.016, 0.018, 0.11, 5), GOLD, [0.16 + o, 0.055, -0.36 + (i % 2) * 0.03])),
  ],
  // a tank: sloped glacis hull, track runs with return rollers & sprockets, fenders, engine louvres, fuel drum
  tank: () => LO ? [
    P(box(0.17, 0.24, 1.1), TRACK, [-0.31, 0.12, 0], I, ONE, TILE.track), P(box(0.17, 0.24, 1.1), TRACK, [0.31, 0.12, 0], I, ONE, TILE.track),
    Q(box(0.5, 0.2, 1.0), '#ffffff', [0, 0.27, 0]),
  ] : [
    ...[-0.31, 0.31].flatMap(x => {
      const ox = x + Math.sign(x) * 0.085;
      return [
        P(prism([[-0.51, 0.05], [-0.58, 0.15], [-0.53, 0.255], [0.51, 0.255], [0.6, 0.17], [0.51, 0.04], [-0.45, 0.02]], 0.17, 0.012), TRACK, [x, 0, 0], I, ONE, TILE.track),
        ...[-0.36, -0.18, 0, 0.18, 0.36].map(z => P(cyl(0.076, 0.076, 0.032, 9), WHEEL, [ox, 0.105, z], [0, 0, HP])),
        P(cyl(0.064, 0.064, 0.034, 8), WHEEL, [ox, 0.175, 0.51], [0, 0, HP]),
        P(cyl(0.062, 0.062, 0.034, 8), WHEEL, [ox, 0.165, -0.49], [0, 0, HP]),
        ...[-0.2, 0.2].map(z => P(cyl(0.028, 0.028, 0.028, 5), IRON, [ox, 0.22, z], [0, 0, HP])),
        Q(bevelBox(0.205, 0.026, 1.06, 0.008), '#c2c2c2', [x, 0.268, 0]),
        Q(prism([[0, 0], [0.09, -0.07], [0.09, -0.04], [0.02, 0.02]], 0.195, 0), '#aeaeae', [x, 0.262, 0.52]),
      ];
    }),
    Q(prism([[-0.53, 0.16], [-0.49, 0.365], [0.18, 0.395], [0.47, 0.315], [0.57, 0.21], [0.5, 0.125], [-0.46, 0.125]], 0.5, 0.02), '#ffffff'),
    Q(bevelBox(0.56, 0.08, 0.72, 0.015), '#e6e6e6', [0, 0.31, -0.04]),
    P(bevelBox(0.11, 0.04, 0.05, 0.008), DARK, [-0.13, 0.355, 0.34], [0.42, 0, 0]),
    P(cyl(0.016, 0.02, 0.14, 5), IRON, [0.14, 0.33, 0.49], [HP, 0, 0]),
    Q(bevelBox(0.36, 0.032, 0.26, 0.01), '#9c9c9c', [0, 0.386, -0.32], I, ONE, TILE.track),
    ...[-0.19, 0.19].flatMap(x => [
      P(cyl(0.032, 0.032, 0.18, 6), '#524c46', [x, 0.33, -0.52], [0, 0, HP]),
      P(cyl(0.014, 0.014, 0.09, 4), DARK, [x + Math.sign(x) * 0.07, 0.38, -0.52]),
    ]),
    P(cyl(0.058, 0.058, 0.24, 7), '#6a6558', [0.12, 0.39, -0.5], [0, 0, HP]),
    P(bevelBox(0.15, 0.085, 0.11, 0.012), PACK, [-0.16, 0.39, -0.48], I, ONE, TILE.planks),
    ...[-0.18, 0.18].map(x => P(ball(0.024, 6, 4), '#fff6c8', [x, 0.31, 0.51])),
    ...[-0.15, 0.15].map(x => P(box(0.025, 0.03, 0.04), IRON, [x, 0.19, 0.565])),
  ],
  turret: () => LO ? [Q(box(0.4, 0.17, 0.46), '#ffffff', [0, 0.455, -0.03]), Q(cyl(0.035, 0.035, 0.6, 5), '#6a6a6a', [0, 0.45, 0.52], [HP, 0, 0])] : [
    Q(lathe([[0.001, 0.37], [0.215, 0.372], [0.228, 0.42], [0.22, 0.475], [0.195, 0.515], [0.155, 0.538], [0.06, 0.545], [0.001, 0.546]], 12), '#ffffff', [0, 0, -0.03], I, [1, 1, 1.18]),
    Q(bevelBox(0.28, 0.13, 0.18, 0.022), '#eaeaea', [0, 0.455, -0.19]),
    Q(bevelBox(0.19, 0.115, 0.14, 0.028), '#dcdcdc', [0, 0.452, 0.205]),
    P(cyl(0.052, 0.068, 0.09, 8), IRON, [0, 0.452, 0.255], [HP, 0, 0]),
    Q(lathe([[0.001, 0], [0.04, 0], [0.036, 0.22], [0.031, 0.5], [0.052, 0.515], [0.052, 0.555], [0.044, 0.565], [0.052, 0.575], [0.052, 0.61], [0.024, 0.61], [0.024, 0.53], [0.001, 0.53]], 10), '#6e6e6e', [0, 0.45, 0.245], [HP, 0, 0]),
    Q(cyl(0.072, 0.078, 0.046, 9), '#989898', [0.075, 0.558, -0.08]),
    P(dome(0.052, 7), IRON, [0.075, 0.578, -0.08]),
    Q(cyl(0.052, 0.055, 0.02, 7), '#b2b2b2', [-0.075, 0.546, -0.04]),
    P(cyl(0.006, 0.004, 0.42, 4), DARK, [-0.135, 0.73, -0.17]),
    P(bevelBox(0.032, 0.036, 0.16, 0.006), IRON, [-0.085, 0.575, 0.04]),
    P(cyl(0.009, 0.009, 0.14, 4), DARK, [-0.085, 0.575, 0.17], [HP, 0, 0]),
    Q(bevelBox(0.22, 0.095, 0.105, 0.015), '#b8b8b8', [0, 0.455, -0.32]),
    ...[-0.21, 0.21].map(x => P(cyl(0.016, 0.016, 0.07, 4), IRON, [x, 0.48, 0.06], [HP - 0.45, 0, 0])),
  ],
  // the fort: battered stone plinth and curtain walls, machicolated corner towers, twin-buttressed gatehouse, spired keep
  fort: () => {
    if (LO) return [
      P(box(0.9, 0.34, 0.9), STONE, [0, 0.17, 0], I, ONE, TILE.masonry),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].flatMap(([x, z]) => [P(box(0.26, 0.54, 0.26), STONE2, [x * 0.42, 0.27, z * 0.42], I, ONE, TILE.masonry),
        Q(new THREE.ConeGeometry(0.2, 0.26, 4), '#ffffff', [x * 0.42, 0.67, z * 0.42], [0, Math.PI / 4, 0], ONE, TILE.roof)]),
      P(box(0.34, 0.64, 0.34), STONE, [0, 0.32, -0.05], I, ONE, TILE.masonry), Q(new THREE.ConeGeometry(0.29, 0.3, 4), '#ffffff', [0, 0.8, -0.05], [0, Math.PI / 4, 0], ONE, TILE.roof),
      P(cyl(0.018, 0.018, 0.8, 4), WOOD, [0, 1.3, -0.05], I, ONE, TILE.planks), Q(bannerGeo(0.46, 0.27, 0.04, 3), '#ffffff', [0.015, 1.5, -0.05], I, ONE, TILE.cloth),
    ];
    const out = [], Wd = 0.84, hw = Wd / 2, wall = 0.31;
    out.push(P(loft([
      [[-0.49, 0, -0.49], [0.49, 0, -0.49], [0.49, 0, 0.49], [-0.49, 0, 0.49]],
      [[-0.45, 0.06, -0.45], [0.45, 0.06, -0.45], [0.45, 0.06, 0.45], [-0.45, 0.06, 0.45]],
    ], { closed: true, cap: true }), STONE2, I, I, ONE, TILE.masonry));
    for (const [x, z, ry] of [[0, hw, 0], [0, -hw, 0], [hw, 0, HP], [-hw, 0, HP]]) {
      out.push(
        P(loft([
          [[-0.4, 0.04, -0.065], [0.4, 0.04, -0.065], [0.4, 0.04, 0.065], [-0.4, 0.04, 0.065]],
          [[-0.4, wall, -0.048], [0.4, wall, -0.048], [0.4, wall, 0.048], [-0.4, wall, 0.048]],
        ], { closed: true, cap: true }), STONE, [x, 0, z], [0, ry, 0], ONE, TILE.masonry),
        P(box(0.8, 0.026, 0.115), STONE2, [x, wall + 0.008, z], [0, ry, 0], ONE, TILE.masonry),
      );
      for (let i = -3; i <= 3; i++) {
        const o = i * 0.105;
        out.push(P(box(0.062, 0.062, 0.105), STONE2, [x + (ry ? 0 : o), wall + 0.046, z + (ry ? o : 0)], [0, ry, 0], ONE, TILE.masonry));
      }
    }
    for (const [x, z] of [[-hw, -hw], [hw, -hw], [-hw, hw], [hw, hw]]) {
      out.push(
        P(cyl(0.122, 0.152, 0.5, 10), STONE, [x, 0.25, z], I, ONE, TILE.masonry),
        P(lathe([[0.12, 0.49], [0.154, 0.515], [0.154, 0.565], [0.132, 0.57]], 10), STONE2, [x, 0, z], I, ONE, TILE.masonry),
        Q(lathe([[0.182, 0.56], [0.145, 0.63], [0.065, 0.77], [0.001, 0.84]], 10), '#ffffff', [x, 0, z], I, ONE, TILE.roof),
        P(cone(0.02, 0.07, 5), GOLD, [x, 0.865, z]),
        P(box(0.022, 0.08, 0.02), DARK, [x + Math.sign(x) * 0.132, 0.34, z]),
        P(box(0.02, 0.08, 0.022), DARK, [x, 0.34, z + Math.sign(z) * 0.132]),
      );
    }
    // gatehouse with flanking buttresses, arched portal, portcullis and pitched roof
    out.push(
      P(bevelBox(0.28, 0.43, 0.17, 0.016), STONE2, [0, 0.215, hw + 0.01], I, ONE, TILE.masonry),
      ...[-0.12, 0.12].map(x => P(box(0.055, 0.45, 0.19), STONE, [x, 0.225, hw + 0.015], I, ONE, TILE.masonry)),
      P(box(0.125, 0.19, 0.185), DARK, [0, 0.095, hw + 0.015]),
      P(cyl(0.062, 0.062, 0.185, 8), DARK, [0, 0.19, hw + 0.015], [HP, 0, 0]),
      ...[-0.035, 0, 0.035].map(x => P(box(0.01, 0.21, 0.012), IRON, [x, 0.11, hw + 0.098])),
      Q(prism([[-0.105, 0.43], [0.105, 0.43], [0, 0.56]], 0.32, 0.01), '#eaeaea', [0, 0, hw + 0.01], [0, HP, 0], ONE, TILE.roof),
    );
    // central keep with corner pilasters, corbelled parapet, hipped spire, courtyard hall and standard
    out.push(
      P(loft([
        [[-0.21, 0.04, -0.26], [0.21, 0.04, -0.26], [0.21, 0.04, 0.16], [-0.21, 0.04, 0.16]],
        [[-0.18, 0.18, -0.23], [0.18, 0.18, -0.23], [0.18, 0.18, 0.13], [-0.18, 0.18, 0.13]],
      ], { closed: true, cap: true }), STONE2, I, I, ONE, TILE.masonry),
      P(bevelBox(0.35, 0.64, 0.35, 0.02), STONE, [0, 0.33, -0.05], I, ONE, TILE.masonry),
      ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => P(box(0.065, 0.65, 0.065), STONE2, [x * 0.165, 0.335, -0.05 + z * 0.165], I, ONE, TILE.masonry)),
      P(bevelBox(0.41, 0.055, 0.41, 0.01), STONE2, [0, 0.66, -0.05], I, ONE, TILE.masonry),
      Q(lathe([[0.305, 0.675], [0.23, 0.76], [0.09, 0.92], [0.001, 1.0]], 4), '#ffffff', [0, 0, -0.05], [0, Math.PI / 4, 0], ONE, TILE.roof),
      ...[-0.08, 0.08].flatMap(x => [P(box(0.046, 0.095, 0.014), DARK, [x, 0.47, 0.128]), P(box(0.046, 0.095, 0.014), DARK, [x, 0.47, -0.228])]),
      P(bevelBox(0.18, 0.15, 0.22, 0.012), STONE2, [0.21, 0.11, 0.11], I, ONE, TILE.masonry),
      Q(prism([[-0.1, 0.185], [0.1, 0.185], [0, 0.265]], 0.24, 0), '#dcdcdc', [0.21, 0, 0.11], I, ONE, TILE.roof),
      P(bevelBox(0.13, 0.11, 0.19, 0.012), WOOD, [-0.22, 0.09, 0.11], I, ONE, TILE.planks),
      P(cyl(0.013, 0.019, 0.78, 5), WOOD, [0, 1.33, -0.05], I, ONE, TILE.planks),
      P(ball(0.036, 6, 4), GOLD, [0, 1.73, -0.05]),
      Q(bannerGeo(0.46, 0.27, 0.048, 4), '#ffffff', [0.016, 1.52, -0.05], I, ONE, TILE.cloth),
    );
    return out;
  },
  // the strategic unit: a four-engined heavy bomber with tapered dihedral wings, cowled radial nacelles and glazed nose
  bomber: () => LO ? [
    P(box(0.16, 0.14, 1.3), '#c9cfd6', [0, 0, 0]), Q(box(1.5, 0.04, 0.3), '#ffffff', [0, 0.02, 0.05]),
    Q(box(0.5, 0.04, 0.16), '#e0e0e0', [0, 0.03, -0.52]), Q(box(0.03, 0.24, 0.2), '#ffffff', [0, 0.14, -0.52]),
  ] : [
    P(lathe([[0.001, -0.64], [0.042, -0.57], [0.075, -0.34], [0.092, -0.06], [0.095, 0.24], [0.088, 0.46], [0.068, 0.6], [0.04, 0.66], [0.001, 0.68]], 10), '#c9cfd6', I, [HP, 0, 0], [0.95, 1.05, 1]),
    P(dome(0.052, 7), '#9fd0ee', [0, -0.005, 0.64], [HP, 0, 0]),
    P(bevelBox(0.11, 0.065, 0.18, 0.018), '#9fd0ee', [0, 0.068, 0.38]),
    P(ball(0.038, 5, 4), '#9fd0ee', [0, 0.095, 0.08], I, [0.9, 0.8, 1.3]),
    ...[-1, 1].map(k => Q(loft([
      [[k * 0.08, -0.005, 0.24], [k * 0.08, 0.04, 0.1], [k * 0.08, 0.015, -0.14], [k * 0.08, -0.018, 0.08]],
      [[k * 0.44, 0.018, 0.21], [k * 0.44, 0.052, 0.09], [k * 0.44, 0.03, -0.1], [k * 0.44, 0.004, 0.08]],
      [[k * 0.77, 0.045, 0.13], [k * 0.77, 0.065, 0.05], [k * 0.77, 0.05, -0.06], [k * 0.77, 0.036, 0.04]],
    ], { closed: true, cap: true }), '#ffffff')),
    ...[-1, 1].map(k => Q(loft([
      [[k * 0.04, 0.025, -0.43], [k * 0.04, 0.045, -0.5], [k * 0.04, 0.03, -0.61], [k * 0.04, 0.018, -0.51]],
      [[k * 0.29, 0.035, -0.47], [k * 0.29, 0.048, -0.53], [k * 0.29, 0.038, -0.61], [k * 0.29, 0.028, -0.53]],
    ], { closed: true, cap: true }), '#e2e2e2')),
    Q(loft([
      [[-0.016, 0.03, -0.41], [0.016, 0.03, -0.41], [0.012, 0.03, -0.63], [-0.012, 0.03, -0.63]],
      [[-0.014, 0.16, -0.47], [0.014, 0.16, -0.47], [0.01, 0.16, -0.63], [-0.01, 0.16, -0.63]],
      [[-0.009, 0.26, -0.53], [0.009, 0.26, -0.53], [0.008, 0.26, -0.62], [-0.008, 0.26, -0.62]],
    ], { closed: true, cap: true }), '#ffffff'),
    ...[-0.47, -0.22, 0.22, 0.47].flatMap(x => {
      const y = Math.abs(x) > 0.3 ? 0.006 : -0.012, z = Math.abs(x) > 0.3 ? 0.15 : 0.19;
      return [
        P(lathe([[0.024, -0.12], [0.046, -0.02], [0.05, 0.09], [0.038, 0.12]], 7), IRON, [x, y, z], [HP, 0, 0]),
        P(cone(0.02, 0.045, 5), STEEL, [x, y, z + 0.135], [HP, 0, 0]),
        P(new THREE.CircleGeometry(0.105, 6), '#8f969c', [x, y, z + 0.125]),
        P(new THREE.CircleGeometry(0.105, 6), '#8f969c', [x, y, z + 0.122], [0, Math.PI, 0]),
      ];
    }),
  ],
  // a single-engined low-wing fighter with elliptical wings, chin scoop, framed bubble canopy and wing cannon
  air: () => LO ? [
    Q(lathe([[0.001, -0.6], [0.035, -0.55], [0.075, -0.2], [0.1, 0.15], [0.095, 0.42], [0.06, 0.5], [0.001, 0.52]], 9), '#b9b9b9', I, [HP, 0, 0]),
    Q(prism([[-0.12, -0.02], [0.16, -0.02], [0.1, 0.02], [-0.1, 0.02]], 1.3, 0), '#ffffff', [0, -0.03, 0.12]),
    Q(box(0.46, 0.02, 0.14), '#e0e0e0', [0, 0.03, -0.5]),
    Q(prism([[-0.1, 0], [0.08, 0], [-0.02, 0.2], [-0.1, 0.2]], 0.025, 0), '#ffffff', [0, 0.03, -0.5]),
    P(ball(0.065), '#9fd0ee', [0, 0.1, 0.08], I, [0.9, 0.8, 1.7]),
    P(cone(0.045, 0.1, 6), IRON, [0, 0, 0.55], [HP, 0, 0]),
    P(new THREE.CircleGeometry(0.24, 6), '#8f969c', [0, 0, 0.535]),
    P(new THREE.CircleGeometry(0.24, 6), '#8f969c', [0, 0, 0.53], [0, Math.PI, 0]),
  ] : [
    Q(lathe([[0.001, -0.62], [0.032, -0.56], [0.068, -0.26], [0.098, 0.06], [0.102, 0.28], [0.092, 0.45], [0.058, 0.51], [0.001, 0.52]], 10), '#c2c6ca', I, [HP, 0, 0], [0.9, 1.05, 1]),
    P(bevelBox(0.095, 0.055, 0.18, 0.014), '#6b7278', [0, -0.085, 0.34]),
    ...[-1, 1].map(k => Q(loft([
      [[k * 0.08, -0.038, 0.27], [k * 0.08, -0.002, 0.14], [k * 0.08, -0.025, -0.06], [k * 0.08, -0.048, 0.11]],
      [[k * 0.34, -0.025, 0.25], [k * 0.34, 0.006, 0.13], [k * 0.34, -0.014, -0.04], [k * 0.34, -0.034, 0.1]],
      [[k * 0.56, -0.008, 0.2], [k * 0.56, 0.015, 0.11], [k * 0.56, 0.002, -0.01], [k * 0.56, -0.014, 0.1]],
      [[k * 0.66, 0.006, 0.15], [k * 0.66, 0.02, 0.09], [k * 0.66, 0.012, 0.03], [k * 0.66, 0.002, 0.09]],
    ], { closed: true, cap: true }), '#ffffff')),
    ...[-1, 1].map(k => Q(loft([
      [[k * 0.03, 0.025, -0.43], [k * 0.03, 0.04, -0.49], [k * 0.03, 0.028, -0.58], [k * 0.03, 0.018, -0.5]],
      [[k * 0.24, 0.03, -0.46], [k * 0.24, 0.042, -0.52], [k * 0.24, 0.032, -0.58], [k * 0.24, 0.024, -0.52]],
    ], { closed: true, cap: true }), '#e0e0e0')),
    Q(loft([
      [[-0.014, 0.025, -0.4], [0.014, 0.025, -0.4], [0.01, 0.025, -0.6], [-0.01, 0.025, -0.6]],
      [[-0.012, 0.14, -0.46], [0.012, 0.14, -0.46], [0.009, 0.14, -0.6], [-0.009, 0.14, -0.6]],
      [[-0.008, 0.23, -0.51], [0.008, 0.23, -0.51], [0.007, 0.23, -0.59], [-0.007, 0.23, -0.59]],
    ], { closed: true, cap: true }), '#ffffff'),
    P(ball(0.062, 6, 4), '#9fd0ee', [0, 0.098, 0.08], I, [0.86, 0.78, 1.75], TILE.skin),
    P(box(0.098, 0.05, 0.016), '#6b7278', [0, 0.095, 0.12]),
    P(cone(0.052, 0.115, 7), IRON, [0, 0, 0.56], [HP, 0, 0]),
    P(new THREE.CircleGeometry(0.24, 12), '#8f969c', [0, 0, 0.535]),
    P(new THREE.CircleGeometry(0.24, 12), '#8f969c', [0, 0, 0.53], [0, Math.PI, 0]),
    ...[-1, 1].flatMap(k => [
      P(cyl(0.052, 0.052, 0.012, 8), '#f4f4f4', [k * 0.44, 0.006, 0.12]),
      P(cyl(0.011, 0.013, 0.18, 5), DARK, [k * 0.25, -0.02, 0.34], [HP, 0, 0]),
      P(box(0.018, 0.022, 0.14), DARK, [k * 0.088, 0.015, 0.36]),
    ]),
  ],
  // a landing craft: chined steel hull, armoured coaming, ribbed bow ramp with cable sheaves, coxswain shelter aft
  boat: () => [
    P(box(0.86, 0.11, 1.82), '#525d64', [0, 0.055, -0.02]),
    P(box(0.74, 0.024, 1.62), '#857d66', [0, 0.122, 0.04], I, ONE, TILE.planks),
    ...[-1, 1].flatMap(k => [
      P(bevelBox(0.075, 0.42, 1.8, 0.015), NAVY, [k * 0.415, 0.26, -0.02]),
      Q(box(0.022, 0.15, 1.32), '#ffffff', [k * 0.46, 0.33, -0.08]),
      ...fine(() => [
        P(box(0.038, 0.045, 1.82), '#465056', [k * 0.46, 0.12, -0.02]),
        P(bevelBox(0.05, 0.045, 1.56, 0.008), '#8a969e', [k * 0.405, 0.475, -0.06]),
        P(cyl(0.032, 0.032, 0.08, 6), IRON, [k * 0.39, 0.44, 0.82], [0, 0, HP]),
        rod([k * 0.39, 0.44, 0.83], [k * 0.38, 0.46, 1.04], 0.006, DARK, TILE.plate, 0.006, 3),
        P(new THREE.TorusGeometry(0.068, 0.022, 5, 8), '#d96b43', [k * 0.472, 0.22, -0.45], [0, HP, 0], ONE, TILE.skin),
      ]),
    ]),
    P(box(0.82, 0.44, 0.07), NAVY, [0, 0.25, -0.9]),
    P(prism([[0, 0.02], [0.055, 0.02], [0.245, 0.53], [0.19, 0.53]], 0.82, 0.01), '#68747c', [0, 0, 0.85]),
    ...fine(() => [
      ...[0.15, 0.28, 0.41].map(y => P(box(0.64, 0.022, 0.03), '#4e585f', [0, y, 0.89 + y * 0.38])),
      P(bevelBox(0.32, 0.18, 0.38, 0.018), '#5f6b73', [0.16, 0.21, -0.66]),
    ]),
    P(bevelBox(0.35, 0.5, 0.28, 0.02), '#68747c', [-0.2, 0.35, -0.72]),
    P(box(0.26, 0.085, 0.022), DARK, [-0.2, 0.52, -0.575]),
    ...flag([0.31, 0.44, -0.84], 0.75, 0.36, IRON),
  ],
  // a submarine, surfaced: pressure hull with saddle tanks, slotted casing, conning tower with wintergarten, deck gun
  sub: () => [
    P(lathe([[0.001, -1.76], [0.065, -1.6], [0.19, -1.05], [0.275, -0.25], [0.28, 0.48], [0.21, 1.2], [0.095, 1.62], [0.001, 1.74]], 12), '#58646b', [0, 0.02, 0], [HP, 0, 0], [1.04, 0.96, 0.9]),
    P(bevelBox(0.3, 0.075, 2.75, 0.022), '#444f57', [0, 0.26, 0], I, ONE, TILE.planks),
    P(prism([[1.22, 0.18], [1.64, 0.1], [1.7, 0.28], [1.28, 0.32]], 0.11, 0.008), '#47525a'),
    P(bevelBox(0.28, 0.36, 0.62, 0.055), '#66737b', [0, 0.46, 0.06]),
    Q(bevelBox(0.3, 0.125, 0.64, 0.05), '#ffffff', [0, 0.53, 0.06]),
    P(bevelBox(0.33, 0.09, 0.38, 0.03), '#56626a', [0, 0.39, -0.36]),
    rod([0.04, 0.6, 0.14], [0.04, 1.1, 0.14], 0.016, IRON, TILE.plate, 0.012),
    rod([-0.05, 0.6, 0.0], [-0.05, 0.95, 0.0], 0.02, IRON, TILE.plate, 0.015),
    P(box(0.032, 0.032, 0.085), IRON, [0.04, 1.09, 0.17]),
    P(cyl(0.058, 0.072, 0.13, 7), IRON, [0, 0.34, 0.72]),
    rod([0, 0.42, 0.7], [0, 0.48, 1.15], 0.026, IRON, TILE.plate, 0.018),
    P(bevelBox(0.16, 0.12, 0.11, 0.018), '#66737b', [0, 0.42, 0.69]),
    ...flag([0, 0.62, -0.2], 0.55, 0.36, IRON),
    ...fine(() => [
      ...[-1, 1].map(k => P(box(0.18, 0.022, 0.14), '#444f57', [k * 0.22, 0.14, 1.38], [0, -k * 0.2, 0])),
      P(cyl(0.018, 0.022, 0.16, 5), IRON, [0, 0.5, -0.44], [-0.7, 0, 0]),
      rod([0, 0.64, 0.32], [0, 0.3, 1.56], 0.006, DARK, TILE.plate, 0.006, 3),
      rod([0, 0.62, -0.22], [0, 0.28, -1.42], 0.006, DARK, TILE.plate, 0.006, 3),
      ...[-1.1, -0.75, 1.02].map(z => P(cyl(0.048, 0.048, 0.028, 7), '#66737b', [0, 0.3, z])),
    ]),
  ],
  // a destroyer: round-bilged flared bow, forecastle break, director bridge, raked funnels, torpedo mount, three twin turrets
  warship: () => [
    ...hull([[-1.92, 0.19], [-1.6, 0.27], [-0.6, 0.325], [0.5, 0.315], [1.22, 0.215], [1.72, 0.09], [2.02, 0.012]], -0.11, 0.36, '#7b8790', { sheer: 0.17, floor: 0.34, rim: '#6f6657', tile: TILE.plate, tuck: 0.78 }),
    ...strake(0.31, 0.22, 0.085, 1.6, -0.08),
    P(bevelBox(0.38, 0.25, 0.54, 0.03), '#8a969f', [0, 0.465, 0.52]),
    P(bevelBox(0.32, 0.19, 0.32, 0.028), '#98a4ac', [0, 0.67, 0.5]),
    P(box(0.28, 0.055, 0.022), DARK, [0, 0.7, 0.665]),
    P(bevelBox(0.34, 0.16, 0.96, 0.022), '#8a969f', [0, 0.42, -0.44]),
    ...[0.04, -0.4].map(z => P(cyl(0.088, 0.108, 0.45, 8), '#68747d', [0, 0.68, z], [-0.14, 0, 0], [0.85, 1, 1.12])),
    ...[0.02, -0.43].map(z => Q(cyl(0.095, 0.098, 0.095, 8), '#ffffff', [0, 0.82, z], [-0.14, 0, 0], [0.86, 1, 1.13])),
    ...[[1.16, 0], [-1.18, Math.PI], [0.84, 0]].slice(0, LO ? 2 : 3).flatMap(([z, r], i) => {
      const y = 0.445 + (i === 2 ? 0.135 : 0);
      return put([
        P(bevelBox(0.24, 0.14, 0.25, 0.032), '#737f88', [0, y, 0]),
        rod([0.052, y + 0.02, 0.1], [0.052, y + 0.08, 0.46], 0.02, IRON, TILE.plate, 0.015),
        rod([-0.052, y + 0.02, 0.1], [-0.052, y + 0.08, 0.46], 0.02, IRON, TILE.plate, 0.015),
      ], [0, 0, z], r);
    }),
    rod([0, 0.72, 0.36], [0, 1.52, 0.27], 0.018, IRON, TILE.plate, 0.011),
    rod([-0.22, 1.22, 0.3], [0.22, 1.22, 0.3], 0.01, IRON, TILE.plate),
    Q(bannerGeo(0.34, 0.2, 0.038, LO ? 2 : 3), '#ffffff', [0, 1.37, 0.27], [0, HP, 0], ONE, TILE.cloth),
    ...fine(() => [
      P(cyl(0.075, 0.085, 0.1, 7), '#98a4ac', [0, 0.81, 0.48]),
      ...[-1, 1].map(k => P(bevelBox(0.11, 0.08, 0.16, 0.012), '#8a969f', [k * 0.21, 0.64, 0.52])),
      ...[-0.06, 0, 0.06].map(x => P(cyl(0.022, 0.022, 0.36, 5), '#525c64', [x, 0.52, -0.78], [HP, 0.32, 0])),
      ...[-0.22, 0.22].map(x => P(bevelBox(0.095, 0.068, 0.36, 0.02), '#c2b08a', [x, 0.43, -0.14], I, ONE, TILE.planks)),
      ...[-1, 1].map(k => rod([k * 0.11, 0.58, 0.32], [0, 1.28, 0.29], 0.008, IRON, TILE.plate, 0.007, 4)),
      rod([0, 1.48, 0.27], [0, 0.45, -1.72], 0.005, DARK, TILE.plate, 0.005, 3),
    ]),
  ],
};

// === mediterranean ===
// solid 3D curved Roman scutum, dished bronze hoplon, crested Montefortino helmet and weighted pilum / spear
const scutum = (at, ry = 0) => put(LO
  ? [Q(cloth(new THREE.CylinderGeometry(0.3, 0.3, 0.62, 3, 1, true, -0.72, 1.44)), '#ffffff', [0, 0, -0.26], I, ONE, TILE.cloth)]
  : [
    Q(curvedPlate(0.4, 0.62, 0.1, 0.022, 6, [0.64, 0.95]), '#ffffff', I, I, ONE, TILE.cloth),
    P(bevelBox(0.11, 0.13, 0.016, 0.004), BRONZE, [0, 0, 0.056]),
    P(ball(0.048, 7, 5), GOLD, [0, 0, 0.065], I, [1, 1.2, 0.72]),
    P(box(0.022, 0.54, 0.014), BRONZE, [0, 0, 0.054]),
    P(curvedPlate(0.41, 0.026, 0.1, 0.026, 4), BRONZE, [0, 0.305, 0]),
    P(curvedPlate(0.41, 0.026, 0.1, 0.026, 4), BRONZE, [0, -0.305, 0]),
  ], at, ry);
const roundShield = (at, r = 0.22, ry = 0, rim = BRONZE) => put(LO
  ? [P(new THREE.CylinderGeometry(r, r, 0.03, 6).rotateX(HP), rim), Q(new THREE.CylinderGeometry(r * 0.82, r * 0.82, 0.045, 6).rotateX(HP))]
  : [
    P(lathe([[0.001, -0.014], [r, -0.008], [r, 0.016], [r * 0.83, 0.022], [0.001, 0.02]], 14).rotateX(HP), rim),
    Q(cloth(lathe([[r * 0.84, 0.017], [r * 0.52, 0.034], [r * 0.24, 0.043], [0.001, 0.046]], 14).rotateX(HP)), '#ffffff', I, I, ONE, TILE.cloth),
    P(lathe([[r * 0.27, 0.038], [r * 0.15, 0.064], [0.001, 0.074]], 8).rotateX(HP), GOLD),
  ], at, ry);
const helmet = (c, crest, compact = false) => [
  P(lathe([[0.104, 0.866], [0.114, 0.885], [0.11, 0.93], [0.082, 0.968], [0.032, 0.988], [0.001, 0.994]], compact ? 8 : 10), c, [0, 0, -0.002], I, [0.95, 1, 1.04]),
  P(LO ? box(0.17, 0.02, 0.07) : curvedPlate(0.175, 0.055, 0.038, 0.012, 3), c, [0, 0.835, -0.095], [0.65, 0, 0]),
  ...(LO || compact ? [] : [-1, 1].map(k => P(prism([[-0.032, 0.05], [0.032, 0.05], [0.024, -0.045], [-0.01, -0.055]], 0.016, 0), c, [k * 0.088, 0.835, 0.032], [0, k * HP, -k * 0.14]))),
  ...(crest ? [
    ...(LO ? [] : [P(box(0.024, 0.05, 0.11), BRONZE, [0, 0.985, -0.01])]),
    Q(LO ? cloth(box(0.04, 0.13, 0.26)) : cloth(new THREE.TorusGeometry(0.11, 0.035, 5, 8, Math.PI).rotateY(HP)), '#ffffff', [0, 0.96, -0.01], I, ONE, TILE.cloth),
  ] : []),
];
function spear(a, b, c = IRON, pilum = false) {
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const pt = s => [a[0] + dx * s, a[1] + dy * s, a[2] + dz * s];
  if (LO) return [rod(a, b, 0.013, WOOD, TILE.planks, 0.012, 4), P(bar(b, pt(l + 0.12), 0.026, 0.002, 4), c)];
  const mid = pilum ? pt(l * 0.68) : b;
  return [
    rod(a, mid, 0.014, WOOD, TILE.planks, 0.013, 5),
    ...(pilum ? [P(bar(pt(l * 0.66), pt(l * 0.71), 0.022, 0.015, 4), BRONZE), rod(mid, b, 0.007, IRON, TILE.plate, 0.006, 4)] : [P(bar(pt(l - 0.03), b, 0.016, 0.02, 5), BRONZE)]),
    P(bar(b, pt(l + (pilum ? 0.09 : 0.13)), pilum ? 0.018 : 0.027, 0.002, 4), c),
    P(bar(pt(-0.05), a, 0.003, 0.015, 4), BRONZE),
  ];
}
/** curving swan-neck sternpost (aphlaston) of a Mediterranean galley */
const aphlaston = (y0, z0, s, c) => LO
  ? [rod([0, y0, z0], [0, y0 + 0.45 * s, z0 - 0.2 * s], 0.05 * s, c, TILE.planks, 0.04 * s), rod([0, y0 + 0.45 * s, z0 - 0.2 * s], [0, y0 + 0.62 * s, z0 + 0.04 * s], 0.04 * s, c, TILE.planks, 0.02 * s)]
  : [
    P(tube([[0, y0 - 0.1 * s, z0 + 0.08 * s, 0.055 * s], [0, y0 + 0.28 * s, z0 - 0.18 * s, 0.046 * s], [0, y0 + 0.56 * s, z0 - 0.14 * s, 0.035 * s], [0, y0 + 0.68 * s, z0 + 0.08 * s, 0.02 * s], [0, y0 + 0.62 * s, z0 + 0.2 * s, 0.01 * s]], 6), c, I, I, ONE, TILE.planks),
    Q(cloth(box(0.028 * s, 0.16 * s, 0.18 * s)), '#ffffff', [0, y0 + 0.56 * s, z0 - 0.04 * s], [0.4, 0, 0], ONE, TILE.cloth),
  ];
/** a hoplite: crested bronze helmet, bronze cuirass and greaves, the great round shield, a long spear */
const hoplite = () => LO ? [
  ...plain(BRONZE, SKIN, SKIN), ...roundShield([-0.12, 0.5, 0.25], 0.27), Q(cloth(box(0.05, 0.12, 0.24)), '#ffffff', [0, 1.04, 0], I, ONE, TILE.cloth), P(box(0.03, 0.03, 1.5), WOOD, [0.22, 0.72, 0.3], [-0.5, 0, 0]),
] : [
  ...man({ hem: 0.3, flare: 0.2, chest: '#b48c4e', right: [[0.25, 0.51, -0.02], [0.22, 0.53, 0.17]], left: [[-0.23, 0.5, 0.04], [-0.12, 0.5, 0.17]] }),
  ...[-0.082, 0.082].map((x, i) => P(cyl(0.048, 0.041, 0.16, 6), BRONZE, [x, 0.16, i ? 0.04 : -0.04])),
  P(lathe([[0.175, 0.38], [0.155, 0.46]], 10), LINEN, I, I, [1, 1, 0.78], TILE.planks),
  ...helmet(BRONZE, true), ...roundShield([-0.13, 0.52, 0.25], 0.27, -0.12), ...spear([0.24, 0.2, -0.3], [0.2, 1.25, 0.8]),
];
const MITTELMEER = {
  soldier: () => LO ? [
    ...plain(BRONZE, SKIN, SKIN), Q(cloth(box(0.36, 0.6, 0.05)), '#e8e8e8', [-0.12, 0.47, 0.26], I, ONE, TILE.cloth),
    Q(cloth(box(0.05, 0.12, 0.24)), '#ffffff', [0, 1.04, 0], I, ONE, TILE.cloth), P(box(0.03, 0.03, 1.1), WOOD, [0.22, 0.62, 0.35], [-0.35, 0, 0]),
  ] : [
    ...man({ hem: 0.3, flare: 0.2, chest: '#9aa3ab', right: [[0.25, 0.51, -0.02], [0.22, 0.53, 0.17]], left: [[-0.23, 0.5, 0.04], [-0.12, 0.5, 0.17]] }),
    // bronze greaves, leather pteruges skirt & shoulder guards, crested helmet, curved scutum, pilum and gladius
    ...[-0.082, 0.082].map((x, i) => P(cyl(0.048, 0.041, 0.16, 6), BRONZE, [x, 0.16, i ? 0.04 : -0.04])),
    P(lathe([[0.175, 0.38], [0.155, 0.46]], 10), LEATHER, I, I, [1, 1, 0.78], TILE.planks),
    ...[-1, 1].map(k => P(curvedPlate(0.11, 0.09, 0.03, 0.018, 3), '#8a939b', [k * 0.175, 0.71, 0], [0, k * HP, -k * 0.35])),
    ...helmet(BRONZE, true),
    ...scutum([-0.13, 0.47, 0.25], -0.12),
    ...spear([0.24, 0.3, -0.22], [0.2, 0.93, 0.86], IRON, true),
    rod([0.165, 0.47, -0.06], [0.195, 0.22, -0.18], 0.022, '#6b281e', TILE.skin, 0.014, 5),
    P(ball(0.022, 5, 4), GOLD, [0.158, 0.5, -0.03]),
  ],
  // an archer (Cretan, Numidian): belted light tunic, curly hair with knotted fillet, bracer, composite bow drawn
  soldier2: () => LO ? [...plain('#4a3220', TAN, TAN), ...plainBow()] : [
    ...man({ hem: 0.33, flare: 0.175, skin: TAN, leg: TAN, bare: true, stride: 0.08, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
    P(dome(0.098, 9), '#3f2a1b', [0, 0.888, -0.006], I, [0.95, 1.05, 1.06], TILE.leaves),
    P(cyl(0.101, 0.101, 0.024, 9), LINEN, [0, 0.896, 0.002], I, [0.95, 1, 1.05], TILE.skin),
    rod([0.02, 0.89, -0.1], [0.05, 0.81, -0.15], 0.012, LINEN, TILE.skin, 0.008, 4),
    P(bar([-0.11, 0.665, 0.28], [-0.08, 0.668, 0.37], 0.036, 0.033, 5), BRONZE),
    ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11]),
    ...quiver('#e8e8e8'),
    rod([-0.15, 0.48, 0.04], [-0.17, 0.34, -0.04], 0.016, LEATHER, TILE.skin, 0.01, 4),
  ],
  rider: () => [
    ...horse(BAY),
    ...seated(helmet(STEEL, true), { hat: STEEL, chest: '#b48c4e', right: [[0.27, 0.6, 0.0], [0.24, 0.66, 0.16]], left: [[-0.23, 0.5, 0.06], [-0.2, 0.52, 0.2]] }),
    ...fine(() => [P(lathe([[0.175, 0.83], [0.155, 0.9]], 9), LEATHER, [0, 0, -0.06], I, [1, 1, 0.78], TILE.planks)]),
    ...put([...roundShield([-0.27, 0.52, 0.18], 0.205, -0.9)], [0, 0.45, -0.06]),
    ...spear([0.24, 0.92, -0.5], [0.24, 1.2, 0.95]),
  ],
  gun: () => MITTELMEER.rider(),
  // a war elephant: sculpted torso, domed cranium, S-curved trunk, fan ears, curved tusks, caparison and fighting tower
  tank: () => {
    if (LO) {
      const leg = (x, z, k) => rod([x, 0.75, z], [x, 0.03, z + k], 0.15, GREY, TILE.skin, 0.125, 8);
      return [
        P(ball(0.5), GREY, [0, 0.98, -0.08], I, [0.82, 0.86, 1.28], TILE.skin),
        leg(-0.24, 0.32, 0.1), leg(0.24, 0.32, -0.04), leg(-0.24, -0.48, -0.05), leg(0.24, -0.48, 0.09),
        P(ball(0.29), GREY, [0, 1.16, 0.66], I, [0.95, 1.1, 0.95], TILE.skin),
        ...[-1, 1].flatMap(k => [P(ball(0.27), '#7d7872', [k * 0.31, 1.17, 0.56], [0, k * 0.5, 0], [0.95, 1.1, 0.16], TILE.skin), rod([k * 0.13, 1.0, 0.88], [k * 0.15, 0.88, 1.34], 0.032, IVORY, TILE.skin, 0.008)]),
        rod([0, 1.1, 0.88], [0, 0.27, 1.1], 0.09, GREY, TILE.skin, 0.045, 7),
        Q(cloth(box(0.86, 0.5, 0.75)), '#ffffff', [0, 1.14, -0.1], I, ONE, TILE.cloth),
        P(box(0.56, 0.35, 0.6), LOG, [0, 1.62, -0.12], I, ONE, TILE.planks),
        Q(cloth(box(0.34, 0.36, 0.2)), '#ffffff', [0, 1.9, -0.1], I, ONE, TILE.cloth),
        P(box(0.3, 0.18, 0.16), SKIN, [0, 2.14, -0.1], I, ONE, TILE.skin),
        ...flag([-0.24, 1.6, -0.36], 0.85, 0.36),
      ];
    }
    const leg = (x, z0, zk, zf) => [
      P(tube([[x * 1.04, 0.82, z0, 0.165, 0.185], [x, 0.44, zk, 0.138], [x, 0.16, zf, 0.126], [x, 0.04, zf, 0.142]], 7), GREY, I, I, ONE, TILE.skin),
      P(cyl(0.144, 0.15, 0.05, 7), '#6c6761', [x, 0.026, zf], I, ONE, TILE.skin),
    ];
    const ear = k => loft([
      [[k * 0.18, 1.28, 0.58], [k * 0.18, 1.02, 0.56], [k * 0.18, 1.02, 0.52], [k * 0.18, 1.28, 0.54]],
      [[k * 0.38, 1.36, 0.48], [k * 0.36, 0.96, 0.46], [k * 0.34, 0.96, 0.43], [k * 0.36, 1.36, 0.45]],
      [[k * 0.49, 1.24, 0.36], [k * 0.45, 0.9, 0.36], [k * 0.43, 0.9, 0.34], [k * 0.47, 1.24, 0.34]],
      [[k * 0.44, 1.06, 0.28], [k * 0.38, 0.88, 0.3], [k * 0.37, 0.88, 0.28], [k * 0.43, 1.06, 0.26]],
    ], { closed: true, cap: true });
    const xs = [-0.45, -0.43, -0.26, 0, 0.26, 0.43, 0.45], ys = [0.76, 1.06, 1.35, 1.44, 1.35, 1.06, 0.76];
    const blanket = loft(xs.map((x, i) => [[x, ys[i] - 0.018, -0.48], [x, ys[i] - 0.018, 0.28], [x, ys[i] + 0.018, 0.28], [x, ys[i] + 0.018, -0.48]]), { closed: true, cap: true, uvV: [0.64, 0.95] });
    return [
      P(tube([
        [0, 0.96, -0.7, 0.05, 0.06], [0, 0.98, -0.54, 0.34, 0.38], [0, 1.02, -0.22, 0.41, 0.44],
        [0, 1.06, 0.14, 0.4, 0.46], [0, 1.08, 0.44, 0.33, 0.39], [0, 1.08, 0.6, 0.16, 0.2],
      ], 10), GREY, I, I, ONE, TILE.skin),
      ...leg(-0.24, 0.3, 0.36, 0.41), ...leg(0.24, 0.3, 0.29, 0.27),
      ...leg(-0.24, -0.46, -0.5, -0.52), ...leg(0.24, -0.46, -0.41, -0.38),
      P(tube([[0, 1.14, 0.48, 0.24, 0.28], [0, 1.24, 0.64, 0.27, 0.3], [0, 1.15, 0.8, 0.22, 0.25], [0, 1.02, 0.9, 0.14, 0.16], [0, 0.96, 0.94, 0.08, 0.09]], 9), tint(GREY, 0.97), I, I, ONE, TILE.skin),
      P(tube([[0, 1.02, 0.89, 0.115, 0.11], [0, 0.78, 1.02, 0.088], [0, 0.52, 1.01, 0.068], [0, 0.31, 1.07, 0.052], [0, 0.23, 1.18, 0.036]], 7, true), GREY, I, I, ONE, TILE.skin),
      P(tube([[0, 1.0, -0.68, 0.03], [0, 0.78, -0.78, 0.022], [0, 0.52, -0.81, 0.016]], 5), '#6c6761', I, I, ONE, TILE.skin),
      ...[-1, 1].flatMap(k => [
        P(ear(k), '#7b7670', I, I, ONE, TILE.skin),
        P(tube([[k * 0.13, 0.99, 0.86, 0.038], [k * 0.17, 0.85, 1.06, 0.03], [k * 0.17, 0.84, 1.24, 0.021], [k * 0.145, 0.93, 1.38, 0.005]], 6), IVORY, I, I, ONE, TILE.skin),
        P(ball(0.024, 5, 4), DARK, [k * 0.21, 1.22, 0.82]),
      ]),
      Q(blanket, '#ffffff', I, I, ONE, TILE.cloth),
      P(box(0.92, 0.035, 0.78), GOLD, [0, 0.76, -0.1], I, ONE, TILE.cloth),
      P(curvedPlate(0.24, 0.26, 0.05, 0.018, 3), GOLD, [0, 1.3, 0.8], [0.68, 0, 0]),
      // timber howdah bound with ropes and bronze shield bosses, carrying an archer and a spearman
      P(bevelBox(0.58, 0.06, 0.62, 0.012), WOOD, [0, 1.47, -0.12], I, ONE, TILE.planks),
      ...[[0, 0.28, 0.56, 0.04], [0, -0.28, 0.56, 0.04], [0.27, 0, 0.04, 0.58], [-0.27, 0, 0.04, 0.58]].map(([x, z, w, d]) => P(box(w, 0.31, d), LOG, [x, 1.64, z - 0.12], I, ONE, TILE.planks)),
      ...[[-0.27, -0.39], [0.27, -0.39], [-0.27, 0.15], [0.27, 0.15]].map(([x, z]) => P(box(0.06, 0.36, 0.06), WOOD, [x, 1.65, z], I, ONE, TILE.planks)),
      ...[-1, 1].flatMap(k => [-0.24, 0.02].map(z => P(cyl(0.075, 0.075, 0.024, 8).rotateZ(HP), BRONZE, [k * 0.295, 1.64, z]))),
      ...put([
        ...man({ legs: false, compact: true, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
        ...helmet(BRONZE, false, true), ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.32),
      ], [-0.1, 1.26, -0.02], 0, 0.9),
      ...put([
        ...man({ legs: false, compact: true, chest: '#9aa3ab', right: [[0.25, 0.5, -0.02], [0.24, 0.62, 0.17]], left: [[-0.23, 0.5, 0.04], [-0.12, 0.5, 0.17]] }),
        ...helmet(BRONZE, true, true), ...spear([0.24, 0.5, -0.1], [0.24, 1.25, 0.5]),
      ], [0.12, 1.26, -0.26], 0, 0.9),
      ...flag([-0.24, 1.62, -0.36], 0.85, 0.36),
    ];
  },
  // a Roman onager: heavy mortised oak sill frame, torsion rope skein, windlass, team side-shields; arm pivots at PIVOT.arm
  engine: () => [
    ...[-0.3, 0.3].flatMap(x => [
      P(bevelBox(0.115, 0.145, 1.52, 0.015), LOG, [x, 0.24, 0], I, ONE, TILE.planks),
      rod([x, 0.28, 0.1], [x, 0.98, 0.18], 0.046, WOOD, TILE.planks, 0.04),
      rod([x, 0.3, 0.68], [x, 0.94, 0.2], 0.036, WOOD, TILE.planks, 0.032),
      ...fine(() => [
        rod([x, 0.3, -0.42], [x, 0.92, 0.16], 0.032, WOOD, TILE.planks, 0.028),
        P(cyl(0.12, 0.12, 0.045, 8).rotateZ(HP), BRONZE, [x + Math.sign(x) * 0.07, 0.32, -0.08]),
      ]),
    ]),
    ...[-0.52, 0.55].flatMap(z => [...disc(-0.41, 0.2, z), ...disc(0.41, 0.2, z)]),
    P(bevelBox(0.64, 0.11, 0.13, 0.012), LOG, [0, 0.24, 0.66], I, ONE, TILE.planks),
    P(bevelBox(0.64, 0.11, 0.13, 0.012), LOG, [0, 0.24, -0.66], I, ONE, TILE.planks),
    P(cyl(0.105, 0.105, 0.62, 9), ROPE, [0, 0.32, -0.08], [0, 0, HP], ONE, TILE.planks),
    P(bevelBox(0.72, 0.135, 0.135, 0.015), LOG, [0, 0.98, 0.19], I, ONE, TILE.planks),
    P(bevelBox(0.36, 0.165, 0.105, 0.02), LEATHER, [0, 0.98, 0.1], I, ONE, TILE.skin),
    ...[-0.37, 0.37].map(x => Q(cloth(box(0.024, 0.23, 0.78)), '#ffffff', [x, 0.42, -0.08], I, ONE, TILE.cloth)),
    ...flag([0.3, 1.0, 0.19], 0.6),
    ...fine(() => [
      P(cyl(0.055, 0.055, 0.56, 7).rotateZ(HP), WOOD, [0, 0.34, -0.56], I, ONE, TILE.planks),
      ...[-0.22, 0.22].map((x, i) => rod([x, 0.34, -0.56], [x, 0.5, -0.56 + (i ? 0.12 : -0.12)], 0.015, WOOD, TILE.planks, 0.013, 4)),
      P(new THREE.IcosahedronGeometry(0.09, 0), '#8d8a84', [0.55, 0.09, -0.4], I, ONE, TILE.masonry),
      P(new THREE.IcosahedronGeometry(0.09, 0), '#9d9a94', [0.66, 0.09, -0.24], I, ONE, TILE.masonry),
      P(new THREE.IcosahedronGeometry(0.08, 0), '#8d8a84', [0.6, 0.22, -0.32], I, ONE, TILE.masonry),
    ]),
  ],
  arm: () => [
    LO ? rod([0, 0, 0], [0, 0.04, -0.95], 0.05, WOOD) : P(tube([[0, 0, 0, 0.052], [0, 0.02, -0.45, 0.044], [0, 0.04, -0.95, 0.034]], 6, true), WOOD, I, I, ONE, TILE.planks),
    ...fine(() => [
      P(cyl(0.056, 0.056, 0.06, 6).rotateX(HP), IRON, [0, 0.005, -0.1]),
      rod([0, 0.04, -0.92], [-0.08, 0.13, -0.98], 0.008, ROPE, TILE.skin, 0.008, 3),
      rod([0, 0.04, -0.92], [0.08, 0.13, -0.98], 0.008, ROPE, TILE.skin, 0.008, 3),
    ]),
    P(LO ? box(0.24, 0.1, 0.24) : new THREE.SphereGeometry(0.14, 8, 4, 0, Math.PI * 2, HP, HP), LEATHER, [0, 0.14, -0.98], I, ONE, TILE.skin),
    P(new THREE.IcosahedronGeometry(0.1, 0), '#8d8a84', [0, 0.14, -0.98], I, ONE, TILE.masonry),
  ],
  // a Liburnian landing galley: round-bilged hull, triple-bladed bronze ram, swan aphlaston, outrigger oars and bow eyes
  boat: () => [
    ...hull([[-1.35, 0.13], [-1.1, 0.3], [-0.3, 0.4], [0.5, 0.37], [1.05, 0.2], [1.4, 0.03]], -0.12, 0.34, '#a8713f', { sheer: 0.26, floor: 0.13 }),
    ...strake(0.378, 0.25, 0.08, 1.38, 0.0),
    P(prism([[1.08, -0.07], [1.76, 0.0], [1.76, 0.07], [1.08, 0.17]], 0.11, 0.008), BRONZE),
    ...oars(6, -0.85, 0.7, 0.38, 0.26),
    ...aphlaston(0.48, -1.32, 0.95, '#a8713f'),
    ...flag([0.0, 0.3, -1.12], 1.0, 0.46),
    ...fine(() => [
      ...[-0.55, -0.1, 0.35].map(z => P(box(0.62, 0.028, 0.1), WOOD, [0, 0.21, z], I, ONE, TILE.planks)),
      ...[-1, 1].map(k => P(box(0.055, 0.05, 1.65), '#8c5b2e', [k * 0.4, 0.28, -0.08], I, ONE, TILE.planks)),
      P(box(0.16, 0.018, 0.42), BRONZE, [0, 0.035, 1.54]),
      ...[-1, 1].flatMap(k => [
        P(ball(0.06, 7, 5), '#fbf7ea', [k * 0.2, 0.33, 1.06], I, [0.42, 0.8, 1.25], TILE.skin),
        P(ball(0.028, 5, 4), DARK, [k * 0.225, 0.33, 1.08]),
      ]),
    ]),
  ],
  // a trireme: outrigger oar banks, triple-finned bronze embolon, boarding tower, dished shields and wind-bellied team sail
  warship: () => [
    ...hull([[-1.95, 0.14], [-1.6, 0.33], [-0.5, 0.42], [0.7, 0.4], [1.5, 0.2], [1.95, 0.03]], -0.12, 0.5, '#94602f', { sheer: 0.3, floor: 0.46 }),
    ...strake(0.408, 0.4, 0.1, 2.05, -0.05),
    P(prism([[1.58, -0.08], [2.52, 0.0], [2.52, 0.09], [1.58, 0.21]], 0.135, 0.01), BRONZE),
    ...oars(10, -1.4, 1.1, 0.41, 0.3, 0.6),
    ...oars(8, -1.2, 0.9, 0.385, 0.16, 0.42),
    ...aphlaston(0.72, -1.9, 1.25, '#94602f'),
    ...sail(0.0, 1.7, 1.18, 0.86, '#ffffff', true, 0.45),
    P(bevelBox(0.42, 0.5, 0.42, 0.02), LOG, [0, 0.72, 1.0], I, ONE, TILE.planks),
    P(bevelBox(0.5, 0.065, 0.5, 0.01), WOOD, [0, 0.98, 1.0], I, ONE, TILE.planks),
    ...fine(() => [
      P(box(0.22, 0.02, 0.56), BRONZE, [0, 0.04, 2.2]),
      P(prism([[1.62, 0.28], [2.05, 0.33], [2.05, 0.38], [1.62, 0.4]], 0.09, 0), BRONZE),
      ...[-1, 1].map(k => P(bevelBox(0.065, 0.075, 2.55, 0.01), '#7d4f24', [k * 0.43, 0.33, -0.12], I, ONE, TILE.planks)),
      ...[-1, 1].flatMap(k => [-1.1, -0.75, -0.4, 0.35, 0.7].map((z, i) => Q(cloth(lathe([[0.105, 0], [0.06, 0.024], [0.001, 0.032]], 8).rotateZ(-k * HP)), i % 2 ? '#c4c4c4' : '#ffffff', [k * 0.425, 0.61, z], I, ONE, TILE.cloth))),
      ...[-1, 1].flatMap(k => [
        P(ball(0.07, 7, 5), '#fbf7ea', [k * 0.19, 0.42, 1.58], I, [0.4, 0.8, 1.25], TILE.skin),
        P(ball(0.032, 5, 4), DARK, [k * 0.215, 0.42, 1.6]),
      ]),
      rod([0, 2.08, 0.0], [0, 0.62, 1.78], 0.006, ROPE, TILE.skin, 0.006, 3),
      rod([0, 2.08, 0.0], [0, 0.68, -1.72], 0.006, ROPE, TILE.skin, 0.006, 3),
    ]),
  ],
  fort: () => templeFort(),
};
/** battered stone or mudbrick curtain walls with cornice and merlons (square or Assyrian crow-steps) */
function walls(c, c2, h, o = {}) {
  const out = [], hw = 0.42, tile = o.tile ?? TILE.masonry;
  if (!LO) out.push(P(loft([
    [[-0.5, 0, -0.5], [0.5, 0, -0.5], [0.5, 0, 0.5], [-0.5, 0, 0.5]],
    [[-0.46, 0.055, -0.46], [0.46, 0.055, -0.46], [0.46, 0.055, 0.46], [-0.46, 0.055, 0.46]],
  ], { closed: true, cap: true }), c2, I, I, ONE, tile));
  for (const [x, z, ry] of [[0, hw, 0], [0, -hw, 0], [hw, 0, HP], [-hw, 0, HP]]) {
    out.push(LO
      ? P(box(0.84, h, 0.1), c, [x, h / 2, z], [0, ry, 0], ONE, tile)
      : P(loft([
        [[-0.41, 0.04, -0.065], [0.41, 0.04, -0.065], [0.41, 0.04, 0.065], [-0.41, 0.04, 0.065]],
        [[-0.41, h, -0.048], [0.41, h, -0.048], [0.41, h, 0.048], [-0.41, h, 0.048]],
      ], { closed: true, cap: true }), c, [x, 0, z], [0, ry, 0], ONE, tile));
    if (!LO) {
      out.push(P(box(0.82, 0.022, 0.112), c2, [x, h + 0.008, z], [0, ry, 0], ONE, tile));
      for (let i = -3; i <= 3; i++) {
        out.push(P(o.step ? prism([[-0.036, 0], [0.036, 0], [0.022, 0.045], [0, 0.088], [-0.022, 0.045]], 0.096, 0) : box(0.062, 0.062, 0.102), c2,
          [x + (ry ? 0 : i * 0.105), h + (o.step ? 0.016 : 0.046), z + (ry ? i * 0.105 : 0)], [0, o.step ? ry + HP : ry, 0], ONE, tile));
      }
    }
  }
  return out;
}
const standard = (z = -0.05) => [
  P(cyl(0.013, 0.019, 0.8, 5), WOOD, [0, 1.3, z], I, ONE, TILE.planks),
  P(ball(0.035, 6, 4), GOLD, [0, 1.71, z]),
  Q(bannerGeo(0.46, 0.28, 0.048, LO ? 2 : 4), '#ffffff', [0.016, 1.5, z], I, ONE, TILE.cloth),
];
/** a classical walled acropolis: battered ashlar towers with hipped tile roofs around a peripteral marble temple */
function templeFort() {
  const M = '#f3ece0', out = walls('#e2d3b2', '#cfc09c', 0.28);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x * 0.42, cz = z * 0.42;
    out.push(
      LO ? P(box(0.24, 0.46, 0.24), '#e2d3b2', [cx, 0.23, cz], I, ONE, TILE.masonry)
        : P(loft([
          [[-0.135, 0, -0.135], [0.135, 0, -0.135], [0.135, 0, 0.135], [-0.135, 0, 0.135]],
          [[-0.112, 0.46, -0.112], [0.112, 0.46, -0.112], [0.112, 0.46, 0.112], [-0.112, 0.46, 0.112]],
        ], { closed: true, cap: true }), '#e2d3b2', [cx, 0, cz], I, ONE, TILE.masonry),
      ...(LO ? [] : [P(box(0.25, 0.03, 0.25), '#cfc09c', [cx, 0.47, cz], I, ONE, TILE.masonry)]),
      Q(LO ? cone(0.21, 0.16, 4) : loft([
        [[-0.145, 0.48, -0.145], [0.145, 0.48, -0.145], [0.145, 0.48, 0.145], [-0.145, 0.48, 0.145]],
        [[-0.015, 0.63, -0.015], [0.015, 0.63, -0.015], [0.015, 0.63, 0.015], [-0.015, 0.63, 0.015]],
      ], { closed: true, cap: true }), '#ffffff', LO ? [cx, 0.54, cz] : [cx, 0, cz], LO ? [0, Math.PI / 4, 0] : I, ONE, TILE.roof),
    );
  }
  out.push(
    P(box(0.14, 0.2, 0.13), DARK, [0, 0.1, 0.425]),
    ...(LO ? [] : [P(cyl(0.07, 0.07, 0.13, 8), DARK, [0, 0.2, 0.425], [HP, 0, 0]), P(bevelBox(0.24, 0.34, 0.14, 0.012), '#d8c8a4', [0, 0.17, 0.425], I, ONE, TILE.masonry)]),
    P(bevelBox(0.54, 0.24, 0.64, 0.015), '#d8c8a4', [0, 0.12, -0.05], I, ONE, TILE.masonry),
    P(bevelBox(0.48, 0.11, 0.58, 0.012), '#e8dec6', [0, 0.295, -0.05], I, ONE, TILE.masonry),
    P(box(0.3, 0.3, 0.38), M, [0, 0.5, -0.06], I, ONE, TILE.masonry),
    P(bevelBox(0.48, 0.055, 0.58, 0.008), M, [0, 0.675, -0.05], I, ONE, TILE.skin),
  );
  for (const x of [-0.19, -0.065, 0.065, 0.19]) for (const z of LO ? [0.2] : [0.2, -0.3]) {
    out.push(P(cyl(0.022, 0.03, 0.3, 7), '#fbf7ee', [x, 0.5, z], I, ONE, TILE.skin));
    if (!LO) out.push(P(box(0.062, 0.022, 0.062), M, [x, 0.645, z], I, ONE, TILE.skin));
  }
  if (!LO) for (const x of [-0.19, 0.19]) for (const z of [0.03, -0.14]) {
    out.push(P(cyl(0.022, 0.03, 0.3, 7), '#fbf7ee', [x, 0.5, z], I, ONE, TILE.skin), P(box(0.062, 0.022, 0.062), M, [x, 0.645, z], I, ONE, TILE.skin));
  }
  out.push(
    ...(LO ? [] : [
      P(prism([[-0.24, 0.7], [0.24, 0.7], [0, 0.835]], 0.57, 0), M, [0, 0, -0.05], [0, HP, 0], ONE, TILE.skin),
      P(box(0.08, 0.19, 0.015), DARK, [0, 0.445, 0.132]),
    ]),
    Q(prism([[-0.275, 0.695], [0.275, 0.695], [0, 0.865]], 0.64, 0.008), '#ffffff', [0, 0, -0.05], [0, HP, 0], ONE, TILE.roof),
    ...standard(),
  );
  return out;
}
/** an eagle, soaring on cambered feathered wings with splayed primaries and a fanned tail (banner in the owner's colour) */
function eagle() {
  const foil = (x, y, zf, zb, t, camber = 0.018) => [[x, y, zf], [x, y + t + camber, (zf + zb) * 0.54], [x, y - camber * 0.3, zb], [x, y - t * 0.45 + camber * 0.4, (zf + zb) * 0.56]];
  if (LO) {
    return [
      P(box(0.16, 0.14, 0.6), '#5a3d24', I, I, ONE, TILE.skin),
      P(ball(0.085), '#f4ead2', [0, 0.04, 0.34], I, ONE, TILE.skin),
      P(cone(0.035, 0.12, 4), GOLD, [0, 0.02, 0.45], [HP + 0.3, 0, 0]),
      ...[-1, 1].map(k => P(loft([foil(k * 0.07, 0.02, 0.18, -0.2, 0.03), foil(k * 0.46, 0.08, 0.21, -0.18, 0.022), foil(k * 0.92, 0.13, 0.08, -0.22, 0.01)], { closed: true, cap: true }), '#563920', I, I, ONE, TILE.skin)),
      P(loft([[[-0.07, 0.01, -0.26], [0.07, 0.01, -0.26], [0.07, -0.01, -0.26], [-0.07, -0.01, -0.26]], [[-0.18, -0.01, -0.64], [0.18, -0.01, -0.64], [0.18, -0.025, -0.64], [-0.18, -0.025, -0.64]]], { closed: true, cap: true }), '#f0e4c8', I, I, ONE, TILE.skin),
      Q(bannerGeo(0.6, 0.1, 0.04, 2), '#ffffff', [0, -0.09, -0.2], [0, HP, -0.12], ONE, TILE.cloth),
    ];
  }
  const feathers = k => {
    const pos = [], uv = [];
    const blade = (a, b, c) => {
      pos.push(...a, ...b, ...c, a[0], a[1] - 0.004, a[2], c[0], c[1] - 0.004, c[2], b[0], b[1] - 0.004, b[2]);
      uv.push(0.2, 0.2, 0.8, 0.2, 0.5, 0.9, 0.2, 0.2, 0.5, 0.9, 0.8, 0.2);
    };
    [
      [[k * 0.83, 0.125, 0.06], [k * 0.85, 0.122, -0.01], [k * 1.01, 0.145, 0.04]],
      [[k * 0.85, 0.122, 0.0], [k * 0.86, 0.118, -0.07], [k * 1.03, 0.14, -0.05]],
      [[k * 0.84, 0.118, -0.06], [k * 0.83, 0.112, -0.13], [k * 0.99, 0.13, -0.14]],
      [[k * 0.81, 0.112, -0.12], [k * 0.77, 0.105, -0.18], [k * 0.92, 0.118, -0.22]],
    ].forEach(([a, b, c]) => blade(k > 0 ? b : a, k > 0 ? a : b, c));
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  };
  return [
    P(lathe([[0.001, -0.32], [0.052, -0.26], [0.096, -0.08], [0.112, 0.08], [0.104, 0.2], [0.078, 0.28], [0.045, 0.32], [0.001, 0.33]], 8).rotateX(HP), '#5a3d24', I, I, [1, 0.86, 1], TILE.skin),
    P(lathe([[0.08, 0.2], [0.084, 0.26], [0.068, 0.32]], 8).rotateX(HP), '#efe4ca', [0, 0.01, 0], I, [0.98, 0.88, 1], TILE.skin),
    P(ball(0.078, 7, 5), '#f6ecd4', [0, 0.038, 0.35], I, [0.9, 0.94, 1.15], TILE.skin),
    P(tube([[0, 0.036, 0.42, 0.03, 0.032], [0, 0.025, 0.475, 0.019, 0.022], [0, -0.016, 0.51, 0.003, 0.003]], 4), GOLD),
    P(box(0.014, 0.014, 0.02), DARK, [-0.054, 0.05, 0.39]), P(box(0.014, 0.014, 0.02), DARK, [0.054, 0.05, 0.39]),
    ...[-1, 1].flatMap(k => [
      P(loft([
        foil(k * 0.08, 0.02, 0.18, -0.21, 0.036, 0.016),
        foil(k * 0.34, 0.07, 0.22, -0.18, 0.028, 0.024),
        foil(k * 0.62, 0.115, 0.16, -0.18, 0.019, 0.02),
        foil(k * 0.84, 0.125, 0.07, -0.18, 0.011, 0.012),
      ], { closed: true, cap: true }), '#3d2817', I, I, ONE, TILE.skin),
      P(loft([
        foil(k * 0.08, 0.032, 0.18, -0.1, 0.026, 0.014),
        foil(k * 0.35, 0.08, 0.22, -0.05, 0.02, 0.018),
        foil(k * 0.64, 0.122, 0.15, -0.04, 0.012, 0.012),
      ], { closed: true, cap: true }), '#734e2e', I, I, ONE, TILE.skin),
      P(feathers(k), '#2e1d10', I, I, ONE, TILE.skin),
      P(tube([[k * 0.048, -0.06, -0.14, 0.022], [k * 0.052, -0.085, -0.22, 0.014], [k * 0.045, -0.095, -0.27, 0.006]], 4), GOLD),
    ]),
    P(loft([
      [[-0.065, 0.012, -0.26], [0.065, 0.012, -0.26], [0.065, -0.012, -0.26], [-0.065, -0.012, -0.26]],
      [[-0.14, 0.004, -0.46], [0.14, 0.004, -0.46], [0.14, -0.014, -0.46], [-0.14, -0.014, -0.46]],
      [[-0.21, -0.012, -0.66], [0.21, -0.012, -0.66], [0.21, -0.024, -0.66], [-0.21, -0.024, -0.66]],
    ], { closed: true, cap: true }), '#f3e8ce', I, I, ONE, TILE.skin),
    Q(bannerGeo(0.62, 0.105, 0.048, 4, 0.04), '#ffffff', [0, -0.085, -0.22], [0, HP, -0.1], ONE, TILE.cloth),
  ];
}
MITTELMEER.bomber = eagle;

// === mesopotamia ===
// conical bronze helmets, fringed robes with diagonal gold shawls, curled tiered beards and Nineveh relief engines
const BEARD = '#261d18', ROBE = { hem: 0.17, flare: 0.175, skin: TAN, leg: TAN, beard: BEARD, belt: GOLD };
const pointed = (c, compact = false) => [
  P(lathe([[0.105, 0.87], [0.108, 0.915], [0.084, 0.99], [0.036, 1.08], [0.014, 1.135], [0.001, 1.155]], compact ? 7 : 9), c, I, I, [0.95, 1, 1.03]),
  P(cyl(0.11, 0.112, 0.026, compact ? 7 : 9), '#a9772f', [0, 0.884, 0], I, [0.95, 1, 1.03]),
  ...(LO || compact ? [] : [-1, 1].map(k => P(box(0.018, 0.075, 0.055), c, [k * 0.092, 0.84, 0.01]))),
];
const assyrianHair = (compact = false) => [
  P(dome(0.098, compact ? 7 : 9), BEARD, [0, 0.885, -0.006], I, [0.96, 1.04, 1.05], TILE.skin),
  P(cyl(0.103, 0.103, 0.028, compact ? 7 : 9), GOLD, [0, 0.902, 0], I, [0.96, 1, 1.05]),
  P(tube([[0, 0.87, -0.065, 0.078, 0.035], [0, 0.8, -0.085, 0.086, 0.042], [0, 0.745, -0.08, 0.072, 0.03]], compact ? 5 : 6), BEARD, I, I, ONE, TILE.skin),
];
const fringe = () => fine(() => [
  P(cyl(0.174, 0.178, 0.036, 10), GOLD, [0, 0.185, 0], I, [1, 1, 0.77], TILE.cloth),
  P(tube([[-0.135, 0.71, 0.095, 0.02], [0, 0.58, 0.125, 0.022], [0.135, 0.45, 0.11, 0.02]], 4), GOLD),
]);
const horses = () => [
  ...put(horse(BAY, false, true), [-0.24, 0, 0.72]),
  ...put(horse('#4f3424', false, true), [0.24, 0, 0.72]),
  ...[-0.24, 0.24].flatMap(x => [
    Q(cloth(bevelBox(0.35, 0.095, 0.18, 0.015)), '#ffffff', [x, 0.77, 0.92], I, ONE, TILE.cloth),
    ...fine(() => [Q(cloth(cone(0.048, 0.19, 5)), '#ffffff', [x, 1.24, 1.24], [-0.15, 0, 0], ONE, TILE.cloth)]),
  ]),
];
const MESOPOTAMIEN = {
  soldier: () => LO ? [
    ...plain(BRONZE, TAN, GOLD, 0.2), P(cone(0.1, 0.2, 4), BRONZE, [0, 1.08, 0]),
    P(new THREE.CylinderGeometry(0.25, 0.25, 0.04, 7).rotateX(HP), BRONZE, [-0.14, 0.52, 0.26]),
    P(box(0.03, 0.03, 1.1), WOOD, [0.22, 0.62, 0.35], [-0.35, 0, 0]),
  ] : [
    ...man({ ...ROBE, chest: '#a87c42', right: [[0.25, 0.52, 0.0], [0.23, 0.55, 0.19]], left: [[-0.23, 0.5, 0.06], [-0.13, 0.52, 0.19]] }),
    ...pointed(BRONZE),
    ...fringe(),
    ...roundShield([-0.15, 0.52, 0.27], 0.25, -0.15),
    ...spear([0.24, 0.42, -0.34], [0.22, 0.72, 0.92]),
    rod([-0.155, 0.48, 0.04], [-0.185, 0.24, -0.14], 0.02, '#6b281e', TILE.skin, 0.013, 5),
    P(ball(0.022, 5, 4), GOLD, [-0.148, 0.51, 0.07]),
  ],
  soldier2: () => LO ? [...plain(BEARD, TAN, GOLD, 0.2), ...plainBow()] : [
    ...man({ ...ROBE, stride: 0.07, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
    ...assyrianHair(),
    ...fringe(),
    ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.44),
    ...quiver('#e8e8e8'),
  ],
  rider: () => [
    ...horse('#5d3d28'),
    ...fine(() => [P(cyl(0.18, 0.18, 0.035, 8), GOLD, [0, 0.65, 0.29], [0.4, 0, 0])]),
    ...seated(pointed(BRONZE), { beard: BEARD, skin: TAN, leg: TAN, belt: GOLD, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
    ...put([...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.36), ...quiver('#e8e8e8')], [0, 0.45, -0.06]),
  ],
  // an Assyrian war chariot: two sculpted draft horses, curved D-front cab with rosette boss & side quiver, archer and driver
  gun: () => [
    ...horses(),
    LO ? rod([0, 0.45, -0.2], [0, 0.8, 1.05], 0.03, WOOD)
      : P(tube([[0, 0.39, -0.2, 0.032], [0, 0.52, 0.42, 0.028], [0, 0.82, 1.05, 0.024]], 5), WOOD, I, I, ONE, TILE.planks),
    LO ? rod([-0.34, 0.86, 1.02], [0.34, 0.86, 1.02], 0.025, WOOD)
      : P(tube([[-0.36, 0.84, 1.02, 0.022], [-0.18, 0.89, 1.03, 0.025], [0, 0.84, 1.04, 0.028], [0.18, 0.89, 1.03, 0.025], [0.36, 0.84, 1.02, 0.022]], 5), WOOD, I, I, ONE, TILE.planks),
    ...wheel(-0.42, 0.28, -0.35), ...wheel(0.42, 0.28, -0.35),
    rod([-0.44, 0.305, -0.35], [0.44, 0.305, -0.35], 0.03, IRON),
    P(box(0.66, 0.055, 0.62), WOOD, [0, 0.4, -0.36], I, ONE, TILE.planks),
    ...(LO ? [
      Q(cloth(box(0.66, 0.36, 0.04)), '#ffffff', [0, 0.6, -0.06], I, ONE, TILE.cloth),
      Q(cloth(box(0.04, 0.32, 0.5)), '#e0e0e0', [-0.33, 0.58, -0.3], I, ONE, TILE.cloth),
      Q(cloth(box(0.04, 0.32, 0.5)), '#e0e0e0', [0.33, 0.58, -0.3], I, ONE, TILE.cloth),
      ...put(plain(BEARD, TAN).slice(1), [0.14, 0.3, -0.36]),
      ...put(plain(BRONZE, TAN).slice(1), [-0.15, 0.3, -0.34]),
    ] : [
      Q(curvedPlate(0.68, 0.38, 0.1, 0.035, 5, [0.64, 0.95]), '#ffffff', [0, 0.6, -0.05], I, ONE, TILE.cloth),
      ...[-1, 1].map(k => Q(cloth(bevelBox(0.04, 0.34, 0.54, 0.01)), '#e2e2e2', [k * 0.325, 0.59, -0.33], I, ONE, TILE.cloth)),
      P(curvedPlate(0.7, 0.035, 0.1, 0.048, 5), GOLD, [0, 0.795, -0.05]),
      P(lathe([[0.09, 0], [0.045, 0.025], [0.001, 0.038]], 8).rotateX(HP), GOLD, [0, 0.61, -0.01]),
      P(cyl(0.038, 0.03, 0.34, 6), BRONZE, [0.36, 0.62, -0.26], [0.45, 0, 0]),
      P(lathe([[0.11, 0], [0.06, 0.02], [0.001, 0.03]], 8).rotateX(-HP), BRONZE, [0.16, 0.62, -0.62]),
      ...put([
        ...man({ ...ROBE, legs: false, compact: true, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
        ...assyrianHair(true), ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.38),
      ], [0.14, 0.3, -0.36], 0, 0.94),
      ...put([
        ...man({ ...ROBE, legs: false, compact: true, chest: '#a87c42', right: [[0.22, 0.55, 0.12], [0.12, 0.55, 0.3]], left: [[-0.22, 0.55, 0.12], [-0.1, 0.55, 0.3]] }),
        ...pointed(BRONZE, true),
      ], [-0.15, 0.3, -0.34], 0, 0.94),
      rod([-0.24, 0.82, 0.04], [-0.24, 0.96, 1.38], 0.007, LEATHER, TILE.skin, 0.007, 3),
      rod([-0.04, 0.82, 0.04], [0.24, 0.96, 1.38], 0.007, LEATHER, TILE.skin, 0.007, 3),
    ]),
  ],
  // an Assyrian battering ram: six iron-tyred wheels, arched rawhide canopy, battered observation dome and iron-headed beam
  tank: () => [
    ...[-0.5, 0.02, 0.52].flatMap(z => [...disc(-0.4, 0.17, z, '#86592f'), ...disc(0.4, 0.17, z, '#86592f')]),
    P(bevelBox(0.72, 0.46, 1.42, 0.02), '#b98a55', [0, 0.44, 0], I, ONE, TILE.planks),
    Q(LO ? cloth(prism([[-0.4, 0.67], [0.4, 0.67], [0.22, 0.95], [-0.22, 0.95]], 1.3, 0))
      : loft([
        [[-0.41, 0.66, -0.7], [-0.34, 0.82, -0.7], [0, 0.96, -0.7], [0.34, 0.82, -0.7], [0.41, 0.66, -0.7]],
        [[-0.41, 0.66, 0.44], [-0.34, 0.82, 0.44], [0, 0.96, 0.44], [0.34, 0.82, 0.44], [0.41, 0.66, 0.44]],
      ], { closed: true, cap: true, uvV: [0.64, 0.95] }), '#ffffff', LO ? [0, 0, -0.06] : I, LO ? [0, HP, 0] : I, ONE, TILE.cloth),
    Q(cloth(box(0.76, 0.18, 1.14)), '#dcdcdc', [0, 0.55, -0.1], I, ONE, TILE.cloth),
    P(LO ? box(0.66, 0.85, 0.36) : cyl(0.32, 0.36, 0.84, 10), '#a87848', [0, 0.65, 0.54], I, [1, 1, 0.88], TILE.planks),
    P(dome(0.325, 10), BRONZE, [0, 1.06, 0.54], I, [1, 1.05, 0.88]),
    P(box(0.13, 0.13, 0.03), DARK, [0, 0.9, 0.815]),
    ...fine(() => [
      P(cyl(0.335, 0.335, 0.045, 10), GOLD, [0, 1.05, 0.54], I, [1, 1, 0.89]),
      ...[-0.18, 0.18].map(x => P(box(0.05, 0.14, 0.03), DARK, [x, 0.9, 0.775], [0, x * 0.8, 0])),
      ...[-0.42, 0, 0.34].map(z => P(box(0.78, 0.03, 0.035), LOG, [0, 0.66, z], I, ONE, TILE.planks)),
    ]),
    rod([0, 0.5, 0.18], [0, 0.56, 1.44], 0.064, WOOD, TILE.planks, 0.058, 7),
    P(bar([0, 0.56, 1.38], [0, 0.575, 1.68], 0.105, 0.045, 6), IRON),
    ...flag([0.24, 0.94, -0.52], 0.75),
  ],
  // an Assyrian four-storey siege tower: battered timber storeys, rawhide fire-shields with bronze bosses, top archers
  engine: () => [
    ...[-0.36, 0.36].flatMap(z => [...disc(-0.46, 0.19, z, '#86592f'), ...disc(0.46, 0.19, z, '#86592f')]),
    ...[
      [0.2, 0.9, 0.43, 0.4, '#b98a55'],
      [0.9, 1.6, 0.39, 0.365, '#ab7c49'],
      [1.6, 2.24, 0.355, 0.33, '#b98a55'],
    ].map(([y0, y1, w0, w1, c]) => LO
      ? P(box(w0 * 2, y1 - y0, w0 * 2), c, [0, (y0 + y1) / 2, 0], I, ONE, TILE.planks)
      : P(loft([
        [[-w0, y0, -w0], [w0, y0, -w0], [w0, y0, w0], [-w0, y0, w0]],
        [[-w1, y1, -w1], [w1, y1, -w1], [w1, y1, w1], [-w1, y1, w1]],
      ], { closed: true, cap: true }), c, I, I, ONE, TILE.planks)),
    ...[0.9, 1.6, 2.24].map((y, i) => P(bevelBox(0.92 - i * 0.08, 0.055, 0.92 - i * 0.08, 0.01), WOOD, [0, y, 0], I, ONE, TILE.planks)),
    Q(cloth(box(0.62, 0.56, 0.03)), '#ffffff', [0, 0.56, 0.43], I, ONE, TILE.cloth),
    Q(cloth(box(0.54, 0.52, 0.03)), '#dedede', [0, 1.26, 0.39], I, ONE, TILE.cloth),
    P(box(0.38, 0.48, 0.04), LOG, [0, 1.92, 0.35], I, ONE, TILE.planks),
    ...fine(() => [
      ...[-0.17, 0.17].flatMap(x => [0.56, 1.26].map(y => P(cyl(0.06, 0.06, 0.025, 7).rotateX(HP), BRONZE, [x, y, y < 1 ? 0.445 : 0.405]))),
      ...[-1, 1].flatMap(k => [
        P(box(0.02, 0.14, 0.09), DARK, [k * 0.38, 1.3, 0.12]),
        P(box(0.02, 0.14, 0.09), DARK, [k * 0.345, 1.95, 0]),
        rod([k * 0.43, 0.25, -0.4], [k * 0.38, 1.55, 0.36], 0.022, LOG),
      ]),
      ...[-0.22, 0, 0.22].flatMap(o => [
        P(box(0.11, 0.09, 0.055), '#96683c', [o, 2.48, 0.335], I, ONE, TILE.planks),
        P(box(0.11, 0.09, 0.055), '#96683c', [o, 2.48, -0.335], I, ONE, TILE.planks),
      ]),
    ]),
    ...[[0, 0.335, 0.69, 0.055], [0, -0.335, 0.69, 0.055], [0.335, 0, 0.055, 0.69], [-0.335, 0, 0.055, 0.69]].map(([x, z, w, d]) => P(box(w, 0.2, d), '#a87848', [x, 2.34, z], I, ONE, TILE.planks)),
    ...(LO ? [Q(cloth(box(0.5, 0.3, 0.24)), '#ffffff', [0, 2.5, 0], I, ONE, TILE.cloth)] : [
      ...put([
        ...man({ ...ROBE, legs: false, compact: true, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
        ...assyrianHair(true), ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.38),
      ], [-0.14, 2.02, 0], 0, 0.85),
      ...put([
        ...man({ ...ROBE, legs: false, compact: true, right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]] }),
        ...pointed(BRONZE, true), ...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.38),
      ], [0.16, 2.02, -0.12], 0.15, 0.85),
    ]),
    ...flag([0.3, 2.32, -0.3], 0.95, 0.42),
  ],
  // a Phoenician hippos river boat: high sheer, sculpted horse-head bow figurehead, curved lotus sternpost and oars
  boat: () => [
    ...hull([[-1.2, 0.08], [-0.9, 0.28], [-0.2, 0.4], [0.4, 0.37], [0.95, 0.2], [1.25, 0.05]], -0.1, 0.3, '#b07c44', { sheer: 0.42, floor: 0.12 }),
    ...strake(0.368, 0.2, 0.09, 1.12, 0.0),
    ...oars(4, -0.6, 0.55, 0.36, 0.25, 0.5),
    ...(LO ? [
      rod([0, 0.5, 1.15], [0, 1.0, 1.38], 0.08, '#b07c44', TILE.planks, 0.055, 6),
      rod([0, 1.0, 1.34], [0, 0.88, 1.62], 0.06, '#b07c44', TILE.planks, 0.035, 6),
      rod([0, 0.5, -1.1], [0, 1.0, -1.36], 0.07, '#b07c44', TILE.planks, 0.05, 6),
    ] : [
      P(tube([[0, 0.42, 1.12, 0.085], [0, 0.78, 1.3, 0.068], [0, 1.04, 1.38, 0.055], [0, 0.98, 1.52, 0.044], [0, 0.87, 1.65, 0.026]], 7, true), '#b07c44', I, I, ONE, TILE.planks),
      ...[-1, 1].map(k => P(cone(0.02, 0.075, 4), '#946636', [k * 0.034, 1.11, 1.36], [-0.2, 0, -k * 0.2], ONE, TILE.planks)),
      Q(cloth(tube([[0, 1.07, 1.33, 0.016, 0.038], [0, 0.85, 1.23, 0.018, 0.044], [0, 0.64, 1.14, 0.014, 0.03]], 4)), '#ffffff', I, I, ONE, TILE.cloth),
      P(tube([[0, 0.42, -1.08, 0.075], [0, 0.78, -1.3, 0.055], [0, 1.05, -1.38, 0.042]], 6), '#b07c44', I, I, ONE, TILE.planks),
      ...[-0.65, -0.22, 0.22, 0.62].map(z => P(box(0.58, 0.028, 0.09), WOOD, [0, 0.19, z], I, ONE, TILE.planks)),
    ]),
    P(ball(0.072, 6, 5), GOLD, [0, 1.06, -1.39]),
    ...flag([0, 0.2, -0.78], 1.15, 0.4),
  ],
  // a relief bireme: conical bronze ram, two banks of oars, elevated fighting deck with dished shields and square team sail
  warship: () => [
    ...hull([[-1.6, 0.14], [-1.2, 0.34], [-0.3, 0.42], [0.7, 0.38], [1.3, 0.2], [1.6, 0.05]], -0.12, 0.42, '#9a6836', { sheer: 0.36, floor: 0.36 }),
    P(bar([0, 0.02, 1.32], [0, 0.06, 2.28], 0.135, 0.014, 7), BRONZE),
    ...oars(8, -1.1, 0.95, 0.4, 0.28, 0.58),
    ...oars(7, -1.0, 0.85, 0.38, 0.14, 0.4),
    ...aphlaston(0.68, -1.5, 1.15, '#9a6836'),
    P(bevelBox(0.72, 0.045, 1.92, 0.01), WOOD, [0, 0.66, -0.1], I, ONE, TILE.planks),
    ...[-1, 1].flatMap(k => [-0.95, -0.4, 0.15, 0.75].slice(0, LO ? 3 : 4).map(z => rod([k * 0.33, 0.36, z], [k * 0.33, 0.66, z], 0.022, LOG))),
    ...[-1, 1].flatMap(k => (LO ? [-0.6, 0.4] : [-0.85, -0.5, -0.15, 0.2, 0.55]).map((z, i) => LO
      ? Q(new THREE.CylinderGeometry(0.15, 0.15, 0.035, 6).rotateZ(HP), i % 2 ? '#b8b8b8' : '#ffffff', [k * 0.38, 0.78, z])
      : Q(cloth(lathe([[0.15, 0], [0.09, 0.028], [0.001, 0.042]], 9).rotateZ(-k * HP)), i % 2 ? '#c2c2c2' : '#ffffff', [k * 0.38, 0.78, z], I, ONE, TILE.cloth))),
    ...sail(-0.1, 1.5, 1.02, 0.72, '#ffffff', true, 0.66),
    ...fine(() => [
      P(cyl(0.145, 0.135, 0.09, 7).rotateX(HP), GOLD, [0, 0.03, 1.44]),
      rod([0, 2.08, -0.1], [0, 0.68, 1.38], 0.006, ROPE, TILE.skin, 0.006, 3),
    ]),
  ],
  fort: () => ziggurat(),
  bomber: eagle,
};
/** a mudbrick citadel: crow-step battlements, glazed blue Ishtar gate, four-tiered battered ziggurat with triple stair */
function ziggurat() {
  const out = walls(BRICK, BRICK2, 0.3, { step: true }), BLUE = '#2d689c';
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x * 0.42, cz = z * 0.42;
    out.push(
      LO ? P(box(0.25, 0.5, 0.25), BRICK, [cx, 0.25, cz], I, ONE, TILE.masonry)
        : P(loft([
          [[-0.14, 0, -0.14], [0.14, 0, -0.14], [0.14, 0, 0.14], [-0.14, 0, 0.14]],
          [[-0.118, 0.5, -0.118], [0.118, 0.5, -0.118], [0.118, 0.5, 0.118], [-0.118, 0.5, 0.118]],
        ], { closed: true, cap: true }), BRICK, [cx, 0, cz], I, ONE, TILE.masonry),
      Q(box(0.27, 0.068, 0.27), '#ffffff', [cx, 0.525, cz], I, ONE, TILE.masonry),
    );
    if (!LO) for (const [a, b] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      out.push(P(box(0.065, 0.075, 0.065), BRICK2, [cx + a * 0.1, 0.59, cz + b * 0.1], I, ONE, TILE.masonry));
    }
  }
  // glazed Lapis-Lazuli Ishtar gatehouse with arched portal and golden relief frieze
  out.push(
    P(bevelBox(0.32, 0.43, 0.15, 0.012), BLUE, [0, 0.215, 0.435], I, ONE, TILE.masonry),
    P(box(0.125, 0.2, 0.165), DARK, [0, 0.1, 0.44]),
    ...(LO ? [] : [
      P(cyl(0.062, 0.062, 0.165, 8), DARK, [0, 0.2, 0.44], [HP, 0, 0]),
      ...[-0.12, 0.12].map(x => P(box(0.07, 0.47, 0.17), BLUE, [x, 0.235, 0.44], I, ONE, TILE.masonry)),
      P(box(0.34, 0.036, 0.175), GOLD, [0, 0.43, 0.44]),
    ]),
  );
  // four-tiered battered ziggurat with high shrine and triple ceremonial staircase
  const tier = (y0, y1, w0, d0, w1, d1, c, team = false) => (team ? Q : P)(LO
    ? box(w0 * 2, y1 - y0, d0 * 2)
    : loft([
      [[-w0, y0, -d0], [w0, y0, -d0], [w0, y0, d0], [-w0, y0, d0]],
      [[-w1, y1, -d1], [w1, y1, -d1], [w1, y1, d1], [-w1, y1, d1]],
    ], { closed: true, cap: true }), c, LO ? [0, (y0 + y1) / 2, -0.07] : [0, 0, -0.07], I, ONE, TILE.masonry);
  out.push(
    tier(0, 0.34, 0.3, 0.28, 0.265, 0.245, BRICK),
    tier(0.34, 0.57, 0.23, 0.215, 0.2, 0.185, BRICK2),
    tier(0.57, 0.76, 0.16, 0.15, 0.14, 0.13, BRICK),
    tier(0.76, 0.92, 0.105, 0.098, 0.098, 0.09, '#ffffff', true),
    P(prism([[-0.01, 0.57], [0.3, 0.0], [0.22, 0.0], [-0.03, 0.48]], 0.11, 0), BRICK2, [0, 0, 0.11], I, ONE, TILE.masonry),
    ...(LO ? [] : [
      ...[-1, 1].map(k => P(prism([[0, 0.35], [0.22, 0], [0.16, 0], [0, 0.28]], 0.075, 0), BRICK2, [k * 0.145, 0, 0.175], [0, -k * HP, 0], ONE, TILE.masonry)),
      P(box(0.055, 0.11, 0.015), DARK, [0, 0.815, 0.025]),
    ]),
    ...standard(-0.07),
  );
  return out;
}

// === north america ===
const COAT = { hem: 0.24, flare: 0.205, leg: '#e6ddc8', shoe: DARK, belt: '#f1eada' };
/** a sculpted three-cocked tricorne hat with upturned trefoil brim, gold lace, cockade and powdered hair queue */
function tricorne() {
  if (LO) return [P(box(0.27, 0.07, 0.25), '#25221f', [0, 0.95, 0], I, ONE, TILE.skin), P(dome(0.1), '#25221f', [0, 0.94, 0], I, ONE, TILE.skin)];
  const ring = (y, sc, lift) => Array.from({ length: 9 }, (_, j) => {
    const a = j / 9 * Math.PI * 2 + HP, tri = Math.cos(3 * (a - HP));
    const r = sc * (0.148 + 0.042 * tri), dy = lift * (0.55 - 0.45 * tri);
    return [Math.cos(a) * r, y + dy, Math.sin(a) * r * 1.04];
  });
  const lace = ring(0.952, 1.02, 0.048);
  return [
    P(cloth(loft([ring(0.918, 0.66, 0.005), ring(0.932, 0.96, 0.038), ring(0.955, 1.0, 0.052)], { closed: true, cap: true })), '#23201d', I, I, ONE, TILE.cloth),
    P(dome(0.094, 9), '#272420', [0, 0.922, 0], I, [0.95, 1.05, 1.02], TILE.cloth),
    P(tube([...lace, lace[0]].map(p => [...p, 0.0065]), 3), '#ebd99e'),
    P(cyl(0.022, 0.022, 0.012, 6), '#f6efe0', [-0.095, 0.96, 0.068], [HP * 0.8, 0, -0.55], ONE, TILE.skin),
    P(tube([[0, 0.85, -0.082, 0.022], [0, 0.77, -0.125, 0.016], [0, 0.69, -0.155, 0.01]], 4), '#ebe4d4', I, I, ONE, TILE.skin),
    P(box(0.048, 0.018, 0.014), DARK, [0, 0.81, -0.115]),
  ];
}
/** a flintlock musket or Pennsylvania long rifle from butt `a` to muzzle `b`, with lockplate and optional socket bayonet */
function musket(a, b, bay = true) {
  let dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2];
  const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
  const pt = s => [a[0] + dx * s, a[1] + dy * s, a[2] + dz * s];
  return [
    rod(a, pt(l * 0.26), 0.036, WOOD, TILE.planks, 0.02),
    rod(pt(l * 0.24), pt(l * 0.76), 0.021, WOOD, TILE.planks, 0.013, 5),
    rod(pt(l * 0.25), b, 0.012, '#5c6268', TILE.plate, 0.0105, 5),
    ...fine(() => [
      P(box(0.012, 0.032, 0.075), IRON, [...pt(l * 0.28)].map((v, i) => v + (i === 0 ? 0.015 : i === 1 ? 0.008 : 0))),
      P(bar(pt(l * 0.48), pt(l * 0.505), 0.015, 0.015, 5), GOLD),
      P(bar(pt(l * 0.72), pt(l * 0.745), 0.014, 0.014, 5), GOLD),
    ]),
    ...(bay ? [
      ...fine(() => [rod(pt(l - 0.02), [b[0] + 0.018, b[1] - 0.01, b[2] + 0.03], 0.007, '#cfd7de', TILE.plate, 0.006, 4)]),
      P(bar([b[0] + (LO ? 0 : 0.018), b[1] - (LO ? 0 : 0.01), b[2] + (LO ? 0 : 0.025)], [b[0] + dx * 0.22 + (LO ? 0 : 0.018), b[1] + dy * 0.22 - (LO ? 0 : 0.01), b[2] + dz * 0.22], 0.012, 0.0025, 3), '#e2e9ef'),
    ] : []),
  ];
}
const aimR = [[0.26, 0.57, 0.0], [0.1, 0.655, 0.14]], aimL = [[-0.17, 0.58, 0.16], [0.02, 0.66, 0.36]];
/** an 18th-century bronze field cannon on a stepped bracket carriage with iron-tyred wheels, quoin and dolphin handles */
const cannon = (l, r, s) => [
  ...wheel(-0.31 * s, 0.25 * s), ...wheel(0.31 * s, 0.25 * s),
  rod([-0.33 * s, 0.275 * s, 0], [0.33 * s, 0.275 * s, 0], 0.034, IRON),
  ...[-0.105, 0.105].map(x => Q(prism([[-0.76 * s, 0.03], [-0.6 * s, 0.03], [-0.22 * s, 0.2 * s], [0.22 * s, 0.3 * s], [0.19 * s, 0.43 * s], [-0.14 * s, 0.41 * s]], 0.062, 0.008), '#ffffff', [x * s, 0, 0], I, ONE, TILE.planks)),
  P(box(0.22 * s, 0.055, 0.11), IRON, [0, 0.07, -0.64 * s]),
  P(lathe([
    [0.001, -0.05], [0.036, -0.03], [0.022, 0], [r * 1.28, 0.04], [r * 1.32, 0.12],
    [r * 1.16, 0.2], [r * 1.04, l * 0.52], [r * 0.94, l * 0.74], [r * 0.84, l * 0.88],
    [r * 1.22, l * 0.95], [r * 1.16, l], [r * 0.58, l], [r * 0.58, l - 0.08], [0.001, l - 0.08],
  ], 12), BRONZE, [0, 0.42 * s, -0.36 * s], [HP - 0.07, 0, 0]),
  ...fine(() => [
    P(bevelBox(0.18 * s, 0.08, 0.18 * s, 0.01), WOOD, [0, 0.33 * s, -0.14 * s], I, ONE, TILE.planks),
    rod([-0.15 * s, 0.45 * s, 0.02], [0.15 * s, 0.45 * s, 0.02], 0.024, BRONZE, TILE.plate),
    ...[-0.105, 0.105].map(x => P(box(0.068, 0.024, 0.09), IRON, [x * s, 0.44 * s, 0.02])),
    P(new THREE.TorusGeometry(0.045 * s, 0.012, 4, 8), IRON, [0, 0.055, -0.76 * s], [HP, 0, 0]),
  ]),
];
const NORDAMERIKA = {
  // an 18th-century soldier of the line: buttoned gaiters, regimentals coat with lapels & turnbacks, crossbelts, tricorne, musket
  soldier: () => LO ? [
    ...plain('#25221f', SKIN, '#e6ddc8', 0.28), P(box(0.28, 0.05, 0.26), '#25221f', [0, 0.96, 0]), P(box(0.04, 0.04, 1.0), WOOD, [0.06, 0.67, 0.42]),
  ] : [
    ...man({ ...COAT, right: aimR, left: aimL }),
    ...[-0.082, 0.082].map((x, i) => P(cyl(0.046, 0.039, 0.15, 6), DARK, [x, 0.15, i ? 0.04 : -0.04], I, ONE, TILE.skin)),
    ...tricorne(),
    ...musket([0.1, 0.64, -0.02], [0.04, 0.69, 0.86]),
    // contrasting coat lapels, standing collar, turnback tails, buff crossbelts, giberne pouch and calfskin pack
    ...[-1, 1].map(k => P(box(0.048, 0.22, 0.018), '#f5efe0', [k * 0.042, 0.6, 0.126], [0, 0, -k * 0.12], ONE, TILE.skin)),
    P(cyl(0.064, 0.072, 0.03, 8), '#f5efe0', [0, 0.752, 0.002], I, [0.95, 1, 0.85], TILE.skin),
    ...[-1, 1].map(k => P(prism([[0, 0], [0.07, 0], [0.035, 0.18]], 0.018, 0), '#f5efe0', [k * 0.11, 0.245, -0.105], [0.18, HP, 0], ONE, TILE.skin)),
    P(bar([-0.135, 0.71, 0.095], [0.145, 0.42, 0.115], 0.018, 0.018, 4), '#f6f1e4'),
    P(bar([0.135, 0.71, 0.095], [-0.145, 0.42, 0.115], 0.018, 0.018, 4), '#f6f1e4'),
    P(box(0.034, 0.038, 0.016), GOLD, [0, 0.575, 0.134]),
    P(bevelBox(0.12, 0.095, 0.058, 0.014), DARK, [0.145, 0.4, -0.095], [0, -0.25, 0], ONE, TILE.skin),
    P(bevelBox(0.21, 0.19, 0.095, 0.025), '#8a6c48', [0, 0.59, -0.155], I, ONE, TILE.cloth),
    P(cyl(0.036, 0.036, 0.22, 6).rotateZ(HP), '#cfc6b0', [0, 0.705, -0.155], I, ONE, TILE.cloth),
  ],
  // a frontier ranger: buckskin leggings, fringed hunting frock & capelet, ringed fur cap, curved powder horn, tomahawk, long rifle
  soldier2: () => LO ? [
    ...plain('#6b4a2e', SKIN, '#8a6a44'), P(box(0.04, 0.05, 1.0), WOOD, [0.05, 0.54, 0.35], [-0.12, 0, 0]),
  ] : [
    ...man({
      hem: 0.29, flare: 0.2, leg: '#8a6a44', shoe: '#68472a', stride: 0.085, cloth: '#e2e2e2', sleeve: '#c8c8c8',
      right: [[0.24, 0.52, -0.05], [0.13, 0.5, 0.12]], left: [[-0.2, 0.52, 0.12], [-0.02, 0.54, 0.32]],
    }),
    P(dome(0.106, 9), '#6b4a2e', [0, 0.885, 0], I, [0.96, 1.14, 1.04], TILE.leaves),
    P(cyl(0.114, 0.114, 0.048, 9), '#523721', [0, 0.896, 0], I, [0.96, 1, 1.04], TILE.leaves),
    P(tube([[0.02, 0.89, -0.095, 0.034], [0.045, 0.77, -0.15, 0.038], [0.055, 0.64, -0.175, 0.022], [0.05, 0.58, -0.17, 0.01]], 5), '#7d5a38', I, I, ONE, TILE.leaves),
    ...musket([0.17, 0.44, -0.2], [-0.04, 0.6, 0.95], false),
    P(cloth(lathe([[0.21, 0.605], [0.205, 0.685], [0.14, 0.738], [0.068, 0.754]], 10)), '#a9824f', I, I, [1, 1, 0.79], TILE.cloth),
    P(cyl(0.205, 0.21, 0.032, 10), '#a9824f', [0, 0.3, 0], I, [1, 1, 0.77], TILE.cloth),
    P(tube([[0.12, 0.44, 0.12, 0.032], [0.18, 0.4, 0.06, 0.024], [0.205, 0.41, -0.02, 0.014], [0.195, 0.44, -0.06, 0.006]], 5), IVORY, I, I, ONE, TILE.skin),
    rod([-0.13, 0.72, 0.08], [0.15, 0.43, 0.09], 0.009, LEATHER, TILE.skin, 0.009, 4),
    P(bevelBox(0.09, 0.09, 0.045, 0.012), LEATHER, [0.155, 0.39, 0.02], [0, -0.35, 0], ONE, TILE.skin),
    rod([-0.145, 0.42, 0.08], [-0.195, 0.21, 0.04], 0.013, WOOD, TILE.planks, 0.012, 4),
    P(prism([[0, -0.02], [0.095, -0.042], [0.095, 0.035], [0, 0.018]], 0.018, 0), STEEL, [-0.195, 0.24, 0.05], [0.2, 0.25, 0]),
  ],
  // an 18th-century dragoon: tricorne, regimentals coat with lapels, saddle holsters, valise roll and curved basket-hilted sabre
  gun: () => [
    ...horse('#6a4128'),
    ...seated(tricorne(), { ...COAT, hat: '#25221f', leg: '#e6ddc8', shoe: DARK, right: [[0.3, 0.66, 0.02], [0.32, 0.86, 0.14]], left: [[-0.22, 0.52, 0.08], [-0.08, 0.5, 0.24]] }),
    ...(LO ? [
      P(bar([0.32, 1.28, 0.08], [0.3, 1.5, 0.28], 0.018, 0.016, 4), '#e8eef2'),
      P(bar([0.3, 1.5, 0.28], [0.26, 1.64, 0.52], 0.016, 0.004, 4), '#e8eef2'),
    ] : [
      P(tube([[0.32, 1.29, 0.085, 0.006, 0.018], [0.305, 1.48, 0.24, 0.005, 0.017], [0.28, 1.59, 0.39, 0.004, 0.015], [0.255, 1.66, 0.53, 0.002, 0.004]], 4), '#e8eef2', I, I, ONE, TILE.skin),
      P(ball(0.036, 6, 4), GOLD, [0.32, 1.275, 0.08]),
      ...[-1, 1].map(k => P(cyl(0.036, 0.024, 0.17, 5), LEATHER, [k * 0.14, 0.78, 0.12], [0.35, 0, -k * 0.3], ONE, TILE.skin)),
      P(cyl(0.062, 0.062, 0.3, 7).rotateZ(HP), '#7d4b34', [0, 0.91, -0.31], I, ONE, TILE.cloth),
      ...[-1, 1].map(k => P(box(0.045, 0.2, 0.016), '#f5efe0', [k * 0.042, 1.05, 0.068], [0, 0, -k * 0.12], ONE, TILE.skin)),
      P(bar([-0.13, 1.15, 0.035], [0.14, 0.88, 0.055], 0.016, 0.016, 4), '#f6f1e4'),
    ]),
  ],
  rider: () => NORDAMERIKA.gun(),
  // a 12-pounder bronze field cannon, stacked iron roundshot, coopered water bucket and sponge-rammer staves
  tank: () => [
    ...cannon(1.18, 0.082, 1.18),
    ...fine(() => [
      ...[[0, 0], [0.11, 0], [0.055, 0.09], [0.055, 0.03, 0.085]].map(([x, z, y = 0]) => P(ball(0.055, 7, 5), '#2c2c2e', [0.5 + x, 0.055 + y, -0.35 + z])),
      P(cyl(0.072, 0.056, 0.125, 8), WOOD, [-0.52, 0.062, 0.1], I, ONE, TILE.planks),
      P(cyl(0.07, 0.068, 0.018, 8), IRON, [-0.52, 0.1, 0.1]),
      rod([-0.5, 0.02, -0.62], [-0.46, 0.52, 0.22], 0.013, WOOD),
      P(cyl(0.028, 0.028, 0.1, 6), '#d8cfb8', [-0.456, 0.55, 0.27], [HP - 0.55, 0, 0], ONE, TILE.cloth),
    ]),
  ],
  // a siege mortar battery: timber platform, bolted oak bed with team brackets, large bronze mortar, three wicker gabions and bombs
  engine: () => [
    ...fine(() => [P(bevelBox(0.86, 0.04, 1.12, 0.008), WOOD, [0, 0.02, -0.02], I, ONE, TILE.planks)]),
    P(bevelBox(0.6, 0.16, 0.9, 0.02), LOG, [0, 0.11, 0], I, ONE, TILE.planks),
    ...[-0.24, 0.24].map(x => Q(bevelBox(0.105, 0.27, 0.68, 0.02), '#ffffff', [x, 0.31, 0], I, ONE, TILE.planks)),
    P(lathe([
      [0.001, -0.22], [0.11, -0.2], [0.145, -0.14], [0.172, 0], [0.184, 0.24],
      [0.194, 0.48], [0.225, 0.52], [0.225, 0.6], [0.14, 0.6], [0.14, 0.4], [0.001, 0.4],
    ], 12), BRONZE, [0, 0.37, 0.0], [0.6, 0, 0]),
    ...[-0.62, 0.62].map(x => P(cyl(0.2, 0.185, 0.5, 9), '#b79a63', [x, 0.25, 0.42], I, ONE, TILE.roof)),
    ...[-0.62, 0.62].map(x => P(cyl(0.178, 0.178, 0.04, 8), '#634b31', [x, 0.5, 0.42], I, ONE, TILE.leaves)),
    ...flag([-0.42, 0.1, -0.4], 1.05),
    ...fine(() => [
      P(cyl(0.19, 0.175, 0.48, 9), '#ab8e58', [0, 0.24, 0.64], I, ONE, TILE.roof),
      P(cyl(0.168, 0.168, 0.04, 8), '#634b31', [0, 0.48, 0.64], I, ONE, TILE.leaves),
      rod([-0.32, 0.36, 0.02], [0.32, 0.36, 0.02], 0.032, BRONZE, TILE.plate),
      P(prism([[0, 0], [0.22, 0], [0.22, 0.1]], 0.18, 0), WOOD, [0, 0.19, 0.08], I, ONE, TILE.planks),
      ...[[0.46, -0.2], [0.61, -0.09], [0.5, -0.02]].flatMap(([x, z]) => [
        P(ball(0.084, 8, 5), '#2c2c2e', [x, 0.095, z]),
        P(cyl(0.016, 0.02, 0.035, 5), BRONZE, [x, 0.18, z]),
      ]),
    ]),
  ],
  // a naval longboat with clinker sheer, thwarts, rudder & tiller, bowsprit and four pairs of oars
  boat: () => [
    ...hull([[-1.0, 0.24], [-0.6, 0.36], [0.1, 0.4], [0.6, 0.31], [1.0, 0.14], [1.2, 0.02]], -0.1, 0.28, '#8f5f36', { sheer: 0.13, floor: 0.1 }),
    ...strake(0.378, 0.2, 0.08, 1.02, -0.14),
    ...oars(4, -0.55, 0.45, 0.36, 0.28, 0.62),
    ...fine(() => [
      ...[-0.7, -0.22, 0.28].map(z => P(box(0.66, 0.03, 0.115), WOOD, [0, 0.2, z], I, ONE, TILE.planks)),
      P(box(0.42, 0.028, 0.2), WOOD, [0, 0.19, -0.88], I, ONE, TILE.planks),
      P(prism([[-0.18, -0.08], [0, -0.08], [0, 0.3], [-0.1, 0.28]], 0.03, 0), '#6d4423', [0, 0, -1.01], I, ONE, TILE.planks),
      rod([0, 0.3, -1.03], [0, 0.32, -0.78], 0.014, WOOD),
    ]),
    ...flag([0, 0.2, -0.95], 0.95, 0.42),
    rod([0, 0.3, 1.08], [0, 0.48, 1.3], 0.03, '#7a4e2b'),
  ],
  // an 18th-century three-masted frigate: gun deck, gilded stern gallery, fighting tops, six wind-bellied square sails and headsails
  warship: () => [
    ...hull([[-1.75, 0.27], [-1.5, 0.34], [-0.4, 0.42], [0.7, 0.4], [1.35, 0.24], [1.75, 0.02]], -0.14, 0.52, '#6f4627', { sheer: 0.21, floor: 0.42 }),
    ...strake(0.405, 0.36, 0.13, 2.15, -0.22),
    P(bevelBox(0.56, 0.22, 0.54, 0.015), '#7d5230', [0, 0.59, -1.45], I, ONE, TILE.planks),
    ...[-1, 1].flatMap(k => (LO ? [-0.8, 0.1] : [-1.2, -0.8, -0.4, 0, 0.4, 0.8]).flatMap(z => [
      P(box(0.032, 0.09, 0.105), DARK, [k * 0.43, 0.36, z]),
      ...fine(() => [rod([k * 0.4, 0.36, z], [k * 0.57, 0.37, z], 0.025, IRON, TILE.plate, 0.02)]),
    ])),
    ...[[-1.05, 1.5, 0.72], [-0.05, 1.98, 0.96], [0.85, 1.72, 0.85]].flatMap(([z, h, w]) => [
      rod([0, 0.4, z], [0, 0.4 + h, z], 0.036, WOOD, TILE.planks, 0.016, 6),
      ...fine(() => [
        P(bevelBox(0.22, 0.028, 0.18, 0.006), '#6b4425', [0, 0.4 + h * 0.52, z + 0.01], I, ONE, TILE.planks),
        ...[-1, 1].map(k => rod([k * 0.36, 0.5, z - 0.06], [k * 0.09, 0.4 + h * 0.52, z], 0.007, ROPE, TILE.skin, 0.006, 3)),
      ]),
      ...[0.28, 0.62].flatMap((k, i) => sail(z, h * (k + 0.34), w * (1 - i * 0.22), h * (i ? 0.27 : 0.31), '#f5edd6', false, 0.4).slice(1)),
    ]),
    rod([0, 0.58, 1.62], [0, 0.94, 2.48], 0.032, WOOD, TILE.planks, 0.014),
    ...flag([0, 0.71, -1.68], 0.85, 0.48),
    Q(bannerGeo(0.52, 0.11, 0.045, LO ? 2 : 3), '#ffffff', [0, 2.34, -0.05], [0, HP, 0], ONE, TILE.cloth),
    ...fine(() => [
      P(bevelBox(0.5, 0.05, 0.42, 0.01), '#8c5f38', [0, 0.54, 1.15], I, ONE, TILE.planks),
      P(box(0.42, 0.09, 0.024), '#f4dc92', [0, 0.6, -1.725]),
      P(box(0.48, 0.03, 0.04), GOLD, [0, 0.66, -1.72]),
      P(ball(0.042, 6, 4), GOLD, [0, 0.76, -1.73], I, [0.8, 1.25, 0.8]),
      P(tube([[0, 0.42, 1.68, 0.04], [0, 0.54, 1.84, 0.032], [0, 0.62, 1.9, 0.018]], 5), GOLD),
      P(triSail([0, 0.92, 2.44], [0, 1.92, 0.88], [0, 0.72, 1.48], 0.09, 3), '#f5edd6', I, I, ONE, TILE.cloth),
      P(triSail([0, 0.74, 2.02], [0, 1.42, 0.87], [0, 0.62, 1.2], 0.07, 2), '#efe6cc', I, I, ONE, TILE.cloth),
      rod([0, 2.32, -0.05], [0, 1.95, 0.85], 0.006, ROPE, TILE.skin, 0.006, 3),
      rod([0, 2.32, -0.05], [0, 1.82, -1.05], 0.006, ROPE, TILE.skin, 0.006, 3),
    ]),
  ],
  fort: () => stockade(),
  bomber: eagle,
};
/** a frontier log fort: varied-height pointed palisade, overhanging two-storey corner blockhouses, commandant's barracks */
function stockade() {
  const out = [], hw = 0.42, L2 = '#76512f';
  for (const [x, z, ry] of [[0, hw, 0], [0, -hw, 0], [hw, 0, HP], [-hw, 0, HP]]) {
    if (LO) out.push(P(box(0.84, 0.36, 0.08), LOG, [x, 0.18, z], [0, ry, 0], ONE, TILE.planks));
    else {
      out.push(P(box(0.76, 0.035, 0.04), L2, [x ? x - Math.sign(x) * 0.04 : 0, 0.25, z ? z - Math.sign(z) * 0.04 : 0], [0, ry, 0], ONE, TILE.planks));
      for (let i = -5; i <= 5; i++) {
        const o = i * 0.068, h = 0.34 + 0.05 * hash2(i * 13 + Math.round(x * 10), Math.round(z * 10) + 7);
        const px = x + (ry ? 0 : o), pz = z + (ry ? o : 0);
        out.push(
          P(new THREE.CylinderGeometry(0.033, 0.036, h, 5, 1, true), i % 2 ? LOG : L2, [px, h / 2, pz], I, ONE, TILE.planks),
          P(new THREE.ConeGeometry(0.033, 0.072, 5, 1, true), '#c89e68', [px, h + 0.036, pz]),
        );
      }
    }
  }
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x * 0.42, cz = z * 0.42;
    out.push(
      P(bevelBox(0.21, 0.34, 0.21, 0.012), L2, [cx, 0.17, cz], I, ONE, TILE.planks),
      P(bevelBox(0.29, 0.21, 0.29, 0.014), LOG, [cx, 0.44, cz], I, ONE, TILE.planks),
      Q(LO ? cone(0.23, 0.18, 4) : loft([
        [[-0.17, 0.54, -0.17], [0.17, 0.54, -0.17], [0.17, 0.54, 0.17], [-0.17, 0.54, 0.17]],
        [[-0.018, 0.72, -0.018], [0.018, 0.72, -0.018], [0.018, 0.72, 0.018], [-0.018, 0.72, 0.018]],
      ], { closed: true, cap: true }), '#ffffff', LO ? [cx, 0.63, cz] : [cx, 0, cz], LO ? [0, Math.PI / 4, 0] : I, ONE, TILE.roof),
      ...fine(() => [
        P(box(0.305, 0.026, 0.09), DARK, [cx, 0.45, cz]),
        P(box(0.09, 0.026, 0.305), DARK, [cx, 0.45, cz]),
      ]),
    );
  }
  out.push(
    P(bevelBox(0.19, 0.27, 0.11, 0.01), DARK, [0, 0.135, hw + 0.01], I, ONE, TILE.planks),
    P(bevelBox(0.45, 0.39, 0.36, 0.015), '#a87a49', [0, 0.22, -0.06], I, ONE, TILE.planks),
    Q(LO ? prism([[-0.24, 0.41], [0.24, 0.41], [0, 0.68]], 0.5, 0) : loft([
      [[-0.255, 0.41, -0.265], [0.255, 0.41, -0.265], [0.255, 0.41, 0.145], [-0.255, 0.41, 0.145]],
      [[-0.17, 0.68, -0.08], [0.17, 0.68, -0.08], [0.17, 0.68, -0.04], [-0.17, 0.68, -0.04]],
    ], { closed: true, cap: true }), '#ffffff', LO ? [0, 0, -0.05] : I, I, ONE, TILE.roof),
    P(LO ? box(0.08, 0.3, 0.08) : loft([
      [[-0.052, 0.02, -0.052], [0.052, 0.02, -0.052], [0.052, 0.02, 0.052], [-0.052, 0.02, 0.052]],
      [[-0.038, 0.76, -0.038], [0.038, 0.76, -0.038], [0.038, 0.76, 0.038], [-0.038, 0.76, 0.038]],
    ], { closed: true, cap: true }), '#9a8f80', LO ? [0.16, 0.6, -0.14] : [0.21, 0, -0.14], I, ONE, TILE.masonry),
    P(box(0.085, 0.16, 0.016), DARK, [0, 0.11, 0.125]),
    ...fine(() => [
      P(box(0.47, 0.05, 0.38), '#8e8476', [0, 0.025, -0.06], I, ONE, TILE.masonry),
      P(box(0.095, 0.024, 0.095), '#7e7568', [0.21, 0.77, -0.14], I, ONE, TILE.masonry),
      P(prism([[0, 0.22], [0.09, 0.17], [0.09, 0.155], [0, 0.2]], 0.18, 0), LOG, [0, 0, 0.12], I, ONE, TILE.roof),
      ...[-0.135, 0.135].flatMap(x => [P(box(0.068, 0.072, 0.014), '#f6d98a', [x, 0.27, 0.125]), P(box(0.068, 0.072, 0.014), '#f6d98a', [x, 0.27, -0.245])]),
      P(cyl(0.048, 0.044, 0.11, 7), WOOD, [-0.25, 0.055, 0.21], I, ONE, TILE.planks),
    ]),
    P(cyl(0.013, 0.019, 1.1, 5), WOOD, [0, 1.15, -0.06], I, ONE, TILE.planks),
    ...standard(-0.06).slice(1),
  );
  return out;
}

// === middle ages ===
// wide-brimmed iron kettle hat (chapel-de-fer / Eisenhut) over a mail coif, segmented steppe helmet with lamellar aventail
const kettleHat = (c = STEEL) => [
  P(lathe([[0.172, 0.878], [0.176, 0.884], [0.112, 0.91], [0.102, 0.952], [0.068, 0.988], [0.018, 1.006], [0.001, 1.01]], 10), c, I, I, [0.95, 1, 1.04]),
  P(lathe([[0.128, 0.752], [0.108, 0.81], [0.104, 0.882]], 9), IRON, [0, 0, -0.005], I, [0.95, 1, 0.98], TILE.track),
];
const steppeHelm = () => [
  P(lathe([[0.104, 0.885], [0.108, 0.925], [0.082, 0.985], [0.032, 1.045], [0.014, 1.09], [0.001, 1.1]], 9), IRON, I, I, [0.95, 1, 1.03]),
  P(cyl(0.11, 0.112, 0.022, 9), BRONZE, [0, 0.892, 0], I, [0.95, 1, 1.03]),
  P(curvedPlate(0.24, 0.13, -0.09, 0.018, 4), '#48352a', [0, 0.835, -0.065], [0.25, 0, 0], ONE, TILE.roof),
  Q(cloth(cone(0.038, 0.11, 5)), '#ffffff', [0, 1.04, -0.03], [0.6, 0, 0], ONE, TILE.cloth),
];
/** a concentric medieval stone castle: crenellated curtain walls, machicolated drum towers, twin-drum gatehouse, hoarded donjon and great hall */
function castleFort() {
  const out = walls('#d8d0be', '#bfb6a2', 0.3);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x * 0.42, cz = z * 0.42;
    out.push(
      P(cyl(0.118, 0.146, 0.5, 9), '#d8d0be', [cx, 0.25, cz], I, ONE, TILE.masonry),
      ...(LO ? [] : [P(lathe([[0.116, 0.48], [0.148, 0.51], [0.148, 0.555], [0.125, 0.56]], 9), '#bfb6a2', [cx, 0, cz], I, ONE, TILE.masonry)]),
      Q(cone(0.168, 0.25, 9), '#ffffff', [cx, 0.675, cz], I, ONE, TILE.roof),
    );
  }
  out.push(
    P(bevelBox(0.2, 0.39, 0.16, 0.012), '#bfb6a2', [0, 0.195, 0.43], I, ONE, TILE.masonry),
    ...[-0.13, 0.13].flatMap(x => [
      P(cyl(0.082, 0.098, 0.46, 8), '#d8d0be', [x, 0.23, 0.45], I, ONE, TILE.masonry),
      Q(cone(0.105, 0.17, 8), '#eaeaea', [x, 0.54, 0.45], I, ONE, TILE.roof),
    ]),
    P(box(0.11, 0.18, 0.18), DARK, [0, 0.09, 0.44]),
    ...fine(() => [
      P(cyl(0.055, 0.055, 0.18, 7), DARK, [0, 0.18, 0.44], [HP, 0, 0]),
      ...[-0.03, 0, 0.03].map(x => P(box(0.009, 0.19, 0.01), IRON, [x, 0.105, 0.525])),
      P(box(0.13, 0.022, 0.12), WOOD, [0, 0.012, 0.55], I, ONE, TILE.planks),
    ]),
    ...(LO ? [] : [P(loft([
      [[-0.2, 0, -0.2], [0.2, 0, -0.2], [0.2, 0, 0.2], [-0.2, 0, 0.2]],
      [[-0.17, 0.16, -0.17], [0.17, 0.16, -0.17], [0.17, 0.16, 0.17], [-0.17, 0.16, 0.17]],
    ], { closed: true, cap: true }), '#bfb6a2', [-0.06, 0, -0.09], I, ONE, TILE.masonry)]),
    P(bevelBox(0.33, 0.64, 0.33, 0.016), '#dfd7c5', [-0.06, 0.32, -0.09], I, ONE, TILE.masonry),
    P(bevelBox(0.38, 0.085, 0.38, 0.01), WOOD, [-0.06, 0.65, -0.09], I, ONE, TILE.planks),
    Q(LO ? cone(0.26, 0.24, 4) : loft([
      [[-0.2, 0.69, -0.2], [0.2, 0.69, -0.2], [0.2, 0.69, 0.2], [-0.2, 0.69, 0.2]],
      [[-0.04, 0.92, -0.09], [0.04, 0.92, -0.09], [0.04, 0.92, 0.09], [-0.04, 0.92, 0.09]],
    ], { closed: true, cap: true }), '#ffffff', LO ? [-0.06, 0.81, -0.09] : [-0.06, 0, -0.09], LO ? [0, Math.PI / 4, 0] : I, ONE, TILE.roof),
    ...fine(() => [
      P(cyl(0.065, 0.055, 0.42, 7), '#dfd7c5', [-0.21, 0.56, 0.06], I, ONE, TILE.masonry),
      Q(cone(0.08, 0.16, 7), '#ffffff', [-0.21, 0.85, 0.06], I, ONE, TILE.roof),
      ...[-0.12, 0].flatMap(o => [P(box(0.036, 0.085, 0.014), DARK, [o, 0.46, 0.078]), P(box(0.036, 0.085, 0.014), DARK, [o, 0.46, -0.258])]),
    ]),
    P(bevelBox(0.22, 0.26, 0.34, 0.012), '#cfc6b2', [0.17, 0.13, 0.05], I, ONE, TILE.masonry),
    Q(prism([[-0.13, 0.26], [0.13, 0.26], [0, 0.43]], 0.37, 0.008), '#dcdcdc', [0.17, 0, 0.05], [0, HP, 0], ONE, TILE.roof),
    ...put(standard(-0.09), [-0.06, 0, 0]),
  );
  return out;
}
const MITTELALTER = {
  // a foot pikeman: wide-brimmed iron kettle hat, mail coif & skirt, quilted gambeson in owner's colour, munition breastplate and ash pike
  soldier: () => LO ? [
    ...plain(STEEL, SKIN, '#524b42', 0.31), P(cone(0.18, 0.08, 4), STEEL, [0, 0.96, 0], [0, Math.PI / 4, 0]),
    P(box(0.03, 0.03, 1.55), WOOD, [0.12, 0.62, 0.45], [-0.28, -0.14, 0], ONE, TILE.planks),
  ] : [
    ...man({
      hem: 0.28, flare: 0.185, leg: '#524b42', shoe: BOOT, stride: 0.055, belt: LEATHER, cloth: '#ffffff', sleeve: '#dcdcdc',
      right: [[0.24, 0.52, -0.04], [0.15, 0.525, 0.085]], left: [[-0.19, 0.55, 0.1], [0.1, 0.585, 0.325]],
    }),
    P(cyl(0.168, 0.188, 0.055, 10), IRON, [0, 0.275, 0], I, [1, 1, 0.77], TILE.track),
    ...[-1, 1].map(k => Q(curvedPlate(0.115, 0.085, 0.03, 0.02, 3, [0.64, 0.95]), '#eaeaea', [k * 0.178, 0.705, 0], [0, k * HP, -k * 0.32], ONE, TILE.cloth)),
    P(curvedPlate(0.24, 0.18, 0.065, 0.018, 4), STEEL, [0, 0.63, 0.115], [-0.1, 0, 0]),
    ...kettleHat(STEEL),
    ...spear([0.23, 0.43, -0.32], [-0.07, 0.79, 1.18], STEEL),
    rod([-0.155, 0.47, 0.03], [-0.19, 0.22, -0.16], 0.02, LEATHER, TILE.skin, 0.013, 5),
    P(box(0.065, 0.016, 0.018), IRON, [-0.148, 0.49, 0.05], [0, 0, 0.3]),
    P(ball(0.02, 5, 4), IRON, [-0.142, 0.515, 0.068]),
    P(bevelBox(0.085, 0.085, 0.05, 0.012), LEATHER, [0.11, 0.42, -0.105], [0, -0.2, 0], ONE, TILE.skin),
  ],
  // an arbalestier: open iron war hat, quilted jack, painted back-slung pavise shield, hip bolt quiver and steel-prod crossbow with stirrup
  soldier2: () => LO ? [
    ...plain(IRON, SKIN, '#4e483f', 0.31),
    P(box(0.045, 0.05, 0.56), WOOD, [0.05, 0.61, 0.3], I, ONE, TILE.planks), P(box(0.54, 0.025, 0.05), STEEL, [0.05, 0.62, 0.48]),
  ] : [
    ...man({
      hem: 0.3, flare: 0.18, leg: '#4e483f', shoe: BOOT, stride: 0.06, belt: LEATHER, cloth: '#ffffff', sleeve: '#d6d6d6',
      right: [[0.24, 0.56, 0.0], [0.08, 0.59, 0.14]], left: [[-0.18, 0.56, 0.14], [0.03, 0.59, 0.34]],
    }),
    P(lathe([[0.142, 0.876], [0.146, 0.884], [0.108, 0.908], [0.098, 0.948], [0.062, 0.98], [0.001, 0.992]], 9), IRON, [0, 0, -0.004], [0.04, 0, 0], [0.95, 1, 1.06]),
    Q(curvedPlate(0.35, 0.54, -0.075, 0.022, 4, [0.64, 0.95]), '#ffffff', [0, 0.57, -0.155], [0.12, 0, 0], ONE, TILE.cloth),
    Q(bevelBox(0.048, 0.52, 0.032, 0.008), '#dcdcdc', [0, 0.57, -0.196], [0.12, 0, 0], ONE, TILE.cloth),
    rod([-0.14, 0.72, 0.09], [0.14, 0.46, 0.11], 0.013, LEATHER, TILE.skin, 0.013, 4),
    P(cyl(0.044, 0.035, 0.25, 6), LEATHER, [0.155, 0.39, -0.05], [0.25, 0, -0.18], ONE, TILE.skin),
    P(bevelBox(0.044, 0.055, 0.52, 0.008), WOOD, [0.05, 0.605, 0.27], I, ONE, TILE.planks),
    P(tube([[-0.22, 0.62, 0.43, 0.008, 0.016], [-0.11, 0.62, 0.5, 0.012, 0.022], [0.05, 0.62, 0.52, 0.015, 0.026], [0.21, 0.62, 0.5, 0.012, 0.022], [0.32, 0.62, 0.43, 0.008, 0.016]], 4), STEEL),
    rod([-0.22, 0.62, 0.43], [0.05, 0.632, 0.23], 0.004, LINEN, TILE.skin, 0.004, 3),
    rod([0.32, 0.62, 0.43], [0.05, 0.632, 0.23], 0.004, LINEN, TILE.skin, 0.004, 3),
    P(new THREE.TorusGeometry(0.045, 0.007, 3, 6).rotateX(HP), IRON, [0.05, 0.615, 0.565]),
    rod([0.05, 0.634, 0.24], [0.05, 0.636, 0.58], 0.0065, '#d8c08a', TILE.planks, 0.0065, 4),
    P(cone(0.014, 0.048, 3).rotateX(HP), IRON, [0.05, 0.636, 0.6]),
  ],
  // a mounted archer of the steppe: conical iron helmet with lamellar aventail, laced lamellar coat over team deel, composite recurve bow
  rider: () => [
    ...horse('#8a5c36'),
    ...seated(steppeHelm(), {
      hat: IRON, skin: TAN, leg: '#4a382b', shoe: BOOT, belt: BRONZE, chest: '#5c3e2b', beard: '#241c18',
      right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]],
    }),
    ...put([...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.37)], [0, 0.45, -0.06]),
    ...(LO ? [P(cone(0.11, 0.14, 4), IRON, [0, 1.44, -0.06])] : []),
    ...fine(() => [
      ...[-1, 1].map(k => P(curvedPlate(0.12, 0.095, 0.032, 0.018, 3), '#5c3e2b', [k * 0.18, 1.155, -0.06], [0, k * HP, -k * 0.38], ONE, TILE.roof)),
      ...[-1, 1].map(k => P(curvedPlate(0.14, 0.16, 0.03, 0.016, 3), '#5c3e2b', [k * 0.185, 0.83, -0.03], [0.25, k * HP, -k * 0.42], ONE, TILE.roof)),
      P(cyl(0.05, 0.036, 0.3, 6), LEATHER, [0.19, 0.87, -0.14], [-0.45, 0, -0.25], ONE, TILE.skin),
      P(tube([[-0.18, 0.91, 0.02, 0.014, 0.022], [-0.22, 0.78, -0.14, 0.013, 0.02], [-0.24, 0.66, -0.32, 0.009, 0.015]], 4), '#3b281e', I, I, ONE, TILE.skin),
    ]),
  ],
  // an early wrought-iron hooped bombard on a wheeled oak carriage with painted siege-mantlet shutters and stone shot
  gun: () => LO ? [
    P(cyl(0.24, 0.24, 0.05, 8).rotateZ(HP), WOOD, [-0.31, 0.24, 0], I, ONE, TILE.planks),
    P(cyl(0.24, 0.24, 0.05, 8).rotateZ(HP), WOOD, [0.31, 0.24, 0], I, ONE, TILE.planks),
    Q(box(0.24, 0.11, 0.98), '#ffffff', [0, 0.19, -0.3], [0.22, 0, 0], ONE, TILE.planks),
    Q(box(0.56, 0.34, 0.04), '#eaeaea', [0, 0.42, 0.1], [-0.18, 0, 0], ONE, TILE.planks),
    P(cyl(0.08, 0.095, 0.84, 6), IRON, [0, 0.43, 0.24], [HP - 0.1, 0, 0]),
  ] : [
    ...wheel(-0.32, 0.24), ...wheel(0.32, 0.24),
    rod([-0.35, 0.265, 0], [0.35, 0.265, 0], 0.032, IRON),
    ...[-0.125, 0.125].map(x => Q(prism([[-0.78, 0.015], [-0.62, 0.015], [-0.18, 0.22], [0.24, 0.28], [0.22, 0.42], [-0.22, 0.38]], 0.068, 0.008), '#ffffff', [x, 0, 0], I, ONE, TILE.planks)),
    P(bevelBox(0.23, 0.1, 0.86, 0.014), LOG, [0, 0.35, 0.06], [-0.1, 0, 0], ONE, TILE.planks),
    ...[-0.19, 0.19].map(x => Q(bevelBox(0.2, 0.32, 0.036, 0.008), '#eaeaea', [x, 0.48, 0.11], [-0.22, 0, 0], ONE, TILE.planks)),
    Q(bevelBox(0.58, 0.1, 0.036, 0.008), '#ffffff', [0, 0.62, 0.078], [-0.22, 0, 0], ONE, TILE.planks),
    P(lathe([[0.001, -0.26], [0.062, -0.25], [0.066, -0.04], [0.096, 0.0], [0.094, 0.56], [0.112, 0.58], [0.112, 0.64], [0.064, 0.64], [0.064, 0.54], [0.001, 0.54]], 10), IRON, [0, 0.42, 0.04], [HP - 0.1, 0, 0]),
    ...[-0.14, 0.05, 0.2, 0.35, 0.49].map((s, i) => P(cyl(i ? 0.106 : 0.076, i ? 0.106 : 0.076, 0.032, 9), '#4e5359', [0, 0.42 + s * 0.1, 0.04 + s * 0.995], [HP - 0.1, 0, 0])),
    P(box(0.32, 0.055, 0.11), IRON, [0, 0.05, -0.68]),
    ...[-1, 1].map(k => rod([k * 0.24, 0.35, 0.1], [k * 0.16, 0.14, -0.35], 0.016, LOG)),
    ...[[0.38, -0.36], [0.49, -0.34], [0.43, -0.28]].map(([x, z]) => P(new THREE.IcosahedronGeometry(0.058, 0), STONE2, [x, 0.056, z], I, ONE, TILE.masonry)),
    rod([-0.38, 0.02, -0.56], [-0.35, 0.48, 0.2], 0.013, WOOD),
    P(cyl(0.026, 0.026, 0.09, 6), LINEN, [-0.346, 0.51, 0.24], [HP - 0.52, 0, 0], ONE, TILE.cloth),
  ],
  // an armoured lancer on a barded warhorse: flowing team caparison, steel shaffron & peytral, visored sallet, heater shield and couched lance
  tank: () => {
    if (LO) return [
      ...horse('#4a3525'),
      Q(cloth(box(0.42, 0.34, 0.92)), '#ffffff', [0, 0.58, 0.02], I, ONE, TILE.cloth),
      ...seated([], { hat: STEEL, leg: STEEL }),
      Q(cloth(box(0.04, 0.34, 0.26)), '#ffffff', [-0.23, 1.05, 0.08], I, ONE, TILE.cloth),
      P(bar([0.24, 1.02, -0.45], [0.24, 1.08, 1.4], 0.032, 0.004, 4), WOOD, I, I, ONE, TILE.planks),
    ];
    const trapper = (z0, z1, ys) => loft([-0.23, -0.205, 0, 0.205, 0.23].map((x, i) => [
      [x, ys[i] - 0.015, z0], [x, ys[i] - 0.015, z1], [x, ys[i] + 0.015, z1], [x, ys[i] + 0.015, z0],
    ]), { closed: true, cap: true, uvV: [0.64, 0.95] });
    const knightHelm = [
      P(lathe([[0.115, 0.84], [0.125, 0.875], [0.112, 0.925], [0.085, 0.968], [0.035, 0.992], [0.001, 0.998]], 10), STEEL, [0, 0, -0.012], [-0.1, 0, 0], [0.94, 1, 1.12]),
      P(cone(0.088, 0.11, 5).rotateX(HP), STEEL, [0, 0.875, 0.095], [0.1, 0, 0], [0.95, 0.72, 1]),
      Q(cloth(tube([[0, 0.995, -0.02, 0.024, 0.036], [0, 1.045, -0.1, 0.034, 0.052], [0, 0.98, -0.22, 0.026, 0.04], [0, 0.89, -0.29, 0.01, 0.016]], 5)), '#ffffff', I, I, ONE, TILE.cloth),
    ];
    return [
      ...horse('#4a3525', false),
      Q(trapper(-0.46, 0.14, [0.36, 0.68, 0.82, 0.68, 0.36]), '#ffffff', I, I, ONE, TILE.cloth),
      Q(trapper(0.16, 0.46, [0.37, 0.64, 0.74, 0.64, 0.37]), '#eaeaea', I, I, ONE, TILE.cloth),
      P(curvedPlate(0.13, 0.29, 0.04, 0.016, 3), STEEL, [0, 1.0, 0.69], [-0.88, 0, 0]),
      P(cone(0.022, 0.055, 5), GOLD, [0, 1.05, 0.69], [0.7, 0, 0]),
      P(tube([[0, 1.09, 0.52, 0.055, 0.03], [0, 0.94, 0.43, 0.065, 0.035], [0, 0.78, 0.33, 0.072, 0.038]], 5), STEEL),
      P(curvedPlate(0.38, 0.2, 0.14, 0.02, 4), STEEL, [0, 0.63, 0.43], [-0.15, 0, 0]),
      ...[-1, 1].map(k => P(curvedPlate(0.24, 0.16, 0.045, 0.016, 3), STEEL, [k * 0.195, 0.67, -0.29], [0, k * HP, -k * 0.22])),
      P(bevelBox(0.25, 0.11, 0.26, 0.02), LEATHER, [0, 0.835, -0.055], I, ONE, TILE.skin),
      P(curvedPlate(0.24, 0.13, -0.06, 0.02, 3), STEEL, [0, 0.91, -0.17], [0.2, 0, 0]),
      ...seated(knightHelm, {
        hat: STEEL, leg: STEEL, shoe: IRON, belt: GOLD, chest: STEEL, cloth: '#ffffff', sleeve: '#b4bcc4',
        right: [[0.27, 0.56, 0.0], [0.24, 0.58, 0.16]], left: [[-0.22, 0.52, 0.08], [-0.14, 0.53, 0.22]],
      }),
      ...[-1, 1].map(k => P(curvedPlate(0.13, 0.11, 0.04, 0.02, 3), STEEL, [k * 0.185, 1.16, -0.06], [0, k * HP, -k * 0.4])),
      Q(prism([[-0.13, 0.17], [0.13, 0.17], [0.11, -0.04], [0, -0.2], [-0.11, -0.04]], 0.026, 0.006), '#ffffff', [-0.23, 1.03, 0.1], [0.12, -0.45, -0.15], ONE, TILE.cloth),
      rod([0.24, 0.99, -0.48], [0.24, 1.03, 0.18], 0.026, WOOD, TILE.planks, 0.022, 6),
      P(lathe([[0.024, 0.09], [0.082, 0], [0.076, -0.008], [0.022, 0.08]], 8).rotateX(HP), STEEL, [0.24, 1.033, 0.2]),
      P(bar([0.24, 1.035, 0.22], [0.24, 1.09, 1.24], 0.032, 0.013, 6), WOOD, I, I, ONE, TILE.planks),
      P(bar([0.24, 1.09, 1.24], [0.24, 1.1, 1.4], 0.018, 0.002, 4), STEEL),
      Q(bannerGeo(0.28, 0.12, 0.038, 3), '#ffffff', [0.24, 1.02, 1.16], [0, HP, 0], ONE, TILE.cloth),
    ];
  },
  // a counterweight trebuchet: mortised oak ground-sills, twin braced A-frame trestles, hinged counterweight caisson, windlass and team mantlets
  engine: () => [
    ...[-0.34, 0.34].map(x => P(bevelBox(0.11, 0.12, 1.56, 0.014), LOG, [x, 0.06, 0], I, ONE, TILE.planks)),
    ...[-0.68, 0.08, 0.68].map(z => P(bevelBox(0.78, 0.1, 0.11, 0.012), WOOD, [0, 0.05, z], I, ONE, TILE.planks)),
    P(bevelBox(1.24, 0.09, 0.11, 0.012), LOG, [0, 0.045, 0.08], I, ONE, TILE.planks),
    P(box(0.22, 0.03, 1.36), WOOD, [0, 0.11, -0.04], I, ONE, TILE.planks),
    ...[-0.31, 0.31].flatMap(x => [
      rod([x, 0.1, 0.08], [x, 1.14, 0.08], 0.048, LOG, TILE.planks, 0.042, 5),
      rod([x, 0.1, 0.66], [x, 1.08, 0.1], 0.038, WOOD, TILE.planks, 0.034, 5),
      rod([x, 0.1, -0.64], [x, 1.08, 0.06], 0.038, WOOD, TILE.planks, 0.034, 5),
      ...fine(() => [rod([x + Math.sign(x) * 0.27, 0.08, 0.08], [x, 0.92, 0.08], 0.03, WOOD, TILE.planks, 0.026, 4)]),
    ]),
    rod([-0.39, 1.08, 0.08], [0.39, 1.08, 0.08], 0.036, IRON),
    P(bar([0, 0.856, 0.368], [0, 1.815, -0.865], 0.058, 0.026, 6), WOOD, I, I, ONE, TILE.planks),
    ...[-0.09, 0.09].map(x => rod([x, 0.87, 0.368], [x, 0.62, 0.368], 0.018, IRON)),
    P(prism([[-0.18, 0.64], [0.18, 0.64], [0.2, 0.42], [0, 0.28], [-0.2, 0.42]], 0.28, 0.01), LOG, [0, 0, 0.368], I, ONE, TILE.planks),
    ...[-0.38, 0.38].map(x => Q(cloth(bevelBox(0.032, 0.38, 0.86, 0.008)), '#ffffff', [x, 0.34, 0.06], I, ONE, TILE.cloth)),
    Q(cloth(bevelBox(0.68, 0.32, 0.032, 0.008)), '#eaeaea', [0, 0.28, 0.72], [-0.28, 0, 0], ONE, TILE.cloth),
    ...flag([0.31, 1.14, 0.08], 0.62, 0.34),
    ...fine(() => [
      P(box(0.295, 0.03, 0.38), IRON, [0, 0.56, 0.368]),
      P(box(0.295, 0.03, 0.41), IRON, [0, 0.43, 0.368]),
      rod([0, 1.81, -0.86], [-0.04, 1.28, -0.82], 0.008, ROPE, TILE.skin, 0.008, 3),
      rod([0, 1.81, -0.86], [0.04, 1.28, -0.82], 0.008, ROPE, TILE.skin, 0.008, 3),
      P(new THREE.IcosahedronGeometry(0.085, 0), STONE2, [0, 1.24, -0.82], I, ONE, TILE.masonry),
      P(cyl(0.055, 0.055, 0.62, 7).rotateZ(HP), WOOD, [0, 0.24, -0.62], I, ONE, TILE.planks),
      ...[-0.22, 0.22].map((x, i) => rod([x, 0.24, -0.62], [x, 0.4, -0.62 + (i ? 0.12 : -0.12)], 0.015, WOOD, TILE.planks, 0.013, 4)),
      ...[[-0.52, -0.42, 0.085], [-0.62, -0.28, 0.085], [-0.56, -0.34, 0.2]].map(([x, z, y]) => P(new THREE.IcosahedronGeometry(0.085, 0), STONE, [x, y, z], I, ONE, TILE.masonry)),
    ]),
  ],
  // a Hanseatic cog (Bremer Kogge): full clinker hull, straight raked stem & sternpost with stern rudder, crenellated aftercastle and single square sail
  boat: () => [
    ...hull([[-1.15, 0.14], [-0.92, 0.34], [-0.25, 0.42], [0.45, 0.4], [0.95, 0.23], [1.22, 0.03]], -0.12, 0.33, '#7e532e', { sheer: 0.14, floor: 0.15, rim: '#a87d4e', tuck: 0.72 }),
    ...strake(0.4, 0.24, 0.075, 1.3, -0.02),
    rod([0, -0.1, 1.12], [0, 0.56, 1.34], 0.038, '#5e3c20', TILE.planks, 0.03, 5),
    P(prism([[-0.18, -0.11], [0.02, -0.11], [0.06, 0.36], [-0.1, 0.34]], 0.04, 0), '#5e3c20', [0, 0, -1.17], I, ONE, TILE.planks),
    P(bevelBox(0.62, 0.22, 0.48, 0.014), '#916238', [0, 0.48, -0.92], I, ONE, TILE.planks),
    P(prism([[0.86, 0.38], [1.34, 0.48], [1.34, 0.58], [0.86, 0.5]], 0.38, 0.008), '#916238', I, I, ONE, TILE.planks),
    ...sail(0.06, 1.38, 0.96, 0.78, '#ffffff', true, 0.15),
    ...flag([0, 0.59, -1.14], 0.68, 0.36),
    ...fine(() => [
      ...[[-0.27, -1.12], [0.27, -1.12], [-0.27, -0.72], [0.27, -0.72]].map(([x, z]) => rod([x, 0.22, z], [x, 0.58, z], 0.024, '#684425')),
      ...[-1, 1].flatMap(k => [-1.02, -0.8].map((z, i) => Q(cloth(bevelBox(0.03, 0.15, 0.13, 0.006)), i ? '#ffffff' : '#dcdcdc', [k * 0.325, 0.52, z], I, ONE, TILE.cloth))),
      P(cyl(0.11, 0.085, 0.11, 8), '#684425', [0, 1.38, 0.06], I, ONE, TILE.planks),
      ...[-1, 1].flatMap(k => [
        rod([k * 0.36, 0.32, -0.04], [k * 0.07, 1.34, 0.06], 0.007, ROPE, TILE.skin, 0.006, 3),
        rod([k * 0.36, 0.32, 0.14], [k * 0.07, 1.34, 0.06], 0.007, ROPE, TILE.skin, 0.006, 3),
      ]),
      rod([0, 1.48, 0.06], [0, 0.54, 1.3], 0.006, ROPE, TILE.skin, 0.006, 3),
    ]),
  ],
  // a medieval oared war galley: apostis outriggers, above-water sperone boarding beak, rambata bow bombard, stern tendal canopy and twin lateen sails
  warship: () => [
    ...hull([[-1.92, 0.13], [-1.55, 0.3], [-0.45, 0.38], [0.75, 0.36], [1.5, 0.19], [1.92, 0.025]], -0.11, 0.38, '#85532b', { sheer: 0.22, floor: 0.32, rim: '#b88c58' }),
    ...strake(0.368, 0.29, 0.08, 2.1, -0.05),
    ...[-1, 1].map(k => P(bevelBox(0.065, 0.055, 2.5, 0.008), '#6b4120', [k * 0.41, 0.35, -0.05], I, ONE, TILE.planks)),
    ...oars(11, -1.25, 0.95, 0.41, 0.33, 0.62),
    P(bar([0, 0.42, 1.78], [0, 0.56, 2.52], 0.055, 0.014, 5), '#6b4120', I, I, ONE, TILE.planks),
    P(cone(0.024, 0.12, 4).rotateX(HP), IRON, [0, 0.57, 2.56]),
    P(bevelBox(0.56, 0.06, 0.58, 0.01), WOOD, [0, 0.46, 1.28], I, ONE, TILE.planks),
    Q(cloth(bevelBox(0.56, 0.16, 0.04, 0.008)), '#eaeaea', [0, 0.56, 1.54], I, ONE, TILE.cloth),
    P(cyl(0.044, 0.058, 0.52, 7), IRON, [0, 0.54, 1.58], [HP, 0, 0]),
    Q(LO ? cloth(box(0.46, 0.24, 0.64)) : loft([
      [[-0.24, 0.46, -1.82], [-0.18, 0.64, -1.82], [0, 0.72, -1.82], [0.18, 0.64, -1.82], [0.24, 0.46, -1.82]],
      [[-0.28, 0.42, -1.18], [-0.21, 0.62, -1.18], [0, 0.7, -1.18], [0.21, 0.62, -1.18], [0.28, 0.42, -1.18]],
    ], { closed: true, cap: true, uvV: [0.64, 0.95] }), '#ffffff', LO ? [0, 0.56, -1.5] : I, I, ONE, TILE.cloth),
    P(bevelBox(0.48, 0.1, 0.66, 0.01), '#754723', [0, 0.41, -1.5], I, ONE, TILE.planks),
    ...flag([0, 0.7, -1.82], 0.75, 0.42),
    rod([0, 0.32, 0.2], [0, 1.62, 0.26], 0.034, WOOD, TILE.planks, 0.022, 6),
    rod([-0.12, 0.72, 1.48], [0.14, 2.15, -0.72], 0.02, WOOD, TILE.planks, 0.012, 5),
    Q(triSail([-0.11, 0.71, 1.45], [0.13, 2.12, -0.68], [0.24, 0.66, -0.78], 0.22, LO ? 2 : 4), '#ffffff', I, I, ONE, TILE.cloth),
    rod([0, 0.34, -0.82], [0, 1.24, -0.8], 0.024, WOOD, TILE.planks, 0.016, 5),
    rod([-0.08, 0.62, -0.18], [0.09, 1.56, -1.36], 0.015, WOOD, TILE.planks, 0.01, 4),
    Q(triSail([-0.07, 0.61, -0.2], [0.08, 1.53, -1.33], [0.16, 0.58, -1.38], 0.13, LO ? 2 : 3), '#eaeaea', I, I, ONE, TILE.cloth),
    ...fine(() => [
      P(bevelBox(0.18, 0.05, 2.1, 0.008), WOOD, [0, 0.36, -0.05], I, ONE, TILE.planks),
      ...[-1, 1].flatMap(k => [
        rod([k * 0.36, 0.36, 0.2], [0, 1.56, 0.26], 0.006, ROPE, TILE.skin, 0.006, 3),
        rod([k * 0.32, 0.4, -0.82], [0, 1.2, -0.8], 0.005, ROPE, TILE.skin, 0.005, 3),
      ]),
      ...[-1, 1].flatMap(k => [-0.95, -0.35, 0.25, 0.85].map((z, i) => Q(cloth(bevelBox(0.03, 0.15, 0.14, 0.006)), i % 2 ? '#dcdcdc' : '#ffffff', [k * 0.425, 0.46, z], I, ONE, TILE.cloth))),
      P(cyl(0.036, 0.026, 0.11, 6), GOLD, [0, 0.72, -1.9]),
      P(dome(0.038, 6), GOLD, [0, 0.775, -1.9]),
    ]),
  ],
  fort: () => castleFort(),
  bomber: eagle,
};

// === east asia ===
// conical lacquered jingasa war hat, studded brigandine cavalry helmet, concave curved tiled roof and battened junk lug sail
const jingasa = (c = '#2a2625', cords = true) => [
  P(lathe([[0.198, 0.892], [0.205, 0.898], [0.145, 0.928], [0.075, 0.962], [0.02, 0.985], [0.001, 0.99]], 9), c, [0, 0, -0.004], [0.04, 0, 0], [0.97, 1, 1.03]),
  P(cyl(0.022, 0.026, 0.016, 6), GOLD, [0, 0.988, -0.004]),
  ...(cords ? [-1, 1].map(k => rod([k * 0.075, 0.89, 0.01], [k * 0.025, 0.79, 0.055], 0.006, ROPE, TILE.skin, 0.005, 3)) : []),
];
const eastHelm = () => [
  P(lathe([[0.132, 0.882], [0.112, 0.896], [0.106, 0.942], [0.074, 0.996], [0.024, 1.045], [0.012, 1.09], [0.001, 1.095]], 9), IRON, I, I, [0.95, 1, 1.04]),
  P(cyl(0.022, 0.032, 0.03, 6), GOLD, [0, 1.05, 0]),
  P(curvedPlate(0.24, 0.135, -0.088, 0.018, 4), '#3a2c26', [0, 0.832, -0.068], [0.24, 0, 0], ONE, TILE.roof),
  Q(cloth(cone(0.044, 0.12, 6)), '#ffffff', [0, 1.04, -0.028], [0.6, 0, 0], ONE, TILE.cloth),
];
/** an East Asian hip-and-gable tiled roof (paljak / xieshanding) with concave slopes and upturned corner eaves */
function curvedRoof(w, d, y0, h, flare = 0.08, lift = 0.055, c = '#ffffff', ridge = false) {
  if (LO) return [Q(loft([
    [[-w * 0.54, y0, -d * 0.54], [w * 0.54, y0, -d * 0.54], [w * 0.54, y0, d * 0.54], [-w * 0.54, y0, d * 0.54]],
    [[-w * 0.24, y0 + h, -0.03], [w * 0.24, y0 + h, -0.03], [w * 0.24, y0 + h, 0.03], [-w * 0.24, y0 + h, 0.03]],
  ], { closed: true, cap: true }), c, I, I, ONE, TILE.roof)];
  const rings = [-1, -0.52, 0, 0.52, 1].map(u => {
    const x = u * (w / 2 + flare), dy = u * u * lift, ef = d / 2 + flare * (0.6 + 0.4 * u * u);
    return [
      [x, y0 + dy, ef], [x, y0 + h * 0.42 + dy * 0.35, d * 0.24], [x * 0.68, y0 + h + u * u * 0.02, 0],
      [x, y0 + h * 0.42 + dy * 0.35, -d * 0.24], [x, y0 + dy, -ef], [x * 0.82, y0 - 0.015 + dy * 0.4, 0],
    ];
  });
  return [
    Q(loft(rings, { closed: true, cap: true }), c, I, I, ONE, TILE.roof),
    ...(ridge ? [
      P(bevelBox(w * 0.72, 0.035, 0.042, 0.008), '#3a3d42', [0, y0 + h + 0.015, 0]),
      ...[-1, 1].map(k => P(prism([[-0.025, 0], [0.025, 0], [0.01, 0.065], [-0.02, 0.05]], 0.036, 0), '#3a3d42', [k * w * 0.36, y0 + h + 0.02, 0], [0, HP, -k * 0.2])),
    ] : []),
  ];
}
const junkSail = (z, h, w, t, c = '#ffffff', y = 0.15) => [
  rod([0, y, z], [0, y + h, z], 0.028, WOOD, TILE.planks, 0.017, 5),
  rod([-w * 0.42, y + h * 0.88, z + 0.03], [w * 0.52, y + h * 0.96, z + 0.03], 0.015, WOOD, TILE.planks, 0.011, 4),
  Q(sailGeo(w * 0.86, w, t, w * 0.14, { nx: LO ? 2 : 3, ny: LO ? 1 : 3, roach: 0.02 }), c, [w * 0.05, y + h * 0.92, z + 0.035], [0, 0, 0.06], ONE, TILE.cloth),
  ...fine(() => [0.22, 0.46, 0.7, 0.94].map(f => rod(
    [-w * 0.44, y + h * 0.9 - t * f, z + 0.05 + Math.sin(f * 2.6) * w * 0.075],
    [w * 0.53, y + h * 0.95 - t * f, z + 0.05 + Math.sin(f * 2.6) * w * 0.075],
    0.007, '#c8a862', TILE.planks, 0.007, 3,
  ))),
];
/** an East Asian fortress gate tower (Sungnyemun / Ming city gate): battered granite base with hongyemun arch and two-tier curved tile pavilion */
function gateFort() {
  const out = walls('#c8c4bc', '#b0aba2', 0.26);
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = x * 0.42, cz = z * 0.42;
    out.push(
      LO ? P(box(0.24, 0.36, 0.24), '#c8c4bc', [cx, 0.18, cz], I, ONE, TILE.masonry)
        : P(loft([
          [[-0.135, 0, -0.135], [0.135, 0, -0.135], [0.135, 0, 0.135], [-0.135, 0, 0.135]],
          [[-0.112, 0.36, -0.112], [0.112, 0.36, -0.112], [0.112, 0.36, 0.112], [-0.112, 0.36, 0.112]],
        ], { closed: true, cap: true }), '#c8c4bc', [cx, 0, cz], I, ONE, TILE.masonry),
      Q(LO ? cone(0.18, 0.13, 4) : loft([
        [[-0.145, 0.36, -0.145], [0.145, 0.36, -0.145], [0.145, 0.36, 0.145], [-0.145, 0.36, 0.145]],
        [[-0.02, 0.49, -0.02], [0.02, 0.49, -0.02], [0.02, 0.49, 0.02], [-0.02, 0.49, 0.02]],
      ], { closed: true, cap: true }), '#eaeaea', LO ? [cx, 0.425, cz] : [cx, 0, cz], LO ? [0, Math.PI / 4, 0] : I, ONE, TILE.roof),
    );
  }
  if (!LO) out.push(
    P(bevelBox(0.28, 0.33, 0.14, 0.012), '#b8b3aa', [0, 0.165, 0.425], I, ONE, TILE.masonry),
    P(box(0.13, 0.18, 0.16), DARK, [0, 0.09, 0.43]),
    P(cyl(0.065, 0.065, 0.16, 8), DARK, [0, 0.18, 0.43], [HP, 0, 0]),
  );
  out.push(
    LO ? P(box(0.68, 0.38, 0.48), '#c8c4bc', [0, 0.19, -0.02], I, ONE, TILE.masonry)
      : P(loft([
        [[-0.36, 0, -0.26], [0.36, 0, -0.26], [0.36, 0, 0.26], [-0.36, 0, 0.26]],
        [[-0.31, 0.38, -0.22], [0.31, 0.38, -0.22], [0.31, 0.38, 0.22], [-0.31, 0.38, 0.22]],
      ], { closed: true, cap: true }), '#c8c4bc', [0, 0, -0.02], I, ONE, TILE.masonry),
    P(box(0.14, 0.21, 0.5), DARK, [0, 0.105, -0.02]),
    ...(LO ? [] : [
      P(cyl(0.07, 0.07, 0.5, 8), DARK, [0, 0.21, -0.02], [HP, 0, 0]),
      P(bevelBox(0.65, 0.04, 0.47, 0.008), '#b0aba2', [0, 0.39, -0.02], I, ONE, TILE.masonry),
    ]),
    P(bevelBox(0.52, 0.22, 0.34, 0.01), '#8a3326', [0, 0.52, -0.02], I, ONE, TILE.planks),
    ...fine(() => [
      ...[-0.23, -0.08, 0.08, 0.23].flatMap(x => [-0.175, 0.175].map(z => P(cyl(0.018, 0.02, 0.22, 6), '#7a291e', [x, 0.52, -0.02 + z], I, ONE, TILE.planks))),
      ...[-0.155, 0, 0.155].map(x => P(box(0.095, 0.11, 0.35), '#efe8d8', [x, 0.53, -0.02], I, ONE, TILE.skin)),
    ]),
    ...put(curvedRoof(0.62, 0.44, 0.61, 0.14, 0.08, 0.055, '#eaeaea', false), [0, 0, -0.02]),
    P(bevelBox(0.4, 0.18, 0.25, 0.01), '#8a3326', [0, 0.81, -0.02], I, ONE, TILE.planks),
    ...fine(() => [
      P(box(0.43, 0.032, 0.28), '#5a3a22', [0, 0.89, -0.02], I, ONE, TILE.planks),
      ...[-0.11, 0.11].map(x => P(box(0.085, 0.09, 0.26), '#efe8d8', [x, 0.81, -0.02], I, ONE, TILE.skin)),
    ]),
    ...put(curvedRoof(0.48, 0.33, 0.89, 0.18, 0.085, 0.065, '#ffffff', true), [0, 0, -0.02]),
    ...standard(-0.02),
  );
  return out;
}
const OSTASIEN = {
  // an ashigaru spearman: lacquered jingasa war hat, okegawa-do cuirass with kusazuri tassets, plain team sashimono and long nagae-yari spear
  soldier: () => LO ? [
    ...plain('#2a2625', SKIN, '#3b3834', 0.31),
    P(cone(0.21, 0.09, 4), '#2a2625', [0, 0.95, 0], [0, Math.PI / 4, 0]),
    Q(cloth(box(0.03, 0.28, 0.15)), '#ffffff', [0, 0.88, -0.15], I, ONE, TILE.cloth),
    P(box(0.03, 0.03, 1.55), WOOD, [0.12, 0.62, 0.45], [-0.28, -0.12, 0], ONE, TILE.planks),
  ] : [
    ...man({
      hem: 0.29, flare: 0.185, leg: '#3b3834', shoe: DARK, stride: 0.06, belt: '#c8b88a', chest: '#2c292b', cloth: '#ffffff', sleeve: '#dedede',
      right: [[0.23, 0.52, -0.03], [0.15, 0.525, 0.085]], left: [[-0.19, 0.55, 0.1], [0.1, 0.585, 0.325]],
    }),
    ...[-0.082, 0.082].map((x, i) => P(cyl(0.044, 0.038, 0.15, 6), '#2c292b', [x, 0.15, i ? 0.06 : -0.06])),
    ...[[0, 0.115, 0], [0, -0.115, Math.PI], [0.145, 0, HP], [-0.145, 0, -HP]].map(([x, z, ry]) => P(curvedPlate(0.16, 0.11, 0.02, 0.016, 3), '#2c292b', [x, 0.41, z], [0.22, ry, 0], ONE, TILE.roof)),
    ...[-1, 1].map(k => P(curvedPlate(0.1, 0.09, 0.025, 0.016, 3), '#383436', [k * 0.18, 0.7, 0], [0, k * HP, -k * 0.35], ONE, TILE.roof)),
    ...jingasa('#2a2625'),
    rod([0, 0.52, -0.145], [0, 1.18, -0.165], 0.011, '#b89858', TILE.planks, 0.009, 4),
    rod([0, 1.17, -0.165], [0, 1.17, -0.34], 0.009, '#b89858', TILE.planks, 0.008, 4),
    Q(bannerGeo(0.17, 0.34, 0.028, 3, 0.01), '#ffffff', [0, 0.99, -0.17], [0, HP, 0], ONE, TILE.cloth),
    rod([0.23, 0.43, -0.32], [-0.07, 0.79, 1.18], 0.014, '#b88f52', TILE.planks, 0.0125, 5),
    P(bar([-0.052, 0.768, 1.09], [-0.07, 0.79, 1.18], 0.016, 0.018, 5), GOLD),
    P(box(0.065, 0.014, 0.016), IRON, [-0.068, 0.788, 1.17], [0.23, -0.2, 0]),
    P(bar([-0.07, 0.79, 1.18], [-0.104, 0.83, 1.35], 0.022, 0.002, 4), STEEL),
    P(bar([0.242, 0.415, -0.38], [0.23, 0.43, -0.32], 0.004, 0.015, 4), IRON),
    rod([-0.15, 0.48, 0.1], [-0.175, 0.35, -0.22], 0.016, '#1e1b1a', TILE.skin, 0.012, 5),
  ],
  // a teppo ashigaru arquebusier: jingasa war hat, lacquered breastplate over team kosode, cartridge box and tanegashima snap-matchlock
  soldier2: () => LO ? [
    ...plain('#2a2625', SKIN, '#3b3834', 0.31),
    P(cone(0.2, 0.09, 4), '#2a2625', [0, 0.95, 0], [0, Math.PI / 4, 0]),
    P(box(0.036, 0.046, 0.96), WOOD, [0.06, 0.66, 0.4], I, ONE, TILE.planks),
  ] : [
    ...man({
      hem: 0.3, flare: 0.185, leg: '#3b3834', shoe: DARK, stride: 0.065, belt: '#c8b88a', chest: '#363235', cloth: '#ffffff', sleeve: '#e4e4e4',
      right: aimR, left: aimL,
    }),
    ...[-0.082, 0.082].map((x, i) => P(cyl(0.044, 0.038, 0.15, 5), '#2c292b', [x, 0.15, i ? 0.065 : -0.065])),
    ...jingasa('#38302b', false),
    rod([0.1, 0.635, 0.04], [0.08, 0.655, 0.24], 0.026, '#7a4424', TILE.planks, 0.019, 5),
    rod([0.08, 0.655, 0.23], [0.044, 0.68, 0.78], 0.017, '#7a4424', TILE.planks, 0.012, 5),
    rod([0.08, 0.664, 0.22], [0.04, 0.692, 0.88], 0.0125, '#4e545a', TILE.plate, 0.0115, 5),
    P(bar([0.042, 0.69, 0.84], [0.04, 0.692, 0.88], 0.015, 0.016, 5), IRON),
    P(box(0.012, 0.03, 0.075), GOLD, [0.092, 0.66, 0.25]),
    P(box(0.09, 0.08, 0.048), '#241f1e', [0.145, 0.42, 0.06], [0, -0.3, 0], ONE, TILE.skin),
  ],
  // an East Asian brigandine cavalryman (dingjia / dujeonggap): peaked iron helmet with nape flaps & tassel, gilt chest mirror, composite bow and sabre
  rider: () => [
    ...horse('#6e4429'),
    ...seated(eastHelm(), {
      hat: IRON, skin: SKIN, leg: '#383432', shoe: DARK, belt: GOLD, cloth: '#ffffff', sleeve: '#e2e2e2',
      right: [[0.28, 0.66, -0.06], [0.1, 0.67, 0.1]], left: [[-0.14, 0.66, 0.2], [-0.07, 0.67, 0.4]],
    }),
    ...put([...bow([-0.06, 0.67, 0.42], [0.08, 0.68, 0.11], 0.37)], [0, 0.45, -0.06]),
    ...(LO ? [P(cone(0.11, 0.15, 4), IRON, [0, 1.44, -0.06])] : []),
    ...fine(() => [
      P(cyl(0.065, 0.065, 0.018, 8).rotateX(HP), GOLD, [0, 1.07, 0.075]),
      ...[-1, 1].map(k => Q(curvedPlate(0.125, 0.105, 0.032, 0.018, 3, [0.64, 0.95]), '#dcdcdc', [k * 0.182, 1.155, -0.06], [0, k * HP, -k * 0.38], ONE, TILE.cloth)),
      ...[-1, 1].map(k => Q(curvedPlate(0.15, 0.18, 0.032, 0.018, 3, [0.64, 0.95]), '#eaeaea', [k * 0.185, 0.82, -0.02], [0.22, k * HP, -k * 0.4], ONE, TILE.cloth)),
      P(cyl(0.048, 0.036, 0.31, 6), LEATHER, [0.19, 0.87, -0.14], [-0.42, 0, -0.25], ONE, TILE.skin),
      rod([-0.19, 0.9, -0.12], [-0.23, 0.72, 0.18], 0.016, '#2a221e', TILE.skin, 0.013, 5),
      P(cyl(0.028, 0.028, 0.014, 6).rotateX(HP - 0.5), GOLD, [-0.185, 0.92, -0.15]),
    ]),
  ],
  // a Joseon/Ming bronze chongtong cannon with bamboo-node reinforcing rings on a two-wheeled cart carriage with daejanggunjeon bolt
  gun: () => LO ? [
    P(cyl(0.25, 0.25, 0.05, 8).rotateZ(HP), WOOD, [-0.32, 0.25, 0], I, ONE, TILE.planks),
    P(cyl(0.25, 0.25, 0.05, 8).rotateZ(HP), WOOD, [0.32, 0.25, 0], I, ONE, TILE.planks),
    P(box(0.42, 0.09, 1.02), WOOD, [0, 0.2, -0.26], [0.2, 0, 0], ONE, TILE.planks),
    Q(box(0.52, 0.3, 0.04), '#ffffff', [0, 0.42, 0.14], [-0.15, 0, 0], ONE, TILE.planks),
    P(cyl(0.072, 0.088, 0.92, 6), BRONZE, [0, 0.45, 0.26], [HP - 0.08, 0, 0]),
  ] : [
    ...wheel(-0.33, 0.245), ...wheel(0.33, 0.245),
    rod([-0.36, 0.27, 0], [0.36, 0.27, 0], 0.032, IRON),
    ...[-0.17, 0.17].map(x => P(bevelBox(0.058, 0.062, 1.18, 0.01), LOG, [x, 0.16, -0.26], [0.22, 0, 0], ONE, TILE.planks)),
    P(bevelBox(0.48, 0.065, 0.56, 0.01), WOOD, [0, 0.3, 0.02], [-0.08, 0, 0], ONE, TILE.planks),
    ...[-0.12, 0.12].map(x => Q(bevelBox(0.062, 0.18, 0.54, 0.01), '#ffffff', [x, 0.39, 0.04], [-0.08, 0, 0], ONE, TILE.planks)),
    ...[-0.18, 0.18].map(x => Q(bevelBox(0.18, 0.28, 0.034, 0.008), '#eaeaea', [x, 0.47, 0.18], [-0.18, 0, 0], ONE, TILE.planks)),
    P(lathe([[0.001, -0.28], [0.058, -0.27], [0.068, -0.06], [0.084, -0.02], [0.078, 0.62], [0.098, 0.66], [0.096, 0.7], [0.052, 0.7], [0.052, 0.6], [0.001, 0.6]], 10), BRONZE, [0, 0.44, 0.02], [HP - 0.08, 0, 0]),
    ...[-0.14, 0.02, 0.15, 0.28, 0.41, 0.54].map(s => P(cyl(0.09, 0.09, 0.024, 9), tint(BRONZE, 1.08), [0, 0.44 + s * 0.08, 0.02 + s * 0.997], [HP - 0.08, 0, 0])),
    ...[-0.08, 0.22].map(z => P(box(0.28, 0.13, 0.032), IRON, [0, 0.43, z], [-0.08, 0, 0])),
    ...flag([-0.22, 0.33, -0.18], 0.68, 0.3),
    rod([0.42, 0.035, -0.44], [0.42, 0.035, 0.28], 0.022, LOG, TILE.planks, 0.02, 5),
    P(cone(0.034, 0.11, 4).rotateX(HP), IRON, [0.42, 0.035, 0.33]),
    P(box(0.085, 0.012, 0.11), IRON, [0.42, 0.035, -0.38]),
    P(cyl(0.068, 0.062, 0.13, 7), '#5a3222', [-0.44, 0.065, -0.24], I, ONE, TILE.planks),
  ],
  // a Joseon hwacha fire-cart: spoked cart with parallel shafts, honeycombed singijeon launcher box bristling with rocket-arrows, team shields & pennons
  tank: () => LO ? [
    P(cyl(0.25, 0.25, 0.05, 8).rotateZ(HP), WOOD, [-0.36, 0.25, 0.04], I, ONE, TILE.planks),
    P(cyl(0.25, 0.25, 0.05, 8).rotateZ(HP), WOOD, [0.36, 0.25, 0.04], I, ONE, TILE.planks),
    P(box(0.54, 0.08, 1.15), WOOD, [0, 0.2, -0.22], [0.2, 0, 0], ONE, TILE.planks),
    Q(box(0.64, 0.3, 0.04), '#ffffff', [0, 0.42, 0.22], [-0.15, 0, 0], ONE, TILE.planks),
    P(box(0.58, 0.4, 0.32), LOG, [0, 0.68, 0.06], [-0.32, 0, 0], ONE, TILE.planks),
    P(box(0.52, 0.34, 0.08), DARK, [0, 0.73, 0.22], [-0.32, 0, 0]),
    ...flag([-0.27, 0.84, -0.02], 0.56, 0.32),
  ] : [
    ...wheel(-0.37, 0.255, 0.04), ...wheel(0.37, 0.255, 0.04),
    rod([-0.41, 0.28, 0.04], [0.41, 0.28, 0.04], 0.034, IRON),
    P(bevelBox(0.62, 0.075, 0.64, 0.012), WOOD, [0, 0.32, 0.04], I, ONE, TILE.planks),
    ...[-0.22, 0.22].map(x => P(bevelBox(0.06, 0.065, 1.24, 0.01), LOG, [x, 0.17, -0.26], [0.23, 0, 0], ONE, TILE.planks)),
    rod([-0.26, 0.05, -0.8], [0.26, 0.05, -0.8], 0.024, WOOD),
    ...[-0.22, 0.22].map(x => rod([x, 0.31, 0.3], [x, 0.02, 0.34], 0.024, LOG)),
    ...[-0.27, 0.27].flatMap(x => [rod([x, 0.34, 0.04], [x, 0.78, 0.04], 0.034, LOG), rod([x, 0.34, -0.2], [x, 0.7, 0.04], 0.026, WOOD)]),
    Q(curvedPlate(0.66, 0.28, 0.06, 0.028, 4, [0.64, 0.95]), '#ffffff', [0, 0.43, 0.31], [-0.2, 0, 0], ONE, TILE.cloth),
    ...[-0.315, 0.315].map(x => Q(cloth(bevelBox(0.036, 0.38, 0.36, 0.008)), '#eaeaea', [x, 0.69, 0.06], [-0.32, 0, 0], ONE, TILE.cloth)),
    Q(cloth(bevelBox(0.62, 0.04, 0.36, 0.008)), '#ffffff', [0, 0.88, 0.0], [-0.32, 0, 0], ONE, TILE.cloth),
    P(bevelBox(0.59, 0.38, 0.34, 0.014), LOG, [0, 0.68, 0.06], [-0.32, 0, 0], ONE, TILE.planks),
    P(box(0.53, 0.32, 0.355), DARK, [0, 0.68, 0.06], [-0.32, 0, 0], ONE, TILE.track),
    ...[-0.08, 0, 0.08].map(dy => P(box(0.54, 0.016, 0.02), WOOD, [0, 0.68 + dy * 0.95, 0.23 - dy * 0.31], [-0.32, 0, 0], ONE, TILE.planks)),
    ...[-0.1, 0, 0.1].flatMap(ry => [-0.19, -0.095, 0, 0.095, 0.19].flatMap(rx => [
      rod([rx, 0.68 + ry * 0.949 + 0.05 * 0.315, 0.06 - ry * 0.315 + 0.05 * 0.949], [rx, 0.68 + ry * 0.949 + 0.42 * 0.315, 0.06 - ry * 0.315 + 0.42 * 0.949], 0.011, '#d8c08a', TILE.planks, 0.008, 4),
      P(cone(0.017, 0.055, 3).rotateX(HP - 0.32), IRON, [rx, 0.68 + ry * 0.949 + 0.44 * 0.315, 0.06 - ry * 0.315 + 0.44 * 0.949]),
    ])),
    ...flag([-0.28, 0.84, -0.04], 0.56, 0.3),
    ...flag([0.28, 0.84, -0.04], 0.56, 0.3),
  ],
  // an East Asian four-post siege catapult (sizhupao / huihuipao): truncated-pyramid timber frame, sloped front fangpai shield, throwing beam & stone shot
  engine: () => [
    ...[-0.4, 0.4].map(x => P(bevelBox(0.11, 0.11, 1.24, 0.012), LOG, [x, 0.055, 0], I, ONE, TILE.planks)),
    ...[-0.54, 0.54].map(z => P(bevelBox(0.9, 0.1, 0.11, 0.012), WOOD, [0, 0.05, z], I, ONE, TILE.planks)),
    ...[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([kx, kz]) => rod([kx * 0.38, 0.09, kz * 0.46], [kx * 0.26, 1.06, kz * 0.24], 0.044, LOG, TILE.planks, 0.038, 5)),
    ...[-0.26, 0.26].map(x => P(bevelBox(0.085, 0.085, 0.58, 0.01), WOOD, [x, 1.06, 0], I, ONE, TILE.planks)),
    ...[-0.24, 0.24].map(z => P(bevelBox(0.6, 0.08, 0.085, 0.01), LOG, [0, 1.06, z], I, ONE, TILE.planks)),
    rod([-0.34, 1.11, 0.04], [0.34, 1.11, 0.04], 0.034, IRON),
    P(bar([0, 0.9, 0.34], [0, 1.74, -0.86], 0.052, 0.025, 6), '#b88f52', I, I, ONE, TILE.planks),
    ...[-0.08, 0.08].map(x => rod([x, 0.9, 0.34], [x, 0.66, 0.34], 0.016, IRON)),
    P(bevelBox(0.3, 0.28, 0.26, 0.012), LOG, [0, 0.52, 0.34], I, ONE, TILE.planks),
    Q(curvedPlate(0.84, 0.62, 0.06, 0.028, LO ? 2 : 4, [0.64, 0.95]), '#ffffff', [0, 0.42, 0.44], [-0.26, 0, 0], ONE, TILE.cloth),
    ...[-0.36, 0.36].map(x => Q(cloth(box(0.028, 0.34, 0.68)), '#eaeaea', [x, 0.38, -0.02], [0, 0, -Math.sign(x) * 0.12], ONE, TILE.cloth)),
    ...flag([0.26, 1.1, 0.24], 0.62, 0.32),
    ...fine(() => [
      ...[-0.32, 0.32].flatMap(x => [rod([x, 0.56, -0.35], [x, 0.56, 0.35], 0.026, WOOD), rod([x * 1.12, 0.12, -0.44], [x * 0.84, 1.02, 0.22], 0.022, WOOD)]),
      rod([0, 1.73, -0.85], [0, 1.24, -0.82], 0.008, ROPE, TILE.skin, 0.008, 3),
      P(new THREE.IcosahedronGeometry(0.085, 0), STONE2, [0, 1.2, -0.82], I, ONE, TILE.masonry),
      ...[[-0.54, -0.34, 0.08], [-0.63, -0.22, 0.08], [-0.58, -0.28, 0.19]].map(([x, z, y]) => P(new THREE.IcosahedronGeometry(0.082, 0), STONE, [x, y, z], I, ONE, TILE.masonry)),
    ]),
  ],
  // a Ming seagoing junk: squared transom bow, overhanging stern poop cabin, axial rudder, watertight bulkhead ribs and two battened lug sails
  boat: () => [
    ...hull([[-1.2, 0.2], [-0.95, 0.35], [-0.25, 0.41], [0.5, 0.38], [1.0, 0.24], [1.22, 0.11]], -0.11, 0.31, '#8c5a32', { sheer: 0.18, floor: 0.15, rim: '#b48854', tuck: 0.74 }),
    ...strake(0.39, 0.23, 0.075, 1.36, -0.02),
    P(bevelBox(0.54, 0.24, 0.52, 0.012), '#7a4c28', [0, 0.46, -0.96], I, ONE, TILE.planks),
    Q(bevelBox(0.6, 0.045, 0.56, 0.01), '#eaeaea', [0, 0.59, -0.96], [0.05, 0, 0], ONE, TILE.roof),
    P(bevelBox(0.32, 0.14, 0.22, 0.01), '#7a4c28', [0, 0.38, 1.11], [-0.2, 0, 0], ONE, TILE.planks),
    ...junkSail(-0.06, 1.38, 0.86, 0.86, '#ffffff', 0.15),
    ...junkSail(0.76, 1.02, 0.62, 0.62, '#eaeaea', 0.22),
    ...flag([0, 0.61, -1.2], 0.62, 0.34),
    ...fine(() => [
      P(prism([[-0.2, -0.1], [0, -0.1], [0.02, 0.34], [-0.12, 0.32]], 0.032, 0), '#5e391d', [0, 0, -1.21], I, ONE, TILE.planks),
      ...[-0.45, 0.18, 0.62].map(z => P(box(0.64, 0.028, 0.055), WOOD, [0, 0.165, z], I, ONE, TILE.planks)),
      P(box(0.46, 0.08, 0.02), '#efe4c8', [0, 0.5, -1.225]),
      ...[-1, 1].map(k => rod([k * 0.35, 0.3, -0.1], [0, 1.44, -0.06], 0.006, ROPE, TILE.skin, 0.006, 3)),
      ...[-1, 1].map(k => P(cyl(0.045, 0.045, 0.016, 7).rotateZ(HP), '#f6efe0', [k * 0.19, 0.32, 1.02])),
    ]),
  ],
  // a Joseon geobukseon / panokseon turtle warship: boxed broadside cannon deck, sweeps, vaulted spiked carapace roof and sculpted dragon-head prow
  warship: () => {
    const shell = loft([[-1.54, 0.72, 0.72], [-1.05, 0.98, 0.96], [0, 1.04, 1], [1.05, 0.98, 0.96], [1.54, 0.74, 0.74]].map(([z, sx, sy]) => [
      [-0.5 * sx, 0.57, z], [-0.36 * sx, 0.57 + 0.21 * sy, z], [-0.11 * sx, 0.57 + 0.31 * sy, z],
      [0.11 * sx, 0.57 + 0.31 * sy, z], [0.36 * sx, 0.57 + 0.21 * sy, z], [0.5 * sx, 0.57, z],
    ]), { closed: true, cap: true });
    return [
      ...hull([[-1.78, 0.24], [-1.45, 0.4], [-0.4, 0.47], [0.65, 0.45], [1.4, 0.32], [1.78, 0.15]], -0.12, 0.36, '#6e4726', { sheer: 0.14, floor: 0.3, rim: '#8f6239', tuck: 0.8 }),
      ...strake(0.455, 0.26, 0.085, 2.2, -0.04),
      ...oars(8, -1.15, 0.95, 0.45, 0.23, 0.56),
      P(bevelBox(0.96, 0.22, 2.96, 0.016), '#7e522d', [0, 0.47, 0], I, ONE, TILE.planks),
      ...[-1, 1].flatMap(k => (LO ? [-0.6, 0.5] : [-1.1, -0.66, -0.22, 0.22, 0.66, 1.1]).flatMap(z => [
        P(box(0.03, 0.075, 0.09), DARK, [k * 0.482, 0.48, z]),
        ...fine(() => [rod([k * 0.45, 0.48, z], [k * 0.58, 0.485, z], 0.024, BRONZE, TILE.plate, 0.02, 5)]),
      ])),
      Q(shell, '#e2e2e2', I, I, ONE, TILE.roof),
      P(bevelBox(0.09, 0.04, 2.86, 0.008), IRON, [0, 0.88, 0]),
      ...(LO ? [
        rod([0, 0.52, 1.5], [0, 0.94, 1.84], 0.085, '#7e522d', TILE.planks, 0.065, 5),
        P(box(0.18, 0.16, 0.3), GOLD, [0, 0.96, 1.92]),
        rod([0, 0.5, -1.52], [0, 0.92, -1.96], 0.06, '#6e4726', TILE.planks, 0.025, 4),
      ] : [
        ...[-0.95, -0.32, 0.32, 0.95].map(z => P(curvedPlate(0.98, 0.04, 0.27, 0.026, 4), IRON, [0, 0.745, z], [-HP, 0, 0])),
        ...[-0.75, -0.25, 0.25, 0.75].flatMap(z => [-0.34, -0.17, 0.17, 0.34].map(x => P(cone(0.018, 0.075, 4), IRON, [x, Math.abs(x) > 0.25 ? 0.77 : 0.86, z], [0, 0, -x * 0.9]))),
        P(tube([[0, 0.48, 1.46, 0.105], [0, 0.72, 1.68, 0.088], [0, 0.95, 1.78, 0.078]], 7), '#7e522d', I, I, ONE, TILE.planks),
        P(bevelBox(0.17, 0.1, 0.28, 0.015), GOLD, [0, 1.0, 1.88]),
        P(bevelBox(0.15, 0.065, 0.24, 0.01), '#b8883b', [0, 0.9, 1.87], [0.18, 0, 0]),
        P(cyl(0.036, 0.042, 0.18, 6).rotateX(HP), BRONZE, [0, 0.95, 1.94]),
        ...[-1, 1].flatMap(k => [
          P(cone(0.02, 0.13, 4), IVORY, [k * 0.065, 1.08, 1.76], [-0.7, 0, -k * 0.25]),
          P(ball(0.022, 5, 4), '#fff0a8', [k * 0.078, 1.02, 1.88]),
        ]),
        Q(cloth(prism([[-0.08, 0], [0.08, 0], [-0.04, 0.14]], 0.03, 0)), '#ffffff', [0, 1.03, 1.74], I, ONE, TILE.cloth),
        P(cyl(0.11, 0.11, 0.03, 8).rotateX(HP), BRONZE, [0, 0.44, 1.68]),
        P(tube([[0, 0.46, -1.48, 0.08], [0, 0.72, -1.78, 0.055], [0, 0.98, -2.0, 0.024]], 6), '#6e4726', I, I, ONE, TILE.planks),
        ...flag([0, 0.85, 0.85], 0.52, 0.26),
      ]),
      ...flag([0, 0.88, -1.24], 0.82, 0.44),
    ];
  },
  fort: () => gateFort(),
  bomber: eagle,
};

// === space ===
// The stars' own pieces, nobody's history: pressure suits, beam guns, rovers, a domed base, ships without sails or water.
const HULL = '#dfe5ea', HULL2 = '#b4bec8', JOINT = '#4b535c', VISOR = '#f0b24a', GLASS = '#8fd6ee', BEAM = '#7fe9ff', JET = '#ffb45e';
/** an engine's bell with its glow, the jet towards -z */
const bell = (x, y, z, r = 0.1) => [P(lathe([[r * 0.45, 0.16], [r * 0.62, 0.06], [r, -0.08], [r * 0.8, -0.07], [0.001, -0.02]], 10).rotateX(HP), JOINT, [x, y, z]), P(cyl(r * 0.74, r * 0.74, 0.02, 8).rotateX(HP), JET, [x, y, z - 0.055])];
/** a beam rifle held at the hip, its muzzle at [0.125, 0.515, 0.7] */
const beamRifle = () => [
  P(bevelBox(0.05, 0.085, 0.3, 0.012), JOINT, [0.125, 0.5, 0.2]), P(bevelBox(0.036, 0.05, 0.2, 0.008), HULL, [0.125, 0.52, 0.4]),
  P(cyl(0.013, 0.016, 0.22, 6).rotateX(HP), JOINT, [0.125, 0.515, 0.58]), P(cyl(0.024, 0.024, 0.035, 6).rotateX(HP), BEAM, [0.125, 0.515, 0.68]),
  ...fine(() => [P(box(0.02, 0.035, 0.1), BEAM, [0.153, 0.505, 0.24]), P(box(0.03, 0.09, 0.04), JOINT, [0.125, 0.43, 0.16])]),
];
/** a man in a pressure suit: white limbs, the body and the shoulders in the owner's colour, a round helmet with a golden visor */
function astronaut(v) {
  if (LO) return [
    P(box(0.26, 0.34, 0.17), HULL, [0, 0.17, 0]), Q(box(0.38, 0.36, 0.25), '#ffffff', [0, 0.51, 0]), P(box(0.27, 0.26, 0.26), HULL, [0, 0.83, 0]),
    P(box(0.2, 0.13, 0.03), VISOR, [0, 0.84, 0.135]), P(box(0.26, 0.32, 0.12), HULL2, [0, 0.56, -0.18]), P(box(0.05, 0.07, 0.6), JOINT, [0.14, 0.5, 0.36]),
  ];
  const st = v ? 0.07 : 0.03, arm = (k, e, h) => [P(tube([[k * 0.18, 0.66, 0, 0.07], [...e, 0.06], [...h, 0.046]], 8), HULL), P(ball(0.052, 7, 5), JOINT, h)];
  return [
    ...[-1, 1].flatMap(k => { const z = k * st; return [
      P(tube([[k * 0.085, 0.42, 0, 0.088], [k * 0.095, 0.24, z * 0.7 + 0.02, 0.074], [k * 0.095, 0.1, z, 0.066]], 8), HULL), P(cyl(0.077, 0.077, 0.035, 8), JOINT, [k * 0.095, 0.25, z * 0.7 + 0.015]),
      P(bevelBox(0.125, 0.1, 0.225, 0.028), JOINT, [k * 0.095, 0.05, z + 0.03]), P(box(0.13, 0.022, 0.235), HULL2, [k * 0.095, 0.012, z + 0.03])]; }),
    Q(lathe([[0.001, 0.34], [0.15, 0.35], [0.172, 0.42], [0.165, 0.5], [0.196, 0.62], [0.185, 0.7], [0.12, 0.745], [0.001, 0.75]], 12), '#ffffff', I, I, [1, 1, 0.82]),
    P(cyl(0.171, 0.171, 0.035, 12), JOINT, [0, 0.45, 0], I, [1, 1, 0.82]), P(bevelBox(0.15, 0.1, 0.05, 0.012), HULL, [0, 0.585, 0.15]),
    P(box(0.04, 0.02, 0.012), BEAM, [-0.035, 0.6, 0.18]), P(box(0.02, 0.02, 0.012), '#e2574a', [0.03, 0.6, 0.18]),
    ...[-1, 1].map(k => Q(ball(0.088, 8, 6), '#e4e4e4', [k * 0.185, 0.675, 0])),
    ...arm(1, [0.255, 0.53, 0.02], [0.14, 0.47, 0.18]), ...arm(-1, [-0.22, 0.54, 0.12], [0.085, 0.49, 0.36]),
    P(cyl(0.125, 0.14, 0.045, 12), HULL2, [0, 0.755, 0]), P(ball(0.162, 14, 10), HULL, [0, 0.872, 0]), P(ball(0.142, 12, 8), VISOR, [0, 0.876, 0.042], I, [0.96, 0.8, 0.96]),
    P(bevelBox(0.3, 0.37, 0.15, 0.03), HULL2, [0, 0.58, -0.205]), ...[-0.07, 0.07].map(x => P(cyl(0.05, 0.05, 0.3, 8), HULL, [x, 0.59, -0.285])), Q(box(0.16, 0.05, 0.02), '#ffffff', [0, 0.72, -0.285]),
    ...(v ? [rod([0.12, 0.74, -0.2], [0.12, 1.12, -0.22], 0.008, JOINT, TILE.plate, 0.005), P(ball(0.02, 5, 4), BEAM, [0.12, 1.13, -0.22])] : [P(cyl(0.032, 0.032, 0.08, 7).rotateX(HP), JOINT, [-0.165, 0.93, 0.02]), P(cyl(0.026, 0.026, 0.02, 7).rotateX(HP), '#fff6c8', [-0.165, 0.93, 0.065])]),
    ...beamRifle(),
  ];
}
/** a landing leg from the hull down to its pad */
const strut = (x, y, z, out = 0.12) => { const fx = x + Math.sign(x) * out, fz = z + Math.sign(z) * out * 0.5; return [rod([x, y, z], [fx, 0.03, fz], 0.022, JOINT, TILE.plate, 0.018), P(cyl(0.06, 0.075, 0.03, 8), HULL2, [fx, 0.015, fz])]; };
const WELTRAUM = {
  soldier: () => astronaut(0),
  soldier2: () => astronaut(1),
  // five armies: a beam gun on three legs, its coils along the barrel
  gun: () => [
    ...[[0, 0.52], [2.1, 0.5], [-2.1, 0.5]].flatMap(([a, r]) => [rod([0, 0.36, 0], [Math.sin(a) * r, 0.03, -Math.cos(a) * r], 0.035, JOINT, TILE.plate, 0.026, 6), P(cyl(0.07, 0.085, 0.035, 8), HULL2, [Math.sin(a) * r, 0.018, -Math.cos(a) * r])]),
    P(cyl(0.13, 0.16, 0.12, 10), HULL2, [0, 0.36, 0]), Q(bevelBox(0.36, 0.25, 0.46, 0.05), '#ffffff', [0, 0.54, -0.06]), P(bevelBox(0.2, 0.12, 0.2, 0.03), HULL, [0, 0.68, -0.14]),
    P(cyl(0.048, 0.062, 0.74, 10).rotateX(HP), HULL, [0, 0.54, 0.42]), ...[0.26, 0.4, 0.54, 0.68].slice(0, LO ? 2 : 4).map(z => P(cyl(0.088, 0.088, 0.04, 10).rotateX(HP), JOINT, [0, 0.54, z])), P(cyl(0.056, 0.04, 0.05, 10).rotateX(HP), BEAM, [0, 0.54, 0.8]),
    ...fine(() => [P(box(0.02, 0.06, 0.26), BEAM, [0.185, 0.54, -0.06]), P(box(0.02, 0.06, 0.26), BEAM, [-0.185, 0.54, -0.06]), rod([-0.1, 0.72, -0.2], [-0.1, 1.0, -0.24], 0.008, JOINT, TILE.plate)]),
  ],
  // ten armies: a rover on six wheels with a turret
  tank: () => [
    ...[-0.36, 0.36].flatMap(x => [-0.42, 0, 0.42].flatMap(z => [P(cyl(0.155, 0.155, 0.15, LO ? 6 : 12).rotateZ(HP), JOINT, [x, 0.155, z], I, ONE, TILE.track), ...fine(() => [P(cyl(0.07, 0.085, 0.17, 8).rotateZ(HP), HULL2, [x, 0.155, z])])])),
    Q(LO ? box(0.5, 0.2, 1.1) : prism([[-0.6, 0.2], [-0.56, 0.36], [0.26, 0.4], [0.56, 0.3], [0.64, 0.2], [0.5, 0.13], [-0.5, 0.13]], 0.5, 0.03), '#ffffff', LO ? [0, 0.28, 0] : I),
    P(bevelBox(0.66, 0.05, 0.92, 0.018), HULL, [0, 0.335, -0.04]), P(LO ? box(0.36, 0.1, 0.16) : prism([[0.22, 0.38], [0.3, 0.47], [0.4, 0.46], [0.53, 0.33]], 0.36, 0.015), GLASS, LO ? [0, 0.38, 0.4] : I),
    ...fine(() => [...[-0.17, 0.17].map(x => P(ball(0.034, 6, 4), '#fff6c8', [x, 0.25, 0.61])), P(bevelBox(0.4, 0.1, 0.22, 0.02), HULL2, [0, 0.41, -0.48]), ...[-0.12, 0, 0.12].map(x => P(box(0.05, 0.02, 0.16), JET, [x, 0.465, -0.48]))]),
  ],
  turret: () => [
    P(cyl(0.2, 0.22, 0.05, 10), JOINT, [0, 0.39, -0.08]), Q(LO ? box(0.38, 0.17, 0.42) : lathe([[0.001, 0.41], [0.22, 0.412], [0.225, 0.47], [0.17, 0.55], [0.001, 0.58]], 12), '#ffffff', LO ? [0, 0.49, -0.08] : [0, 0, -0.08], I, [1, 1, 1.15]),
    ...[-0.07, 0.07].flatMap(x => [P(cyl(0.026, 0.034, 0.62, 8).rotateX(HP), HULL, [x, 0.48, 0.42]), P(cyl(0.036, 0.03, 0.05, 8).rotateX(HP), BEAM, [x, 0.48, 0.73])]),
    ...fine(() => [P(lathe([[0.001, 0], [0.09, 0.03], [0.1, 0.045], [0.001, 0.02]], 10), HULL2, [0, 0.64, -0.18], [0.7, 0, 0]), rod([0, 0.56, -0.18], [0, 0.65, -0.18], 0.012, JOINT, TILE.plate)]),
  ],
  // the base: a dome of glass on a round plinth, four pods at its locks, a mast with the owner's flag
  fort: () => [
    P(cyl(0.56, 0.6, 0.09, LO ? 8 : 24), HULL2, [0, 0.045, 0]), Q(new THREE.CylinderGeometry(0.45, 0.47, 0.17, LO ? 8 : 24, 1), '#ffffff', [0, 0.165, 0]),
    P(dome(0.4, 18), GLASS, [0, 0.24, 0], I, [1, 0.94, 1]), P(cyl(0.425, 0.44, 0.035, LO ? 8 : 24), HULL, [0, 0.255, 0]),
    ...fine(() => [0, 1, 2, 3].map(i => P(new THREE.TorusGeometry(0.403, 0.014, 5, 24, Math.PI), HULL, [0, 0.24, 0], [0, i * Math.PI / 4, 0], [1, 0.94, 1]))),
    ...[[1, 1], [-1, 1], [1, -1], [-1, -1]].flatMap(([x, z]) => [P(cyl(0.12, 0.135, 0.3, LO ? 5 : 12), HULL, [x * 0.43, 0.15, z * 0.43]), Q(dome(0.135, 10), '#ffffff', [x * 0.43, 0.3, z * 0.43]), ...fine(() => [P(cyl(0.139, 0.139, 0.03, 12), JOINT, [x * 0.43, 0.22, z * 0.43]), P(box(0.07, 0.05, 0.02), BEAM, [x * 0.43, 0.13, z * 0.43 + z * 0.128])])]),
    P(bevelBox(0.22, 0.2, 0.2, 0.03), HULL, [0, 0.14, 0.5]), P(box(0.12, 0.13, 0.02), JOINT, [0, 0.11, 0.605]),
    P(cyl(0.013, 0.02, 1.05, 5), JOINT, [0, 1.1, 0]), P(ball(0.034, 6, 4), BEAM, [0, 1.65, 0]), Q(bannerGeo(0.46, 0.27, 0.045, LO ? 2 : 4), '#ffffff', [0.016, 1.47, 0]),
  ],
  // what circles over fifty armies and more: a cruiser
  bomber: () => [
    P(LO ? box(0.3, 0.16, 1.3) : loft([[[-0.05, -0.02, 0.78], [0.05, -0.02, 0.78], [0.04, 0.03, 0.78], [-0.04, 0.03, 0.78]], [[-0.17, -0.07, 0.2], [0.17, -0.07, 0.2], [0.13, 0.09, 0.2], [-0.13, 0.09, 0.2]], [[-0.2, -0.09, -0.55], [0.2, -0.09, -0.55], [0.15, 0.13, -0.55], [-0.15, 0.13, -0.55]]], { closed: true, cap: true }), HULL),
    ...[-1, 1].flatMap(k => [Q(prism([[-0.55, -0.015], [0.02, -0.015], [-0.2, 0.02], [-0.55, 0.02]], 0.5, 0), '#ffffff', [k * 0.42, 0, 0]), ...bell(k * 0.12, 0.01, -0.6, 0.1), Q(box(0.03, 0.2, 0.3), '#ffffff', [k * 0.67, 0.06, -0.4])]),
    P(bevelBox(0.14, 0.1, 0.24, 0.03), HULL2, [0, 0.14, -0.22]), P(box(0.12, 0.035, 0.02), BEAM, [0, 0.16, -0.1]),
  ],
  // a fighter: two swept wings, a canopy, one jet
  air: () => [
    Q(lathe([[0.001, -0.5], [0.07, -0.46], [0.1, -0.1], [0.07, 0.35], [0.001, 0.62]], 10).rotateX(HP), '#e8e8e8'), P(ball(0.07, 8, 6), VISOR, [0, 0.07, 0.12], I, [0.8, 0.8, 1.7]),
    ...[-1, 1].flatMap(k => [Q(prism([[-0.42, -0.012], [0.16, -0.012], [-0.12, 0.014], [-0.42, 0.014]], 0.44, 0), '#ffffff', [k * 0.29, 0, 0]), P(cyl(0.014, 0.014, 0.5, 5).rotateX(HP), JOINT, [k * 0.5, 0, 0.02]), P(box(0.02, 0.16, 0.2), HULL, [k * 0.5, 0.05, -0.34])]),
    ...bell(0, 0, -0.52, 0.085),
  ],
  // the ferry that lands the men: an open platform between two tanks, a rail, four jets
  boat: () => [
    P(bevelBox(0.74, 0.1, 1.66, 0.03), HULL2, [0, 0.07, 0]), P(box(0.62, 0.02, 1.5), JOINT, [0, 0.125, 0.02], I, ONE, TILE.track),
    ...[-1, 1].flatMap(k => [P(lathe([[0.001, -0.86], [0.1, -0.78], [0.14, -0.5], [0.14, 0.5], [0.09, 0.78], [0.001, 0.94]], 10).rotateX(HP), HULL, [k * 0.46, 0.17, 0]), Q(cyl(0.148, 0.148, 0.5, LO ? 4 : 12).rotateX(HP), '#ffffff', [k * 0.46, 0.17, 0]), ...bell(k * 0.46, 0.17, -0.9, 0.115),
      ...fine(() => [rod([k * 0.34, 0.5, -0.6], [k * 0.34, 0.5, 0.6], 0.014, JOINT, TILE.plate), ...[-0.6, 0, 0.6].map(z => rod([k * 0.34, 0.12, z], [k * 0.34, 0.5, z], 0.014, JOINT, TILE.plate)), ...strut(k * 0.3, 0.05, 0.6, 0.1)])]),
    P(bevelBox(0.44, 0.4, 0.22, 0.04), HULL, [0, 0.3, -0.72]), P(box(0.34, 0.1, 0.02), GLASS, [0, 0.38, -0.605]), ...flag([0.24, 0.44, -0.78], 0.6, 0.36, JOINT),
  ],
  // a frigate: long hull, a ring of armour in the owner's colour, two twin turrets, three jets
  warship: () => [
    P(LO ? box(0.5, 0.34, 3.2) : loft([[[-0.06, 0.12, 1.95], [0.06, 0.12, 1.95], [0.05, 0.2, 1.95], [-0.05, 0.2, 1.95]], [[-0.2, 0.03, 1.2], [0.2, 0.03, 1.2], [0.15, 0.36, 1.2], [-0.15, 0.36, 1.2]], [[-0.26, 0, 0.2], [0.26, 0, 0.2], [0.2, 0.44, 0.2], [-0.2, 0.44, 0.2]], [[-0.32, -0.02, -1.1], [0.32, -0.02, -1.1], [0.25, 0.46, -1.1], [-0.25, 0.46, -1.1]], [[-0.26, 0.02, -1.6], [0.26, 0.02, -1.6], [0.2, 0.4, -1.6], [-0.2, 0.4, -1.6]]], { closed: true, cap: true }), HULL, LO ? [0, 0.2, 0.1] : I),
    ...[-1, 1].flatMap(k => [Q(bevelBox(0.06, 0.2, 1.5, 0.02), '#ffffff', [k * 0.285, 0.22, -0.35]), Q(prism([[-0.6, -0.02], [0.1, -0.02], [-0.25, 0.02], [-0.6, 0.02]], 0.42, 0), '#ffffff', [k * 0.5, 0.16, -0.8]), ...bell(k * 0.17, 0.2, -1.68, 0.14)]), ...bell(0, 0.2, -1.72, 0.17),
    P(bevelBox(0.3, 0.24, 0.5, 0.05), HULL2, [0, 0.56, -0.6]), P(box(0.26, 0.06, 0.02), BEAM, [0, 0.6, -0.345]),
    ...[0.95, 0.35].flatMap((z, i) => [P(cyl(0.13, 0.15, 0.1, 10), JOINT, [0, 0.44 + (i ? 0.03 : -0.05), z]), ...[-0.05, 0.05].map(x => P(cyl(0.02, 0.026, 0.42, 6).rotateX(HP), HULL2, [x, 0.47 + (i ? 0.03 : -0.05), z + 0.26]))]),
    rod([0, 0.66, -0.7], [0, 1.3, -0.76], 0.016, JOINT, TILE.plate, 0.009), Q(bannerGeo(0.34, 0.2, 0.038, LO ? 2 : 3), '#ffffff', [0, 1.16, -0.75], [0, HP, 0], ONE, TILE.cloth),
  ],
  // what travels the lanes: a small freighter, two barrels on a spine
  trader: () => [
    P(cyl(0.05, 0.05, 0.86, 8).rotateX(HP), JOINT, [0, 0.12, 0]), P(lathe([[0.001, 0.24], [0.07, 0.2], [0.11, 0.06], [0.1, -0.06], [0.001, -0.08]], 10).rotateX(HP), HULL, [0, 0.12, 0.42]), P(box(0.12, 0.035, 0.03), GLASS, [0, 0.17, 0.55]),
    ...[-0.14, 0.14].flatMap(x => [P(cyl(0.1, 0.1, 0.22, 10).rotateX(HP), '#c98a4a', [x, 0.12, 0.14]), P(cyl(0.1, 0.1, 0.22, 10).rotateX(HP), '#8fa3b5', [x, 0.12, -0.12])]), ...bell(0, 0.12, -0.46, 0.1),
  ],
};

// === table ===
// what flies: an arrow (also a javelin, larger), a stone or a ball; both look along +z around their middle
function rockMissile() {
  const g = new THREE.IcosahedronGeometry(0.15, 0), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const k = 0.86 + 0.26 * hash2(Math.round(x * 100) + 17, Math.round(y * 100) * 7 + Math.round(z * 100));
    p.setXYZ(i, x * k, y * k * 0.92, z * k);
  }
  g.computeVertexNormals();
  return g;
}
const MISSILES = {
  arrow: () => [
    P(new THREE.CylinderGeometry(0.006, 0.0085, 0.5, 4, 1, true).rotateX(HP), '#a98450', I, I, ONE, TILE.planks),
    P(new THREE.ConeGeometry(0.019, 0.078, 4).rotateX(HP), '#4a5159', [0, 0, 0.285]),
    Q(cloth(box(0.052, 0.004, 0.095)), '#ffffff', [0, 0, -0.2], I, ONE, TILE.cloth),
    Q(cloth(box(0.004, 0.052, 0.095)), '#ffffff', [0, 0, -0.2], I, ONE, TILE.cloth),
  ],
  rock: () => [P(rockMissile(), '#7a756c', I, I, ONE, TILE.masonry)],
};
const EPOCHS = { welt: WELT, mittelmeer: MITTELMEER, mesopotamien: MESOPOTAMIEN, mittelalter: MITTELALTER, ostasien: OSTASIEN, nordamerika: NORDAMERIKA, weltraum: WELTRAUM };
// the merchantman of the world map's sea lanes (the older maps keep the sailing ship of gfx/ambient.js)
WELT.trader = () => [
  ...hull([[-0.52, 0.12], [-0.36, 0.165], [0.24, 0.165], [0.46, 0.085], [0.6, 0.008]], -0.055, 0.125, '#3c4248', { sheer: 0.06, floor: 0.1, rim: '#8a6f55', tile: TILE.plate, tuck: 0.78 }),
  P(box(0.325, 0.032, 0.92), '#a2402f', [0, 0.005, -0.03]),
  P(bevelBox(0.23, 0.125, 0.22, 0.015), '#efe8d8', [0, 0.165, -0.21]),
  P(bevelBox(0.185, 0.068, 0.11, 0.012), '#f6f0e2', [0, 0.258, -0.17]),
  P(box(0.15, 0.026, 0.014), DARK, [0, 0.268, -0.112]),
  P(cyl(0.044, 0.05, 0.21, 8), '#23262a', [0, 0.355, -0.26], [-0.1, 0, 0]),
  P(cyl(0.048, 0.05, 0.055, 8), '#c9402f', [0, 0.39, -0.264], [-0.1, 0, 0]),
  rod([0, 0.1, 0.2], [0, 0.43, 0.2], 0.013, '#c8a35a', TILE.plate, 0.009),
  rod([0, 0.16, 0.2], [0, 0.34, 0.39], 0.008, '#c8a35a', TILE.plate),
  rod([0, 0.16, 0.2], [0, 0.32, 0.04], 0.008, '#c8a35a', TILE.plate),
  P(bevelBox(0.2, 0.052, 0.16, 0.008), '#8a6f55', [0, 0.128, 0.11], I, ONE, TILE.planks),
  P(bevelBox(0.17, 0.052, 0.13, 0.008), '#8a6f55', [0, 0.128, 0.33], I, ONE, TILE.planks),
];
/** maps that take an epoch's pieces but not all of them: what was not yet invented is replaced by what there was. Every other table
 *  by epoch (battle.js, crowd.js, the film's board) gives them their elders' entry (inherit), where it does not name them itself */
const KIN = { xuanzang: 'ostasien', peloponnes: 'mittelmeer', mongolen: 'mittelalter' };
export const inherit = table => { for (const [k, elder] of Object.entries(KIN)) table[k] ??= table[elder]; return table; };
// 629-645: no gunpowder: five are a rider, ten a siege catapult; crossbows instead of arquebuses, plain junks instead of the turtle ship
EPOCHS.xuanzang = { ...OSTASIEN, soldier2: () => MITTELALTER.soldier2(), gun: () => OSTASIEN.rider(), tank: () => OSTASIEN.engine(), warship: () => OSTASIEN.boat() };
// 431-404 BC: no elephants, no catapults: hoplites with the round shield, horse, the ram under its roof (as before Plataiai)
EPOCHS.peloponnes = { ...MITTELMEER, soldier: () => hoplite(), tank: () => MESOPOTAMIEN.tank(), engine: () => MESOPOTAMIEN.tank(), arm: undefined };
// 1206-60: no bombards, no knights in plate: five are a horse archer, ten a siege catapult of the Chinese kind, as the Mongols led with them
EPOCHS.mongolen = { ...MITTELALTER, gun: () => MITTELALTER.rider(), tank: () => OSTASIEN.engine(), engine: () => OSTASIEN.engine() };

// === the emu war ===
// 1932: no guns, no tanks, no aircraft. One army is a man with a rifle, five a Lewis gun and its gunner, ten a lorry with a Lewis gun on its bed.
const KHAKI = '#8f8358', FELT = '#a08a5c', RUST = '#5b4a3c';
/** the slouch hat, its left side turned up */
const slouch = (y = 0.918) => [
  P(cyl(0.15, 0.156, 0.014, 12), FELT, [0.012, y, 0.004], [-0.05, 0, 0.03], [1, 1, 1.08], TILE.cloth),
  P(lathe([[0.098, 0], [0.096, 0.05], [0.082, 0.082], [0.03, 0.07], [0.001, 0.068]], 10), FELT, [0, y, 0.002], [-0.05, 0, 0], [0.94, 1, 1.1], TILE.cloth),
  Q(cyl(0.1, 0.101, 0.022, 10), '#ffffff', [0, y + 0.018, 0.002], [-0.05, 0, 0], [0.95, 1, 1.1], TILE.cloth),
  ...fine(() => [P(box(0.012, 0.09, 0.17), FELT, [-0.128, y + 0.045, 0], [0, 0, 0.2], ONE, TILE.cloth)]),
];
/** a Lewis gun, its muzzle at z = 0.52: the fat cooling jacket, the round pan on top, the butt */
const lewis = () => [
  P(cyl(0.034, 0.034, 0.44, LO ? 4 : 9), IRON, [0, 0, 0.26], [HP, 0, 0]), P(cyl(0.02, 0.024, 0.06, 6), DARK, [0, 0, 0.5], [HP, 0, 0]),
  P(cyl(0.085, 0.085, 0.032, LO ? 5 : 12), DARK, [0, 0.058, 0.02]), P(box(0.05, 0.07, 0.2), IRON, [0, -0.005, -0.02]),
  P(box(0.034, 0.075, 0.2), WOOD, [0, -0.03, -0.2], [0.14, 0, 0], ONE, TILE.planks), ...fine(() => [P(box(0.024, 0.09, 0.034), WOOD, [0, -0.07, -0.08], [0.2, 0, 0], ONE, TILE.planks)]),
];
function lorry() {
  const tyre = (x, z) => LO ? [P(cyl(0.15, 0.15, 0.07, 7), DARK, [x, 0.15, z], [0, 0, HP])] : [P(new THREE.TorusGeometry(0.125, 0.032, 6, 14), DARK, [x, 0.157, z], [0, HP, 0]), P(cyl(0.05, 0.05, 0.075, 8), RUST, [x, 0.157, z], [0, 0, HP]), ...[0, 1, 2, 3].map(i => P(box(0.018, 0.22, 0.018), '#b9a273', [x, 0.157, z], [i * Math.PI / 4, 0, 0], ONE, TILE.planks))];
  return [
    ...[-0.3, 0.3].flatMap(x => [...tyre(x, 0.47), ...tyre(x, -0.42)]), P(box(0.34, 0.06, 1.24), RUST, [0, 0.2, 0]),
    P(prism([[0.26, 0.23], [0.26, 0.5], [0.66, 0.46], [0.66, 0.23]], 0.34, 0.012), KHAKI), P(box(0.3, 0.2, 0.02), IRON, [0, 0.35, 0.668]),
    ...fine(() => [-1, 1].flatMap(k => [P(ball(0.045, 8, 6), '#fff2c4', [k * 0.18, 0.4, 0.69]), Q(prism([[0.3, 0.29], [0.38, 0.35], [0.56, 0.35], [0.68, 0.24], [0.55, 0.32], [0.39, 0.32]], 0.1, 0), '#ffffff', [k * 0.3, 0, 0])])),
    P(box(0.5, 0.05, 0.36), KHAKI, [0, 0.27, 0.08]), P(box(0.46, 0.12, 0.08), LEATHER, [0, 0.4, -0.08], [-0.15, 0, 0], ONE, TILE.skin), Q(box(0.56, 0.03, 0.42), '#ffffff', [0, 0.83, 0.06], I, ONE, TILE.cloth),
    ...[-1, 1].flatMap(k => [rod([k * 0.25, 0.28, 0.25], [k * 0.25, 0.82, 0.22], 0.012, DARK, TILE.plate), rod([k * 0.25, 0.28, -0.12], [k * 0.25, 0.82, -0.12], 0.012, DARK, TILE.plate)]),
    P(box(0.62, 0.035, 0.62), WOOD, [0, 0.26, -0.44], I, ONE, TILE.planks), ...[-1, 1].map(k => Q(box(0.03, 0.13, 0.62), '#ffffff', [k * 0.3, 0.33, -0.44], I, ONE, TILE.planks)), Q(box(0.6, 0.13, 0.03), '#ffffff', [0, 0.33, -0.74], I, ONE, TILE.planks),
    rod([0, 0.28, -0.36], [0, 0.9, -0.36], 0.02, IRON, TILE.plate), ...put(lewis(), [0, 0.94, -0.36]),
    ...put(LO ? plain(FELT, SKIN, KHAKI) : [...man({ hem: 0.36, flare: 0.15, leg: KHAKI, shoe: BOOT, right: [[0.2, 0.56, 0.02], [0.05, 0.62, 0.16]], left: [[-0.2, 0.56, 0.02], [-0.05, 0.64, 0.2]], compact: true }), ...slouch()], [0, 0.28, -0.6]),
  ];
}
const DIGGER = {
  soldier: () => LO ? WELT.soldier().slice(0, 3).concat(P(cyl(0.15, 0.15, 0.03, 6), FELT, [0, 0.93, 0]), P(box(0.04, 0.05, 0.6), WOOD, [0.14, 0.5, 0.3], I, ONE, TILE.planks)) : [...soldier(2), ...slouch(0.925)],
  gun: () => [
    ...put(lewis(), [0, 0.36, 0.2]), ...[-1, 1].map(k => rod([0, 0.36, 0.56], [k * 0.13, 0, 0.64], 0.012, IRON, TILE.plate)),
    ...put(LO ? plain(FELT, SKIN, KHAKI) : [...man({ hem: 0.3, flare: 0.17, leg: KHAKI, shoe: BOOT, stride: 0.1, right: [[0.2, 0.56, 0.1], [0.05, 0.42, 0.26]], left: [[-0.19, 0.56, 0.1], [-0.03, 0.44, 0.32]], compact: true }), ...slouch()], [0, -0.09, -0.2]),
    P(bevelBox(0.26, 0.14, 0.18, 0.012), '#6f6a45', [0.32, 0.07, 0.08], [0, 0.3, 0], ONE, TILE.planks), ...fine(() => [Q(box(0.27, 0.04, 0.19), '#ffffff', [0.32, 0.12, 0.08], [0, 0.3, 0]), P(cyl(0.085, 0.085, 0.032, 12), DARK, [0.31, 0.16, 0.08])]),
  ],
};
// The emu: a haystack of drooping double feathers on two long grey legs, a small dark head on a bluish bare neck. The owner's colour is a band
// round the neck and the light on the plumes: the bird itself stays brown.
const PLUME = '#6b513a', PLUME2 = '#4b3828', SHANK = '#6e675c', NECK = '#5d615f', CROWN = '#241d19';
/** pose: 0 standing on watch, 1 running with its neck stretched, 2 head down in the wheat; s: its size, black: the plumes of a leader */
function emuBird(pose = 0, s = 1, black = false) {
  const coat = black ? '#2f2722' : PLUME, dark = black ? '#1d1815' : PLUME2, run = pose === 1, eat = pose === 2;
  const y = run ? 0.66 : 0.62, head = run ? [0, 1.0, 0.62] : eat ? [0, 0.1, 0.56] : [0, 1.16, 0.3], mid = run ? [0, 0.86, 0.42] : eat ? [0, 0.46, 0.5] : [0, 0.92, 0.27], root = [0, y + 0.06, 0.24];
  const leg = (x, f, up) => {
    const knee = [x, 0.36, -0.03 + f * 0.5 - 0.06], foot = [x, up, 0.02 + f];
    return [P(bar([x * 0.9, y - 0.06, 0], knee, 0.036, 0.062, LO ? 4 : 7), dark, I, I, ONE, TILE.cloth), P(bar(knee, foot, 0.016, 0.02, LO ? 3 : 6), SHANK, I, I, ONE, TILE.skin),
      ...(LO ? [P(box(0.05, 0.02, 0.13), SHANK, [foot[0], up + 0.01, foot[2] + 0.04])] : [-0.45, 0, 0.45].map(a => P(bar([foot[0], up + 0.016, foot[2]], [foot[0] + Math.sin(a) * 0.13, up + 0.007, foot[2] + Math.cos(a) * 0.13], 0.008, 0.014, 4), SHANK, I, I, ONE, TILE.skin)))];
  };
  const out = LO ? [P(new THREE.SphereGeometry(0.25, 7, 4), coat, [0, y - 0.02, -0.06], [run ? 0.05 : eat ? 0.2 : -0.12, 0, 0], [0.86, 0.95, 1.42], TILE.cloth), Q(box(0.17, 0.05, 0.4), '#ffffff', [0, y + 0.21, -0.04], I, ONE, TILE.cloth), rod(root, mid, 0.05, NECK, TILE.skin, 0.035, 4), rod(mid, head, 0.035, NECK, TILE.skin, 0.03, 4), P(box(0.07, 0.07, 0.16), CROWN, [head[0], head[1], head[2] + 0.03])] : [
    // the body, the plumes hanging from the parting along its back
    P(tube([[0, y + 0.03, -0.42, 0.03, 0.05], [0, y + 0.02, -0.32, 0.13, 0.17], [0, y + 0.01, -0.12, 0.215, 0.235], [0, y + 0.01, 0.06, 0.205, 0.225], [0, y + 0.04, 0.2, 0.13, 0.16], [0, y + 0.08, 0.28, 0.06, 0.08]], 11), coat, I, I, ONE, TILE.cloth),
    ...[-1, 1].flatMap(k => Array.from({ length: 7 }, (_, i) => { const z = -0.4 + i * 0.095, w = 0.1 + 0.12 * Math.sin((i + 1) / 8 * Math.PI), low = 0.2 + 0.05 * hash2(i, k + 3); return P(tube([[k * 0.03, y + 0.23 * Math.sin((i + 1.6) / 9 * Math.PI) + 0.02, z + 0.05, 0.03, 0.02], [k * w, y + 0.06, z, 0.04, 0.03], [k * (w + 0.03), y - low * 0.7, z - 0.06, 0.03, 0.022], [k * (w + 0.015), y - low, z - 0.1, 0.006, 0.006]], 5), i % 2 ? dark : coat, I, I, ONE, TILE.cloth); })),
    ...[-0.07, 0, 0.07].map((x, i) => P(tube([[x * 0.4, y + 0.09, -0.34, 0.035], [x, y - 0.03, -0.47, 0.04], [x * 1.3, y - 0.22, -0.5, 0.008]], 5), i % 2 ? coat : dark, I, I, ONE, TILE.cloth)),
    // whose bird it is: the light along the parting, and a kerchief round the root of the neck
    Q(tube([[0, y + 0.215, -0.3, 0.05, 0.022], [0, y + 0.255, -0.1, 0.078, 0.026], [0, y + 0.245, 0.06, 0.07, 0.026], [0, y + 0.2, 0.19, 0.04, 0.022]], 6), '#ffffff', I, I, ONE, TILE.cloth),
    P(tube([[...root, 0.092, 0.1], [(root[0] + mid[0]) / 2, (root[1] + mid[1]) / 2 + (eat ? 0.05 : 0), (root[2] + mid[2]) / 2 + (eat ? 0.07 : 0.03), 0.055, 0.06]], 8), dark, I, I, ONE, TILE.cloth),
    P(tube([[...root, 0.07], [...mid, 0.036], [head[0], (mid[1] + head[1]) / 2, (mid[2] + head[2]) / 2 + (eat ? 0.03 : -0.015), 0.029], [...head, 0.027]], 8), NECK, I, I, ONE, TILE.skin),
    Q(tube([[root[0], root[1] + (mid[1] - root[1]) * 0.42, root[2] + (mid[2] - root[2]) * 0.42, 0.074], [root[0], root[1] + (mid[1] - root[1]) * 0.7, root[2] + (mid[2] - root[2]) * 0.7, 0.056]], 9), '#ffffff', I, I, ONE, TILE.cloth),
    ...put([P(ball(0.046, 9, 7), CROWN, [0, 0.008, 0.01], I, [0.88, 0.95, 1.25], TILE.skin), P(cone(0.026, 0.1, 6).rotateX(HP), '#3a352f', [0, -0.006, 0.105], I, [1, 0.6, 1]), ...[-1, 1].map(k => P(ball(0.0105, 6, 5), '#d98a2b', [k * 0.037, 0.018, 0.034])), ...[-0.4, 0, 0.4].map(a => P(cone(0.008, 0.05, 3), CROWN, [a * 0.03, 0.055, -0.012], [-0.5, 0, a], ONE, TILE.cloth))].map(p => { if (eat) p.m.premultiply(new THREE.Matrix4().makeRotationX(1.15)); return p; }), head),
  ];
  out.push(...(run ? [...leg(0.075, 0.3, 0.1), ...leg(-0.075, -0.3, 0.05)] : [...leg(0.08, 0.05, 0), ...leg(-0.08, -0.04, 0)]));
  return put(out, I, 0, s);
}
/** the birds of the board: one, one with its head down; five are a leader with black plumes and one that eats, ten three on the run behind him */
const EMU = {
  emu: () => emuBird(0, 0.92), emu2: () => emuBird(2, 0.95), emurun: () => emuBird(1, 0.92),
  emu5: () => [...put(emuBird(0, 1.12, true), [0.14, 0, 0.12]), ...put(emuBird(2, 0.82), [-0.32, 0, -0.12], 0.5)],
  emu10: () => [...put(emuBird(1, 1.2, true), [0, 0, 0.34]), ...put(emuBird(1, 0.95), [-0.42, 0, -0.16], 0.1), ...put(emuBird(1, 0.98), [0.42, 0, -0.24], -0.12)],
};
/** the place of a district: a weatherboard homestead with a verandah under corrugated iron in the owner's colour, a windpump, a tank on its stand */
function homestead() {
  const roof = (w, d, h, y, z = 0, ov = 0.06) => Q(prism([[-d / 2 - ov, y], [0, y + h], [d / 2 + ov, y], [d / 2 + ov - 0.03, y - 0.015], [0, y + h - 0.035], [-d / 2 - ov + 0.03, y - 0.015]], w + ov * 2, 0), '#ffffff', [0, 0, z], I, ONE, TILE.planks), BOARDS = '#e3d6b8', POST = '#8d6a45';
  const wheelY = 1.72, blades = LO ? 6 : 14;
  return [
    P(box(1.3, 0.05, 1.05), STONE2, [-0.08, 0.025, 0.02], I, ONE, TILE.masonry),
    P(bevelBox(0.92, 0.42, 0.52, 0.01), BOARDS, [-0.12, 0.26, -0.12], I, ONE, TILE.planks), P(prism([[-0.26, 0.46], [0, 0.74], [0.26, 0.46]], 0.9, 0), BOARDS, [-0.12, 0, -0.12], I, ONE, TILE.planks), put([roof(0.92, 0.52, 0.32, 0.46)], [-0.12, 0, -0.12])[0],
    // the verandah along the front
    Q(prism([[0.13, 0.475], [0.13, 0.5], [0.5, 0.375], [0.5, 0.35]], 1.02, 0), '#dcdcdc', [-0.12, 0, 0], I, ONE, TILE.planks), ...(LO ? [-0.55, 0.31] : [-0.59, -0.28, 0.04, 0.35]).map(x => rod([x, 0.05, 0.46], [x, 0.37, 0.46], 0.014, POST)),
    ...fine(() => [P(box(1.02, 0.018, 0.02), POST, [-0.12, 0.18, 0.46], I, ONE, TILE.planks), P(box(0.13, 0.27, 0.02), '#5b4431', [-0.12, 0.185, 0.145], I, ONE, TILE.planks), ...[-0.4, 0.16].flatMap(x => [P(box(0.15, 0.13, 0.016), '#f4efe2', [x, 0.29, 0.144]), P(box(0.115, 0.1, 0.02), '#33414a', [x, 0.29, 0.146])]),
      P(bevelBox(0.13, 0.36, 0.13, 0.01), BRICK2, [-0.42, 0.72, -0.2], I, ONE, TILE.masonry), P(box(0.16, 0.035, 0.16), BRICK, [-0.42, 0.9, -0.2], I, ONE, TILE.masonry)]),
    // the tank that holds the roof's rain
    P(cyl(0.15, 0.15, 0.3, 14), '#9fa6a4', [0.52, 0.36, 0.26], I, ONE, TILE.planks), P(cone(0.16, 0.06, 14), '#8a918f', [0.52, 0.54, 0.26]), ...[-1, 1].flatMap(a => [-1, 1].map(b => rod([0.52 + a * 0.1, 0.04, 0.26 + b * 0.1], [0.52 + a * 0.1, 0.22, 0.26 + b * 0.1], 0.014, POST))),
    // the windpump: a lattice tower, the many blades, the vane in the owner's colour
    ...[-1, 1].flatMap(a => [-1, 1].map(b => rod([0.5 + a * 0.15, 0, -0.34 + b * 0.15], [0.5 + a * 0.025, wheelY - 0.05, -0.34 + b * 0.025], 0.012, IRON, TILE.plate, 0.008, 4))),
    ...fine(() => [0.45, 0.85, 1.2].flatMap(y => { const r = 0.15 - 0.125 * y / (wheelY - 0.05); return [[1, 1, 1, -1], [1, -1, -1, -1], [-1, -1, -1, 1], [-1, 1, 1, 1]].flatMap(([a, b, c, d]) => [rod([0.5 + a * r, y, -0.34 + b * r], [0.5 + c * r, y, -0.34 + d * r], 0.006, IRON, TILE.plate, 0.006, 3), rod([0.5 + a * r, y, -0.34 + b * r], [0.5 + c * r * 0.8, y + 0.34, -0.34 + d * r * 0.8], 0.005, IRON, TILE.plate, 0.005, 3)]); })),
    ...Array.from({ length: blades }, (_, i) => { const a = i / blades * Math.PI * 2; return P(box(LO ? 0.1 : 0.062, 0.2, 0.008), i % 2 ? '#c9cfcd' : '#b4bbb9', [0.5 + Math.sin(a) * 0.19, wheelY + Math.cos(a) * 0.19, -0.25], [0, 0, -a]); }), P(cyl(0.035, 0.035, 0.1, 8), DARK, [0.5, wheelY, -0.27], [HP, 0, 0]),
    ...fine(() => [P(new THREE.TorusGeometry(0.2, 0.005, 3, 20), IRON, [0.5, wheelY, -0.252])]), rod([0.5, wheelY, -0.3], [0.5, wheelY, -0.62], 0.01, IRON, TILE.plate), Q(prism([[-0.86, -0.1], [-0.86, 0.1], [-0.6, 0.045], [-0.6, -0.045]], 0.012, 0), '#ffffff', [0.5, wheelY, 0]),
    ...flag([-0.66, 0.04, 0.42], 1.15, 0.36),
  ];
}
EPOCHS.emukrieg = { ...WELT, fort: homestead, soldier: DIGGER.soldier, soldier2: DIGGER.soldier, gun: DIGGER.gun, tank: lorry, turret: undefined, bomber: eagle, air: undefined, trader: undefined, ...EMU };
/** the sides of a start position that are herds, not armies; in a dealt game every second seat is one */
const WILD = { emukrieg: [2, 3] };
/** state -> (seat) -> is it a herd? A film says so itself (state.wild) */
export const wildOf = state => { const w = state.wild || WILD[state.mapId]; return w ? seat => (state.wild || state.mode === 'scenario' ? w.includes(seat) : seat % 2 === 1) : () => false; };
/** which slot stands for an army's in a herd */
export const HERD = { soldier: 'emu', soldier2: 'emu2', gun: 'emu5', tank: 'emu10' };

/** the epoch of a map (an unknown map: the world's) */
/** maps without pieces of their own borrow those of the nearest time */
const LIKE = {
  streitende: 'xuanzang',
  alexander: 'mittelmeer', kreuzzug: 'mittelalter',
  hammurabi: 'mesopotamien',
  odyssee: 'mittelmeer', peloponnes: 'mittelmeer', heraclius: 'mongolen', maurya: 'mittelmeer', reichskrise: 'mittelmeer', kadesch: 'mesopotamien',
  mongolen: 'mittelalter', bauernkrieg: 'mittelalter', polo: 'mittelalter', ibnbattuta: 'mittelalter',
  imjin: 'ostasien', zhenghe: 'ostasien', xuanzang: 'ostasien',
  napoleon: 'nordamerika', sezession: 'nordamerika', dreissig: 'nordamerika', magellan: 'nordamerika',
  burg: 'mittelalter', unterwelt: 'mittelalter', drachenwinter: 'mittelalter', piraten: 'nordamerika', kaiserstadt: 'mittelalter', erben: 'mittelalter', sternenzitadelle: 'weltraum', haefen: 'mittelalter', moor: 'mittelalter', sturmfels: 'mittelalter', zufall: 'mittelalter',      // the fictional ones (weltraum has its own)
};
const like = id => LIKE[String(id).replace(/^zufall-.*/, 'zufall')];      // (all worlds drawn by chance alike)
export const epochOf = id => EPOCHS[id] ? id : like(id) || 'welt';
/** the parts of a model, or null when the epoch has none in that slot */
export function parts(epoch, slot, lod = 0) {
  const e = EPOCHS[epoch] || EPOCHS[like(epoch)], f = (e && e[slot]) || MISSILES[slot];
  if (!f) return null;
  LO = lod === 1;
  try { return f(); } finally { LO = false; }
}
/** where the weapon of a slot ends (its own frame, scale 1): the shot starts here */
export const MUZZLE = {
  welt: { soldier: [0.125, 0.515, 0.7], soldier2: [0.125, 0.515, 0.7], gun: [0, 0.52, 0.62], tank: [0, 0.45, 0.86], warship: [0, 0.55, 1.6], sub: [0, 0.48, 1.15], air: [0, -0.02, 0.5] },
  mittelmeer: { soldier: [0.2, 0.9, 0.5], soldier2: [0, 0.67, 0.5], rider: [0.24, 1.15, 0.6], tank: [-0.1, 1.9, 0.5], engine: [0, 1.25, 0.1], warship: [0, 1.1, 1.0] },
  mesopotamien: { soldier: [0.22, 0.7, 0.6], soldier2: [0, 0.67, 0.5], rider: [0, 1.12, 0.5], gun: [0.1, 0.95, 0.1], tank: [0, 0.95, 0.75], engine: [0, 2.6, 0.4], warship: [0, 0.95, 0.6] },
  mittelalter: { soldier: [-0.09, 0.82, 1.3], soldier2: [0.05, 0.635, 0.62], rider: [-0.06, 1.12, 0.54], gun: [0, 0.48, 0.68], tank: [0.24, 1.1, 1.4], engine: [0, 1.75, 0.1], warship: [0, 0.54, 1.84] },
  ostasien: { soldier: [-0.1, 0.83, 1.35], soldier2: [0.04, 0.69, 0.88], rider: [-0.06, 1.12, 0.54], gun: [0, 0.495, 0.72], tank: [0, 0.82, 0.34], engine: [0, 1.7, 0.1], warship: [0, 0.95, 2.04] },
  nordamerika: { soldier: [0.04, 0.69, 0.9], soldier2: [-0.04, 0.6, 0.97], gun: [0.3, 1.4, 0.4], tank: [0, 0.58, 0.78], engine: [0, 0.85, 0.36], warship: [0.6, 0.37, 0] },
  weltraum: { soldier: [0.125, 0.515, 0.7], soldier2: [0.125, 0.515, 0.7], gun: [0, 0.54, 0.84], tank: [0.07, 0.48, 0.78], warship: [0, 0.48, 1.45], air: [0, 0, 0.6] },
};
Object.assign(MUZZLE, {
  emukrieg: { ...MUZZLE.welt, gun: [0, 0.36, 0.74], tank: [0, 0.94, 0.18] },
  xuanzang: { ...MUZZLE.ostasien, soldier2: MUZZLE.mittelalter.soldier2, gun: MUZZLE.ostasien.rider, tank: MUZZLE.ostasien.engine },
  peloponnes: { ...MUZZLE.mittelmeer, soldier: [0.2, 1.2, 0.75], tank: MUZZLE.mesopotamien.tank },
  mongolen: { ...MUZZLE.mittelalter, gun: MUZZLE.mittelalter.rider, tank: MUZZLE.ostasien.engine, engine: MUZZLE.ostasien.engine },
});
/** where the moving second part of a slot turns: the tank's turret, the catapult's arm */
export const PIVOT = { arm: [0, 0.32, -0.08] };
