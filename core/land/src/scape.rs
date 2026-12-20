//! The country below the board (web/static/gfx/earth.js, near.js): for a place in metres its height, what grows, flows and stands there, and tile by tile the trees,
//! houses, fences and tufts. The shader (gfx/earth.js EARTH) paints the same from the same numbers: a change here is a change there.
//!
//!   scape(ask) ─▶ the survey: metres and brokenness per texel, the climate per node ─▶ height(x, z), cover(x, z) … ─▶ tile(sort, i, j)
//!   The page asks single places of its own copy (the camera stands on the ground); the tiles come from the copy in a worker (gfx/scape.js).
//!
//! === noise ===  === the country ===  === what stands on it ===  === the page's side ===
use crate::{clamp, smooth};
use std::f64::consts::PI;

// === noise ===
const OCT: usize = 16;
const LONGEST: f64 = 16000.0;
const VILLAGE: f64 = 3200.0;
const VALE: usize = 2;                                     // the octave whose zero lines are the lowlands' valleys: a brook runs in each, hills lie between
const PITS: [f64; 3] = [2400.0, 520.0, 110.0];
const GULLY: [f64; 4] = [1400.0, 640.0, 290.0, 130.0];     // the gullies water cuts into a slope: how far apart, metres
const CREST: usize = 5;                                    // the octaves below this one make the ranges: crests with detail on them, quiet valleys
const BLOCK: f64 = 66.0;                                   // a town's block (metres), houses around it; a group of fields that lie one way
const LOTS: i32 = 9;
const PARISH: f64 = 430.0;
const RIVER: f64 = 130.0;                                  // metres from a river's middle to its bank
/// how steep the waves of an octave are: [on the plain, in the mountains]
const STEEP: [[f64; 2]; OCT] = [[0.006, 0.11], [0.010, 0.19], [0.052, 0.27], [0.056, 0.22], [0.062, 0.15], [0.056, 0.045], [0.038, 0.04], [0.022, 0.035], [0.014, 0.03], [0.010, 0.03], [0.010, 0.04], [0.012, 0.045],
    [0.02, 0.03], [0.02, 0.03], [0.02, 0.03], [0.02, 0.03]];

/// a hash of a cell and a seed
fn bits(x: i32, y: i32, s: i32) -> u32 {
    let h = x.wrapping_mul(374761393).wrapping_add(y.wrapping_mul(668265263)).wrapping_add(s.wrapping_mul(1103515245)) as u32;
    let h = ((h ^ (h >> 13)) as i32).wrapping_mul(1274126177) as u32;
    h ^ (h >> 16)
}
fn chance(x: i32, y: i32, s: i32) -> f64 { bits(x, y, s) as f64 / 4294967296.0 }
/// `n` bits of a hash from bit `at`, as 0 .. 1
fn part(h: u32, at: u32, n: u32) -> f64 { let m = (1u32 << n) - 1; (h >> at & m) as f64 / m as f64 }

struct Wave { c: f64, s: f64, k: f64, long: f64 }
/// gradient noise: [value (about -0.7 .. 0.7), its slope along x, along z]
fn wave(w: &Wave, seed: i32, x: f64, z: f64) -> [f64; 3] {
    let (c, s, k) = (w.c, w.s, w.k);
    let (u, v) = ((c * x + s * z) * k, (c * z - s * x) * k);
    let (a, b) = (u.floor(), v.floor());
    let (fx, fy, i, j) = (u - a, v - b, a as i32, b as i32);
    let g = |i, j| { let h = bits(i, j, seed); ((h & 65535) as f64 / 32767.5 - 1.0, (h >> 16) as f64 / 32767.5 - 1.0) };
    let (g0, g1, g2, g3) = (g(i, j), g(i.wrapping_add(1), j), g(i, j.wrapping_add(1)), g(i.wrapping_add(1), j.wrapping_add(1)));
    let (va, vb) = (g0.0 * fx + g0.1 * fy, g1.0 * (fx - 1.0) + g1.1 * fy);
    let (vc, vd) = (g2.0 * fx + g2.1 * (fy - 1.0), g3.0 * (fx - 1.0) + g3.1 * (fy - 1.0));
    let (ux, uy) = (fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0), fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0));
    let (dx, dy, w) = (30.0 * fx * fx * (fx * (fx - 2.0) + 1.0), 30.0 * fy * fy * (fy * (fy - 2.0) + 1.0), va - vb - vc + vd);
    let gx = g0.0 + ux * (g1.0 - g0.0) + uy * (g2.0 - g0.0) + ux * uy * (g0.0 - g1.0 - g2.0 + g3.0) + dx * (uy * w + vb - va);
    let gy = g0.1 + ux * (g1.1 - g0.1) + uy * (g2.1 - g0.1) + ux * uy * (g0.1 - g1.1 - g2.1 + g3.1) + dy * (ux * w + vc - va);
    [va + ux * (vb - va) + uy * (vc - va) + ux * uy * w, (c * gx - s * gy) * k, (s * gx + c * gy) * k]
}

/// the cell of an uneven net a place lies in (cells about `size` metres wide): its middle, its number, metres to its rim
struct Cell { x: f64, z: f64, i: i32, j: i32, rim: f64 }
fn seed_of(i: i32, j: i32, size: f64, seed: i32) -> (f64, f64) { let h = bits(i, j, seed); ((i as f64 + 0.15 + 0.7 * part(h, 0, 10)) * size, (j as f64 + 0.15 + 0.7 * part(h, 10, 10)) * size) }
fn cell(x: f64, z: f64, size: f64, seed: i32) -> Cell {
    let (a, b) = ((x / size).floor() as i32, (z / size).floor() as i32);
    let mut all = [(0.0, 0.0, 0, 0); 9];
    let (mut best, mut m) = (1e9, 0);
    for q in 0..9 {
        let (i, j) = (a + q % 3 - 1, b + q / 3 - 1);
        let (sx, sz) = seed_of(i, j, size, seed);
        all[q as usize] = (sx, sz, i, j);
        let d = (x - sx) * (x - sx) + (z - sz) * (z - sz);
        if d < best { best = d; m = q as usize; }
    }
    let (mx, mz, i, j) = all[m];
    let mut rim = 1e9f64;
    for (q, s) in all.iter().enumerate() { if q != m { rim = rim.min(((x - s.0) * (x - s.0) + (z - s.1) * (z - s.1) - best) / (2.0 * len(s.0 - mx, s.1 - mz))); } }
    Cell { x: mx, z: mz, i, j, rim }
}
/// how far it is from a cell's middle to its rim in the direction (dx, dz)
fn reach_of(x: f64, z: f64, i: i32, j: i32, dx: f64, dz: f64, size: f64, seed: i32) -> f64 {
    let mut t = size;
    for b in -2..=2 { for a in -2..=2 {
        if a == 0 && b == 0 { continue; }
        let (sx, sz) = seed_of(i + a, j + b, size, seed);
        let (p, q) = (sx - x, sz - z);
        let k = dx * p + dz * q;
        if k > 1.0 { t = t.min((p * p + q * q) / (2.0 * k)); }
    } }
    t
}
fn len(x: f64, z: f64) -> f64 { (x * x + z * z).sqrt() }
/// metres from (x, z) to the line a - b
fn apart(x: f64, z: f64, a: (f64, f64), b: (f64, f64)) -> f64 {
    let (dx, dz) = (b.0 - a.0, b.1 - a.1);
    let t = clamp(((x - a.0) * dx + (z - a.1) * dz) / (dx * dx + dz * dz), 0.0, 1.0);
    len(x - a.0 - dx * t, z - a.1 - dz * t)
}
/// craters: pits with a raised rim, in three sizes, each in its own net; -> metres
fn pit(x: f64, z: f64, n: usize) -> f64 {
    let size = PITS[n];
    let (u, v) = (x / size, z / size);
    let (a, b) = (u.floor(), v.floor());
    let mut h = 0.0;
    for j in -1..=1 { for i in -1..=1 {
        let q = bits(a as i32 + i, b as i32 + j, 151 + n as i32);
        let r = 0.10 + 0.22 * part(q, 20, 8) * part(q, 20, 8);
        let d = len(u - a - i as f64 - 0.3 - 0.4 * part(q, 0, 10), v - b - j as f64 - 0.3 - 0.4 * part(q, 10, 10)) / r;
        if q >> 28 < 11 && d < 1.8 { let e = 1.0 - (d - 1.0) / 0.8; h += r * size * 0.24 * if d < 1.0 { d * d - 0.72 } else { 0.28 * e * e }; }
    } }
    h
}

/// a furrow that runs down a slope: waves across `dir` (the way along the slope, about 1 long) from the cells of a net, blended; -> [-1 .. 1, its slope along x, along z] (per metre)
fn furrow(x: f64, z: f64, dir: (f64, f64), n: usize) -> [f64; 3] {
    let size = GULLY[n];
    let (u, v) = (x / size, z / size);
    let (a, b) = (u.floor(), v.floor());
    let (mut sum, mut lean, mut all) = (0.0, 0.0, 1e-9);
    for j in -1..=1 { for i in -1..=1 {
        let h = bits(a as i32 + i, b as i32 + j, 171 + n as i32);
        let (p, q) = (u - a - i as f64 - 0.3 - 0.4 * part(h, 0, 10), v - b - j as f64 - 0.3 - 0.4 * part(h, 10, 10));
        let w = (1.0 - (p * p + q * q) / 1.5625).max(0.0);
        let (w, t) = (w * w, (p * dir.0 + q * dir.1) * 2.0 * PI);
        sum += w * t.cos(); lean -= w * t.sin(); all += w;
    } }
    let k = lean / all * 2.0 * PI / size;
    [sum / all, k * dir.0, k * dir.1]
}

// === the country ===
#[derive(Clone, Copy, Default)]
pub struct Fort { x: f64, z: f64, r: f64, h: f64 }
#[derive(Clone, Copy)]
struct Town { x: f64, z: f64, r: f64, turn: f64, city: bool }
struct Site { x: f64, z: f64, r: f64, turn: f64, i: i32, j: i32 }
pub struct Cover { sweep: f64, brook: f64, farm: f64, river: f64, forest: f64, town: Option<Town>, road: f64, wood: f64, arid: f64, cold: f64 }
struct Field { kind: usize, rim: f64, edge: f64 }

pub struct Scape {
    fw: usize, fh: usize, r: f64, x0: f64, z0: f64, m: f64, reach: f64, nw: usize, nh: usize, step: f64,
    bare: bool, craters: f64,
    elev: Vec<f32>,                                        // per texel: metres above the sea, how broken the land is, two empty (the shader reads it as a picture)
    clim: Vec<u8>,                                         // per node: wood, dry, cold, stony
    coast: &'static [u8], cw: usize, ch: usize, cstep: usize, cat: usize,
    towns: &'static [f64], streams: Vec<[f64; 4]>, crop: &'static [f64], fort: Option<Fort>, waves: Vec<Wave>,
}

impl Scape {
    fn new(a: &Ask) -> Scape {
        let (fw, fh, nw, nh) = (a.fw as usize, a.fh as usize, a.nw as usize, a.nh as usize);
        let n = fw * fh;
        let clim: &[u8] = unsafe { at(a.clim, nw * nh * 4) }.unwrap();
        // another copy has made the survey already
        let (elev, clim) = match unsafe { at::<f32>(a.elev, n * 4) } { Some(e) => (e.to_vec(), clim.to_vec()), None => Self::survey(a, clim) };
        let (cw, ch, cstep) = (a.cw as usize, a.ch as usize, a.cstep as usize);
        Scape { fw, fh, r: a.r, x0: a.x0, z0: a.z0, m: a.m, reach: a.reach, nw, nh, step: a.step, bare: a.bare != 0.0, craters: a.craters, elev, clim, coast: unsafe { at(a.coast, cw * ch * cstep) }.unwrap(), cw, ch, cstep, cat: a.cat as usize,
            towns: unsafe { at(a.towns, a.many as usize * 3) }.unwrap_or(&[]), streams: Vec::new(), crop: unsafe { at(a.crop, 21) }.unwrap(), fort: None,
            waves: (0..OCT).map(|i| { let (long, t) = (LONGEST / (1u32 << i) as f64, i as f64 * 2.4); Wave { c: t.cos(), s: t.sin(), k: 1.0 / long, long } }).collect() }
    }
    /// metres and brokenness per texel, the climate softened
    fn survey(a: &Ask, clim: &[u8]) -> (Vec<f32>, Vec<u8>) {
        let (fw, fh, nw, nh) = (a.fw as usize, a.fh as usize, a.nw as usize, a.nh as usize);
        let n = fw * fh;
        let high: Option<&[f32]> = unsafe { at(a.high, n) };
        let mut elev = vec![0f32; n * 4];
        for k in 0..n { let v = high.map_or(0.15, |h| h[k] as f64); elev[k * 4] = (v * v * a.top).min(3.7 * v.powf(1.7) * a.m) as f32; }
        for j in 0..fh as i64 { for i in 0..fw as i64 {
            let (mut lo, mut hi) = (1e9f64, 0f64);
            for b in [-2, 0, 2] { for c in [-2, 0, 2] {
                let h = elev[((j + b).clamp(0, fh as i64 - 1) as usize * fw + (i + c).clamp(0, fw as i64 - 1) as usize) * 4] as f64;
                lo = lo.min(h); hi = hi.max(h);
            } }
            elev[(j as usize * fw + i as usize) * 4 + 1] = clamp((hi - lo) / (a.m / 20.0).min(900.0), 0.03, 1.0) as f32;
        } }
        let mut clim: Vec<u8> = clim.to_vec();
        for _ in 0..2 {
            let s = clim.clone();
            let g = |k: usize| s[k] as u32;
            for j in 1..nh - 1 { for i in 1..nw - 1 { for b in 0..4 { let k = (j * nw + i) * 4 + b; clim[k] = ((2 * g(k) + g(k - 4) + g(k + 4) + g(k - nw * 4) + g(k + nw * 4)) / 6) as u8; } } }
        }
        (elev, clim)
    }
    fn oct(&self, i: usize, seed: i32, x: f64, z: f64) -> f64 { wave(&self.waves[i], seed, x, z)[0] }
    /// the weights of a quadratic B-spline, and their slopes: no edge of a texel shows, however near one comes
    fn weights(a: f64) -> ([f64; 3], [f64; 3]) { ([(1.0 - a) * (1.0 - a) / 2.0, 0.5 + a - a * a, a * a / 2.0], [a - 1.0, 1.0 - 2.0 * a, a]) }
    fn spline(w: usize, h: usize, u: f64, v: f64, f: impl Fn(usize) -> f64) -> f64 {
        let (i, j) = (u.floor(), v.floor());
        let ((x, _), (y, _)) = (Self::weights(u - i), Self::weights(v - j));
        let mut s = 0.0;
        for q in 0..3 { for p in 0..3 { s += x[p] * y[q] * f((j as i64 + q as i64 - 1).clamp(0, h as i64 - 1) as usize * w + (i as i64 + p as i64 - 1).clamp(0, w as i64 - 1) as usize); } }
        s
    }
    fn texel(&self, x: f64, z: f64) -> (f64, f64) { ((x / self.m - self.x0) * self.r, (z / self.m - self.z0) * self.r) }
    /// how broken the land is: 0.03 a plain .. 1 the mountains
    fn rough(&self, x: f64, z: f64) -> f64 { let (u, v) = self.texel(x, z); Self::spline(self.fw, self.fh, u, v, |k| self.elev[k * 4 + 1] as f64) }
    /// metres to the coast, inland positive, as the map has it
    fn shore(&self, x: f64, z: f64) -> f64 {
        let (u, v) = self.texel(x, z);
        (Self::spline(self.cw, self.ch, u / self.fw as f64 * self.cw as f64, v / self.fh as f64 * self.ch as f64, |k| self.coast[k * self.cstep + self.cat] as f64) / 255.0 - 0.5) * self.m
    }
    /// metres to the middle of the next river: the map's line, which wanders here as rivers do
    fn river(&self, x: f64, z: f64) -> f64 {
        if self.streams.is_empty() { return 1e6; }
        let px = x + 2600.0 * self.oct(1, 35, x, z) + 420.0 * self.oct(4, 36, x, z);
        let pz = z + 2600.0 * self.oct(1, 37, x, z) + 420.0 * self.oct(4, 38, x, z);
        self.streams.iter().fold(1e6, |d, s| d.min(apart(px, pz, (s[0], s[1]), (s[2], s[3]))))
    }
    /// 0 at the castle .. 1 in the open
    fn level(&self, x: f64, z: f64) -> f64 { self.fort.map_or(1.0, |f| smooth(f.r, f.r * 3.0, len(x - f.x, z - f.z))) }
    /// metres to the next brook
    fn brook(&self, x: f64, z: f64) -> f64 { let o = wave(&self.waves[VALE], 1, x, z); o[0].abs() / len(o[1], o[2]).max(1e-6) }
    /// [wood, dry, cold, stony], 0 .. 1
    fn climate(&self, x: f64, z: f64) -> [f64; 4] {
        let (u, v) = (clamp((x / self.m - self.x0) / self.step, 0.0, self.nw as f64 - 1.001), clamp((z / self.m - self.z0) / self.step, 0.0, self.nh as f64 - 1.001));
        let (i, j) = (u.floor(), v.floor());
        let (a, b, k, w, c) = (u - i, v - j, (j as usize * self.nw + i as usize) * 4, self.nw * 4, |k: usize| self.clim[k] as f64);
        std::array::from_fn(|q| { let k = k + q; ((c(k) * (1.0 - a) + c(k + 4) * a) * (1.0 - b) + (c(k + w) * (1.0 - a) + c(k + w + 4) * a) * b) / 255.0 })
    }
    /// the ground's height in metres (below 0: under water); `fort`: where it is levelled for the castle and its camp
    fn height(&self, x: f64, z: f64, fort: Option<Fort>) -> f64 {
        let (m, r, (u, v)) = (self.m, self.r, self.texel(x, z));
        // the map's heights, how they rise along x and z, and how broken the land is, in one go
        let (i, j) = (u.floor(), v.floor());
        let ((wx, dx), (wy, dy)) = (Self::weights(u - i), Self::weights(v - j));
        let (mut e, mut ex, mut ez, mut rough) = (0.0, 0.0, 0.0, 0.0);
        for q in 0..3 { for p in 0..3 {
            let k = ((j as i64 + q as i64 - 1).clamp(0, self.fh as i64 - 1) as usize * self.fw + (i as i64 + p as i64 - 1).clamp(0, self.fw as i64 - 1) as usize) * 4;
            let h = self.elev[k] as f64;
            e += wx[p] * wy[q] * h; ex += dx[p] * wy[q] * h; ez += wx[p] * dy[q] * h; rough += wx[p] * wy[q] * self.elev[k + 1] as f64;
        } }
        let c = self.shore(x, z);
        let ramp = smooth(0.0, self.reach, c);
        let mut h = (if c < 0.0 { c * 0.012 } else { (c * 0.006).min(12.0) }) + e * ramp * (1.0 - 0.30 * rough);      // (the map's heights are a mean over valleys and peaks: the valleys are lower)
        let (mut sx, mut sz, mut flood, mut keen) = (ex * ramp * r / m, ez * ramp * r / m, 1.0, 1.0f64);      // flood: beside a brook the ground is calm; keen: how much of the next range's detail stands here
        for i in 0..OCT {
            if i == CREST && rough > 0.1 {                 // where it is steep, water has cut down the slope, finer into coarser
                for (n, size) in GULLY.iter().enumerate() {
                    let steep = len(sx, sz);
                    let f = furrow(x, z, (-sz / (steep + 0.05), sx / (steep + 0.05)), n);
                    let a = size * 0.065 * smooth(0.1, 0.5, rough) * smooth(0.06, 0.35, steep) * (0.35 + 0.65 * ramp);
                    h += a * f[0]; sx += a * f[1]; sz += a * f[2];
                }
            }
            let w = &self.waves[i];
            let s = (STEEP[i][0] + (STEEP[i][1] - STEEP[i][0]) * rough) * (0.35 + 0.65 * ramp) * if i > VALE { flood } else { 1.0 };
            let [o, lx, lz] = wave(w, 1, x, z);
            let (still, ridge, q, vale) = (1.0 / (1.0 + 2.5 * (sx * sx + sz * sz)), if i < CREST { rough } else { 0.0 }, (o * o + 0.0009).sqrt(), i == VALE);
            let (v, g) = if vale { (1.8 * q - 0.45, 1.8 * o / q) } else { (o, 1.0) };
            if vale { flood = 0.2 + 0.8 * smooth(15.0, 260.0, o.abs() / len(lx, lz).max(1e-6)); }
            let (mut top, mut fall) = (0.0, 0.0);          // a crest where the wave is 0, falling away on both sides, the more of the finer ones on it the higher it is
            if ridge > 0.0 { let e = (o * o + 0.0025).sqrt(); let t = 1.0 - 1.45 * e; top = (t * t - 0.45) * keen; fall = -2.9 * t * o / e * keen; keen = clamp(t * t * 1.3, 0.15, 1.0); }
            let (v, g) = (v * (1.0 - ridge) + ridge * top, g * (1.0 - ridge) + ridge * fall);
            h += w.long * s * still * v;
            sx += w.long * s * still * g * lx; sz += w.long * s * still * g * lz;
        }
        if self.craters != 0.0 { for n in 0..3 { h += pit(x, z, n) * self.craters * ramp; } }
        let dry = self.climate(x, z)[1];
        if dry > 0.6 && !self.bare {                       // dunes: crests where two waves meet, in fields with stony plains between
            let o = self.oct(5, 130, x, z) + 0.35 * self.oct(7, 131, x, z);
            h += smooth(0.62, 0.9, dry) * ramp * 34.0 * (1.0 - (o * o + 0.0016).sqrt() * 1.9) * smooth(-0.15, 0.25, self.oct(2, 132, x, z));
        }
        let inland = smooth(self.reach * 0.3, self.reach * 1.2, c);
        h += (0.5 * (h + (h * h + 900.0).sqrt()) - h) * inland;      // away from the coast the lowland lies above the water, however flat it is
        h -= 9.0 * inland * smooth(RIVER * 2.2, RIVER * 0.7, self.river(x, z));
        if let Some(f) = fort { let d = len(x - f.x, z - f.z); if d < f.r * 3.0 { h = f.h + (h - f.h) * smooth(f.r, f.r * 3.0, d); } }
        h
    }
    fn ground(&self, x: f64, z: f64) -> f64 { self.height(x, z, self.fort) }
    /// the village of a cell of the lattice: its place, its radius (0: none) and how its lanes lie
    fn site(&self, i: i32, j: i32) -> Site {
        let h = bits(i, j, 21);
        let k = (h >> 24 & 15) as f64;
        Site { x: (i as f64 + 0.2 + 0.6 * part(h, 0, 10)) * VILLAGE, z: (j as f64 + 0.2 + 0.6 * part(h, 10, 10)) * VILLAGE, r: if h >> 20 & 15 < 11 { 110.0 + 1.5 * k * k } else { 0.0 }, turn: (h >> 28) as f64 * 0.1, i, j }
    }
    /// the net the roads are straight in, bent
    fn bent(&self, x: f64, z: f64) -> (f64, f64) { (x + 90.0 * self.oct(4, 31, x, z), z + 90.0 * self.oct(4, 32, x, z)) }
    /// the parcel of a field: kind 0 wheat, 1 plough, 2 young corn, 3 stubble, 4 lucerne, 5 meadow, 6 fallow; rim: metres to the edge of its group, edge: to its own
    fn field(&self, x: f64, z: f64) -> Field {
        let g = cell(x, z, PARISH, 62);
        let h = bits(g.i, g.j, 65);
        let a = part(h, 0, 8) * 3.14;
        let (c, s, wide, long) = (a.cos(), a.sin(), 34.0 + 60.0 * part(h, 8, 8), 120.0 + 160.0 * part(h, 16, 8));
        let (u, v) = (c * (x - g.x) + s * (z - g.z), c * (z - g.z) - s * (x - g.x));
        let row = (v / long).floor();
        let q = u / wide + chance(row as i32, g.i, 63) * 5.0;
        let k = chance(q.floor() as i32 + g.j.wrapping_mul(57), row as i32 + g.i.wrapping_mul(31), 64);
        let (eu, ev) = (q - q.floor(), v / long - row);
        Field { kind: (k * 7.0) as usize, rim: g.rim, edge: (eu.min(1.0 - eu) * wide).min(ev.min(1.0 - ev) * long) }
    }
    /// the colour of the open ground, as the shader has it: what grows there is of the same
    fn turf(&self, x: f64, z: f64, c: &Cover, f: Option<&Field>) -> [f64; 3] {
        let p = 0.9 * self.oct(6, 51, x, z) + 0.8 * self.oct(2, 52, x, z);
        let k = smooth(-0.5, 0.6, p + c.arid * 0.9 - 0.15);
        let m = [0.070 + 0.098 * k, 0.140 + 0.042 * k, 0.034 + 0.032 * k];
        match f { Some(f) if c.farm > 0.0 => { let w = [1.0, 1.0, 1.0, 1.0, 1.0, 0.5, 0.6][f.kind]; std::array::from_fn(|i| m[i] + (self.crop[f.kind * 3 + i] - m[i]) * w) } _ => m }
    }
    /// where feet have worn the ground around the castle: 0 .. 1
    fn trod(&self, x: f64, z: f64) -> f64 {
        let Some(f) = self.fort else { return 0.0 };
        let (dx, dz) = (x - f.x, z - f.z);
        smooth(f.r * 0.25, f.r * 0.17, len(dx, dz)).max(if dz > 0.0 && dz < f.r * 1.3 { smooth(4.0, 2.0, (dx + 0.05 * dz * (dz * 0.021).sin()).abs()) } else { 0.0 })
    }
    /// the next road between two villages, in the bent net: its two ends
    fn way(&self, x: f64, z: f64) -> Option<[f64; 4]> {
        let (px, pz) = self.bent(x, z);
        let (ci, cj) = ((px / VILLAGE).floor() as i32, (pz / VILLAGE).floor() as i32);
        let (mut best, mut got) = (1e9, None);
        for b in -1..=1 { for a in -1..=1 {
            let s = self.site(ci + a, cj + b);
            let h = bits(s.i, s.j, 22);
            for (k, i, j) in [(0, 1, 0), (4, 0, 1)] {
                if h >> k & 15 >= 12 { continue; }
                let e = self.site(ci + a + i, cj + b + j);
                let d = apart(px, pz, (s.x, s.z), (e.x, e.z));
                if d < best { best = d; got = Some([s.x, s.z, e.x, e.z]); }
            }
        } }
        got
    }
    /// what grows or stands at a place: forest > 0 inside a wood; town: the town or village around it; sweep: how deep in it (0 rim .. 1 middle), its rim frayed; road, brook, river: metres to them
    fn cover(&self, x: f64, z: f64) -> Cover {
        let [wood, arid, cold, _] = self.climate(x, z);
        let (px, pz) = self.bent(x, z);
        let (ci, cj) = ((px / VILLAGE).floor() as i32, (pz / VILLAGE).floor() as i32);
        let s: [Site; 16] = std::array::from_fn(|k| self.site(ci + k as i32 % 4 - 1, cj + k as i32 / 4 - 1));
        let (mut near, mut best, mut road) = (None, 1e9, 1e9f64);
        for q in &s { let d = len(px - q.x, pz - q.z); if q.r > 0.0 && d < best { best = d; near = Some(Town { x: q.x, z: q.z, r: q.r, turn: q.turn, city: false }); } }
        for b in 0..4 { for a in 0..4 {
            let q = &s[b * 4 + a];
            let h = bits(q.i, q.j, 22);
            if a < 3 && h & 15 < 12 { let e = &s[b * 4 + a + 1]; road = road.min(apart(px, pz, (q.x, q.z), (e.x, e.z))); }
            if b < 3 && h >> 4 & 15 < 12 { let e = &s[b * 4 + a + 4]; road = road.min(apart(px, pz, (q.x, q.z), (e.x, e.z))); }
        } }
        let (mut town, mut into) = (near, near.map_or(-1.0, |t| 1.0 - best / t.r));
        for (k, t) in self.towns.chunks_exact(3).enumerate() {
            let d = 1.0 - len(px - t[0], pz - t[1]) / t[2];
            if d > into && d > -0.3 { into = d; town = Some(Town { x: t[0], z: t[1], r: t[2], turn: k as f64 * 0.7 % 1.5, city: true }); }
        }
        let frayed = into + 0.8 * self.oct(5, 70, x, z);
        let (open, fit) = (0.9 * smooth(-0.7, -0.1, frayed), (1.0 - arid * 1.1) * (1.0 - cold));
        let forest = 0.8 * self.oct(1, 40, x, z) + self.oct(3, 41, x, z) + 0.55 * self.oct(5, 42, x, z) + 0.3 * self.oct(7, 43, x, z) + (wood - 0.36) * 1.1 + 0.8 * smooth(0.25, 0.7, self.rough(x, z)) - open - arid * 0.5 - if self.bare { 9.0 } else { 0.0 }
            - self.fort.map_or(0.0, |f| 3.0 * smooth(f.r * 2.2, f.r * 1.2, len(x - f.x, z - f.z) * (1.0 + 0.7 * self.oct(5, 44, x, z) + 0.35 * self.oct(7, 45, x, z))));
        let lived = fit > 0.25 && !self.bare;
        Cover { sweep: frayed + 0.3 * self.oct(6, 71, x, z), brook: self.brook(x, z), farm: 0.95 - best / 2100.0 + 0.7 * self.oct(3, 60, x, z) + 0.35 * self.oct(5, 61, x, z), river: self.river(x, z) - RIVER,
            forest, town: if lived { town } else { None }, road: if lived { road } else { 1e9 }, wood, arid, cold }
    }
    fn in_fort(&self, x: f64, z: f64, k: f64) -> bool { self.fort.map_or(false, |f| len(x - f.x, (z - f.z) * 0.8) < f.r * k) }
}

// === what stands on it ===
/// a tone between two, for things that are not all alike
fn tone(v: f64, lo: f64, hi: f64) -> [f64; 3] { let k = lo + (hi - lo) * v; [k * 1.03, k, k * 0.94] }
/// what a tile is filled with: kind, x, how deep it sits, z, turn, width, height, hue; the kinds by their numbers in gfx/scape.js KINDS
struct Put(Vec<f64>);
impl Put { fn put(&mut self, kind: usize, x: f64, z: f64, sunk: f64, yaw: f64, wide: f64, high: f64, hue: [f64; 3]) { self.0.extend([kind as f64, x, sunk, z, yaw, wide, high, hue[0], hue[1], hue[2]]); } }
const LEAF: usize = 0; const FIR: usize = 1; const BUSH: usize = 2; const PALM: usize = 3; const ACACIA: usize = 4; const ROCK: usize = 5; const SLAB: usize = 6;

impl Scape {
    /// a wood tree by tree; alders at a brook, hedges around the fields, gardens, single trees in the open, rocks on the heights
    fn trees(&self, i: i32, j: i32, t: f64, out: &mut Put) {
        const N: i32 = 14;
        let step = t / N as f64;
        for b in 0..N { for a in 0..N {
            let (cx, cz) = (i * N + a, j * N + b);
            let h = bits(cx, cz, 81);
            let (x, z, dice, v) = ((cx as f64 + 0.15 + 0.7 * part(h, 0, 8)) * step, (cz as f64 + 0.15 + 0.7 * part(h, 8, 8)) * step, part(h, 16, 10), part(h, 26, 6));
            let c = self.cover(x, z);
            if c.river < 8.0 { continue; }
            let (mut p, mut low) = (0.05 * (1.0 - c.arid) * smooth(0.0, 0.5, self.oct(6, 82, x, z)), v < 0.35);
            if self.bare || c.road < 5.0 { p = 0.0; }
            else if c.forest > 0.0 { p = 0.92; low = v < 0.1; }
            else if c.town.is_some() && c.sweep > 0.02 { p = if cell(x, z, BLOCK, 72).rim > 21.0 { 0.3 } else { 0.0 }; low = v < 0.55; }
            else if c.arid < 0.5 && c.brook < 24.0 { p = if c.brook < 4.0 { 0.0 } else { 0.42 }; }
            else if c.farm > 0.02 && c.town.is_some() { let f = self.field(x, z); if f.rim < 5.0 { p = 0.5; low = v < 0.62; } else if f.kind < 5 { p = 0.002; } }
            else if c.road < 9.0 { p = 0.16; }
            let broken = self.rough(x, z);
            if dice > p && !(self.bare || broken > 0.3) || self.in_fort(x, z, 0.62) { continue; }
            let y = self.ground(x, z);
            if y < 1.2 { continue; }
            if broken > 0.3 && self.in_fort(x, z, 0.95) { continue; }
            let yaw = v * 40.0;
            let slope = len((self.ground(x + 5.0, z) - y) / 5.0, (self.ground(x, z + 5.0) - y) / 5.0);
            if self.bare || broken > 0.3 {                 // fallen from above: many small, few great ones, where the scree lies
                let mat = self.oct(6, 84, x, z) + 0.6 * self.oct(8, 85, x, z);
                let scree = smooth(0.34, 0.52, slope) * smooth(-0.05, 0.2, mat + 0.1);
                if dice < (if self.bare { 0.04 } else { 0.005 }) + 0.42 * scree {
                    let big = 0.5 + 1.1 * (v * 7.0 % 1.0) + 6.0 * (v * 13.0 % 1.0).powi(9);
                    out.put(if v < 0.5 { ROCK } else { SLAB }, x, z, -0.12 * big, yaw, big, big * (0.8 + 0.4 * (v * 3.0 % 1.0)), tone(v * 5.0 % 1.0, 0.85, 1.2));
                    continue;
                }
                if dice > p && !(y > 1250.0 && y < 2200.0 && slope < 0.7 && self.oct(7, 86, x, z) + 0.5 * self.oct(9, 87, x, z) > 0.14 && dice < 0.6) { continue; }
            }
            let alp = smooth(1350.0, 1950.0, y + 420.0 * self.oct(5, 46, x, z) + 120.0 * self.oct(8, 47, x, z));
            if slope > 1.0 { continue; }
            let kind = if y > 1250.0 && dice > p || alp > 0.55 { BUSH } else if c.cold > 0.45 || y > 800.0 + 300.0 * v { FIR } else if c.arid > 0.45 { if v < 0.4 { ACACIA } else { BUSH } }
                else if c.wood > 0.75 { if v < 0.3 { PALM } else { LEAF } } else if c.forest > 0.0 { if low { BUSH } else if self.oct(5, 83, x, z) > 0.12 { FIR } else { LEAF } } else if low { BUSH } else { LEAF };
            if c.forest > 0.0 && dice > 0.92 - 0.9 * alp { continue; }
            let dwarf = kind == BUSH && y > 1250.0;
            let tall = [18.0, 22.0, if y > 1250.0 { 3.5 } else { 7.0 }, 12.0, 10.0][kind] * (1.0 - 0.45 * alp) * (0.62 + 0.6 * (v * 11.0 % 1.0)) * if c.sweep > 0.0 && c.town.is_some() { 0.6 } else { 1.0 };
            out.put(kind, x, z, -0.15, yaw, tall * (0.9 + 0.25 * (v * 5.0 % 1.0)), tall, if dwarf { tone(v, 0.5, 0.72) } else { tone(v * 13.0 % 1.0, 0.8, 1.18) });
        } }
    }
    /// houses along the lanes of a town's blocks, their fronts to the street; the church on the market place
    fn houses(&self, i: i32, j: i32, t: f64, out: &mut Put) {
        const COTTAGE: usize = 0; const FARM: usize = 1; const BARN: usize = 2; const TOWN: usize = 3; const CHURCH: usize = 4;
        let (x0, z0, x1, z1) = (i as f64 * t, j as f64 * t, (i + 1) as f64 * t, (j + 1) as f64 * t);
        let inside = |x: f64, z: f64| x >= x0 && z >= z0 && x < x1 && z < z1;
        let m = self.cover((i as f64 + 0.5) * t, (j as f64 + 0.5) * t);
        let Some(town) = m.town else { return };
        let (x, z) = (town.x + 15.0, town.z - 13.0);
        if inside(x, z) && town.r > 130.0 && self.ground(x, z) > 1.0 { let k = if town.city { 1.5 } else { 0.62 + town.r * 0.0009 }; out.put(CHURCH, x, z, -0.3, town.turn - 0.6, k, k, tone(0.6, 0.8, 1.18)); }
        if m.sweep < -0.9 { return; }
        for b in (z0 / BLOCK).floor() as i32 - 1..=(z1 / BLOCK + 1.0).floor() as i32 { for a in (x0 / BLOCK).floor() as i32 - 1..=(x1 / BLOCK + 1.0).floor() as i32 {
            let (mx, mz) = seed_of(a, b, BLOCK, 72);
            if !inside(mx, mz) { continue; }
            for k in 0..LOTS {
                let g = k as f64 / LOTS as f64 * PI * 2.0;
                let (dx, dz) = (g.cos(), g.sin());
                let (d, plot) = (reach_of(mx, mz, a, b, dx, dz, BLOCK, 72) - 10.0, chance(a * LOTS + k, b * LOTS + k, 75));
                if d <= 13.0 || plot > 0.95 { continue; }
                let (x, z) = (mx + dx * d, mz + dz * d);
                let w = self.cover(x, z);
                let Some(home) = w.town else { continue };
                let mid = len(x - home.x, z - home.z);
                if w.sweep < 0.04 || plot > 0.25 + 0.7 * smooth(0.02, 0.5, w.sweep) || w.road < 9.0 || w.river < 15.0 || w.brook < 9.0 || mid < 34.0 || self.in_fort(x, z, 0.8) { continue; }
                let y = self.ground(x, z);
                if y < 1.0 { continue; }
                let (low, pick) = (self.ground(x - 4.0, z - 4.0).min(self.ground(x + 4.0, z + 4.0)) - y, chance(a, b + k, 74));
                // townhouses around the square and in a city's heart, farms and barns towards the fields; some stand with the gable to the street
                let core = if home.city { smooth(0.1, 0.5, w.sweep) } else if mid < 75.0 { 0.75 } else { 0.0 };
                let kind = if pick < core { TOWN } else if w.sweep < 0.45 && pick > 0.62 { if pick > 0.82 { BARN } else { FARM } } else { COTTAGE };
                let side = if kind != TOWN && kind != FARM && plot * 53.0 % 1.0 < 0.35 { PI / 2.0 } else { 0.0 };
                let (size, back) = (0.86 + 0.28 * (pick * 17.0 % 1.0), if kind == FARM || side != 0.0 { 2.0 } else { 0.0 });
                out.put(kind, x - dx * back, z - dz * back, low.min(0.0) - 0.1, dx.atan2(dz) + side + (plot * 37.0 % 1.0 - 0.5) * 0.22, size, size * (0.92 + 0.22 * (plot * 29.0 % 1.0)), tone(chance(a * LOTS + k, b * LOTS + k, 73), 0.82, 1.14));
            }
        } }
    }
    /// fences between the gardens of a village, from the houses towards the middle of the block
    fn fences(&self, i: i32, j: i32, t: f64, out: &mut Put) {
        let m = self.cover((i as f64 + 0.5) * t, (j as f64 + 0.5) * t);
        let Some(town) = m.town else { return };
        if m.sweep < 0.0 || town.city && m.sweep > 0.4 { return; }
        let (sx, sz) = seed_of(i, j, BLOCK, 72);
        for k in 0..LOTS {
            let g = (k as f64 + 0.5) / LOTS as f64 * PI * 2.0;
            let (dx, dz) = (g.cos(), g.sin());
            let d = reach_of(sx, sz, i, j, dx, dz, BLOCK, 72) - 7.0;
            if chance(i * LOTS + k, j * LOTS + k, 76) > 0.72 { continue; }
            let mut q = 9;
            while q as f64 + 3.0 < d {
                let (x, z) = (sx + dx * (q as f64 + 1.5), sz + dz * (q as f64 + 1.5));
                if self.cover(x, z).road < 6.0 { break; }
                let (y0, y1) = (self.ground(x - dx * 1.4, z - dz * 1.4), self.ground(x + dx * 1.4, z + dz * 1.4));
                if (y1 - y0).abs() < 1.2 && len(x - town.x, z - town.z) > 33.0 { out.put(0, x, z, -0.05, (-dz).atan2(dx), 1.0, 1.0, tone(chance(i + q, j + k, 77), 0.8, 1.1)); }
                q += 3;
            }
        }
    }
    /// grass in tufts of its ground's colour, corn in its rows, flowers in drifts, stones
    fn grass(&self, i: i32, j: i32, t: f64, out: &mut Put) {
        const N: i32 = 14;
        const TUFT: usize = 0; const BLOOM: usize = 1; const STONE: usize = 2;
        const FLOWERS: [[f64; 3]; 5] = [[1.0, 1.0, 1.0], [1.0, 0.82, 0.12], [0.55, 0.35, 0.85], [0.95, 0.16, 0.08], [0.95, 0.5, 0.7]];
        let (step, m) = (t / N as f64, self.cover((i as f64 + 0.5) * t, (j as f64 + 0.5) * t));
        if self.bare || m.arid > 0.75 || m.cold > 0.8 || m.river < 4.0 { return; }
        let (farm, street) = (m.farm > 0.0 && m.town.is_some() && m.sweep < 0.0, m.town.filter(|_| m.sweep > -0.1));
        for b in 0..N { for a in 0..N {
            let (cx, cz) = (i * N + a, j * N + b);
            let h = bits(cx, cz, 91);
            let (x, z, v, u) = ((cx as f64 + part(h, 0, 8)) * step, (cz as f64 + part(h, 8, 8)) * step, part(h, 16, 8), part(h, 24, 8));
            let o = self.oct(11, 92, x, z) + 0.7 * self.oct(13, 93, x, z);
            if m.road < 40.0 && self.cover(x, z).road < 3.2 || m.brook < 40.0 && self.brook(x, z) < 2.6 { continue; }
            if self.trod(x, z) > 0.25 + 0.5 * u || self.in_fort(x, z, 0.16) { continue; }
            if let Some(s) = street { let e = cell(x, z, BLOCK, 72); if e.rim < 3.4 || e.rim < 18.0 && u < 0.6 || len(x - s.x, z - s.z) < 29.0 { continue; } }
            let f = if farm { Some(self.field(x, z)) } else { None };
            let sown = f.as_ref().filter(|f| f.kind < 5 && f.rim > 4.5 && f.edge > 0.8 && m.brook > 45.0 && self.level(x, z) > 0.8).map(|f| f.kind);
            let empty = match sown { Some(k) => k == 1 || k == 3 && u > 0.4, None => v < 0.22 + m.arid * 0.6 - o * 0.9 + if m.forest > 0.0 { 0.3 } else { 0.0 } };
            if empty { if v > 0.2 && v < 0.212 && !self.in_fort(x, z, 0.95) { out.put(STONE, x, z, -0.04, v * 900.0, 0.12 + 0.34 * u * u, 0.1 + 0.3 * u * u, tone(u, 0.8, 1.2)); } continue; }
            let y = self.ground(x, z);
            if y < 0.5 || y > 2000.0 { continue; }
            let tall = match sown { Some(k) => [0.85, 0.0, 0.5, 0.22, 0.4][k] * (0.9 + 0.2 * u), None => (if m.forest > 0.0 { 0.2 } else { 0.22 + 0.3 * (o + 0.35).max(0.0) }) * (0.6 + 0.9 * u * u) };
            let lit = (if m.forest > 0.0 { 0.55 } else { 1.1 }) + 0.5 * u;
            out.put(TUFT, x, z, -0.03, u * 41.0 + v * 7.0, if sown.is_some() { 0.8 } else { 0.45 + 0.6 * v }, tall, self.turf(x, z, &m, f.as_ref()).map(|q| q * lit));
            let drift = self.oct(9, 94, x, z);
            if sown.is_none() && drift > 0.12 && u > 0.72 && m.forest <= 0.0 { out.put(BLOOM, x + 0.2, z + 0.1, -0.02, v * 50.0, 0.3, 0.2 + 0.3 * v, FLOWERS[((drift * 9.0 + v * 1.4) % 5.0) as usize]); }
        } }
    }
}

// === the page's side ===
/// what the survey begins with; arrays as addresses, 0: there is none
#[repr(C)]
pub struct Ask {
    fw: f64, fh: f64, r: f64, x0: f64, z0: f64,            // the board's fields (lib.rs)
    nw: f64, nh: f64, step: f64,                           // the mesh's nodes
    m: f64, top: f64, reach: f64, bare: f64, craters: f64, // metres a unit, the height that fills the picture of heights, how far the coast flattens the land
    cw: f64, ch: f64, cstep: f64, cat: f64,                // the coast's picture: its size, bytes a texel, which of them
    high: f64, clim: f64, coast: f64, towns: f64, many: f64, crop: f64,
    elev: f64,                                             // the survey of another copy (clim is softened then); 0: make it
}
unsafe fn at<T>(p: f64, n: usize) -> Option<&'static [T]> { if p == 0.0 { None } else { Some(std::slice::from_raw_parts(p as usize as *const T, n)) } }

static mut SCAPE: Option<Scape> = None;
static mut ANSWER: [f64; 16] = [0.0; 16];
static mut TILE: Vec<f64> = Vec::new();
#[allow(static_mut_refs)]
fn here() -> &'static mut Scape { unsafe { SCAPE.as_mut().unwrap() } }
#[allow(static_mut_refs)]
fn answer(v: &[f64]) -> *const f64 { unsafe { ANSWER[..v.len()].copy_from_slice(v); ANSWER.as_ptr() } }

/// the survey
#[no_mangle]
pub unsafe extern "C" fn scape(ask: *const Ask) { SCAPE = Some(Scape::new(&*ask)); }
#[no_mangle]
pub extern "C" fn scape_elev() -> *const f32 { here().elev.as_ptr() }
#[no_mangle]
pub extern "C" fn scape_clim() -> *const u8 { here().clim.as_ptr() }
/// the castle whose ground is level; r 0: none
#[no_mangle]
pub extern "C" fn scape_fort(x: f64, z: f64, r: f64, h: f64) { here().fort = if r > 0.0 { Some(Fort { x, z, r, h }) } else { None }; }
/// the pieces of rivers near by: n times ax, az, bx, bz
#[no_mangle]
pub unsafe extern "C" fn scape_streams(p: *const f64, n: usize) { here().streams = if n == 0 { Vec::new() } else { std::slice::from_raw_parts(p, n * 4).chunks_exact(4).map(|s| [s[0], s[1], s[2], s[3]]).collect() }; }
#[no_mangle]
pub extern "C" fn scape_height(x: f64, z: f64) -> f64 { here().ground(x, z) }
/// as it is without the castle
#[no_mangle]
pub extern "C" fn scape_wild(x: f64, z: f64) -> f64 { here().height(x, z, None) }
#[no_mangle]
pub extern "C" fn scape_shore(x: f64, z: f64) -> f64 { here().shore(x, z) }
/// sweep, brook, farm, river, forest, road, arid, cold, wood, a town or not, its x, z, r, city
#[no_mangle]
pub extern "C" fn scape_cover(x: f64, z: f64) -> *const f64 {
    let c = here().cover(x, z);
    let t = c.town.unwrap_or(Town { x: 0.0, z: 0.0, r: 0.0, turn: 0.0, city: false });
    answer(&[c.sweep, c.brook, c.farm, c.river, c.forest, c.road, c.arid, c.cold, c.wood, c.town.is_some() as u8 as f64, t.x, t.z, t.r, t.city as u8 as f64])
}
/// the next road: 1 or 0, its two ends
#[no_mangle]
pub extern "C" fn scape_way(x: f64, z: f64) -> *const f64 { match here().way(x, z) { Some(w) => answer(&[1.0, w[0], w[1], w[2], w[3]]), None => answer(&[0.0]) } }
/// a place on it, u: 0 .. 1 (the roads are straight in a bent net: the bend is taken back)
#[no_mangle]
pub extern "C" fn scape_road(ax: f64, az: f64, bx: f64, bz: f64, u: f64) -> *const f64 {
    let (gx, gz) = (ax + (bx - ax) * u, az + (bz - az) * u);
    let (mut x, mut z) = (gx, gz);
    for _ in 0..4 { let (p, q) = here().bent(x, z); (x, z) = (gx - (p - x), gz - (q - z)); }
    answer(&[x, z])
}
/// a tile (sort 0 trees, 1 houses, 2 fences, 3 grass) of `size` metres: how many things; they lie at scape_things(), ten numbers each (struct Put)
#[no_mangle]
#[allow(static_mut_refs)]
pub extern "C" fn scape_tile(sort: u32, i: i32, j: i32, size: f64) -> usize {
    let (s, mut out) = (here(), Put(Vec::new()));
    match sort { 0 => s.trees(i, j, size, &mut out), 1 => s.houses(i, j, size, &mut out), 2 => s.fences(i, j, size, &mut out), _ => s.grass(i, j, size, &mut out) }
    unsafe { TILE = out.0; TILE.len() / 10 }
}
#[no_mangle]
#[allow(static_mut_refs)]
pub extern "C" fn scape_things() -> *const f64 { unsafe { TILE.as_ptr() } }
