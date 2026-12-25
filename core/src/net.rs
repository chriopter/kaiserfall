//! A small neural player: two tiny networks that replace the computer player's two scoring rules.
//!
//!   attack net: 16 inputs ─▶ 12 tanh ─▶ 1    one score per possible attack; the best one above 0 is rolled,
//!                                            and rolled again while its score stays above 0
//!   place net:   8 inputs ─▶  8 tanh ─▶ 1    one score per front territory; the two best get the new armies
//!
//! All weights are one flat vector (PARAMS long): format 1, every net before 2026-12-17.
//! Format 2 (`Deep`): the same two questions, nets of any size with more to see (src/mind.rs), and the rule that chooses.
use crate::Rng;

pub const A_IN: usize = 16;
pub const A_H: usize = 12;
pub const P_IN: usize = 8;
pub const P_H: usize = 8;
const A_LEN: usize = A_IN * A_H + A_H + A_H + 1;
const P_LEN: usize = P_IN * P_H + P_H + P_H + 1;
pub const PARAMS: usize = A_LEN + P_LEN;

pub struct Net {
    pub w: Vec<f32>,
    /// format 2; `w` is empty then
    pub deep: Option<Deep>,
}

/// layers of neurons, each x / (1 + |x|), the last one a plain sum. Weights by layer: [from][to], then the biases [to].
/// Whole sums and one division: the same bits everywhere, without any library
#[derive(Clone)]
pub struct Mlp { pub size: Vec<usize>, pub w: Vec<f32> }
/// the widest layer there may be
pub const WIDE: usize = 128;

impl Mlp {
    pub fn count(size: &[usize]) -> usize { size.windows(2).map(|s| (s[0] + 1) * s[1]).sum() }
    pub fn random(size: &[usize], rng: &mut Rng) -> Mlp {
        let mut w = vec![];
        for (l, s) in size.windows(2).enumerate() {
            let scale = if l + 2 == size.len() { 0.1 } else { 1.0 } / (s[0] as f32).sqrt();
            for _ in 0..s[0] * s[1] { w.push(gauss(rng) * scale); }
            for _ in 0..s[1] { w.push(0.0); }
        }
        Mlp { size: size.to_vec(), w }
    }
    /// one layer: sums of `to`, in the order of `from`, so each neuron's sum is the same one whatever adds it up
    #[inline]
    pub fn layer(w: &[f32], x: &[f32], out: &mut [f32]) {
        let n = out.len();
        out.copy_from_slice(&w[x.len() * n..(x.len() + 1) * n]);
        for (i, &v) in x.iter().enumerate() {
            if v == 0.0 { continue; }
            for (o, &k) in out.iter_mut().zip(&w[i * n..(i + 1) * n]) { *o += k * v; }
        }
    }
    pub fn run(&self, x: &[f32]) -> f32 {
        let (mut a, mut b) = ([0f32; WIDE], [0f32; WIDE]);
        a[..x.len()].copy_from_slice(x);
        let mut at = 0;
        for (l, s) in self.size.windows(2).enumerate() {
            Mlp::layer(&self.w[at..], &a[..s[0]], &mut b[..s[1]]);
            at += (s[0] + 1) * s[1];
            if l + 2 < self.size.len() { for v in b[..s[1]].iter_mut() { *v /= 1.0 + v.abs(); } }
            std::mem::swap(&mut a, &mut b);
        }
        a[0]
    }
}

/// how a player chooses (mind.rs `choose`, `deep_turn`): in `miss` of a thousand decisions he does not take the best; then he is
/// `bold` in a hundred times for an attack, else he waits, and `firm` in a hundred times he goes on with a fight, else he gives
/// it up. In `idle` of a thousand turns he does not attack at all, after a conquest he is content in `quit` of a thousand times,
/// and in the first round after `first` of them always (0: no such limit). All 0: always the best. From the twelfth round on all
/// restraint wears off, after forty there is none: every game ends
///
/// His character, in nets since 2026-12-20 (all 0 before, and nothing changes): `shy` tenths, he begins no attack with fewer than
/// so many armies for ten of the land's; `wreck`, `wall` thousandths added to the score of an attack that breaks an enemy's whole
/// continent, of armies put on a land of a continent he holds whole; `rush` 1: after a conquest all march in. Restraint wears off as above
///
/// `reap` tenths, in nets since 2026-12-23: one land is missing to a whole continent and he has so many armies for ten of the land's, and one
/// more: he takes it, however content, tired or mistaken he is otherwise (not in the first round)
#[derive(Clone, Copy, Default, PartialEq, Debug)]
pub struct Rule { pub miss: u32, pub bold: u32, pub firm: u32, pub quit: u32, pub idle: u32, pub first: u32, pub shy: u32, pub wreck: u32, pub wall: u32, pub rush: u32, pub reap: u32 }
impl Rule {
    /// he has a character beyond his misses
    pub fn manner(&self) -> bool { self.shy + self.wreck + self.wall + self.rush > 0 }
    /// so many armies in `a` are enough to complete a continent with the land where `d` stand
    pub fn reaps(&self, a: u32, d: u32) -> bool { self.reap > 0 && a > 1 && (a as u64 - 1) * 10 >= self.reap as u64 * d as u64 + 10 }
}

/// a player of format 2: whom to attack, where armies belong, and how he chooses
#[derive(Clone)]
pub struct Deep { pub attack: Mlp, pub place: Mlp, pub rule: Rule }

/// weights laid out as: hidden weights [n_h][n_in], hidden biases, output weights, output bias
fn mlp(w: &[f32], x: &[f32], n_in: usize, n_h: usize) -> f32 {
    let (b1, w2) = (n_in * n_h, n_in * n_h + n_h);
    let mut out = w[w2 + n_h];
    for h in 0..n_h {
        let mut s = w[b1 + h];
        let row = &w[h * n_in..(h + 1) * n_in];
        for i in 0..n_in { s += row[i] * x[i]; }
        out += w[w2 + h] * tanh(s);
    }
    out
}

/// a standard normal number from two uniform ones (Box-Muller)
pub fn gauss(rng: &mut Rng) -> f32 {
    let u1 = ((rng.next() >> 40) as f32 + 1.0) / 16_777_217.0;
    let u2 = (rng.next() >> 40) as f32 / 16_777_216.0;
    (-2.0 * u1.ln()).sqrt() * (2.0 * std::f32::consts::PI * u2).cos()
}

impl Net {
    pub fn new(w: Vec<f32>) -> Net {
        assert_eq!(w.len(), PARAMS, "a net has {} weights", PARAMS);
        Net { w, deep: None }
    }

    pub fn random(rng: &mut Rng, scale: f32) -> Net {
        Net { w: (0..PARAMS).map(|_| gauss(rng) * scale).collect(), deep: None }
    }

    pub fn attack(&self, x: &[f32; A_IN]) -> f32 { mlp(&self.w[..A_LEN], x, A_IN, A_H) }

    pub fn place(&self, x: &[f32; P_IN]) -> f32 { mlp(&self.w[A_LEN..], x, P_IN, P_H) }

    pub fn deep(deep: Deep) -> Net { Net { w: vec![], deep: Some(deep) } }

    /// a text file: a header line, then one weight per line. Format 2: `bollwerk-net 2 <sizes of the attack net, 48-96-32-1>
    /// <sizes of the place net> <miss> <bold> <firm> <quit> <idle> <first>`, the attack net's weights, then the place net's
    pub fn text(&self) -> String {
        let name = |m: &Mlp| m.size.iter().map(|n| n.to_string()).collect::<Vec<_>>().join("-");
        let (mut s, all) = match &self.deep {
            None => (format!("bollwerk-net 1 {}\n", PARAMS), vec![&self.w]),
            Some(d) => ({
                let r = d.rule;
                let reap = if r.reap > 0 { format!(" {}", r.reap) } else { String::new() };
                let manner = if r.manner() || r.reap > 0 { format!(" {} {} {} {}{}", r.shy, r.wreck, r.wall, r.rush, reap) } else { String::new() };
                format!("bollwerk-net 2 {} {} {} {} {} {} {} {}{}\n", name(&d.attack), name(&d.place), r.miss, r.bold, r.firm, r.quit, r.idle, r.first, manner)
            }, vec![&d.attack.w, &d.place.w]),
        };
        for w in all { for v in w { s.push_str(&format!("{}\n", v)); } }
        s
    }
    pub fn save(&self, path: &std::path::Path) -> std::io::Result<()> {
        let tmp = path.with_extension("tmp");
        std::fs::write(&tmp, self.text())?;
        std::fs::rename(&tmp, path)
    }

    pub fn parse(text: &str) -> Result<Net, String> {
        let mut lines = text.lines();
        let head = lines.next().unwrap_or("").trim();
        let w: Vec<f32> = lines.filter(|l| !l.trim().is_empty()).map(|l| l.trim().parse::<f32>().ok().filter(|v| v.is_finite()).ok_or("a weight is no number".to_string())).collect::<Result<_, _>>()?;
        let Some(deep) = head.strip_prefix("bollwerk-net 2 ") else {
            if head != format!("bollwerk-net 1 {}", PARAMS) { return Err("not a net of this shape".into()); }
            if w.len() != PARAMS { return Err(format!("{} weights, expected {}", w.len(), PARAMS)); }
            return Ok(Net { w, deep: None });
        };
        let v: Vec<&str> = deep.split(' ').collect();
        if !matches!(v.len(), 8 | 12 | 13) { return Err("a net of format 2 names two nets and its rule".into()); }
        let sizes = |t: &str, first: usize| -> Result<Vec<usize>, String> {
            let s: Vec<usize> = t.split('-').map(|x| x.parse().map_err(|_| "bad layers".to_string())).collect::<Result<_, _>>()?;
            if !(2..=6).contains(&s.len()) || s[0] > first || s[s.len() - 1] != 1 || s.iter().any(|n| !(1..=WIDE).contains(n)) { return Err("not the layers of this core".into()); }
            Ok(s)
        };
        let rule = |t: &str, most: u32| t.parse::<u32>().ok().filter(|&n| n <= most).ok_or("bad rule".to_string());
        let more = |i: usize, most: u32| if v.len() > i { rule(v[i], most) } else { Ok(0) };
        let (a, p) = (sizes(v[0], crate::mind::SEE_ATTACK)?, sizes(v[1], crate::mind::SEE_PLACE)?);
        let n = Mlp::count(&a);
        if w.len() != n + Mlp::count(&p) { return Err(format!("{} weights, expected {}", w.len(), n + Mlp::count(&p))); }
        Ok(Net::deep(Deep { attack: Mlp { size: a, w: w[..n].to_vec() }, place: Mlp { size: p, w: w[n..].to_vec() }, rule: Rule { miss: rule(v[2], 1000)?, bold: rule(v[3], 100)?, firm: rule(v[4], 100)?, quit: rule(v[5], 1000)?, idle: rule(v[6], 1000)?, first: rule(v[7], 200)?,
            shy: more(8, 100)?, wreck: more(9, 10000)?, wall: more(10, 10000)?, rush: more(11, 1)?, reap: more(12, 100)? } }))
    }

    pub fn load(path: &std::path::Path) -> Result<Net, String> { Net::parse(&std::fs::read_to_string(path).map_err(|e| e.to_string())?) }
}

/// tanh, to the last bit the browser's: wasm32 takes Rust's own libm, every other target its C library's, and a score that
/// differs in its last bit can choose another attack. So the others compute it here as that libm does (musl's tanhf and
/// expm1f); core/wasm/referee.sh compares all 2^32 inputs with the wasm build
#[cfg(target_arch = "wasm32")]
pub fn tanh(x: f32) -> f32 { x.tanh() }
#[cfg(not(target_arch = "wasm32"))]
pub fn tanh(x: f32) -> f32 {
    let w = x.to_bits() & 0x7fff_ffff;
    let a = f32::from_bits(w);
    let t = if w > 0x3f0c_9f54 {
        if w > 0x4120_0000 { 1.0 + 0.0 / a } else { 1.0 - 2.0 / (expm1(2.0 * a) + 2.0) }
    } else if w > 0x3e82_c578 { let t = expm1(2.0 * a); t / (t + 2.0) }
    else if w >= 0x0080_0000 { let t = expm1(-2.0 * a); -t / (t + 2.0) }
    else { a };
    if x.is_sign_negative() { -t } else { t }
}
/// exp(x) - 1 for tanh: |x| from 2^-126 to 20
#[cfg(not(target_arch = "wasm32"))]
fn expm1(mut x: f32) -> f32 {
    let (ln2_hi, ln2_lo, inv_ln2) = (f32::from_bits(0x3f31_7180), f32::from_bits(0x3717_f7d1), f32::from_bits(0x3fb8_aa3b));
    let (q1, q2) = (-3.333_321_213_7e-2_f32, 1.580_717_042_1e-3_f32);
    let (hx, neg) = (x.to_bits() & 0x7fff_ffff, x.is_sign_negative());
    if hx >= 0x4195_b844 && neg { return -1.0; }
    let (mut k, mut c) = (0i32, 0.0f32);
    if hx > 0x3eb1_7218 {
        let (hi, lo) = if hx < 0x3f85_1592 {
            if neg { k = -1; (x + ln2_hi, -ln2_lo) } else { k = 1; (x - ln2_hi, ln2_lo) }
        } else {
            k = (inv_ln2 * x + if neg { -0.5 } else { 0.5 }) as i32;
            (x - k as f32 * ln2_hi, k as f32 * ln2_lo)
        };
        x = hi - lo;
        c = (hi - x) - lo;
    } else if hx < 0x3300_0000 { return x; }
    let hfx = 0.5 * x;
    let hxs = x * hfx;
    let r1 = 1.0 + hxs * (q1 + hxs * q2);
    let t = 3.0 - r1 * hfx;
    let mut e = hxs * ((r1 - t) / (6.0 - x * t));
    if k == 0 { return x - (x * e - hxs); }
    e = x * (e - c) - c;
    e -= hxs;
    if k == -1 { return 0.5 * (x - e) - 0.5; }
    if k == 1 { return if x < -0.25 { -2.0 * (e - (x + 0.5)) } else { 1.0 + 2.0 * (x - e) }; }
    let two = |k: i32| f32::from_bits(((0x7f + k) as u32) << 23);
    if k < 0 || k > 56 { return (x - e + 1.0) * two(k) - 1.0; }
    if k < 23 { (x - e + (1.0 - two(-k))) * two(k) } else { (x - (e + two(-k)) + 1.0) * two(k) }
}
