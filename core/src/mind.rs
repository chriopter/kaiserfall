//! How a player of format 2 (net.rs `Deep`) plays his turn. He is two nets and a rule: one net scores every attack (above 0 it
//! is worth it), the other how much armies are wanted on a territory; the rule takes the best, or for an easier player now and
//! then a worse one. The rules of the game and the cards are lib.rs's.
//!
//!   the new armies, in four portions, each where the place net wants them most
//!   ─▶ the best attack above 0 ─▶ rolls; while its score stays above 0, on ─▶ a conquest: all march in, or all but the dice
//!      stay, where the place net wants them more ─▶ the next attack, until none is above 0
//!      and as long as his rule does not make him content (net.rs `Rule`)
//!   ─▶ every stack one territory on: behind the lines towards the nearest front, at the front to a neighbour or it stays
//!
//! All that is seen is a share, a flag or a logarithm made of whole numbers, so ten armies and ten million look different and every
//! machine sees the same bits. `Notes`: what was weighed and taken, for the CPU Coach to show and for the trainer to learn from.
//!
//! === what is seen === notes === choosing === the turn === teachers ===
use crate::net::{Deep, Mlp, Rule};
use crate::{set_worth, Game, Rng, NONE};

/// a net may hear only the first of them: those before 2026-12-17 13:00 know nothing of `ahead`
/// and none before zero-4 of who moves when (`table`)
/// nor do those up to zero-4 hear of the hunt (`hunt`): zero-5 is the first
pub const SEE_ATTACK: usize = 48 + AHEAD + TABLE + HUNT;
pub const SEE_PLACE: usize = 44 + AHEAD + TABLE + HUNT;
const AHEAD: usize = 10;
const TABLE: usize = ROUND + 7;
const HUNT: usize = 29;
const ROUND: usize = 23;
/// what the trainer's judge sees of a whole position
pub const SEE_STATE: usize = 30;

// === what is seen ===
/// the logarithm to base 2 of whole numbers, straight between the powers of two; 0 for nothing
pub fn lg(n: u64) -> f32 {
    if n == 0 { return 0.0; }
    let e = 63 - n.leading_zeros();
    e as f32 + (n as f64 / (1u64 << e) as f64 - 1.0) as f32
}
fn part(a: f32, b: f32) -> f32 { if a + b > 0.0 { a / (a + b) } else { 0.0 } }
fn flag(b: bool) -> f32 { b as u8 as f32 }

/// the whole board added up, once per decision
pub struct Sums { lands: [u32; 8], armies: [u64; 8], income: [u32; 8], of: [[u8; 32]; 8], all: u64, incomes: u32, best: usize, least: usize, me: u8, round: f32, set: f32,
    /// per continent the enemies' armies there, per enemy his armies at my borders; my fronts, my largest stack, how many enemies
    held: [u64; 32], touch: [u64; 8], fronts: u32, top: u32, foes: u32 }

/// gates: per continent its lands that have a neighbour outside, and the lands outside that have one in it
struct Round { x: [f32; ROUND], next: Vec<usize>, gates: [[u8; 2]; 32] }
/// what `ahead` found: per enemy the cost of all his lands, the way to the nearest, and whether one cannot be reached
struct Reach { out: [f32; 8], first: [f32; 8], shut: [bool; 8], wound: usize }

impl<'a> Game<'a> {
    pub fn sums(&self, me: u8) -> Sums {
        let mut s = Sums { lands: [0; 8], armies: [0; 8], income: [0; 8], of: [[0; 32]; 8], all: 0, incomes: 0, best: 8, least: 8, me, round: 0.0, set: 0.0, held: [0; 32], touch: [0; 8], fronts: 0, top: 0, foes: 0 };
        for t in 0..self.owner.len() {
            let o = self.owner[t] as usize;
            s.lands[o] += 1; s.armies[o] += self.armies[t] as u64; s.of[o][self.map.cont[t] as usize & 31] += 1;
            if self.foe(me, o as u8) {
                s.held[self.map.cont[t] as usize & 31] += self.armies[t] as u64;
                if self.map.adj[t].iter().any(|&x| self.owner[x as usize] == me) { s.touch[o] += self.armies[t] as u64; }
            } else if o == me as usize { s.top = s.top.max(self.armies[t]); s.fronts += self.has_enemy(t) as u32; }
        }
        // with `bond` a continent counts by what the whole side has of it
        if self.bond {
            let own = s.of;
            for p in 0..self.players.min(8) { for q in 0..self.players.min(8) { if self.friend(p as u8, q as u8) { for c in 0..32 { s.of[p][c] += own[q][c]; } } } }
        }
        for p in 0..self.players {
            s.all += s.armies[p];
            if !self.alive[p] { continue; }
            let mut n = self.levied(s.lands[p] as u32);
            for (c, lands) in self.map.cont_terr.iter().enumerate().take(32) { if s.of[p][c] as usize == lands.len() { n += self.share(p as u8, c); } }
            n = self.taxed(p as u8, n);
            s.income[p] = n; s.incomes += n;
            if !self.foe(me, p as u8) { continue; }
            s.foes += 1;
            if s.best == 8 || s.armies[p] > s.armies[s.best] { s.best = p; }
            if s.least == 8 || s.armies[p] < s.armies[s.least] { s.least = p; }
        }
        s.round = (lg(self.played() as u64 + 1) / 6.0).min(2.0);
        s.set = part(self.next_set() as f32, s.income[me as usize] as f32);
        s
    }

    fn see_attack(&self, s: &Sums, a: usize, d: usize, target: usize, conquered: bool, x: &mut [f32]) {
        let (me, his, c) = (s.me as usize, self.owner[d] as usize, self.map.cont[d] as usize);
        let (n, all, own) = (self.owner.len() as f32, self.map.cont_terr[c].len() as f32, s.of[me][c] as f32);
        let (mut flank, mut beyond, mut doors, mut next) = (0u64, 0u64, 0u32, 0u32);
        for &o in &self.map.adj[a] { let o = o as usize; if o != d && self.foe(s.me, self.owner[o]) { flank += self.armies[o] as u64; next += 1; } }
        for &o in &self.map.adj[d] { let o = o as usize; if self.foe(s.me, self.owner[o]) { beyond += self.armies[o] as u64; doors += 1; } }
        let held = s.held[c & 31];
        // his lands that hang together with this one: can he be driven out altogether?
        let (mut seen, mut line, mut i, mut chain) = ([0u64; 4], [0u8; 200], 0, 0u64);
        let mut tail = 1; line[0] = d as u8; seen[d >> 6] |= 1 << (d & 63);
        while i < tail {
            let t = line[i] as usize; i += 1; chain += self.armies[t] as u64 + 1;
            for &o in &self.map.adj[t] { let o = o as usize; if self.owner[o] as usize == his && seen[o >> 6] >> (o & 63) & 1 == 0 { seen[o >> 6] |= 1 << (o & 63); line[tail] = o as u8; tail += 1; } }
        }
        let others = self.map.adj[d].iter().filter(|&&o| { let o = self.owner[o as usize]; o as usize != his && self.foe(s.me, o) }).count() as f32;
        let rival = (0..self.players).filter(|&p| p != his && self.foe(s.me, p as u8)).map(|p| s.of[p][c]).max().unwrap_or(0) as f32;
        let (aa, da) = (self.armies[a] as f32, self.armies[d] as f32);
        let bonus = self.grown(self.map.bonus[c]) as f32;
        x.copy_from_slice(&[
            (lg(self.armies[a] as u64) / 8.0).min(2.0), (lg(self.armies[d] as u64) / 8.0).min(2.0), ((lg(self.armies[a] as u64) - lg(self.armies[d] as u64)) / 3.0).clamp(-2.0, 2.0), part(aa, da),
            flag(c == target), own / all, flag(own + 1.0 == all), flag(s.of[his][c] as f32 == all),
            part(bonus, s.income[me] as f32), part(aa, held as f32), s.lands[his] as f32 / n, flag(s.lands[his] == 1),
            part(aa, s.armies[his] as f32), (self.hands[his].len() as f32 / 5.0).min(2.0), part(flank as f32, aa), part(beyond as f32, aa),
            flag(next == 0), doors as f32 / 6.0, flag(conquered), s.lands[me] as f32 / n,
            part(s.armies[me] as f32, s.armies[his] as f32), part(s.income[me] as f32, s.income[his] as f32), flag(his == s.best), s.armies[me] as f32 / s.all as f32,
            s.round, s.set, self.hands[me].len() as f32 / 5.0, s.income[me] as f32 / s.incomes.max(1) as f32,
            flag(!self.alive[his]), self.alive.iter().filter(|&&l| l).count() as f32 / 6.0, flag(self.armies[a] == 2), flag(self.armies[a] == 3),
            flag(self.armies[d] == 1), next as f32 / 6.0,
            flag(s.foes == 1), s.of[his][c] as f32 / all, rival / all, 1.0 / (all - own), 1.0 / s.lands[his] as f32, tail as f32 / s.lands[his] as f32, part(aa, chain as f32),
            s.touch[his] as f32 / s.armies[his].max(1) as f32, s.armies[his] as f32 / s.all as f32, flag(his == s.least), flag(self.hands[me].len() + self.hands[his].len() >= 5),
            flag(self.armies[a] == s.top), s.income[his] as f32 / s.incomes.max(1) as f32, others / 6.0,
        ]);
    }

    /// what a stack of `force` could do in this turn from `t` on, land after land through the enemies' lands, when each costs what
    /// stands there and one who stays: the enemy it could best drive out altogether, the continent it could best complete, the
    /// bonus it could best break, how much it could overrun. `taken`: t itself has fallen already
    fn ahead(&self, s: &Sums, t: usize, force: f32, taken: bool, x: &mut [f32]) -> Reach {
        let (n, me) = (self.owner.len(), s.me as usize);
        let cost = |o: usize| self.armies[o] as f32 * 0.9 + 1.0;
        let (mut way, mut done) = ([f32::INFINITY; 200], [false; 200]);
        way[t] = 0.0;
        let mut open: [u8; 200] = [0; 200]; let mut len = 1; open[0] = t as u8;
        let mut near = 0.0f32;
        while len > 0 {
            let mut i = 0;
            for k in 1..len { if way[open[k] as usize] < way[open[i] as usize] { i = k; } }
            let at = open[i] as usize; len -= 1; open[i] = open[len];
            done[at] = true;
            if at != t && way[at] <= force { near += 1.0; }
            for &o in self.around(s.me, at).iter() {
                let o = o as usize;
                if done[o] || !self.foe(s.me, self.owner[o]) { continue; }
                let w = way[at] + cost(o);
                if way[o] == f32::INFINITY { open[len] = o as u8; len += 1; }
                if w < way[o] { way[o] = w; }
            }
        }
        // per enemy and per continent: the way to the nearest of the lands wanted, and all of them
        let (mut out, mut first, mut shut) = ([0f32; 8], [f32::INFINITY; 8], [false; 8]);
        let (mut whole, mut gate, mut closed) = ([0f32; 32], [f32::INFINITY; 32], [false; 32]);
        for o in 0..n {
            let (his, c) = (self.owner[o] as usize, self.map.cont[o] as usize & 31);
            if his == me || (taken && o == t) { continue; }
            if !self.foe(s.me, his as u8) { closed[c] |= !self.bond; continue; }
            let k = cost(o);
            out[his] += k; whole[c] += k;
            if way[o] == f32::INFINITY { shut[his] = true; closed[c] = true; continue; }
            first[his] = first[his].min(way[o] - k); gate[c] = gate[c].min(way[o] - k);
        }
        let mut hurt = 32usize;
        let (mut prey, mut prize, mut rich, mut wound) = ((0f32, 8usize), (0f32, 32usize), (0f32, 0f32), (0f32, 0f32));
        for p in 0..self.players.min(8) {
            if p == me || !self.alive[p] || shut[p] || out[p] == 0.0 { continue; }
            let k = part(force, first[p] + out[p]);
            if k > prey.0 { prey = (k, p); }
        }
        for c in 0..self.map.bonus.len().min(32) {
            let gain = part(self.grown(self.map.bonus[c]) as f32, s.income[me] as f32);
            if !closed[c] && whole[c] > 0.0 {
                let k = part(force, gate[c] + whole[c]);
                if k > prize.0 { prize = (k, c); }
                if k * gain > rich.0 * rich.1 { rich = (k, gain); }
            }
            let his = self.owner[self.map.cont_terr[c][0] as usize] as usize;
            if his != me && self.foe(s.me, his as u8) && self.alive[his] && s.of[his][c] as usize == self.map.cont_terr[c].len() && gate[c] < f32::INFINITY {
                let k = part(force, gate[c] + 2.0);
                if k * gain > wound.0 * wound.1 { wound = (k, gain); hurt = c; }
            }
        }
        let hand = |p: usize| if p < 8 { self.hands[p].len() } else { 0 };
        x.copy_from_slice(&[
            prey.0, (hand(prey.1) as f32 / 5.0).min(2.0), flag(prey.1 < 8 && self.hands[me].len() + hand(prey.1) >= 5), if prey.1 < 8 { s.armies[prey.1] as f32 / s.all as f32 } else { 0.0 },
            prize.0, if prize.1 < 32 { part(self.grown(self.map.bonus[prize.1]) as f32, s.income[me] as f32) } else { 0.0 }, rich.0 * rich.1,
            near / n as f32, wound.0, wound.1,
        ]);
        Reach { out, first, shut, wound: hurt }
    }

    /// the likelihood of a set among my cards and k more nobody has shown me: exact for the kinds I hold, the unknown ones a third each
    fn set_with(&self, me: usize, k: usize) -> f32 {
        let (mut own, mut wild) = ([0usize; 3], 0usize);
        for &c in &self.hands[me] { match self.kind(c) { x @ 0..=2 => own[x as usize] += 1, _ => wild += 1 } }
        let have = own.iter().sum::<usize>() + wild;
        if have + k >= 5 { return 1.0; }
        let (mut good, mut all) = (0u32, 0u32);
        for mut draw in 0..3u32.pow(k as u32) {
            let mut n = own;
            for _ in 0..k { n[(draw % 3) as usize] += 1; draw /= 3; }
            all += 1;
            good += (have + k >= 3 && (wild > 0 || n.iter().any(|&x| x >= 3) || n.iter().all(|&x| x >= 1))) as u32;
        }
        good as f32 / all as f32
    }

    /// the hunt: enemies who can be driven out from here are worth their cards, and with the set these make the next one may fall, too. And
    /// how easily I am hunted myself. `d`: the land attacked, from `at`, or the armies are put on `at`; force, r: as `ahead` found it.
    /// Then the gates of the continents, whom a bonus broken would hurt, the front after the conquest, how steep the cards' row is
    fn hunt(&self, s: &Sums, table: &Round, d: Option<usize>, at: usize, target: usize, force: f32, r: &Reach, x: &mut [f32]) {
        let me = s.me as usize;
        let set = if self.spoils { self.next_set() as f32 } else { 0.0 };
        let worth = |p: usize| if self.spoils || self.hands[me].len() + self.hands[p].len() >= 5 { self.set_with(me, self.hands[p].len()) } else { 0.0 };
        let mut prey: Vec<(f32, usize, f32)> = (0..self.players.min(8)).filter(|&p| p != me && self.alive[p] && self.foe(s.me, p as u8) && !r.shut[p] && r.out[p] > 0.0)
            .map(|p| { let cost = r.first[p] + r.out[p]; (part(force, cost) * (0.25 + worth(p)), p, cost) }).collect();
        prey.sort_by(|a, b| b.0.total_cmp(&a.0).then(a.1.cmp(&b.1)));
        if let Some(&(_, p, cost)) = prey.first() {
            x[0] = part(force, cost); x[1] = worth(p); x[2] = part(set, force); x[3] = s.lands[p] as f32 / self.owner.len() as f32;
            x[18] = flag(self.hangs_together(p)); x[19] = (self.hands[p].len() as f32 / 5.0).min(2.0);
            x[4] = d.map_or(0.0, |d| flag(self.owner[d] as usize == p));
            // what is left after him, and the set's armies: how far it goes for the one after him, and how many fall so in a row
            let (mut left, mut n, mut gone) = (force, 0, vec![]);
            while let Some(&(_, q, c)) = prey.iter().filter(|v| !gone.contains(&v.1) && v.2 <= left).min_by(|a, b| a.2.total_cmp(&b.2)) { left += worth(q) * set - c; n += 1; gone.push(q); }
            x[5] = n as f32 / 5.0;
            let next = prey.iter().filter(|v| v.1 != p).map(|v| v.2).fold(f32::INFINITY, f32::min);
            if next < f32::INFINITY { x[6] = part((force - cost).max(0.0) + worth(p) * set, next); }
        }
        if let Some(d) = d {
            // the one attacked: is he the one to hunt out altogether?
            let his = self.owner[d] as usize;
            if self.alive[his] && his < 8 {
                x[7] = if r.shut[his] { 0.0 } else { part(force, (if r.first[his] < f32::INFINITY { r.first[his] } else { 0.0 }) + r.out[his]) };
                x[8] = worth(his); x[9] = (s.armies[his] as f32 / s.lands[his].max(1) as f32 / 8.0).min(2.0);
            }
        }
        // the others' cards: the fullest hand and how strong he still is; whom somebody else could drive out
        let mut full = (0usize, 8usize);
        for p in 0..self.players.min(8) { if p != me && self.alive[p] && self.foe(s.me, p as u8) && self.hands[p].len() > full.0 { full = (self.hands[p].len(), p); } }
        if full.1 < 8 { x[10] = (full.0 as f32 / 5.0).min(2.0); x[11] = s.armies[full.1] as f32 / s.all as f32; x[12] = s.touch[full.1] as f32 / s.armies[full.1].max(1) as f32; }
        // I myself: what it costs to drive me out, against the largest stack at my borders and against all of them; my own cards
        let mine = s.armies[me] as f32 + s.lands[me] as f32;
        let (mut stack, mut whole) = (0u32, 0u64);
        for p in 0..self.players.min(8) { whole += if p != me { s.touch[p] } else { 0 }; }
        for t in 0..self.owner.len() { if self.foe(s.me, self.owner[t]) && self.alive[self.owner[t] as usize] && self.armies[t] > stack && self.map.adj[t].iter().any(|&o| self.owner[o as usize] == s.me) { stack = self.armies[t]; } }
        x[13] = part(stack as f32, mine); x[14] = part(whole as f32, mine); x[15] = (self.hands[me].len() as f32 / 5.0).min(2.0);
        x[16] = self.set_with(me, 1); x[17] = part(self.next_set() as f32, s.armies[me] as f32);
        let t = d.unwrap_or(at);
        let (c, g) = (self.map.cont[t] as usize & 31, &table.gates);
        x[20] = (g[c][0] as f32 / 6.0).min(2.0); x[21] = (g[c][1] as f32 / 8.0).min(2.0); x[22] = (g[target & 31][0] as f32 / 6.0).min(2.0); x[23] = (g[target & 31][1] as f32 / 8.0).min(2.0);
        x[24] = flag(self.map.adj[t].iter().any(|&o| self.map.cont[o as usize] != self.map.cont[t]));
        x[25] = flag(r.wound < 32 && self.owner[self.map.cont_terr[r.wound][0] as usize] as usize == s.best);
        if let Some(d) = d {
            // my lands that have no other enemy than this one are safe afterwards; the land itself is a new front if it has others
            let (mut front, mut friends) = (self.map.adj[d].iter().any(|&o| self.foe(s.me, self.owner[o as usize])) as i32, 0u64);
            for &o in &self.map.adj[d] {
                let o = o as usize;
                if self.owner[o] != s.me { continue; }
                if o != at { friends += self.armies[o] as u64; }
                front -= !self.map.adj[o].iter().any(|&q| q as usize != d && self.foe(s.me, self.owner[q as usize])) as i32;
            }
            x[26] = front as f32 / 4.0; x[27] = part(friends as f32, force);
        }
        let now = self.next_set() as f32;
        x[28] = part((set_worth(self.series, self.trades + 1) as f32 - set_worth(self.series, self.trades) as f32).max(0.0), now);
    }
    fn hangs_together(&self, p: usize) -> bool {
        let Some(first) = self.owner.iter().position(|&o| o as usize == p) else { return true };
        let (mut seen, mut line) = (vec![false; self.owner.len()], vec![first]);
        seen[first] = true;
        let mut n = 0;
        while let Some(t) = line.pop() { n += 1; for &o in &self.map.adj[t] { if self.owner[o as usize] as usize == p && !seen[o as usize] { seen[o as usize] = true; line.push(o as usize); } } }
        n == self.owner.iter().filter(|&&o| o as usize == p).count()
    }

    /// the table as everybody sees it, the same for every option: who moves after me and how strong he is, how strong the two strongest are,
    /// and what of mine is in danger. `next`: the enemies in the order they move
    fn round(&self, s: &Sums) -> Round {
        let me = s.me as usize;
        let mut next: Vec<usize> = (1..self.players).map(|k| (me + k) % self.players).filter(|&p| self.alive[p] && self.foe(s.me, p as u8)).collect();
        let mut x = [0f32; ROUND];
        let all = s.incomes.max(1) as f32;
        for (k, &p) in next.iter().take(2).enumerate() {
            x[k * 6..k * 6 + 6].copy_from_slice(&[s.armies[p] as f32 / s.all as f32, s.income[p] as f32 / all, (self.hands[p].len() as f32 / 5.0).min(2.0), flag(self.hands[p].len() >= 3),
                part(s.touch[p] as f32, s.armies[me] as f32), flag(p == s.best)]);
        }
        let mut strong: Vec<(u64, u32)> = next.iter().map(|&p| (s.armies[p], s.income[p])).collect();
        strong.sort_by(|a, b| b.cmp(a));
        for (k, v) in strong.iter().take(2).enumerate() { x[12 + 2 * k] = v.0 as f32 / s.all as f32; x[13 + 2 * k] = v.1 as f32 / all; }
        x[16] = strong.iter().filter(|v| v.0 > s.armies[me]).count() as f32 / 5.0;
        x[17] = strong.iter().filter(|v| v.1 > s.income[me]).count() as f32 / 5.0;
        // of my whole continents the one whose loss is likeliest and dearest; and the enemies' dearest
        let mut worst = 0f32;
        for (c, lands) in self.map.cont_terr.iter().enumerate().take(32) {
            let gain = part(self.grown(self.map.bonus[c]) as f32, s.income[me] as f32);
            if s.of[me][c] as usize == lands.len() {
                let mut open = 0f32;
                for &t in lands { for &o in &self.map.adj[t as usize] { if self.foe(s.me, self.owner[o as usize]) { open = open.max(part(self.armies[o as usize] as f32, self.armies[t as usize] as f32)); } } }
                if open * gain > worst { worst = open * gain; x[18] = open; x[19] = gain; }
            } else if next.iter().any(|&p| s.of[p][c] as usize == lands.len()) { x[20] = x[20].max(gain); }
        }
        x[21] = flag(self.find_set(me).is_some());
        x[22] = next.len() as f32 / 5.0;
        next.truncate(8);
        let mut gates = [[0u8; 2]; 32];
        for t in 0..self.owner.len() {
            let (own, mut seen) = (self.map.cont[t] as usize & 31, 0u32);
            for &o in &self.map.adj[t] { let c = self.map.cont[o as usize] as usize & 31; if c != own && seen >> c & 1 == 0 { seen |= 1 << c; gates[c][1] = gates[c][1].saturating_add(1); } }
            if seen != 0 { gates[own][0] = gates[own][0].saturating_add(1); }
        }
        Round { x, next, gates }
    }

    /// one option at this table: how long until the owner of the land moves, what who moves next has beside it, how it lies to my lands
    fn table(&self, s: &Sums, r: &Round, t: usize, from: Option<usize>, force: u32, x: &mut [f32]) {
        x[..ROUND].copy_from_slice(&r.x);
        let his = self.owner[t] as usize;
        let n = r.next.len().max(1) as f32;
        let (mut near, mut own, mut bound, mut first) = ([0u64; 2], 0u32, 0u64, n);
        for &o in &self.map.adj[t] {
            let o = o as usize;
            if Some(o) == from { continue; }
            if self.owner[o] == s.me { own += 1; continue; }
            let Some(k) = r.next.iter().position(|&p| p == self.owner[o] as usize) else { continue };
            if k < 2 { near[k] += self.armies[o] as u64; }
            first = first.min(k as f32);
            // what could march on through: the enemies' lands beside that one
            for &q in &self.map.adj[o] { if q as usize != t && self.owner[q as usize] == self.owner[o] { bound += self.armies[q as usize] as u64; } }
        }
        x[ROUND..].copy_from_slice(&[
            r.next.iter().position(|&p| p == his).map_or(0.0, |k| (k + 1) as f32 / n), flag(r.next.first() == Some(&his)), first / n,
            part(near[0] as f32, force as f32), part(near[1] as f32, force as f32), own as f32 / 6.0, part(bound as f32, force as f32),
        ]);
    }

    /// `phase` 0: new armies, 1: after a conquest, 2: marches; n: the armies in question
    fn see_place(&self, s: &Sums, t: usize, target: usize, phase: u8, n: u32, conquered: bool, x: &mut [f32]) {
        let (me, c) = (s.me as usize, self.map.cont[t] as usize);
        let (mut threat, mut weakest, mut strongest, mut foes, mut near, mut last, mut broken, mut weak, mut top) = (0u64, u32::MAX, 0u32, 0u32, c == target, false, false, false, false);
        for &o in self.around(s.me, t).iter() {
            let o = o as usize;
            if !self.foe(s.me, self.owner[o]) { continue; }
            let (his, k) = (self.owner[o] as usize, self.map.cont[o] as usize);
            threat += self.armies[o] as u64; weakest = weakest.min(self.armies[o]); strongest = strongest.max(self.armies[o]); foes += 1;
            near |= k == target; last |= s.of[me][k] as usize + 1 == self.map.cont_terr[k].len(); broken |= s.of[his][k] as usize == self.map.cont_terr[k].len();
            weak |= self.alive[his] && s.lands[his] <= 2; top |= his == s.best;
        }
        if foes == 0 { weakest = 0; }
        let stack = self.armies[t] as f32 + n as f32;
        // the continent it could take best from here, and the enemy it could best drive out
        let (mut take, mut prey) = ((-1.0f32, 0usize), (-1.0f32, 0usize));
        let (mut round, mut friends, mut own_next, mut closes) = (0u32, 0u64, 0u32, false);
        for &o in self.around(s.me, t).iter() {
            let o = o as usize;
            if self.owner[o] == s.me { friends += self.armies[o] as u64; own_next += 1; continue; }
            if !self.foe(s.me, self.owner[o]) { continue; }
            let (his, k) = (self.owner[o] as usize, self.map.cont[o] as usize & 31);
            let (x, y) = (part(stack, s.held[k] as f32), part(stack, s.armies[his] as f32));
            if x > take.0 { take = (x, k); }
            if self.alive[his] && y > prey.0 { prey = (y, his); }
            round |= 1 << his; closes |= s.of[his][c & 31] as usize + 1 == self.map.cont_terr[c].len();
        }
        let hunted = prey.0 >= 0.0;
        let (all, own, aa, lands) = (self.map.cont_terr[c].len() as f32, s.of[me][c] as f32, self.armies[t] as f32, self.owner.len() as f32);
        let wanted = s.held[target & 31];
        x.copy_from_slice(&[
            (lg(self.armies[t] as u64) / 8.0).min(2.0), (lg(threat) / 8.0).min(2.0), (lg(weakest as u64) / 8.0).min(2.0), (lg(strongest as u64) / 8.0).min(2.0),
            part(aa, threat as f32), part(aa, weakest as f32), part(n as f32, aa), part(aa + n as f32, strongest as f32),
            flag(near), own / all, flag(own == all), part(self.grown(self.map.bonus[c]) as f32, s.income[me] as f32),
            foes as f32 / 6.0, flag(last), flag(broken), flag(weak), flag(top), flag(phase == 1), flag(phase == 2),
            s.lands[me] as f32 / lands, s.armies[me] as f32 / s.all as f32, s.income[me] as f32 / s.incomes.max(1) as f32, s.round, s.set,
            part(aa + n as f32, wanted as f32), self.alive.iter().filter(|&&l| l).count() as f32 / 6.0, flag(conquered), self.hands[me].len() as f32 / 5.0,
            aa / (s.armies[me].max(1)) as f32, flag(c == target),
            flag(s.foes == 1), take.0.max(0.0), if take.0 < 0.0 { 0.0 } else { s.of[me][take.1] as f32 / self.map.cont_terr[take.1].len() as f32 },
            if take.0 < 0.0 { 0.0 } else { part(self.grown(self.map.bonus[take.1]) as f32, s.income[me] as f32) },
            prey.0.max(0.0), if hunted { (self.hands[prey.1].len() as f32 / 5.0).min(2.0) } else { 0.0 }, if hunted { 1.0 / s.lands[prey.1].max(1) as f32 } else { 0.0 },
            flag(self.armies[t] == s.top), part(friends as f32, aa), own_next as f32 / 6.0, if hunted { s.touch[prey.1] as f32 / s.armies[prey.1].max(1) as f32 } else { 0.0 },
            s.fronts as f32 / s.lands[me].max(1) as f32, round.count_ones() as f32 / 5.0, flag(closes),
        ]);
    }

    /// the whole position from one seat, for the trainer's judge of how likely it wins
    pub fn see_state(&self, s: &Sums, kind: u8, conquered: bool, x: &mut [f32]) {
        let (me, n, all) = (s.me as usize, self.owner.len() as f32, s.all as f32);
        let mut foes: Vec<usize> = (0..self.players).filter(|&p| self.alive[p] && self.foe(s.me, p as u8)).collect();
        foes.sort_by(|&a, &b| s.armies[b].cmp(&s.armies[a]).then(a.cmp(&b)));
        let one = |p: Option<&usize>| p.map_or([0.0; 4], |&p| [s.lands[p] as f32 / n, s.armies[p] as f32 / all, s.income[p] as f32 / s.incomes.max(1) as f32, self.hands[p].len() as f32 / 5.0]);
        let (mut ally, mut left) = ([0f32; 3], 0f32);
        for p in 0..self.players { if p != me && self.alive[p] && !self.foe(s.me, p as u8) { ally[0] += s.lands[p] as f32 / n; ally[1] += s.armies[p] as f32 / all; ally[2] += s.income[p] as f32 / s.incomes.max(1) as f32; left += 1.0; } }
        let (mut front, mut stack) = (0u32, 0u32);
        for t in 0..self.owner.len() { if self.owner[t] as usize == me { stack = stack.max(self.armies[t]); if self.has_enemy(t) { front += 1; } } }
        let (mine, a, b, c) = (one(Some(&me)), one(foes.first()), one(foes.get(1)), one(foes.get(2)));
        x.copy_from_slice(&[
            mine[0], mine[1], mine[2], mine[3], a[0], a[1], a[2], a[3], b[0], b[1], b[2], b[3], c[0], c[1], c[2],
            ally[0], ally[1], ally[2], left / 3.0, foes.len() as f32 / 5.0, s.round, s.set, flag(conquered), flag(kind == PLACE), flag(kind == ATTACK || kind == MORE), flag(kind == MARCH),
            front as f32 / s.lands[me].max(1) as f32, stack as f32 / s.armies[me].max(1) as f32, flag(foes.len() == 1), foes.iter().map(|&p| s.income[p]).sum::<u32>() as f32 / s.incomes.max(1) as f32,
        ]);
    }
}

// === notes ===
pub const PLACE: u8 = 0;
pub const ATTACK: u8 = 1;
/// the same attack once more: one option against stopping
pub const MORE: u8 = 2;
pub const MOVE: u8 = 3;
pub const MARCH: u8 = 4;

/// one decision: `n` options from `at` on in Notes::x (each `sees` long) and from `first` on in lands and y.
/// pick, best: which was taken, which the net liked best; -1: none of them, to stop
#[derive(Clone)]
pub struct Thought { pub seat: u8, pub kind: u8, pub sees: usize, pub at: usize, pub first: usize, pub n: usize, pub pick: i32, pub best: i32, pub logp: f32, pub turn: u32,
    /// the events told before it (play.rs `Game::log`)
    pub mark: usize }

#[derive(Default)]
pub struct Notes {
    pub list: Vec<Thought>, pub x: Vec<f32>, pub y: Vec<f32>, pub lands: Vec<(u8, u8)>,
    /// per decision SEE_STATE numbers, when the trainer listens
    pub state: Vec<f32>,
    /// the trainer: the seats it listens to (bits), and with a chance of its own they try what scores less, too
    pub seats: u32, pub explore: Option<u64>, pub judge: bool,
    /// everything is written down that can be seen, also what this net does not hear
    #[cfg(not(target_arch = "wasm32"))]
    pub wide: bool,
}

impl Notes {
    /// everybody's thoughts, and nothing changes in how they play
    pub fn listen() -> Box<Notes> { Box::new(Notes { seats: !0, ..Notes::default() }) }
}

// === choosing ===
const PATIENCE: u32 = 28;
const RESTLESS: u32 = 60;
impl<'a> Game<'a> {
    /// the best of the options, the first of equals; where one may stop, only what scores above 0. Then the rule: a player
    /// who misses takes something else, by his character. Chance is the game's, and drawn only for those who miss at all
    fn choose(&mut self, kind: u8, rule: Rule, quits: bool, lands: &[(u8, u8)], x: &[f32], y: &[f32], s: &Sums, conquered: bool) -> i32 {
        let stop = kind == ATTACK || kind == MORE;
        let (mut best, mut top) = (-1i32, if stop { 0.0 } else { f32::NEG_INFINITY });
        for (i, &v) in y.iter().enumerate() { if v > top { top = v; best = i as i32; } }
        // his character: what he will not do, and what he likes better than his net does (`want`; `best` stays the net's own, as the
        // CPU Coach shows it). Without one nothing of this is looked at or drawn
        let listens = self.notes.as_ref().is_some_and(|n| n.seats >> s.me & 1 == 1);
        let manner = rule.manner() && !(listens && self.notes.as_ref().is_some_and(|n| n.explore.is_some()));
        let (mut want, mut ok) = (best, vec![]);
        if manner {
            let (calm, me, sees) = (self.patience(), s.me as usize, x.len() / y.len().max(1));
            let need = rule.shy * calm / PATIENCE;
            let mut most = if stop { 0.0 } else { f32::NEG_INFINITY };
            want = -1;
            for (i, l) in lands.iter().enumerate() {
                let (a, d) = (l.0 as usize, l.1 as usize);
                let c = self.map.cont[d] as usize;
                let whole = |p: usize| s.of[p][c & 31] as usize == self.map.cont_terr[c].len();
                let mut v = y[i];
                // Nova: an enemy's whole continent broken; Rook: the continent he is taking, or one he holds
                if stop && self.owner[d] != s.me && whole(self.owner[d] as usize) { v += (rule.wreck * calm / PATIENCE) as f32 / 1000.0; }
                if kind == PLACE && whole(me) || stop && x[i * sees + 4] == 1.0 { v += (rule.wall * calm / PATIENCE) as f32 / 1000.0; }
                // Juno: no attack begun with fewer than shy armies for ten of his
                ok.push(!(kind == ATTACK && self.armies[a] * 10 < need * self.armies[d]));
                if v > most && ok[i] { most = v; want = i as i32; }
            }
            // Pip: all march in
            if kind == MOVE && rule.rush > 0 { want = 0; }
        }
        // a game that has gone on for sixty rounds is to end: who is about as strong as what he faces attacks, where he is strongest
        if stop && want < 0 && self.played() >= RESTLESS {
            let mut most = 0.0f32;
            for (i, l) in lands.iter().enumerate() {
                let (a, d) = (self.armies[l.0 as usize] as f32, self.armies[l.1 as usize] as f32);
                if a > 3.0 && a >= 0.9 * d && a / d > most { most = a / d; want = i as i32; }
            }
            if best < 0 { best = want; }
        }
        let miss = rule.miss * self.patience() / PATIENCE;
        let (mut pick, mut logp) = (want, 0.0);
        if let Some(seed) = self.notes.as_mut().filter(|_| listens).and_then(|n| n.explore.as_mut()) {
            let mut rng = Rng(*seed);
            let most = top.max(if stop { 0.0 } else { top });
            let sum: f32 = y.iter().map(|v| (v - most).exp()).sum::<f32>() + if stop { (-most).exp() } else { 0.0 };
            let mut at = (rng.next() >> 40) as f32 / 16_777_216.0 * sum;
            *seed = rng.0;
            pick = if stop { -1 } else { best };
            for (i, v) in y.iter().enumerate() { let q = (v - most).exp(); if at < q { pick = i as i32; break; } at -= q; }
            logp = (if pick < 0 { 0.0 } else { y[pick as usize] }) - most - sum.ln();
        } else if quits {
            pick = -1;
        } else if miss > 0 && kind <= MORE && y.len() + stop as usize > 1 && self.rng.below(1000) < miss {
            let n = y.len() as u32;
            pick = match kind {
                PLACE => { let k = self.rng.below(n - 1) as i32; k + (k >= want) as i32 }
                MORE => if self.rng.below(100) < rule.firm { 0 } else { -1 },
                _ => if self.rng.below(100) >= rule.bold { -1 }
                    else if manner && rule.shy > 0 {
                        // a worse attack, but none he shies away from
                        let other: Vec<usize> = (0..y.len()).filter(|&i| ok[i] && i as i32 != want).collect();
                        if other.is_empty() { want } else { other[self.rng.below(other.len() as u32) as usize] as i32 }
                    } else if want < 0 { self.rng.below(n) as i32 }
                    else if n > 1 { let k = self.rng.below(n - 1) as i32; k + (k >= want) as i32 } else { want },
            };
        }
        // one land is missing to a whole continent, and it is his for the taking
        if rule.reap > 0 && stop && self.played() > 0 && !(listens && self.notes.as_ref().is_some_and(|n| n.explore.is_some())) {
            let ripe = |l: &(u8, u8)| {
                let (a, d) = (l.0 as usize, l.1 as usize);
                let c = self.map.cont[d] as usize;
                s.of[s.me as usize][c & 31] as usize + 1 == self.map.cont_terr[c].len() && rule.reaps(self.armies[a], self.armies[d])
            };
            if pick < 0 || !ripe(&lands[pick as usize]) {
                let mut most = f32::NEG_INFINITY;
                for (i, l) in lands.iter().enumerate() { if y[i] > most && ripe(l) { most = y[i]; pick = i as i32; } }
            }
        }
        #[cfg(not(target_arch = "wasm32"))]
        if let Some(f) = self.force.as_mut() {
            if f.at < f.given.len() { pick = f.given[f.at]; f.at += 1; } else if let Some((last, seed)) = f.last.take() { pick = last; self.rng = Rng(seed); self.shuffle_unseen(); }
        }
        if listens {
            let mut state = [0f32; SEE_STATE];
            let judge = self.notes.as_ref().unwrap().judge;
            if judge { self.see_state(s, kind, conquered, &mut state); }
            let (turn, mark) = (self.turns, self.log.as_ref().map_or(0, |l| l.len()));
            let n = self.notes.as_mut().unwrap();
            n.list.push(Thought { seat: s.me, kind, sees: x.len() / y.len(), at: n.x.len(), first: n.y.len(), n: y.len(), pick, best, logp, turn, mark });
            n.x.extend_from_slice(x); n.y.extend_from_slice(y); n.lands.extend_from_slice(lands);
            if judge { n.state.extend_from_slice(&state); }
        }
        pick
    }

    /// how much of his restraint a player still has, of PATIENCE: all for twelve rounds, none after forty, so that every game ends
    fn patience(&self) -> u32 { 40u32.saturating_sub(self.played()).min(PATIENCE) }

    fn attacks(&self, p: u8) -> Vec<(u8, u8)> {
        let mut v = vec![];
        for a in 0..self.owner.len() {
            if self.owner[a] != p || self.armies[a] < 2 { continue; }
            for &d in self.around(p, a).iter() { if self.foe(p, self.owner[d as usize]) { v.push((a as u8, d)); } }
        }
        v
    }
    fn fronts(&self, p: u8) -> Vec<(u8, u8)> { (0..self.owner.len()).filter(|&t| self.owner[t] == p && self.has_enemy(t)).map(|t| (t as u8, t as u8)).collect() }

    fn seen_attacks(&self, s: &Sums, lands: &[(u8, u8)], target: usize, conquered: bool, sees: usize) -> Vec<f32> {
        let (mut x, mut all) = (Vec::with_capacity(lands.len() * sees), [0f32; SEE_ATTACK]);
        let round = if sees > 48 + AHEAD { Some(self.round(s)) } else { None };
        for l in lands {
            let (a, d) = (l.0 as usize, l.1 as usize);
            self.see_attack(s, a, d, target, conquered, &mut all[..48]);
            let force = (self.armies[a] as f32 - 1.0 - self.armies[d] as f32 * 0.9).max(0.0);
            let reach = if sees > 48 { Some(self.ahead(s, d, force, true, &mut all[48..48 + AHEAD])) } else { None };
            if let Some(r) = &round { self.table(s, r, d, Some(a), self.armies[a] - 1, &mut all[48 + AHEAD..48 + AHEAD + TABLE]); }
            if let Some(r) = reach.filter(|_| sees > 48 + AHEAD + TABLE) { let x = &mut all[48 + AHEAD + TABLE..]; x.fill(0.0); self.hunt(s, round.as_ref().unwrap(), Some(d), a, target, force, &r, x); }
            x.extend_from_slice(&all[..sees]);
        }
        x
    }
    fn seen_places(&self, s: &Sums, lands: &[(u8, u8)], target: usize, phase: u8, n: u32, conquered: bool, sees: usize) -> Vec<f32> {
        let (mut x, mut all) = (Vec::with_capacity(lands.len() * sees), [0f32; SEE_PLACE]);
        let round = if sees > 44 + AHEAD { Some(self.round(s)) } else { None };
        for l in lands {
            let t = l.1 as usize;
            self.see_place(s, t, target, phase, n, conquered, &mut all[..44]);
            let force = self.armies[t] as f32 + n as f32 - 1.0;
            let reach = if sees > 44 { Some(self.ahead(s, t, force, false, &mut all[44..44 + AHEAD])) } else { None };
            if let Some(r) = &round { self.table(s, r, t, None, self.armies[t] + n, &mut all[44 + AHEAD..44 + AHEAD + TABLE]); }
            if let Some(r) = reach.filter(|_| sees > 44 + AHEAD + TABLE) { let x = &mut all[44 + AHEAD + TABLE..]; x.fill(0.0); self.hunt(s, round.as_ref().unwrap(), None, t, target, force, &r, x); }
            x.extend_from_slice(&all[..sees]);
        }
        x
    }

    // === the turn ===
    pub(crate) fn deep_place(&mut self, p: u8, n: u32, target: usize, deep: &'a Deep) {
        let lands = self.fronts(p);
        if lands.is_empty() {
            if let Some(t) = (0..self.owner.len()).find(|&t| self.owner[t] == p) { self.armies[t] += n; self.note_place(p, t, n); }
            return;
        }
        let mut put: Vec<(usize, u32)> = vec![];
        let mut left = n;
        for k in (1..=4).rev() {
            let now = (left + k - 1) / k;
            if now == 0 { continue; }
            let s = self.sums(p);
            let see = self.eyes(p, SEE_PLACE, deep.place.size[0]);
            let x = self.seen_places(&s, &lands, target, 0, now, false, see);
            let y = scores(&deep.place, &x, see);
            let i = if lands.len() == 1 { 0 } else { self.choose(PLACE, deep.rule, false, &lands, &x, &y, &s, false) as usize };
            let t = lands[i].0 as usize;
            self.armies[t] += now; left -= now;
            match put.iter_mut().find(|q| q.0 == t) { Some(q) => q.1 += now, None => put.push((t, now)) }
        }
        for (t, n) in put { self.note_place(p, t, n); }
    }

    /// how much is looked at: what his net hears, or all, when it is written down
    #[cfg(not(target_arch = "wasm32"))]
    fn eyes(&self, p: u8, all: usize, hears: usize) -> usize { if self.notes.as_ref().is_some_and(|n| n.wide && n.seats >> p & 1 == 1) { all } else { hears } }
    #[cfg(target_arch = "wasm32")]
    fn eyes(&self, _: u8, _: usize, hears: usize) -> usize { hears }

    /// the attack he would begin now; `quits`: he has had enough, whatever it is
    pub(crate) fn deep_attack(&mut self, p: u8, target: usize, conquered: bool, quits: bool, deep: &'a Deep) -> Option<(usize, usize)> {
        let lands = self.attacks(p);
        if lands.is_empty() { return None; }
        let s = self.sums(p);
        let see = self.eyes(p, SEE_ATTACK, deep.attack.size[0]);
        let x = self.seen_attacks(&s, &lands, target, conquered, see);
        let y = scores(&deep.attack, &x, see);
        let i = self.choose(ATTACK, deep.rule, quits, &lands, &x, &y, &s, conquered);
        if i < 0 { None } else { Some((lands[i as usize].0 as usize, lands[i as usize].1 as usize)) }
    }

    /// the last army of `to` has fallen: how many stay behind in `from` (`dice`: so many must move in)
    fn deep_keep(&mut self, from: usize, to: usize, dice: u32, target: usize, deep: &'a Deep) -> u32 {
        let p = self.owner[from];
        let others = self.around(p, from).iter().any(|&o| o as usize != to && self.foe(p, self.owner[o as usize]));
        if !others || self.armies[from] <= dice + 1 { return 1; }
        let his = self.owner[to];
        self.owner[to] = p; self.armies[to] = dice; self.armies[from] -= dice;
        let s = self.sums(p);
        let lands = [(from as u8, to as u8), (from as u8, from as u8)];
        let free = self.armies[from] - 1;
        let see = self.eyes(p, SEE_PLACE, deep.place.size[0]);
        let x = self.seen_places(&s, &lands, target, 1, free, true, see);
        let y = scores(&deep.place, &x, see);
        let stays = self.choose(MOVE, Rule { rush: deep.rule.rush, ..Rule::default() }, false, &lands, &x, &y, &s, true) == 1;
        self.owner[to] = his; self.armies[to] = 0; self.armies[from] += dice;
        if stays { u32::MAX } else { 1 }
    }

    /// from the first attack on (the armies are placed)
    pub(crate) fn deep_turn(&mut self, p: u8, target: usize, deep: &'a Deep) {
        self.note_phase(1);
        let mut conquered = false;
        let (rule, calm) = (deep.rule, self.patience());
        let most = if rule.first > 0 && self.played() == 0 { rule.first } else { u32::MAX };
        let mut taken = 0;
        let mut quits = rule.idle > 0 && self.rng.below(1000) < rule.idle * calm / PATIENCE;
        'turn: for _ in 0..400 {
            let Some((from, to)) = self.deep_attack(p, target, conquered, quits, deep) else { break };
            let foe = self.owner[to] as usize;
            loop {
                // large armies roll a while before they think again
                let mut fell = false;
                for _ in 0..std::cmp::max(1, self.armies[from].min(self.armies[to]) / 8) {
                    if self.armies[from] < 2 { break; }
                    fell = self.roll_for(from, to, |g, dice| g.deep_keep(from, to, dice, target, deep));
                    if fell { break; }
                }
                if fell {
                    conquered = true;
                    taken += 1;
                    quits = taken >= most || rule.quit > 0 && self.rng.below(1000) < rule.quit * calm / PATIENCE;
                    if self.count(foe as u8) == 0 && self.defeated(p, foe, target) { break 'turn; }
                    break;
                }
                if self.armies[from] < 2 { break; }
                let s = self.sums(p);
                let lands = [(from as u8, to as u8)];
                let see = self.eyes(p, SEE_ATTACK, deep.attack.size[0]);
                let x = self.seen_attacks(&s, &lands, target, conquered, see);
                let y = scores(&deep.attack, &x, see);
                if self.choose(MORE, deep.rule, false, &lands, &x, &y, &s, conquered) < 0 { break; }
            }
        }
        if self.winner != NONE { self.turns += 1; self.note_over(); return; }
        self.note_phase(2);
        self.deep_march(p, target, conquered, deep);
        self.end_turn(conquered);
    }

    /// who arrives does not march on
    fn deep_march(&mut self, p: u8, target: usize, conquered: bool, deep: &'a Deep) {
        let n = self.owner.len();
        let mut dist = vec![u32::MAX; n];
        let lands = self.fronts(p);
        if lands.is_empty() { return; }
        let mut queue: Vec<usize> = lands.iter().map(|l| l.0 as usize).collect();
        for &t in &queue { dist[t] = 0; }
        // the way to the front is walked backwards: who may go from o to t. Where every way goes both ways (all our maps) that is adj itself
        let mut back: Vec<Vec<u8>> = vec![vec![]; n];
        for o in (0..n).filter(|&o| self.owner[o] == p) { for &t in self.around(p, o).iter() { back[t as usize].push(o as u8); } }
        let mut i = 0;
        while i < queue.len() {
            let t = queue[i]; i += 1;
            for &o in &back[t] { let o = o as usize; if self.owner[o] == p && dist[o] == u32::MAX { dist[o] = dist[t] + 1; queue.push(o); } }
        }
        let s = self.sums(p);
        let k = self.eyes(p, SEE_PLACE, deep.place.size[0]);
        let seen = self.seen_places(&s, &lands, target, 2, 0, conquered, k);
        let score = scores(&deep.place, &seen, k);
        let mut at = vec![usize::MAX; n];
        for (i, l) in lands.iter().enumerate() { at[l.0 as usize] = i; }
        let free: Vec<u32> = (0..n).map(|t| if self.owner[t] == p && dist[t] != u32::MAX { self.armies[t] - 1 } else { 0 }).collect();
        let mut out = vec![];
        for t in 0..n {
            if free[t] == 0 { continue; }
            if dist[t] > 1 {                                    // behind the lines: the shortest way
                if let Some(&o) = self.around(p, t).iter().find(|&&o| self.owner[o as usize] == p && dist[o as usize] + 1 == dist[t]) { out.push((t, o as usize, free[t])); }
                continue;
            }
            let mut to: Vec<(u8, u8)> = if dist[t] == 0 { vec![(t as u8, t as u8)] } else { vec![] };
            for &o in self.around(p, t).iter() { if at[o as usize] != usize::MAX { to.push((t as u8, o)); } }
            if to.is_empty() { continue; }
            let mut pick = 0;
            if to.len() > 1 {
                let (mut x, mut y) = (vec![], vec![]);
                for l in &to { let i = at[l.1 as usize]; x.extend_from_slice(&seen[i * k..(i + 1) * k]); y.push(score[i]); }
                pick = self.choose(MARCH, Rule::default(), false, &to, &x, &y, &s, conquered) as usize;
            }
            let o = to[pick].1 as usize;
            if o != t { out.push((t, o, free[t])); }
        }
        for (t, o, n) in out { self.armies[t] -= n; self.armies[o] += n; self.note_march(t, o, n); }
    }

    // === teachers ===
    // a player of the older kind is watched with these eyes, so that a new net can learn to choose as he did. Nothing is changed
    fn watch(&mut self, p: u8, kind: u8, lands: Vec<(u8, u8)>, x: Vec<f32>, pick: i32, s: &Sums, conquered: bool) {
        if lands.len() + (kind != PLACE) as usize <= 1 { return; }
        let mut state = [0f32; SEE_STATE];
        self.see_state(s, kind, conquered, &mut state);
        let turn = self.turns;
        let n = self.notes.as_mut().unwrap();
        n.list.push(Thought { seat: p, kind, sees: x.len() / lands.len().max(1), at: n.x.len(), first: n.y.len(), n: lands.len(), pick, best: pick, logp: 0.0, turn, mark: 0 });
        n.x.extend(x); n.y.extend(lands.iter().map(|_| 0.0)); n.lands.extend(lands);
        if n.judge { n.state.extend_from_slice(&state); }
    }
    fn watched(&self, p: u8) -> bool { self.notes.as_ref().is_some_and(|n| n.judge && n.seats >> p & 1 == 1) }
    pub(crate) fn watch_place(&mut self, p: u8, n: u32, target: usize, to: usize) {
        if !self.watched(p) { return; }
        let (s, lands) = (self.sums(p), self.fronts(p));
        let x = self.seen_places(&s, &lands, target, 0, n, false, SEE_PLACE);
        let pick = lands.iter().position(|l| l.0 as usize == to).map_or(0, |i| i as i32);
        self.watch(p, PLACE, lands, x, pick, &s, false);
    }
    pub(crate) fn watch_attack(&mut self, p: u8, target: usize, conquered: bool, to: Option<(usize, usize)>) {
        if !self.watched(p) { return; }
        let (s, lands) = (self.sums(p), self.attacks(p));
        let x = self.seen_attacks(&s, &lands, target, conquered, SEE_ATTACK);
        let pick = to.and_then(|(a, d)| lands.iter().position(|l| (l.0 as usize, l.1 as usize) == (a, d))).map_or(-1, |i| i as i32);
        self.watch(p, ATTACK, lands, x, pick, &s, conquered);
    }
    pub(crate) fn watch_more(&mut self, p: u8, target: usize, conquered: bool, at: (usize, usize), go: bool) {
        if !self.watched(p) || self.armies[at.0] < 2 { return; }
        let (s, lands) = (self.sums(p), vec![(at.0 as u8, at.1 as u8)]);
        let x = self.seen_attacks(&s, &lands, target, conquered, SEE_ATTACK);
        self.watch(p, MORE, lands, x, go as i32 - 1, &s, conquered);
    }
}

fn scores(net: &Mlp, x: &[f32], sees: usize) -> Vec<f32> { x.chunks_exact(sees).map(|x| net.run(&x[..net.size[0]])).collect() }

#[cfg(test)]
mod tests {
    use crate::{play::Session, Map};
    /// the likelihood of a set, with my cards and some nobody has shown me
    #[test]
    fn a_set_after_the_hunt() {
        let map = Map::parse(include_str!("../data/worldmap.txt")).unwrap();
        let mut g = Session::new(&map, 1, vec![false; 3], vec![None; 3]).game;
        let of = |g: &crate::Game, k: u8| (0..42u8).find(|&c| g.card_kind(c) == k).unwrap();
        let (a, b, c) = (of(&g, 0), of(&g, 1), of(&g, 2));
        for (hand, more, want) in [(vec![], 2, 0.0), (vec![a, b], 1, 1.0 / 3.0), (vec![a, b, c], 0, 1.0), (vec![a, a, b], 2, 1.0), (vec![a, b], 2, 7.0 / 9.0), (vec![a], 1, 0.0), (vec![42, a], 1, 1.0)] {
            g.hands[0] = hand.clone();
            assert!((g.set_with(0, more) - want).abs() < 1e-6, "{:?} and {}: {}", hand, more, g.set_with(0, more));
        }
    }

    /// a way that goes one way only: armies behind the front march where they may go, never where only the way back leads (it used to panic)
    #[test]
    fn a_march_on_one_way_ways() {
        let net = crate::net::Net::parse(include_str!("../../web/static/nets/zero-5.net")).unwrap();
        let deep = net.deep.as_ref().unwrap();
        let mut map = Map::parse("C 0 2 All\nT 0 0 a\nT 1 0 b\nT 2 0 c\nT 3 0 d\nA 0 1\nA 1 2\nA 2 3\n").unwrap();
        // 0 - 1 - 2 | 3, 3 the enemy's; `from`, `to`: the one way between 1 and 2
        for (from, to, moves) in [(2usize, 1usize, false), (1, 2, true)] {
            map.adj[1].retain(|&o| o != 2); map.adj[2].retain(|&o| o != 1);
            map.adj[from].push(to as u8); map.adj[from].sort_unstable();
            let mut g = crate::Game::new(&map, 5, 2);
            g.owner = vec![0, 0, 0, 1]; g.armies = vec![1, 9, 3, 3];
            g.deep_march(0, 0, false, deep);
            assert_eq!(g.armies[1] == 1, moves, "{} to {}: {:?}", from, to, g.armies);
            assert_eq!(g.armies.iter().sum::<u32>(), 16);
            map.adj[1] = vec![0, 2]; map.adj[2] = vec![1, 3];
        }
    }

}
