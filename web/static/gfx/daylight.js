// The time of day: a table of a few moments (sun colour, sun strength, ambient light, where the sun stands),
// interpolated in between. The night is short and stays bright (a bluish moon from another side): the map must
// always be readable.
//
//   daylight(t)  t = 0..1 through one day -> {sun: [r, g, b] (colour times strength), amb: [r, g, b], dir: [x, y, z], night 0..1}
//
// === table ===
const STOPS = [
  // t,    sun colour,           strength, ambient colour,        ambient, azimuth (rad), height
  [0.00, [1.00, 0.72, 0.45], 0.55, [0.80, 0.80, 0.95], 0.62, -2.2, 0.35],   // sunrise: low and orange
  [0.10, [1.00, 0.93, 0.80], 0.95, [0.95, 0.97, 1.00], 0.66, -1.9, 0.60],
  [0.38, [1.00, 1.00, 0.97], 1.00, [1.00, 1.00, 1.00], 0.68, -0.9, 0.85],   // noon: white
  [0.62, [1.00, 0.95, 0.84], 0.95, [1.00, 0.98, 0.95], 0.66, 0.2, 0.60],
  [0.74, [1.00, 0.62, 0.36], 0.60, [0.95, 0.85, 0.85], 0.62, 0.7, 0.32],    // sunset: red
  [0.80, [0.75, 0.62, 0.80], 0.30, [0.74, 0.76, 0.98], 0.64, 1.6, 0.50],    // dusk: the sun is gone, the moon rises
  [0.90, [0.60, 0.66, 1.00], 0.62, [0.66, 0.72, 1.00], 0.66, 2.2, 0.70],    // night: a bluish moon
  [0.97, [0.75, 0.66, 0.80], 0.34, [0.74, 0.76, 0.98], 0.63, -2.6, 0.45],
  [1.00, [1.00, 0.72, 0.45], 0.55, [0.80, 0.80, 0.95], 0.62, -2.2, 0.35],
];
const mix = (a, b, k) => a + (b - a) * k;

export function daylight(t) {
  t = ((t % 1) + 1) % 1;
  let i = 0;
  while (i < STOPS.length - 2 && t > STOPS[i + 1][0]) i++;
  const a = STOPS[i], b = STOPS[i + 1], k = (t - a[0]) / (b[0] - a[0]);
  const st = mix(a[2], b[2], k), am = mix(a[4], b[4], k);
  // the azimuth turns the short way round
  let da = b[5] - a[5]; if (da > Math.PI) da -= 2 * Math.PI; else if (da < -Math.PI) da += 2 * Math.PI;
  const az = a[5] + da * k, h = mix(a[6], b[6], k), c = Math.sqrt(Math.max(0, 1 - h * h));
  return {
    sun: [0, 1, 2].map(j => mix(a[1][j], b[1][j], k) * st), amb: [0, 1, 2].map(j => mix(a[3][j], b[3][j], k) * am),
    dir: [Math.sin(az) * c, h, Math.cos(az) * c], night: Math.max(0, Math.min(1, 1 - Math.abs(t - 0.89) / 0.09)),
  };
}
