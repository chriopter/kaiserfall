// The ground's paint: what gfx/terrain.js knows about the land (kinds, heights, borders, the real relief) becomes colour
// here, per pixel. Nothing is a photograph or a painted tile: the pictures of the real relief only give the great forms,
// all that is finer is mathematics and stays sharp however close the camera comes.
//
//   noise tile, worked out once at the start: hills and cracks with their slopes (gradient noise, four octaves),
//   tileable and mip-mapped. It lies over the land at three scales, each taking over where the last one's octaves end:
//     1  3.3 units a tile     always a grain in the colour; the light on it only close by
//     2  0.42 units           stronger the closer the camera is (uClose 0..1; from afar .6)
//     3  0.05 units           very close (uClose 1..2): its finest octave is a thousandth of a unit, less than a pixel at
//                             the nearest the camera comes
//   What is smaller than a pixel has faded to its mean by the mip-maps, so nothing flickers; on the lowest level 2 and 3 are not
//   even looked up. The same DETAIL paints the board and the world around it (gfx/water.js): no seam, no edge
//
// === ground kinds ===  === noise ===  === detail ===  === holders ===  === material ===
import * as THREE from '../vendor/three.module.min.js';
import { hash2 } from './geo.js?v=15';

// === ground kinds ===
export const KIND = { grass: 0, wood: 1, jungle: 2, steppe: 3, desert: 4, rock: 5, snow: 6, beach: 7, basalt: 8, paving: 9 };       // the last two: fictional maps only
const KIND_RGB = ['#7f9a4c', '#55733c', '#3f7a2e', '#9a9a58', '#c9a66f', '#8f8a80', '#e9eff1', '#d3bf98', '#4a423f', '#a39a88'];
const NOISE = { value: null };
/** the colour of land where nobody plays (linear, GLSL), the same on the board and beyond it */
export const OUTLAND = 'vec3(0.128, 0.110, 0.074)';

// === noise ===
/** r: height, g/b: its slope in x and z, a: cracks (0.5 = in a crack); slopes of a lattice of gradients, so no grid shows */
function noiseTile() {
  const n = 256, h = new Float32Array(n * n), crack = new Float32Array(n * n), px = new Uint8Array(n * n * 4);
  const add = (out, cells, amp, seed) => {               // one octave of gradient noise that wraps after `cells`
    const step = n / cells, gx = new Float32Array(cells * cells), gy = new Float32Array(cells * cells);
    for (let i = 0; i < cells * cells; i++) { const a = hash2(i + seed, seed * 7) * Math.PI * 2; gx[i] = Math.cos(a); gy[i] = Math.sin(a); }
    const f = Array.from({ length: step }, (_, i) => (i + 0.5) / step), s = f.map(t => t * t * t * (t * (t * 6 - 15) + 10));
    for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
      const i = Math.floor(x / step), j = Math.floor(y / step), u = f[x % step], v = f[y % step], i1 = (i + 1) % cells, j1 = (j + 1) % cells;
      const a = j * cells + i, b = j * cells + i1, c = j1 * cells + i, d = j1 * cells + i1, su = s[x % step];
      const top = (gx[a] * u + gy[a] * v) * (1 - su) + (gx[b] * (u - 1) + gy[b] * v) * su;
      const low = (gx[c] * u + gy[c] * (v - 1)) * (1 - su) + (gx[d] * (u - 1) + gy[d] * (v - 1)) * su;
      out[y * n + x] += amp * (top + (low - top) * s[y % step]);
    }
  };
  for (const [cells, amp] of [[8, 0.5], [16, 0.32], [32, 0.16], [64, 0.07]]) add(h, cells, amp, cells);
  for (const [cells, amp] of [[8, 0.6], [16, 0.3], [32, 0.14], [64, 0.06]]) add(crack, cells, amp, cells + 1);
  const byte = v => Math.max(0, Math.min(255, Math.round(127.5 + 127.5 * v)));
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
    const k = y * n + x, at = (i, j) => h[((y + j + n) % n) * n + (x + i + n) % n];
    px[k * 4] = byte(h[k] * 1.9); px[k * 4 + 1] = byte((at(1, 0) - at(-1, 0)) * 7); px[k * 4 + 2] = byte((at(0, 1) - at(0, -1)) * 7); px[k * 4 + 3] = byte(crack[k] * 1.9);
  }
  const t = new THREE.DataTexture(px, n, n);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

// === detail ===
/** the noise for others' shaders */
export const noiseUniform = () => { NOISE.value ||= noiseTile(); return NOISE; };
/** the uniforms of DETAIL; one set per material */
export const detailUniforms = () => { NOISE.value ||= noiseTile(); return { uNoise: NOISE, uClose: { value: 0 }, uSides: { value: 1 } }; };
/** GLSL: grain(p) the coarse scale, always; detail(...) the rest. p: the world, up: the slope, s: how much lawn, rock, sand, snow
 *  (sum 1), steep: how broken the land is here, 0..1; -> the colour's factor, `bend`: what the normal leans by */
export const DETAIL = `
  uniform sampler2D uNoise; uniform float uClose, uSides;
  const mat2 TURN = mat2(0.8, 0.6, -0.6, 0.8);
  vec4 grain(vec2 p) { return texture2D(uNoise, TURN * p * 0.3) * 2.0 - 1.0; }
  /** one scale, on a steep slope seen from its sides as well: no streaks */
  vec4 layer(vec3 p, vec3 side, out vec3 lean) {
    vec4 n = texture2D(uNoise, p.xz, -0.4) * 2.0 - 1.0;
    lean = vec3(n.g, 0.0, n.b);
    if (side.y < 1.0) {
      vec4 a = texture2D(uNoise, p.zy, -0.4) * 2.0 - 1.0, b = texture2D(uNoise, p.xy, -0.4) * 2.0 - 1.0;
      n = n * side.y + a * side.x + b * side.z;
      lean = lean * side.y + vec3(0.0, a.b, a.g) * side.x + vec3(b.g, b.b, 0.0) * side.z;
    }
    return n;
  }
  float veins(float a, float w) { return 1.0 - smoothstep(0.0, w, abs(a)); }
  vec3 detail(vec3 p, vec3 up, vec4 n1, vec4 s, float steep, out vec3 bend) {
    vec2 w1 = n1.gb * TURN;
    vec3 lean1 = vec3(w1.x, 0.0, w1.y), lean2 = vec3(0.0), lean3 = vec3(0.0);
    vec4 n2 = vec4(0.0), n3 = vec4(0.0);
    float close = min(uClose, 1.0), closer = max(uClose - 1.0, 0.0);
    vec3 side = max(pow(abs(up), vec3(4.0)) - vec3(0.02, 0.0, 0.02), 0.0) * vec3(uSides, 1.0, uSides);
    side /= side.x + side.y + side.z;
    vec3 q = p + vec3(n1.a, 0.0, n1.r) * 0.05;                                  // each scale is bent by the one above it: the tile never shows
    if (close > 0.0) { n2 = layer(q * 2.4, side, lean2) * close; lean2 *= close; }
    if (closer > 0.0) { q.xz = TURN * (q.xz + n2.ar * 0.006); n3 = layer(q * 19.0, side, lean3) * closer; lean3 *= closer; lean3.xz = lean3.xz * TURN; }
    // rock: ledges and gullies (ridged noise) and cracks; lawn: tufts; sand: ripples; snow: drifts
    float ridge = (0.5 - abs(n1.a)) * 0.9 + (0.5 - abs(n2.a)) * 0.6 * close + (0.5 - abs(n3.a)) * 0.35 * closer;
    float h = n1.r * 0.6 + n2.r * 0.75 + n3.r * 0.8;
    float crack = max(veins(n2.a, 0.10) * close, veins(n3.a, 0.12) * 0.7 * closer);
    float wave = p.x * 9.0 + p.z * 16.0 + n1.r * 7.0 + n2.r, ripple = sin(wave) * (1.0 - smoothstep(0.5, 1.6, fwidth(wave))) * close;
    float f = h * dot(s, vec4(0.30, 0.22, 0.15, 0.05)) + (ridge - 0.45 - 0.3 * close - 0.17 * closer) * s.y * 0.42 - crack * s.y * 0.30 + ripple * s.z * 0.06;
    vec3 c = vec3(1.0 + f);
    c *= mix(vec3(1.0), vec3(1.14, 1.05, 0.76), s.x * smoothstep(-0.1, 0.5, n1.a + n2.r * 0.5) * 0.7);           // dry blades
    c *= mix(vec3(1.0), vec3(0.80, 0.97, 0.74), s.x * smoothstep(0.1, 0.6, n2.a - n1.r) * 0.6);                   // and lush ones
    c *= mix(vec3(1.0), vec3(0.86, 0.92, 1.0), s.w * (1.0 - smoothstep(-0.5, 0.1, h)) * 0.5);                              // blue hollows in the snow
    bend = (lean1 * (0.22 + 0.5 * steep) + lean2 * (0.6 + 0.3 * steep) + lean3 * 0.85) * dot(s, vec4(0.7, 1.0, 0.45, 0.3)) * close;
    return mix(vec3(1.0), c, close);
  }`;

// === holders ===
/** GLSL: the two heaviest territories at a place of the board (254: the country around), and how many pixels away the line is where they weigh the same.
 *  sh: the weights there, gx, gy: how they change from pixel to pixel */
export const HOLDERS = `
  uniform sampler2D uShare, uIds, uPal; uniform vec2 uFsize;
  ivec2 holders(vec2 fuv, vec4 sh, vec4 gx, vec4 gy, out float away) {
    const vec4 ONE = vec4(1.0);                                               // the fifth: what is missing to 1, the country around
    float s5[5] = float[5](sh.x, sh.y, sh.z, sh.w, 1.0 - dot(sh, ONE)), x5[5] = float[5](gx.x, gx.y, gx.z, gx.w, -dot(gx, ONE)), y5[5] = float[5](gy.x, gy.y, gy.z, gy.w, -dot(gy, ONE));
    int a = s5[1] > s5[0] ? 1 : 0, b = 1 - a;
    for (int i = 2; i < 5; i++) { if (s5[i] > s5[a]) { b = a; a = i; } else if (s5[i] > s5[b]) b = i; }
    away = (s5[a] - s5[b]) / max(length(vec2(x5[a] - x5[b], y5[a] - y5[b])), 1e-5);
    ivec4 id4 = ivec4(texelFetch(uIds, ivec2(clamp(fuv, 0.0, 0.9999) * uFsize), 0) * 255.0 + 0.5);
    int id[5] = int[5](id4.x, id4.y, id4.z, id4.w, 254);
    return ivec2(id[a], id[b]);
  }`;

// === material ===
/** the standard Lambert material with the ground's paint in it; U: the uniforms terrain.js fills (its fields, the palette, uBand, detailUniforms,
 *  uTheme: how much the kinds show through the calm land, sand at the shore or not, snow on the heights or not); outland: OUTLAND or the theme's;
 *  over: GLSL that brings its own vertices and paints over it (gfx/earth.js SURFACE) */
export function groundMaterial(U, outland = OUTLAND, over = null) {
  const mat = new THREE.MeshLambertMaterial({ vertexColors: true });
  mat.customProgramCacheKey = () => 'bollwerk-ground-34' + outland + (over?.key || '');
  mat.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    const vertex = sh.vertexShader;
    const kinds = KIND_RGB.map(c => { const k = new THREE.Color(c); return `vec3(${[k.r, k.g, k.b].map(v => v.toFixed(4)).join(', ')})`; });
    sh.vertexShader = `const vec3 KINDS_C[${kinds.length}] = vec3[${kinds.length}](${kinds.join(', ')});\nconst vec4 STUFF[${kinds.length}] = vec4[${kinds.length}](${[0, 0, 0, 0, 2, 1, 3, 2, 1, 1].map(k => `vec4(${[0, 1, 2, 3].map(i => i === k ? '1.0' : '0.0').join(', ')})`).join(', ')});\n` + (over ? '' : 'attribute vec3 aKind, aW;\n') + 'varying vec4 vStuff;\nvarying vec3 vKindC, vWp;\nvarying vec3 vUp;\n' + (over ? over.vertexHead + vertex.replace('#include <color_vertex>', '#include <color_vertex>\n' + over.vertex).replace('#include <beginnormal_vertex>', over.normal).replace('#include <begin_vertex>', over.position).replace('#include <shadowmap_vertex>', over.shade)
      : vertex.replace('#include <begin_vertex>', '#include <begin_vertex>\n  vKindC = KINDS_C[int(aKind.x + 0.5)] * aW.x + KINDS_C[int(aKind.y + 0.5)] * aW.y + KINDS_C[int(aKind.z + 0.5)] * aW.z; vWp = position; vUp = normal;\n  vStuff = STUFF[int(aKind.x + 0.5)] * aW.x + STUFF[int(aKind.y + 0.5)] * aW.y + STUFF[int(aKind.z + 0.5)] * aW.z;'));
    sh.fragmentShader = `uniform sampler2D uField; uniform vec2 uOrg, uSize; uniform float uBand, uReal, uMark; uniform vec3 uTheme; uniform sampler2D uNear;
      varying vec4 vStuff; varying vec3 vKindC, vWp, vUp;                // vStuff: how much lawn, rock, sand, snow
      vec3 gTone = vec3(0.1); float gSeam = 0.0; vec3 gGlow = vec3(0.0); vec3 gBend = vec3(0.0); float gFlat = 0.0, gLand = 0.0;      // gLand: how much of the pixel is land somebody holds
      ${DETAIL}${HOLDERS}
      ${over ? over.fragmentHead : ''}
      ` + sh.fragmentShader.replace('#include <map_fragment>', `
      {
        vec2 fuv = (vWp.xz - uOrg) / uSize;
        vec4 fld = texture2D(uField, fuv);
        vec4 near = texture2D(uNear, fuv);                                           // light and shade of the real relief; the fine coast
        if (uReal < 0.5) near = vec4(vec3(0.5), fld.a);
        vec2 rim = min(fuv, 1.0 - fuv) * uSize;
        gFlat = uReal * (1.0 - smoothstep(5.0, 13.0, min(rim.x, rim.y)));          // where the mesh sinks its own slope must not show
        float coastLine = near.a - 0.5;                                              // world units, inland positive, half a unit each way
        // The two heaviest territories here, blended over one pixel of the line where they weigh the same.
        vec4 sh = texture2D(uShare, fuv), gx = dFdx(sh), gy = dFdy(sh);
        vec3 c = vKindC; float lum;
        vec4 n1 = grain(vWp.xz);                                                    // the noise at its coarse scale, around 0
        // Magnified, the picture of the relief is looked up a little astray, by the noise: its texels never show.
        if (uReal > 0.5 && uClose > 0.0) near.rgb = mix(near.rgb, texture2D(uNear, fuv + (n1.gb * 0.07 + n1.ra * 0.03) / uSize).rgb, min(uClose, 1.0));
        float grain = 0.27 + n1.r * 0.2;
        c *= 0.78 + grain * 0.86;
        // Muted enamel greens, honey sandstone, blue-grey shadow faces.
        float green = smoothstep(0.0, 0.10, c.g - c.r);
        c = mix(c, c * vec3(0.74, 0.92, 1.28) + vec3(0.008, 0.016, 0.039), green);
        float cliff = 1.0 - smoothstep(0.58, 0.93, vUp.y);      // the rounded slope: a triangle's own would show the mesh as teeth
        float ridge = smoothstep(0.65, 1.8, vWp.y);
        float strata = sin(vWp.y * 20.0 + grain * 7.0) * 0.105 * (1.0 - smoothstep(0.04, 0.16, fwidth(vWp.y)));
        vec3 stone = mix(vec3(0.36, 0.255, 0.16), vec3(0.19, 0.205, 0.235), ridge);
        c = mix(c, stone * (0.71 + grain + strata), cliff * smoothstep(0.04, 0.35, vWp.y));
        float snow = max(smoothstep(2.6, 3.2, vWp.y + grain * 0.8 - cliff * 1.22) * uTheme.z, uTheme.x * vStuff.w * (1.0 - cliff * 0.6));
        c = mix(c, vec3(0.79, 0.855, 0.92), snow * 0.92);
        // A calm, warm land: the kinds only tinge the sand of it.
        lum = dot(c, vec3(0.3, 0.55, 0.15));
        c = mix(c, vec3(1.22, 0.93, 0.52) * (0.17 + lum * 0.78), (0.72 - 0.58 * uTheme.x) * (1.0 - snow));
        float dry = clamp(coastLine / max(fwidth(near.a), 0.004) + 0.5, 0.0, 1.0);
        vec3 wet = vec3(0.10, 0.125, 0.085);                                          // the sea's bed: the water lies over it
        if (dry > 0.0) {
          float away; ivec2 id = holders(fuv, sh, gx, gy, away); float other = 0.5 - min(0.5, away);
          float play = mix(id.x == 254 ? 0.0 : 1.0, id.y == 254 ? 0.0 : 1.0, other);           // 0: nobody plays there
          int look = uMark > 0.5 ? 2 : 1;                                             // into a layer (gfx/still.js): neither glow nor shade, they are laid on there
          vec3 own = pow(texelFetch(uPal, ivec2(id.x, 0), 0).rgb, vec3(2.2)); vec4 st = texelFetch(uPal, ivec2(id.x, look), 0);   // the palette holds sRGB bytes
          if (other > 0.0) {
            own = mix(own, pow(texelFetch(uPal, ivec2(id.y, 0), 0).rgb, vec3(2.2)), other);
            st = mix(st, texelFetch(uPal, ivec2(id.y, look), 0), other);
          }
          float shore = smoothstep(0.0, 0.06, coastLine);
          float band = (1.0 - smoothstep(0.03, uBand, fld.r)) * shore;              // along another territory: stronger, soft inwards
          float coast = (1.0 - smoothstep(0.1, 0.1 + uBand * 0.8, fld.g)) * shore;
          c = mix(${outland}, c, play);                                              // nobody's land: one pale colour, as beyond the rim
          lum = min(dot(c, vec3(0.333)), 0.42);
          own = mix(own, vec3(dot(own, vec3(0.3, 0.55, 0.15))), 0.04);
          c = mix(c, own * (0.14 + 1.5 * lum), (0.74 - 0.14 * uTheme.x * (1.0 - vStuff.w)) * play + 0.20 * max(band, coast * 0.6) * play);      // the owner's colour over the relief
          // the border: one narrow dark line, as wide as a pixel or two from afar, a thumb's breadth near by
          float apart = step(0.002, abs(texelFetch(uPal, ivec2(id.x, 0), 0).a - texelFetch(uPal, ivec2(id.y, 0), 0).a));      // two groups: wider, so that one sees what belongs together
          float wide = max(mix(1.0, 3.8, apart), mix(0.045, 0.17, apart) / max(length(fwidth(vWp.xz)), 1e-4))${over ? ' * (1.0 - uForm)' : ''}, seam = (1.0 - smoothstep(wide, wide + 1.2, away)) * shore;
          gSeam = seam;
          c = mix(c, vec3(0.030, 0.022, 0.014), max(seam * 0.94, (1.0 - smoothstep(0.01, 0.045, coastLine)) * 0.6));
          c *= mix(1.0, st.a, play) * pow(near.r * 2.0, mix(1.25, 0.35 + 0.45 * min(uClose, 1.0), play));      // the drawn relief lies over the colours; on the board quietly, from afar more so: who holds what comes first
          gTone = c;                              // the board's colour here without its grain: what the earth below begins with (gfx/earth.js)
          if (uClose > 0.0) {                    // === what the noise draws on lawn, rock, sand and snow; from afar nothing of it is reckoned ===
          float steep = smoothstep(0.02, 0.22, abs(near.r - 0.5)), beach = (1.0 - smoothstep(0.03, 0.22, coastLine + n1.r * 0.08)) * min(uClose, 1.0) * uTheme.y;
          vec4 s = mix(vec4(0.45, 0.2, 0.35, 0.0), vStuff, play); s.w = max(s.w, snow * play); s.xyz *= 1.0 - s.w;
          s.y = max(s.y, max(steep * 0.75, cliff) * (1.0 - s.w)); s.xz *= 1.0 - s.y; s.z = max(s.z, beach); s.xyw *= 1.0 - beach;
          s /= max(s.x + s.y + s.z + s.w, 0.01);
          c = mix(c, vec3(0.42, 0.33, 0.20) * (0.75 + 0.25 * smoothstep(0.02, 0.10, coastLine)), beach * 0.6);
          c *= detail(vWp, vUp, n1, s, steep, gBend);
          }
          gGlow = st.rgb * play;
          c = mix(wet, c, dry); gGlow *= dry; gBend *= dry; gLand = play * dry;
        } else c = wet;
        diffuseColor.rgb = c;
      }${over ? over.paint : ''}`).replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\n  normal = normalize(mix(normal, (viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz, gFlat) - (viewMatrix * vec4(gBend, 0.0)).xyz);\n  ' + (over ? over.fragmentNormal : ''))
      .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n  totalEmissiveRadiance += gGlow;')
      .replace('#include <dithering_fragment>', '#include <dithering_fragment>\n  if (uMark > 0.5) gl_FragColor.a = 1.0 - gLand;');
  };
  return mat;
}
