//! The teacher that thinks ahead, for learning only (src/bin/train.rs `foresee`, `heed`): in the game nobody does this.
//!
//!   a position, reached by players of every kind ─▶ the strong net plays the turn on a copy, its choices are noted
//!     ─▶ one of them: the same turn again with the same dice up to there, then each of its best few options (and to stop) is
//!        taken, with dice of their own, and everybody plays on for some rounds as the strong net would
//!     ─▶ the judge says how likely the seat then wins. Every option meets the same dice, so what differs is the option
//!   Written down is what EVERY option is worth, twice, each from a half of the tries: so it can be told how much of it is chance.
//!
//! === a given choice === who plays for fun === the lesson === written down ===
use crate::learn::{Batch, Soft};
use crate::mind::{Notes, Thought, ATTACK, PLACE, SEE_STATE};
use crate::net::{Mlp, Net};
use crate::{Game, Rng, NONE};

// === a given choice ===
/// the next choices are these; then, if there is a `last`, that one too, and from it on the dice are those of its seed (mind.rs `choose`)
#[derive(Clone, Default)]
pub struct Force { pub given: Vec<i32>, pub at: usize, pub last: Option<(i32, u64)> }

impl<'a> Game<'a> {
    /// what the player to move cannot see, the others' cards and the pile, might as well lie otherwise
    pub(crate) fn shuffle_unseen(&mut self) {
        let me = self.cur;
        let mut all = std::mem::take(&mut self.deck);
        let many: Vec<usize> = self.hands.iter().map(|h| h.len()).collect();
        for p in 0..self.players { if p != me { all.append(&mut self.hands[p]); } }
        crate::learn::mixed(&mut self.rng, &mut all);
        for p in 0..self.players { if p != me { self.hands[p] = all.split_off(all.len() - many[p]); } }
        self.deck = all;
    }
}

// === who plays for fun ===
/// the built-in player with a person's restraint: the seats (bits); in 100 turns so many without an attack; after a conquest so often
/// content. What people did in the first nights: 1.1 lands a turn, a third of the turns without an attack
#[derive(Clone, Copy)]
pub struct Casual { pub seats: u32, pub idle: u32, pub quit: u32 }
pub const FUN: Casual = Casual { seats: 0, idle: 33, quit: 57 };

// === the lesson ===
pub struct Teacher<'a> { pub net: &'a Net, pub judge: &'a Mlp, pub tries: u64, pub rounds: u32, pub most: usize }

/// a decision and its options: the game when the turn began and the choices until then (the same dice, so it can be played again and seen with
/// other eyes); what is seen of each option (not written down: `see`), the strong net's score, what it is worth by each half of the tries (NAN: not tried);
/// where one may stop, stopping is the last
#[derive(Clone)]
pub struct Lesson { pub game: Vec<u8>, pub given: Vec<i32>, pub kind: u8, pub sees: usize, pub x: Vec<f32>, pub y: Vec<f32>, pub worth: Vec<[f32; 2]> }

fn shares(y: &[f32]) -> Vec<f32> {
    let top = y.iter().copied().fold(f32::NEG_INFINITY, f32::max);
    let sum: f32 = y.iter().map(|v| (v - top).exp()).sum();
    y.iter().map(|v| (v - top).exp() / sum).collect()
}

impl<'a> Teacher<'a> {
    /// the turn to come is thought through: a placement and up to two attacks of it
    pub fn look(&self, g: &Game<'a>, rng: &mut Rng, out: &mut Vec<Lesson>) {
        let me = g.cur;
        let mut c = g.copy();
        c.nets[me] = Some(self.net);
        c.notes = Some(Box::new(Notes { seats: 1 << me, ..Notes::default() }));
        c.step();
        let n = *c.notes.take().unwrap();
        let of = |kind: u8| -> Vec<usize> { (0..n.list.len()).filter(|&i| n.list[i].kind == kind && n.list[i].n + (kind == ATTACK) as usize > 1).collect() };
        let (places, attacks) = (of(PLACE), of(ATTACK));
        let mut asked = vec![];
        if !places.is_empty() { asked.push(places[rng.below(places.len() as u32) as usize]); }
        if !attacks.is_empty() { asked.push(attacks[0]); let k = attacks[rng.below(attacks.len() as u32) as usize]; if k != attacks[0] { asked.push(k); } }
        for k in asked { out.push(self.weigh(g, &n, k, rng.next())); }
    }

    /// the turn played as he thinks best: choice after choice, each weighed before the dice after it are known. Only to prove that he knows better
    pub fn play(&self, g: &mut Game<'a>, rng: &mut Rng) {
        let me = g.cur;
        g.nets[me] = Some(self.net);
        let mut given: Vec<i32> = vec![];
        loop {
            let mut c = g.copy();
            c.notes = Some(Box::new(Notes { seats: 1 << me, ..Notes::default() }));
            c.force = Some(Force { given: given.clone(), ..Force::default() });
            c.step();
            let n = *c.notes.take().unwrap();
            let Some(k) = (given.len()..n.list.len()).find(|&i| n.list[i].kind == ATTACK || n.list[i].kind == PLACE) else { break };
            given.extend(n.list[given.len()..k].iter().map(|t| t.pick));
            let l = self.weigh(g, &n, k, rng.next());
            let v = |i: usize| if l.worth[i][0].is_nan() { -1.0 } else { l.worth[i][0] + l.worth[i][1] };
            let mut best = (0..l.y.len()).fold(l.own(), |b, i| if v(i) > v(b) { i } else { b });
            // another than the net's own only if both halves of the tries say so
            if (0..2).any(|h| l.worth[best][h] <= l.worth[l.own()][h]) { best = l.own(); }
            given.push(if l.kind == ATTACK && best == l.y.len() - 1 { -1 } else { best as i32 });
        }
        g.force = Some(Force { given, ..Force::default() });
        g.step();
        g.force = None;
    }

    fn weigh(&self, g: &Game<'a>, n: &Notes, k: usize, base: u64) -> Lesson {
        let t: &Thought = &n.list[k];
        let before: Vec<i32> = n.list[..k].iter().map(|t| t.pick).collect();
        let mut y = n.y[t.first..t.first + t.n].to_vec();
        if t.kind == ATTACK { y.push(0.0); }
        let p = shares(&y);
        let mut best: Vec<usize> = (0..y.len()).collect();
        best.sort_by(|&a, &b| p[b].total_cmp(&p[a]).then(a.cmp(&b)));
        let stop = y.len() - 1;
        let mut tried: Vec<usize> = best.into_iter().take(self.most).collect();
        if t.kind == ATTACK && !tried.contains(&stop) { tried.push(stop); }
        let mut worth = vec![[f32::NAN; 2]; y.len()];
        for &o in &tried {
            let pick = if t.kind == ATTACK && o == stop { -1 } else { o as i32 };
            let mut sum = [0f32; 2];
            for i in 0..self.tries { sum[i as usize % 2] += self.after(g, Force { given: before.clone(), at: 0, last: Some((pick, base.wrapping_add((i + 1).wrapping_mul(0x9E37_79B9_7F4A_7C15)))) }); }
            worth[o] = sum.map(|s| s * 2.0 / self.tries as f32);
        }
        Lesson { game: g.freeze(), given: before, kind: t.kind, sees: t.sees, x: n.x[t.at..t.at + t.n * t.sees].to_vec(), y, worth }
    }

    /// the turn with that choice, some rounds more -> how likely the seat wins
    fn after(&self, g: &Game<'a>, force: Force) -> f32 {
        let mut h = g.copy();
        let me = h.cur;
        for s in 0..h.players { h.nets[s] = Some(self.net); }
        h.force = Some(force);
        h.step();
        h.force = None;
        let mut left = self.rounds * h.players as u32;                      // whoever has fallen does not come back to his turn
        let mut round = 0;
        while h.winner == NONE && left > 0 {
            if h.cur == me { round += 1; if round == self.rounds { break; } }
            h.step(); left -= 1;
        }
        if h.winner != NONE { return !h.foe(me as u8, h.winner) as u8 as f32; }
        let Some(seat) = (0..h.players).filter(|&s| h.alive[s] && !h.foe(me as u8, s as u8)).min_by_key(|&s| (s != me) as usize) else { return 0.0 };
        let mut x = [0f32; SEE_STATE];
        h.see_state(&h.sums(seat as u8), PLACE, false, &mut x);
        1.0 / (1.0 + (-self.judge.run(&x)).exp())
    }
}

// === written down ===
impl Lesson {
    pub fn write(&self, to: &mut Vec<u8>) {
        for n in [self.game.len() as u32, self.given.len() as u32, self.kind as u32, self.y.len() as u32] { to.extend(n.to_le_bytes()); }
        to.extend(&self.game);
        for v in &self.given { to.extend(v.to_le_bytes()); }
        for v in self.y.iter().chain(self.worth.iter().flatten()) { to.extend(v.to_le_bytes()); }
    }
    /// one after the other: a long collection is large
    pub fn read(mut from: impl std::io::Read) -> Vec<Lesson> {
        let (mut out, mut head) = (vec![], [0u8; 16]);
        let word = |b: &[u8]| u32::from_le_bytes(b.try_into().unwrap());
        while from.read_exact(&mut head).is_ok() {
            let n: Vec<usize> = head.chunks(4).map(|b| word(b) as usize).collect();
            let mut rest = vec![0u8; n[0] + 4 * (n[1] + 3 * n[3])];
            if from.read_exact(&mut rest).is_err() { break; }                  // torn off in the middle
            let w: Vec<u32> = rest[n[0]..].chunks_exact(4).map(word).collect();
            let v: Vec<f32> = w[n[1]..].iter().map(|&x| f32::from_bits(x)).collect();
            rest.truncate(n[0]); rest.shrink_to_fit();
            out.push(Lesson { game: rest, given: w[..n[1]].iter().map(|&x| x as i32).collect(), kind: n[2] as u8, sees: 0, x: vec![], y: v[..n[3]].to_vec(), worth: v[n[3]..].chunks(2).map(|w| [w[0], w[1]]).collect() });
        }
        out
    }
    /// the turn played again up to this decision by the same net, and what the eyes of today see there. false: it is not the same any more
    pub fn see(&mut self, maps: &[crate::Map], net: &Net) -> bool {
        let Some(mut g) = Game::thaw(maps, &self.game) else { return false };
        let me = g.cur;
        g.nets[me] = Some(net);
        g.force = Some(Force { given: self.given.clone(), ..Force::default() });
        g.notes = Some(Box::new(Notes { seats: 1 << me, wide: true, ..Notes::default() }));
        g.step();
        let n = *g.notes.take().unwrap();
        let Some(t) = n.list.get(self.given.len()) else { return false };
        if t.kind != self.kind || t.n + (t.kind == ATTACK) as usize != self.y.len() || (0..t.n).any(|o| (n.y[t.first + o] - self.y[o]).abs() > 1e-4) { return false; }
        self.sees = t.sees; self.x = n.x[t.at..t.at + t.n * t.sees].to_vec();
        true
    }
    pub fn load(file: &str) -> Vec<Lesson> { Lesson::read(std::io::BufReader::new(std::fs::File::open(file).expect(file))) }
    /// the option the strong net takes by itself
    pub fn own(&self) -> usize { (0..self.y.len()).fold(0, |b, i| if self.y[i] > self.y[b] { i } else { b }) }
    /// the one a half of the tries likes best
    pub fn best(&self, half: usize) -> usize { (0..self.y.len()).fold(self.own(), |b, i| if self.worth[i][half] > self.worth[b][half] { i } else { b }) }
    /// how often each option is to be taken: as the strong net does, but e times as often for every `heat` it is worth more. What was not
    /// tried keeps its share, and what is sure counts in full, what may be chance less (`noise`: the variance by chance, of all lessons)
    pub fn want(&self, heat: f32, noise: f32) -> Vec<f32> {
        let p = shares(&self.y);
        let mean = |w: &[f32; 2]| (w[0] + w[1]) / 2.0;
        let tried: Vec<usize> = (0..p.len()).filter(|&i| !self.worth[i][0].is_nan()).collect();
        let (n, own) = (tried.len() as f32, tried.iter().map(|&i| p[i]).sum::<f32>());
        let middle = tried.iter().map(|&i| mean(&self.worth[i])).sum::<f32>() / n;
        let spread = tried.iter().map(|&i| (mean(&self.worth[i]) - middle).powi(2)).sum::<f32>() / (n - 1.0).max(1.0);
        let sure = (1.0 - noise / spread.max(1e-9)).max(0.0);
        let up: Vec<f32> = tried.iter().map(|&i| p[i] * (sure * (mean(&self.worth[i]) - middle) / heat).exp()).collect();
        let all: f32 = up.iter().sum();
        let mut out = p.clone();
        for (k, &i) in tried.iter().enumerate() { out[i] = own * up[k] / all; }
        out
    }
}

/// the variance that chance alone leaves in an option's worth against the others of its decision, from how much the halves differ
pub fn noise(all: &[Lesson]) -> f32 {
    let (mut sum, mut n) = (0f64, 0f64);
    for l in all {
        let d: Vec<f64> = l.worth.iter().filter(|w| !w[0].is_nan()).map(|w| (w[0] - w[1]) as f64).collect();
        if d.len() < 2 { continue; }
        let m = d.iter().sum::<f64>() / d.len() as f64;
        sum += d.iter().map(|x| (x - m) * (x - m)).sum::<f64>() / 4.0; n += d.len() as f64 - 1.0;
    }
    (sum / n.max(1.0)) as f32
}

/// the lessons as a batch for learn.rs: the whole valuation is learnt, not only the best choice
pub fn batch(all: Vec<Lesson>, heat: f32, noise: f32) -> Batch {
    let mut b = Batch { soft: Some(Soft::default()), ..Batch::default() };
    b.notes.x.reserve_exact(all.iter().map(|l| l.x.len()).sum());
    for l in all {
        let n = l.y.len() - (l.kind == ATTACK) as usize;
        b.notes.list.push(Thought { seat: 0, kind: l.kind, sees: l.sees, at: b.notes.x.len(), first: b.notes.y.len(), n, pick: 0, best: 0, logp: 0.0, turn: 0, mark: 0 });
        b.notes.x.extend_from_slice(&l.x); b.notes.y.extend_from_slice(&l.y[..n]);
        let soft = b.soft.as_mut().unwrap();
        soft.first.push(soft.want.len()); soft.want.extend(l.want(heat, noise));
    }
    b
}

#[cfg(test)]
mod tests {
    use super::*;
    use crate::learn::{Field, Table};
    const MAPS: &str = concat!(env!("CARGO_MANIFEST_DIR"), "/../data/arena/maps");
    /// the same turn again with the same dice up to the choice given: what was chosen, chosen again, is the same turn until there
    #[test]
    fn written_and_read() {
        let l = Lesson { game: vec![7; 5], given: vec![-1, 3], kind: ATTACK, sees: 2, x: vec![0.5, 1.0, 2.0, 3.0], y: vec![1.0, -1.0, 0.0], worth: vec![[0.5, 0.6], [f32::NAN; 2], [0.2, 0.1]] };
        let mut to = vec![]; l.write(&mut to); l.write(&mut to); to.truncate(to.len() - 3);
        let r = Lesson::read(&to[..]);
        assert_eq!(r.len(), 1); assert_eq!((&r[0].game, &r[0].given, &r[0].y, r[0].worth[2]), (&l.game, &l.given, &l.y, l.worth[2]));
        let w = l.want(0.05, 0.0);
        assert!((w.iter().sum::<f32>() - 1.0).abs() < 1e-5 && w[0] > shares(&l.y)[0] && (w[1] - shares(&l.y)[1]).abs() < 1e-6);
        assert_eq!(l.want(0.05, 1.0), shares(&l.y));                          // nothing but chance: as it was
    }
    /// a decision written down, read and played again is seen as it was; a choice given is taken; nobody's cards are known
    #[test]
    fn a_choice_given() {
        if !std::path::Path::new(MAPS).exists() { return; }
        let net = Net::load(std::path::Path::new(concat!(env!("CARGO_MANIFEST_DIR"), "/../web/static/nets/zero-3.net"))).expect("zero-3");
        let f = Field::load(MAPS);
        let mut rng = Rng(5);
        let t = Table::deal(&f, 2, &mut rng);
        let mut g = t.open(&f);
        for s in 0..4 { g.nets[s] = Some(&net); }
        for _ in 0..9 { g.step(); }
        let judge = Mlp::random(&[SEE_STATE, 4, 1], &mut rng);
        let teacher = Teacher { net: &net, judge: &judge, tries: 4, rounds: 1, most: 3 };
        let mut all = vec![];
        teacher.look(&g, &mut rng, &mut all);
        assert!(!all.is_empty());
        let mut to = vec![]; for l in &all { l.write(&mut to); }
        for (mut r, l) in Lesson::read(&to[..]).into_iter().zip(&all) {
            assert!(r.see(&f.maps, &net));
            for (a, b) in r.x.chunks(r.sees).zip(l.x.chunks(l.sees)) { assert_eq!(a[..l.sees], b[..]); }
        }
        let first = all.iter().find(|l| l.kind == PLACE).unwrap();
        let play = |pick: i32, seed: u64| { let mut h = g.copy(); h.force = Some(Force { given: first.given.clone(), at: 0, last: Some((pick, seed)) }); h.step(); h };
        let (own, other) = (first.own() as i32, (first.own() as i32 + 1) % first.y.len() as i32);
        assert_eq!(play(own, 3).armies, play(own, 3).armies);
        assert_ne!(play(own, 3).armies, play(other, 3).armies);
        let mut h = g.copy(); h.shuffle_unseen();
        assert_eq!(h.hands[h.cur], g.hands[g.cur]);
        assert!((0..4).all(|p| h.hands[p].len() == g.hands[p].len()) && h.deck.len() == g.deck.len());
    }
}
