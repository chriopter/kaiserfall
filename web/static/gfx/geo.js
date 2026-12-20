// Shared helpers of the graphics layer: hash/value noise (plain and tileable), a tiny geometry merger, the assets.
//
//   part(geo, colour, pos, rot, scale, team, tile) ──▶ merge([parts]) ──▶ one BufferGeometry (position, normal, color, uv)
//   tile: which 64 px surface of assets/units.png the part wears (the part's colour multiplies it)
//   assets: PNG files painted by tools/build_assets.py, loaded once and shared
//
// === noise ===  === geometry ===  === assets ===
import * as THREE from '../vendor/three.module.min.js';

// === noise ===
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** a hash of two integers -> 0..1 */
export function hash2(x, y) {
  let h = (Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** value noise 0..1; with a period `p` the lattice wraps (a tileable texture) */
export function vnoise(x, y, p = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const w = p ? i => ((i % p) + p) % p : i => i;
  const a = hash2(w(xi), w(yi)), b = hash2(w(xi + 1), w(yi)), c = hash2(w(xi), w(yi + 1)), d = hash2(w(xi + 1), w(yi + 1));
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}

export const fbm = (x, y) => 0.5 * vnoise(x, y) + 0.25 * vnoise(x * 2 + 11.3, y * 2 + 7.1)
  + 0.15 * vnoise(x * 4 + 3.7, y * 4 + 19.9) + 0.1 * vnoise(x * 8 + 5.1, y * 8 + 1.3);

// === geometry ===
const _e = new THREE.Euler(), _q = new THREE.Quaternion();

export const TILE = { plate: 0, cloth: 1, masonry: 2, track: 3, planks: 4, roof: 5, skin: 6, leaves: 7 };

/** one part of a model: a geometry, its colour, where it sits. `team` parts take the owner's colour later. */
export function part(g, color, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1], team = false, tile = TILE.plate) {
  const m = new THREE.Matrix4().compose(new THREE.Vector3(...pos), _q.setFromEuler(_e.set(...rot)).clone(), new THREE.Vector3(...scale));
  return { g, m, c: new THREE.Color(color), team, tile };
}

/** the parts as one non-indexed geometry with position, normal, color and uv.
 *  ao: a height; below it the colours darken towards the ground, and faces looking down are darker (baked ambient occlusion) */
export function merge(parts, { ao = 0 } = {}) {
  const pos = [], nor = [], col = [], uv = [];
  for (const p of parts) {
    const g = p.g.index ? p.g.toNonIndexed() : p.g.clone();
    g.applyMatrix4(p.m);
    if (!g.attributes.normal) g.computeVertexNormals();
    const P = g.attributes.position.array, N = g.attributes.normal.array, U = g.attributes.uv?.array, t = p.tile || 0;
    for (let i = 0, j = 0; i < P.length; i += 3, j += 2) {
      const k = ao ? (0.58 + 0.42 * smooth(0, ao, P[i + 1])) * (N[i + 1] < -0.35 ? 0.72 : 1) : 1;
      pos.push(P[i], P[i + 1], P[i + 2]); nor.push(N[i], N[i + 1], N[i + 2]); col.push(p.c.r * k, p.c.g * k, p.c.b * k);
      // the part's own 0..1 UV, set into its tile of the 4 x 2 atlas (a small inset keeps the neighbours out)
      const u = U ? Math.min(1, Math.max(0, U[j])) : 0.5, v = U ? Math.min(1, Math.max(0, U[j + 1])) : 0.5;
      uv.push(((t % 4) + 0.04 + 0.92 * u) / 4, 1 - (Math.floor(t / 4) + 0.04 + 0.92 * (1 - v)) / 2);
    }
    g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  return out;
}

/** a flat ring of `n` arc pieces lying on the ground (the RTS selection circle) */
export function dashedRing(inner, outer, n, fill = 0.7) {
  const parts = [];
  for (let i = 0; i < n; i++)
    parts.push(part(new THREE.RingGeometry(inner, outer, 6, 1, i / n * Math.PI * 2, fill / n * Math.PI * 2), '#ffffff'));
  const g = merge(parts);
  g.rotateX(-Math.PI / 2);
  return g;
}

// === assets ===
export const ASSET_V = '14';
const _tex = {};
/** a painted PNG of assets/ as a texture (null where there is no document: the tests) */
export function asset(name, { repeat = false, mip = true } = {}) {
  if (typeof document === 'undefined') return null;
  if (_tex[name]) return _tex[name];
  const t = new THREE.TextureLoader().load(new URL(`../assets/${name}?v=${ASSET_V}`, import.meta.url).href);
  t.colorSpace = THREE.SRGBColorSpace;
  if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping;
  if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; }
  return (_tex[name] = t);
}
/** the material of every model: its vertex colours times the surface atlas */
export const modelMaterial = () => new THREE.MeshLambertMaterial({ vertexColors: true, map: asset('units.png') });

let _shadowGeo = null;
/** the soft blob under a figure: instances of one flat quad, drawn over the land */
export function shadowMesh(count) {
  _shadowGeo = _shadowGeo || new THREE.PlaneGeometry(2, 2).rotateX(-Math.PI / 2);
  const m = new THREE.InstancedMesh(_shadowGeo, new THREE.MeshBasicMaterial({ map: asset('shadow.png'), color: '#000000', transparent: true,
    depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), Math.max(1, count));
  m.frustumCulled = false; m.renderOrder = 1; m.count = 0;
  return m;
}

// shapes the models are built from (all with their own normals and 0..1 texture coordinates)
/** a body of revolution: points [[radius, height], …] from the bottom up */
export const lathe = (pts, seg = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg);
/** a box with bevelled edges: w x h x d, bevel b */
export function bevelBox(w, h, d, b = 0.02) {
  const s = new THREE.Shape(), x = w / 2 - b, y = h / 2 - b;
  s.moveTo(-x, -y); s.lineTo(x, -y); s.lineTo(x, y); s.lineTo(-x, y); s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, d - 2 * b), bevelEnabled: true, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
  return g.translate(0, 0, -(d - 2 * b) / 2);
}
/** a side profile [[z, y], …] pushed out to a width (a hull, a track): the profile's first axis becomes the model's z */
export function prism(profile, width, b = 0.015) {
  const s = new THREE.Shape();
  profile.forEach(([z, y], i) => i ? s.lineTo(z, y) : s.moveTo(z, y));
  s.closePath();
  const g = new THREE.ExtrudeGeometry(s, { depth: Math.max(0.001, width - 2 * b), bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, steps: 1 });
  return g.translate(0, 0, -(width - 2 * b) / 2).rotateY(-Math.PI / 2);
}

/** combine already-merged non-indexed geometries into one and dispose the inputs */
export function join(geos) {
  const names = ['position', 'normal', 'color', 'uv'], sizes = [3, 3, 3, 2];
  const total = geos.reduce((s, g) => s + g.attributes.position.count, 0), out = new THREE.BufferGeometry();
  names.forEach((name, k) => {
    const item = sizes[k], arr = new Float32Array(total * item);
    let off = 0;
    for (const g of geos) { const a = g.attributes[name].array; arr.set(a, off); off += a.length; }
    out.setAttribute(name, new THREE.BufferAttribute(arr, item));
  });
  for (const g of geos) g.dispose();
  return out;
}

/** a curved, tapered tube along spine [[x, y, z, r, rz?], …] using a twist-free parallel-transport frame */
export function tube(pts, seg = 6, cap = false) {
  const M = pts.length, pos = [], uv = [], idx = [];
  let nx = 0, ny = 0, nz = 0;
  for (let i = 0; i < M; i++) {
    const a = pts[Math.max(0, i - 1)], b = pts[Math.min(M - 1, i + 1)];
    let tx = b[0] - a[0], ty = b[1] - a[1], tz = b[2] - a[2];
    const tl = Math.hypot(tx, ty, tz) || 1; tx /= tl; ty /= tl; tz /= tl;
    if (i) {
      const d = nx * tx + ny * ty + nz * tz;
      nx -= tx * d; ny -= ty * d; nz -= tz * d;
    }
    if (!i || Math.hypot(nx, ny, nz) < 1e-5) {
      const ux = Math.abs(ty) < 0.9 ? 0 : 1, uy = Math.abs(ty) < 0.9 ? 1 : 0;
      nx = uy * tz; ny = -ux * tz; nz = ux * ty - uy * tx;
    }
    const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
    const bx = ty * nz - tz * ny, by = tz * nx - tx * nz, bz = tx * ny - ty * nx;
    const [px, py, pz, r, rz = r] = pts[i], v = M > 1 ? i / (M - 1) : 0;
    for (let j = 0; j < seg; j++) {
      const ang = j / seg * Math.PI * 2, c = Math.cos(ang) * r, s = Math.sin(ang) * rz;
      pos.push(px + nx * c + bx * s, py + ny * c + by * s, pz + nz * c + bz * s);
      uv.push(Math.abs(2 * j / seg - 1), v);
    }
  }
  for (let i = 0; i + 1 < M; i++) for (let j = 0; j < seg; j++) {
    const j1 = (j + 1) % seg, a = i * seg + j, b = i * seg + j1, c = (i + 1) * seg + j1, d = (i + 1) * seg + j;
    idx.push(a, b, c, a, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  if (!cap) return g;
  const out = g.toNonIndexed(); g.dispose();
  const P = [...out.attributes.position.array], N = [...out.attributes.normal.array], U = [...out.attributes.uv.array];
  out.dispose();
  const addCap = (i, end) => {
    if (pts[i][3] <= 0.002) return;
    const q = pts[Math.min(M - 1, Math.max(0, i + (end ? -1 : 1)))];
    let dx = pts[i][0] - q[0], dy = pts[i][1] - q[1], dz = pts[i][2] - q[2];
    const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l;
    for (let j = 0; j < seg; j++) {
      const a = (i * seg + (end ? j : (j + 1) % seg)) * 3, b = (i * seg + (end ? (j + 1) % seg : j)) * 3;
      P.push(pts[i][0], pts[i][1], pts[i][2], pos[a], pos[a + 1], pos[a + 2], pos[b], pos[b + 1], pos[b + 2]);
      N.push(dx, dy, dz, dx, dy, dz, dx, dy, dz);
      U.push(0.5, 0.5, 0.8, 0.5, 0.5, 0.8);
    }
  };
  addCap(0, false); addCap(M - 1, true);
  const cg = new THREE.BufferGeometry();
  cg.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  cg.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  cg.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2));
  return cg;
}

/** loft through rings [[[x, y, z], …], …]; auto-orients outward so winding cannot invert */
export function loft(rings, { closed = true, cap = true, smooth: sm = false, uvV = [0, 1] } = {}) {
  const M = rings.length, K = rings[0].length, span = closed ? K : K - 1;
  const c = rings.map(r => {
    let sx = 0, sy = 0, sz = 0;
    for (const p of r) { sx += p[0]; sy += p[1]; sz += p[2]; }
    return [sx / K, sy / K, sz / K];
  });
  let orient = 0;
  for (let i = 0; i + 1 < M; i++) for (let j = 0; j < span; j++) {
    const j1 = (j + 1) % K, a = rings[i][j], b = rings[i][j1], d = rings[i + 1][j];
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2];
    orient += (uy * vz - uz * vy) * (a[0] - c[i][0]) + (uz * vx - ux * vz) * (a[1] - c[i][1]) + (ux * vy - uy * vx) * (a[2] - c[i][2]);
  }
  const flip = orient < 0;
  if (sm) {
    const pos = [], uv = [], idx = [];
    for (let i = 0; i < M; i++) {
      const v = uvV[0] + (uvV[1] - uvV[0]) * i / (M - 1);
      for (let j = 0; j < K; j++) {
        pos.push(...rings[i][j]);
        uv.push(closed ? Math.abs(2 * j / K - 1) : j / Math.max(1, K - 1), v);
      }
    }
    for (let i = 0; i + 1 < M; i++) for (let j = 0; j < span; j++) {
      const j1 = (j + 1) % K, a = i * K + j, b = i * K + j1, e = (i + 1) * K + j1, d = (i + 1) * K + j;
      if (flip) idx.push(a, d, e, a, e, b); else idx.push(a, b, e, a, e, d);
    }
    if (cap && closed) {
      for (const [ri, rev] of [[0, !flip], [M - 1, flip]]) {
        const base = pos.length / 3; pos.push(...c[ri]); uv.push(0.5, 0.5);
        for (let j = 0; j < K; j++) {
          const a = ri * K + j, b = ri * K + (j + 1) % K;
          idx.push(base, rev ? b : a, rev ? a : b);
        }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    return g;
  }
  const pos = [], uv = [];
  const tri = (a, b, e, ua, ub, ue) => {
    if (flip) { pos.push(...a, ...e, ...b); uv.push(...ua, ...ue, ...ub); }
    else { pos.push(...a, ...b, ...e); uv.push(...ua, ...ub, ...ue); }
  };
  for (let i = 0; i + 1 < M; i++) {
    const v0 = uvV[0] + (uvV[1] - uvV[0]) * i / (M - 1), v1 = uvV[0] + (uvV[1] - uvV[0]) * (i + 1) / (M - 1);
    for (let j = 0; j < span; j++) {
      const j1 = (j + 1) % K, u0 = j / span, u1 = (j + 1) / span;
      const a = rings[i][j], b = rings[i][j1], e = rings[i + 1][j1], d = rings[i + 1][j];
      tri(a, b, e, [u0, v0], [u1, v0], [u1, v1]);
      tri(a, e, d, [u0, v0], [u1, v1], [u0, v1]);
    }
  }
  if (cap && closed) {
    for (const [ri, end] of [[0, false], [M - 1, true]]) {
      for (let j = 0; j < K; j++) {
        const a = rings[ri][j], b = rings[ri][(j + 1) % K];
        if (end) tri(c[ri], a, b, [0.5, 0.5], [0.8, 0.5], [0.5, 0.8]);
        else tri(c[ri], b, a, [0.5, 0.5], [0.8, 0.5], [0.5, 0.8]);
      }
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.computeVertexNormals();
  return g;
}

/** a solid curved 3D plate (shields, gun shields, armour): visible from both sides with closed rims */
export function curvedPlate(w, h, bend = 0.08, thick = 0.024, nx = 5, uvV = [0, 1]) {
  const rings = [], ht = thick / 2, hh = h / 2;
  for (let i = 0; i <= nx; i++) {
    const u = i / nx, x = (u - 0.5) * w, z = bend * (1 - (2 * u - 1) ** 2) - bend * 0.5;
    rings.push([[x, -hh, z - ht], [x, -hh, z + ht], [x, hh, z + ht], [x, hh, z - ht]]);
  }
  return loft(rings, { closed: true, cap: true, smooth: false, uvV });
}

/** a wind-filled square sail hung from y = 0 down to -h: UVs stay in the clean fold band of TILE.cloth (no belt/hem stripes) */
export function sailGeo(wTop, wBot, h, belly = 0.16, { nx = 4, ny = 3, roach = 0.05, uv = [0.04, 0.96, 0.62, 0.96] } = {}) {
  const pt = (su, sv) => {
    const w = wBot + (wTop - wBot) * sv, arch = 1 - (2 * su - 1) ** 2;
    const x = (su - 0.5) * w, y = (sv - 1) * h + roach * arch * (1 - sv);
    const z = belly * (1 - sv) * (0.38 + 1.55 * sv) * (0.38 + 0.62 * arch) * 1.65;
    return [x, y, z];
  };
  const pos = [], uvs = [];
  for (let iy = 0; iy < ny; iy++) for (let ix = 0; ix < nx; ix++) {
    const u0 = ix / nx, u1 = (ix + 1) / nx, v0 = iy / ny, v1 = (iy + 1) / ny;
    const a = pt(u0, v0), b = pt(u1, v0), c = pt(u1, v1), d = pt(u0, v1);
    const ua = [uv[0] + (uv[1] - uv[0]) * u0, uv[2] + (uv[3] - uv[2]) * v0];
    const ub = [uv[0] + (uv[1] - uv[0]) * u1, uv[2] + (uv[3] - uv[2]) * v0];
    const uc = [uv[0] + (uv[1] - uv[0]) * u1, uv[2] + (uv[3] - uv[2]) * v1];
    const ud = [uv[0] + (uv[1] - uv[0]) * u0, uv[2] + (uv[3] - uv[2]) * v1];
    pos.push(...a, ...b, ...c, ...a, ...c, ...d); uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud);
    const bk = p => [p[0], p[1], p[2] - 0.004];
    pos.push(...bk(a), ...bk(c), ...bk(b), ...bk(a), ...bk(d), ...bk(c)); uvs.push(...ua, ...uc, ...ub, ...ua, ...ud, ...uc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/** a double-sided wind-bellied triangular staysail / jib between three 3D points */
export function triSail(a, b, c, belly = 0.1, n = 3, uv = [0.06, 0.94, 0.62, 0.96]) {
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  let nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const nl = Math.hypot(nx, ny, nz) || 1; nx /= nl; ny /= nl; nz /= nl;
  const pt = (i, j) => {
    const s = i / n, t = j / n, w = 1 - s - t, k = belly * 6.5 * Math.max(0, s * t + t * w + w * s) * 0.5;
    return [a[0] * w + b[0] * s + c[0] * t + nx * k, a[1] * w + b[1] * s + c[1] * t + ny * k, a[2] * w + b[2] * s + c[2] * t + nz * k];
  };
  const uvAt = (i, j) => [uv[0] + (uv[1] - uv[0]) * (i / n), uv[2] + (uv[3] - uv[2]) * (j / n)];
  const pos = [], uvs = [];
  const emit = (p, q, r, up, uq, ur) => {
    pos.push(...p, ...q, ...r); uvs.push(...up, ...uq, ...ur);
    const d = 0.004;
    pos.push(p[0] - nx * d, p[1] - ny * d, p[2] - nz * d, r[0] - nx * d, r[1] - ny * d, r[2] - nz * d, q[0] - nx * d, q[1] - ny * d, q[2] - nz * d);
    uvs.push(...up, ...ur, ...uq);
  };
  for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) {
    emit(pt(i, j), pt(i + 1, j), pt(i, j + 1), uvAt(i, j), uvAt(i + 1, j), uvAt(i, j + 1));
    if (i + j + 1 < n) emit(pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1), uvAt(i + 1, j), uvAt(i + 1, j + 1), uvAt(i, j + 1));
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

/** remap a geometry's V coordinates into the stripe-free upper fold band of TILE.cloth */
export function cleanCloth(g, v0 = 0.62, v1 = 0.96) {
  const u = g.attributes.uv;
  if (u) for (let i = 1; i < u.array.length; i += 2) u.array[i] = v0 + (v1 - v0) * clamp(u.array[i], 0, 1);
  return g;
}

/** a double-sided fluttering flag from hoist x = 0 to fly x = w, centred on y = 0 (4*nx tris, clean cloth UVs) */
export function bannerGeo(w, h, wave = 0.045, nx = 4, droop = 0.03) {
  const pos = [], uvs = [], hh = h / 2;
  const pt = (u, sy) => [u * w, sy * hh * (1 - 0.08 * u) - droop * u * u, wave * Math.sin(u * 4.1) * u];
  for (let i = 0; i < nx; i++) {
    const u0 = i / nx, u1 = (i + 1) / nx;
    const a = pt(u0, -1), b = pt(u1, -1), c = pt(u1, 1), d = pt(u0, 1);
    const ua = [0.06 + 0.88 * u0, 0.64], ub = [0.06 + 0.88 * u1, 0.64], uc = [0.06 + 0.88 * u1, 0.95], ud = [0.06 + 0.88 * u0, 0.95];
    const f = p => [p[0], p[1], p[2] + 0.006], k = p => [p[0], p[1], p[2] - 0.006];
    pos.push(...f(a), ...f(b), ...f(c), ...f(a), ...f(c), ...f(d), ...k(a), ...k(c), ...k(b), ...k(a), ...k(d), ...k(c));
    uvs.push(...ua, ...ub, ...uc, ...ua, ...uc, ...ud, ...ua, ...uc, ...ub, ...ua, ...ud, ...uc);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  g.computeVertexNormals();
  return g;
}

