//! How the nets learn (never on the site itself: src/bin/train.rs and src/bin/cup.rs). Policy gradient with a judge:
//!
//!   tables drawn by chance (every map, deal and start position, two to seven seats, sides, every bonus rule)
//!     ─▶ the learner plays with chance: what scores more is chosen more often (mind.rs `choose`), every decision is noted
//!     ─▶ the judge, a net of its own, says before each decision how likely the seat wins; what came after, and who won at
//!        last, says whether a decision was better or worse than expected (generalised advantage)
//!     ─▶ what was better is made likelier, what was worse less likely, in small clipped steps (PPO, Adam)
//!   A game without an end is lost by everybody: so they learn to finish.
//!   From a teacher (clone): his choices are simply made likely.
//!
//! === layers backwards === a batch === steps === tables ===
use crate::mind::{Notes, ATTACK, MORE, SEE_ATTACK, SEE_PLACE, SEE_STATE};
use crate::net::{Deep, Mlp, Net, Rule};
use crate::{play::Session, Game, Map, Rng, NONE};

// === layers backwards ===
/// the values of every neuron, layer after layer, the inputs first
fn run_kept(m: &Mlp, x: &[f32], all: &mut Vec<f32>) -> f32 {
    all.clear(); all.extend_from_slice(x);
    let (mut at, mut from) = (0, 0);
    for (l, s) in m.size.windows(2).enumerate() {
        let to = all.len();
        all.resize(to + s[1], 0.0);
        let (a, b) = all.split_at_mut(to);
        Mlp::layer(&m.w[at..], &a[from..], b);
        if l + 2 < m.size.len() { for v in b.iter_mut() { *v /= 1.0 + v.abs(); } }
        at += (s[0] + 1) * s[1]; from = to;
    }
    all[from]
}
/// adds to `g` how the answer moves with every weight, times `dy`
fn back(m: &Mlp, all: &[f32], dy: f32, g: &mut [f32]) {
    let mut delta = [0f32; crate::net::WIDE]; delta[0] = dy;
    let (mut at, mut end) = (m.w.len(), all.len() - 1);
    for (l, s) in m.size.windows(2).enumerate().rev() {
        at -= (s[0] + 1) * s[1];
        let a = &all[end - s[0]..end];
        end -= s[0];
        let d: &[f32] = &delta[..s[1]];
        let mut prev = [0f32; crate::net::WIDE];
        for i in 0..s[0] {
            let r = at + i * s[1]..at + (i + 1) * s[1];
            if a[i] != 0.0 { for (g, d) in g[r.clone()].iter_mut().zip(d) { *g += a[i] * d; } }
            if l > 0 { let k = 1.0 - a[i].abs(); prev[i] = m.w[r].iter().zip(d).map(|(w, d)| w * d).sum::<f32>() * k * k; }
        }
        for (g, d) in g[at + s[0] * s[1]..].iter_mut().zip(d) { *g += d; }
        delta = prev;
    }
}

#[derive(Clone)]
pub struct Adam { m: Vec<f32>, v: Vec<f32>, t: i32 }
impl Adam {
    fn new(n: usize) -> Adam { Adam { m: vec![0.0; n], v: vec![0.0; n], t: 0 } }
    fn step(&mut self, w: &mut [f32], g: &[f32], rate: f32) {
        self.t += 1;
        let (a, b) = (1.0 - 0.9f32.powi(self.t), 1.0 - 0.999f32.powi(self.t));
        let long = g.iter().map(|x| x * x).sum::<f32>().sqrt();
        let cut = if long > 0.5 { 0.5 / long } else { 1.0 };
        for i in 0..w.len() {
            let g = g[i] * cut;
            self.m[i] = 0.9 * self.m[i] + 0.1 * g; self.v[i] = 0.999 * self.v[i] + 0.001 * g * g;
            w[i] -= rate * (self.m[i] / a) / ((self.v[i] / b).sqrt() + 1e-6);
        }
    }
}

// === a batch ===
/// what some games brought: the decisions noted, and for each how much better than expected it went and what became of it
#[derive(Default)]
pub struct Batch { pub notes: Notes, pub gain: Vec<f32>, pub end: Vec<f32>, pub games: u64,
    /// from the teacher that thinks ahead (foresee.rs), nothing else: how often each option is to be taken
    pub soft: Option<Soft> }
/// per decision where its shares begin, to stop the last
#[derive(Default)]
pub struct Soft { pub first: Vec<usize>, pub want: Vec<f32> }

impl Batch {
    /// a game's notes join, judged. `won`: the seat's side won
    pub fn add(&mut self, n: Notes, judge: &Mlp, won: impl Fn(u8) -> bool) {
        let (count, dx, dy) = (n.list.len(), self.notes.x.len(), self.notes.y.len());
        let value: Vec<f32> = n.state.chunks_exact(SEE_STATE).map(|x| sigmoid(judge.run(x))).collect();
        let (mut gain, mut end) = (vec![0f32; count], vec![0f32; count]);
        for seat in 0..8u8 {
            let mut next: Option<(f32, f32, u32)> = None;                       // the value, the gain and the turn of the decision after this one
            let result = won(seat) as u8 as f32;
            for i in (0..count).rev().filter(|&i| n.list[i].seat == seat) {
                let g = match next {
                    None => result - value[i],
                    Some((v, g, turn)) => { let late = if turn != n.list[i].turn { 0.997 } else { 1.0 }; late * v - value[i] + late * 0.985 * g }
                };
                gain[i] = g; end[i] = (value[i] + g).clamp(0.0, 1.0);
                next = Some((value[i], g, n.list[i].turn));
            }
        }
        self.notes.list.extend(n.list.into_iter().map(|mut t| { t.at += dx; t.first += dy; t }));
        self.notes.x.extend(n.x); self.notes.y.extend(n.y); self.notes.state.extend(n.state);
        self.gain.extend(gain); self.end.extend(end); self.games += 1;
    }
    pub fn join(&mut self, b: Batch) {
        let (dx, dy) = (self.notes.x.len(), self.notes.y.len());
        self.notes.list.extend(b.notes.list.into_iter().map(|mut t| { t.at += dx; t.first += dy; t }));
        self.notes.x.extend(b.notes.x); self.notes.y.extend(b.notes.y); self.notes.state.extend(b.notes.state);
        self.gain.extend(b.gain); self.end.extend(b.end); self.games += b.games;
    }
    pub fn len(&self) -> usize { self.notes.list.len() }
}
fn sigmoid(x: f32) -> f32 { 1.0 / (1.0 + (-x).exp()) }

// === steps ===
/// a net that learns: its weights, its judge, how both moved so far
#[derive(Clone)]
pub struct Pupil { pub net: Net2, pub judge: Mlp, adam: [Adam; 3], pub steps: u64 }
pub type Net2 = Deep;

/// the measure of a pass: the judge's mean error (the teacher's lessons: the root of how far the shares are from his), the choices' entropy, how often the net's favourite is the one taken
#[derive(Default, Clone, Copy, Debug)]
pub struct Told { pub n: f32, pub judge: f32, pub entropy: f32, pub same: f32 }

impl Pupil {
    pub fn new(net: Deep, judge: Option<Mlp>, rng: &mut Rng) -> Pupil {
        let judge = judge.filter(|j| j.size[0] == SEE_STATE).unwrap_or_else(|| Mlp::random(&[SEE_STATE, 48, 24, 1], rng));
        let adam = [Adam::new(net.attack.w.len()), Adam::new(net.place.w.len()), Adam::new(judge.w.len())];
        Pupil { net, judge, adam, steps: 0 }
    }
    /// the same net with ears for all there is to see: what is new counts nothing yet
    pub fn widen(&mut self) {
        for (m, sees) in [(&mut self.net.attack, SEE_ATTACK), (&mut self.net.place, SEE_PLACE)] {
            let (had, next) = (m.size[0], m.size[1]);
            if had >= sees { continue; }
            m.w.splice(had * next..had * next, std::iter::repeat(0.0).take((sees - had) * next));
            m.size[0] = sees;
        }
        self.adam[0] = Adam::new(self.net.attack.w.len()); self.adam[1] = Adam::new(self.net.place.w.len());
    }
    pub fn fresh(attack: &[usize], place: &[usize], rng: &mut Rng) -> Pupil {
        let whole = |first: usize, inner: &[usize]| { let mut s = vec![first]; s.extend(inner); s.push(1); s };
        let net = Deep { attack: Mlp::random(&whole(SEE_ATTACK, attack), rng), place: Mlp::random(&whole(SEE_PLACE, place), rng), rule: Rule { bold: 50, firm: 50, ..Rule::default() } };
        Pupil::new(net, None, rng)
    }

    /// one pass over the batch in steps of `size` decisions. `teach`: the choices are a teacher's
    pub fn learn(&mut self, b: &Batch, size: usize, rate: f32, spread: f32, teach: bool, threads: usize, rng: &mut Rng) -> Told {
        let mut order: Vec<u32> = (0..b.len() as u32).collect();
        for i in (1..order.len()).rev() { let j = rng.below(i as u32 + 1) as usize; order.swap(i, j); }
        self.steps_over(b, &order, size, rate, spread, teach, threads)
    }
    /// `steps` steps of a teacher's lessons, drawn by chance
    pub fn part(&mut self, b: &Batch, size: usize, steps: usize, rate: f32, threads: usize, rng: &mut Rng) -> Told {
        let order: Vec<u32> = (0..size * steps).map(|_| rng.below(b.len() as u32)).collect();
        self.steps_over(b, &order, size, rate, 0.0, true, threads)
    }
    fn steps_over(&mut self, b: &Batch, order: &[u32], size: usize, rate: f32, spread: f32, teach: bool, threads: usize) -> Told {
        let mean = b.gain.iter().sum::<f32>() / b.len().max(1) as f32;
        let scale = (b.gain.iter().map(|g| (g - mean) * (g - mean)).sum::<f32>() / b.len().max(1) as f32).sqrt() + 1e-4;
        let mut told = Told::default();
        for step in order.chunks(size) {
            if step.len() < size / 2 && told.n > 0.0 { break; }
            let me = &*self;
            let work = |part: &[u32]| me.slope(b, part, mean, scale, spread, teach);
            let parts: Vec<([Vec<f32>; 3], Told)> = if threads < 2 { vec![work(step)] } else {
                std::thread::scope(|s| { let h: Vec<_> = step.chunks(step.len().div_ceil(threads)).map(|p| s.spawn(move || work(p))).collect(); h.into_iter().map(|h| h.join().unwrap()).collect() })
            };
            let mut all: Option<[Vec<f32>; 3]> = None;
            for (g, t) in parts {
                told.n += t.n; told.judge += t.judge; told.entropy += t.entropy; told.same += t.same;
                match all.as_mut() { None => all = Some(g), Some(a) => for (a, g) in a.iter_mut().zip(g) { for (a, g) in a.iter_mut().zip(g) { *a += g; } } }
            }
            let mut g = all.unwrap();
            for g in g.iter_mut() { for x in g.iter_mut() { *x /= step.len() as f32; } }
            self.adam[0].step(&mut self.net.attack.w, &g[0], rate);
            self.adam[1].step(&mut self.net.place.w, &g[1], rate);
            if b.soft.is_none() { self.adam[2].step(&mut self.judge.w, &g[2], rate * 1.5); }
            self.steps += 1;
        }
        let n = told.n.max(1.0);
        Told { n, judge: (told.judge / n).sqrt(), entropy: told.entropy / n, same: told.same / n }
    }

    fn slope(&self, b: &Batch, part: &[u32], mean: f32, scale: f32, spread: f32, teach: bool) -> ([Vec<f32>; 3], Told) {
        let mut g = [vec![0f32; self.net.attack.w.len()], vec![0f32; self.net.place.w.len()], vec![0f32; self.judge.w.len()]];
        let (mut told, mut y, mut p, mut kept, mut all) = (Told::default(), vec![], vec![], vec![], vec![]);
        for &i in part {
            let (i, t) = (i as usize, &b.notes.list[i as usize]);
            let attack = t.kind == ATTACK || t.kind == MORE;
            let net = if attack { &self.net.attack } else { &self.net.place };
            let (k, own) = (t.sees, net.size[0]);                             // a pupil may hear less than his teacher
            y.clear();
            if kept.len() < t.n { kept.resize(t.n, vec![]); }
            for o in 0..t.n { y.push(run_kept(net, &b.notes.x[t.at + o * k..t.at + o * k + own], &mut kept[o])); }
            if attack { y.push(0.0); }                                         // to stop
            let top = y.iter().copied().fold(f32::NEG_INFINITY, f32::max);
            let sum: f32 = y.iter().map(|v| (v - top).exp()).sum();
            p.clear(); p.extend(y.iter().map(|v| (v - top).exp() / sum));
            let pick = if t.pick < 0 { y.len() - 1 } else { t.pick as usize };
            let entropy = -p.iter().map(|&q: &f32| if q > 1e-9 { q * q.ln() } else { 0.0 }).sum::<f32>();
            told.n += 1.0; told.entropy += entropy; told.same += (y[pick] >= top) as u8 as f32;
            let (push, loose) = if b.soft.is_some() { (0.0, 0.0) } else if teach { (if t.kind == MORE { 0.3 } else { 1.0 }, 0.0) } else {
                let gain = ((b.gain[i] - mean) / scale).clamp(-4.0, 4.0);
                let ratio = (p[pick].max(1e-9).ln() - t.logp).exp();
                (if (gain > 0.0 && ratio > 1.2) || (gain < 0.0 && ratio < 0.8) { 0.0 } else { gain * ratio.min(3.0) }, spread)
            };
            let which = if attack { 0 } else { 1 };
            let soft = b.soft.as_ref().map(|s| &s.want[s.first[i]..][..y.len()]);
            for o in 0..t.n {
                let mut d = match soft { Some(w) => p[o] - w[o], None => -push * ((o == pick) as u8 as f32 - p[o]) };
                if loose > 0.0 && p[o] > 1e-9 { d += loose * p[o] * (p[o].ln() + entropy); }
                d += 0.0005 * y[o];                                            // scores stay within bounds
                if d.abs() > 1e-7 { back(net, &kept[o], d, &mut g[which]); }
            }
            if let Some(w) = soft { told.judge += w.iter().zip(&p).map(|(&w, &p)| if w > 1e-9 { w * (w / p.max(1e-9)).ln() } else { 0.0 }).sum::<f32>(); continue; }
            let v = sigmoid(run_kept(&self.judge, &b.notes.state[i * SEE_STATE..(i + 1) * SEE_STATE], &mut all));
            let off = v - b.end[i];
            told.judge += off * off;
            back(&self.judge, &all, off, &mut g[2]);
        }
        (g, told)
    }
}

// === tables ===
/// the maps to play on (tools/cup.sh writes the folder): <id>.txt, <id>.garrison: the sides that do not play, <id>.allies: each side's alliance, 0 for none; <id>~<n>.txt: several that
/// count as one, <id> (the worlds drawn by chance); kin: the maps of each name
pub struct Field { pub names: Vec<String>, pub maps: Vec<Map>, pub idle: Vec<Vec<usize>>, pub allies: Vec<Vec<u8>>, pub wars: Vec<usize>, pub kin: Vec<Vec<usize>> }
impl Field {
    /// the k-th map, name after name; those of one name take turns
    pub fn at(&self, k: usize) -> usize { let own = &self.kin[k % self.kin.len()]; own[k / self.kin.len() % own.len()] }
    fn any(&self, rng: &mut Rng) -> usize { let own = &self.kin[rng.below(self.kin.len() as u32) as usize]; if own.len() > 1 { own[rng.below(own.len() as u32) as usize] } else { own[0] } }
    pub fn load(folder: &str) -> Field {
        let mut files: Vec<std::path::PathBuf> = std::fs::read_dir(folder).expect("the maps' folder").map(|f| f.unwrap().path()).filter(|f| f.extension().map_or(false, |e| e == "txt")).collect();
        files.sort();
        let maps: Vec<Map> = files.iter().map(|f| Map::parse(&std::fs::read_to_string(f).unwrap()).unwrap_or_else(|e| panic!("{}: {:?}", f.display(), e))).collect();
        let names: Vec<String> = files.iter().map(|f| f.file_stem().unwrap().to_str().unwrap().split('~').next().unwrap().to_string()).collect();
        let mut kin: Vec<Vec<usize>> = Vec::new();
        for m in 0..names.len() { match kin.iter_mut().find(|o| names[o[0]] == names[m]) { Some(o) => o.push(m), None => kin.push(vec![m]) } }
        Field {
            names, kin,
            idle: files.iter().map(|f| std::fs::read_to_string(f.with_extension("garrison")).unwrap_or_default().split_whitespace().map(|x| x.parse().unwrap()).collect()).collect(),
            allies: files.iter().map(|f| std::fs::read_to_string(f.with_extension("allies")).unwrap_or_default().split_whitespace().map(|x| x.parse().unwrap()).collect()).collect(),
            wars: (0..maps.len()).filter(|&m| !maps[m].sides.is_empty()).collect(), maps,
        }
    }
}

/// every way to divide two to six players into teams, some alone among them, so that at least two sides and one team are there
const SHAPES: [&[u8]; 18] = [&[2, 1], &[2, 1, 1], &[2, 2], &[3, 1], &[2, 1, 1, 1], &[2, 2, 1], &[3, 1, 1], &[3, 2], &[4, 1], &[2, 1, 1, 1, 1], &[2, 2, 1, 1], &[2, 2, 2], &[3, 1, 1, 1], &[3, 2, 1], &[3, 3], &[4, 1, 1], &[4, 2], &[5, 1]];

/// a table: the kinds the cup counts, or a war from its start position
#[derive(Clone)]
pub struct Table { pub map: usize, pub war: bool, pub kind: &'static str, pub team: Vec<u8>, pub plays: Vec<bool>, pub growth: u32, pub series: u32, pub levy: u32, pub seed: u64 }
pub const KINDS: [(&str, &[u8]); 10] = [("duel", &[0, 1]), ("3", &[0, 1, 2]), ("4", &[0, 1, 2, 3]), ("6", &[0, 1, 2, 3, 4, 5]), ("2v2", &[0, 0, 1, 1]), ("3v3", &[0, 0, 0, 1, 1, 1]), ("1v2", &[0, 1, 1]), ("1v3", &[0, 1, 1, 1]), ("duel", &[0, 1]), ("4", &[0, 1, 2, 3])];

pub fn mixed<T>(rng: &mut Rng, v: &mut [T]) { for i in (1..v.len()).rev() { let j = rng.below(i as u32 + 1) as usize; v.swap(i, j); } }

impl Table {
    /// the rules: two in five as a new table has them, else anything a table may choose
    fn rules(rng: &mut Rng) -> (u32, u32, u32) { if rng.below(5) < 2 { (102, 1, 0) } else { ([0, 3, 5, 10, 20, 101, 102, 103][rng.below(8) as usize], [1, 2, 3, 4, 103, 110, 120][rng.below(7) as usize], [0, 0, 0, 101, 102, 103][rng.below(6) as usize]) } }
    pub fn deal(f: &Field, kind: usize, rng: &mut Rng) -> Table {
        let (kind, team) = KINDS[kind];
        let mut team = team.to_vec(); mixed(rng, &mut team);
        let (growth, series, levy) = Table::rules(rng);
        Table { map: f.any(rng), war: false, kind, plays: vec![true; team.len()], team, growth, series, levy, seed: rng.next() }
    }
    pub fn war(f: &Field, rng: &mut Rng) -> Table {
        let map = f.wars[rng.below(f.wars.len() as u32) as usize];
        let n = f.maps[map].sides.len();
        let (growth, series, levy) = Table::rules(rng);
        Table { map, war: true, kind: "war", team: (0..n as u8).collect(), plays: (0..n).map(|i| !f.idle[map].contains(&i)).collect(), growth, series, levy, seed: rng.next() }
    }
    pub fn any(f: &Field, rng: &mut Rng) -> Table { if !f.wars.is_empty() && rng.below(4) == 0 { Table::war(f, rng) } else { let k = rng.below(KINDS.len() as u32) as usize; Table::deal(f, k, rng) } }
    /// how many games it takes to have played everything (`walk`): with teams, and everybody for himself
    pub fn combinations(f: &Field) -> [usize; 2] {
        let wars = f.kin.iter().filter(|k| !f.maps[k[0]].sides.is_empty()).count();
        [f.kin.len() * SHAPES.len() * 64 + wars * 2 * 64, f.kin.len() * 5 * 64 + wars * 64]
    }
    /// for learning: everything a table can choose against everything else, nothing left out. Game after game (`i`) every map, dealt or as
    /// the war began, with every number of players and every way to divide them into teams (a war also with its own alliances), every
    /// growth and every row of cards; games with teams and games of everybody for himself take turns. The order is mixed, so that maps and
    /// rules alternate; who sits where, who begins, the dice and which world of chance are drawn. How the armies for lands grow (`levy`) meets
    /// every growth, every row of cards, every map and every division in one pass, and every combination of them in eight
    pub fn walk(f: &Field, i: u64, rng: &mut Rng) -> Table {
        const GROWS: [u32; 8] = [0, 3, 5, 10, 20, 101, 102, 103];
        const CARDS: [u32; 8] = [1, 2, 3, 4, crate::NO_CARDS, 103, 110, 120];
        let teams = i % 2 == 0;
        let all = Table::combinations(f)[!teams as usize];
        let gcd = |mut a: usize, mut b: usize| { while b > 0 { (a, b) = (b, a % b); } a };
        let mut step = (all as f64 * 0.618) as usize | 1; while gcd(step, all) != 1 { step += 2; }
        let mut k = ((i / 2) % all as u64) as usize * step % all;
        let (growth, series) = (GROWS[k % 8], CARDS[k / 8 % 8]);
        let levy = GROWS[(k % 8 + k / 8 % 8 * 3 + k / 64 + (i / 2) as usize / all) % 8]; k /= 64;
        let seed = rng.next();
        let shapes = if teams { SHAPES.len() } else { 5 };
        if k < f.kin.len() * shapes {
            let own = &f.kin[k / shapes]; let map = own[rng.below(own.len() as u32) as usize];
            let shape: Vec<u8> = if teams { SHAPES[k % shapes].to_vec() } else { vec![1; k % shapes + 2] };
            let mut team: Vec<u8> = shape.iter().enumerate().flat_map(|(t, &n)| vec![t as u8; n as usize]).collect(); mixed(rng, &mut team);
            return Table { map, war: false, kind: if teams { "teams" } else { "alone" }, plays: vec![true; team.len()], team, growth, series, levy, seed };
        }
        k -= f.kin.len() * shapes;
        let wars: Vec<&Vec<usize>> = f.kin.iter().filter(|k| !f.maps[k[0]].sides.is_empty()).collect();
        let map = wars[k % wars.len()][0];
        let n = f.maps[map].sides.len();
        let plays: Vec<bool> = (0..n).map(|i| !f.idle[map].contains(&i)).collect();
        // its own alliances (a map without any: like the next); or teams drawn for its powers
        let mut said: Vec<u8> = f.allies[map].clone(); said.resize(n, 0);
        if k / wars.len() == 1 || said.iter().all(|&a| a == 0) {
            loop {
                for s in 0..n { said[s] = if plays[s] { rng.below(4) as u8 } else { 0 }; }
                let pair = (1..4).any(|t| said.iter().filter(|&&a| a == t).count() > 1);
                let sides = (1..4).filter(|t| said.contains(t)).count() + (0..n).filter(|&s| plays[s] && said[s] == 0).count();
                if pair && sides > 1 { break; }
            }
        }
        let team = (0..n).map(|s| if !teams || said[s] == 0 { s as u8 } else { said.iter().position(|&a| a == said[s]).unwrap() as u8 }).collect();
        Table { map, war: true, kind: "war", team, plays, growth, series, levy, seed }
    }
    /// the game, nobody seated yet
    pub fn open<'a>(&self, f: &'a Field) -> Game<'a> {
        let map = &f.maps[self.map];
        let mut g = if self.war {
            let idle = self.plays.iter().map(|p| !p).collect();
            let n = self.plays.len();
            let mut g = Session::placed(map, self.seed, vec![false; n], vec![None; n], idle, true).expect("a start position").game;
            for (t, &said) in g.team.iter_mut().zip(&self.team) { *t = said; }
            g
        } else { let n = self.team.len(); let mut g = Session::dealt(map, self.seed, vec![false; n], vec![None; n], true, true).game; g.team = self.team.clone(); g };
        g.log = None; g.growth = self.growth; g.levy = self.levy; g.series = self.series; g.rounds = true; g.relief = true; g.spoils = std::env::var_os("OLD_RULES").is_none(); g.bond = g.spoils;
        g
    }
}

/// to the end, or until `rounds` rounds are over (then nobody has won) -> the winner's seat
pub fn finish(g: &mut Game, rounds: u32) -> Option<u8> { play(g, rounds, &mut Pace::default()) }
/// how a seat plays, per seat: [its turns, the lands it took in them, its turns without any attack]
pub type Pace = [[u64; 3]; 9];
/// the same, watched
pub fn play(g: &mut Game, rounds: u32, pace: &mut Pace) -> Option<u8> {
    let most = rounds * g.players as u32;
    while g.winner == NONE && g.turns < most {
        let (p, before, rolls) = (g.cur, g.owner.clone(), g.rolls);
        g.step();
        let taken = before.iter().zip(&g.owner).filter(|(&a, &b)| a != b && b as usize == p).count();
        pace[p][0] += 1; pace[p][1] += taken as u64; pace[p][2] += (g.rolls == rolls) as u64;
    }
    if g.winner == NONE || g.turns >= g.max_turns { None } else { Some(g.winner) }
}

/// one game at a table: the seats in `learns` are the pupil's and noted, the others as `seat` fills them
pub fn lesson<'a>(g: &mut Game<'a>, pupil: &'a Net, judge: &Mlp, learns: u32, chance: u64, into: &mut Batch, pace: &mut Pace) -> Option<u8> {
    for s in 0..g.players { if learns >> s & 1 == 1 { g.nets[s] = Some(pupil); } }
    g.notes = Some(Box::new(Notes { seats: learns, explore: Some(chance), judge: true, ..Notes::default() }));
    let won = play(g, 150, pace);
    let notes = *g.notes.take().unwrap();
    let team = g.team.clone();
    into.add(notes, judge, |s| won.is_some_and(|w| team.get(s as usize) == Some(&team[w as usize])));
    won
}

/// the plain player's wins against three of these, 0 to 1: what a beginner may expect (src/bin/gentle.rs), over every map
pub fn gentle(f: &Field, net: &Net, games: u64, seed: u64) -> f64 {
    let wins = (0..games).filter(|&k| {
        let mut g = Table { map: f.at((k / 4) as usize), war: false, kind: "4", team: vec![0, 1, 2, 3], plays: vec![true; 4], growth: 102, series: 1, levy: 0, seed: seed + k / 4 }.open(f);
        let plain = (k % 4) as usize;
        for s in 0..4 { if s != plain { g.nets[s] = Some(net); } }
        finish(&mut g, 400) == Some(plain as u8)
    }).count();
    wins as f64 / games as f64
}

#[cfg(test)]
mod tests {
    use super::*;
    /// the slope computed backwards is the slope
    #[test]
    fn backwards_is_the_slope() {
        let mut rng = Rng(4);
        let m = Mlp::random(&[5, 7, 4, 1], &mut rng);
        let x = [0.3, -0.8, 0.0, 1.0, 0.4];
        let (mut all, mut g) = (vec![], vec![0f32; m.w.len()]);
        let y = run_kept(&m, &x, &mut all);
        assert_eq!(y.to_bits(), m.run(&x).to_bits());
        back(&m, &all, 1.0, &mut g);
        for i in 0..m.w.len() {
            let (mut a, mut b) = (m.clone(), m.clone());
            a.w[i] += 0.01; b.w[i] -= 0.01;
            let want = (a.run(&x) - b.run(&x)) / 0.02;
            assert!((want - g[i]).abs() < 2e-3, "weight {}: {} {}", i, want, g[i]);
        }
    }
    /// nothing a table can choose is left out: as many games as there are combinations, and no two are alike
    #[test]
    fn the_walk_leaves_nothing_out() {
        let map = Map::parse(include_str!("../data/worldmap.txt")).unwrap();
        let f = Field { names: vec!["welt".into()], kin: vec![vec![0]], idle: vec![vec![]], allies: vec![vec![]], wars: vec![], maps: vec![map] };
        let (mut rng, all) = (Rng(1), Table::combinations(&f));
        for teams in [0, 1] {
            let seen: std::collections::HashSet<_> = (0..all[teams] as u64).map(|i| { let t = Table::walk(&f, i * 2 + teams as u64, &mut rng); let mut n = [0; 6]; for &x in &t.team { n[x as usize] += 1; } n.sort(); (n, t.growth, t.series) }).collect();
            assert_eq!(seen.len(), all[teams]);
        }
    }
}
