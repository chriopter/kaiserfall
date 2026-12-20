//! The council: a player that thinks ahead. It asks several small nets how they would play the turn and tries every
//! answer on copies of the game before it chooses (Game::step, `council`).
use crate::net::Net;
use crate::{Game, Rng, NONE};

/// a player that thinks ahead: the small nets it asks, how many games it imagines per answer at first, and how many
/// places for its new armies it considers
pub struct Council<'a> { pub nets: Vec<&'a Net>, pub games: u64, pub places: usize }
/// how far each of those games goes on, in rounds
const COUNCIL_ROUNDS: u32 = 5;

impl<'a> Game<'a> {
    /// how should this turn be played: by whom, and where do the new armies go? Every answer is tried on copies of the
    /// game with dice of their own, which then go on for a few rounds; the half that ends worse drops out, the rest
    /// is tried more often, until one is left. The copies' dice say nothing about the real ones: this is foresight, not a look
    /// into the future
    pub(crate) fn advise(&mut self, asked: &'a Council<'a>) -> (Option<&'a Net>, Option<usize>) {
        let council = &asked.nets;
        let me = self.cur as u8;
        let base = self.rng.next();
        // the places: where the enemy stands, the strongest pressure first; None: as the adviser likes it
        let mut front: Vec<(i64, usize)> = (0..self.owner.len()).filter(|&t| self.owner[t] == me && self.has_enemy(t)).map(|t| {
            let foes: i64 = self.map.adj[t].iter().filter(|&&o| self.foe(me, self.owner[o as usize])).map(|&o| self.armies[o as usize] as i64).sum();
            (self.armies[t] as i64 * 2 - foes, t)
        }).collect();
        front.sort_by(|a, b| b.0.cmp(&a.0).then(a.1.cmp(&b.1)));
        front.truncate(asked.places);
        let mut tries: Vec<(i64, Option<&'a Net>, Option<usize>)> = vec![(0, None, None)];
        for &n in council { tries.push((0, Some(n), None)); }
        for &(_, t) in &front { for &n in council.iter().take(2) { tries.push((0, Some(n), Some(t))); } }
        let (mut from, mut games) = (0u64, asked.games);
        while tries.len() > 1 {
            for (score, net, plan) in tries.iter_mut() {
                for k in from..from + games { *score += self.imagine(me, *net, *plan, council[0], base.wrapping_add(k.wrapping_mul(0x9E37_79B9_7F4A_7C15))); }
            }
            tries.sort_by(|a, b| b.0.cmp(&a.0));           // a stable order: the same on every client
            tries.truncate(std::cmp::max(1, tries.len() / 2));
            from += games;
            games *= 2;
        }
        (tries[0].1, tries[0].2)
    }

    /// one game of the council's: this turn as proposed, some rounds more -> how it looks for `me`, 0 to 1000
    fn imagine(&self, me: u8, net: Option<&'a Net>, plan: Option<usize>, other: &'a Net, seed: u64) -> i64 {
        let mut g = self.copy();
        g.rng = Rng(seed);
        for s in 0..g.players { g.nets[s] = Some(other); }
        g.nets[me as usize] = net;
        g.plan = plan;
        g.step();
        g.nets[me as usize] = Some(other);
        g.max_turns = g.turns + COUNCIL_ROUNDS * g.players as u32;
        while g.winner == NONE && g.alive[me as usize] && g.turns + 1 < g.max_turns { g.step(); }
        if g.winner != NONE { return if g.foe(me, g.winner) { 0 } else { 1000 }; }
        if !g.alive[me as usize] { return 0; }
        let (mut mine, mut all) = (0i64, 0i64);
        for t in 0..g.owner.len() { let v = 2 + g.armies[t].min(60) as i64; all += v; if !g.foe(me, g.owner[t]) { mine += v; } }
        for p in 0..g.players as u8 { if g.alive[p as usize] { let v = 4 * g.reinforcements(p) as i64; all += v; if !g.foe(me, p) { mine += v; } } }
        900 * mine / all.max(1)
    }
}
