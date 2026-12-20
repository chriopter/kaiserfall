//! The land of a board: from whose the cells are, and where there is a real relief from its pictures, to everything the ground's paint and the mesh are made of.
//! web/static/gfx/land.js asks for it in a worker of its own; gfx/terrain.js makes colours, kinds, the mesh and the plants of it.
//!
//!   cells ─▶ whose a texel is ─▶ four colours ─▶ shares (who holds how much of a texel) ─▶ the border's distance ┐
//!   land  ─▶ the coast's distance ──────────────────────────────────────────────────────────────────────────────┼─▶ the fields' picture
//!   high  ─▶ the heights at the mesh's nodes, level at the forts, below the water in every bay                  ┘
//!
//! Numbers are reckoned as a page would (f64) and kept as f32, so that the pictures are the same byte for byte as when this was JavaScript.
//!
//! === the page's side ===  === noise ===  === fields ===  === heights ===

mod scape;                                                 // the country below the board

// === the page's side ===
/// room for `bytes` bytes, never given back: a copy ends with its land
#[no_mangle]
pub extern "C" fn room(bytes: usize) -> *mut u8 {
    let mut v = Vec::<u64>::with_capacity(bytes / 8 + 1);
    let p = v.as_mut_ptr();
    std::mem::forget(v);
    p as *mut u8
}

/// what is asked; arrays as addresses, 0: there is none
#[repr(C)]
pub struct Ask {
    fw: f64, fh: f64, r: f64, x0: f64, z0: f64,            // the fields: texels, texels per unit, their corner
    cols: f64, rows: f64, pad: f64, lands: f64,
    round: f64,                                            // 1: the whole earth, nothing lies around it
    size: f64,                                             // of forts and figures
    step: f64, mx: f64, mz: f64,                           // the mesh: its step, its squares
    nw: f64, nh: f64,                                      // the fine pictures
    cells: f64, seats: f64, land: f64, high: f64, light: f64, coast: f64,
}

/// the answer: addresses of fields, ids, shares, whose, light, sea, border, heights, shores
#[no_mangle]
pub unsafe extern "C" fn land(ask: *const Ask) -> *const u32 {
    let a = &*ask;
    unsafe fn at<T>(p: f64, n: usize) -> Option<&'static [T]> { if p == 0.0 { None } else { Some(std::slice::from_raw_parts(p as usize as *const T, n)) } }
    let (n, fine) = ((a.fw * a.fh) as usize, (a.nw * a.nh) as usize);
    let grid = Grid { fw: a.fw as usize, fh: a.fh as usize, n, r: a.r, x0: a.x0, z0: a.z0 };
    let cells: &[i16] = at(a.cells, ((a.cols + 2.0 * a.pad) * (a.rows + 2.0 * a.pad)) as usize).unwrap();
    let real = at::<f32>(a.land, n).map(|land| Real { land, high: at(a.high, n).unwrap(), light: at(a.light, fine).unwrap(), coast: at(a.coast, fine).unwrap(), nw: a.nw as usize, nh: a.nh as usize });
    let f = fields(a, &grid, cells, real.as_ref());
    let (heights, shores) = heights(a, &grid, at(a.seats, 2 * a.lands as usize).unwrap(), real.as_ref(), &f.sea);
    let out = vec![f.px.as_ptr() as u32, f.ids.as_ptr() as u32, f.shares.as_ptr() as u32, f.whose.as_ptr() as u32, f.light.as_ptr() as u32, f.sea.as_ptr() as u32, f.border.as_ptr() as u32, heights.as_ptr() as u32, shores.as_ptr() as u32];
    let p = out.as_ptr();
    std::mem::forget((f, heights, shores, out));
    p
}

struct Grid { fw: usize, fh: usize, n: usize, r: f64, x0: f64, z0: f64 }
struct Real<'a> { land: &'a [f32], high: &'a [f32], light: &'a [u8], coast: &'a [u8], nw: usize, nh: usize }

fn clamp(v: f64, a: f64, b: f64) -> f64 { v.max(a).min(b) }
fn smooth(a: f64, b: f64, x: f64) -> f64 { let t = clamp((x - a) / (b - a), 0.0, 1.0); t * t * (3.0 - 2.0 * t) }
/// as JavaScript rounds: a half goes up
fn round(v: f64) -> f64 { (v + 0.5).floor() }

// === noise === (gfx/geo.js: the same numbers)
fn hash2(x: i32, y: i32) -> f64 {
    let mut h = x.wrapping_mul(374761393).wrapping_add(y.wrapping_mul(668265263));
    h = (h ^ ((h as u32) >> 13) as i32).wrapping_mul(1274126177);
    (h as u32 ^ ((h as u32) >> 16)) as f64 / 4294967296.0
}
fn vnoise(x: f64, y: f64) -> f64 {
    let (xi, yi) = (x.floor(), y.floor());
    let (fx, fy, i, j) = (x - xi, y - yi, xi as i32, yi as i32);
    let (u, v) = (fx * fx * (3.0 - 2.0 * fx), fy * fy * (3.0 - 2.0 * fy));
    let (a, b, c, d) = (hash2(i, j), hash2(i + 1, j), hash2(i, j + 1), hash2(i + 1, j + 1));
    a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v
}
fn fbm(x: f64, y: f64) -> f64 {
    0.5 * vnoise(x, y) + 0.25 * vnoise(x * 2.0 + 11.3, y * 2.0 + 7.1) + 0.15 * vnoise(x * 4.0 + 3.7, y * 4.0 + 19.9) + 0.1 * vnoise(x * 8.0 + 5.1, y * 8.0 + 1.3)
}

// === fields ===
impl Grid {
    /// a field at a place of the board
    fn at(&self, f: &[f32], x: f64, z: f64) -> f64 {
        let (u, v) = (clamp((x - self.x0) * self.r - 0.5, 0.0, self.fw as f64 - 1.001), clamp((z - self.z0) * self.r - 0.5, 0.0, self.fh as f64 - 1.001));
        let (i, j) = (u.floor(), v.floor());
        let (a, b, k, g) = (u - i, v - j, j as usize * self.fw + i as usize, |k: usize| f[k] as f64);
        (g(k) * (1.0 - a) + g(k + 1) * a) * (1.0 - b) + (g(k + self.fw) * (1.0 - a) + g(k + self.fw + 1) * a) * b
    }
    /// a blur with a round kernel of `k` texels, across and then down
    fn blur(&self, src: &[f32], k: i64, sigma: f64) -> Vec<f32> {
        let Grid { fw, fh, n, .. } = *self;
        let ker: Vec<f64> = (-k..=k).map(|d| (-((d * d) as f64) / (2.0 * sigma * sigma)).exp()).collect();
        let sum: f64 = ker.iter().sum();
        let (mut tmp, mut out) = (vec![0f32; n], vec![0f32; n]);
        for j in 0..fh {
            let (row, to) = (&src[j * fw..][..fw], &mut tmp[j * fw..][..fw]);
            for d in -k..=k {
                let (w, lo, hi) = (ker[(d + k) as usize] / sum, (-d).max(0) as usize, (fw as i64).min(fw as i64 - d) as usize);
                for t in &mut to[..lo] { *t = (*t as f64 + row[0] as f64 * w) as f32; }
                for (t, s) in to[lo..hi].iter_mut().zip(&row[(lo as i64 + d) as usize..]) { *t = (*t as f64 + *s as f64 * w) as f32; }
                for t in &mut to[hi..] { *t = (*t as f64 + row[fw - 1] as f64 * w) as f32; }
            }
        }
        for j in 0..fh {
            let to = &mut out[j * fw..][..fw];
            for d in -k..=k {
                let (p, w) = ((j as i64 + d).clamp(0, fh as i64 - 1) as usize * fw, ker[(d + k) as usize] / sum);
                for (t, s) in to.iter_mut().zip(&tmp[p..][..fw]) { *t = (*t as f64 + *s as f64 * w) as f32; }
            }
        }
        out
    }
    /// distances in texels from the texels' own start values, there and back; `took(k, o)`: k has its distance from o. FINE: compared before they are
    /// shortened to f32 (else after: of two equally near the first one counts or the last, and whose an islet is hangs on it)
    fn chamfer<const FINE: bool>(&self, d: &mut [f32], mut took: impl FnMut(usize, usize)) {
        let Grid { fw, fh, .. } = *self;
        const B: f64 = std::f64::consts::SQRT_2;
        let mut see = |d: &mut [f32], v: &mut f64, k: usize, o: usize, w: f64| { let x = d[o] as f64 + w; if x < *v { *v = if FINE { x } else { x as f32 as f64 }; took(k, o); } };
        for j in 0..fh { for i in 0..fw {
            let k = j * fw + i; let mut v = d[k] as f64; if v == 0.0 { continue; }
            if i > 0 { see(d, &mut v, k, k - 1, 1.0); }
            if j > 0 { see(d, &mut v, k, k - fw, 1.0); if i > 0 { see(d, &mut v, k, k - fw - 1, B); } if i < fw - 1 { see(d, &mut v, k, k - fw + 1, B); } }
            d[k] = v as f32;
        } }
        for j in (0..fh).rev() { for i in (0..fw).rev() {
            let k = j * fw + i; let mut v = d[k] as f64; if v == 0.0 { continue; }
            if i < fw - 1 { see(d, &mut v, k, k + 1, 1.0); }
            if j < fh - 1 { see(d, &mut v, k, k + fw, 1.0); if i < fw - 1 { see(d, &mut v, k, k + fw + 1, B); } if i > 0 { see(d, &mut v, k, k + fw - 1, B); } }
            d[k] = v as f32;
        } }
    }
}

/// four colours for the territories, so that no two neighbours share one: the one with the fewest colours left goes first, a dead end is
/// taken back (should a map need a fifth, the last resort is the rarest colour: that one border keeps its steps)
fn colours(near: &[Vec<usize>], hue: &mut [i8], tries: &mut i32) -> bool {
    let (mut t, mut best) = (usize::MAX, -1);
    for i in 0..near.len() { if hue[i] < 0 {
        let met = near[i].iter().filter(|&&u| hue[u] >= 0).fold(0u32, |m, &u| m | 1 << hue[u]).count_ones() as i32;
        let v = 100 * met + near[i].len() as i32;
        if v > best { best = v; t = i; }
    } }
    if t == usize::MAX { return true; }
    let mut met = [0; 4];
    for &u in &near[t] { if hue[u] >= 0 { met[hue[u] as usize] += 1; } }
    for h in 0..4 { if met[h] == 0 {
        hue[t] = h as i8;
        if colours(near, hue, tries) { return true; }
        *tries -= 1;
        if *tries < -1 { break; }
    } }
    let least = *met.iter().min().unwrap();
    hue[t] = if *tries < 0 { met.iter().position(|&m| m == least).unwrap() as i8 } else { -1 };
    *tries < 0 && colours(near, hue, tries)
}

struct Fields { px: Vec<u8>, ids: Vec<u8>, shares: Vec<u8>, whose: Vec<u8>, light: Vec<u8>, sea: Vec<f32>, border: Vec<f32> }

fn fields(a: &Ask, g: &Grid, cells: &[i16], real: Option<&Real>) -> Fields {
    let Grid { fw, fh, n, r, x0, z0 } = *g;
    let (sq3, pad, gw, out) = (3f64.sqrt(), a.pad, (a.cols + 2.0 * a.pad) as usize, a.lands as i16);      // out: the country around, which is nobody's
    // whose the hexagon is that a texel lies in; -1: nobody's
    let mut raw = vec![-1i16; n];
    for j in 0..fh { for i in 0..fw {
        let (x, z) = (x0 + (i as f64 + 0.5) / r, z0 + (j as f64 + 0.5) / r);
        let (mid, mut best) = (round(z / 1.5), f64::INFINITY);
        for q in [mid - 1.0, mid, mid + 1.0] {
            let odd = 0.5 * (q as i64 & 1) as f64;
            let c = round(x / sq3 - odd);
            if q < -pad || q >= a.rows + pad || c < -pad || c >= a.cols + pad { continue; }
            let (dx, dz) = (sq3 * (c + odd) - x, 1.5 * q - z);
            let d = dx * dx + dz * dz;
            if d < best { best = d; raw[j * fw + i] = cells[(q + pad) as usize * gw + (c + pad) as usize]; }
        }
    } }
    // the coast: the real one, or the blurred land mask, cut a little on the land's side (a single cell stays an island)
    let soft; let land: &[f32] = match real { Some(q) => q.land, None => { soft = g.blur(&raw.iter().map(|&t| if t >= 0 { 1.0 } else { 0.0 }).collect::<Vec<f32>>(), 6, 2.6); &soft } };
    let cut = if real.is_some() { 0.5 } else { 0.4 };
    let dry = |k: usize| land[k] as f64 >= cut;
    // what lies in nobody's cell (a cape, an islet) goes with the cell nearest to it
    let mut d: Vec<f32> = raw.iter().map(|&t| if t >= 0 { 0.0 } else { 1e6 }).collect();
    g.chamfer::<false>(&mut d, |k, o| raw[k] = raw[o]);
    if real.is_some() && a.round == 0.0 { for k in 0..n { if d[k] as f64 > 2.2 * r { raw[k] = out; } } }      // too far off to be anybody's
    let lands = a.lands as usize;
    let mut near = vec![Vec::new(); lands];
    for k in 0..n - fw - 1 { if land[k] > 0.0 { for o in [k + 1, k + fw, k + fw + 1] {
        let (s, t) = (raw[k], raw[o]);
        if s != t && s < out && t < out && s >= 0 && t >= 0 { let (s, t) = (s as usize, t as usize); if !near[s].contains(&t) { near[s].push(t); near[t].push(s); } }
    } } }
    let mut hue = vec![-1i8; lands];
    colours(&near, &mut hue, &mut 4000);

    // the four shares of every texel and whose they are; what is missing to 1 is the country around
    const V: i64 = 5;
    let mut votes = Vec::new();
    for dj in -V..=V { for di in -V..=V { let d2 = di * di + dj * dj; if d2 <= V * V + 4 { votes.push((d2, dj * fw as i64 + di, (-(d2 as f64) / 8.8).exp())); } } }
    votes.sort_by_key(|v| v.0);                            // the nearest first: it says who is meant
    let sum: f64 = votes.iter().map(|v| v.2).sum();
    let votes: Vec<(i64, f32)> = votes.iter().map(|v| (v.1, (v.2 / sum) as f32)).collect();
    let (mut share, mut rest, mut shares, mut ids) = (vec![0f32; n * 4], vec![0f32; n], vec![0u8; n * 4], vec![255u8; n * 4]);
    let v = V as usize;
    for j in 0..fh { for i in 0..fw {
        let (k, c) = (j * fw + i, raw[j * fw + i]); let m = k * 4;
        // deep inside one territory, at the rim or out at sea nothing is to weigh
        let plain = i < v || j < v || i >= fw - v || j >= fh - v || {
            let (up, down) = (k - v * fw, k + v * fw);
            [k - v, k + v, up, down, up - v, up + v, down - v, down + v].iter().all(|&o| raw[o] == c) || ![k, k - 2, k + 2, k - 2 * fw, k + 2 * fw].iter().any(|&o| land[o] > 0.0)
        };
        if plain {
            if c == out { rest[k] = 1.0; } else if c >= 0 { let h = m + hue[c as usize] as usize; share[h] = 1.0; ids[h] = c as u8; }
        } else { for &(o, w) in &votes {
            let t = raw[(k as i64 + o) as usize];
            if t == out { rest[k] += w; continue; }
            if t < 0 { continue; }
            let h = m + hue[t as usize] as usize; share[h] += w; if ids[h] == 255 { ids[h] = t as u8; }
        } }
        for h in m..m + 4 { shares[h] = round(255.0 * share[h] as f64) as u8; }
    } }
    // the land as the minimap draws it, texel by texel: whose it is (255: the sea, 254: nobody's) and its light
    let (mut whose, mut light) = (vec![255u8; n], vec![128u8; n]);
    for k in 0..n { if dry(k) {
        let m = k * 4; let mut b = m;
        for h in m + 1..m + 4 { if share[h] > share[b] { b = h; } }
        whose[k] = if share[b] > rest[k] { ids[b] } else { 254 };
        if let Some(q) = real { let f = q.nw as f64 / fw as f64; light[k] = q.light[(((k / fw) as f64 + 0.5) * f) as usize * q.nw + (((k % fw) as f64 + 0.5) * f) as usize]; }
    } }
    // how far a land texel lies from the border beside it: what its two heaviest shares differ by, over the slope of that difference
    let mut edge = vec![1e6f32; n];
    for j in 1..fh - 1 { for i in 1..fw - 1 {
        let k = j * fw + i; let m = k * 4;
        if !dry(k) || [share[m], share[m + 1], share[m + 2], share[m + 3], rest[k]].iter().any(|&s| s as f64 > 0.9) { continue; }
        let at = |h: usize, k: usize| if h == 4 { rest[k] as f64 } else { share[k * 4 + h] as f64 };
        let (mut a, mut b) = (0, usize::MAX);
        for h in 1..5 { if at(h, k) > at(a, k) { b = a; a = h; } else if b == usize::MAX || at(h, k) > at(b, k) { b = h; } }
        let diff = |k: usize| at(a, k) - at(b, k);
        let (gx, gy) = (diff(k + 1) - diff(k - 1), diff(k + fw) - diff(k - fw));
        let far = 2.0 * diff(k) / (gx * gx + gy * gy).sqrt().max(1e-6);
        if far < 1.5 { edge[k] = (far - 0.5).max(0.0) as f32; }
    } }
    g.chamfer::<true>(&mut edge, |_, _| ());
    let border = g.blur(&edge, 1, 0.8);
    // the signed distance to the coast in world units (inland positive); a texel on the line knows from its share of land where it runs
    let slope = if real.is_some() { 1.0 } else { 0.15 };
    let mut d: Vec<f32> = (0..n).map(|k| {
        let (l, x) = (dry(k), k % fw);
        let line = (x > 0 && dry(k - 1) != l) || (x < fw - 1 && dry(k + 1) != l) || (k >= fw && dry(k - fw) != l) || (k < n - fw && dry(k + fw) != l);
        if line { ((land[k] as f64 - cut).abs() / slope) as f32 } else { 1e6 }
    }).collect();
    g.chamfer::<true>(&mut d, |_, _| ());
    for k in 0..n { d[k] = ((if dry(k) { d[k] } else { -d[k] }) as f64 / r) as f32; }
    let sea = g.blur(&d, 1, if real.is_some() { 0.7 } else { 1.1 });
    let mut px = vec![0u8; n * 4];
    for (k, p) in px.chunks_exact_mut(4).enumerate() {
        let (b, s) = (border[k] as f64, sea[k] as f64);
        p[0] = (255.0 * clamp(b / r / 2.0, 0.0, 1.0)) as u8;       // to the next other territory, 2 units = 1
        p[1] = (255.0 * clamp(s / 2.0, 0.0, 1.0)) as u8;           // inland from the coast, 2 units = 1
        p[2] = (255.0 * clamp(-s / 10.0, 0.0, 1.0)) as u8;         // out at sea, 10 units = 1
        p[3] = (255.0 * clamp(0.5 + s, 0.0, 1.0)) as u8;           // the shore line itself, +-0.5 units around 0.5
    }
    Fields { px, ids, shares, whose, light, sea, border }
}

// === heights ===
/// the mesh's nodes: their heights and how far inland they lie; seats: x, z of every territory's fort
fn heights(a: &Ask, g: &Grid, seats: &[f64], real: Option<&Real>, sea: &[f32]) -> (Vec<f32>, Vec<f32>) {
    let (s, r, step, mx, mz) = (a.size, g.r, a.step, a.mx as usize, a.mz as usize);
    let (nw, ex, ez) = (mx + 1, g.x0 + g.fw as f64 / r, g.z0 + g.fh as f64 / r);
    // the real heights in world units: lowlands lie low, the great ranges stand out
    let high = real.map(|q| g.blur(&q.high.iter().map(|&v| (3.7 * (v as f64).powf(1.7)) as f32).collect::<Vec<_>>(), 1, 0.8));
    let forts: Vec<f64> = seats.chunks_exact(2).map(|p| high.as_ref().map_or(0.0, |h| g.at(h, p[0], p[1]).min(1.5))).collect();
    let rise = |x: f64, z: f64, inland: f64| -> f64 {
        if inland <= 0.0 { return (inland * 0.5 - 0.03).max(-0.66); }      // the shore itself is drawn by the pixel (gfx/water.js ends where the field says), the mesh stays below it
        let (e, ridge) = (fbm(x * 0.085, z * 0.085), 1.0 - (2.0 * fbm(x * 0.16 + 40.5, z * 0.16 + 17.5) - 1.0).abs());
        // the ground is levelled where a fort and its troops stand: 0 at the fort, 1 in the open
        let (mut d2, mut fort) = ((2.6 * s) * (2.6 * s), None);
        for (i, p) in seats.chunks_exact(2).enumerate() { let (dx, dz) = (x - p[0], z - p[1]); let d = dx * dx + dz * dz; if d < d2 { d2 = d; fort = Some(i); } }
        let lv = smooth(s * 0.9, 2.6 * s, d2.sqrt());
        let (shore, up) = (0.24 * smooth(0.2, 1.0, inland) - 0.03, smooth(0.25, 2.0, inland));
        let Some(high) = &high else { return shore + up * (0.35 * e + smooth(0.35, 0.81, e) * (0.18 + 1.17 * ridge * ridge) * lv); };
        let open = g.at(high, x, z) + 0.22 * e * ridge;
        shore + up * fort.map_or(open, |i| forts[i] * (1.0 - lv) + open * lv)
    };
    let (mut h, mut shores) = (vec![-0.66f32; nw * (mz + 1)], vec![0f32; nw * (mz + 1)]);
    for j in 0..=mz { for i in 0..=mx {
        let (x, z, k) = (g.x0 + i as f64 * step, g.z0 + j as f64 * step, j * nw + i);
        shores[k] = g.at(sea, x, z) as f32;
        if shores[k] as f64 <= -2.2 { continue; }
        // towards the map's rim the land around sinks under the sea's sheet, which paints the world beyond (gfx/water.js)
        let (y, rim) = (rise(x, z, shores[k] as f64), (x - g.x0).min(z - g.z0).min(ex - x).min(ez - z));
        h[k] = (if rim < 8.0 { y.min(-0.12 + (y.max(0.0) + 0.12) * smooth(3.5, 8.0, rim)) } else { y }) as f32;
    } }
    // a bay finer than the mesh: the corners of every square that holds water stay below it, so that no land stands in its sea
    if let Some(q) = real {
        let square = |i: usize, all: usize, texels: usize, most: usize| (((i as f64 + 0.5) / all as f64 * texels as f64 / r / step) as usize).min(most - 1);
        let across: Vec<usize> = (0..q.nw).map(|i| square(i, q.nw, g.fw, mx)).collect();
        for j in 0..q.nh {
            let row = square(j, q.nh, g.fh, mz) * nw;
            for (i, &c) in q.coast[j * q.nw..][..q.nw].iter().enumerate() { if c < 128 { let o = row + across[i]; for o in [o, o + 1, o + nw, o + nw + 1] { if h[o] as f64 > -0.03 { h[o] = -0.03; } } } }
        }
    }
    (h, shores)
}
