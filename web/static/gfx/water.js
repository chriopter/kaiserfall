// The sea: one shader on a tessellated sheet, driven by the land's distance field (gfx/terrain.js), so every line in
// it follows the smoothed coast: the depth colours, the see-through shallows and the surf.
//
//   normals:  three layers of one tileable wave texture (made once, mip-mapped: nothing flickers when zoomed out),
//             moving in different directions at different scales
//   colour:   turquoise over the sand at the shore -> a saturated blue -> deep blue, by the distance to the land;
//             the water is clear at the shore and closes with the depth
//   light:    a fresnel reflection of the sky, a sun glint, the sun's colour by the time of day
//   surf:     soft bands that run onto the beach and a thin wet line at the shore, broken up by the wave texture
//   vertex:   a slow swell lifts the sheet (none at the shore and at the sheet's edge)
//   beyond:   at the board's rim the sheet paints the real world around it, land and sea, until it is lost in the haze
//   uQ: 2 = everything, 1 = one normal layer and no surf bands, 0 = colour by depth only
//
//   theme:    a fictional map may have another sea (SEAS: black space, lava): its colour takes the place of the water's,
//             the coast and the world beyond are the same code; without a theme nothing changes
//
// === wave texture ===  === other seas ===  === water ===
import * as THREE from '../vendor/three.module.min.js';
import { fbm } from './geo.js?v=15';
import { DETAIL, OUTLAND, detailUniforms } from './ground.js?v=1';

const MARGIN = 14, AROUND = 110;       // the board's rim; how far the picture of the world around it reaches beyond (tools/build_ground.py)

// === wave texture ===
/** r: height, g/b: its slope in x and z, tileable (the noise lattice wraps after 8 cells) */
let wavePx = null;                     // worked out once: the film beside the game has a sea as well
function waveTexture() {
  const n = 128;
  if (!wavePx) paintWaves(n, wavePx = new Uint8Array(n * n * 4));
  const t = new THREE.DataTexture(wavePx, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.needsUpdate = true;
  return t;
}
function paintWaves(n, px) {
  const h = new Float32Array(n * n);
  const per = (x, y) => {           // fbm on a torus: blend four shifted copies
    const u = x / n, v = y / n, a = fbm(x / 16, y / 16), b = fbm((x - n) / 16, y / 16), c = fbm(x / 16, (y - n) / 16), d = fbm((x - n) / 16, (y - n) / 16);
    return (a * (1 - u) + b * u) * (1 - v) + (c * (1 - u) + d * u) * v;
  };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) h[y * n + x] = per(x, y);
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = (y * n + x) * 4, dx = h[y * n + (x + 1) % n] - h[y * n + (x + n - 1) % n], dy = h[((y + 1) % n) * n + x] - h[((y + n - 1) % n) * n + x];
    px[k] = 255 * h[y * n + x]; px[k + 1] = 255 * Math.min(1, Math.max(0, 0.5 + dx * 6)); px[k + 2] = 255 * Math.min(1, Math.max(0, 0.5 + dy * 6)); px[k + 3] = 255;
  }
}

// === other seas ===
/** GLSL per theme.sea: vec3 otherSea(p: the place, d: world units to the land, t: seconds) */
const SEAS = {
  // stars of three sizes, never smaller than a pixel; a faint veil of gas; air glows around the worlds
  space: `
    float dice(vec2 c) { return fract(sin(dot(c, vec2(127.1, 311.7))) * 43758.5453); }
    float stars(vec2 p, float cell, float size, float rare) {
      vec2 c = floor(p / cell), at = (c + 0.2 + 0.6 * vec2(dice(c), dice(c + 7.3))) * cell; float px = length(fwidth(p)) * 0.6, r = max(size, px);
      return step(rare, dice(c + 3.7)) * (0.35 + 0.65 * dice(c + 1.9)) * (1.0 - smoothstep(r * 0.3, r, length(p - at))) * min(1.0, 3.0 * size / r);
    }
    vec3 otherSea(vec2 p, float d, float t) {
      mat2 turn = mat2(0.8, 0.6, -0.6, 0.8); vec2 q = turn * p * 0.0042;
      float veil = texture2D(uWave, q + 0.3).r * 0.5 + texture2D(uWave, turn * q * 2.3).r * 0.3 + texture2D(uWave, turn * turn * q * 5.1).r * 0.2;
      float band = exp(-pow((p.y * 0.8 - p.x * 0.42 + 12.0 * veil - 18.0) / 26.0, 2.0));                        // one long arm of a galaxy, from corner to corner
      vec3 c = vec3(0.0010, 0.0014, 0.0036) + band * (vec3(0.011, 0.007, 0.022) + vec3(0.016, 0.016, 0.034) * smoothstep(0.44, 0.68, veil));
      c += vec3(0.80, 0.88, 1.0) * (stars(p, 1.7, 0.045, 0.45 - 0.25 * band) * (0.4 + 0.4 * band) + stars(p + 31.0, 4.3, 0.075, 0.4) * 0.9) + vec3(1.0, 0.82, 0.6) * stars(p + 77.0, 11.0, 0.13, 0.45);
      return c + vec3(0.10, 0.26, 0.52) * (0.75 * exp(-d * 2.6) + 0.10 * exp(-d * 0.7));
    }`,
  // a slow glow under a dark crust; hottest along the shores
  lava: `
    vec3 otherSea(vec2 p, float d, float t) {
      vec2 q = p + 2.2 * (texture2D(uWave, p * 0.03 + t * 0.0016).gb - 0.5);
      float a = texture2D(uWave, q * 0.022 + vec2(t * 0.0012, 0.0)).r, b = texture2D(uWave, q * 0.06 - vec2(0.0, t * 0.002)).r;
      float seam = 1.0 - smoothstep(0.0, 0.05, abs(a - 0.5)), vein = 1.0 - smoothstep(0.0, 0.035, abs(b - 0.5));
      float heat = clamp(0.10 + 0.42 * seam + 0.26 * vein * (0.35 + seam) + 0.62 * exp(-d * 2.2) + 0.10 * a, 0.0, 1.0);
      vec3 c = mix(vec3(0.022, 0.006, 0.005), vec3(0.36, 0.034, 0.004), smoothstep(0.10, 0.60, heat));
      return mix(c, vec3(1.05, 0.33, 0.045), smoothstep(0.52, 1.0, heat));
    }`,
};

// === water ===
/** theme: a fictional map's (maps/README.md), or nothing */
export function makeWater(W, D, fogColor, theme = null) {
  const outland = theme?.outland || OUTLAND;
  const x0 = -MARGIN, z0 = -MARGIN, sx = W + 2 * MARGIN, sz = D + 2 * MARGIN, far = Math.max(W, D) * 4;
  const deep = new THREE.DataTexture(new Uint8Array([0, 0, 255, 0]), 1, 1);
  deep.needsUpdate = true;
  const uniforms = {
    uTime: { value: 0 }, uFog: { value: new THREE.Color(fogColor) }, uNear: { value: 100 }, uFar: { value: 300 },
    uSun: { value: new THREE.Vector3(-0.45, 0.8, 0.4).normalize() }, uSky: { value: new THREE.Color('#a9c8e8') }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uLight: { value: new THREE.Color(1, 1, 1) },
    uField: { value: deep }, uOrg: { value: new THREE.Vector2(x0, z0) }, uSize: { value: new THREE.Vector2(sx, sz) }, uQ: { value: 2 }, uPart: { value: 0 }, uWave: { value: waveTexture() },
    uSheet: { value: new THREE.Vector4(x0, z0, sx, sz) },
    uNearMap: { value: deep }, uFarMap: { value: deep }, uFine: { value: 0 }, uBeyond: { value: 0 }, uStay: { value: 1 }, ...detailUniforms(),
  };
  const mat = new THREE.ShaderMaterial({
    // the layer it is laid on (gfx/still.js) has one depth a pixel, the water is asked at four places in it: where the ground lies in the water's own plane, a pond, it would
    // win only half of them. So it stands nearer by what a slope makes out over a pixel
    polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -4,
    uniforms, transparent: true, depthWrite: false, defines: SEAS[theme?.sea] ? { OTHER: 1 } : {},
    vertexShader: `
      uniform sampler2D uField; uniform vec2 uOrg, uSize; uniform vec4 uSheet; uniform float uTime, uQ;
      varying vec3 vP; varying float vDepth;
      void main() {
        vec3 p = position;
        vec2 su = (p.xz - uSheet.xy) / uSheet.zw;
        float edge = min(min(su.x, 1.0 - su.x), min(su.y, 1.0 - su.y));
        #ifndef OTHER
        if (uQ > 0.5 && edge > 0.0) {
          float d = texture2D(uField, clamp((p.xz - uOrg) / uSize, 0.0, 1.0)).b;
          float amp = 0.15 * smoothstep(0.08, 0.5, d) * smoothstep(0.0, 0.06, edge);
          p.y += amp * 0.5 * (sin(dot(p.xz, vec2(0.35, 0.22)) + uTime * 1.1) + 0.6 * sin(dot(p.xz, vec2(-0.21, 0.48)) + uTime * 1.5)
                            + 0.4 * sin(dot(p.xz, vec2(0.7, -0.5)) + uTime * 2.1));
        }
        #endif
        vP = p;
        vec4 mv = viewMatrix * vec4(p, 1.0);
        vDepth = -mv.z;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform sampler2D uField, uWave, uNearMap, uFarMap; uniform vec2 uOrg, uSize; uniform vec4 uSheet; uniform float uFine, uBeyond, uStay;
      uniform float uTime, uNear, uFar, uQ, uPart; uniform vec3 uFog, uSun, uSky, uSunCol, uLight;
      varying vec3 vP; varying float vDepth;
      ${DETAIL}
      ${SEAS[theme?.sea] || ''}
      void main() {
        vec2 p = vP.xz;
        vec2 fuv = (p - uOrg) / uSize;
        vec4 fld = texture2D(uField, clamp(fuv, 0.0, 1.0));
        float inside = step(0.0, fuv.x) * step(fuv.x, 1.0) * step(0.0, fuv.y) * step(fuv.y, 1.0);
        float sea = mix(10.0, fld.b * 10.0, inside);            // world units to the land
        float shore = mix(0.0, fld.a, inside);                   // 0.5 on the shore line, 1 half a unit inland
        if (uFine > 0.5) {                                       // the coast as fine as the board's paint knows it
          float a = texture2D(uNearMap, clamp(fuv, 0.0, 1.0)).a;
          shore = mix(0.0, a, inside); sea = a > 0.01 ? mix(sea, 0.5 - a, inside) : max(sea, 0.5);
        }
        float footprint = max(fwidth(sea), 0.016), line = max(fwidth(shore), 0.004);
        // at the map's rim the open sea closes over whatever land goes on there
        vec2 rim = min(p - uSheet.xy, uSheet.xy + uSheet.zw - p);
        float open = 1.0 - smoothstep(3.0, 8.0, min(rim.x, rim.y)), coast = shore;
        if (shore > 0.5 + line && open == 0.0) discard;
        float far = smoothstep(0.0, 0.25, open);
        ${theme ? `// (a drawn lake may run out over the rim: it deepens over the whole margin, not at an edge)
        float way = min(rim.x, rim.y), deepen = 1.0 - smoothstep(0.0, float(${MARGIN}), way + (texture2D(uWave, p * 0.021).r - 0.5) * 5.0 * smoothstep(0.0, 5.0, way));
        sea = mix(sea, 10.0, deepen * deepen);` : 'sea = mix(sea, 10.0, far);'} shore *= 1.0 - far;
        // A fine light along the coast, then a dark, still sea. Close the
        // water before the relief mesh gives way to the flat seabed.
        vec3 col = mix(vec3(0.040, 0.215, 0.215), vec3(0.007, 0.070, 0.092), smoothstep(0.0, 0.75, sea));
        col = mix(col, vec3(0.003, 0.030, 0.050), smoothstep(0.5, 2.4, sea));
        col = mix(col, vec3(0.002, 0.016, 0.034), smoothstep(2.0, 8.0, sea));
        float alpha = mix(0.72, 1.0, smoothstep(0.0, 1.0, sea));
        vec2 wide = uSheet.zw + 2.0 * float(${AROUND}), wuv = (p - uSheet.xy + float(${AROUND})) / wide;
        vec4 w = texture2D(uFarMap, clamp(wuv, 0.0, 1.0));
        float blur = fwidth(w.a), t = uTime;
        // the country beyond the rim does not move: with a layer (gfx/still.js) it is drawn once (1), and the sea alone every time (2)
        if (uPart > 0.5 && (uPart < 1.5) != (uBeyond > 0.5 && open >= 1.0 && w.a > 0.5 + max(blur, 0.02))) discard;
        #ifdef OTHER
        col = otherSea(p, sea, t); alpha = 1.0;
        #else
        if (uQ > 0.5 && !(uBeyond > 0.5 && open >= 1.0 && w.a > 0.8)) {      // (no waves where the world beyond is dry)
          vec3 w1 = texture2D(uWave, p * 0.045 + vec2(t * 0.012, t * 0.007)).rgb;
          vec2 slope = w1.gb - 0.5;
          float hgt = w1.r;
          float brk = hgt;
          if (uQ > 1.5) {
            vec3 w2 = texture2D(uWave, p * 0.13 + vec2(-t * 0.021, t * 0.016)).rgb, w3 = texture2D(uWave, p * 0.37 + vec2(t * 0.033, -t * 0.041)).rgb;
            slope += (w2.gb - 0.5) * 0.62 + (w3.gb - 0.5) * 0.31;
            brk = w2.r * 0.67 + w3.r * 0.33;
            hgt = hgt * 0.55 + brk * 0.45;
          }
          float calm = clamp(60.0 / vDepth, 0.25, 1.0);          // far away the ripples flatten out
          // Flatten the chop near land; leave long streaks of reflected sky.
          float chop = calm * mix(0.12, 0.38, smoothstep(0.05, 2.8, sea));
          vec3 n = normalize(vec3(-slope.x * chop * 0.66, 1.0, -slope.y * chop));
          vec3 V = normalize(cameraPosition - vP);
          col *= (0.62 + 0.55 * clamp(dot(n, uSun), 0.0, 1.0)) * mix(vec3(1.0), uSunCol, 0.6);
          float fres = pow(1.0 - clamp(dot(n, V), 0.0, 1.0), 4.0);
          col = mix(col, uSky * mix(vec3(1.0), uSunCol, 0.5), 0.025 + fres * 0.62);
          float shine = max(dot(n, normalize(uSun + V)), 0.0);
          vec3 glint = uSunCol * mix(vec3(1.0), vec3(1.0, 0.81, 0.56), smoothstep(0.4, 0.87, uSunCol.r));
          col += glint * (0.105 * pow(shine, 23.0) + 0.69 * calm * pow(shine, 168.0));
          col *= 0.74 + hgt * 0.52;
          if (uQ > 1.5) {
            // Refracted light on the shelf, two intersecting wave trains.
            vec2 refractUV = p * 7.0 + slope * 0.63 + (w1.r - 0.5) * 4.0;
            float net = abs(sin(refractUV.x + t * 0.75) + sin(refractUV.y - t * 0.58));
            col += vec3(0.059, 0.138, 0.107) * (1.0 - smoothstep(0.0, 0.24, net))
              * (1.0 - smoothstep(0.1, 1.2, sea)) * 0.3 * calm * uSunCol;
          }
          // the surf: a wet line on the shore, and soft bands that run in and fade
          float foam = 0.42 * smoothstep(0.32, 0.5, shore + (brk - 0.5) * 0.27) * (0.64 + 0.36 * brk);
          if (uQ > 1.5) {
            float run = sin(sea * 7.6 + t * 1.37 + brk * 3.5 + w1.r * 3.0);
            foam += smoothstep(0.48, 0.99, run) * (1.0 - smoothstep(0.1, 0.7, sea)) * 0.22
              * smoothstep(0.29, 0.69, brk) * (1.0 - smoothstep(0.16, 0.42, footprint));
          }
          foam = clamp(foam, 0.0, 1.0);
          vec3 froth = vec3(0.76, 0.93, 0.89) * mix(vec3(0.57, 0.68, 0.83), uSunCol, 0.66);
          col = mix(col, froth, foam * 0.89);
          alpha = max(alpha, foam * 0.85);
        }
        #endif
        alpha *= max(open, 1.0 - smoothstep(0.5 - line, 0.5 + line, coast));
        // the world beyond the rim: its land, the light along its coasts, and the haze it ends in
        if (uBeyond > 0.5 && open > 0.0) {
          float light = w.r, lit = 1.0; vec3 rough = vec3(1.0);
          float soft = max(blur, 0.02), land = smoothstep(0.5 - soft, 0.5 + soft, w.a);
          if (uClose > 0.0 && land > 0.0) {                      // close by: the same detail as on the board; not under the open sea
            vec4 n1 = grain(p);
            light = mix(light, texture2D(uFarMap, clamp(wuv + (n1.gb * 0.28 + n1.ra * 0.12) / wide, 0.0, 1.0)).r, min(uClose, 1.0));
            float steep = smoothstep(0.02, 0.22, abs(light - 0.5));
            vec4 s = vec4(0.45, 0.2, 0.35, 0.0); s.y = max(s.y, steep * 0.75); s.xz *= 1.0 - s.y; s /= s.x + s.y + s.z;
            vec3 bend; rough = detail(vP, vec3(0.0, 1.0, 0.0), n1, s, steep, bend);
            lit = mix(0.35, 1.0, clamp(dot(normalize(vec3(-bend.x, 1.0, -bend.z)), uSun) / uSun.y, 0.0, 1.8));
          }
          vec3 there = mix(col, vec3(0.035, 0.19, 0.19) * uSunCol, smoothstep(0.12, 0.5, w.a) * 0.6);
          there = mix(there, ${outland} * rough * lit * pow(light * 2.0, 1.25) * uLight, land);
          vec2 end = min(wuv, 1.0 - wuv) * wide;
          there = mix(mix(uFog, ${theme ? 'uFog' : 'vec3(0.02, 0.05, 0.075)'}, 0.55), there, smoothstep(0.0, 60.0, min(end.x, end.y)));
          col = mix(col, there, smoothstep(0.0, 0.6, open));
        }
        col = mix(col, uFog, smoothstep(uNear, uFar, vDepth));
        gl_FragColor = vec4(col, alpha * uStay);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
  // the sheet over the map (tessellated, it moves) and four flat sheets around it out to the horizon
  const inner = new THREE.PlaneGeometry(sx, sz, Math.ceil(sx / 1.6), Math.ceil(sz / 1.6)).rotateX(-Math.PI / 2).translate(x0 + sx / 2, 0, z0 + sz / 2);
  const mesh = new THREE.Group();
  const add = (g) => { const m = new THREE.Mesh(g, mat); m.renderOrder = 1; m.frustumCulled = false; mesh.add(m); };
  add(inner);
  const sheet = (ax, az, bx, bz) => add(new THREE.PlaneGeometry(bx - ax, bz - az).rotateX(-Math.PI / 2).translate((ax + bx) / 2, 0, (az + bz) / 2));
  sheet(x0 - far, z0 - far, x0 + sx + far, z0); sheet(x0 - far, z0 + sz, x0 + sx + far, z0 + sz + far);
  sheet(x0 - far, z0, x0, z0 + sz); sheet(x0 + sx, z0, x0 + sx + far, z0 + sz);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(sx + 2 * far, sz + 2 * far), new THREE.MeshBasicMaterial({ color: '#0a1c33' }));
  bed.rotation.x = -Math.PI / 2; bed.position.set(W / 2, -0.67, D / 2);

  /** the land's distance field: {tex, org, size, near, far} from buildTerrain */
  function setField(f) { uniforms.uField.value = f.tex; uniforms.uOrg.value.copy(f.org); uniforms.uSize.value.copy(f.size);
    uniforms.uNearMap.value = f.near || deep; uniforms.uFarMap.value = f.far || deep; uniforms.uFine.value = f.near ? 1 : 0; uniforms.uBeyond.value = f.far ? 1 : 0;
  }
  /** the light of the scene, for the land beyond the rim: it must look like the board's own, which three.js lights */
  function setLight(sun, dir, hemi) {
    uniforms.uSun.value.copy(dir); uniforms.uSunCol.value.copy(sun.color);
    uniforms.uLight.value.copy(sun.color).multiplyScalar(sun.intensity * dir.y).add(hemi.color.clone().multiplyScalar(hemi.intensity)).multiplyScalar(1 / Math.PI);
  }
  return { mesh, bed, uniforms, setField, setLight };
}
