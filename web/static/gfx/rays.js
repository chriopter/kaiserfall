// The light in a wood: shafts of sun that fall through the crowns, and the dust that hangs in them. Seen only from near the ground (gfx/near.js).
//
//   the trees' tiles ─▶ a few places in each, only inside a wood, found once ─▶ those near the eye into one buffer
//   a shaft: one card that lies along the sun's direction and turns about it towards the eye; its streaks are the shader's. Brightest towards the sun
//   the dust: points in a box that goes with the eye, there only where shafts are
//
// Two draw calls, nothing read back, no pass over the whole picture.
import * as THREE from '../vendor/three.module.min.js';
import { clamp, smooth, hash2 } from './geo.js?v=15';
import { HIGH } from './earth.js';

const REACH = 130, HIGHEST = 200, CAP = 240, EACH = 60, STRIDE = 8, BOX = 26, DUST = 260;      // metres from the eye; metres of height; shafts at most, and of a tile
const HEAD = `uniform float uNow, uNight, uShare; uniform vec3 uEyeM, uSunDir;\n${HIGH}\n`;
const SHAFT_V = `attribute vec4 aAt; attribute vec4 aBig; ${HEAD} varying vec2 vOn; varying float vLight, vSeed;
  void main() {
    vec3 axis = normalize(vec3(uSunDir.x, max(uSunDir.y, 0.25), uSunDir.z)), base = vec3(aAt.x, groundAt(aAt.xz) - 0.4, aAt.z); float len = aBig.y / axis.y;
    vec3 to = base + axis * len * 0.5 - uEyeM, side = cross(axis, to); float wide = length(side); side /= max(wide, 0.001);
    vec3 at = base + axis * (len * position.y) + side * (position.x * aBig.x), ray = at - uEyeM; float far_ = length(ray), g = max(dot(ray / max(far_, 0.001), axis), 0.0);
    // not right before the lens, not at the end of the reach, not looked at along its length
    vLight = uShare * (1.0 - 0.92 * uNight) * smoothstep(2.0, 9.0, length(to)) * (1.0 - smoothstep(${REACH * 0.55}, ${REACH}.0, far_)) * smoothstep(0.12, 0.5, wide / max(length(to), 0.001)) * smoothstep(0.0, 1.2, uNow - aBig.z) * (0.6 + 1.4 * g * g);
    vOn = vec2(position.x + 0.5, position.y); vSeed = aAt.w; gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }`;
const SHAFT_F = `uniform float uNow; uniform vec3 uSunCol; varying vec2 vOn; varying float vLight, vSeed;
  float dice(float x) { return fract(sin(x * 91.345) * 47453.5453); }
  float wave(float x) { float i = floor(x), f = fract(x); return mix(dice(i), dice(i + 1.0), f * f * (3.0 - 2.0 * f)); }
  void main() {
    // the gaps between the leaves, wide and narrow, which the wind opens and shuts
    float x = vOn.x + vSeed * 40.0, gaps = wave(x * 5.0 + uNow * 0.05) * 0.62 + wave(x * 13.0 - uNow * 0.07) * 0.38;
    float a = smoothstep(0.34, 0.78, gaps) * sin(3.14159 * vOn.x) * smoothstep(0.0, 0.3, vOn.y) * (1.0 - smoothstep(0.55, 1.0, vOn.y)) * (0.86 + 0.14 * sin(uNow * 0.6 + vSeed * 50.0));
    gl_FragColor = vec4(uSunCol * vec3(1.0, 0.88, 0.62) * (a * vLight * 0.46), 1.0);
  }`;
const DUST_V = `${HEAD} uniform float uLensPx; varying float vLight;
  void main() {
    vec3 drift = position * ${BOX}.0 + vec3(uNow * 0.16, sin(uNow * 0.21 + position.x * 40.0) * 0.5 - uNow * 0.03, uNow * 0.09), at = (fract((drift - uEyeM) / ${BOX}.0) - 0.5) * ${BOX}.0 + uEyeM; float far_ = distance(at, uEyeM);
    vLight = uShare * (1.0 - uNight) * smoothstep(0.8, 2.5, far_) * (1.0 - smoothstep(${BOX * 0.3}, ${BOX * 0.5}.0, far_)) * smoothstep(0.1, 0.6, at.y - groundAt(at.xz)) * (0.35 + 0.65 * sin(uNow * 0.9 + position.z * 60.0) * sin(uNow * 0.37 + position.y * 50.0));
    gl_PointSize = clamp(uLensPx * 0.022 / max(far_, 0.1), 1.0, 5.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(at, 1.0);
  }`;
const DUST_F = 'uniform vec3 uSunCol; varying float vLight; void main() { float r = length(gl_PointCoord - 0.5); gl_FragColor = vec4(uSunCol * vec3(1.0, 0.9, 0.66) * (max(vLight, 0.0) * 0.6 * (1.0 - smoothstep(0.15, 0.5, r))), 1.0); }';

export class Rays {
  /** near: gfx/near.js, its ground and its trees are there already */
  constructor(near) {
    this.near = near; this.n = 0; this.size = -1; this.at = 0; const G = near.ground.U;
    this.share = { value: 0 }; this.wood = { value: 0 }; this.lens = { value: 800 };
    const U = near.U, own = share => ({ ...U, uSunDir: G.uSunDir, uSunCol: G.uSunCol, uShare: share, uLensPx: this.lens });
    const mat = (vertexShader, fragmentShader, share) => new THREE.ShaderMaterial({ uniforms: own(share), vertexShader, fragmentShader, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, forceSinglePass: true, fog: false, toneMapped: false });
    const geo = new THREE.InstancedBufferGeometry(), card = new THREE.PlaneGeometry(1, 1, 1, 6).translate(0, 0.5, 0); geo.setAttribute('position', card.attributes.position); geo.index = card.index;
    this.buf = new THREE.InstancedInterleavedBuffer(new Float32Array(CAP * STRIDE), STRIDE).setUsage(THREE.DynamicDrawUsage); geo.setAttribute('aAt', new THREE.InterleavedBufferAttribute(this.buf, 4, 0)); geo.setAttribute('aBig', new THREE.InterleavedBufferAttribute(this.buf, 4, 4)); geo.instanceCount = 0;
    const p = new Float32Array(DUST * 3); for (let i = 0; i < p.length; i++) p[i] = hash2(i, 77); const dust = new THREE.BufferGeometry(); dust.setAttribute('position', new THREE.BufferAttribute(p, 3));
    this.shafts = new THREE.Mesh(geo, mat(SHAFT_V, SHAFT_F, this.share)); this.dust = new THREE.Points(dust, mat(DUST_V, DUST_F, this.wood));
    this.meshes = [this.shafts, this.dust]; for (const m of this.meshes) { m.frustumCulled = false; m.visible = false; m.renderOrder = 5; near.group.add(m); }      // after the ground, which is drawn at 3
  }
  hide() { for (const m of this.meshes) m.visible = false; this.n = 0; this.size = -1; this.wood.value = 0; }
  /** the shafts of a tile of trees: beside some of them, where the wood is thick, each in the widest gap there (none cuts a trunk if it can be helped) */
  _of(t) {
    const out = [], { earth } = this.near, stems = ['leaf', 'fir'].map(k => t.put[k]).filter(Boolean);
    for (const p of stems) {
      const every = Math.max(1, Math.floor(p.length / 9 / EACH));
      for (let o = 0; o < p.length && out.length < EACH; o += 9 * every) {
        if (earth.cover(p[o], p[o + 2]).forest <= 0.12) continue; let best = 0, x = 0, z = 0;
        for (let k = 0; k < 6; k++) { const a = k * 1.047 + o, u = p[o] + Math.cos(a) * 4.5, v = p[o + 2] + Math.sin(a) * 4.5; let free = 81; for (const q of stems) for (let i = 0; i < q.length; i += 9) free = Math.min(free, (q[i] - u) ** 2 + (q[i + 2] - v) ** 2); if (free > best) { best = free; x = u; z = v; } }
        best = Math.sqrt(best); if (best > 2) out.push({ x, z, tall: p[o + 5] * 1.1, wide: Math.min(7, best * 1.3), seed: hash2(Math.round(x), Math.round(z)) });
      }
    }
    return out;
  }
  /** once a picture; high: metres above the ground, moved: the eye has gone on */
  tick(X, Z, high, moved, fov) {
    const { near } = this, full = near.level > 1 ? 1 : 0.4, share = near.level ? 1 - smooth(HIGHEST * 0.4, HIGHEST, high) : 0, wood = near.sorts[0]; if (!share || !wood.share) { if (this.shafts.visible || this.n) this.hide(); return; }
    this.share.value = share; this.lens.value = (globalThis.innerHeight || 800) * Math.min(2, globalThis.devicePixelRatio || 1) / (2 * Math.tan(fov * Math.PI / 360));
    const now = performance.now(), { x: gx, z: gz } = near.earth.anchor, key = wood.tiles.size + gx * 7 + gz; let made = false, more = false;
    if (moved || key !== this.size || this.more) {
      if (key === this.size && now - this.at < 90) { this.more = true; return; } this.at = now; this.size = key;
      const list = []; for (const t of wood.tiles.values()) { const far = Math.hypot(t.x - X, t.z - Z); if (far > REACH + wood.tile * 0.7) continue; if (!t.rays) { if (made) { more = true; continue; } t.rays = this._of(t); made = true; } for (const r of t.rays) { const d = Math.hypot(r.x - X, r.z - Z); if (d < REACH) list.push([d, r, t.now]); } }
      list.sort((a, b) => a[0] - b[0]); const A = this.buf.array, ax = gx * near.M, az = gz * near.M, n = this.n = Math.min(list.length, Math.floor(CAP * full)); let close = 0;
      for (let i = 0; i < n; i++) { const [d, r, born] = list[i], o = i * STRIDE; if (d < 45) close++; A[o] = r.x - ax; A[o + 1] = 0; A[o + 2] = r.z - az; A[o + 3] = r.seed; A[o + 4] = r.wide; A[o + 5] = r.tall; A[o + 6] = born; A[o + 7] = 0; }
      this.close = close; this.more = more; this.buf.clearUpdateRanges(); if (n) { this.buf.addUpdateRange(0, n * STRIDE); this.buf.needsUpdate = true; } this.shafts.geometry.instanceCount = n;
    }
    this.wood.value += (clamp((this.close || 0) / 3, 0, 1) * (1 - smooth(20, 60, high)) - this.wood.value) * 0.06; this.shafts.visible = this.n > 0; this.dust.visible = this.wood.value > 0.02;
  }
  dispose() { for (const m of this.meshes) { m.geometry.dispose(); m.material.dispose(); } }
}
