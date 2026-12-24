// The world from space: zooming out past the overview bends the board into a turning planet among stars, and back again.
// Real maps sit at their true longitude and latitude on Earth (welt.webp for the rest of the continents, faint night city
// lights after 1880); fictional and random worlds have a planet of their own in the map's colours.
//
//   overview (d0) ──▶ the sheet takes the board's place (.. dA) ──▶ it bends, k 0 .. 1 (.. dB) ──▶ the globe turns (.. dMax)
//
// There is ONE surface: a net over all longitudes and latitudes. Flat (k = 0) it lies exactly on the board and wears the board's own
// picture: prints of it, taken by a parallel camera at the view's own angle, one of the map and one of the country around. Then its
// radius of curvature comes from infinity down to the planet's, and it rolls up behind itself. Everything hangs on the distance alone.
// Three draw calls (sheet, stars, atmosphere rim), no shadow, nothing reckoned per picture but a few numbers; the board itself rests.
//
// === shaders ===  === helpers ===  === prints ===  === planet ===
import * as THREE from '../vendor/three.module.min.js';
import { settle } from './warm.js';
import { clamp, smooth } from './geo.js?v=15';
import { kindred, mapInfo } from '../maps/index.js?v=10';
import { LIGHT, Smooth } from './still.js';

const NO_PLANET = new Set(['weltraum', 'sternenzitadelle', 'burg', 'unterwelt']);
const SQ3 = Math.sqrt(3), D2R = Math.PI / 180;
const RIM_SCALE = 1.055, RIM_LIMB = Math.sqrt(1 - 1 / (RIM_SCALE * RIM_SCALE)); // cos(alpha) at the planet's horizon
const UI_IDS = ['bar', 'hud', 'hand', 'signs', 'overlay', 'bonus-map'];
const MARGIN = 14, AROUND = 110;       // the board's rim, and how far the country around it goes on beyond (gfx/water.js)
const _v = new THREE.Vector3(), _w = new THREE.Vector3(), _r = new THREE.Vector3(), _ray = new THREE.Raycaster(), _ndc = new THREE.Vector2();

// === shaders ===
const NOISE_GLSL = `
float hash31(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.x + p.y) * p.z);
}
vec3 hash33(vec3 p) {
  p = fract(p * vec3(0.1031, 0.1030, 0.0973));
  p += dot(p, p.yxz + 33.33);
  return fract((p.xxy + p.yxx) * p.zyx);
}
float vnoise(vec3 p) {
  vec3 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(mix(hash31(i), hash31(i + vec3(1.0, 0.0, 0.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 0.0)), hash31(i + vec3(1.0, 1.0, 0.0)), f.x), f.y),
    mix(mix(hash31(i + vec3(0.0, 0.0, 1.0)), hash31(i + vec3(1.0, 0.0, 1.0)), f.x),
        mix(hash31(i + vec3(0.0, 1.0, 1.0)), hash31(i + vec3(1.0, 1.0, 1.0)), f.x), f.y), f.z);
}
float fbm(vec3 p) {
  float v = 0.0, a = 0.5;
  for (int i = 0; i < 4; i++) { v += a * vnoise(p); p = p * 2.04 + vec3(13.1, 7.7, 5.3); a *= 0.5; }
  return v;
}`;

const OPEN_SEA = `
uniform sampler2D uWhole; uniform vec4 uWholeU, uWholeV, uWholeBox; uniform float uRimmed;      // uRimmed: the country around the board ends in haze (gfx/water.js)
/** what lies beyond the sheet: the darkest blue on the print's rim, flat as it is on the board; the haze there gives way to the deep sea as soon as the sheet bends */
vec3 openSea(float k) {
  vec3 sea = vec3(0.0, 0.157, 0.235), best = vec3(2.0);
  for (int i = 0; i < 8; i++) {
    vec3 at = vec3(mix(uWholeBox.x, uWholeBox.z, 0.02 + 0.32 * float(i % 4)), mix(uWholeBox.y, uWholeBox.w, i < 4 ? 0.03 : 0.97), 1.0), s = textureLod(uWhole, vec2(dot(uWholeU.xyz, at), dot(uWholeV.xyz, at)), 4.0).rgb;
    if (s.b > s.r + 0.04 && s.r + s.g + s.b < best.r + best.g + best.b) best = s;
  }
  return best.r > 1.0 ? sea : mix(best, sea, uRimmed * smoothstep(0.0, 0.12, k));
}`;

/** the board's own picture at a place of its plane (units from the map's middle); beyond the prints the open sea. lo, hi: how far from the outer print's rim it fades */
const BOARD = `
uniform sampler2D uMap; uniform vec4 uMapBox, uMapU, uMapV; uniform vec2 uFog; uniform vec3 uHaze;
float inside(vec2 at, vec4 box, float lo, float hi) { vec2 e = min(at - box.xy, box.zw - at) / (box.zw - box.xy); return smoothstep(lo, hi, e.x) * smoothstep(lo, hi, e.y); }
vec3 boardAt(vec2 at, vec3 sea, float there) {
  vec3 c = mix(sea, texture2D(uWhole, vec2(dot(uWholeU.xyz, vec3(at, 1.0)), dot(uWholeV.xyz, vec3(at, 1.0)))).rgb, there);
  return mix(c, texture2D(uMap, vec2(dot(uMapU.xyz, vec3(at, 1.0)), dot(uMapV.xyz, vec3(at, 1.0)))).rgb, inside(at, uMapBox, 0.0, 0.02));
}
vec3 hazed(vec3 c, float depth, float k) { return mix(c, uHaze, smoothstep(uFog.x, uFog.y, depth) * (1.0 - smoothstep(0.0, 0.3, k))); }`;

// The sheet, in units, from the map's middle: x east, y up, -z north. A meridian is an arc of the radius R / k, as long as it is on the board; the parallels
// roll round the planet's axis, their length going from the board's projection to the true one. At k = 1 that is the sphere, at 0 the board.
const PLANET_VERT = `
uniform float uK, uR, uWide, uLatC, uSpin;
${OPEN_SEA}
varying vec3 vWorldN, vWorldP; varying vec2 vPlace, vFlat; varying float vDepth; varying vec3 vSea;
float bow(float a) { float s = sin(a * 0.5); return 2.0 * s * s; }      // 1 - cos a
void main() {
  float lam = position.x * 6.28318531, lat = position.y * 3.14159265, psi = lat - uLatC, k = max(uK, 1e-4), roll = k * lam + uSpin;
  vec3 E = vec3(1.0, 0.0, 0.0), U = vec3(0.0, 1.0, 0.0), N = vec3(0.0, 0.0, -1.0), inward = sin(uLatC) * N - cos(uLatC) * U;
  vec3 turn = sin(roll) * E + bow(roll) * inward, at = uR / k * (sin(k * psi) * N - bow(k * psi) * U) + mix(uWide, uR * cos(lat), k) / k * turn;
  vec3 east = cos(roll) * E + sin(roll) * inward, north = cos(k * psi) * N - sin(k * psi) * U - sin(lat) * turn;
  vPlace = vec2(lam, lat); vFlat = vec2(uWide * lam, -uR * psi);
  vSea = openSea(uK);
  vec4 wp = modelMatrix * vec4(at, 1.0), mv = viewMatrix * wp;
  vWorldP = wp.xyz; vDepth = -mv.z;
  vWorldN = normalize(mat3(modelMatrix) * cross(east, north));
  gl_Position = projectionMatrix * mv;
}`;

const PLANET_FRAG = `
uniform sampler2D uEarth, uWhole, uHeld;
uniform float uFade, uK, uRimmed, uSpace, uTime, uReal, uCities, uHasEarth, uLonC;
uniform vec2 uEarthSize;
uniform vec4 uWholeBox, uWholeU, uWholeV, uHeldAt;                // the prints' places on the board: x0, z0, x1, z1, and where a place lies in them
uniform vec3 uSunDir, uSeaDeep, uSeaShallow, uLandA, uLandB, uAtmoCol;
varying vec3 vWorldN, vWorldP, vSea; varying vec2 vPlace, vFlat; varying float vDepth;
${LIGHT}
${BOARD}
${NOISE_GLSL}

vec2 sampleWelt(float lonDeg, float latDeg) {
  float wx = ((lonDeg + 169.0) / 3.272727 - 0.5) * 1.7320508;
  float wz = ((78.0 - latDeg) / 2.834265 - 0.5) * 1.5;
  vec2 uv = vec2((wx + 14.0) * 4.0 / uEarthSize.x, (wz + 14.0) * 4.0 / uEarthSize.y);
  if (uv.x <= 0.002 || uv.x >= 0.998 || uv.y <= 0.002 || uv.y >= 0.998) return vec2(0.0);
  vec4 s = texture2D(uEarth, uv);
  return vec2(s.a, s.r);
}

float cityPoints(vec3 p, float scale, float density, float pfw) {
  vec3 q = p * scale, id = floor(q);
  vec3 h = hash33(id);
  if (h.x < density) return 0.0;
  vec3 c = normalize(id + 0.5 + (h - 0.5) * 0.62) * scale;
  float dist = length(q - c);
  float rad = clamp(pfw * scale * 0.55, 0.035, 0.22);
  float bright = 0.35 + 0.65 * fract(h.y * 23.17);
  return exp(-dist * dist / max(rad * rad * 0.42, 1e-6)) * (1.0 - smoothstep(0.22, 0.32, dist)) * bright;
}

void main() {
  float lonR = vPlace.x + uLonC; vec3 p = vec3(cos(vPlace.y) * sin(lonR), sin(vPlace.y), cos(vPlace.y) * cos(lonR));
  vec3 N = normalize(vWorldN);
  vec3 V = normalize(cameraPosition - vWorldP);
  float pfw = sqrt(dot(dFdx(p), dFdx(p)) + dot(dFdy(p), dFdy(p)));
  float lonDeg = degrees(lonR), latDeg = degrees(vPlace.y);

  float land = 0.0, elev = 0.0, desert = 0.0, pack = 0.0;
  vec3 baseCol, seaCol;

  if (uReal > 0.5) {
    float n1 = fbm(p * 3.8 + vec3(1.7, 9.2, 3.4));
    float n2 = fbm(p * 11.0 + vec3(5.2, 1.3, 7.1));
    if (uHasEarth > 0.5) {
      float wlon = mod(lonDeg + 169.0, 360.0) - 169.0;
      vec2 e1 = sampleWelt(wlon, latDeg);
      float wlon2 = wlon < 11.0 ? wlon + 360.0 : wlon - 360.0;
      vec2 e2 = sampleWelt(wlon2, latDeg);
      land = max(e1.x, e2.x);
      elev = max(e1.y, e2.y);
      // Antarctica south of welt.webp and Arctic ice near the North Pole
      float ant = 1.0 - smoothstep(-70.0, -62.0, latDeg + (n1 - 0.5) * 8.0);
      land = max(land, ant);
      elev = max(elev, ant * (0.28 + 0.25 * n2));
    } else {
      float q = fbm(p * 2.6 + vec3(2.1, 4.7, 1.3));
      land = smoothstep(0.49, 0.54, q);
      elev = clamp((q - 0.5) * 2.2, 0.0, 1.0);
    }
    float alat = abs(latDeg);
    seaCol = mix(vec3(0.010, 0.032, 0.072), vec3(0.026, 0.088, 0.135), smoothstep(0.03, 0.50, land) * 0.85 + n2 * 0.15);
    float dryT = (alat - 24.0) / 13.0;
    float dryBand = exp(-dryT * dryT);
    desert = clamp(dryBand * smoothstep(0.30, 0.62, 1.0 - n1 + (n2 - 0.5) * 0.25), 0.0, 1.0);
    vec3 lush = mix(vec3(0.045, 0.105, 0.034), vec3(0.090, 0.135, 0.052), smoothstep(8.0, 46.0, alat));
    vec3 arid = vec3(0.32, 0.24, 0.13);
    vec3 boreal = vec3(0.105, 0.122, 0.084);
    vec3 ground = mix(lush, arid, desert);
    ground = mix(ground, boreal, smoothstep(50.0, 66.0, alat));
    ground = mix(ground, vec3(0.21, 0.19, 0.16), smoothstep(0.30, 0.58, elev));
    float ice = max(smoothstep(0.56, 0.78, elev), smoothstep(66.0, 77.0, alat + (n1 - 0.5) * 7.0));
    ground = mix(ground, vec3(0.76, 0.81, 0.86), ice);
    ground *= 0.86 + 0.28 * n2;
    // Polar sea ice near the North Pole
    pack = smoothstep(79.0, 86.0, latDeg + (n1 - 0.5) * 6.0);
    seaCol = mix(seaCol, vec3(0.55, 0.64, 0.72), pack * 0.75);
    baseCol = mix(seaCol, ground, smoothstep(0.42, 0.56, land));
  } else {
    float q = fbm(p * 2.5 + vec3(3.1, 1.9, 6.4));
    float d = fbm(p * 7.5 + vec3(8.4, 2.7, 4.1));
    vec2 off = abs((vFlat - uHeldAt.xy) / uHeldAt.zw - 0.5) * 2.0; float open = pow(pow(off.x, 4.0) + pow(off.y, 4.0), 0.25) + (d - 0.5) * 0.7;      // round the map the sea is open
    float h = q * 0.78 + d * 0.22 - 0.4 * (1.0 - smoothstep(0.95, 1.45, open));
    land = smoothstep(0.47, 0.54, h);
    elev = clamp((h - 0.48) * 2.5, 0.0, 1.0);
    seaCol = mix(uSeaDeep, uSeaShallow, smoothstep(0.30, 0.50, h));
    vec3 ground = mix(uLandA, uLandB, smoothstep(0.25, 0.75, d));
    ground = mix(ground, vec3(0.72, 0.77, 0.82), max(smoothstep(0.62, 0.86, elev), smoothstep(72.0, 84.0, abs(latDeg) + (d - 0.5) * 8.0)));
    ground *= 0.88 + 0.24 * vnoise(p * 18.0);
    baseCol = mix(seaCol, ground, land);
  }

  // Soft day/night terminator and warm twilight belt
  float ndl = dot(N, uSunDir);
  float day = smoothstep(-0.26, 0.36, ndl);
  float d0 = smoothstep(-0.16, 1.0, ndl);
  float diff = d0 * sqrt(d0);
  float twiT = (ndl + 0.04) / 0.22;
  float twilight = exp(-twiT * twiT);
  vec3 lit = baseCol * (vec3(0.012, 0.019, 0.038) + vec3(1.12, 1.06, 0.96) * (diff * 0.90 + day * 0.26) + vec3(0.32, 0.13, 0.05) * twilight * 0.34);

  // Strict water mask (never glint on land or polar ice)
  float seaMask = (uReal > 0.5 ? 1.0 - smoothstep(0.28, 0.48, land) : 1.0 - smoothstep(0.38, 0.50, land)) * (1.0 - pack);

  // The board's own picture. Held land wears it to the end; the sea and the country around turn, where they lie, into the planet's while it bends
  // (on an invented planet nobody's land stays as well: it is nowhere else)
  float bends = uRimmed * smoothstep(0.0, 0.12, uK), there = inside(vFlat, uWholeBox, 0.13 * bends, mix(0.06, 0.30, bends)); vec3 board = boardAt(vFlat, vSea, there);
  vec2 huv = (vFlat - uHeldAt.xy) / uHeldAt.zw, rimuv = min(huv, 1.0 - huv); float held = smoothstep(0.35, 0.65, texture2D(uHeld, huv).r) * step(0.0, min(rimuv.x, rimuv.y));
  vec2 brink = 1.0 - abs(vPlace) / vec2(3.14159265, 1.57079633); board = mix(board, vSea, (1.0 - smoothstep(0.0, 0.035, min(brink.x, brink.y))) * smoothstep(0.0, 0.05, uK) * (1.0 - smoothstep(0.1, 0.35, uK)));      // as it leaves the board it ends softly in the sea
  // where the print of the country around ends the earth goes on at once, at first in that country's pale brown
  if (uRimmed > 0.5) { float dry = smoothstep(0.42, 0.56, land); lit = mix(mix(light(vSea), vec3(0.185, 0.135, 0.062) * (0.7 + 0.9 * elev), dry), lit, smoothstep(0.12, 0.75, uK)); }
  float own = max(held, (1.0 - smoothstep(0.12, 0.75, uK)) * mix(1.0, there, bends));
  if (own > 0.0) {
    vec3 raw = light(board), sunlit = raw * mix(vec3(0.020, 0.030, 0.058), vec3(0.72 + 0.42 * diff), day) + raw * vec3(0.28, 0.12, 0.04) * twilight * 0.28;
    lit = mix(lit, mix(raw, sunlit, uSpace), own);
    float wet = smoothstep(0.02, 0.10, board.b - max(board.r, board.g * 0.92));
    if (uReal > 0.5) { seaMask *= 1.0 - held; land = max(land, held); } else { seaMask = mix(seaMask, wet, own); land = mix(land, 1.0 - wet, own); }
  }

  // Sun glint on water: small, soft, warm, broken by waves, strictly water-only
  if (seaMask > 0.001 && ndl > -0.02 && uSpace > 0.001) {
    vec3 H = normalize(uSunDir + V);
    float ndh0 = max(dot(N, H), 0.0);
    if (ndh0 > 0.94) {
      vec3 wp1 = p * 58.0 + vec3(uTime * 0.18, uTime * 0.07, -uTime * 0.14);
      vec3 wp2 = p * 125.0 + vec3(-uTime * 0.24, uTime * 0.11, uTime * 0.19);
      float w1 = vnoise(wp1) - 0.5;
      float w2 = vnoise(wp2) - 0.5;
      float w3 = vnoise(wp1 + vec3(3.7, 5.1, 2.3)) - 0.5;
      vec3 t1 = normalize(abs(N.y) < 0.95 ? cross(vec3(0.0, 1.0, 0.0), N) : cross(vec3(1.0, 0.0, 0.0), N));
      vec3 t2 = cross(N, t1);
      vec3 Nw = normalize(N + t1 * (w1 * 0.045 + w2 * 0.025) + t2 * (w3 * 0.045 - w2 * 0.025));
      float ndh = max(dot(Nw, H), 0.0);
      float shimmer = 0.45 + 0.55 * smoothstep(0.32, 0.78, vnoise(p * 170.0 + vec3(uTime * 0.30, -uTime * 0.20, uTime * 0.15)));
      shimmer = mix(shimmer, 0.72, smoothstep(0.15, 0.5, pfw * 170.0));
      float glint = (pow(max(ndh, 1e-5), 520.0) * 0.30 * shimmer + pow(ndh0, 220.0) * 0.07 * (0.6 + 0.4 * shimmer)) * seaMask * smoothstep(-0.02, 0.28, ndl) * uSpace;
      lit += vec3(1.0, 0.84, 0.58) * glint;
    }
  }

  // Thin drifting procedural clouds
  float cloud = 0.0;
  if (uSpace > 0.001) {
    float ca = uTime * 0.014, cc = cos(ca), cs = sin(ca);
    vec3 cp = vec3(p.x * cc + p.z * cs, p.y, -p.x * cs + p.z * cc);
    float wa = fbm(cp * 2.4 + vec3(1.2, 3.4, 5.6)) - 0.5;
    float wb = fbm(cp * 2.4 + vec3(6.1, 2.3, 1.4)) - 0.5;
    float cRaw = fbm(cp * 3.6 + vec3(wa, wb, (wa - wb) * 0.7) * 1.25 + vec3(0.0, uTime * 0.004, 0.0));
    float bands = 0.85 + 0.15 * cos(latDeg * 0.11);
    cloud = smoothstep(0.50, 0.76, cRaw * bands) * 0.62 * uSpace;
    lit *= 1.0 - cloud * 0.24 * day;
    vec3 cloudCol = mix(vec3(0.015, 0.022, 0.046), vec3(0.95, 0.96, 0.98), day) * (0.26 + 0.78 * diff) + vec3(0.38, 0.17, 0.07) * twilight * 0.34;
    lit = mix(lit, cloudCol, cloud);
  }

  // Faint pinpoint city lights on the night side of real maps after 1880 only
  if (uCities > 0.5 && ndl < 0.14 && uSpace > 0.001) {
    float night = 1.0 - smoothstep(-0.28, 0.12, ndl);
    float landMask = smoothstep(0.54, 0.74, land);
    float hab = (1.0 - smoothstep(48.0, 64.0, abs(latDeg))) * (1.0 - desert * 0.85) * (1.0 - smoothstep(0.14, 0.48, elev));
    float tempT = (abs(latDeg) - 36.0) / 22.0;
    float tempBand = 0.5 + 0.5 * exp(-tempT * tempT);
    float region = smoothstep(0.46, 0.76, fbm(p * 8.5 + vec3(4.1, 2.3, 8.7)));
    float pts = cityPoints(p, 75.0, mix(0.975, 0.80, region), pfw) * 0.95
              + cityPoints(p, 135.0, mix(0.982, 0.76, region), pfw) * 0.55;
    lit += vec3(1.0, 0.76, 0.38) * pts * night * landMask * hab * tempBand * (1.0 - cloud * 0.75) * 0.90 * uSpace;
  }

  // Thin inner Fresnel atmosphere scatter
  float ndv = clamp(dot(N, V), 0.0, 1.0);
  float fres = pow(max(1.0 - ndv, 1e-5), 3.6);
  vec3 atmo = mix(uAtmoCol, vec3(0.95, 0.48, 0.24), twilight * 0.48);
  lit += atmo * fres * (0.08 + 0.86 * smoothstep(-0.30, 0.36, ndl)) * 0.78 * uSpace;

  gl_FragColor = vec4(lit, uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor.rgb = hazed(gl_FragColor.rgb, vDepth, uK);      // the board's haze
}`;

const STAR_VERT = `
uniform float uK;
${OPEN_SEA}
varying vec3 vDir, vSea;
void main() {
  vSea = openSea(uK);
  vDir = position;
  vec4 p = modelViewMatrix * vec4(position, 0.0);
  gl_Position = projectionMatrix * vec4(p.xyz, 1.0);
  gl_Position.z = gl_Position.w * 0.999999;
}`;

const STAR_FRAG = `
uniform float uFade, uK; uniform vec3 uMiddle;
uniform sampler2D uWhole; uniform vec4 uWholeBox, uWholeU, uWholeV;
varying vec3 vDir, vSea;
${BOARD}
${NOISE_GLSL}

vec3 starColor(float t) {
  vec3 blue = vec3(0.66, 0.82, 1.0);
  vec3 white = vec3(0.97, 0.97, 1.0);
  vec3 warm = vec3(1.0, 0.90, 0.72);
  vec3 amber = vec3(1.0, 0.68, 0.46);
  if (t < 0.35) return mix(blue, white, t / 0.35);
  if (t < 0.75) return mix(white, warm, (t - 0.35) / 0.40);
  return mix(warm, amber, (t - 0.75) / 0.25);
}

vec3 starLayer(vec3 d, float scale, float density, float sizeMul, float halo, float dfw) {
  vec3 q = d * scale, id = floor(q);
  vec3 h = hash33(id);
  if (h.x < density) return vec3(0.0);
  vec3 c = normalize(id + 0.5 + (h - 0.5) * 0.62) * scale;
  float dist = length(q - c);
  float rVar = fract(h.y * 19.37);
  float rad = clamp(dfw * scale * sizeMul * (0.65 + 0.95 * rVar), 0.012, 0.24);
  float edge = 1.0 - smoothstep(0.20, 0.32, dist);
  float core = exp(-dist * dist / max(rad * rad * 0.38, 1e-6));
  float glow = halo > 0.0 ? exp(-dist / max(rad * 1.6, 1e-4)) * halo : 0.0;
  float mag = 0.18 + 0.95 * pow(max(rVar, 1e-5), 1.9);
  return starColor(h.z) * (core + glow) * edge * mag;
}

void main() {
  vec3 d = normalize(vDir);
  float dfw = sqrt(dot(dFdx(d), dFdx(d)) + dot(dFdy(d), dFdy(d)));
  // Nearly black deep space
  vec3 col = vec3(0.0004, 0.0006, 0.0014);
  // Faint procedural Milky Way band with dust rift
  float gLat = dot(d, normalize(vec3(0.32, 0.78, -0.54)));
  float band = exp(-gLat * gLat * 14.0);
  if (band > 0.01) {
    float m1 = fbm(d * 5.0 + vec3(1.4, 3.7, 2.2));
    float m2 = fbm(d * 13.0 + vec3(6.2, 1.9, 4.8));
    float clouds = smoothstep(0.28, 0.78, m1 * 0.65 + m2 * 0.35);
    float rT = (gLat + (m1 - 0.5) * 0.11) * 16.0;
    float rift = exp(-rT * rT) * smoothstep(0.36, 0.72, m2);
    vec3 mw = mix(vec3(0.0042, 0.0048, 0.0085), vec3(0.0082, 0.0072, 0.0068), smoothstep(0.45, 0.85, m1));
    col += mw * band * (0.28 + 0.72 * clouds) * (1.0 - rift * 0.65);
  }
  // Stars of varied size, brightness and spectral colour (denser along the Milky Way)
  col += starLayer(d, 185.0, mix(0.985, 0.91, band), 0.70, 0.0, dfw) * 0.52;
  col += starLayer(d, 96.0, mix(0.982, 0.94, band), 0.95, 0.06, dfw) * 1.00;
  col += starLayer(d, 44.0, 0.985, 1.35, 0.18, dfw) * 1.55;
  gl_FragColor = vec4(col, uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  // behind the flat sheet lies the board as it goes on, where the eye's ray meets its plane; with the bending it goes over into space
  float out_ = smoothstep(0.0, 0.3, uK);
  if (out_ < 1.0) {
    vec3 p = cameraPosition + d * (cameraPosition.y / max(-d.y, 1e-3)); vec2 at = p.xz - uMiddle.xz;
    gl_FragColor.rgb = mix(hazed(boardAt(at, vSea, inside(at, uWholeBox, 0.0, 0.06)), -(viewMatrix * vec4(p, 1.0)).z, uK), gl_FragColor.rgb, out_);
  }
}`;

const RIM_VERT = `
varying vec3 vWorldN, vWorldP;
void main() {
  vec4 wp = modelMatrix * vec4(position, 1.0);
  vWorldP = wp.xyz;
  vWorldN = normalize(mat3(modelMatrix) * normal);
  gl_Position = projectionMatrix * viewMatrix * wp;
}`;

const RIM_FRAG = `
uniform float uFade, uLimb;
uniform vec3 uSunDir, uAtmoCol;
varying vec3 vWorldN, vWorldP;
void main() {
  vec3 N = normalize(vWorldN);
  vec3 V = normalize(cameraPosition - vWorldP);
  float rim = clamp(dot(-N, V) / uLimb, 0.0, 1.0);
  float glow = rim * rim * rim;
  float lit = 0.06 + 0.94 * smoothstep(-0.34, 0.40, dot(N, uSunDir));
  gl_FragColor = vec4(uAtmoCol * glow * lit * 1.15, uFade);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

// === helpers ===
/** real maps after 1880 (and the modern world map) get faint night-side city lights */
function hasCityLights(id, isReal) {
  if (!isReal) return false;
  if (id === 'welt') return true;
  const dates = mapInfo(id)?.dates || '';
  if (!dates || /v\.\s*Chr\./i.test(dates)) return false;
  const m = /\b(\d{3,4})\b/.exec(dates);
  return !!m && Number(m[1]) > 1880;
}

function makeDummyTex() {
  const t = new THREE.DataTexture(new Uint8Array([0, 0, 0, 0]), 1, 1);
  t.needsUpdate = true;
  return t;
}

/** fictional planet palette from theme.sky / theme.sea */
function fictionPalette(theme) {
  const seaHex = Array.isArray(theme?.sea) ? theme.sea : null;
  const valid = c => typeof c === 'string' && c.startsWith('#');
  const seaDeep = new THREE.Color(valid(seaHex?.[0]) ? seaHex[0] : '#0d2b40').multiplyScalar(0.55);
  const seaShallow = new THREE.Color(valid(seaHex?.[2]) ? seaHex[2] : '#1c5a74').multiplyScalar(0.82);
  const skyHex = Array.isArray(theme?.sky) ? theme.sky : null;
  const atmo = new THREE.Color(valid(skyHex?.[1]) ? skyHex[1] : '#428cf0');
  atmo.offsetHSL(0, 0.12, 0.14);
  const cold = valid(skyHex?.[0]) && new THREE.Color(skyHex[0]).getHSL({}).s < 0.25;
  const landA = new THREE.Color(cold ? '#3a4f46' : '#436e36');
  const landB = new THREE.Color(cold ? '#889aa8' : '#a88f5a');
  return { seaDeep, seaShallow, landA, landB, atmo };
}

// === prints ===
let easel = null;                      // the surface prints are drawn on; given up after each
/** the board's picture on its own plane: taken by a parallel camera at the view's angle, so that what stands on it leans as one saw it lean */
class Print {
  constructor(box) { this.box = box; this.tex = new THREE.Texture(); this.u = new THREE.Vector4(); this.v = new THREE.Vector4(); }
  alive(gl) { return !!this.fbo && gl.isFramebuffer(this.fbo); }
  /** look: the camera's turn; d: how far it is; cx, cz: the map's middle; most: points across at the most; draw(camera) */
  take(renderer, look, d, cx, cz, most, draw) {
    const gl = renderer.getContext(), [x0, z0, x1, z1] = this.box, cam = new THREE.OrthographicCamera(), k = renderer.getPixelRatio();
    cam.quaternion.copy(look); cam.position.set(0, 0, d).applyQuaternion(look).add(_v.set(cx, 0, cz)); cam.updateMatrixWorld();
    let l = Infinity, r = -Infinity, b = Infinity, t = -Infinity, deep = 0;
    for (const x of [x0, x1]) for (const z of [z0, z1]) { _v.set(cx + x, 0, cz + z).applyMatrix4(cam.matrixWorldInverse); l = Math.min(l, _v.x); r = Math.max(r, _v.x); b = Math.min(b, _v.y); t = Math.max(t, _v.y); deep = Math.max(deep, Math.abs(_v.z + d)); }
    Object.assign(cam, { left: l - 1, right: r + 1, bottom: b - 1, top: t + 4, near: d - deep - 20, far: d + deep + 20 }); cam.updateProjectionMatrix();
    const wide = cam.right - cam.left, high = cam.top - cam.bottom, f = Math.min(most / wide, most / high), w = Math.max(2, Math.round(wide * f)), h = Math.max(2, Math.round(high * f));
    if (!this.alive(gl)) { const q = renderer.properties.get(this.tex); q.__webglTexture = gl.createTexture(); q.__webglInit = true; this.fbo = gl.createFramebuffer(); this.w = 0; }
    const raw = this.raw = renderer.properties.get(this.tex).__webglTexture;
    if (this.w !== w || this.h !== h) {
      this.w = w; this.h = h; renderer.state.bindTexture(gl.TEXTURE_2D, raw); for (const n of [gl.UNPACK_FLIP_Y_WEBGL, gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL]) gl.pixelStorei(n, false);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA8, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
      const soft = renderer.extensions.get('EXT_texture_filter_anisotropic'); if (soft) gl.texParameterf(gl.TEXTURE_2D, soft.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, renderer.capabilities.getMaxAnisotropy()));
      gl.bindFramebuffer(gl.FRAMEBUFFER, this.fbo); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, raw, 0); renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    }
    easel ||= new Smooth(renderer); const was = renderer.getViewport(new THREE.Vector4());
    easel.size(w, h); easel.on = true; easel.bind();
    try { renderer.setViewport(0, 0, w / k, h / k); draw(cam); } finally { renderer.setViewport(was); easel.blit(this.fbo, gl.COLOR_BUFFER_BIT); easel.on = false; renderer.state.bindFramebuffer(gl.FRAMEBUFFER, null); gl.bindFramebuffer(gl.FRAMEBUFFER, null); easel.size(1, 1); }
    renderer.state.bindTexture(gl.TEXTURE_2D, raw); gl.generateMipmap(gl.TEXTURE_2D);
    const e = cam.projectionMatrix.multiply(cam.matrixWorldInverse).elements, row = i => [e[i] / 2, e[8 + i] / 2, (e[i] * cx + e[8 + i] * cz + e[12 + i] + 1) / 2];
    this.u.set(...row(0), 0); this.v.set(...row(1), 0);
  }
  dispose(gl) { if (this.alive(gl)) { gl.deleteFramebuffer(this.fbo); gl.deleteTexture(this.raw); } this.fbo = null; }
}

// === planet ===
export class Planet {
  /** null for maps that keep the old overview limit (weltraum, burg, unterwelt) */
  static forMap(id, data, state, W, D, raster = null) {
    if (!id || !state?.terr?.length || NO_PLANET.has(kindred(id))) return null;
    return new Planet(id, data, state, W, D, raster);
  }

  constructor(id, data, state, W, D, raster = null) {
    this.id = id; this.data = data; this.raster = raster;
    this.isReal = !data?.theme && data?.latStep > 0 && data.lon0 !== undefined && id !== 'tutorial';
    this.cityLights = hasCityLights(id, this.isReal);

    // The map's middle, and the projection of its board: units for a radian of latitude (the planet's radius) and of longitude
    let xMin = Infinity, xMax = -Infinity, zMin = Infinity, zMax = -Infinity;
    for (const t of state.terr) for (const [c, r] of t.cells) {
      const x = SQ3 * (c + 0.5 * (r & 1)), z = 1.5 * r;
      if (x < xMin) xMin = x; if (x > xMax) xMax = x;
      if (z < zMin) zMin = z; if (z > zMax) zMax = z;
    }
    this.cx = (xMin + xMax) / 2; this.cz = (zMin + zMax) / 2;
    if (this.isReal) {
      this.R = 1.5 / data.latStep / D2R; this.wide = SQ3 / data.lonStep / D2R;
      if (id === 'welt') this.cx = (180 * D2R) * this.wide - SQ3 / 2;      // the whole round: its sheet ends where the board does
      this.lonC = (data.lon0 + (this.cx / SQ3 + 0.5) * data.lonStep) * D2R; this.latC = (data.latTop - (this.cz / 1.5 + 0.5) * data.latStep) * D2R;
    } else { this.R = this.wide = 1.45 * Math.max(W, D); this.lonC = this.latC = 0; }

    // where the flat sheet ends; what is printed: the map with its rim, and more coarsely what lies around it, beyond the sheet as well
    this.ends = [-Math.PI * this.wide, -this.R * (Math.PI / 2 - this.latC), Math.PI * this.wide, this.R * (Math.PI / 2 + this.latC)];
    this.rimmed = this.isReal && id !== 'welt'; const frame = m => new Print([-m - this.cx, -m - this.cz, W + m - this.cx, D + m - this.cz]);
    this.print = frame(MARGIN); this.around = frame(MARGIN + (this.rimmed ? AROUND : 60));
    this.stale = this.fresh = true; this.printed = 0; this.look = new THREE.Quaternion(); this._seen = this._sign(state);

    this.center = new THREE.Vector3(this.cx, -this.R, this.cz); this.rFar = this.R; this.rCur = this.R;
    this.d0 = 100; this.dA = 105; this.dB = 300; this.dMax = 400; this.sinA = 0.3;
    this.fade = 0; this.bend = 0; this.active = false; this.opaque = false;
    this.spin = 0; this.time = 0; this.phi0 = 0.55; this.theta0 = 0;
    this.uiAlpha = 1; this.uiHidden = false; this._uiEls = null; this.farRaised = false;
    this.scene = null; this.disposed = false; this._tex = [];
  }

  /** farthest camera distance for this viewport; planet fills ~70 % of the free height at the far end */
  far(overviewMax, camera, w, h, top, bottom) {
    this.d0 = overviewMax;
    const tv = Math.tan(camera.fov * Math.PI / 360);
    const freeFrac = Math.max(0.25, Math.min((h - top - bottom) / Math.max(1, h), (w / Math.max(1, h)) * 0.92));
    const halfAng = 0.70 * freeFrac * tv;
    this.sinA = halfAng / Math.hypot(1, halfAng);
    this.dMax = Math.max(overviewMax * 2.5, this.R / this.sinA);
    this.dA = overviewMax * 1.04; this.dB = this.dA * (this.dMax / this.dA) ** 0.86;
    this.rFar = this.dMax * this.sinA;
    return this.dMax;
  }

  /** who holds what with how many, in whose colour: another sign, another print */
  _sign(s) { return s.terr.map(t => t.owner + ':' + t.armies).join() + s.players.map(p => p.color).join(); }
  /** notify the planet of a state change */
  update(s) {
    if (!s || this.disposed) return;
    const sign = this._sign(s); if (sign !== this._seen) { this._seen = sign; this.stale = true; }
  }

  _attach(tex, srgb) {
    tex.flipY = false;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;
    tex.generateMipmaps = true;
    tex.wrapS = tex.wrapT = THREE.ClampToEdgeWrapping;
    if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
    tex.needsUpdate = true;
    this._tex.push(tex);
    return tex;
  }

  /** build meshes, compile materials and fetch textures on first zoom past overview */
  _init(stir) {
    if (this.scene || this.disposed) return;
    const pal = this.isReal
      ? { seaDeep: new THREE.Color('#091b2e'), seaShallow: new THREE.Color('#164560'), landA: new THREE.Color('#3b5d2e'), landB: new THREE.Color('#8e7a52'), atmo: new THREE.Color('#4d9bff') }
      : fictionPalette(this.data?.theme);
    const dummy = makeDummyTex(); this._tex.push(dummy);
    const { print, around } = this, u = this.u = {
      uEarth: { value: dummy }, uMap: { value: print.tex }, uWhole: { value: around.tex }, uHeld: { value: dummy },
      uFade: { value: 0 }, uK: { value: 0 }, uSpace: { value: 0 }, uTime: { value: 0 }, uSpin: { value: 0 },
      uR: { value: this.R }, uWide: { value: this.wide }, uLonC: { value: this.lonC }, uLatC: { value: this.latC },
      uReal: { value: this.isReal ? 1 : 0 }, uCities: { value: this.cityLights ? 1 : 0 }, uHasEarth: { value: 0 }, uEarthSize: { value: new THREE.Vector2(875, 400) },
      uRimmed: { value: this.rimmed ? 1 : 0 }, uMiddle: { value: new THREE.Vector3(this.cx, 0, this.cz) }, uMapBox: { value: new THREE.Vector4(...print.box) }, uWholeBox: { value: new THREE.Vector4(...around.box) }, uHeldAt: { value: new THREE.Vector4(0, 0, 1, 1) },
      uMapU: { value: print.u }, uMapV: { value: print.v }, uWholeU: { value: around.u }, uWholeV: { value: around.v },
      uHaze: { value: new THREE.Vector3() }, uFog: { value: new THREE.Vector2(1e6, 2e6) },
      uSunDir: { value: new THREE.Vector3(-0.6, 0.5, 0.6).normalize() },
      uSeaDeep: { value: pal.seaDeep }, uSeaShallow: { value: pal.seaShallow }, uLandA: { value: pal.landA }, uLandB: { value: pal.landB }, uAtmoCol: { value: pal.atmo },
    };
    const r = this.raster;
    if (r?.w && r.h) {                                     // whose land wears the board's colours to the end
      const held = new THREE.DataTexture(Uint8Array.from(r.tid, t => t < (this.isReal ? 254 : 255) ? 255 : 0), r.w, r.h, THREE.RedFormat); held.unpackAlignment = 1;
      u.uHeld.value = this._attach(held, false); u.uHeldAt.value.set(r.x0 - this.cx, r.z0 - this.cz, r.w / r.R, r.h / r.R);
    }

    const scene = this.scene = new THREE.Scene();
    const sphereGeo = new THREE.PlaneGeometry(1, 1, 160, 80);
    const sphereMat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: PLANET_VERT, fragmentShader: PLANET_FRAG, transparent: true, depthWrite: true, depthTest: true, fog: false });
    const sphere = this.sphere = new THREE.Mesh(sphereGeo, sphereMat);
    sphere.renderOrder = 1; sphere.frustumCulled = false;

    const starGeo = new THREE.SphereGeometry(1, 20, 12);
    const starMat = new THREE.ShaderMaterial({ uniforms: u, vertexShader: STAR_VERT, fragmentShader: STAR_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true, fog: false });
    const stars = new THREE.Mesh(starGeo, starMat);
    stars.renderOrder = 2; stars.frustumCulled = false; stars.matrixAutoUpdate = false;

    const rimGeo = new THREE.SphereGeometry(RIM_SCALE, 48, 32);
    this.rimFade = { value: 0 };
    const rimMat = new THREE.ShaderMaterial({ uniforms: { uFade: this.rimFade, uLimb: { value: RIM_LIMB }, uSunDir: u.uSunDir, uAtmoCol: u.uAtmoCol }, vertexShader: RIM_VERT, fragmentShader: RIM_FRAG, side: THREE.BackSide, transparent: true, depthWrite: false, depthTest: true, blending: THREE.AdditiveBlending, fog: false });
    const rim = this.rim = new THREE.Mesh(rimGeo, rimMat);
    rim.renderOrder = 3; rim.frustumCulled = false;

    scene.add(sphere, stars, rim);
    this._geos = [sphereGeo, starGeo, rimGeo];
    this._mats = [sphereMat, starMat, rimMat];
    if (this.isReal) {                                     // the earth's continents and heights for what lies outside the board
      const img = new Image(); img.src = new URL('../maps/ground/welt.webp', import.meta.url).href;
      img.decode().then(() => { if (this.disposed) return; const t = this._attach(new THREE.Texture(img), false); this.renderer?.initTexture(t); u.uEarth.value = t; u.uEarthSize.value.set(img.naturalWidth, img.naturalHeight); u.uHasEarth.value = 1; stir(); }).catch(() => {});
    }
  }

  /** made ready beside the running game, before anybody zooms out so far */
  async prepare(renderer, camera, stir) {
    this.renderer = renderer; this._init(stir); if (!this.scene) return; await renderer.compileAsync(this.scene, camera); if (this.disposed) return; await settle(renderer); if (!this.disposed) renderer.initTexture(this.u.uHeld.value);
  }

  /** the board as it is now, onto the sheet; sheet: {renderer, draw(camera)} of the view */
  _print({ renderer, draw }) {
    const across = renderer.domElement.width, d = this.d0; this._gl = renderer.getContext(); this.stale = false; this.printed = performance.now();
    this.print.take(renderer, this.look, d, this.cx, this.cz, Math.min(3072, renderer.capabilities.maxTextureSize, across * 1.15), draw);
    this.around.take(renderer, this.look, d, this.cx, this.cz, Math.min(2048, renderer.capabilities.maxTextureSize, across), draw);
  }

  /** where the sheet lies and how far it is bent: from the distance alone, but for the globe's own slow turning at the end */
  tick(dt, camera, target, dist, fog, boardSunDir, fit, stir, sheet) {
    if (dist <= this.d0 * 1.001) {
      if (this.active || this.uiAlpha < 1 || this.farRaised) this._reset(camera, fit);
      return;
    }
    this._init(stir);
    if (!this.scene) return;
    const { u } = this, way = (a, b) => clamp(Math.log(dist / a) / Math.max(1e-4, Math.log(b / a)), 0, 1);
    const fade = smooth(0, 1, way(this.d0, this.dA)), bent = way(this.dA, this.dB), k = this.bend = smooth(0, 1, bent), turning = smooth(0, 1, way(this.dB, this.dMax)), space = smooth(0.1, 0.95, k);
    this.fade = fade; this.active = true; this.opaque = fade >= 0.999; this.time += dt;

    // the angle of the view the sheet lay under last: from there it turns its face to the camera, and the prints are taken from there
    if (k < 0.02 || this.fresh) {      // (fresh: a quick wheel may leap over the flat part)
      this.fresh = false;
      _v.copy(camera.position).sub(target); this.phi0 = Math.acos(clamp(_v.y / Math.max(1e-4, dist), -1, 1)); this.theta0 = Math.atan2(_v.x, _v.z);
      if (this.look.angleTo(camera.quaternion) > 0.01) { this.look.copy(camera.quaternion); this.printed -= 850; this.stale = true; }
    }
    if (!this.print.alive(sheet.renderer.getContext()) || this.stale && performance.now() - this.printed > 1000) this._print(sheet); else if (this.stale) stir();

    if (turning > 0) { this.spin += dt * 0.036 * turning; if (this.spin > Math.PI) this.spin -= Math.PI * 2; }
    u.uSpin.value = -this.spin * turning;

    // the map's middle goes towards the camera as far as the globe's face will stand before its centre; the sheet turns to face it and grows to the globe's size
    _w.set(Math.sin(this.phi0) * Math.sin(this.theta0), Math.cos(this.phi0), Math.sin(this.phi0) * Math.cos(this.theta0));
    const size = 1 + (this.rFar / this.R - 1) * k, r = this.rCur = this.R * size, { sphere, rim } = this;
    sphere.position.set(this.cx, 0, this.cz).lerp(target, k).addScaledVector(_w, dist * this.sinA * k);
    sphere.quaternion.setFromAxisAngle(_r.set(Math.cos(this.theta0), 0, -Math.sin(this.theta0)), this.phi0 * k); sphere.scale.setScalar(size);
    this.center.set(0, -r, 0).applyQuaternion(sphere.quaternion).add(sphere.position);
    rim.position.copy(this.center); rim.scale.setScalar(r);

    // Sun: matches board at fade start, shifts to a 3/4 side-lit angle in space so day, terminator and night show
    const ct = Math.cos(this.theta0), st = Math.sin(this.theta0);
    _v.set(-0.76 * ct + 0.50 * st, 0.34, 0.76 * st + 0.50 * ct).normalize();
    u.uSunDir.value.copy(boardSunDir).lerp(_v, space).normalize();

    u.uFade.value = fade; u.uK.value = k; u.uSpace.value = space; u.uTime.value = this.time;
    u.uFog.value.set(fog.near, fog.far); u.uHaze.value.set(fog.color.r, fog.color.g, fog.color.b);
    const camToC = camera.position.distanceTo(this.center);
    this.rimFade.value = smooth(0.8, 1, k); rim.visible = this.rimFade.value > 0.002;      // there is no rim before there is a globe

    // Keep the far plane beyond the planet and its rim shell, flat or round
    const wantFar = Math.max(fit * 8, camToC + r * 2.5, dist + Math.hypot(this.ends[0], this.ends[1] - this.ends[3]) * (1 - k));
    if (Math.abs(camera.far - wantFar) > wantFar * 0.05) {
      camera.far = wantFar;
      camera.updateProjectionMatrix();
      this.farRaised = true;
    }
    this._setUi(1 - smooth(0, 0.3, k), 1 - fade);
  }

  /** render sheet, stars and rim into the active framebuffer (still.ms) */
  render(renderer, camera) {
    if (!this.active || !this.scene) return;
    const prev = renderer.autoClear;
    renderer.autoClear = false;
    if (this.opaque) { renderer.setClearColor(0x000000, 1); renderer.clear(true, true, false); }
    else renderer.clearDepth();
    renderer.render(this.scene, camera);
    renderer.autoClear = prev;
  }

  /** true if a pointer event hits the planet disc (before it is one: anywhere) */
  hit(ev, camera) {
    if (!this.active) return false;
    if (this.bend < 0.9) return true;
    _ndc.set(ev.clientX / innerWidth * 2 - 1, 1 - ev.clientY / innerHeight * 2);
    _ray.setFromCamera(_ndc, camera);
    const oc = _v.copy(_ray.ray.origin).sub(this.center);
    const b = oc.dot(_ray.ray.direction), r = this.rCur * 1.06;
    const c = oc.dot(oc) - r * r;
    return b * b - c >= 0 && (-b > 0 || c <= 0);
  }

  /** reset state cleanly when entering plan view */
  hide(camera, fit) { this._reset(camera, fit); }

  _reset(camera, fit) {
    this.fade = this.bend = 0; this.active = false; this.opaque = false; this.spin = 0; this.stale = this.fresh = true; this.printed = 0;
    this._setUi(1, 1);
    if (this.farRaised && camera && fit) {
      camera.far = fit * 8;
      camera.updateProjectionMatrix();
      this.farRaised = false;
    }
  }

  /** alpha: the bars; signs: the numbers on the board, gone with the board itself */
  _setUi(alpha, signs) {
    const q = Math.round(alpha * 200) / 200, n = Math.round(signs * 200) / 200;
    if (q === this.uiAlpha && n === this._signs) return;
    this.uiAlpha = q; this._signs = n;
    if (!this._uiEls) {
      this._uiEls = UI_IDS.map(id => [id, document.getElementById(id)]);
      this._bonusEl = document.getElementById('bonus-map');
      this._tipEl = document.getElementById('tip');
    }
    const noHit = q < 0.05;
    const bonusVisible = this._bonusEl?.hidden === false;
    for (const [id, el] of this._uiEls) {
      if (!el) continue;
      if (id === 'signs') { el.style.opacity = bonusVisible ? '0' : String(n); continue; }
      el.style.opacity = q >= 1 ? '' : String(q);
      if (id !== 'overlay') el.style.pointerEvents = q < 1 && noHit ? 'none' : '';
    }
    if (n < 0.95 && !this.uiHidden) {
      if (this._tipEl) this._tipEl.hidden = true;
      this.uiHidden = true;
    } else if (n >= 0.95) this.uiHidden = false;
  }

  dispose() {
    this.disposed = true;
    this._setUi(1, 1);
    if (this._geos) for (const g of this._geos) g.dispose();
    if (this._mats) for (const m of this._mats) m.dispose();
    for (const t of this._tex) t.dispose();
    this._tex.length = 0;
    if (this._gl) { this.print.dispose(this._gl); this.around.dispose(this._gl); }
    this._geos = this._mats = this._uiEls = this._bonusEl = this._tipEl = null;
    this.sphere = this.rim = this.u = this.scene = null;
  }
}
