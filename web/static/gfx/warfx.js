// The effects of the battles that gfx/fx.js has no name for: black powder, stones and arrows striking, steel on steel, and
// everything on the water: wakes, splashes, a torpedo's track. Only sprites of the shared pool, no meshes of their own.
import { SPR } from './fx.js?v=15';

const c = h => [1, 3, 5].map(i => Math.pow(parseInt(h.slice(i, i + 2), 16) / 255, 2.2));
const FOAM = c('#f2fbfa'), SPRAY = c('#bfe0e4'), DUST = c('#c7b58a'), EARTH = c('#5a4630'), SOOT = c('#4a443e'), POWDER = c('#f3f1ea'), GREYS = c('#b9b4ac'), SPARK = c('#ffe9a0'), FIRE = c('#ff9a2e'), FLASH = c('#fff3c0'), HOT = c('#ffe9c8'), EMBER = c('#ff9a6a');
const JET = c('#8fd9ff');
const rnd = (a, b) => a + Math.random() * (b - a);

/** a musket or cannon fires: a flash and a dense white cloud that rolls forwards and hangs */
export function powder(fx, x, y, z, dx, dz, s, big = 1) {
  fx.spawn(x + dx * 0.1 * s, y, z + dz * 0.1 * s, 0, 0, 0, 0.11, 0.9 * s * big, 0.35 * s, FLASH, FIRE, 1, 1, 0, 0, SPR.flash);
  for (let i = fx.n(big > 1 ? 4 : 2); i > 0; i--) { const v = rnd(0.5, 1.9) * s * big; fx.spawn(x + dx * 0.25 * s, y, z + dz * 0.25 * s, dx * v + rnd(-0.2, 0.2), rnd(0.1, 0.45), dz * v + rnd(-0.2, 0.2), rnd(1.1, 2.1), 0.4 * s * big, 1.25 * s * big, POWDER, GREYS, 0.62, 0, 0, 2.2, SPR.SMOKE); }
}
/** something heavy strikes the ground without bursting: earth, stones, a low cloud of dust */
export function crash(fx, x, y, z, s) {
  for (let i = fx.n(9); i > 0; i--) { const a = rnd(0, 6.283), v = rnd(0.8, 2.4) * s; fx.spawn(x, y + 0.15, z, Math.cos(a) * v, rnd(2.4, 5) * Math.sqrt(s), Math.sin(a) * v, rnd(0.6, 1.1), 0.34 * s, 0.2 * s, EARTH, SOOT, 1, 0, 11, 0.4, SPR.chunk); }
  for (let i = fx.n(6); i > 0; i--) { const a = rnd(0, 6.283), v = rnd(0.8, 2.2) * s; fx.spawn(x, y + 0.2, z, Math.cos(a) * v, rnd(0.2, 0.9), Math.sin(a) * v, rnd(0.8, 1.4), 0.7 * s, 2 * s, DUST, DUST, 0.6, 0, 0, 2, SPR.dust); }
  fx.addScorch(x, y + 0.2, z, 0.6 * s, 30);
  fx.shake = Math.min(1, fx.shake + 0.04 * s / fx.S);
}
/** a shell bursts in a fight of many: the flash, the fire and the earth of fx.explosion(), but little smoke, so that the men stay in sight */
export function burst(fx, x, y, z, s) {
  fx.spawn(x, y + 0.3 * s, z, 0, 0, 0, 0.15, 2.4 * s, 4.4 * s, FLASH, FIRE, 1, 1, 0, 0, SPR.flash);
  for (let i = fx.n(4); i > 0; i--) fx.spawn(x + rnd(-0.3, 0.3) * s, y + rnd(0.2, 0.6) * s, z + rnd(-0.3, 0.3) * s, rnd(-0.8, 0.8) * s, rnd(0.5, 1.6) * s, rnd(-0.8, 0.8) * s, rnd(0.35, 0.6), 1.2 * s, 2.5 * s, HOT, EMBER, 1, 1, 0, 2.5, SPR.FIRE);
  for (let i = fx.n(9); i > 0; i--) { const a = rnd(0, 6.283), v = rnd(1.2, 3.4) * s; fx.spawn(x, y + 0.2, z, Math.cos(a) * v, rnd(3, 7) * Math.sqrt(s), Math.sin(a) * v, rnd(0.6, 1.1), 0.36 * s, 0.22 * s, EARTH, SOOT, 1, 0, 11, 0.4, SPR.chunk); }
  for (let i = fx.n(2); i > 0; i--) fx.spawn(x + rnd(-0.2, 0.2) * s, y + 0.5 * s, z + rnd(-0.2, 0.2) * s, rnd(0.25, 0.6), rnd(1.2, 2.2), 0, rnd(0.9, 1.5), 0.9 * s, 2.4 * s, SOOT, GREYS, 0.5, 0, 0, 0.3, SPR.SMOKE);
  fx.addRing(x, y + 0.25, z, 0.2 * s, 1.7 * s, 0.32, FIRE); fx.addScorch(x, y + 0.2, z, 1.1 * s, 60);
  fx.shake = Math.min(1, fx.shake + 0.06 * s / fx.S); fx.cue('explosion', x, z, s / fx.S / 1.6);
}
/** blades meet */
export function sparks(fx, x, y, z, s) {
  for (let i = fx.n(4); i > 0; i--) { const a = rnd(0, 6.283), v = rnd(0.8, 2.2) * s; fx.spawn(x, y, z, Math.cos(a) * v, rnd(0.5, 2) * s, Math.sin(a) * v, rnd(0.16, 0.34), 0.28 * s, 0.07 * s, SPARK, FIRE, 1, 1, 6, 0.5, SPR.spark); }
}
/** a column of water where a shot falls into the sea */
export function splash(fx, x, z, s) {
  if (fx.sea) return sparks(fx, x, 0.4 * s, z, 2 * s);                // over the stars or lava there is no water
  for (let i = fx.n(7); i > 0; i--) { const a = rnd(0, 6.283), v = rnd(0.15, 0.9) * s; fx.spawn(x, 0.1, z, Math.cos(a) * v, rnd(2.2, 5) * Math.sqrt(s), Math.sin(a) * v, rnd(0.5, 0.95), 0.4 * s, 0.75 * s, FOAM, SPRAY, 0.85, 0, 9, 0.5, SPR.dust); }
  for (let i = fx.n(3); i > 0; i--) fx.spawn(x + rnd(-0.2, 0.2) * s, 0.15, z + rnd(-0.2, 0.2) * s, 0, 0.05, 0, rnd(0.9, 1.4), 0.5 * s, 1.9 * s, FOAM, SPRAY, 0.5, 0, 0, 0, SPR.dust);
}
/** the foam behind a hull, (ux, uz): its course; w: half its width */
export function wake(fx, x, z, ux, uz, w, s) {
  if (fx.sea) { for (const k of [-1, 1]) fx.spawn(x - uz * k * w, 0.62 * fx.S, z + ux * k * w, -ux * s, 0, -uz * s, rnd(0.2, 0.4), 0.34 * s, 0.06 * s, JET, FIRE, 0.9, 1, 0, 0.8, SPR.glow); return; }
  for (const k of [-1, 1]) fx.spawn(x - uz * k * w, 0.12, z + ux * k * w, -uz * k * 0.35 * s, 0, ux * k * 0.35 * s, rnd(0.5, 0.95), 0.18 * s, 0.6 * s, FOAM, SPRAY, 0.34, 0, 0, 0.8, SPR.dust);
}
/** the bow pushes water aside */
export function bow(fx, x, z, ux, uz, s) { if (!fx.sea) for (const k of [-1, 1]) fx.spawn(x, 0.15, z, -uz * k * 0.9 * s, rnd(0.5, 1.1), ux * k * 0.9 * s, rnd(0.35, 0.55), 0.16 * s, 0.38 * s, FOAM, SPRAY, 0.45, 0, 4, 1, SPR.dust); }
/** one step of a torpedo's track: a pale line of bubbles that stays behind */
export function bubbles(fx, x, z, s) { if (!fx.sea) fx.spawn(x + rnd(-0.06, 0.06), 0.14, z + rnd(-0.06, 0.06), 0, 0, 0, rnd(1.2, 1.7), 0.26 * s, 0.6 * s, FOAM, SPRAY, 0.75, 0, 0, 0, SPR.dust); }
/** water boils where a submarine comes up or a ship goes down */
export function boil(fx, x, z, s) { if (fx.sea) return ember(fx, x + rnd(-0.8, 0.8) * s, rnd(0.2, 0.9) * s, z + rnd(-0.8, 0.8) * s, 1.4 * s); for (let i = fx.n(3); i > 0; i--) fx.spawn(x + rnd(-0.8, 0.8) * s, 0.14, z + rnd(-0.8, 0.8) * s, 0, rnd(0.1, 0.5), 0, rnd(0.6, 1.1), 0.5 * s, 1.5 * s, FOAM, SPRAY, 0.6, 0, 0, 0, SPR.dust); }
/** a small flame carried along (a burning arrow, a fire pot) */
export function ember(fx, x, y, z, s) {
  fx.spawn(x, y, z, 0, 0.2, 0, 0.2, 0.42 * s, 0.2 * s, FLASH, FIRE, 0.95, 1, 0, 0, SPR.glow);
  if (Math.random() < 0.35) fx.spawn(x, y, z, 0, 0.3, 0, 0.6, 0.2 * s, 0.6 * s, SOOT, GREYS, 0.35, 0, 0, 0, SPR.SMOKE);
}
/** a burning aircraft's trail */
export function plume(fx, x, y, z, s) { fx.spawn(x, y, z, 0, 0.3, 0, 0.3, 0.8 * s, 1.1 * s, FLASH, FIRE, 0.9, 1, 0, 0, SPR.FIRE); fx.spawn(x, y, z, rnd(-0.1, 0.1), 0.5, rnd(-0.1, 0.1), rnd(1, 1.6), 0.6 * s, 1.7 * s, SOOT, GREYS, 0.7, 0, 0, 0.2, SPR.SMOKE); }
