//! The action interface: a human seat plays its turn command by command, every command checked here and refused
//! with a reason when it is against the rules. The computer players keep playing whole turns (`Game::step`). Both
//! write the same log of what happened (`Game::log`), action by action, so a recorder can replay a game without
//! knowing the rules: a computer player's turn, replayed through these commands, gives the same game (the test below).
//!
//!   Session::new (the random deal) │ Session::scenario (the map's start position: its sides in seat order hold
//!        │           what the map says; a side may be a neutral garrison, a seat that never moves, and what
//!        │           nobody holds is one too)
//!        ▼
//!   the seat to move is a computer player: bot_turn()  (Phase::Bot)
//!        │           the seat to move is human:
//!        ▼
//!   Reinforce ── trade()* only before the first army is placed; five or more cards: a trade comes first
//!       │        place()* until nothing is left ── end_phase()
//!       ▼
//!   Attack ───── attack() one roll │ blitz() until it falls ──▶ a conquest moves in the dice rolled; more may
//!       │        follow: move_in(n), n from the dice rolled to all but one (nothing else is allowed before)
//!       │        an eliminated player's cards are taken; five or more: trade() at once, until below five, and
//!       │        place() the armies before the attack goes on ── end_phase()  (or end_turn())
//!       ▼
//!   Fortify ──── fortify()* an army that stood in a territory when the phase began marches one territory, one
//!       │        army always stays, arrivals do not march on ── end_turn()
//!       ▼
//!   a card if a territory fell ──▶ the next seat alive
//!
//! A room of several clients keeps one game in step by sending the commands (`Cmd`, `Session::apply`): the same
//! start, the same commands in the same order give the same state everywhere, checked by `Session::hash` (every
//! field of the state). `save` / `load` carry a game to a client that joins later.
//!
//! A fight is several rolls in one command (`fight`: at most n armies at stake, to the end, wearing down, a floor for
//! the source); `odds` computes its chances exactly from the dice; `suggest` is the computer player's next action as
//! a hint, asked on a copy of the game so that asking changes nothing.
//!
//! === log === reasons === session === commands === fights === hints === queries === wire === test ===

use crate::net::Net;
use crate::{chosen, is_set, Game, Map, Rng, MAX_TURNS, NONE};

/// the rule set's version: a recording names it, so a replay knows what it shows
pub const RULES: &str = "bollwerk-rules-2";

// === log ===
/// one thing that happened. Territories, players and cards are their numbers in the game (a card past the
/// territories is a wild card).
#[derive(Clone, Debug, PartialEq)]
pub enum Event {
    /// the seat's turn begins; `turn` counts from 1
    Turn { p: u8, turn: u32 },
    /// 0 reinforce, 1 attack, 2 fortify
    Phase { p: u8, phase: u8 },
    /// `bonus`: which of the three cards put two armies on its territory
    Trade { p: u8, cards: [u8; 3], value: u32, bonus: [bool; 3] },
    Place { p: u8, t: u8, n: u32 },
    /// one roll, the dice sorted from the highest. `moved`: the armies that moved in after a conquest. `rng`: the
    /// random state before the roll (the test replays a roll from it)
    Attack { p: u8, from: u8, to: u8, foe: u8, a: [u8; 3], na: u8, d: [u8; 2], nd: u8, loss_a: u32, loss_d: u32, conquered: bool, moved: u32, rng: u64 },
    Fortify { p: u8, from: u8, to: u8, n: u32 },
    /// a card drawn at the turn's end
    Card { p: u8, card: u8 },
    Eliminated { p: u8, by: u8 },
    Over { winner: u8, turn: u32 },
}

impl<'a> Game<'a> {
    /// record from here on; the first turn begins
    pub fn start_log(&mut self) {
        self.log = Some(vec![]);
        self.note_turn();
    }

    pub(crate) fn note(&mut self, e: Event) {
        let Some(log) = self.log.as_mut() else { return };
        // armies of millions: a fight of that many rolls has no room in memory. Its last two rolls told become one; the very last stays whole
        if log.len() >= 100_000 {
            let of = |e: &Event| if let Event::Attack { from, to, .. } = e { Some((*from, *to)) } else { None };
            let n = log.len();
            if of(&e).is_some() && of(&e) == of(&log[n - 1]) && of(&e) == of(&log[n - 2]) {
                let last = log.pop();
                if let (Some(mut last), Some(Event::Attack { loss_a: a, loss_d: d, .. })) = (last, log.pop()) {
                    if let Event::Attack { loss_a, loss_d, .. } = &mut last { *loss_a += a; *loss_d += d; }
                    log.push(last);
                }
            }
        }
        log.push(e);
    }

    pub(crate) fn note_turn(&mut self) {
        if self.log.is_none() { return; }
        let p = self.cur as u8;
        self.note(Event::Turn { p, turn: self.turns + 1 });
        self.note(Event::Phase { p, phase: 0 });
    }

    pub(crate) fn note_phase(&mut self, phase: u8) {
        if self.log.is_some() { self.note(Event::Phase { p: self.cur as u8, phase }); }
    }

    /// before the trade's armies go onto the cards' territories
    pub(crate) fn note_trade(&mut self, p: usize, cards: [u8; 3], value: u32) {
        if self.log.is_none() { return; }
        let own = |c: u8| (c as usize) < self.owner.len() && self.owner[c as usize] == p as u8;
        let bonus = [own(cards[0]), own(cards[1]), own(cards[2])];
        self.note(Event::Trade { p: p as u8, cards, value, bonus });
    }

    pub(crate) fn note_place(&mut self, p: u8, t: usize, n: u32) {
        if n > 0 && self.log.is_some() { self.note(Event::Place { p, t: t as u8, n }); }
    }

    /// after a roll. `before`: the attacker's and the defender's armies, the defender and the random state before it
    pub(crate) fn note_roll(&mut self, from: usize, to: usize, before: (u32, u32, u8, u64), a: ([u32; 3], usize), d: ([u32; 2], usize), moved: Option<u32>) {
        if self.log.is_none() { return; }
        let (loss_a, loss_d) = match moved {
            Some(m) => (before.0 - self.armies[from] - m, before.1),
            None => (before.0 - self.armies[from], before.1 - self.armies[to]),
        };
        self.note(Event::Attack {
            p: self.owner[from], from: from as u8, to: to as u8, foe: before.2,
            a: [a.0[0] as u8, a.0[1] as u8, a.0[2] as u8], na: a.1 as u8, d: [d.0[0] as u8, d.0[1] as u8], nd: d.1 as u8,
            loss_a, loss_d, conquered: moved.is_some(), moved: moved.unwrap_or(0), rng: before.3,
        });
    }

    pub(crate) fn note_march(&mut self, from: usize, to: usize, n: u32) {
        if self.log.is_some() { self.note(Event::Fortify { p: self.cur as u8, from: from as u8, to: to as u8, n }); }
    }

    pub(crate) fn note_card(&mut self, p: usize) {
        if self.log.is_none() { return; }
        let card = *self.hands[p].last().unwrap();
        self.note(Event::Card { p: p as u8, card });
    }

    pub(crate) fn note_out(&mut self, foe: usize) {
        if self.log.is_some() { self.note(Event::Eliminated { p: foe as u8, by: self.cur as u8 }); }
    }

    pub(crate) fn note_over(&mut self) {
        if self.log.is_some() { self.note(Event::Over { winner: self.winner, turn: self.turns }); }
    }

    /// a card's kind: 0 to 2, 3 a wild card
    pub fn card_kind(&self, card: u8) -> u8 { self.kind(card) }

    /// the set the computer player would trade from this hand, as three places in the hand
    pub fn best_set(&self, p: usize) -> Option<(usize, usize, usize)> { self.find_set(p) }
}

// === reasons ===
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Reject {
    GameOver = 1,
    NotYourTurn = 2,
    NotABot = 3,
    WrongPhase = 4,
    MustTrade = 5,
    MustPlace = 6,
    MustMoveIn = 7,
    TradeNotNow = 8,
    BadCards = 9,
    NotASet = 10,
    BadTerritory = 11,
    NotOwner = 12,
    NotEnemy = 13,
    NotAdjacent = 14,
    TooFewArmies = 15,
    BadAmount = 16,
    NoMovePending = 17,
    NotThisSeat = 18,
}

pub const REJECTS: [Reject; 18] = [
    Reject::GameOver, Reject::NotYourTurn, Reject::NotABot, Reject::WrongPhase, Reject::MustTrade, Reject::MustPlace,
    Reject::MustMoveIn, Reject::TradeNotNow, Reject::BadCards, Reject::NotASet, Reject::BadTerritory, Reject::NotOwner,
    Reject::NotEnemy, Reject::NotAdjacent, Reject::TooFewArmies, Reject::BadAmount, Reject::NoMovePending, Reject::NotThisSeat,
];

impl Reject {
    pub fn code(self) -> i32 { self as i32 }

    pub fn reason(self) -> &'static str {
        match self {
            Reject::GameOver => "the game is over",
            Reject::NotYourTurn => "it is a computer player's turn",
            Reject::NotABot => "it is a human's turn",
            Reject::WrongPhase => "not in this phase of the turn",
            Reject::MustTrade => "five or more cards: trade a set first",
            Reject::MustPlace => "place the armies first",
            Reject::MustMoveIn => "decide how many armies move in first",
            Reject::TradeNotNow => "cards are traded at the start of the turn, before placing",
            Reject::BadCards => "three different cards of the hand are needed",
            Reject::NotASet => "these three cards are not a set",
            Reject::BadTerritory => "no such territory",
            Reject::NotOwner => "not your territory",
            Reject::NotEnemy => "your own territory",
            Reject::NotAdjacent => "the territories do not border",
            Reject::TooFewArmies => "one army must stay: at least two are needed to attack",
            Reject::BadAmount => "not that many armies",
            Reject::NoMovePending => "no conquest waits for armies",
            Reject::NotThisSeat => "another seat is to move",
        }
    }
}

// === session ===
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Phase { Reinforce = 0, Attack = 1, Fortify = 2, Over = 3, Bot = 4 }

/// a conquest that may take more armies: `min` are in already, up to `max` may be
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Pending { pub from: u8, pub to: u8, pub foe: u8, pub min: u32, pub max: u32 }

/// one roll's result; after a conquest `moved` armies are in and `min..=max` may be (see `Session::pending`)
#[derive(Clone, Copy, Debug, Default, PartialEq, Eq)]
pub struct Roll {
    pub a: [u8; 3], pub na: u8, pub d: [u8; 2], pub nd: u8, pub loss_a: u32, pub loss_d: u32,
    pub conquered: bool, pub moved: u32, pub min: u32, pub max: u32, pub foe: u8,
    /// the defender lost its last territory (known once the armies have moved in)
    pub eliminated: bool,
}

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Blitz { pub rounds: u32, pub loss_a: u32, pub loss_d: u32, pub last: Roll }

pub struct Session<'a> {
    pub game: Game<'a>,
    /// which seats a human plays
    pub human: Vec<bool>,
    pub phase: Phase,
    /// armies still to place
    pub left: u32,
    /// an army was placed this turn: no more trades
    pub placed: bool,
    /// a territory fell this turn: a card at its end
    pub conquered: bool,
    pub pending: Option<Pending>,
    /// the last conquest and how many armies moved in, while nothing else has been done: adjust() may still change it
    pub last: Option<(Pending, u32)>,
    /// an enemy was driven out this turn (Game::spoils): as long as the attack lasts a set may be traded
    pub spoils: bool,
    /// fortify: how many armies of each territory may still march
    pub movable: Vec<u32>,
    /// lands whose last army was relieved this turn (Game::relief): it happens once, who arrived stays
    relieved: Vec<bool>,
    /// per seat: a neutral garrison (a start position's side that does not play, or its territories nobody holds)
    pub neutral: Vec<bool>,
}

/// the armies of a territory nobody holds in a start position
pub const NEUTRAL_ARMIES: u32 = 2;

impl<'a> Session<'a> {
    pub fn new(map: &'a Map, seed: u64, human: Vec<bool>, nets: Vec<Option<&'a Net>>) -> Session<'a> { Session::dealt(map, seed, human, nets, false, false) }

    /// the random deal; `even`: the stronger make-up for late seats (lib.rs EVEN); `lot`: who begins is drawn, the others are late by their
    /// distance from him
    pub fn dealt(map: &'a Map, seed: u64, human: Vec<bool>, nets: Vec<Option<&'a Net>>, even: bool, lot: bool) -> Session<'a> {
        let players = human.len();
        let first = if lot { crate::starter(seed, &(0..players).collect::<Vec<_>>()) } else { 0 };
        let n = map.names.len();
        let mut game = Game::deal(map, seed, players, &(0..players).map(|p| crate::late_armies((p + players - first) % players, players, n, even)).collect::<Vec<_>>());
        (game.cur, game.first) = (first, first);
        for (seat, net) in nets.into_iter().enumerate().take(players) { game.nets[seat] = net; }
        Session::start(game, human, vec![false; players])
    }

    /// the map's start position instead of the random deal: seat i is side i (`human`, `nets`, `neutral`: per
    /// side), every side holds what the map's H lines give it. A neutral side is a garrison: out of the game
    /// from the start (it never moves, draws no card and cannot win), its territories are conquered like any
    /// other. Territories without a holder go to one more such seat with NEUTRAL_ARMIES each. No seat bonus; the
    /// cards as in every game.
    pub fn scenario(map: &'a Map, seed: u64, human: Vec<bool>, nets: Vec<Option<&'a Net>>, garrison: Vec<bool>) -> Result<Session<'a>, String> { Session::placed(map, seed, human, nets, garrison, false) }

    /// `lot`: who begins is drawn, as in `dealt`
    pub fn placed(map: &'a Map, seed: u64, mut human: Vec<bool>, nets: Vec<Option<&'a Net>>, garrison: Vec<bool>, lot: bool) -> Result<Session<'a>, String> {
        let (sides, n) = (map.sides.len(), map.names.len());
        if sides < 2 { return Err("the map has no start position".into()); }
        if human.len() != sides || garrison.len() != sides { return Err(format!("{} sides, {} seats", sides, human.len())); }
        if (0..sides).any(|s| garrison[s] && human[s]) { return Err("a neutral side has no player".into()); }
        if garrison.iter().filter(|&&g| !g).count() < 2 { return Err("two sides that play are needed".into()); }
        let neutral = if map.holders.len() < n { Some(sides) } else { None };
        let players = sides + neutral.is_some() as usize;
        let mut game = Game {
            map, players, owner: vec![sides as u8; n], armies: vec![NEUTRAL_ARMIES; n], alive: vec![true; players], hands: vec![vec![]; players],
            deck: vec![], kinds: vec![], cards: 0, trades: 0, cur: 0, turns: 0, winner: NONE, rng: Rng(seed),
            nets: vec![None; players], council: vec![None; players], plan: None, max_turns: MAX_TURNS, growth: 0, levy: 0, series: 0, relief: false, rounds: false, spoils: false, bond: false, first: 0, round: 0, team: (0..players as u8).collect(), log: None, rolls: 0, #[cfg(not(target_arch = "wasm32"))] force: None, #[cfg(not(target_arch = "wasm32"))] casual: None, notes: None,
        };
        for &(t, side, armies) in &map.holders { game.owner[t as usize] = side; game.armies[t as usize] = armies; }
        if let Some(side) = (0..sides).find(|&s| !garrison[s] && game.count(s as u8) == 0) { return Err(format!("side {} holds nothing", side)); }
        for (seat, net) in nets.into_iter().enumerate().take(sides) { game.nets[seat] = net; }
        for seat in 0..sides { if garrison[seat] { game.alive[seat] = false; } }
        if let Some(seat) = neutral { game.alive[seat] = false; human.push(false); }
        // the first seat that plays begins, or the one that is drawn
        let playing: Vec<usize> = (0..sides).filter(|&s| !garrison[s]).collect();
        game.cur = playing[0];
        if lot { game.first = crate::starter(seed, &playing); game.cur = game.first; }
        game.make_deck();
        let mut passive = garrison;
        passive.resize(players, true);
        Ok(Session::start(game, human, passive))
    }

    fn start(mut game: Game<'a>, human: Vec<bool>, neutral: Vec<bool>) -> Session<'a> {
        game.start_log();
        let n = game.owner.len();
        let mut s = Session { game, human, phase: Phase::Bot, left: 0, placed: false, conquered: false, pending: None, last: None, spoils: false, movable: vec![0; n], relieved: vec![false; n], neutral };
        s.begin();
        s
    }

    /// the seat to move starts its turn
    fn begin(&mut self) {
        self.pending = None;
        self.last = None;
        self.spoils = false;
        self.left = 0;
        self.placed = false;
        self.conquered = false;
        for m in self.movable.iter_mut() { *m = 0; }
        if self.game.winner != NONE { self.phase = Phase::Over; return; }
        if !self.human[self.game.cur] { self.phase = Phase::Bot; return; }
        self.phase = Phase::Reinforce;
        self.left = self.game.reinforcements(self.game.cur as u8);
    }

    /// the human to move
    fn mine(&self) -> Result<u8, Reject> {
        if self.game.winner != NONE { return Err(Reject::GameOver); }
        if !self.human[self.game.cur] { return Err(Reject::NotYourTurn); }
        Ok(self.game.cur as u8)
    }

    fn terr(&self, t: usize) -> Result<usize, Reject> {
        if t < self.game.owner.len() { Ok(t) } else { Err(Reject::BadTerritory) }
    }

    /// nothing stands in the way of the next order: no conquest waiting, no forced trade, no armies in hand
    fn free(&self) -> Result<(), Reject> {
        if self.pending.is_some() { return Err(Reject::MustMoveIn); }
        if self.must_trade() { return Err(Reject::MustTrade); }
        if self.left > 0 { return Err(Reject::MustPlace); }
        Ok(())
    }

    // === commands ===
    /// the whole turn of the computer player to move
    pub fn bot_turn(&mut self) -> Result<(), Reject> {
        if self.game.winner != NONE { return Err(Reject::GameOver); }
        if self.human[self.game.cur] { return Err(Reject::NotABot); }
        self.game.step();
        self.begin();
        Ok(())
    }

    /// a computer player's seat is a human's from now on (a game that begins in its late phase: the opening is the
    /// computer players'). Only between turns, while a computer player is to move.
    pub fn take_seat(&mut self, seat: usize) -> Result<(), Reject> {
        if self.game.winner != NONE { return Err(Reject::GameOver); }
        if self.phase != Phase::Bot { return Err(Reject::WrongPhase); }
        if seat >= self.game.players || !self.game.alive[seat] || self.neutral[seat] || self.human[seat] { return Err(Reject::NotThisSeat); }
        self.human[seat] = true;
        self.game.nets[seat] = None;
        self.game.council[seat] = None;
        self.begin();
        Ok(())
    }

    /// trade three cards of the hand (their places in it) -> the set's armies, added to those to place
    pub fn trade(&mut self, i: usize, j: usize, k: usize) -> Result<u32, Reject> {
        self.mine()?;
        if self.pending.is_some() { return Err(Reject::MustMoveIn); }
        if !self.may_trade() { return Err(Reject::TradeNotNow); }
        let p = self.game.cur;
        let len = self.game.hands[p].len();
        if i >= len || j >= len || k >= len || i == j || j == k || i == k { return Err(Reject::BadCards); }
        let mut set = [i, j, k];
        set.sort_unstable();
        let h = &self.game.hands[p];
        if !is_set(self.game.kind(h[set[0]]), self.game.kind(h[set[1]]), self.game.kind(h[set[2]])) { return Err(Reject::NotASet); }
        self.last = None;
        let value = self.game.trade(p, (set[0], set[1], set[2]));
        self.left += value;
        Ok(value)
    }

    /// put `n` of the armies in hand onto an own territory
    pub fn place(&mut self, t: usize, n: u32) -> Result<u32, Reject> {
        let p = self.mine()?;
        if self.pending.is_some() { return Err(Reject::MustMoveIn); }
        if !(self.phase == Phase::Reinforce || (self.phase == Phase::Attack && self.left > 0)) { return Err(Reject::WrongPhase); }
        // at the turn's start the trade comes before the first army; in the attack a forced trade's armies may be
        // placed set by set (the computer player does), only the next roll waits for the hand to be below five
        if self.phase == Phase::Reinforce && self.must_trade() { return Err(Reject::MustTrade); }
        let t = self.terr(t)?;
        if self.game.owner[t] != p { return Err(Reject::NotOwner); }
        if n == 0 || n > self.left { return Err(Reject::BadAmount); }
        self.last = None;
        self.game.armies[t] += n;
        self.left -= n;
        self.placed = true;
        self.game.note_place(p, t, n);
        Ok(n)
    }

    /// reinforce -> attack -> fortify -> the turn's end
    pub fn end_phase(&mut self) -> Result<(), Reject> {
        let p = self.mine()?;
        self.free()?;
        self.last = None;
        match self.phase {
            Phase::Reinforce => { self.phase = Phase::Attack; self.game.note_phase(1); Ok(()) }
            Phase::Attack => {
                self.phase = Phase::Fortify;
                self.spoils = false;
                for t in 0..self.movable.len() { self.relieved[t] = false; self.movable[t] = if self.game.owner[t] == p { self.game.armies[t] - 1 } else { 0 }; }
                self.game.note_phase(2);
                Ok(())
            }
            Phase::Fortify => self.end_turn(),
            _ => Err(Reject::WrongPhase),
        }
    }

    /// would this attack be allowed now?
    pub fn check_attack(&self, from: usize, to: usize) -> Result<(), Reject> {
        let p = self.mine()?;
        if self.phase != Phase::Attack { return Err(Reject::WrongPhase); }
        self.free()?;
        let (from, to) = (self.terr(from)?, self.terr(to)?);
        if self.game.owner[from] != p { return Err(Reject::NotOwner); }
        if !self.game.foe(p, self.game.owner[to]) { return Err(Reject::NotEnemy); }
        if !self.game.around(p, from).contains(&(to as u8)) { return Err(Reject::NotAdjacent); }
        if self.game.armies[from] < 2 { return Err(Reject::TooFewArmies); }
        Ok(())
    }

    /// one roll (the game's own: up to 3 dice against up to 2). A conquest moves in the dice rolled (Game::spoils: one army); when more
    /// may follow, the conquest waits for move_in()
    pub fn attack(&mut self, from: usize, to: usize) -> Result<Roll, Reject> {
        self.check_attack(from, to)?;
        self.last = None;
        let fell = self.game.roll(from, to, u32::MAX);
        let mut r = match self.game.log.as_ref().and_then(|l| l.last()) {
            Some(&Event::Attack { foe, a, na, d, nd, loss_a, loss_d, conquered, moved, .. }) =>
                Roll { a, na, d, nd, loss_a, loss_d, conquered, moved, min: moved, max: moved, foe, eliminated: false },
            _ => unreachable!("a session always records"),
        };
        if fell {
            r.max = self.game.armies[from] + r.moved - 1;
            if r.max > r.min {
                self.pending = Some(Pending { from: from as u8, to: to as u8, foe: r.foe, min: r.min, max: r.max });
            } else {
                r.eliminated = self.settle(r.foe as usize);
            }
        }
        Ok(r)
    }

    /// roll until the territory falls or one army is left -> the sum, and the last roll
    pub fn blitz(&mut self, from: usize, to: usize) -> Result<Blitz, Reject> {
        let mut last = self.attack(from, to)?;
        let mut b = Blitz { rounds: 1, loss_a: last.loss_a, loss_d: last.loss_d, last };
        while !last.conquered && self.game.armies[from] >= 2 {
            last = self.attack(from, to)?;
            b.rounds += 1; b.loss_a += last.loss_a; b.loss_d += last.loss_d; b.last = last;
        }
        Ok(b)
    }

    /// after a conquest: `n` armies in all move in, from the least that must to all but one -> the defender is out
    pub fn move_in(&mut self, n: u32) -> Result<bool, Reject> {
        self.mine()?;
        let m = self.pending.ok_or(Reject::NoMovePending)?;
        if n < m.min || n > m.max { return Err(Reject::BadAmount); }
        self.game.armies[m.from as usize] -= n - m.min;
        self.game.armies[m.to as usize] += n - m.min;
        if let Some(Event::Attack { moved, .. }) = self.game.log.as_mut().and_then(|l| l.last_mut()) { *moved = n; }
        self.pending = None;
        self.last = Some((m, n));
        Ok(self.settle(m.foe as usize))
    }

    /// a conquest is complete: the defender may be out (its cards change hands), the game may be won
    fn settle(&mut self, foe: usize) -> bool {
        self.conquered = true;
        if self.game.count(foe as u8) > 0 { return false; }
        let p = self.game.cur;
        self.game.alive[foe] = false;
        let taken = std::mem::take(&mut self.game.hands[foe]);
        self.game.hands[p].extend(taken);
        self.game.note_out(foe);
        self.spoils = self.game.spoils;
        if self.game.one_side() {
            self.game.winner = p as u8;
            self.game.turns += 1;
            self.game.note_over();
            self.phase = Phase::Over;
        }
        true
    }

    /// `n` armies march from an own territory into an adjacent own one (Game::bond: or the next beyond an ally's)
    pub fn fortify(&mut self, from: usize, to: usize, n: u32) -> Result<u32, Reject> {
        let p = self.mine()?;
        if self.phase != Phase::Fortify { return Err(Reject::WrongPhase); }
        let (from, to) = (self.terr(from)?, self.terr(to)?);
        if self.game.owner[from] != p || self.game.owner[to] != p { return Err(Reject::NotOwner); }
        if !self.game.around(p, from).contains(&(to as u8)) { return Err(Reject::NotAdjacent); }
        if n == 0 || n > self.movable[from] { return Err(Reject::BadAmount); }
        self.game.armies[from] -= n;
        self.game.armies[to] += n;
        self.movable[from] -= n;
        if self.game.relief && !self.relieved[to] { self.relieved[to] = true; self.movable[to] += 1; }
        self.game.note_march(from, to, n);
        Ok(n)
    }

    /// the turn's end, from the attack or the fortify phase
    pub fn end_turn(&mut self) -> Result<(), Reject> {
        self.mine()?;
        if self.phase != Phase::Attack && self.phase != Phase::Fortify { return Err(Reject::WrongPhase); }
        self.free()?;
        self.last = None;
        self.game.end_turn(self.conquered);
        self.begin();
        Ok(())
    }

    /// change how many armies moved into the last conquest: `n` in all, from the least that must to all but one, as long
    /// as nothing else has been done since (told as a march between the two territories)
    pub fn adjust(&mut self, n: u32) -> Result<u32, Reject> {
        self.mine()?;
        let (m, moved) = self.last.ok_or(Reject::NoMovePending)?;
        if n < m.min || n > m.max { return Err(Reject::BadAmount); }
        let (from, to) = (m.from as usize, m.to as usize);
        if n > moved {
            self.game.armies[from] -= n - moved; self.game.armies[to] += n - moved;
            self.game.note_march(from, to, n - moved);
        } else if n < moved {
            self.game.armies[to] -= moved - n; self.game.armies[from] += moved - n;
            self.game.note_march(to, from, moved - n);
        }
        self.last = Some((m, n));
        Ok(n)
    }

    // === fights ===
    /// several rolls in one command, each told as its own event. `mode`: one roll; at most n armies at stake; to
    /// the end; wearing down without taking. `keep`: the source never drops below that many. A fight stops before
    /// a roll that could break its limit (see `halt`), so it may also end without a roll.
    pub fn fight(&mut self, from: usize, to: usize, mode: Mode, keep: u32) -> Result<Fight, Reject> {
        self.check_attack(from, to)?;
        let p = self.game.cur as u8;
        let mut f = Fight { rolls: 0, loss_a: 0, loss_d: 0, last: Roll::default(), stop: Stop::Once };
        loop {
            let d = if self.game.owner[to] == p { 0 } else { self.game.armies[to] };
            if let Some(stop) = halt(self.game.armies[from], d, f.loss_a, f.rolls, mode, keep) { f.stop = stop; break; }
            let r = self.attack(from, to)?;
            f.rolls += 1; f.loss_a += r.loss_a; f.loss_d += r.loss_d; f.last = r;
        }
        Ok(f)
    }

    /// the chances of a fight between two territories as they stand
    pub fn chance(&self, from: usize, to: usize, mode: Mode, keep: u32) -> Result<Odds, Reject> {
        let (from, to) = (self.terr(from)?, self.terr(to)?);
        Ok(odds(self.game.armies[from], self.game.armies[to], mode, keep))
    }

    // === hints ===
    /// what the computer player would do now in the seat to move's place, as one command that is legal now. Asked
    /// on a copy of the game: nothing changes, no random number of the game is drawn. `net`: ask that neural
    /// player instead of the built-in one.
    pub fn suggest(&self, net: Option<&'a Net>) -> Result<Hint, Reject> {
        let mut h = self.advise(net)?;
        if let Cmd::Attack(a, d) = h.cmd { h.odds = Some(odds(self.game.armies[a], self.game.armies[d], Mode::All, 0)); }
        Ok(h)
    }

    /// the same without the chances of an attack: with armies of millions they take longer than the move (a deputy asks before every roll)
    pub fn advise(&self, net: Option<&'a Net>) -> Result<Hint, Reject> {
        let p = self.mine()?;
        let g = &self.game;
        let hint = |cmd, why, a, d, n| Hint { cmd, why, a, d, n, odds: None };
        if let Some(m) = self.pending {
            // the computer player keeps a third behind where other enemies border the source
            let from = m.from as usize;
            let stood = g.armies[from] + m.min;
            let keep = if g.has_enemy(from) { std::cmp::max(1, stood / 3) } else { 1 };
            let n = stood.saturating_sub(keep).clamp(m.min, m.max);
            return Ok(hint(Cmd::MoveIn(n), if keep > 1 { Why::HoldBorder } else { Why::Advance }, g.armies[from], g.armies[m.to as usize], n));
        }
        if self.may_trade() {
            if let Some((i, j, k)) = g.find_set(g.cur) {
                let h = &g.hands[g.cur];
                return Ok(hint(Cmd::Trade(h[i], h[j], h[k]), if self.must_trade() { Why::MustTrade } else { Why::SetReady }, h.len() as u32, 0, g.next_set()));
            }
        }
        let mut copy = g.copy();
        copy.nets[g.cur] = net;
        let target = copy.target(p);
        if self.left > 0 && (self.phase == Phase::Reinforce || self.phase == Phase::Attack) {
            copy.log = Some(vec![]);
            copy.place(p, self.left, target);
            let (t, n) = match copy.log.as_ref().and_then(|l| l.first()) { Some(&Event::Place { t, n, .. }) => (t as usize, n), _ => (g.owned(p)[0] as usize, self.left) };
            let (mut threat, mut weakest, mut in_target) = (0u32, u32::MAX, g.map.cont[t] as usize == target);
            for &o in g.around(p, t).iter() {
                let o = o as usize;
                if !g.foe(p, g.owner[o]) { continue; }
                threat += g.armies[o]; weakest = weakest.min(g.armies[o]);
                if g.map.cont[o] as usize == target { in_target = true; }
            }
            let why = if threat >= g.armies[t] && threat > 0 { Why::BorderThreat } else if in_target { Why::TargetGroup } else if weakest < g.armies[t] { Why::WeakNeighbour } else { Why::Front };
            return Ok(hint(Cmd::Place(t, n), why, g.armies[t], threat, n));
        }
        match self.phase {
            Phase::Reinforce => Ok(hint(Cmd::EndPhase, Why::NextPhase, 0, 0, 0)),
            Phase::Attack => match copy.pick_attack(p, target, self.conquered) {
                Some((a, d)) => {
                    let foe = g.owner[d];
                    let c = g.map.cont[d] as usize;
                    let own = g.held(p, c);
                    let why = if g.count(foe) == 1 { Why::FinishPlayer } else if g.owns_continent(foe, c) { Why::BreaksBonus }
                        else if own + 1 == g.map.cont_terr[c].len() { Why::CompletesGroup } else if c == target { Why::TargetGroup } else { Why::WeakNeighbour };
                    Ok(Hint { cmd: Cmd::Attack(a, d), why, a: g.armies[a], d: g.armies[d], n: 0, odds: None })
                }
                None => Ok(hint(Cmd::EndPhase, Why::NothingWorthIt, 0, 0, 0)),
            },
            Phase::Fortify => match g.marches(p).into_iter().find(|&(from, _, _)| self.movable[from] > 0) {
                Some((from, to, n)) => { let n = n.min(self.movable[from]); Ok(hint(Cmd::Fortify(from, to, n), Why::ToFront, g.armies[from], g.armies[to], n)) }
                None => Ok(hint(Cmd::EndTurn, Why::NothingToMove, 0, 0, 0)),
            },
            _ => Err(Reject::WrongPhase),
        }
    }

    // === time ===
    /// the next command that brings the seat's turn to its end by the rules, when its time is up: what must be decided is
    /// decided as the built-in player would, nothing is begun. No trade that is not forced, no attack, no march. Done one
    /// after the other until the turn has passed; every page and the server get the same ones
    pub fn overdue(&self) -> Result<Cmd, Reject> {
        let p = self.mine()?;
        if self.pending.is_some() || self.must_trade() { return Ok(self.suggest(None)?.cmd); }
        if self.left > 0 {
            let mut copy = self.game.copy();
            copy.nets[self.game.cur] = None;
            copy.log = Some(vec![]);
            let target = copy.target(p);
            copy.place(p, self.left, target);
            return Ok(match copy.log.as_ref().and_then(|l| l.first()) { Some(&Event::Place { t, n, .. }) => Cmd::Place(t as usize, n), _ => Cmd::Place(self.game.owned(p)[0] as usize, self.left) });
        }
        Ok(if self.phase == Phase::Reinforce { Cmd::EndPhase } else { Cmd::EndTurn })
    }

    // === queries ===
    /// a trade is open: at the turn's start before the first army is placed, or forced; with a set in hand also in an attack that
    /// has driven somebody out (Game::spoils)
    pub fn may_trade(&self) -> bool {
        self.game.winner == NONE && self.human[self.game.cur]
            && ((self.phase == Phase::Reinforce && !self.placed) || self.must_trade()
                || (self.spoils && self.phase == Phase::Attack && self.pending.is_none() && self.game.find_set(self.game.cur).is_some()))
    }

    /// five or more cards in hand: a set must be traded before anything else
    pub fn must_trade(&self) -> bool {
        (self.phase == Phase::Reinforce || self.phase == Phase::Attack) && self.pending.is_none()
            && self.game.hands[self.game.cur].len() >= 5 && self.game.find_set(self.game.cur).is_some()
    }
}

/// how a fight goes on
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Mode {
    /// one roll
    Once,
    /// until it falls or the attacker cannot go on, never losing more than this many armies
    Commit(u32),
    /// until it falls or the attacker cannot go on
    All,
    /// like All, but the territory is never taken
    Weardown,
}

/// why a fight ended
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Stop { Once = 0, Conquered = 1, Cannot = 2, Commit = 3, Keep = 4, Weardown = 5 }

#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub struct Fight { pub rolls: u32, pub loss_a: u32, pub loss_d: u32, pub last: Roll, pub stop: Stop }

/// before a roll of `a` armies against `d`, after `lost` armies and `rolls` rolls of this fight: why it ends here,
/// or None: roll. A limit holds for certain: a fight stops before a roll that could break it (the most a roll costs
/// either side is the smaller number of dice), so "at most n" may end one army short of n, and wearing down ends
/// at two defenders when two could fall.
pub fn halt(a: u32, d: u32, lost: u32, rolls: u32, mode: Mode, keep: u32) -> Option<Stop> {
    if d == 0 { return Some(Stop::Conquered); }
    if a < 2 { return Some(Stop::Cannot); }
    if rolls > 0 && mode == Mode::Once { return Some(Stop::Once); }
    let risk = std::cmp::min(std::cmp::min(3, a - 1), std::cmp::min(2, d));
    if a - risk < keep { return Some(Stop::Keep); }
    match mode {
        Mode::Commit(n) if lost + risk > n => Some(Stop::Commit),
        Mode::Weardown if d <= risk => Some(Stop::Weardown),
        _ => None,
    }
}

/// the chance to take the territory and the armies each side loses on average
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Odds { pub take: f64, pub loss_a: f64, pub loss_d: f64 }

/// per attacker dice (1 to 3) and defender dice (1 to 2): the chance that the defender loses 0, 1, 2 armies in a
/// roll, counted over every way the dice can fall (the highest against the highest, the defender wins a tie)
fn roll_table() -> &'static [[[f64; 3]; 3]; 4] {
    static TABLE: std::sync::OnceLock<[[[f64; 3]; 3]; 4]> = std::sync::OnceLock::new();
    TABLE.get_or_init(|| {
        let mut t = [[[0f64; 3]; 3]; 4];
        for na in 1..=3usize { for nd in 1..=2usize {
            let (mut count, mut all) = ([0u32; 3], 0u32);
            for code in 0..6u32.pow((na + nd) as u32) {
                let mut dice = [0u32; 5];
                let mut c = code;
                for x in dice.iter_mut().take(na + nd) { *x = c % 6 + 1; c /= 6; }
                let (a, d) = dice.split_at_mut(na);
                a.sort_unstable_by(|x, y| y.cmp(x));
                d[..nd].sort_unstable_by(|x, y| y.cmp(x));
                let lost = (0..std::cmp::min(na, nd)).filter(|&i| a[i] > d[i]).count();
                count[lost] += 1; all += 1;
            }
            for k in 0..3 { t[na][nd][k] = count[k] as f64 / all as f64; }
        } }
        t
    })
}

/// a fight of `a0` armies against `d0`, exactly: every way it can go, weighted by the dice (the same `halt` as the
/// fight itself decides where it ends)
pub fn odds(a0: u32, d0: u32, mode: Mode, keep: u32) -> Odds {
    let (a0, d0) = (a0.clamp(1, 2000), d0.min(2000));
    let table = roll_table();
    let (w, h) = (d0 as usize + 1, a0 as usize);
    let mut p = vec![0f64; w * h];
    p[0] = 1.0;
    let mut o = Odds { take: 0.0, loss_a: 0.0, loss_d: 0.0 };
    for la in 0..h { for ld in 0..w {
        let q = p[la * w + ld];
        if q == 0.0 { continue; }
        let (a, d) = (a0 - la as u32, d0 - ld as u32);
        if halt(a, d, la as u32, (la + ld > 0) as u32, mode, keep).is_some() {
            if d == 0 { o.take += q; }
            o.loss_a += q * la as f64; o.loss_d += q * ld as f64;
            continue;
        }
        let (na, nd) = (std::cmp::min(3, a - 1) as usize, std::cmp::min(2, d) as usize);
        let m = std::cmp::min(na, nd);
        for k in 0..=m { p[(la + m - k) * w + ld + k] += q * table[na][nd][k]; }
    } }
    o
}

/// why the computer player would do what suggest() says
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Why {
    MustTrade = 1, SetReady = 2, BorderThreat = 3, TargetGroup = 4, WeakNeighbour = 5, Front = 6, FinishPlayer = 7, BreaksBonus = 8,
    CompletesGroup = 9, NothingWorthIt = 10, HoldBorder = 11, Advance = 12, ToFront = 13, NothingToMove = 14, NextPhase = 15,
}

/// a hint: the command, why, and the numbers behind it. `a`, `d`: the armies of the territory it is about and of
/// what it faces (place: the enemy armies around it; attack: the defender); `n`: the armies it moves or brings
#[derive(Clone, Copy, Debug, PartialEq)]
pub struct Hint { pub cmd: Cmd, pub why: Why, pub a: u32, pub d: u32, pub n: u32, pub odds: Option<Odds> }

impl<'a> Game<'a> {
    #[cfg(not(target_arch = "wasm32"))]
    /// the game between two turns as bytes, and back (the trainer keeps positions so)
    pub fn freeze(&self) -> Vec<u8> {
        let (n, p) = (self.owner.len(), self.players);
        Session { game: self.copy(), human: vec![false; p], phase: Phase::Bot, left: 0, placed: false, conquered: false, pending: None, last: None, spoils: false, movable: vec![0; n], relieved: vec![false; n], neutral: vec![false; p] }.save()
    }
    #[cfg(not(target_arch = "wasm32"))]
    pub fn thaw(maps: &'a [Map], bytes: &[u8]) -> Option<Game<'a>> {
        let print = u64::from_le_bytes(bytes.get(4..12)?.try_into().ok()?);
        let mut g = Session::load(maps.iter().find(|m| map_print(m) == print)?, bytes, vec![]).ok()?.game;
        g.log = None;
        Some(g)
    }
    /// a copy to try things on (nothing is recorded in it)
    pub fn copy(&self) -> Game<'a> {
        Game {
            map: self.map, players: self.players, owner: self.owner.clone(), armies: self.armies.clone(), alive: self.alive.clone(),
            hands: self.hands.clone(), deck: self.deck.clone(), kinds: self.kinds.clone(), cards: self.cards, trades: self.trades,
            cur: self.cur, turns: self.turns, winner: self.winner, rng: Rng(self.rng.0), nets: self.nets.clone(), council: vec![None; self.players], plan: None, max_turns: self.max_turns, growth: self.growth, levy: self.levy, series: self.series, relief: self.relief, rounds: self.rounds, spoils: self.spoils, bond: self.bond, first: self.first, round: self.round, team: self.team.clone(), log: None, rolls: 0, #[cfg(not(target_arch = "wasm32"))] force: None, #[cfg(not(target_arch = "wasm32"))] casual: None, notes: None,
        }
    }
}

// === wire ===
/// a command as a room sends it: everything a seat can do, by numbers alone
#[derive(Clone, Copy, Debug, PartialEq, Eq)]
pub enum Cmd {
    /// three cards of the hand, by their numbers
    Trade(u8, u8, u8),
    Place(usize, u32),
    Attack(usize, usize),
    Blitz(usize, usize),
    /// from, to, how, the source's floor
    Fight(usize, usize, Mode, u32),
    MoveIn(u32),
    /// the last conquest's armies, changed
    Adjust(u32),
    Fortify(usize, usize, u32),
    EndPhase,
    EndTurn,
    /// the whole turn of the computer player on this seat
    Bot(usize),
    /// this seat is a human's from now on
    Seat(usize),
}

const MAGIC: &[u8; 4] = b"BWS2";

fn fnv(bytes: &[u8]) -> u64 {
    let mut h: u64 = 0xCBF2_9CE4_8422_2325;
    for &b in bytes { h ^= b as u64; h = h.wrapping_mul(0x0000_0100_0000_01B3); }
    h
}

/// what a saved game must find again: the map's rules
fn map_print(m: &Map) -> u64 {
    let mut b: Vec<u8> = vec![m.names.len() as u8, m.bonus.len() as u8];
    for &x in &m.bonus { b.extend(x.to_le_bytes()); }
    b.extend(&m.cont);
    for a in &m.adj { b.push(a.len() as u8); b.extend(a); }
    if m.toll.iter().any(|&t| t > 0) { for &t in &m.toll { b.extend(t.to_le_bytes()); } }      // (maps without: as ever)
    fnv(&b)
}

struct Reader<'b> { b: &'b [u8], at: usize }

impl<'b> Reader<'b> {
    fn take(&mut self, n: usize) -> Result<&'b [u8], String> {
        if self.at + n > self.b.len() { return Err("the saved game is cut off".into()); }
        self.at += n;
        Ok(&self.b[self.at - n..self.at])
    }
    fn u8(&mut self) -> Result<u8, String> { Ok(self.take(1)?[0]) }
    fn u32(&mut self) -> Result<u32, String> { Ok(u32::from_le_bytes(self.take(4)?.try_into().unwrap())) }
    fn u64(&mut self) -> Result<u64, String> { Ok(u64::from_le_bytes(self.take(8)?.try_into().unwrap())) }
    fn flags(&mut self, n: usize) -> Result<Vec<bool>, String> { Ok(self.take(n)?.iter().map(|&x| x != 0).collect()) }
}

impl<'a> Session<'a> {
    /// a command of the seat to move. Trade takes the cards' numbers, Bot the seat it means (a command made for
    /// another moment of the game is refused, never applied to the wrong seat) -> the armies it is about
    pub fn apply(&mut self, c: Cmd) -> Result<u32, Reject> {
        match c {
            Cmd::Trade(a, b, k) => {
                self.mine()?;
                let h = &self.game.hands[self.game.cur];
                let at = |card: u8| h.iter().position(|&x| x == card).ok_or(Reject::BadCards);
                let (i, j, k) = (at(a)?, at(b)?, at(k)?);
                self.trade(i, j, k)
            }
            Cmd::Place(t, n) => self.place(t, n),
            Cmd::Attack(from, to) => self.attack(from, to).map(|r| r.moved),
            Cmd::Blitz(from, to) => self.blitz(from, to).map(|b| b.last.moved),
            Cmd::Fight(from, to, mode, keep) => self.fight(from, to, mode, keep).map(|f| f.rolls),
            Cmd::Adjust(n) => self.adjust(n),
            Cmd::MoveIn(n) => self.move_in(n).map(|_| n),
            Cmd::Fortify(from, to, n) => self.fortify(from, to, n),
            Cmd::EndPhase => self.end_phase().map(|_| 0),
            Cmd::EndTurn => self.end_turn().map(|_| 0),
            Cmd::Bot(seat) => {
                if self.game.winner == NONE && seat != self.game.cur { return Err(Reject::NotThisSeat); }
                self.bot_turn().map(|_| 0)
            }
            Cmd::Seat(seat) => self.take_seat(seat).map(|_| 0),
        }
    }

    /// the whole game as bytes: everything that decides how it goes on (the log of what happened is not part of it;
    /// which net plays a seat is the caller's to keep)
    pub fn save(&self) -> Vec<u8> {
        let g = &self.game;
        let (n, players) = (g.owner.len(), g.players);
        let mut b: Vec<u8> = MAGIC.to_vec();
        b.extend(map_print(g.map).to_le_bytes());
        b.extend([n as u8, players as u8, g.cur as u8, g.winner, g.cards, self.phase as u8, self.placed as u8, self.conquered as u8 | (self.spoils as u8) << 1]);
        for x in [g.trades, g.turns, g.max_turns, self.left] { b.extend(x.to_le_bytes()); }
        b.extend(g.rng.0.to_le_bytes());
        b.extend(&g.owner);
        for &x in &g.armies { b.extend(x.to_le_bytes()); }
        b.extend(&g.kinds);
        for (&x, &r) in self.movable.iter().zip(&self.relieved) { b.extend((x | (r as u32) << 31).to_le_bytes()); }
        for p in 0..players {
            b.extend([g.alive[p] as u8, self.human[p] as u8, self.neutral[p] as u8, g.hands[p].len() as u8]);
            b.extend(&g.hands[p]);
        }
        b.extend((g.deck.len() as u32).to_le_bytes());
        b.extend(&g.deck);
        match self.pending {
            Some(m) => { b.extend([1, m.from, m.to, m.foe]); b.extend(m.min.to_le_bytes()); b.extend(m.max.to_le_bytes()); }
            None => b.push(0),
        }
        match self.last {
            Some((m, moved)) => { b.extend([1, m.from, m.to, m.foe]); b.extend(m.min.to_le_bytes()); b.extend(m.max.to_le_bytes()); b.extend(moved.to_le_bytes()); }
            None => b.push(0),
        }
        let sides = g.team.iter().enumerate().any(|(p, &t)| t != p as u8);
        let bonus = g.growth | g.series << 8 | (g.relief as u32) << 16 | (g.rounds as u32) << 17 | (g.spoils as u32) << 18 | (g.bond as u32) << 20 | g.levy << 21 | (g.first as u32) << 28;
        if bonus != 0 || sides { b.extend(bonus.to_le_bytes()); }
        if g.rounds { b.extend(g.round.to_le_bytes()); }
        if sides { b.extend(&g.team); }
        b
    }

    /// a saved game on its map, with the nets of its seats; it goes on recording from here
    pub fn load(map: &'a Map, bytes: &[u8], nets: Vec<Option<&'a Net>>) -> Result<Session<'a>, String> {
        let mut r = Reader { b: bytes, at: 0 };
        if r.take(4)? != MAGIC { return Err("not a saved game of this core".into()); }
        if r.u64()? != map_print(map) { return Err("the saved game is of another map".into()); }
        let head = r.take(8)?;
        let (n, players, cur, winner, cards) = (head[0] as usize, head[1] as usize, head[2] as usize, head[3], head[4]);
        let phase = match head[5] { 0 => Phase::Reinforce, 1 => Phase::Attack, 2 => Phase::Fortify, 3 => Phase::Over, 4 => Phase::Bot, _ => return Err("bad phase".into()) };
        let (placed, conquered, right) = (head[6] != 0, head[7] & 1 != 0, head[7] & 2 != 0);
        if n != map.names.len() || !(2..=9).contains(&players) || cur >= players || (winner != NONE && winner as usize >= players) { return Err("bad header".into()); }
        let (trades, turns, max_turns, left, rng) = (r.u32()?, r.u32()?, r.u32()?, r.u32()?, r.u64()?);
        let owner = r.take(n)?.to_vec();
        let armies = (0..n).map(|_| r.u32()).collect::<Result<Vec<u32>, _>>()?;
        let kinds = r.take(n)?.to_vec();
        let (movable, relieved): (Vec<u32>, Vec<bool>) = (0..n).map(|_| r.u32().map(|x| (x & 0x7fff_ffff, x >> 31 == 1))).collect::<Result<Vec<_>, _>>()?.into_iter().unzip();
        if owner.iter().any(|&o| o as usize >= players) || armies.iter().any(|&a| a == 0) { return Err("bad territories".into()); }
        let (mut alive, mut human, mut neutral, mut hands) = (vec![], vec![], vec![], vec![]);
        for _ in 0..players {
            let f = r.flags(3)?;
            alive.push(f[0]); human.push(f[1]); neutral.push(f[2]);
            let len = r.u8()? as usize;
            hands.push(r.take(len)?.to_vec());
        }
        let len = r.u32()? as usize;
        let deck = r.take(len)?.to_vec();
        let pending = if r.u8()? != 0 {
            let x = r.take(3)?;
            let m = Pending { from: x[0], to: x[1], foe: x[2], min: r.u32()?, max: r.u32()? };
            if m.from as usize >= n || m.to as usize >= n || m.min > m.max || m.max - m.min >= armies[m.from as usize] { return Err("bad conquest".into()); }
            Some(m)
        } else { None };
        let last = if r.u8()? != 0 {
            let x = r.take(3)?;
            let m = Pending { from: x[0], to: x[1], foe: x[2], min: r.u32()?, max: r.u32()? };
            let moved = r.u32()?;
            if m.from as usize >= n || m.to as usize >= n || m.min > m.max || moved < m.min || moved > m.max || armies[m.from as usize] + moved != m.max + 1 { return Err("bad last conquest".into()); }
            Some((m, moved))
        } else { None };
        // the growth stands at the end, and only when there is one: games from before it load as they are
        let bonus = if r.at < bytes.len() { r.u32()? } else { 0 };
        let (growth, series, relief, rounds, spoils, bond) = (bonus & 255, bonus >> 8 & 255, bonus >> 16 & 1 == 1, bonus >> 17 & 1 == 1, bonus >> 18 & 1 == 1, bonus >> 20 & 1 == 1);      // the cards' row in the next byte, then the relief, the counted rounds, the spoils, the bond
        let levy = crate::levy(bonus);
        if chosen(bonus) != (growth, series) || levy != bonus >> 21 & 127 || bonus & 1 << 19 != 0 || right && !spoils { return Err("bad growth".into()); }
        let first = (bonus >> 28) as usize;
        if first >= players { return Err("bad first seat".into()); }
        let round = if rounds { r.u32()? } else { 0 };
        // then the sides, when there are any
        let team: Vec<u8> = if r.at < bytes.len() { (0..players).map(|_| r.u8()).collect::<Result<_, _>>()? } else { (0..players as u8).collect() };
        if team.iter().any(|&t| t as usize >= players) { return Err("bad sides".into()); }
        if r.at != bytes.len() { return Err("the saved game is too long".into()); }
        let mut game = Game { map, players, owner, armies, alive, hands, deck, kinds, cards, trades, cur, turns, winner, rng: Rng(rng), nets: vec![None; players], council: vec![None; players], plan: None, max_turns, growth, levy, series, relief, rounds, spoils, bond, first, round, team, log: Some(vec![]), rolls: 0, #[cfg(not(target_arch = "wasm32"))] force: None, #[cfg(not(target_arch = "wasm32"))] casual: None, notes: None };
        for (seat, net) in nets.into_iter().enumerate().take(players) { game.nets[seat] = net; }
        Ok(Session { game, human, phase, left, placed, conquered, pending, last, spoils: right, movable, relieved, neutral })
    }

    /// the hash of everything save() writes: two clients in step have the same one
    pub fn hash(&self) -> u64 { fnv(&self.save()) }
}

// === test ===
#[cfg(test)]
mod tests {
    use super::*;
    use crate::{net, players_for, Rng, NO_CARDS};

    fn map() -> Map { Map::parse(include_str!("../data/worldmap.txt")).unwrap() }

    /// who begins is drawn: every seat about as often, late by the distance from him; a round ends when it is his turn again, after a load too;
    /// without the lot everything is as it was
    #[test]
    fn the_first_turn_is_drawn() {
        let map = map();
        for players in 2..=6 {
            let mut often = vec![0; players];
            for seed in 0..600 {
                let s = Session::dealt(&map, seed, vec![false; players], vec![None; players], true, true);
                let (f, sum) = (s.game.first, |g: &Game, p: usize| (0..42).filter(|&t| g.owner[t] as usize == p).map(|t| g.armies[t]).sum::<u32>());
                often[f] += 1;
                assert_eq!(s.game.cur, f);
                let old = Session::dealt(&map, seed, vec![false; players], vec![None; players], true, false);
                assert_eq!((old.game.cur, old.game.first), (0, 0));
                for k in 0..players { assert_eq!(sum(&s.game, (f + k) % players), sum(&old.game, k)); }
            }
            assert!(often.iter().all(|&n| n * players > 420 && n * players < 780), "{:?}", often);
        }
        let mut s = (3..).map(|seed| Session::dealt(&map, seed, vec![false; 4], vec![None; 4], true, true)).find(|s| s.game.first > 0).unwrap();
        s.game.rounds = true;
        let f = s.game.first;
        for k in 1..=12 {
            s.bot_turn().unwrap();
            if s.game.alive.iter().any(|a| !a) || s.game.winner != NONE { break; }
            assert_eq!((s.game.cur, s.game.round as usize), ((f + k) % 4, k / 4));
            s = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
            assert_eq!(s.game.first, f);
        }
    }

    /// Game A: computer players, whole turns. Session B: every seat human, and each turn of A is issued to B as
    /// commands, taken from A's log (which cards, where to place, each roll with the random state it started
    /// from, how many moved in, each march). B must accept every command, write the same log and reach the same
    /// state: every turn of a computer player is a legal human turn, the rules are the same, the log is complete.
    fn replay(map: &Map, seed: u64, players: usize, nets: Vec<Option<&net::Net>>, max_turns: u32) -> (u32, usize) {
        replay_with(map, seed, players, nets, max_turns, |_| {})
    }

    fn replay_with<'a>(map: &'a Map, seed: u64, players: usize, nets: Vec<Option<&'a net::Net>>, max_turns: u32, set: impl FnOnce(&mut Game<'a>)) -> (u32, usize) {
        let mut a = Game::new(map, seed, players);
        a.nets = nets;
        set(&mut a);
        a.max_turns = max_turns;
        a.start_log();
        let mut b = Session::new(map, seed, vec![true; players], vec![None; players]);
        b.game.max_turns = max_turns; b.game.growth = a.growth; b.game.levy = a.levy; b.game.series = a.series; b.game.rounds = a.rounds; b.game.spoils = a.spoils;
        b.left = b.game.reinforcements(b.game.cur as u8);
        let mut done = 0;
        while a.winner == NONE {
            a.step();
            let events = a.log.as_ref().unwrap()[done..].to_vec();
            for e in &events {
                let at = format!("seed {} turn {} {:?}", seed, a.turns, e);
                match *e {
                    Event::Trade { cards, .. } => {
                        let h = &b.game.hands[b.game.cur];
                        let i: Vec<usize> = cards.iter().map(|c| h.iter().position(|x| x == c).expect(&at)).collect();
                        b.trade(i[0], i[1], i[2]).expect(&at);
                    }
                    Event::Place { t, n, .. } => { b.place(t as usize, n).expect(&at); }
                    Event::Phase { phase, .. } if phase > 0 => b.end_phase().expect(&at),
                    Event::Attack { from, to, conquered, moved, rng, .. } => {
                        b.game.rng = Rng(rng);
                        let r = b.attack(from as usize, to as usize).expect(&at);
                        assert_eq!(r.conquered, conquered, "{}", at);
                        if b.pending.is_some() { b.move_in(moved).expect(&at); }
                    }
                    Event::Fortify { from, to, n, .. } => { b.fortify(from as usize, to as usize, n).expect(&at); }
                    _ => {}
                }
            }
            if b.phase != Phase::Over { b.end_turn().unwrap_or_else(|r| panic!("seed {} turn {}: end_turn {:?}", seed, a.turns, r)); }
            // the computer player's scoring draws random numbers between the rolls: the human seat draws none
            b.game.rng = Rng(a.rng.0);
            let (la, lb) = (a.log.as_ref().unwrap(), b.game.log.as_ref().unwrap());
            assert_eq!(la[done..], lb[done..], "seed {} turn {}: the logs differ", seed, a.turns);
            done = la.len();
            assert_eq!(a.hash(), b.game.hash(), "seed {} turn {}: the states differ", seed, a.turns);
            assert!(a.hands == b.game.hands && a.deck == b.game.deck && a.alive == b.game.alive && a.cur == b.game.cur && a.cards == b.game.cards,
                "seed {} turn {}: cards or seats differ", seed, a.turns);
        }
        assert_eq!(b.phase, Phase::Over);
        (a.turns, done)
    }

    #[test]
    fn a_bot_game_replayed_as_human_commands_is_the_same_game() {
        let map = map();
        let (mut turns, mut events) = (0u64, 0usize);
        for seed in 1..=2000u64 {
            let (t, e) = replay(&map, seed, players_for(seed), vec![None; 6], if seed % 5 == 0 { 25 } else { crate::MAX_TURNS });
            turns += t as u64; events += e;
        }
        for seed in 1..=60u64 { replay(&map, seed, 2, vec![None; 6], crate::MAX_TURNS); }
        println!("replayed 2060 games of the built-in player: {} turns, {} events", turns, events);
    }

    #[test]
    fn a_neural_game_replayed_as_human_commands_is_the_same_game() {
        let map = map();
        let mut rng = Rng(77);
        let nets: Vec<net::Net> = (0..4).map(|_| net::Net::random(&mut rng, 0.5)).collect();
        let (mut turns, mut capped) = (0u64, 0);
        for seed in 1..=300u64 {
            let players = players_for(seed);
            // every other seat a net, the turn limit short: the end by territories is replayed too
            let seats: Vec<Option<&net::Net>> = (0..players).map(|s| if (s + seed as usize) % 2 == 0 { Some(&nets[s % 4]) } else { None }).collect();
            let limit = if seed % 3 == 0 { 30 } else { 400 };
            let (t, _) = replay(&map, seed, players, seats, limit);
            turns += t as u64;
            if t >= limit { capped += 1; }
        }
        println!("replayed 300 games with neural seats: {} turns, {} ended at the turn limit", turns, capped);
    }

    /// players of format 2 (mind.rs), those who miss on purpose among them: their turns are legal human turns too, on the world
    /// map and from a start; noting what they weigh changes nothing; who never misses draws no chance for it
    #[test]
    fn a_deep_game_replayed_as_human_commands_is_the_same_game() {
        let map = map();
        let nets = deep_nets();
        let (mut turns, mut thoughts) = (0u64, 0usize);
        for seed in 1..=200u64 {
            let players = players_for(seed);
            let seats: Vec<Option<&net::Net>> = (0..players).map(|s| nets.get((s + seed as usize) % 7)).collect();
            turns += replay_with(&map, seed, players, seats.clone(), if seed % 3 == 0 { 30 } else { 120 }, |g| if seed % 2 == 0 { g.growth = 10; g.series = 1; g.rounds = true; g.spoils = true; }).0 as u64;
            let (mut a, mut b) = (Game::new(&map, seed, players), Game::new(&map, seed, players));
            a.spoils = seed % 4 < 2; b.spoils = a.spoils;
            a.nets = seats.clone(); b.nets = seats; b.start_log();
            while a.winner == NONE && a.turns < 120 {
                b.notes = Some(crate::mind::Notes::listen());
                a.step(); b.step();
                assert_eq!(a.hash(), b.hash(), "seed {}: noting changed the game", seed);
                let n = b.notes.take().unwrap();
                for t in &n.list {
                    assert!(t.pick < t.n as i32 && t.best < t.n as i32 && (t.kind == 1 || t.kind == 2 || t.pick >= 0) && t.mark <= b.log.as_ref().unwrap().len());
                    assert!(n.x[t.at..t.at + t.n * t.sees].iter().all(|v| v.is_finite() && v.abs() <= 8.0));
                }
                thoughts += n.list.len();
            }
        }
        println!("replayed 200 games of format 2: {} turns, {} decisions noted", turns, thoughts);
    }

    fn deep_nets() -> Vec<net::Net> {
        let mut rng = Rng(78);
        let mut nets: Vec<net::Net> = (0..4u32).map(|i| {
            let mut p = crate::learn::Pupil::fresh(&[[8, 4], [24, 8]][i as usize % 2], &[8], &mut rng).net;
            for w in p.attack.w.iter_mut() { *w *= 3.0; }
            let r = |miss, bold, firm, quit, idle, first| net::Rule { miss, bold, firm, quit, idle, first, ..Default::default() };
            p.rule = [r(0, 0, 0, 0, 0, 0), r(600, 100, 100, 0, 300, 3), r(300, 0, 0, 500, 0, 0), r(1000, 50, 20, 100, 100, 1)][i as usize];
            net::Net::deep(p)
        }).collect();
        // and two with a character (net.rs Rule): one shy who misses boldly, one who breaks and walls continents and rushes in
        for (i, (miss, shy, wreck, wall, rush, reap)) in [(400, 20, 0, 0, 0, 0), (200, 0, 1500, 1000, 1, 13)].into_iter().enumerate() {
            let mut p = crate::learn::Pupil::fresh(&[[8, 4], [24, 8]][i], &[8], &mut rng).net;
            for w in p.attack.w.iter_mut() { *w *= 3.0; }
            p.rule = net::Rule { miss, bold: 60, firm: 50, quit: 100, idle: 0, first: 0, shy, wreck, wall, rush, reap };
            nets.push(net::Net::deep(p));
        }
        nets
    }

    #[test]
    fn a_net_file_is_read_as_it_was_written() {
        for n in deep_nets() {
            let text = n.text();
            let (a, b) = (n.deep.as_ref().unwrap(), net::Net::parse(&text).unwrap().deep.unwrap());
            assert!(a.attack.w == b.attack.w && a.place.w == b.place.w && a.attack.size == b.attack.size && a.rule == b.rule);
            for bad in [text.replacen("-net 2 ", "-net 3 ", 1), text.replacen(&format!(" {}-", crate::mind::SEE_ATTACK), &format!(" {}-", crate::mind::SEE_ATTACK + 1), 1), text.lines().take(30).collect::<Vec<_>>().join("\n"), text.clone() + "1\n", text.replacen("-8", "-900", 1)] { assert!(net::Net::parse(&bad).is_err()); }
        }
        let old = include_str!("../../web/static/nets/nova.net");
        assert_eq!(net::Net::parse(old).unwrap().w.len(), net::PARAMS);
        // a net without a character is written as before, to the byte; one with it has four numbers more, never some of them
        let five = include_str!("../../web/static/nets/juno-5.net");
        assert_eq!(net::Net::parse(five).unwrap().text(), five);
        let six = include_str!("../../web/static/nets/juno-6.net");
        assert_eq!(net::Net::parse(six).unwrap().deep.unwrap().rule.shy, 15);
        let head = six.lines().next().unwrap();
        assert!(net::Net::parse(&six.replacen(head, head.rsplitn(3, ' ').last().unwrap(), 1)).is_err());
    }

    /// the same start, the old rule and the new one side by side: one army is enough to hold what was taken; the cards of who is driven
    /// out may be traded at once, must be from five on, and the right ends with the attack; saved and loaded; the bots use it
    #[test]
    fn one_army_moves_in_and_the_spoils_are_traded_at_once() {
        let map = map();
        for new in [false, true] {
            let set = |cards: &[u8]| {
                let mut s = Session::new(&map, 5, vec![true, true, true], vec![None; 3]);
                s.game.spoils = new;
                s.place(s.game.owned(0)[0] as usize, s.left).unwrap(); s.end_phase().unwrap();
                // seat 1 has one land left, with one army, beside a stack of seat 0's
                let a = s.game.owned(0)[0] as usize; let d = map.adj[a][0] as usize;
                for t in 0..42 { if s.game.owner[t] == 1 { s.game.owner[t] = 2; } }
                s.game.owner[d] = 1; s.game.armies[d] = 1; s.game.armies[a] = 40;
                s.game.hands[1] = cards.to_vec(); s.game.deck.retain(|c| !cards.contains(c));
                s.fight(a, d, Mode::All, 0).unwrap();
                s
            };
            let of = |s: &Session, k: u8, n: usize| -> Vec<u8> { (0..42u8).filter(|&c| s.game.kinds[c as usize] == k).take(n).collect() };
            let plain = Session::new(&map, 5, vec![true, true, true], vec![None; 3]);
            let (three, five) = (of(&plain, 0, 3), of(&plain, 0, 5));
            let mut s = set(&three);
            let m = s.pending.unwrap();
            assert_eq!(m.min, if new { 1 } else { 3 });
            assert!(!s.may_trade(), "first the armies move in");
            assert_eq!(s.move_in(m.min), Ok(true));
            assert_eq!((s.may_trade(), s.must_trade()), (new, false));
            let again = Session::load(&map, &s.save(), vec![]).unwrap();
            assert_eq!((again.may_trade(), again.hash()), (new, s.hash()));
            assert_eq!(s.adjust(1).is_ok(), new);
            if !new { assert_eq!(s.trade(0, 1, 2), Err(Reject::TradeNotNow)); continue; }
            // he need not: the attack goes on, and may end; then the right is gone
            let mut free = Session::load(&map, &s.save(), vec![]).unwrap();
            let (a, d) = (0..42).filter(|&t| free.game.owner[t] == 0 && free.game.armies[t] > 1).flat_map(|t| map.adj[t].iter().map(move |&o| (t, o as usize))).find(|&(_, o)| free.game.owner[o] == 2).unwrap();
            assert!(free.attack(a, d).is_ok());
            if let Some(m) = free.pending { free.move_in(m.max).unwrap(); }
            assert!(free.may_trade());
            free.end_phase().unwrap();
            assert!(!free.may_trade() && free.trade(0, 1, 2) == Err(Reject::TradeNotNow));
            // he does: the armies are placed before the next roll
            let worth = s.trade(0, 1, 2).unwrap();
            assert_eq!((s.left, s.phase, s.check_attack(a, d)), (worth, Phase::Attack, Err(Reject::MustPlace)));
            s.place(a, worth).unwrap();
            assert!(s.check_attack(a, d).is_ok() && !s.may_trade());
            let mut s = set(&five);
            s.move_in(1).unwrap();
            assert!(s.must_trade() && s.end_phase() == Err(Reject::MustTrade));
        }
        // computer players of every kind: the old rule leaves as many as rolled, the new one may leave one; every set is traded
        let nets = deep_nets();
        let mut ones = [0; 2];
        for seed in 1..=60u64 { for new in [false, true] {
            let players = players_for(seed);
            let mut g = Game::new(&map, seed, players);
            g.spoils = new; g.nets = (0..players).map(|s| nets.get((s + seed as usize) % 5)).collect(); g.start_log(); g.max_turns = 200;
            g.play();
            for e in g.log.as_ref().unwrap() { if let Event::Attack { na, conquered: true, moved, .. } = *e { if moved < na as u32 { ones[new as usize] += 1; } } }
            let seats: Vec<Option<&net::Net>> = (0..players).map(|s| nets.get((s + seed as usize) % 7)).collect();
            replay_with(&map, seed, players, seats, 200, |g| g.spoils = new);
        } }
        assert!(ones[0] == 0 && ones[1] > 50, "{:?}", ones);
    }

    /// what a seat may do now, picked at random: a human that plays by the rules and nothing else
    fn random_cmd(s: &Session, r: &mut Rng) -> Cmd {
        let g = &s.game;
        let p = g.cur as u8;
        if s.phase == Phase::Bot { return Cmd::Bot(g.cur); }
        if let Some(m) = s.pending { return Cmd::MoveIn(m.min + r.below(m.max - m.min + 1)); }
        let set = || { let (i, j, k) = g.best_set(g.cur).unwrap(); let h = &g.hands[g.cur]; Cmd::Trade(h[k], h[i], h[j]) };
        let own = g.owned(p);
        let place = |r: &mut Rng| Cmd::Place(own[r.below(own.len() as u32) as usize] as usize, 1 + r.below(s.left));
        match s.phase {
            Phase::Reinforce => {
                if s.may_trade() && g.best_set(g.cur).is_some() && (s.must_trade() || r.below(2) == 0) { set() }
                else if s.left > 0 { place(r) } else { Cmd::EndPhase }
            }
            Phase::Attack => {
                if s.must_trade() && (s.left == 0 || r.below(2) == 0) { return set(); }
                if s.left > 0 { return place(r); }
                let mut all = vec![];
                for &a in &own { if g.armies[a as usize] >= 2 { for &d in &g.map.adj[a as usize] { if g.owner[d as usize] != p { all.push((a as usize, d as usize)); } } } }
                if all.is_empty() || r.below(5) == 0 { return if r.below(3) == 0 { Cmd::EndTurn } else { Cmd::EndPhase }; }
                let (a, d) = all[r.below(all.len() as u32) as usize];
                if r.below(2) == 0 { Cmd::Blitz(a, d) } else { Cmd::Attack(a, d) }
            }
            _ => {
                let mut all = vec![];
                for &a in &own { if s.movable[a as usize] > 0 { for &d in &g.map.adj[a as usize] { if g.owner[d as usize] == p { all.push((a as usize, d as usize)); } } } }
                if all.is_empty() || r.below(3) == 0 { return Cmd::EndTurn; }
                let (a, d) = all[r.below(all.len() as u32) as usize];
                Cmd::Fortify(a, d, 1 + r.below(s.movable[a]))
            }
        }
    }

    /// play to a random point, save, load into a fresh game, go on in both with the same commands: the same hash
    /// after every command, to the end. Humans, the built-in player, nets, the deal and a start position.
    #[test]
    fn a_saved_game_goes_on_as_the_same_game() {
        let (world, small) = (map(), Map::parse(SMALL).unwrap());
        let mut rng = Rng(5);
        let mut nets: Vec<net::Net> = (0..2).map(|_| net::Net::random(&mut rng, 0.5)).collect();
        nets.extend(deep_nets());
        let (mut cmds, mut saves, mut wins) = (0u64, 0, 0);
        for seed in 1..=300u64 {
            let mut r = Rng(seed * 7919);
            let scenario = seed % 4 == 0;
            let players = if scenario { 2 } else { 2 + (seed % 5) as usize };
            let human: Vec<bool> = (0..players).map(|p| (p as u64 + seed) % 3 != 0).collect();
            let seats: Vec<Option<&net::Net>> = (0..players).map(|p| if !human[p] && (p as u64 + seed) % 2 == 0 { Some(&nets[(p + seed as usize) % 6]) } else { None }).collect();
            let mut a = if scenario { Session::scenario(&small, seed, human, seats.clone(), vec![false; 2]).unwrap() } else { Session::new(&world, seed, human, seats.clone()) };
            a.game.max_turns = 150;
            let stop = r.below(900) as u64;
            let mut b: Option<Session> = None;
            let mut n = 0u64;
            while a.game.winner == NONE {
                if n == stop {
                    let bytes = a.save();
                    let fresh = Session::load(if scenario { &small } else { &world }, &bytes, seats.clone()).unwrap();
                    assert_eq!(fresh.save(), bytes, "seed {}: a loaded game saves the same bytes", seed);
                    assert!(Session::load(&world, &bytes[..bytes.len() - 1], seats.clone()).is_err() && (scenario || Session::load(&small, &bytes, seats.clone()).is_err()));
                    b = Some(fresh); saves += 1;
                }
                let c = random_cmd(&a, &mut r);
                let ra = a.apply(c);
                assert!(ra.is_ok(), "seed {} command {} {:?}: {:?}", seed, n, c, ra);
                if let Some(b) = b.as_mut() {
                    assert_eq!(b.apply(c), ra, "seed {} command {} {:?}", seed, n, c);
                    assert_eq!(a.hash(), b.hash(), "seed {} command {} {:?}: the hashes differ", seed, n, c);
                }
                n += 1;
            }
            if let Some(b) = b { assert_eq!((a.game.hash(), a.phase), (b.game.hash(), b.phase)); wins += 1; }
            cmds += n;
        }
        // the hash sees what the old one does not: a hand, the armies left to place
        let mut a = Session::new(&world, 1, vec![true, false], vec![None, None]);
        let (h0, g0) = (a.hash(), a.game.hash());
        a.game.hands[0].push(3);
        assert!(a.hash() != h0 && a.game.hash() == g0);
        // a command for another seat or another moment is refused
        assert_eq!(a.apply(Cmd::Bot(0)), Err(Reject::NotABot));
        assert_eq!(a.apply(Cmd::Bot(1)), Err(Reject::NotThisSeat));
        assert_eq!(a.apply(Cmd::Trade(1, 2, 3)), Err(Reject::BadCards));
        let mut c = Session::new(&world, 1, vec![false, false], vec![None, None]);
        assert_eq!(c.apply(Cmd::Bot(1)), Err(Reject::NotThisSeat));
        assert_eq!(c.apply(Cmd::Bot(0)), Ok(0));
        println!("saved 300 games: {} commands, {} saved mid-game and played on in step to the end ({} games)", cmds, saves, wins);
    }

    /// a session at a random moment of a random game, by legal commands only
    fn random_session<'m>(map: &'m Map, seed: u64, steps: u32) -> Session<'m> {
        let mut r = Rng(seed ^ 0xABCDEF);
        let players = 2 + (seed % 5) as usize;
        let mut s = Session::new(map, seed, (0..players).map(|p| (p as u64 + seed) % 2 == 0).collect(), vec![None; players]);
        for _ in 0..steps { if s.game.winner != NONE { break; } let c = random_cmd(&s, &mut r); s.apply(c).unwrap(); }
        s
    }

    #[test]
    fn a_fight_stops_where_its_mode_says() {
        let map = map();
        let (mut fights, mut rolls) = (0u32, 0u32);
        let mut stops = [0u32; 6];
        for seed in 1..=3000u64 {
            let s = random_session(&map, seed, 30 + (seed % 400) as u32);
            if s.game.winner != NONE || s.phase != Phase::Attack || s.pending.is_some() || s.left > 0 || s.must_trade() { continue; }
            let p = s.game.cur as u8;
            let Some((from, to)) = (0..42).flat_map(|a| map.adj[a].iter().map(move |&d| (a, d as usize)))
                .filter(|&(a, d)| s.game.owner[a] == p && s.game.owner[d] != p && s.game.armies[a] >= 2).max_by_key(|&(a, _)| s.game.armies[a]) else { continue };
            let mut r = Rng(seed);
            let mode = match seed % 4 { 0 => Mode::Once, 1 => Mode::Commit(1 + r.below(8)), 2 => Mode::All, _ => Mode::Weardown };
            let keep = if seed % 3 == 0 { r.below(s.game.armies[from] + 2) } else { 0 };
            let bytes = s.save();
            let (mut x, mut y) = (Session::load(&map, &bytes, vec![]).unwrap(), Session::load(&map, &bytes, vec![]).unwrap());
            let (a0, d0) = (x.game.armies[from], x.game.armies[to]);
            let f = x.fight(from, to, mode, keep).unwrap();
            // the same rolls one by one, from the same random state, are the same game and the same events
            for _ in 0..f.rolls { y.attack(from, to).unwrap(); }
            assert_eq!((x.hash(), x.game.log.clone()), (y.hash(), y.game.log.clone()), "seed {} {:?}", seed, mode);
            assert_eq!(x.game.log.as_ref().unwrap().len() as u32, f.rolls, "one event per roll");
            let (a, took) = (x.game.armies[from] + if x.game.owner[to] == p { f.last.moved } else { 0 }, x.game.owner[to] == p);
            assert_eq!((f.loss_a, f.loss_d, took), (a0 - a, if took { d0 } else { d0 - x.game.armies[to] }, f.stop == Stop::Conquered), "seed {} {:?}", seed, mode);
            let risk = |a: u32, d: u32| std::cmp::min(std::cmp::min(3, a - 1), std::cmp::min(2, d));
            match f.stop {
                Stop::Once => assert!(mode == Mode::Once && f.rolls == 1),
                Stop::Conquered => assert!(mode != Mode::Weardown),
                Stop::Cannot => assert!(a == 1),
                Stop::Commit => assert!(matches!(mode, Mode::Commit(n) if f.loss_a <= n && f.loss_a + risk(a, x.game.armies[to]) > n)),
                Stop::Keep => assert!(a - risk(a, x.game.armies[to]) < keep),
                Stop::Weardown => assert!(mode == Mode::Weardown && x.game.armies[to] <= risk(a, x.game.armies[to])),
            }
            if let Mode::Commit(n) = mode { assert!(f.loss_a <= n, "seed {}: more than {} lost", seed, n); }
            if mode == Mode::Weardown { assert!(!took && x.game.armies[to] >= 1); }
            if keep > 0 && a0 >= keep { assert!(a >= keep, "seed {}: the source fell below {}", seed, keep); }
            // after a conquest the armies moved in may still be changed, until something else is done
            if let Some(m) = x.pending {
                x.move_in(m.min).unwrap();
                assert_eq!(x.adjust(m.max + 1), Err(Reject::BadAmount));
                assert_eq!(x.adjust(m.max), Ok(m.max));
                assert_eq!((x.game.armies[from], x.game.armies[to]), (1, m.max));
                assert_eq!(x.adjust(m.min), Ok(m.min));
                assert_eq!((x.game.armies[from], x.game.armies[to]), (m.max + 1 - m.min, m.min));
                let again = Session::load(&map, &x.save(), vec![]).unwrap();
                assert_eq!(again.last, x.last);
                if x.game.winner == NONE && !x.must_trade() && x.left == 0 {
                    x.end_phase().unwrap();
                    assert_eq!(x.adjust(m.max), Err(Reject::NoMovePending));
                }
            }
            fights += 1; rolls += f.rolls; stops[f.stop as usize] += 1;
        }
        println!("fights {}: {} rolls; stops once/conquered/cannot/commit/keep/weardown {:?}", fights, rolls, stops);
        assert!(fights > 500 && stops.iter().all(|&n| n > 0));
    }

    #[test]
    fn the_odds_are_the_dice() {
        // the known chances of a single roll
        let one = |a, d| odds(a, d, Mode::Once, 0);
        assert!((one(2, 1).take - 15.0 / 36.0).abs() < 1e-12 && (one(4, 1).take - 855.0 / 1296.0).abs() < 1e-12);
        assert!((one(4, 2).take - 2890.0 / 7776.0).abs() < 1e-12 && (one(3, 2).take - 295.0 / 1296.0).abs() < 1e-12);
        assert_eq!(odds(1, 5, Mode::All, 0).take, 0.0);
        // against the real dice: many fights from the same position
        let map = map();
        let mut worst = 0f64;
        for (i, &(a, d, mode, keep)) in [(5u32, 3u32, Mode::All, 0u32), (10, 10, Mode::All, 0), (12, 6, Mode::Commit(5), 0), (20, 15, Mode::Commit(10), 0), (9, 7, Mode::Weardown, 0),
            (15, 8, Mode::All, 6), (3, 1, Mode::Once, 0), (30, 4, Mode::Commit(2), 0)].iter().enumerate() {
            let mut s = Session::new(&map, 100 + i as u64, vec![true, true], vec![None, None]);
            let l = s.left; let t = s.game.owned(0)[0] as usize;
            s.place(t, l).unwrap(); s.end_phase().unwrap();
            let (from, to) = (0..42).flat_map(|x| map.adj[x].iter().map(move |&y| (x, y as usize))).find(|&(x, y)| s.game.owner[x] == 0 && s.game.owner[y] == 1).unwrap();
            s.game.armies[from] = a; s.game.armies[to] = d;
            let bytes = s.save();
            let want = s.chance(from, to, mode, keep).unwrap();
            let (n, mut take, mut la, mut ld) = (20000u32, 0u32, 0u64, 0u64);
            let mut rng = Rng(7 + i as u64);
            for _ in 0..n {
                let mut x = Session::load(&map, &bytes, vec![]).unwrap();
                x.game.log = None;
                x.game.rng = Rng(rng.next());
                x.game.log = Some(vec![]);
                let f = x.fight(from, to, mode, keep).unwrap();
                take += (f.stop == Stop::Conquered) as u32; la += f.loss_a as u64; ld += f.loss_d as u64;
            }
            let got = Odds { take: take as f64 / n as f64, loss_a: la as f64 / n as f64, loss_d: ld as f64 / n as f64 };
            let off = (got.take - want.take).abs().max((got.loss_a - want.loss_a).abs() / a as f64).max((got.loss_d - want.loss_d).abs() / d as f64);
            assert!(off < 0.012, "{} against {} {:?} keep {}: computed {:?}, rolled {:?}", a, d, mode, keep, want, got);
            worst = worst.max(off);
        }
        println!("odds against 8 x 20000 fights with the real dice: the largest difference {:.4}", worst);
    }

    #[test]
    fn a_hint_changes_nothing_and_is_legal() {
        let map = map();
        let mut rng = Rng(3);
        let brain = net::Net::random(&mut rng, 0.5);
        let deep = deep_nets();
        let (mut hints, mut kinds) = (0u32, std::collections::BTreeMap::new());
        for seed in 1..=4000u64 {
            let s = random_session(&map, seed, 5 + (seed % 300) as u32);
            if s.game.winner != NONE || s.phase == Phase::Bot { assert!(s.suggest(None).is_err()); continue; }
            let (bytes, hash, random) = (s.save(), s.hash(), s.game.rng.0);
            let net = if seed % 5 == 0 { Some(&brain) } else if seed % 5 == 1 { Some(&deep[seed as usize % 4]) } else { None };
            let h = s.suggest(net).unwrap();
            assert_eq!(s.suggest(net).unwrap(), h, "seed {}: the same hint for the same state", seed);
            assert!(s.save() == bytes && s.hash() == hash && s.game.rng.0 == random, "seed {}: a hint changed the game", seed);
            let mut x = Session::load(&map, &bytes, vec![]).unwrap();
            assert!(x.apply(h.cmd).is_ok(), "seed {}: the hint {:?} is refused: {:?}", seed, h, x.apply(h.cmd));
            if let Some(o) = h.odds { assert!(o.take > 0.0 && o.take <= 1.0 && matches!(h.cmd, Cmd::Attack(..))); }
            hints += 1; *kinds.entry(h.why as u8).or_insert(0u32) += 1;
        }
        println!("hints {}: by reason {:?}", hints, kinds);
        assert!(hints > 2000 && kinds.len() >= 12);
    }

    /// a game that begins late: the computer players play the opening, then a seat is a human's
    #[test]
    fn a_seat_taken_over() {
        let map = map();
        let mut s = Session::new(&map, 11, vec![false; 4], vec![None; 4]);
        for _ in 0..20 { s.apply(Cmd::Bot(s.game.cur)).unwrap(); }
        let seat = (s.game.cur + 2) % 4;
        assert_eq!(s.apply(Cmd::Seat(9)), Err(Reject::NotThisSeat));
        assert_eq!(s.apply(Cmd::Seat(seat)), Ok(0));
        assert_eq!(s.apply(Cmd::Seat(seat)), Err(Reject::NotThisSeat));
        while s.phase == Phase::Bot { s.apply(Cmd::Bot(s.game.cur)).unwrap(); }
        assert_eq!((s.game.cur, s.phase, s.left), (seat, Phase::Reinforce, s.game.reinforcements(seat as u8)));
        assert_eq!(s.apply(Cmd::Seat((seat + 1) % 4)), Err(Reject::WrongPhase));
        let again = Session::load(&map, &s.save(), vec![]).unwrap();
        assert_eq!((again.hash(), again.human.clone()), (s.hash(), s.human.clone()));
    }

    /// not a test: prints games of the nets in NETS (a folder with A.net and B.net) against the built-in player, one
    /// line per seed as bollwerk-sim does, for tests/fixtures/nets-*.txt (the browser's core must play the same games)
    #[test]
    #[ignore]
    fn print_net_games() {
        let map = map();
        let dir = std::path::PathBuf::from(std::env::var("NETS").expect("NETS=<folder>"));
        let (a, b) = (net::Net::load(&dir.join("A.net")).unwrap(), net::Net::load(&dir.join("B.net")).unwrap());
        for seed in 1..=60u64 {
            let mut g = Game::new(&map, seed, 4);
            g.nets = vec![None, Some(&a), None, Some(&b)];
            let winner = g.play();
            println!("NET {} 4 {} {} {} {:016x}", seed, winner, g.turns, g.trades, g.hash());
        }
    }

    /// a seat's kinds in hand, for building a hand by force
    fn give(s: &mut Session, kinds: &[u8]) {
        let p = s.game.cur;
        s.game.hands[p].clear();
        for &k in kinds {
            let n = s.game.owner.len() as u8;
            let card = if k == 3 { n } else { (0..n).find(|&c| s.game.kinds[c as usize] == k && !s.game.hands[p].contains(&c)).unwrap() };
            s.game.deck.retain(|&c| c != card);
            s.game.hands[p].push(card);
        }
    }

    #[test]
    fn a_human_turn_and_what_is_refused() {
        let map = map();
        let mut s = Session::new(&map, 5, vec![true, false, false], vec![None; 3]);
        assert_eq!((s.phase, s.game.cur, s.left), (Phase::Reinforce, 0, s.game.reinforcements(0)));
        assert_eq!(s.bot_turn(), Err(Reject::NotABot));
        let own = s.game.owned(0);
        let front = *own.iter().find(|&&t| map.adj[t as usize].iter().any(|&o| s.game.owner[o as usize] != 0)).unwrap() as usize;
        let foe = *map.adj[front].iter().find(|&&o| s.game.owner[o as usize] != 0).unwrap() as usize;
        let far = (0..42).find(|&t| s.game.owner[t] != 0 && !map.adj[front].contains(&(t as u8))).unwrap();

        // the wrong time, the wrong place
        assert_eq!(s.attack(front, foe), Err(Reject::WrongPhase));
        assert_eq!(s.end_phase(), Err(Reject::MustPlace));
        assert_eq!(s.end_turn(), Err(Reject::WrongPhase));
        assert_eq!(s.place(foe, 1), Err(Reject::NotOwner));
        assert_eq!(s.place(99, 1), Err(Reject::BadTerritory));
        assert_eq!(s.place(front, 0), Err(Reject::BadAmount));
        assert_eq!(s.place(front, s.left + 1), Err(Reject::BadAmount));
        assert_eq!(s.trade(0, 1, 2), Err(Reject::BadCards));
        assert_eq!(s.move_in(1), Err(Reject::NoMovePending));

        // three cards that are no set, then a set: its armies, and two on a card's territory one owns
        give(&mut s, &[0, 0, 1]);
        assert_eq!(s.trade(0, 1, 2), Err(Reject::NotASet));
        assert_eq!(s.trade(0, 0, 1), Err(Reject::BadCards));
        give(&mut s, &[0, 1, 2, 3]);
        let (left, armies): (u32, u32) = (s.left, s.game.armies.iter().sum());
        let own_cards = s.game.hands[0][..3].iter().filter(|&&c| s.game.owner[c as usize] == 0).count() as u32;
        assert_eq!(s.trade(2, 0, 1), Ok(4));
        assert_eq!(s.left, left + 4);
        assert_eq!(s.game.armies.iter().sum::<u32>(), armies + 2 * own_cards);
        assert_eq!((s.game.hands[0].len(), s.game.trades), (1, 1));

        // five cards: nothing before a trade; after the first army no more trades
        give(&mut s, &[0, 0, 1, 1, 2]);
        assert!(s.must_trade());
        assert_eq!(s.place(front, 1), Err(Reject::MustTrade));
        assert_eq!(s.trade(0, 2, 4), Ok(6));
        give(&mut s, &[1, 1, 1]);
        assert_eq!(s.place(front, 1), Ok(1));
        assert_eq!(s.trade(0, 1, 2), Err(Reject::TradeNotNow));
        let all = s.left;
        assert_eq!(s.place(front, all), Ok(all));
        assert_eq!(s.place(front, 1), Err(Reject::BadAmount));
        assert_eq!(s.end_phase(), Ok(()));

        // attack
        assert_eq!(s.phase, Phase::Attack);
        assert_eq!(s.attack(front, front), Err(Reject::NotEnemy));
        assert_eq!(s.attack(foe, front), Err(Reject::NotOwner));
        assert_eq!(s.attack(front, far), Err(Reject::NotAdjacent));
        assert_eq!(s.fortify(front, front, 1), Err(Reject::WrongPhase));
        s.game.armies[foe] = 1;
        let b = s.blitz(front, foe).unwrap();
        assert!(b.last.conquered && s.game.owner[foe] == 0);
        let m = s.pending.expect("a stack this large may move in more than the dice");
        assert_eq!((m.min, m.max, s.game.armies[foe]), (b.last.na as u32, s.game.armies[front] + m.min - 1, m.min));
        assert_eq!(s.end_phase(), Err(Reject::MustMoveIn));
        assert_eq!(s.attack(front, far), Err(Reject::MustMoveIn));
        assert_eq!(s.move_in(m.max + 1), Err(Reject::BadAmount));
        assert_eq!(s.move_in(m.min - 1), Err(Reject::BadAmount));
        assert_eq!(s.move_in(m.max - 1), Ok(false));
        assert_eq!((s.game.armies[front], s.game.armies[foe]), (2, m.max - 1));
        assert!(matches!(s.game.log.as_ref().unwrap().last(), Some(Event::Attack { moved, conquered: true, .. }) if *moved == m.max - 1));
        s.game.armies[front] = 1;
        assert_eq!(s.check_attack(front, far), Err(Reject::NotAdjacent));
        if let Some(&o) = map.adj[front].iter().find(|&&o| s.game.owner[o as usize] != 0) { assert_eq!(s.attack(front, o as usize), Err(Reject::TooFewArmies)); }
        s.game.armies[front] = 2;

        // fortify: what stood there may march one territory, arrivals do not march on, one stays
        assert_eq!(s.end_phase(), Ok(()));
        assert_eq!(s.phase, Phase::Fortify);
        let stood = s.game.armies[foe];
        assert_eq!(s.fortify(foe, far, 1), Err(Reject::NotOwner));
        assert_eq!(s.fortify(foe, front, stood), Err(Reject::BadAmount));
        assert_eq!(s.fortify(foe, front, stood - 1), Ok(stood - 1));
        assert_eq!((s.game.armies[foe], s.game.armies[front]), (1, stood + 1));
        assert_eq!(s.fortify(front, foe, 2), Err(Reject::BadAmount));
        assert_eq!(s.fortify(foe, front, 1), Err(Reject::BadAmount));
        assert_eq!(s.fortify(front, foe, 1), Ok(1));
        assert_eq!(s.attack(front, far), Err(Reject::WrongPhase));

        // the end: a card for the conquest, the computer players play
        let cards = s.game.hands[0].len();
        assert_eq!(s.end_turn(), Ok(()));
        assert_eq!((s.game.hands[0].len(), s.phase, s.game.cur), (cards + 1, Phase::Bot, 1));
        assert_eq!(s.place(front, 1), Err(Reject::NotYourTurn));
        assert_eq!(s.bot_turn(), Ok(()));
        assert_eq!(s.bot_turn(), Ok(()));
        assert_eq!((s.phase, s.game.cur, s.game.turns), (Phase::Reinforce, 0, 3));
        for r in REJECTS { assert!(!r.reason().is_empty() && REJECTS[r.code() as usize - 1] == r); }
    }

    const SMALL: &str = "C 0 2 West\nC 1 3 Ost\nT 0 0 Aa\nT 1 0 Bb\nT 2 0 Cc\nT 3 1 Dd\nT 4 1 Ee\nT 5 1 Ff\nT 6 1 Gg\n\
A 0 1\nA 1 2\nA 2 3\nA 3 4\nA 4 5\nA 5 6\nA 0 6\nA 1 5\nS 0 Rom\nS 1 Karthago mit Leerzeichen\nH 0 0 5\nH 1 0 3\nH 4 1 4\nH 5 1 4\n";

    /// a small map with a start position: two sides, three territories nobody holds
    #[test]
    fn a_start_position_with_a_neutral_garrison() {
        let map = Map::parse(SMALL).unwrap();
        assert_eq!((map.names.len(), map.sides.clone(), map.holders.len()), (7, vec!["Rom".to_string(), "Karthago mit Leerzeichen".to_string()], 4));
        for bad in ["H 0 0 0\n", "H 0 2 1\n", "H 9 0 1\n", "H 0 1 2\n", "S 3 Zu weit\n", "X 1 2\n"] {
            assert!(Map::parse(&format!("{}{}", SMALL, bad)).is_err(), "{}", bad);
        }
        assert!(Session::scenario(&self::map(), 1, vec![true, false], vec![], vec![false; 2]).is_err());
        assert!(Session::scenario(&map, 1, vec![true, false], vec![], vec![true, false]).is_err());
        let mut s = Session::scenario(&map, 3, vec![true, false], vec![None, None], vec![false; 2]).unwrap();
        assert_eq!(s.game.owner, vec![0, 0, 2, 2, 1, 1, 2]);
        assert_eq!(s.game.armies, vec![5, 3, 2, 2, 4, 4, 2]);
        assert_eq!((s.neutral.clone(), s.game.players, s.game.alive.clone(), s.game.cards), (vec![false, false, true], 3, vec![true, true, false], 8));
        assert_eq!((s.phase, s.left), (Phase::Reinforce, 3));
        // take a neutral territory: no elimination while the garrison holds more
        s.place(1, 3).unwrap();
        s.end_phase().unwrap();
        s.game.armies[2] = 1;
        let b = s.blitz(1, 2).unwrap();
        assert!(b.last.conquered);
        if let Some(m) = s.pending { assert_eq!(s.move_in(m.min), Ok(false)); }
        assert_eq!(s.game.winner, NONE);
        s.end_turn().unwrap();
        // the garrison never gets a turn: the seats alternate until one side is left, and that side wins although
        // the garrison still stands
        let mut seats = vec![];
        for _ in 0..6 {
            if s.game.winner != NONE { break; }
            seats.push(s.game.cur);
            if s.phase == Phase::Bot { s.bot_turn().unwrap(); } else { let l = s.left; let t = s.game.owned(0)[0] as usize; s.place(t, l).unwrap(); s.end_phase().unwrap(); s.end_turn().unwrap(); }
        }
        assert!(seats.iter().all(|&c| c < 2) && seats.windows(2).all(|w| w[0] != w[1]), "{:?}", seats);
        for t in 0..7 { if s.game.owner[t] == 1 { s.game.owner[t] = 0; } }
        s.game.owner[4] = 1; s.game.armies[4] = 1; s.game.armies[3] = 20; s.game.owner[3] = 0; s.game.owner[6] = 2;
        while s.phase == Phase::Bot { s.bot_turn().unwrap(); }
        if s.game.winner == NONE {
            let l = s.left; s.place(3, l).unwrap(); s.end_phase().unwrap();
            s.blitz(3, 4).unwrap();
            if let Some(m) = s.pending { s.move_in(m.max).unwrap(); }
            assert_eq!((s.game.winner, s.phase, s.game.owner[6]), (0, Phase::Over, 2));
        }
        // computer players only, on the small map: the random deal and the start position both end
        for seed in 1..=200u64 {
            let mut g = Game::new(&map, seed, 2 + (seed % 3) as usize);
            g.play();
            let mut s = Session::scenario(&map, seed, vec![false, false], vec![None, None], vec![false; 2]).unwrap();
            while s.game.winner == NONE { s.bot_turn().unwrap(); }
            assert!(s.game.winner < 2, "seed {}: the garrison cannot win", seed);
        }
        // a side of the map as the garrison: three sides, the first one neutral, every territory held
        let three = Map::parse(&format!("{}S 2 Numider\nH 2 2 3\nH 3 2 2\nH 6 0 2\n", SMALL)).unwrap();
        for seed in 1..=100u64 {
            let mut s = Session::scenario(&three, seed, vec![false; 3], vec![None; 3], vec![true, false, false]).unwrap();
            assert_eq!((s.game.players, s.game.cur, s.game.alive.clone()), (3, 1, vec![false, true, true]));
            while s.game.winner == NONE { assert!(s.game.cur > 0); s.bot_turn().unwrap(); }
            assert!(s.game.winner > 0, "seed {}: the garrison cannot win", seed);
        }
    }

    /// the council's turn, told as events, is a legal human's turn with the same end
    #[test]
    fn a_council_game_replayed_as_human_commands_is_the_same_game() {
        let map = map();
        let net = |t: &str| net::Net::parse(t).unwrap();
        let small = [net(include_str!("../../web/static/nets/A.net")), net(include_str!("../../web/static/nets/rat-1.net"))];
        let council = crate::council::Council { nets: small.iter().collect(), games: 2, places: 3 };
        for seed in 1..=24u64 {
            let players = players_for(seed);
            let (turns, _) = replay_with(&map, seed, players, vec![None; players], 150, |g| {
                for s in 0..players { if (s + seed as usize) % 2 == 0 { g.council[s] = Some(&council); } }
            });
            assert!(turns > 3);
        }
    }

    /// one against two: allies never attack each other, they win together, and the sides are saved and loaded
    #[test]
    fn allies_fight_side_by_side() {
        let map = map();
        for seed in 1..=60u64 {
            let mut s = Session::new(&map, seed, vec![false; 3], vec![None; 3]);
            let plain = s.save();
            s.game.team = vec![0, 1, 1]; s.game.bond = seed % 2 == 0;
            assert!(s.save().len() == plain.len() + 4 + 3);
            assert_eq!(Session::load(&map, &s.save(), vec![None; 3]).unwrap().game.team, vec![0, 1, 1]);
            let (g, mut turns) = (&mut s.game, 0);
            while g.winner == NONE {
                let (me, before) = (g.cur as u8, g.owner.clone());
                g.step();
                for t in 0..before.len() { if before[t] != g.owner[t] { assert!(g.foe(me, before[t]), "an ally was attacked"); } }
                turns += 1;
                assert!(turns <= 5000);
            }
            assert!((0..3).all(|p| !g.alive[p] || !g.foe(g.winner, p as u8)) || g.turns >= g.max_turns);
        }
    }

    /// the bond: a continent held by allies brings its bonus once, divided by their lands; an ally's land is crossed, two are not
    #[test]
    fn allies_do_not_block_each_other() {
        let map = map();
        let mut s = Session::new(&map, 3, vec![true, false, false, false], vec![None; 4]);
        s.game.team = vec![0, 0, 2, 0];
        for o in s.game.owner.iter_mut() { *o = 2; }
        let c = (0..map.bonus.len()).max_by_key(|&c| map.cont_terr[c].len()).unwrap();
        let lands = &map.cont_terr[c];
        for (i, &t) in lands.iter().enumerate() { s.game.owner[t as usize] = if i % 4 == 3 { 1 } else { 0 }; }
        let of = |s: &Session, p| (s.game.owns_continent(p, c), s.game.share(p, c));
        assert_eq!((of(&s, 0), of(&s, 1)), ((false, 0), (false, 0)));
        s.game.bond = true;
        let (a, b, all, k) = (of(&s, 0), of(&s, 1), lands.len() as u32, (lands.len() / 4) as u32);
        assert!(a.0 && b.0 && a.1 + b.1 == map.bonus[c] && b.1 == map.bonus[c] * k / all);
        assert_eq!((of(&s, 3), of(&s, 2)), ((true, 0), (false, 0)));      // an ally without a land there gets nothing of it
        let mut t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
        assert!(t.game.bond && t.hash() == s.hash());
        // from - ally - foe: across one land, not two
        let (from, by, to) = (0..42).flat_map(|x| map.adj[x].iter().map(move |&y| (x, y as usize))).flat_map(|(x, y)| map.adj[y].iter().map(move |&z| (x, y, z as usize)))
            .find(|&(x, _, z)| x != z && !map.adj[x].contains(&(z as u8))).unwrap();
        for o in t.game.owner.iter_mut() { *o = 1; }
        t.game.owner[from] = 0; t.game.owner[to] = 2; t.game.armies[from] = 9;
        t.phase = Phase::Attack; t.left = 0;
        assert_eq!(t.check_attack(from, to), Ok(()));
        t.game.bond = false; assert_eq!(t.check_attack(from, to), Err(Reject::NotAdjacent)); t.game.bond = true;
        let far = (0..42).find(|&f| f != from && !t.game.around(0, from).contains(&(f as u8))).unwrap();
        t.game.owner[far] = 2; assert_eq!(t.check_attack(from, far), Err(Reject::NotAdjacent));
        for x in 0..42 { if map.adj[from].contains(&(x as u8)) { t.game.owner[x] = 2; } }      // enemies all round: no way through them
        assert_eq!(t.check_attack(from, to), Err(Reject::NotAdjacent));
        t.game.owner[by] = 1; t.game.owner[to] = 0; t.phase = Phase::Fortify; t.movable[from] = 8;
        assert_eq!(t.fortify(from, to, 3), Ok(3));
    }

    /// a border of one direction, and a land that costs its owner armies: three stay at least
    #[test]
    fn one_way_and_toll() {
        let map = Map::parse("C 0 5 a\nC 1 4 b\nT 0 0 x\nT 1 0 y\nT 2 1 z\nA 0 1\nA 1 2\nO 0 2\nV 1 2\nV 2 9\n").unwrap();
        assert_eq!((map.adj[0].clone(), map.adj[2].clone(), map.toll.clone()), (vec![1, 2], vec![1], vec![0, 2, 9]));
        let mut s = Session::new(&map, 3, vec![true, false], vec![None; 2]);
        s.game.owner = vec![0, 0, 1]; s.game.armies = vec![5, 5, 5];
        assert_eq!((s.game.reinforcements(0), s.game.reinforcements(1)), (3 + 5 - 2, 3));
        s.game.cur = 0; s.phase = Phase::Attack; s.left = 0;
        assert_eq!(s.check_attack(0, 2), Ok(()));
        s.game.owner = vec![1, 1, 0];
        assert_eq!(s.check_attack(2, 0), Err(Reject::NotAdjacent));
        let t = Session::load(&map, &s.save(), vec![None; 2]).unwrap(); assert_eq!(t.save(), s.save());
        assert!(Map::parse("C 0 5 a\nT 0 0 x\nV 3 1\n").is_err());
    }

    /// the lands' own armies grow by steps of their own, whatever the continents do; saved and loaded; none: as ever
    #[test]
    fn the_lands_bring_more_by_the_round() {
        let map = map();
        let mut s = Session::new(&map, 3, vec![true, false, false, false], vec![None; 4]);
        s.game.rounds = true;
        for o in s.game.owner.iter_mut() { *o = 1; }
        for c in 0..14 { s.game.owner[c * 3] = 0; }                      // no continent is all his
        for (levy, want) in [(0, [4, 4, 4, 4]), (101, [4, 5, 6, 8]), (102, [4, 6, 9, 14]), (103, [4, 9, 14, 24]), (10, [4, 6, 10, 27])] {
            s.game.levy = levy;
            for (round, n) in [0, 5, 10, 20].into_iter().zip(want) { s.game.round = round; assert_eq!(s.game.reinforcements(0), n, "{levy} {round}"); }
            let t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
            assert_eq!((t.game.levy, t.game.growth, t.save()), (levy, 0, s.save()));
        }
        s.game.levy = 104; assert!(Session::load(&map, &s.save(), vec![None; 4]).is_err());
    }

    /// the growth: nothing in the first round, five per cent more each round after; saved and loaded; none: as ever
    #[test]
    fn bonuses_and_sets_grow_by_the_round() {
        let map = map();
        let mut s = Session::new(&map, 9, vec![true, false, false, false], vec![None; 4]);
        let plain = s.save();
        for &t in &map.cont_terr[0] { s.game.owner[t as usize] = 0; }
        let lands = std::cmp::max(3, s.game.count(0) / 3);
        s.game.turns = 400;
        assert_eq!((s.game.reinforcements(0), s.game.next_set()), (lands + map.bonus[0], 4));
        s.game.growth = 5;
        for (turns, bonus, set) in [(0, 5, 4), (3, 5, 4), (4, 5, 4), (12, 6, 5), (20, 6, 5), (60, 10, 8), (240, 93, 75), (4000, 93, 75)] {
            s.game.turns = turns;
            assert_eq!((turns, s.game.grown(5), s.game.next_set()), (turns, bonus, set));
            assert_eq!(s.game.reinforcements(0), lands + s.game.grown(map.bonus[0]));
        }
        let t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
        assert_eq!((t.game.growth, t.save()), (5, s.save()));
        assert_eq!(Session::load(&map, &plain, vec![None; 4]).unwrap().game.growth, 0);
        assert_eq!(plain.len() + 4, { let mut p = Session::load(&map, &plain, vec![None; 4]).unwrap(); p.game.growth = 5; p.save().len() });
    }

    /// one army in A: three arrive from B, then the one that stood there may go on, and only that one; without the relief
    /// it must stay
    #[test]
    fn a_round_is_a_round() {
        let map = map();
        for seed in 0..12 {
            let mut g = Game::new(&map, seed, 6);
            g.rounds = true; g.growth = 10;
            let (mut last, mut round, mut turns, mut fewer) = (0, 0, 0, false);
            while g.winner == NONE && g.turns < 600 {
                assert_eq!(g.played(), round, "seed {} turn {}", seed, g.turns);
                fewer |= g.played() > g.turns / 6;
                g.step(); turns += 1;
                if g.winner == NONE { if g.cur <= last { round += 1; } last = g.cur; }
            }
            assert!(turns < 60 || fewer, "the fallen no longer stretch the round");
            // a saved game keeps its count; one without the count saves what it always saved
            let s = Session::start(Game::new(&map, seed, 4), vec![true; 4], vec![false; 4]);
            let plain = s.save().len();
            let mut t = Session::start(Game::new(&map, seed, 4), vec![true; 4], vec![false; 4]);
            t.game.rounds = true; t.game.round = 7;
            let bytes = t.save();
            assert_eq!(bytes.len(), plain + 8);
            let back = Session::load(&map, &bytes, vec![]).unwrap();
            assert!(back.game.rounds && back.game.round == 7 && back.save() == bytes);
        }
    }

    #[test]
    fn a_turn_whose_time_is_up_ends_by_the_rules() {
        let map = map();
        for seed in 0..60 {
            let mut s = random_session(&map, seed, 40 + (seed as u32 * 37) % 900);
            for _ in 0..30 {
                if s.game.winner != NONE { break; }
                if s.phase == Phase::Bot { s.bot_turn().unwrap(); continue; }
                let (p, turn) = (s.game.cur, s.game.turns);
                let mut n = 0;
                while s.game.winner == NONE && s.game.turns == turn {
                    let before = (s.game.owner.clone(), s.hash());
                    let c = s.overdue().unwrap();
                    assert_eq!(before.1, s.hash(), "asking changes nothing");
                    assert!(!matches!(c, Cmd::Attack(..) | Cmd::Fight(..) | Cmd::Fortify(..)));
                    if let Cmd::Trade(..) = c { assert!(s.must_trade(), "only a forced trade"); }
                    s.apply(c).unwrap();
                    assert_eq!(before.0, s.game.owner, "nothing is taken");
                    n += 1;
                    assert!(n < 200, "seed {} seat {}", seed, p);
                }
            }
        }
    }

    #[test]
    fn the_last_army_is_relieved() {
        let map = map();
        for relief in [false, true] {
            let mut s = Session::new(&map, 9, vec![true, false, false], vec![None; 3]);
            s.game.relief = relief;
            let a = (0..s.game.owner.len()).find(|&t| map.adj[t].len() >= 2).unwrap();
            let (b, c) = (map.adj[a][0] as usize, map.adj[a][1] as usize);
            for (t, n) in [(a, 1), (b, 6), (c, 1)] { s.game.owner[t] = 0; s.game.armies[t] = n; }
            s.left = 0; s.phase = Phase::Attack; s.end_phase().unwrap();
            assert_eq!((s.movable[a], s.movable[b]), (0, 5));
            s.fortify(b, a, 1).unwrap(); s.fortify(b, a, 2).unwrap();
            assert_eq!((s.game.armies[a], s.movable[a]), (4, relief as u32));
            let mut s = Session::load(&map, &s.save(), vec![None; 3]).unwrap();
            assert_eq!(s.fortify(a, c, 1).is_ok(), relief);
            assert!(s.fortify(a, c, 1).is_err());
            s.fortify(b, a, 1).unwrap();
            assert_eq!(s.movable[a], 0);
        }
    }

    /// the cards' rows: what the sets bring one after the other, whatever the round; saved and loaded
    #[test]
    fn the_rows_of_the_cards() {
        let map = map();
        for (series, want) in [(1, [4, 6, 8, 10, 15, 20, 25, 30]), (2, [5; 8]), (3, [2, 2, 3, 3, 4, 4, 5, 5]), (4, [5, 10, 15, 20, 25, 30, 35, 40]), (NO_CARDS, [0; 8])] {
            let mut s = Session::new(&map, 9, vec![true, false, false, false], vec![None; 4]);
            s.game.growth = 10; s.game.series = series; s.game.turns = 40;
            let row: Vec<u32> = (0..8).map(|n| { s.game.trades = n; s.game.next_set() }).collect();
            assert_eq!(row, want);
            let t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
            assert_eq!((t.game.growth, t.game.series, t.save()), (10, series, s.save()));
        }
    }

    /// a table without cards: whoever conquers draws none, nobody ever trades, and the games come to their end all the same
    #[test]
    fn a_game_without_cards() {
        let map = map();
        for seed in 1..=20 {
            let mut g = Game::new(&map, seed, 4);
            g.series = NO_CARDS; g.spoils = true; g.rounds = true; g.log = Some(vec![]);
            while g.winner == NONE { g.step(); assert!(g.hands.iter().all(|h| h.is_empty())); }
            assert!(g.trades == 0 && !g.log.as_ref().unwrap().iter().any(|e| matches!(e, Event::Trade { .. })));
        }
    }

    /// the steps of the continents and the per cents of the sets: each by its own, saved and loaded; what there is not is refused
    #[test]
    fn steps_and_per_cents() {
        let map = map();
        let mut s = Session::new(&map, 9, vec![true, false, false, false], vec![None; 4]);
        s.game.rounds = true;
        for (growth, want) in [(101, [5, 5, 6, 6, 8, 17, 17]), (102, [5, 5, 7, 9, 14, 35, 35]), (103, [5, 6, 10, 14, 24, 65, 65])] {
            s.game.growth = growth; s.game.series = 1;
            assert_eq!([0, 1, 5, 9, 19, 60, 900].map(|n| { s.game.round = n; s.game.grown(5) }), want);
            assert_eq!(s.game.next_set(), 4);
            let t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
            assert_eq!((t.game.growth, t.game.series, t.save()), (growth, 1, s.save()));
        }
        for (series, want) in [(103, [5, 5, 5, 5, 6, 7, 16, 16]), (110, [5, 6, 6, 7, 7, 12, 226, 226]), (120, [5, 6, 7, 9, 10, 26, 7349, 7349])] {
            s.game.series = series;
            for growth in [0, 20, 103] {
                s.game.growth = growth;
                assert_eq!([0, 1, 2, 3, 4, 9, 40, 900].map(|n| { s.game.trades = n; s.game.next_set() }), want);
            }
            let t = Session::load(&map, &s.save(), vec![None; 4]).unwrap();
            assert_eq!((t.game.growth, t.game.series, t.save()), (103, series, s.save()));
        }
        for (growth, series) in [(104, 1), (3, 6), (3, 100), (3, 201)] {
            s.game.growth = growth; s.game.series = series;
            assert!(Session::load(&map, &s.save(), vec![None; 4]).is_err());
        }
        assert_eq!([0x0103, 0x0468, 0x6467, 0xffff].map(chosen), [(3, 1), (103, 4), (103, 5), (103, 200)]);
    }

    /// the last territory of a player falls: its cards are taken, five or more must be traded at once, the armies
    /// placed, then the attack goes on; the last player's fall ends the game
    #[test]
    fn an_elimination_forces_the_trade() {
        let map = map();
        let mut s = Session::new(&map, 9, vec![true, false, false], vec![None; 3]);
        let left = s.left;
        let home = s.game.owned(0)[0] as usize;
        s.place(home, left).unwrap();
        s.end_phase().unwrap();
        // seat 2 keeps one territory beside a strong one of ours
        let (from, to) = (0..42).flat_map(|a| map.adj[a].iter().map(move |&d| (a, d as usize)))
            .find(|&(a, d)| s.game.owner[a] == 0 && s.game.owner[d] == 2).unwrap();
        for t in 0..42 { if s.game.owner[t] == 2 && t != to { s.game.owner[t] = 1; } }
        s.game.armies[from] = 30; s.game.armies[to] = 1;
        give(&mut s, &[0, 1]);
        s.game.hands[2] = (0..42u8).filter(|c| !s.game.hands[0].contains(c)).take(4).collect();
        let b = s.blitz(from, to).unwrap();
        assert!(b.last.conquered && !b.last.eliminated && s.game.alive[2]);
        assert_eq!(s.move_in(s.pending.unwrap().min), Ok(true));
        assert!(!s.game.alive[2] && s.game.hands[2].is_empty() && s.game.hands[0].len() == 6);
        assert!(s.must_trade() && s.may_trade());
        assert_eq!(s.end_phase(), Err(Reject::MustTrade));
        assert_eq!(s.check_attack(from, to), Err(Reject::MustTrade));
        assert_eq!(s.end_turn(), Err(Reject::MustTrade));
        let set = s.game.best_set(0).unwrap();
        let v = s.trade(set.0, set.1, set.2).unwrap();
        assert_eq!((v, s.left, s.phase), (4, 4, Phase::Attack));
        // below five: the trading is over, the armies are placed before the attack goes on
        assert!(!s.must_trade() && !s.may_trade());
        assert_eq!(s.trade(0, 1, 2), Err(Reject::TradeNotNow));
        assert_eq!(s.end_phase(), Err(Reject::MustPlace));
        assert_eq!(s.place(from, 4), Ok(4));
        // the last enemy falls
        for t in 0..42 { if s.game.owner[t] == 1 { s.game.owner[t] = 0; } }
        let last = *map.adj[from].iter().find(|&&o| o as usize != to).unwrap() as usize;
        s.game.owner[last] = 1; s.game.armies[last] = 1;
        let b = s.blitz(from, last).unwrap();
        assert!(b.last.conquered);
        if let Some(m) = s.pending { assert_eq!(s.move_in(m.max), Ok(true)); }
        assert_eq!((s.game.winner, s.phase), (0, Phase::Over));
        assert_eq!(s.end_turn(), Err(Reject::GameOver));
        assert!(matches!(s.game.log.as_ref().unwrap().last(), Some(Event::Over { winner: 0, turn: 1 })));
    }
}
