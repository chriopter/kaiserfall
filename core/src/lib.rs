//! The rules core: the map, the rules with cards, the computer players. No I/O, no threads: a game of the built-in
//! computer players is a pure function of (map, seed, players) in whole numbers only, so the Python reference
//! (core/reference/engine.py) must reach the same state hash for every seed. Any change here is made there too, in
//! the same order of random draws. A seat may be given a neural player instead (src/net.rs, `Game::nets`): it
//! replaces the two scoring rules, draws no random numbers for them and is not part of the reference.
//! A human seat plays through the action interface (src/play.rs), which also defines the log of what happened
//! (`Game::log`, off unless asked for: the notes below change no state and draw no random numbers).
//!
//!   Game::new ── deal the territories, place the start armies, shuffle the deck
//!       │
//!       ▼
//!   step(): one player's turn
//!     trade card sets ─▶ reinforce ─▶ attack (3 dice against 2; a conquest moves in; an eliminated player's
//!     cards are taken, five or more in hand must be traded at once) ─▶ fortify (every army behind the lines
//!     may march one territory) ─▶ a card if a territory fell
//!       │
//!       ▼
//!   winner: the last player alive, or after MAX_TURNS the one with the most territories
//!
//! === random === map === cards === game === computer player === turn === result ===

pub mod council;
#[cfg(not(target_arch = "wasm32"))]
pub mod foresee;                     // the trainer's alone: the browser's core knows nothing of it
pub mod learn;
pub mod mind;
pub mod net;
pub mod play;

// === random ===
/// splitmix64: small, fast, the same in every language
pub struct Rng(pub u64);

impl Rng {
    pub fn next(&mut self) -> u64 {
        self.0 = self.0.wrapping_add(0x9E37_79B9_7F4A_7C15);
        let mut z = self.0;
        z = (z ^ (z >> 30)).wrapping_mul(0xBF58_476D_1CE4_E5B9);
        z = (z ^ (z >> 27)).wrapping_mul(0x94D0_49BB_1331_11EB);
        z ^ (z >> 31)
    }

    /// 0..n from the top 31 bits
    pub fn below(&mut self, n: u32) -> u32 {
        ((self.next() >> 33) % n as u64) as u32
    }

    fn shuffle(&mut self, v: &mut [u8]) {
        for i in (1..v.len()).rev() {
            let j = self.below(i as u32 + 1) as usize;
            v.swap(i, j);
        }
    }
}

// === map ===
pub struct Map {
    pub names: Vec<String>,
    pub cont: Vec<u8>,
    pub adj: Vec<Vec<u8>>,
    pub cont_names: Vec<String>,
    pub bonus: Vec<u32>,
    pub cont_terr: Vec<Vec<u8>>,
    /// what a territory costs its owner every turn (a bridge's troll, a swamp); 0 on almost all, and on every map before December 2026
    pub toll: Vec<u32>,
    /// a start position (play.rs, `Session::scenario`): the sides in seat order, and who holds what with how many
    /// armies as (territory, side, armies); both empty on a map without one
    pub sides: Vec<String>,
    pub holders: Vec<(u8, u8, u32)>,
}

impl Map {
    /// core/data/<map>.txt: `C <id> <bonus> <name>`, `T <id> <continent> <name>`, `A <a> <b>`, `O <a> <b>` (a border only
    /// from a to b: a leap down, a catapult), `V <territory> <armies>` (its toll), and for a start
    /// position `S <side> <name>`, `H <territory> <side> <armies>`
    pub fn parse(text: &str) -> Result<Map, String> {
        let mut m = Map { names: vec![], cont: vec![], adj: vec![], cont_names: vec![], bonus: vec![], cont_terr: vec![], toll: vec![], sides: vec![], holders: vec![] };
        for (no, line) in text.lines().enumerate() {
            if line.is_empty() || line.starts_with('#') { continue; }
            let mut it = line.splitn(4, ' ');
            let kind = it.next().unwrap_or("");
            let a: usize = it.next().and_then(|s| s.parse().ok()).ok_or(format!("line {}: bad id", no + 1))?;
            if kind == "S" {
                if a != m.sides.len() { return Err(format!("line {}: side out of order", no + 1)); }
                m.sides.push(line.splitn(3, ' ').nth(2).unwrap_or("").to_string());
                continue;
            }
            let b: usize = it.next().and_then(|s| s.parse().ok()).ok_or(format!("line {}: bad number", no + 1))?;
            match kind {
                "C" => { m.cont_names.push(it.next().unwrap_or("").to_string()); m.bonus.push(b as u32); m.cont_terr.push(vec![]); }
                "T" => {
                    if a != m.names.len() || b >= m.bonus.len() { return Err(format!("line {}: territory out of order", no + 1)); }
                    m.names.push(it.next().unwrap_or("").to_string()); m.cont.push(b as u8); m.adj.push(vec![]); m.toll.push(0);
                    m.cont_terr[b].push(a as u8);
                }
                "V" => { *m.toll.get_mut(a).ok_or(format!("line {}: unknown territory", no + 1))? = b as u32; }
                "A" | "O" => {
                    if a >= m.names.len() || b >= m.names.len() { return Err(format!("line {}: unknown territory", no + 1)); }
                    m.adj[a].push(b as u8); if kind == "A" { m.adj[b].push(a as u8); }
                }
                "H" => {
                    let armies: u32 = it.next().and_then(|s| s.trim().parse().ok()).filter(|&n| n > 0).ok_or(format!("line {}: bad armies", no + 1))?;
                    if a >= m.names.len() || b >= m.sides.len() || m.holders.iter().any(|h| h.0 as usize == a) { return Err(format!("line {}: bad holder", no + 1)); }
                    m.holders.push((a as u8, b as u8, armies));
                }
                _ => return Err(format!("line {}: unknown record", no + 1)),
            }
        }
        if m.names.is_empty() || m.names.len() > 200 { return Err(format!("{} territories: 1 to 200", m.names.len())); }
        for a in m.adj.iter_mut() { a.sort_unstable(); }
        Ok(m)
    }
}

// === cards ===
/// one card per territory, the three kinds in equal numbers dealt at setup, and one wild card per 15 territories
/// begun; a card id past the territories is a wild card
const WILD: u8 = 3;
const SET_VALUES: [u32; 4] = [4, 6, 8, 10];

fn is_set(a: u8, b: u8, c: u8) -> bool {
    a == WILD || b == WILD || c == WILD || (a == b && b == c) || (a != b && b != c && a != c)
}

/// the n-th set traded in the game, whoever trades it, is worth 4, 6, 8, 10 and then 5 more each time
pub fn set_value(trades: u32) -> u32 {
    if (trades as usize) < SET_VALUES.len() { SET_VALUES[trades as usize] } else { 15 + 5 * (trades - 4) }
}

/// the rows a table chooses from: 1: 4 6 8 10 15 20 … · 2: always 5 · 3: 2 2 3 3 4 4 … · 4: 5 10 15 20 … ·
/// 5: a game without cards (NO_CARDS), a set is worth nothing · 101 to 200: 5, and with every set 1 to 100 per cent more, for forty sets at most (web/static/site/bonus.js: the same sums)
pub const NO_CARDS: u32 = 5;
pub fn set_worth(series: u32, trades: u32) -> u32 {
    match series { 2 => 5, 3 => 2 + trades / 2, 4 => 5 * (trades + 1), NO_CARDS => 0, 101..=200 => swell(5, series - 100, trades.min(40)), _ => set_value(trades) }
}

/// `base` with `percent` more, `times` over. Whole numbers only, so every client gets the same
fn swell(base: u32, percent: u32, times: u32) -> u32 {
    let mut f: u64 = 1_000_000;
    for _ in 0..times { f = f * (100 + percent as u64) / 100; }
    ((base as u64 * f + 500_000) / 1_000_000) as u32
}

/// how the lands' own armies grow, out of the same number (bits 21 to 27)
pub fn levy(bonus: u32) -> u32 { (bonus >> 21 & 127).min(103) }

/// a table's choice as it is sent and saved, the growth in the first byte and the cards' row in the second; what there is
/// not becomes the nearest below
pub fn chosen(bonus: u32) -> (u32, u32) {
    let series = bonus >> 8 & 255;
    ((bonus & 255).min(103), if series > 100 { series.min(200) } else { series.min(NO_CARDS) })
}

/// the armies a late seat gets on top, in steps of territories / 30 (one army on a map below 60 lands): the second of two
/// players eight steps, else one step more per seat from the third on. Every game begun before 2026-12-20, and every
/// game whose bonus word does not ask for EVEN
pub fn seat_bonus(seat: usize, players: usize, territories: usize) -> u32 {
    let step = std::cmp::max(1, territories as u32 / 30);
    if players == 2 { if seat == 1 { 8 * step } else { 0 } } else { step * (seat as u32).saturating_sub(1) }
}

/// the stronger make-up for a late seat, in the same steps, by the number of players (games begun since 2026-12-20 that
/// ask for it: Game::deal). Measured with the six computer players (core/src/bin/even.rs, mixed tables and Zero alone, our
/// maps and worlds): with it every seat wins within a point of 1/n. The old one left the first of three 38 % against Zero;
/// for two, five and six it was even already and stays
pub const EVEN: [&[u32]; 7] = [&[], &[], &[0, 8], &[0, 3, 5], &[0, 1, 3, 4], &[0, 0, 1, 2, 3], &[0, 0, 1, 2, 3, 4]];

/// the late seats' armies on top: the old make-up, or the stronger one
pub fn late_armies(seat: usize, players: usize, territories: usize, even: bool) -> u32 {
    if !even { return seat_bonus(seat, players, territories); }
    std::cmp::max(1, territories as u32 / 30) * EVEN[players][seat]
}

/// who begins, drawn by the seed from the seats that play. A random state of its own: the deal of a seed stays as it is
pub fn starter(seed: u64, playing: &[usize]) -> usize { playing[Rng(seed ^ 0x4245_4749_4E4E_4552).below(playing.len() as u32) as usize] }

// === game ===
pub const MAX_TURNS: u32 = 5000;
const START_ARMIES: [u32; 7] = [0, 0, 40, 35, 30, 25, 20];
pub const NONE: u8 = 255;

pub struct Game<'a> {
    pub map: &'a Map,
    pub players: usize,
    pub owner: Vec<u8>,
    pub armies: Vec<u32>,
    pub alive: Vec<bool>,
    pub hands: Vec<Vec<u8>>,
    pub deck: Vec<u8>,
    pub kinds: Vec<u8>,
    pub cards: u8,
    pub trades: u32,
    pub cur: usize,
    pub turns: u32,
    pub winner: u8,
    pub rng: Rng,
    /// a neural player per seat, or None: the built-in computer player
    pub nets: Vec<Option<&'a net::Net>>,
    /// per seat the council it asks before every turn (council.rs), or None
    pub council: Vec<Option<&'a council::Council<'a>>>,
    /// where the next armies go, all of them (the council's choice); taken by the next placement
    pub plan: Option<usize>,
    /// the game ends by territories after this many turns (training uses a short limit)
    pub max_turns: u32,
    /// per cent by which the continents' bonuses and the card sets gain in worth every round; 0: never (the simulation,
    /// the trainer, every game begun before this existed). 101, 102, 103: no per cent, but one army more every fifth, every
    /// second, every round
    pub growth: u32,
    /// how what the lands themselves bring (one army for every three, at least three) grows: the same steps as `growth`
    pub levy: u32,
    /// what the sets of cards bring (set_worth): 0 the row every game had before 2026-12-15, grown like the continents;
    /// else a row of its own, which nothing grows
    pub series: u32,
    /// the one army that must stay may march too once others have arrived (games begun since 2026-12-15)
    pub relief: bool,
    /// the rounds are counted as they are played (games begun since the table chooses its rules): a round is over when the
    /// turn comes back to the front of the table. Without it a round is as many turns as there are seats, the fallen and
    /// the garrisons among them, so it lasts longer the fewer are left
    pub rounds: bool,
    /// a land taken needs one army to move in, not as many as rolled, and who drives an enemy out may trade a set at once, with fewer
    /// than five cards too (games begun since 2026-12-17)
    pub spoils: bool,
    /// allies do not stand in each other's way (games begun since 2026-12-23; `share`, `around`): a continent that is all theirs
    /// brings its bonus, divided by the lands each holds, and one land of an ally's may be crossed by an attack or a march
    pub bond: bool,
    /// who had the first turn: seat 0, or whoever was drawn (games begun since 2026-12-24; `starter`). A round begins with him
    pub first: usize,
    /// the rounds played to the end, where they are counted
    pub round: u32,
    /// per seat the side it fights for: seats of one side do not attack each other and win together. Everybody for
    /// himself (seat p is side p): the game as it always was
    pub team: Vec<u8>,
    /// what happened, action by action (play.rs); None: nothing is recorded (the simulation, the trainer)
    pub log: Option<Vec<play::Event>>,
    /// rolls of dice so far in this run (not saved): whoever measures sees who attacked
    pub rolls: u64,
    /// one choice to come is given and has dice of its own (foresee.rs), for the teacher
    #[cfg(not(target_arch = "wasm32"))]
    pub force: Option<foresee::Force>,
    /// built-in players who play like people for fun (foresee.rs), for whoever measures
    #[cfg(not(target_arch = "wasm32"))]
    pub casual: Option<foresee::Casual>,
    /// what the nets weighed and chose (mind.rs), for the CPU Coach and the trainer; None: nobody asks
    pub notes: Option<Box<mind::Notes>>,
}

impl<'a> Game<'a> {
    pub fn new(map: &'a Map, seed: u64, players: usize) -> Game<'a> {
        let n = map.names.len();
        Game::deal(map, seed, players, &(0..players).map(|p| seat_bonus(p, players, n)).collect::<Vec<_>>())
    }

    /// the random deal with `extra` armies per seat on top of the start's (late_armies)
    pub fn deal(map: &'a Map, seed: u64, players: usize, extra: &[u32]) -> Game<'a> {
        assert!((2..=6).contains(&players), "2 to 6 players");
        let n = map.names.len();
        let mut g = Game {
            map, players, owner: vec![0; n], armies: vec![1; n], alive: vec![true; players], hands: vec![vec![]; players],
            deck: vec![], kinds: vec![], cards: 0, trades: 0, cur: 0, turns: 0, winner: NONE, rng: Rng(seed),
            nets: vec![None; players], council: vec![None; players], plan: None, max_turns: MAX_TURNS, growth: 0, levy: 0, series: 0, relief: false, rounds: false, spoils: false, bond: false, first: 0, round: 0, team: (0..players as u8).collect(), log: None, rolls: 0, #[cfg(not(target_arch = "wasm32"))] force: None, #[cfg(not(target_arch = "wasm32"))] casual: None, notes: None,
        };
        let mut order: Vec<u8> = (0..n as u8).collect();
        g.rng.shuffle(&mut order);
        for (i, &t) in order.iter().enumerate() { g.owner[t as usize] = (i % players) as u8; }
        // the start armies: one each in turn, on a random territory of one's own
        let mut left: Vec<u32> = (0..players).map(|p| (START_ARMIES[players] + extra[p]).saturating_sub(g.count(p as u8))).collect();
        // (on a map so large that one holds more lands than the start gives, he has one army on each and nothing more)
        while left.iter().any(|&l| l > 0) {
            for p in 0..players {
                if left[p] == 0 { continue; }
                let own = g.owned(p as u8);
                let t = own[g.rng.below(own.len() as u32) as usize] as usize;
                g.armies[t] += 1; left[p] -= 1;
            }
        }
        g.make_deck();
        g
    }

    /// the cards: a kind per territory, the wild cards, the deck shuffled
    fn make_deck(&mut self) {
        let n = self.owner.len();
        // the three kinds in equal numbers (a remainder goes to the first kinds), dealt to the territories by a shuffle
        let mut kinds: Vec<u8> = (0..n).map(|i| (i % 3) as u8).collect();
        self.rng.shuffle(&mut kinds);
        self.kinds = kinds;
        self.cards = (n + (n + 14) / 15) as u8;
        let mut deck: Vec<u8> = (0..self.cards).collect();
        self.rng.shuffle(&mut deck);
        self.deck = deck;
    }

    pub fn owned(&self, p: u8) -> Vec<u8> {
        (0..self.owner.len() as u8).filter(|&t| self.owner[t as usize] == p).collect()
    }

    pub fn count(&self, p: u8) -> u32 {
        self.owner.iter().filter(|&&o| o == p).count() as u32
    }

    /// continent `c` is all his; with `bond` all his side's
    pub fn owns_continent(&self, p: u8, c: usize) -> bool { self.held(p, c) == self.map.cont_terr[c].len() }

    /// how many lands of continent `c` count for him: his own, with `bond` his allies' too
    pub fn held(&self, p: u8, c: usize) -> usize {
        self.map.cont_terr[c].iter().filter(|&&t| { let o = self.owner[t as usize]; o == p || self.bond && !self.foe(p, o) }).count()
    }

    /// what continent `c` brings seat `p`: the bonus of a whole one. Held by several allies it is divided by the lands of each,
    /// rounded down, and what is left over goes to who holds most of it (of equals the first seat): the sum stays the bonus
    /// (web/static/game-core.js bonusShare() is the same)
    pub fn share(&self, p: u8, c: usize) -> u32 {
        if !self.owns_continent(p, c) { return 0; }
        let (all, bonus) = (self.map.cont_terr[c].len() as u64, self.grown(self.map.bonus[c]) as u64);
        let mut lands = [0u64; 9];
        for &t in &self.map.cont_terr[c] { lands[self.owner[t as usize] as usize] += 1; }
        let most = (0..9).rev().max_by_key(|&q| lands[q]).unwrap();
        let part = |q: usize| bonus * lands[q] / all;
        (part(p as usize) + if most == p as usize { bonus - (0..9).map(part).sum::<u64>() } else { 0 }) as u32
    }

    /// seat `o` fights on the side of `p`, and is another
    fn friend(&self, p: u8, o: u8) -> bool { o != p && !self.foe(p, o) }

    /// the lands p's armies in `t` get to: the neighbours; with `bond` also what lies beyond one land of an ally's
    pub fn around(&self, p: u8, t: usize) -> std::borrow::Cow<'a, [u8]> {
        let map: &'a Map = self.map;
        let near: &'a [u8] = &map.adj[t];
        if !self.bond || !near.iter().any(|&x| self.friend(p, self.owner[x as usize])) { return near.into(); }
        let mut all = near.to_vec();
        for &x in near {
            if !self.friend(p, self.owner[x as usize]) { continue; }
            for &o in &map.adj[x as usize] { if o as usize != t && !all.contains(&o) { all.push(o); } }
        }
        all.sort_unstable();
        all.into()
    }

    /// the rounds played so far
    pub fn played(&self) -> u32 { if self.rounds { self.round } else { self.turns / self.players as u32 } }

    /// what `base` armies are worth in this round: `growth` per cent more each round, or an army more in steps of rounds,
    /// for sixty rounds at most (web/static/site/bonus.js grown() is the same sum)
    pub fn grown(&self, base: u32) -> u32 { self.risen(base, self.growth) }
    fn risen(&self, base: u32, growth: u32) -> u32 {
        let rounds = self.played().min(60);
        match growth { 0 => base, 101 => base + rounds / 5, 102 => base + rounds / 2, 103 => base + rounds, g => swell(base, g, rounds) }
    }

    /// the armies the next set brings now
    pub fn next_set(&self) -> u32 { let n = set_worth(self.series, self.trades); if self.series == 0 { self.grown(n) } else { n } }

    /// the armies so many lands bring now
    pub fn levied(&self, lands: u32) -> u32 { self.risen(std::cmp::max(3, lands / 3), self.levy) }

    pub fn reinforcements(&self, p: u8) -> u32 {
        let mut n = self.levied(self.count(p) as u32);
        for c in 0..self.map.bonus.len() { n += self.share(p, c); }
        self.taxed(p, n)
    }

    /// what is left of `n` new armies after the tolls of his lands: three at least
    pub fn taxed(&self, p: u8, n: u32) -> u32 {
        let toll: u32 = self.map.toll.iter().zip(&self.owner).filter(|&(_, &o)| o == p).map(|(&t, _)| t).sum();
        if toll == 0 { n } else { n.saturating_sub(toll).max(3) }
    }

    /// seat `o` is an enemy of seat `p`
    pub fn foe(&self, p: u8, o: u8) -> bool { self.team[p as usize] != self.team[o as usize] }

    /// only one side is left
    fn one_side(&self) -> bool {
        let mut left = (0..self.players).filter(|&p| self.alive[p]).map(|p| self.team[p]);
        let first = left.next();
        left.all(|t| Some(t) == first)
    }

    fn has_enemy(&self, t: usize) -> bool {
        self.around(self.owner[t], t).iter().any(|&o| self.foe(self.owner[t], self.owner[o as usize]))
    }

    // --- cards ---
    fn kind(&self, card: u8) -> u8 {
        if card as usize >= self.owner.len() { WILD } else { self.kinds[card as usize] }
    }

    /// the best set in the hand: one without a wild card first, then the one with the most territories of one's own
    fn find_set(&self, p: usize) -> Option<(usize, usize, usize)> {
        let h = &self.hands[p];
        let n = self.owner.len();
        let (mut best, mut bs) = (None, -1i32);
        for i in 0..h.len() { for j in i + 1..h.len() { for k in j + 1..h.len() {
            let (a, b, c) = (self.kind(h[i]), self.kind(h[j]), self.kind(h[k]));
            if !is_set(a, b, c) { continue; }
            let mut score = if a != WILD && b != WILD && c != WILD { 10 } else { 0 };
            for &card in &[h[i], h[j], h[k]] {
                if (card as usize) < n && self.owner[card as usize] == p as u8 { score += 1; }
            }
            if score > bs { bs = score; best = Some((i, j, k)); }
        } } }
        best
    }

    /// trade the set in: its value in armies; two more go straight onto each of its territories one owns; the
    /// cards go back under the deck
    fn trade(&mut self, p: usize, set: (usize, usize, usize)) -> u32 {
        let cards = [self.hands[p][set.0], self.hands[p][set.1], self.hands[p][set.2]];
        self.hands[p].remove(set.2); self.hands[p].remove(set.1); self.hands[p].remove(set.0);
        let value = self.next_set();
        self.trades += 1;
        self.note_trade(p, cards, value);
        for &c in &cards {
            if (c as usize) < self.owner.len() && self.owner[c as usize] == p as u8 { self.armies[c as usize] += 2; }
            self.deck.insert(0, c);
        }
        value
    }

    /// the top card; an empty deck makes a new wild card; without cards there is none
    fn draw(&mut self, p: usize) {
        if self.series == NO_CARDS { return; }
        match self.deck.pop() {
            Some(card) => self.hands[p].push(card),
            None => { self.hands[p].push(self.cards); self.cards += 1; }
        }
        self.note_card(p);
    }

    // === computer player ===
    /// the continent a player works on: the one it owns the largest part of and not yet all. With sides none that an ally
    /// holds a part of: nobody takes it from him, so it would never be whole (the seats each for himself: nothing changes).
    /// With `bond` an ally's lands count, for it need not be in one hand
    fn target(&self, p: u8) -> usize {
        let (mut best, mut bs) = (0usize, -1i64);
        for c in 0..self.map.bonus.len() {
            if !self.bond && self.map.cont_terr[c].iter().any(|&t| { let o = self.owner[t as usize]; o != p && !self.foe(p, o) }) { continue; }
            let all = self.map.cont_terr[c].len() as i64;
            let own = self.held(p, c) as i64;
            if own == all { continue; }
            let score = (own * 1000 + 150 * self.map.bonus[c] as i64) / all;
            if score > bs { bs = score; best = c; }
        }
        best
    }

    /// reinforce: seven tenths on the best front, the rest on the second
    fn place(&mut self, p: u8, n: u32, target: usize) {
        if let Some(t) = self.plan.take() { if self.notes.is_some() { self.watch_place(p, n, target, t); } self.armies[t] += n; self.note_place(p as u8, t, n); return; }
        if n == 0 { return; }
        if let Some(deep) = self.nets[p as usize].and_then(|n| n.deep.as_ref()) { return self.deep_place(p, n, target, deep); }
        let (mut best, mut bs, mut second, mut ss) = (usize::MAX, i64::MIN, usize::MAX, i64::MIN);
        for t in 0..self.owner.len() {
            if self.owner[t] != p || !self.has_enemy(t) { continue; }
            let (mut threat, mut weakest, mut in_target, mut foes) = (0u32, u32::MAX, self.map.cont[t] as usize == target, 0u32);
            for &o in self.around(p, t).iter() {
                let o = o as usize;
                if !self.foe(p, self.owner[o]) { continue; }
                threat += self.armies[o]; weakest = weakest.min(self.armies[o]); foes += 1;
                if self.map.cont[o] as usize == target { in_target = true; }
            }
            let score = match self.nets[p as usize] {
                Some(net) => {
                    let c = self.map.cont[t] as usize;
                    let own = self.map.cont_terr[c].iter().filter(|&&x| self.owner[x as usize] == p).count();
                    let all = self.map.cont_terr[c].len();
                    (net.place(&[
                        (self.armies[t] as f32 / 20.0).min(2.0), (threat as f32 / 20.0).min(2.0), (weakest as f32 / 20.0).min(2.0),
                        in_target as u8 as f32, own as f32 / all as f32, self.map.bonus[c] as f32 / 7.0, foes as f32 / 6.0,
                        (own == all) as u8 as f32,
                    ]) * 1e6) as i64
                }
                None => (if in_target { 3000 } else { 0 }) + std::cmp::min(3000, threat as i64 * 1000 / self.armies[t] as i64)
                    + (if weakest < self.armies[t] { 1000 } else { 0 }) + self.rng.below(500) as i64,
            };
            if score > bs { second = best; ss = bs; best = t; bs = score; }
            else if score > ss { second = t; ss = score; }
        }
        if best == usize::MAX {
            if let Some(t) = (0..self.owner.len()).find(|&t| self.owner[t] == p) { self.armies[t] += n; self.note_place(p, t, n); }
            return;
        }
        if self.notes.is_some() { self.watch_place(p, n, target, best); }
        let first = (n * 7 + 9) / 10;
        self.armies[best] += first;
        self.armies[if second == usize::MAX { best } else { second }] += n - first;
        self.note_place(p, best, first);
        self.note_place(p, if second == usize::MAX { best } else { second }, n - first);
    }

    /// what the attack net sees of one possible attack
    fn attack_features(&self, a: usize, d: usize, target: usize, conquered: bool) -> [f32; net::A_IN] {
        let p = self.owner[a];
        let foe = self.owner[d];
        let c = self.map.cont[d] as usize;
        let all = self.map.cont_terr[c].len();
        let own = self.map.cont_terr[c].iter().filter(|&&x| self.owner[x as usize] == p).count();
        let (mut flank, mut exposed) = (0u32, 0u32);
        for &o in &self.map.adj[a] { if o as usize != d && self.foe(p, self.owner[o as usize]) { flank += self.armies[o as usize]; } }
        for &o in &self.map.adj[d] { if self.foe(p, self.owner[o as usize]) && o as usize != d { exposed += self.armies[o as usize]; } }
        let (aa, da) = (self.armies[a] as f32, self.armies[d] as f32);
        let foe_count = self.count(foe);
        [
            (aa / 20.0).min(2.0), (da / 20.0).min(2.0), ((aa - da) / 10.0).clamp(-2.0, 2.0), aa / (aa + da),
            (c == target) as u8 as f32, own as f32 / all as f32, (own + 1 == all) as u8 as f32,
            self.owns_continent(foe, c) as u8 as f32, self.map.bonus[c] as f32 / 7.0,
            foe_count as f32 / self.owner.len() as f32, (foe_count == 1) as u8 as f32,
            (self.hands[foe as usize].len() as f32 / 5.0).min(2.0),
            (flank as f32 / 20.0).min(2.0), (exposed as f32 / 20.0).min(2.0),
            conquered as u8 as f32, self.count(p) as f32 / self.owner.len() as f32,
        ]
    }

    fn die(&mut self) -> u32 { 1 + self.rng.below(6) }

    /// one roll: up to 3 dice against up to 2, the defender wins a tie. A conquest moves in all but `keep`
    /// armies (at least the dice rolled, with `spoils` one). -> the territory fell
    fn roll(&mut self, from: usize, to: usize, keep: u32) -> bool { self.roll_for(from, to, |_, _| keep) }

    /// the same, `keep` asked once the territory has fallen (with the least that must move in)
    fn roll_for(&mut self, from: usize, to: usize, keep: impl FnOnce(&mut Self, u32) -> u32) -> bool {
        self.rolls += 1;
        let na = std::cmp::min(3, self.armies[from] - 1) as usize;
        let nd = std::cmp::min(2, self.armies[to]) as usize;
        let before = (self.armies[from], self.armies[to], self.owner[to], self.rng.0);
        let (mut a, mut d) = ([0u32; 3], [0u32; 2]);
        for x in a.iter_mut().take(na) { *x = self.die(); }
        for x in d.iter_mut().take(nd) { *x = self.die(); }
        a[..na].sort_unstable_by(|x, y| y.cmp(x));
        d[..nd].sort_unstable_by(|x, y| y.cmp(x));
        for i in 0..std::cmp::min(na, nd) {
            if a[i] > d[i] { self.armies[to] -= 1; } else { self.armies[from] -= 1; }
        }
        if self.armies[to] > 0 { self.note_roll(from, to, before, (a, na), (d, nd), None); return false; }
        let least = if self.spoils { 1 } else { na as u32 };
        let keep = keep(self, least);
        let left = self.armies[from];
        let moved = std::cmp::max(std::cmp::min(least, left - 1), left.saturating_sub(std::cmp::max(1, keep)));
        self.owner[to] = self.owner[from];
        self.armies[to] = moved;
        self.armies[from] -= moved;
        self.note_roll(from, to, before, (a, na), (d, nd), Some(moved));
        true
    }

    // === turn ===
    /// the whole turn of the current player, then the next player's turn begins
    pub fn step(&mut self) {
        if self.winner != NONE { return; }
        if let Some(c) = self.council[self.cur] { let (net, plan) = self.advise(c); self.nets[self.cur] = net; self.plan = plan; }
        let p = self.cur as u8;
        let target = self.target(p);
        let mut n = self.reinforcements(p);
        while let Some(set) = self.find_set(self.cur) { n += self.trade(self.cur, set); }
        self.place(p, n, target);
        if let Some(deep) = self.nets[self.cur].and_then(|n| n.deep.as_ref()) { return self.deep_turn(p, target, deep); }

        // attack: the best odds first, while one side has a clear advantage
        self.note_phase(1);
        let mut conquered = false;
        #[cfg(not(target_arch = "wasm32"))]
        let casual = self.casual.filter(|c| c.seats >> p & 1 == 1);
        #[cfg(not(target_arch = "wasm32"))]
        let mut quits = casual.is_some_and(|c| self.rng.below(100) < c.idle);
        for _ in 0..200 {
            if self.winner != NONE { break; }
            #[cfg(not(target_arch = "wasm32"))]
            if quits { break; }
            let picked = self.pick_attack(p, target, conquered);
            if self.notes.is_some() { self.watch_attack(p, target, conquered, picked); }
            let Some((from, to)) = picked else { break };
            let net = self.nets[self.cur];
            loop {
                if self.owner[to] == p || self.armies[from] < 2 { break; }
                let go = match net {
                    Some(net) => net.attack(&self.attack_features(from, to, target, conquered)) > 0.0,
                    None => self.armies[from] > self.armies[to],
                };
                if self.notes.is_some() { self.watch_more(p, target, conquered, (from, to), go); }
                if !go { break; }
                let others = self.around(p, from).iter().any(|&o| o as usize != to && self.foe(p, self.owner[o as usize]));
                let keep = if others { std::cmp::max(1, self.armies[from] / 3) } else { 1 };
                let foe = self.owner[to] as usize;
                if !self.roll(from, to, keep) { continue; }
                conquered = true;
                #[cfg(not(target_arch = "wasm32"))]
                if let Some(c) = casual { quits = self.rng.below(100) < c.quit; }
                if self.count(foe as u8) > 0 { continue; }
                if self.defeated(p, foe, target) { break; }
            }
        }
        if self.winner != NONE { self.turns += 1; self.note_over(); return; }

        // fortify: every stack behind the lines marches one territory towards the nearest front; an army that
        // arrives does not march on this turn
        self.note_phase(2);
        for (t, next, n) in self.marches(p) {
            self.armies[t] -= n;
            self.armies[next] += n;
            self.note_march(t, next, n);
        }
        self.end_turn(conquered);
    }

    /// seat `foe` is out: its cards change hands, five or more must be traded at once (with `spoils` any set is) -> the game is over
    fn defeated(&mut self, p: u8, foe: usize, target: usize) -> bool {
        self.alive[foe] = false;
        let taken = std::mem::take(&mut self.hands[foe]);
        self.hands[self.cur].extend(taken);
        self.note_out(foe);
        if self.one_side() { self.winner = p; return true; }
        while self.spoils || self.hands[self.cur].len() >= 5 {
            match self.find_set(self.cur) {
                Some(set) => { let bonus = self.trade(self.cur, set); self.place(p, bonus, target); }
                None => break,
            }
        }
        false
    }

    /// the attack the computer player would begin now, or none worth it (play.rs asks it for a hint too)
    fn pick_attack(&mut self, p: u8, target: usize, conquered: bool) -> Option<(usize, usize)> {
        let (mut from, mut to, mut bs) = (usize::MAX, usize::MAX, -1i64);
        let net = self.nets[p as usize];
        if let Some(deep) = net.and_then(|n| n.deep.as_ref()) { return self.deep_attack(p, target, conquered, false, deep); }
        for a in 0..self.owner.len() {
            if self.owner[a] != p || self.armies[a] < (if net.is_some() { 2 } else { 3 }) { continue; }
            for &d in self.around(p, a).iter() {
                let d = d as usize;
                if !self.foe(p, self.owner[d]) { continue; }
                let score = match net {
                    // the neural player: every attack it scores above 0 is a candidate
                    Some(net) => {
                        let s = net.attack(&self.attack_features(a, d, target, conquered));
                        if s <= 0.0 { continue; }
                        (s * 1e6) as i64
                    }
                    None => {
                        if self.armies[a] <= self.armies[d] + 1 { continue; }
                        let foe = self.owner[d];
                        (self.armies[a] as i64 - self.armies[d] as i64) * 1000
                            + (if self.map.cont[d] as usize == target { 3000 } else { 0 })
                            + (if self.owns_continent(foe, self.map.cont[d] as usize) { 4000 } else { 0 })
                            + (if self.count(foe) == 1 { 5000 } else { 0 }) + self.rng.below(1000) as i64
                    }
                };
                if score > bs { bs = score; from = a; to = d; }
            }
        }
        if from == usize::MAX { None } else { Some((from, to)) }
    }

    /// the computer player's marches: (from, to, armies), every stack behind the lines one territory towards the
    /// nearest front
    fn marches(&self, p: u8) -> Vec<(usize, usize, u32)> {
        let n = self.owner.len();
        let mut dist = vec![u32::MAX; n];
        let mut queue: Vec<usize> = (0..n).filter(|&t| self.owner[t] == p && self.has_enemy(t)).collect();
        for &t in &queue { dist[t] = 0; }
        let mut i = 0;
        while i < queue.len() {
            let t = queue[i];
            for &o in self.around(p, t).iter() {
                let o = o as usize;
                if self.owner[o] == p && dist[o] == u32::MAX { dist[o] = dist[t] + 1; queue.push(o); }
            }
            i += 1;
        }
        let movable: Vec<u32> = (0..n).map(|t| if self.owner[t] == p && dist[t] != u32::MAX && dist[t] > 0 { self.armies[t] - 1 } else { 0 }).collect();
        let mut out = vec![];
        for t in 0..n {
            if movable[t] == 0 { continue; }
            if let Some(&next) = self.around(p, t).iter().find(|&&o| self.owner[o as usize] == p && dist[o as usize] + 1 == dist[t]) {
                out.push((t, next as usize, movable[t]));
            }
        }
        out
    }

    /// the turn's end: a card if a territory fell, the turn limit, the next player alive (play.rs ends a human's
    /// turn with it too)
    fn end_turn(&mut self, conquered: bool) {
        if conquered { self.draw(self.cur); }

        self.turns += 1;
        if self.turns >= self.max_turns {
            // no end in sight: the most territories win, then the most armies, then the lower seat
            let (mut best, mut key) = (0u8, (0u32, 0u32));
            for q in 0..self.players as u8 {
                if !self.alive[q as usize] { continue; }
                // a side counts together
                let side = |t: usize| !self.foe(q, self.owner[t]);
                let lands = (0..self.owner.len()).filter(|&t| side(t)).count() as u32;
                let armies: u32 = (0..self.owner.len()).filter(|&t| side(t)).map(|t| self.armies[t]).sum();
                if (lands, armies) > key { key = (lands, armies); best = q; }
            }
            self.winner = best;
            self.note_over();
            return;
        }
        let was = self.cur;
        loop { self.cur = (self.cur + 1) % self.players; if self.alive[self.cur] { break; } }
        let place = |p: usize| (p + self.players - self.first) % self.players;
        if self.rounds && place(self.cur) <= place(was) { self.round += 1; }
        self.note_turn();
    }

    // === result ===
    pub fn play(&mut self) -> u8 {
        while self.winner == NONE { self.step(); }
        self.winner
    }

    /// FNV-1a over the whole end state: owners, armies, turns, winner, trades, the random state
    pub fn hash(&self) -> u64 {
        let mut h: u64 = 0xCBF2_9CE4_8422_2325;
        let mut eat = |bytes: &[u8]| for &b in bytes { h ^= b as u64; h = h.wrapping_mul(0x0000_0100_0000_01B3); };
        for t in 0..self.owner.len() { eat(&[self.owner[t]]); eat(&self.armies[t].to_le_bytes()); }
        eat(&self.turns.to_le_bytes());
        eat(&[self.winner]);
        eat(&self.trades.to_le_bytes());
        eat(&self.rng.0.to_le_bytes());
        h
    }
}

/// the number of players of a seed's game when none is given: 3 to 6
pub fn players_for(seed: u64) -> usize { 3 + (seed % 4) as usize }

#[cfg(test)]
mod tests {
    use super::*;
    /// a chain of `n` lands in one continent
    fn chain(n: usize) -> Map {
        let mut t = String::from("C 0 5 All\n");
        for i in 0..n { t += &format!("T {} 0 L{}\n", i, i); }
        for i in 1..n { t += &format!("A {} {}\n", i - 1, i); }
        Map::parse(&t).unwrap()
    }
    /// the old make-up stays as it was: every game begun without EVEN is dealt to the bit as before
    #[test]
    fn the_old_deal_stays() {
        let map = chain(42);
        for players in 2..=6 {
            assert_eq!((0..players).map(|p| late_armies(p, players, 42, false)).collect::<Vec<_>>(), [[0, 8].as_slice(), &[0, 0, 1], &[0, 0, 1, 2], &[0, 0, 1, 2, 3], &[0, 0, 1, 2, 3, 4]][players - 2]);
            for seed in 0..50 {
                let (a, b) = (Game::new(&map, seed, players), Game::deal(&map, seed, players, &(0..players).map(|p| late_armies(p, players, 42, false)).collect::<Vec<_>>()));
                assert_eq!(a.hash(), b.hash());
                assert_eq!(EVEN[players].len(), players);
            }
        }
    }
    /// the start ends on any map up to 200 lands: who holds more lands than the start gives has one army on each
    #[test]
    fn the_start_ends_on_large_maps() {
        for n in [12, 42, 80, 81, 82, 120, 121, 122, 150, 200] {
            let map = chain(n);
            for players in 2..=6 { for even in [false, true] {
                let g = Game::deal(&map, n as u64 * 7 + players as u64, players, &(0..players).map(|p| late_armies(p, players, n, even)).collect::<Vec<_>>());
                for p in 0..players {
                    let (lands, armies) = (g.count(p as u8), (0..n).filter(|&t| g.owner[t] as usize == p).map(|t| g.armies[t]).sum::<u32>());
                    let extra = if even { std::cmp::max(1, n as u32 / 30) * EVEN[players][p] } else { seat_bonus(p, players, n) };
                    assert_eq!(armies, (START_ARMIES[players] + extra).max(lands), "{} lands, {} players, seat {}, even {}", n, players, p, even);
                }
            } }
        }
    }
}
