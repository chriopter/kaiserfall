// Map vegetation, boulders and village cottages, in two matching LODs (far <= 70 tris, near <= 420 tris).
// Near and far evaluate the same parametric lobes, skirts, fronds and strata so switching detail never pops.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, hash2, vnoise, part, merge, join, tube, loft, bevelBox, TILE } from './geo.js?v=15';

const I = [0, 0, 0], ONE = [1, 1, 1];
const P = (g, c, at = I, rot = I, sc = ONE, tile = TILE.leaves) => part(g, c, at, rot, sc, false, tile);

/** smooth directional displacement shared by near and far lobes so silhouettes match */
function lobePoint(nx, ny, nz, rx, ry, rz, seed, amt, flatBot) {
  const n1 = vnoise(nx * 1.85 + seed * 3.1, nz * 1.85 + ny * 1.35 + seed * 1.7);
  const n2 = vnoise(nx * 3.4 - ny * 2.1 + seed * 0.9, nz * 3.4 + seed * 4.7);
  const k = 1 + amt * (0.68 * n1 + 0.32 * n2 - 0.5), sy = ny < 0 ? 1 + ny * flatBot : 1;
  return [nx * rx * k, ny * ry * k * sy, nz * rz * k];
}

/** a soft foliage lobe: twisted antiprism puff from afar (4*sides tris), smooth sphere up close (64 tris) */
function softLobe(rx, ry, rz, sides, near, seed, amt = 0.16, flatBot = 0.22) {
  if (near) {
    const g = new THREE.SphereGeometry(1, 8, 5), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), y = p.getY(i), z = p.getZ(i), l = Math.hypot(x, y, z) || 1;
      p.setXYZ(i, ...lobePoint(x / l, y / l, z / l, rx, ry, rz, seed, amt, flatBot));
    }
    g.computeVertexNormals();
    return g;
  }
  const pos = [], uv = [], idx = [], h = 0.41, r = Math.sqrt(1 - h * h);
  pos.push(...lobePoint(0, 1, 0, rx, ry, rz, seed, amt, flatBot)); uv.push(0.5, 1);
  for (let ring = 0; ring < 2; ring++) {
    const ny = ring ? -h : h, off = ring ? 0.5 : 0;
    for (let j = 0; j < sides; j++) {
      const a = (j + off) / sides * Math.PI * 2;
      pos.push(...lobePoint(Math.cos(a) * r, ny, Math.sin(a) * r, rx, ry, rz, seed, amt, flatBot));
      uv.push(Math.abs(2 * j / sides - 1), ring ? 0.32 : 0.68);
    }
  }
  const bot = 1 + 2 * sides;
  pos.push(...lobePoint(0, -1, 0, rx, ry, rz, seed, amt, flatBot)); uv.push(0.5, 0);
  for (let j = 0; j < sides; j++) {
    const j1 = (j + 1) % sides, u0 = 1 + j, u1 = 1 + j1, l0 = 1 + sides + j, l1 = 1 + sides + j1;
    idx.push(0, u1, u0, u0, u1, l0, u1, l1, l0, l0, l1, bot);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** merge crown parts, blend normals towards crown centre, and bake sunlit-top / deep-interior vertex colours */
function crown(parts, [cx, cy, cz], { ao = 0.45, blend = 0.66, top = 1.18, deep = 0.56 } = {}) {
  const g = merge(parts, { ao: 0 });
  const P = g.attributes.position.array, N = g.attributes.normal.array, C = g.attributes.color.array;
  let y0 = Infinity, y1 = -Infinity, rMax = 0.05;
  for (let i = 0; i < P.length; i += 3) {
    if (P[i + 1] < y0) y0 = P[i + 1];
    if (P[i + 1] > y1) y1 = P[i + 1];
    const d = Math.hypot(P[i] - cx, (P[i + 1] - cy) * 1.15, P[i + 2] - cz);
    if (d > rMax) rMax = d;
  }
  const dy = Math.max(0.05, y1 - y0);
  for (let i = 0; i < P.length; i += 3) {
    let rx = P[i] - cx, ry = (P[i + 1] - cy) * 1.1 + 0.04, rz = P[i + 2] - cz;
    const dist = Math.hypot(rx, ry, rz) || 1; rx /= dist; ry /= dist; rz /= dist;
    const under = N[i + 1] < -0.35, b = under ? blend * 0.35 : blend;
    let nx = N[i] * (1 - b) + rx * b, ny = N[i + 1] * (1 - b) + ry * b, nz = N[i + 2] * (1 - b) + rz * b;
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    N[i] = nx; N[i + 1] = ny; N[i + 2] = nz;
    const h = clamp((P[i + 1] - y0) / dy, 0, 1), shell = smooth(0.14, 0.92, dist / rMax), sky = clamp(0.5 + 0.5 * ny, 0, 1);
    const lit = clamp(0.38 * h + 0.34 * shell + 0.28 * sky, 0, 1);
    const gAo = ao ? 0.72 + 0.28 * smooth(0, ao, P[i + 1]) : 1, shade = (deep + (top - deep) * lit) * gAo * (under ? 0.84 : 1);
    C[i] *= shade * (0.93 + 0.11 * lit);
    C[i + 1] *= shade * (0.97 + 0.05 * lit);
    C[i + 2] *= shade * (1.05 - 0.1 * lit);
  }
  return g;
}

/** a tapered branch ending in a point inside the canopy (seg tris, no wasted cap) */
function twig(a, b, r, seg = 4) {
  let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
  const l = Math.hypot(tx, ty, tz) || 1; tx /= l; ty /= l; tz /= l;
  const ux = Math.abs(ty) < 0.9 ? 0 : 1, uy = Math.abs(ty) < 0.9 ? 1 : 0;
  let nx = uy * tz, ny = -ux * tz, nz = ux * ty - uy * tx;
  const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
  const pos = [b[0], b[1], b[2]], uv = [0.5, 1], idx = [];
  for (let j = 0; j < seg; j++) {
    const ang = j / seg * Math.PI * 2, c = Math.cos(ang) * r, s = Math.sin(ang) * r;
    pos.push(a[0] + nx * c + bx * s, a[1] + ny * c + by * s, a[2] + nz * c + bz * s);
    uv.push(j / seg, 0);
    idx.push(0, 1 + j, 1 + (j + 1) % seg);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** one drooping, scalloped bough skirt of a fir tree */
function firSkirt(r, h, droop, lobes, seg, rings, lip, seed) {
  const pos = [0, h, 0], uv = [0.5, 1], idx = [];
  for (let k = 1; k <= rings; k++) {
    const t = k / rings;
    for (let j = 0; j < seg; j++) {
      const ang = j / seg * Math.PI * 2, w = Math.cos(lobes * ang + seed);
      const rad = r * (t ** 0.82) * (1 + 0.14 * t * w), y = h * (1 - t) - droop * t * (0.55 + 0.45 * w);
      pos.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      uv.push(Math.abs(2 * j / seg - 1), 1 - 0.85 * t);
    }
  }
  if (lip) {
    for (let j = 0; j < seg; j++) {
      const ang = j / seg * Math.PI * 2, w = Math.cos(lobes * ang + seed);
      const rad = r * 0.54 * (1 + 0.1 * w), y = -droop * (0.45 + 0.35 * w) + 0.028;
      pos.push(Math.cos(ang) * rad, y, Math.sin(ang) * rad);
      uv.push(Math.abs(2 * j / seg - 1), 0.05);
    }
  }
  const totalRings = rings + (lip ? 1 : 0);
  for (let j = 0; j < seg; j++) idx.push(0, 1 + (j + 1) % seg, 1 + j);
  for (let k = 0; k + 1 < totalRings; k++) {
    const r0 = 1 + k * seg, r1 = r0 + seg;
    for (let j = 0; j < seg; j++) {
      const j1 = (j + 1) % seg;
      idx.push(r0 + j, r0 + j1, r1 + j1, r0 + j, r1 + j1, r1 + j);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** a curved palm frond: cambered V-arch from afar (8 tris), curved rachis with feathered pinnae up close (40 tris) */
function palmFrond(len, w, arch, drop, near) {
  const spineY = s => arch * s * (1 - s) * 2.2 - drop * s * s;
  const pos = [], uv = [];
  const dbl = (a, b, c, ua, ub, uc) => {
    pos.push(...a, ...b, ...c, a[0], a[1] - 0.004, a[2], c[0], c[1] - 0.004, c[2], b[0], b[1] - 0.004, b[2]);
    uv.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ub);
  };
  if (!near) {
    const s = 0.54, ym = spineY(s), zm = len * s, yt = spineY(1);
    const o = [0, 0, 0], m = [0, ym + 0.025, zm], l = [-w, ym - 0.045, zm * 0.96], r = [w, ym - 0.045, zm * 0.96], tip = [0, yt, len];
    dbl(o, l, m, [0.5, 0], [0, 0.5], [0.5, 0.55]);
    dbl(o, m, r, [0.5, 0], [0.5, 0.55], [1, 0.5]);
    dbl(l, tip, m, [0, 0.5], [0.5, 1], [0.5, 0.55]);
    dbl(m, tip, r, [0.5, 0.55], [0.5, 1], [1, 0.5]);
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.computeVertexNormals();
    return g;
  }
  const stem = tube([0, 0.34, 0.68, 1].map(s => [0, spineY(s), len * s, 0.015 * (1 - 0.72 * s)]), 3);
  const pairs = 6;
  for (let i = 0; i < pairs; i++) {
    const s0 = 0.1 + i / pairs * 0.76, s1 = s0 + 0.095, sm = s0 + 0.14;
    const env = Math.sin(((i + 0.6) / (pairs + 0.4)) * Math.PI), lw = w * (0.35 + 0.85 * env);
    const a = [0, spineY(s0) + 0.006, len * s0], b = [0, spineY(s1) + 0.005, len * s1];
    for (const k of [-1, 1]) {
      const tip = [k * lw, spineY(sm) - 0.055 * env - 0.015, len * sm];
      if (k < 0) dbl(a, tip, b, [0.5, s0], [0.05, sm], [0.5, s1]);
      else dbl(a, b, tip, [0.5, s0], [0.5, s1], [0.95, sm]);
    }
  }
  const ts = 0.88, ta = [0, spineY(ts), len * ts], tl = [-w * 0.26, spineY(0.94) - 0.02, len * 0.94], tr = [w * 0.26, spineY(0.94) - 0.02, len * 0.94], tt = [0, spineY(1), len];
  dbl(ta, tl, tt, [0.5, 0.88], [0.2, 0.94], [0.5, 1]);
  dbl(ta, tt, tr, [0.5, 0.88], [0.5, 1], [0.8, 0.94]);
  const blades = new THREE.BufferGeometry();
  blades.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  blades.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  blades.computeVertexNormals();
  return join([merge([P(stem, '#6d8a3c')]), merge([P(blades, '#51983a')])]);
}

/** a faceted boulder with bevelled cleavage planes and no underground bottom cap (5*K far tris, 9*K near tris) */
function rockBlock(rx, ry, rz, K, near, seed) {
  const rad = [], ang = [];
  for (let j = 0; j < K; j++) {
    rad.push(0.8 + 0.34 * hash2(j * 7 + seed, seed * 13));
    ang.push((j + (hash2(j * 3 + seed, seed * 5) - 0.5) * 0.38) / K * Math.PI * 2);
  }
  const levels = near
    ? [[-0.15, 0.96], [0.34, 1.04], [0.68, 0.88], [0.9, 0.66], [1.0, 0.44]]
    : [[-0.15, 0.96], [0.46, 1.03], [1.0, 0.52]];
  const shiftX = (hash2(seed, 19) - 0.5) * 0.22 * rx, shiftZ = (hash2(seed, 29) - 0.5) * 0.22 * rz;
  const rings = levels.map(([yh, sc]) => ang.map((a, j) => {
    const step = 0.93 + 0.14 * hash2(j * 11 + Math.round(yh * 20), seed * 17);
    const h = Math.max(0, yh);
    return [Math.cos(a) * rx * rad[j] * sc * step + shiftX * h, yh * ry, Math.sin(a) * rz * rad[j] * sc * step + shiftZ * h];
  }));
  const g = loft(rings, { closed: true, cap: false, smooth: false });
  const P0 = [...g.attributes.position.array], U0 = [...g.attributes.uv.array];
  g.dispose();
  const top = rings[rings.length - 1], cx = shiftX, cy = ry * 1.03, cz = shiftZ;
  for (let j = 0; j < K; j++) {
    const a = top[j], b = top[(j + 1) % K];
    P0.push(cx, cy, cz, b[0], b[1], b[2], a[0], a[1], a[2]);
    U0.push(0.5, 0.5, 0.85, 0.5, 0.5, 0.85);
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(P0, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(U0, 2));
  out.computeVertexNormals();
  return out;
}

export function plants(near) {
  // 1. fir: tapered trunk with lower stubs and four drooping, scalloped bough skirts
  const firWood = merge([
    P(tube(near ? [[0, 0, 0, 0.068], [0, 0.16, 0, 0.048], [0, 0.48, 0, 0.03]] : [[0, 0, 0, 0.062], [0, 0.42, 0, 0.032]], near ? 8 : 4), '#65462a', I, I, ONE, TILE.planks),
    ...(near ? [0.4, 2.5, 4.6].map((a, i) => P(tube([[0, 0.16 + i * 0.04, 0, 0.022], [Math.cos(a) * 0.14, 0.13 + i * 0.04, Math.sin(a) * 0.14, 0.008]], 4), '#543a22', I, I, ONE, TILE.planks)) : []),
  ], { ao: 0.45 });
  const firCrown = crown([
    P(firSkirt(0.34, 0.46, 0.075, 6, near ? 14 : 7, near ? 3 : 2, near, 0.2), '#23564c', [0, 0.22, 0]),
    P(firSkirt(0.27, 0.42, 0.065, 6, near ? 13 : 6, near ? 3 : 2, near, 0.9), '#316c57', [0, 0.46, 0], [0, 0.52, 0]),
    P(firSkirt(0.195, 0.37, 0.05, 5, near ? 11 : 5, near ? 3 : 2, near, 1.7), '#468260', [0, 0.69, 0], [0, 1.1, 0]),
    P(firSkirt(0.115, 0.31, 0.03, 5, near ? 10 : 6, near ? 3 : 1, false, 2.4), '#60986a', [0, 0.9, 0], [0, 0.3, 0]),
  ], [0, 0.58, 0], { ao: 0.48, blend: 0.5, top: 1.16, deep: 0.58 });

  // 2. leaf: root-flared oak trunk splitting into boughs under four overlapping soft crown lobes
  const leafWood = merge(near ? [
    P(tube([[0, 0, 0, 0.078], [-0.01, 0.15, 0.01, 0.054], [0, 0.34, 0, 0.045], [0.01, 0.5, -0.01, 0.026]], 8), '#6b4b2c', I, I, ONE, TILE.planks),
    P(tube([[0, 0.31, 0, 0.034], [0.08, 0.44, 0.04, 0.024], [0.15, 0.58, 0.07, 0.012]], 5), '#614327', I, I, ONE, TILE.planks),
    P(tube([[0, 0.29, 0, 0.032], [-0.09, 0.43, 0.03, 0.022], [-0.16, 0.56, 0.05, 0.011]], 5), '#614327', I, I, ONE, TILE.planks),
    P(tube([[0, 0.35, 0, 0.028], [0.02, 0.5, -0.06, 0.019], [0.02, 0.66, -0.05, 0.01]], 5), '#614327', I, I, ONE, TILE.planks),
  ] : [
    P(tube([[0, 0, 0, 0.072], [0, 0.4, 0, 0.04]], 4), '#6b4b2c', I, I, ONE, TILE.planks),
    P(twig([0, 0.3, 0], [0.15, 0.58, 0.07], 0.028, 4), '#614327', I, I, ONE, TILE.planks),
    P(twig([0, 0.29, 0], [-0.16, 0.56, 0.05], 0.026, 4), '#614327', I, I, ONE, TILE.planks),
  ], { ao: 0.5 });
  const leafCrown = crown([
    P(softLobe(0.32, 0.24, 0.3, 4, near, 1), '#457b44', [-0.01, 0.59, -0.02]),
    P(softLobe(0.24, 0.21, 0.23, 3, near, 2), '#689949', [0.14, 0.72, 0.08]),
    P(softLobe(0.22, 0.19, 0.22, 3, near, 3), '#3d7041', [-0.15, 0.65, -0.05]),
    P(softLobe(0.2, 0.18, 0.19, 3, near, 5), '#7ea74e', [0.02, 0.83, -0.01]),
  ], [0, 0.65, 0], { ao: 0.52, blend: 0.72, top: 1.18, deep: 0.54 });

  // 3. palm: curved tapering trunk with coconuts and six arched, feathered fronds
  const palmTop = [-0.09, 0.72, 0.03];
  const palmWood = merge([
    P(tube(near
      ? [[0, 0, 0, 0.058], [-0.02, 0.19, 0.008, 0.045], [-0.05, 0.39, 0.018, 0.038], [-0.075, 0.57, 0.025, 0.033], [...palmTop, 0.03]]
      : [[0, 0, 0, 0.056], [-0.048, 0.36, 0.016, 0.04], [...palmTop, 0.03]], near ? 8 : 4), '#8b6b45', I, I, ONE, TILE.planks),
    ...(near ? [
      P(softLobe(0.052, 0.055, 0.052, 3, false, 9, 0.05, 0), '#6d5434', [-0.088, 0.7, 0.028], I, ONE, TILE.planks),
      ...[0.5, 2.6, 4.7].map(a => P(softLobe(0.034, 0.038, 0.034, 3, false, 11, 0.04, 0), '#5e4324', [palmTop[0] + Math.cos(a) * 0.038, 0.685, palmTop[2] + Math.sin(a) * 0.038], I, ONE, TILE.planks)),
    ] : []),
  ], { ao: 0.4 });
  const frondSpecs = [
    [0.05, 0.47, 0.14, 0.13, 0.24, -0.08, '#4a9237'],
    [1.08, 0.44, 0.135, 0.17, 0.18, 0.06, '#5ca33e'],
    [2.12, 0.48, 0.14, 0.12, 0.26, -0.1, '#468c35'],
    [3.18, 0.43, 0.13, 0.18, 0.17, 0.08, '#65ab42'],
    [4.21, 0.46, 0.14, 0.13, 0.23, -0.07, '#4d9538'],
    [5.26, 0.42, 0.13, 0.19, 0.16, 0.1, '#6cb045'],
  ];
  const palmFronds = frondSpecs.map(([yaw, len, w, arch, drop, pitch, col]) => {
    const f = near ? palmFrond(len, w, arch, drop, true) : merge([P(palmFrond(len, w, arch, drop, false), col)]);
    const m = new THREE.Matrix4().makeRotationY(yaw).multiply(new THREE.Matrix4().makeRotationX(pitch)).setPosition(...palmTop);
    f.applyMatrix4(m);
    return f;
  });
  if (near) {
    const shoot = merge([P(twig(palmTop, [palmTop[0] - 0.02, palmTop[1] + 0.17, palmTop[2] + 0.03], 0.02, 4), '#7ec04c')]);
    palmFronds.push(shoot);
  }
  const palmCrownRaw = join(palmFronds);
  // shade the joined palm crown from its heart outwards
  {
    const P0 = palmCrownRaw.attributes.position.array, N0 = palmCrownRaw.attributes.normal.array, C0 = palmCrownRaw.attributes.color.array;
    for (let i = 0; i < P0.length; i += 3) {
      const dx = P0[i] - palmTop[0], dy = P0[i + 1] - palmTop[1], dz = P0[i + 2] - palmTop[2];
      const out = smooth(0.03, 0.42, Math.hypot(dx, dz)), up = clamp(0.5 + 0.35 * N0[i + 1] + 0.9 * dy, 0, 1);
      const k = 0.66 + 0.48 * (0.45 * out + 0.55 * up);
      C0[i] *= k * (0.94 + 0.1 * up); C0[i + 1] *= k; C0[i + 2] *= k * (1.03 - 0.08 * up);
    }
  }

  // 4. acacia: leaning trunk forking into wide diagonal limbs under flat umbrella canopy tiers
  const acaciaWood = merge(near ? [
    P(tube([[0, 0, 0, 0.058], [0.01, 0.14, 0.005, 0.042], [0.02, 0.27, 0.01, 0.036]], 8), '#6a5135', I, I, ONE, TILE.planks),
    P(tube([[0.02, 0.25, 0.01, 0.028], [-0.08, 0.38, 0.03, 0.02], [-0.18, 0.48, 0.05, 0.01]], 5), '#5f482f', I, I, ONE, TILE.planks),
    P(tube([[0.02, 0.26, 0.01, 0.028], [0.1, 0.42, -0.03, 0.02], [0.17, 0.57, -0.07, 0.01]], 5), '#5f482f', I, I, ONE, TILE.planks),
    P(tube([[0.02, 0.26, 0.01, 0.026], [0.03, 0.41, 0.02, 0.019], [0.04, 0.54, 0.01, 0.01]], 5), '#5f482f', I, I, ONE, TILE.planks),
    P(tube([[-0.08, 0.38, 0.03, 0.014], [-0.03, 0.47, 0.11, 0.007]], 4), '#5f482f', I, I, ONE, TILE.planks),
    P(tube([[0.1, 0.42, -0.03, 0.014], [0.18, 0.52, 0.06, 0.007]], 4), '#5f482f', I, I, ONE, TILE.planks),
    P(tube([[0.03, 0.4, 0.01, 0.014], [-0.06, 0.52, -0.08, 0.007]], 4), '#5f482f', I, I, ONE, TILE.planks),
  ] : [
    P(tube([[0, 0, 0, 0.055], [0.02, 0.27, 0.01, 0.036]], 4), '#6a5135', I, I, ONE, TILE.planks),
    P(twig([0.02, 0.25, 0.01], [-0.18, 0.48, 0.05], 0.024, 4), '#5f482f', I, I, ONE, TILE.planks),
    P(twig([0.02, 0.26, 0.01], [0.17, 0.57, -0.07], 0.024, 4), '#5f482f', I, I, ONE, TILE.planks),
    P(twig([0.02, 0.26, 0.01], [0.04, 0.55, 0.01], 0.024, 4), '#5f482f', I, I, ONE, TILE.planks),
  ], { ao: 0.42 });
  const acaciaCrown = crown([
    P(softLobe(0.34, 0.095, 0.31, 4, near, 4, 0.13, 0.46), '#6b9a3f', [0.04, 0.55, 0.01]),
    P(softLobe(0.24, 0.08, 0.22, 4, near, 6, 0.13, 0.46), '#5a8b38', [-0.18, 0.49, 0.05]),
    P(softLobe(0.23, 0.082, 0.21, 3, near, 7, 0.13, 0.46), '#7ca744', [0.17, 0.59, -0.07]),
    ...(near ? [P(softLobe(0.18, 0.065, 0.17, 3, true, 8, 0.12, 0.46), '#85af49', [0.01, 0.575, 0.03])] : []),
  ], [0.02, 0.52, 0], { ao: 0.45, blend: 0.62, top: 1.18, deep: 0.55 });

  // 5. bush: four ground-hugging overlapping lobes (plus basal woody stems up close)
  const bushCrown = crown([
    P(softLobe(0.18, 0.14, 0.17, 4, near, 10, 0.16, 0.36), '#438036', [-0.02, 0.125, -0.01]),
    P(softLobe(0.14, 0.13, 0.13, 4, near, 12, 0.16, 0.36), '#679d42', [0.09, 0.145, 0.05]),
    P(softLobe(0.13, 0.1, 0.12, 3, near, 14, 0.16, 0.36), '#396f31', [-0.11, 0.095, 0.06]),
    P(softLobe(0.13, 0.11, 0.12, 3, near, 16, 0.16, 0.36), '#548e3c', [0.05, 0.105, -0.09]),
  ], [0, 0.1, 0], { ao: 0.22, blend: 0.68, top: 1.16, deep: 0.56 });
  const bushGeo = near ? join([
    merge([
      P(twig([0, 0, 0], [0.08, 0.12, 0.04], 0.02, 6), '#5d4429', I, I, ONE, TILE.planks),
      P(twig([-0.02, 0, 0], [-0.09, 0.09, 0.05], 0.018, 6), '#5d4429', I, I, ONE, TILE.planks),
    ], { ao: 0.18 }),
    bushCrown,
  ]) : bushCrown;

  // 6. rock: three wedged angular outcrop blocks with bevelled cleavage planes
  const rockGeo = merge([
    P(rockBlock(0.19, 0.19, 0.16, near ? 8 : 5, near, 3), '#9c968c', [-0.02, 0, -0.01], [0.08, 0.2, -0.1], ONE, TILE.masonry),
    P(rockBlock(0.13, 0.13, 0.11, near ? 7 : 5, near, 8), '#8a857c', [0.11, 0, 0.06], [-0.14, 0.9, 0.16], ONE, TILE.masonry),
    P(rockBlock(0.1, 0.085, 0.09, near ? 6 : 3, near, 15), '#aba498', [-0.11, 0, 0.08], [0.1, 2.1, 0.12], ONE, TILE.masonry),
  ], { ao: 0.22 });

  // 7. house: limewashed cottage on a stone plinth with hipped tile roof (keeps wall windows at |x|,|z|=0.072, y=0.134)
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const bBox = (w, h, d, b = 0.012) => near ? bevelBox(w, h, d, b) : box(w, h, d);
  const hipRoof = loft(near ? [
    [[-0.2, 0.23, -0.17], [0.2, 0.23, -0.17], [0.2, 0.23, 0.17], [-0.2, 0.23, 0.17]],
    [[-0.19, 0.255, -0.16], [0.19, 0.255, -0.16], [0.19, 0.255, 0.16], [-0.19, 0.255, 0.16]],
    [[-0.095, 0.39, -0.014], [0.095, 0.39, -0.014], [0.095, 0.39, 0.014], [-0.095, 0.39, 0.014]],
  ] : [
    [[-0.2, 0.23, -0.17], [0.2, 0.23, -0.17], [0.2, 0.23, 0.17], [-0.2, 0.23, 0.17]],
    [[-0.095, 0.39, -0.014], [0.095, 0.39, -0.014], [0.095, 0.39, 0.014], [-0.095, 0.39, 0.014]],
  ], { closed: true, cap: true, smooth: false });
  const houseGeo = merge([
    P(bBox(0.36, 0.07, 0.3, 0.01), '#9b9386', [0, -0.005, 0], I, ONE, TILE.masonry),
    P(bBox(0.34, 0.22, 0.28, 0.012), '#e8dec6', [0, 0.13, 0], I, ONE, TILE.masonry),
    P(hipRoof, '#b24b33', I, I, ONE, TILE.roof),
    P(bBox(0.052, 0.115, 0.018, 0.005), '#5a3d26', [0, 0.082, 0.14], I, ONE, TILE.planks),
    P(bBox(0.058, 0.16, 0.058, 0.008), '#947869', [-0.09, 0.355, 0.035], I, ONE, TILE.masonry),
    ...(near ? [
      P(bevelBox(0.2, 0.022, 0.03, 0.006), '#8f3a26', [0, 0.392, 0], I, ONE, TILE.roof),
      P(bevelBox(0.068, 0.125, 0.022, 0.005), '#7a593a', [0, 0.084, 0.136], I, ONE, TILE.planks),
      P(box(0.08, 0.024, 0.05), '#8c8478', [0, 0.018, 0.155], I, ONE, TILE.masonry),
      P(bevelBox(0.072, 0.024, 0.072, 0.006), '#7e6659', [-0.09, 0.435, 0.035], I, ONE, TILE.masonry),
      P(tube([[-0.09, 0.44, 0.035, 0.018], [-0.09, 0.475, 0.035, 0.015]], 6, true), '#ad583e', I, I, ONE, TILE.roof),
      P(bevelBox(0.072, 0.068, 0.15, 0.008), '#7c5a3a', [0.194, 0.038, -0.01], I, ONE, TILE.planks),
      P(prismShape(), '#8e402c', [0.196, 0.072, -0.01], I, ONE, TILE.roof),
    ] : []),
  ], { ao: 0.22 });

  return {
    fir: join([firWood, firCrown]),
    leaf: join([leafWood, leafCrown]),
    palm: join([palmWood, palmCrownRaw]),
    acacia: join([acaciaWood, acaciaCrown]),
    bush: bushGeo,
    rock: rockGeo,
    house: houseGeo,
  };
}

function prismShape() {
  return loft([
    [[-0.043, 0.016, -0.085], [0.043, -0.008, -0.085], [0.043, -0.018, -0.085], [-0.043, 0.006, -0.085]],
    [[-0.043, 0.016, 0.085], [0.043, -0.008, 0.085], [0.043, -0.018, 0.085], [-0.043, 0.006, 0.085]],
  ], { closed: true, cap: true, smooth: false });
}
