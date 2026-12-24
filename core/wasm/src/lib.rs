//! The rules core for the browser: wasm32-unknown-unknown, a plain C interface, no bindings generator. One game at
//! a time lives in the module; web/static/game.js is the only caller.
//!
//!   JS ── bw_in(len) ─▶ writes a text (a map, a net) into the input buffer ── bw_map(len) / bw_net(slot, len)
//!      ── bw_seat(seat, kind)*, bw_new(seed hi, seed lo, seats, scenario) ─▶ a Session (core/src/play.rs)
//!      ── a command (bw_place, bw_attack, …): >= 0 done, < 0 refused: -code, bw_reason(code) is the reason
//!      ── bw_state() / bw_hand() / bw_events() / …: the answer is `n` 32-bit numbers at bw_out()
//!      ── bw_reason() / bw_rules() / bw_error(): the answer is `n` bytes of text at bw_text()
//!
//! === world === buffers === setup === commands === rooms === queries ===
use bollwerk_core::mind::Notes;
use bollwerk_core::net::Net;
use bollwerk_core::play::{Cmd, Event, Mode, Phase, Reject, Roll, Session, REJECTS, RULES};
use bollwerk_core::council::Council;
use bollwerk_core::{chosen, levy, Map};

// === world ===
/// what plays from a slot: a net (core/src/net.rs) or a council of nets (core/src/council.rs)
#[derive(Clone, Copy)]
enum Brain { Small(&'static Net), Council(&'static Council<'static>) }

/// what a game's seats are played with, by kind
type Brains = (Vec<Option<&'static Net>>, Vec<Option<&'static Council<'static>>>);

/// a council's file: `bollwerk-council 1 <games> <places> <slot>…` (slots counted from 1, small nets loaded before it)
fn parse_council(w: &World, text: &str) -> Result<Council<'static>, String> {
    let v: Vec<usize> = text.split_whitespace().skip(1).map(|x| x.parse().map_err(|_| "bad council".to_string())).collect::<Result<_, _>>()?;
    if v.len() < 4 || v[0] != 1 || !(1..=64).contains(&v[1]) || v[2] > 42 { return Err("not a council of this core".into()); }
    let nets = v[3..].iter().map(|&s| match s.checked_sub(1).and_then(|i| w.nets.get(i).copied().flatten()) { Some(Brain::Small(n)) => Ok(n), _ => Err("the council misses a net".to_string()) }).collect::<Result<_, _>>()?;
    Ok(Council { nets, games: v[1] as u64, places: v[2] })
}

/// the nets of a game's seats, by kind; an empty slot is an error
fn brains(w: &World, seats: &[i32]) -> Result<Brains, String> {
    let (mut small, mut council) = (vec![None; seats.len()], vec![None; seats.len()]);
    for (i, &k) in seats.iter().enumerate() {
        if k <= 0 { continue; }
        match w.nets.get(k as usize - 1).copied().flatten() {
            Some(Brain::Small(n)) => small[i] = Some(n),
            Some(Brain::Council(c)) => council[i] = Some(c),
            None => return Err("no net in that slot".into()),
        }
    }
    Ok((small, council))
}

struct World {
    map: Option<&'static Map>,
    nets: Vec<Option<Brain>>,
    /// per seat: -1 a human, 0 the built-in computer player, k > 0 the net in slot k - 1, -2 a neutral garrison (a
    /// side of a start position that does not play)
    seats: [i32; 8],
    session: Option<Session<'static>>,
    growth: u32,
    teams: [u8; 8],
    input: Vec<u8>,
    out: Vec<i32>,
    text: Vec<u8>,
}

static mut WORLD: Option<World> = None;

/// the module runs on one thread: there is one caller at a time
fn world() -> &'static mut World {
    unsafe {
        let w = &mut *core::ptr::addr_of_mut!(WORLD);
        w.get_or_insert_with(|| World { map: None, nets: vec![], seats: [0; 8], session: None, growth: 0, teams: [0, 1, 2, 3, 4, 5, 6, 7], input: vec![], out: vec![], text: vec![] })
    }
}

const WORLD_MAP: &str = include_str!("../../data/worldmap.txt");
/// numbers per event in bw_events()
const EV: usize = 16;

fn refuse(r: Reject) -> i32 { -r.code() }

fn done<T>(r: Result<T, Reject>, value: impl FnOnce(T) -> i32) -> i32 {
    match r { Ok(v) => value(v), Err(e) => refuse(e) }
}

fn say(w: &mut World, s: &str) -> i32 {
    w.text.clear();
    w.text.extend_from_slice(s.as_bytes());
    w.text.len() as i32
}

// === buffers ===
/// room for `len` bytes of input -> where to write them
#[no_mangle]
pub extern "C" fn bw_in(len: i32) -> *mut u8 {
    let w = world();
    w.input.clear();
    w.input.resize(len.max(0) as usize, 0);
    w.input.as_mut_ptr()
}

/// where the numbers of the last answer are (ask after the call: the buffer moves when it grows)
#[no_mangle]
pub extern "C" fn bw_out() -> *const i32 { world().out.as_ptr() }

#[no_mangle]
pub extern "C" fn bw_text() -> *const u8 { world().text.as_ptr() }

/// the length of the last text (after a setup call answered -1: why)
#[no_mangle]
pub extern "C" fn bw_text_len() -> i32 { world().text.len() as i32 }

fn input(w: &World, len: i32) -> Result<&str, String> {
    let len = (len.max(0) as usize).min(w.input.len());
    core::str::from_utf8(&w.input[..len]).map_err(|e| e.to_string())
}

// === setup ===
/// the map from `len` bytes of input (0: the world map built in) -> its territories, or -1 (bw_text: why)
#[no_mangle]
pub extern "C" fn bw_map(len: i32) -> i32 {
    let w = world();
    let parsed = if len <= 0 { Map::parse(WORLD_MAP) } else { input(w, len).and_then(Map::parse) };
    match parsed {
        Ok(map) => {
            w.session = None;
            let map: &'static Map = Box::leak(Box::new(map));
            w.map = Some(map);
            map.names.len() as i32
        }
        Err(e) => { say(w, &e); -1 }
    }
}

/// the map's rules: [territories, continents, sides, holders, per continent its bonus, per territory its
/// continent, the number of its borders and those, per holder its territory, side and armies]
#[no_mangle]
pub extern "C" fn bw_map_info() -> i32 {
    let w = world();
    let Some(m) = w.map else { return -1 };
    w.out.clear();
    w.out.extend([m.names.len() as i32, m.bonus.len() as i32, m.sides.len() as i32, m.holders.len() as i32]);
    w.out.extend(m.bonus.iter().map(|&b| b as i32));
    for t in 0..m.names.len() {
        w.out.push(m.cont[t] as i32);
        w.out.push(m.adj[t].len() as i32);
        w.out.extend(m.adj[t].iter().map(|&o| o as i32));
    }
    for &(t, s, a) in &m.holders { w.out.extend([t as i32, s as i32, a as i32]); }
    w.out.len() as i32
}

/// kind 0 a territory's name, 1 a continent's, 2 a side's -> its text
#[no_mangle]
pub extern "C" fn bw_name(kind: i32, id: i32) -> i32 {
    let w = world();
    let Some(m) = w.map else { return -1 };
    let list = match kind { 0 => &m.names, 1 => &m.cont_names, _ => &m.sides };
    match list.get(id.max(0) as usize) { Some(s) => say(w, s), None => -1 }
}

/// a net from `len` bytes of input into a slot -> 0, or -1 (bw_text: why)
#[no_mangle]
pub extern "C" fn bw_net(slot: i32, len: i32) -> i32 {
    let w = world();
    if !(0..64).contains(&slot) { say(w, "slots 0 to 63"); return -1; }
    let read = |text: &str| if text.starts_with("bollwerk-council ") {
        parse_council(w, text).map(|c| Brain::Council(Box::leak(Box::new(c))))
    } else { Net::parse(text).map(|n| Brain::Small(Box::leak(Box::new(n)))) };
    match input(w, len).and_then(read) {
        Ok(net) => {
            let slot = slot as usize;
            if w.nets.len() <= slot { w.nets.resize(slot + 1, None); }
            w.nets[slot] = Some(net);
            0
        }
        Err(e) => { say(w, &e); -1 }
    }
}

/// who plays a seat of the next game: -1 a human, 0 the built-in computer player, k > 0 the net in slot k - 1,
/// -2 nobody (a start position's side as a neutral garrison)
#[no_mangle]
pub extern "C" fn bw_seat(seat: i32, kind: i32) -> i32 {
    let w = world();
    if !(0..8).contains(&seat) { return -1; }
    w.seats[seat as usize] = kind;
    0
}

/// the next game's sides: the seat fights for side `team` (bw_new forgets them again: everybody for himself)
#[no_mangle]
pub extern "C" fn bw_team(seat: i32, team: i32) -> i32 {
    if !(0..8).contains(&seat) || !(0..8).contains(&team) { return -1; }
    world().teams[seat as usize] = team as u8; 0
}

/// the next games' bonuses: the continents' growth (Game::growth; 0: none) | the cards' row << 8 (core/src/lib.rs set_worth) | the relief << 16 | the counted rounds << 17 | the spoils << 18 | the stronger make-up for late seats << 19 (lib.rs EVEN) | the allies' bond << 20 | the lands' growth (Game::levy) << 21 | who begins is drawn << 28 (lib.rs starter)
#[no_mangle]
pub extern "C" fn bw_growth(bonus: i32) -> i32 { let (growth, series) = chosen(bonus as u32); world().growth = growth | series << 8 | (bonus as u32 >> 16 & 31) << 16 | levy(bonus as u32) << 21 | (bonus as u32 >> 28 & 1) << 28; 0 }

/// a new game. scenario 0: the random deal for `seats` players; 1: the map's start position (its sides are the
/// seats) -> the seats including a neutral garrison, or -1 (bw_text: why)
#[no_mangle]
pub extern "C" fn bw_new(seed_hi: u32, seed_lo: u32, seats: i32, scenario: i32) -> i32 {
    let w = world();
    let Some(map) = w.map else { say(w, "no map"); return -1 };
    let seats = if scenario != 0 { map.sides.len() } else { seats.max(0) as usize };
    if !(2..=if scenario != 0 { 8 } else { 6 }).contains(&seats) { say(w, "2 to 6 seats (a start position: up to 8 sides)"); return -1; }
    let seed = ((seed_hi as u64) << 32) | seed_lo as u64;
    let human: Vec<bool> = (0..seats).map(|s| w.seats[s] == -1).collect();
    let garrison: Vec<bool> = (0..seats).map(|s| w.seats[s] == -2).collect();
    w.session = None;
    let session = if scenario != 0 {
        match Session::placed(map, seed, human, vec![None; seats], garrison, w.growth >> 28 & 1 == 1) { Ok(s) => s, Err(e) => { say(w, &e); return -1; } }
    } else { Session::dealt(map, seed, human, vec![None; seats], w.growth >> 19 & 1 == 1, w.growth >> 28 & 1 == 1) };
    let players = session.game.players as i32;
    let mut session = session;
    let (nets, council) = match brains(w, &w.seats[..seats]) { Ok(x) => x, Err(e) => { say(w, &e); return -1; } };
    for (seat, net) in nets.into_iter().enumerate() { session.game.nets[seat] = net; }
    session.game.growth = w.growth & 255; session.game.levy = levy(w.growth); session.game.series = w.growth >> 8 & 255; session.game.relief = w.growth >> 16 & 1 == 1; session.game.rounds = w.growth >> 17 & 1 == 1; session.game.spoils = w.growth >> 18 & 1 == 1; session.game.bond = w.growth >> 20 & 1 == 1;
    let sides = std::mem::replace(&mut w.teams, [0, 1, 2, 3, 4, 5, 6, 7]);
    for (p, t) in session.game.team.iter_mut().enumerate() { if sides[p] < players as u8 { *t = sides[p]; } }
    for (seat, c) in council.into_iter().enumerate() { session.game.council[seat] = c; }
    w.session = Some(session);
    players
}

// === commands ===
macro_rules! session {
    ($w:ident) => { match $w.session.as_mut() { Some(s) => s, None => return refuse(Reject::GameOver) } };
}

fn put_roll(out: &mut Vec<i32>, r: &Roll, pending: bool) {
    out.extend([r.na as i32, r.a[0] as i32, r.a[1] as i32, r.a[2] as i32, r.nd as i32, r.d[0] as i32, r.d[1] as i32,
        r.loss_a as i32, r.loss_d as i32, r.conquered as i32, r.moved as i32, r.min as i32, r.max as i32, r.foe as i32,
        r.eliminated as i32, pending as i32]);
}

#[no_mangle]
pub extern "C" fn bw_bot_turn() -> i32 { let w = world(); done(session!(w).bot_turn(), |_| 0) }

/// from now on the game notes what its nets weigh (core/src/mind.rs), until bw_thoughts asks for it
#[no_mangle]
pub extern "C" fn bw_listen() -> i32 { let w = world(); session!(w).game.notes = Some(Notes::listen()); 0 }

/// what was weighed since bw_listen, which ends with it: per decision [seat, kind (0 place, 1 attack, 2 the same attack once more, 3 move in, 4
/// march), the events told before it, what was taken, what the net liked best (an option's number, -1: to stop), how many options,
/// how many inputs], then per option [from, to, its score, the inputs]; scores and inputs are 32-bit floats, bit by bit
#[no_mangle]
pub extern "C" fn bw_thoughts() -> i32 {
    let w = world();
    let Some(s) = w.session.as_mut() else { return -1 };
    let Some(n) = s.game.notes.take() else { return 0 };
    w.out.clear();
    for t in &n.list {
        let k = t.sees;
        w.out.extend([t.seat as i32, t.kind as i32, t.mark as i32, t.pick, t.best, t.n as i32, k as i32]);
        for o in 0..t.n {
            let l = n.lands[t.first + o];
            w.out.extend([l.0 as i32, l.1 as i32, n.y[t.first + o].to_bits() as i32]);
            w.out.extend(n.x[t.at + o * k..t.at + (o + 1) * k].iter().map(|v| v.to_bits() as i32));
        }
    }
    w.out.len() as i32
}

/// the whole turn of the computer player on `seat`; refused when another seat is to move (a room's command made
/// for another moment)
#[no_mangle]
pub extern "C" fn bw_bot_seat(seat: i32) -> i32 {
    let w = world();
    if seat < 0 { return refuse(Reject::NotThisSeat); }
    done(session!(w).apply(Cmd::Bot(seat as usize)), |_| 0)
}

/// three cards of the hand by their numbers -> the set's armies
#[no_mangle]
pub extern "C" fn bw_trade_cards(a: i32, b: i32, c: i32) -> i32 {
    let w = world();
    let ok = |x: i32| (0..=255).contains(&x);
    if !ok(a) || !ok(b) || !ok(c) { return refuse(Reject::BadCards); }
    done(session!(w).apply(Cmd::Trade(a as u8, b as u8, c as u8)), |v| v as i32)
}

/// three places in the hand -> the set's armies
#[no_mangle]
pub extern "C" fn bw_trade(i: i32, j: i32, k: i32) -> i32 {
    let w = world();
    if i < 0 || j < 0 || k < 0 { return refuse(Reject::BadCards); }
    done(session!(w).trade(i as usize, j as usize, k as usize), |v| v as i32)
}

#[no_mangle]
pub extern "C" fn bw_place(t: i32, n: i32) -> i32 {
    let w = world();
    if t < 0 { return refuse(Reject::BadTerritory); }
    if n < 0 { return refuse(Reject::BadAmount); }
    done(session!(w).place(t as usize, n as u32), |v| v as i32)
}

/// would the attack be allowed? 1, or the refusal
#[no_mangle]
pub extern "C" fn bw_can_attack(from: i32, to: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    done(session!(w).check_attack(from as usize, to as usize), |_| 1)
}

/// one roll -> 16 numbers: [attacker dice, a1, a2, a3, defender dice, d1, d2, attacker's loss, defender's loss,
/// conquered, moved in, least to move in, most, the defender, the defender is out, the conquest waits for bw_move_in]
#[no_mangle]
pub extern "C" fn bw_attack(from: i32, to: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    let s = session!(w);
    match s.attack(from as usize, to as usize) {
        Ok(r) => { w.out.clear(); put_roll(&mut w.out, &r, s.pending.is_some()); 16 }
        Err(e) => refuse(e),
    }
}

/// roll until it falls or one army is left -> 19 numbers: [rolls, attacker's loss, defender's loss, the last roll]
#[no_mangle]
pub extern "C" fn bw_blitz(from: i32, to: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    let s = session!(w);
    match s.blitz(from as usize, to as usize) {
        Ok(b) => {
            w.out.clear();
            w.out.extend([b.rounds as i32, b.loss_a as i32, b.loss_d as i32]);
            put_roll(&mut w.out, &b.last, s.pending.is_some());
            19
        }
        Err(e) => refuse(e),
    }
}

fn mode_of(mode: i32, n: i32) -> Mode {
    match mode { 1 => Mode::Commit(n.max(0) as u32), 2 => Mode::All, 3 => Mode::Weardown, _ => Mode::Once }
}

/// a fight: several rolls in one command. mode 0 one roll, 1 at most `n` armies at stake, 2 to the end, 3 wearing
/// down without taking; keep: the source's floor (0: none) -> 20 numbers: [rolls, attacker's loss, defender's loss,
/// the last roll (16, as bw_attack), why it ended (0 one roll, 1 conquered, 2 the attacker cannot go on, 3 the
/// armies at stake are used up, 4 the floor, 5 worn down)]
#[no_mangle]
pub extern "C" fn bw_fight(from: i32, to: i32, mode: i32, n: i32, keep: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    let s = session!(w);
    match s.fight(from as usize, to as usize, mode_of(mode, n), keep.max(0) as u32) {
        Ok(f) => {
            w.out.clear();
            w.out.extend([f.rolls as i32, f.loss_a as i32, f.loss_d as i32]);
            put_roll(&mut w.out, &f.last, s.pending.is_some());
            w.out.push(f.stop as i32);
            20
        }
        Err(e) => refuse(e),
    }
}

/// change how many armies moved into the last conquest (`n` in all), while nothing else has been done since
#[no_mangle]
pub extern "C" fn bw_adjust(n: i32) -> i32 {
    let w = world();
    if n < 0 { return refuse(Reject::BadAmount); }
    done(session!(w).adjust(n as u32), |v| v as i32)
}

/// a computer player's seat becomes a human's (between turns)
#[no_mangle]
pub extern "C" fn bw_take_seat(seat: i32) -> i32 {
    let w = world();
    if !(0..8).contains(&seat) { return refuse(Reject::NotThisSeat); }
    let r = session!(w).take_seat(seat as usize);
    if r.is_ok() { w.seats[seat as usize] = -1; }
    done(r, |_| 0)
}

/// the chances of a fight between two territories as they stand (mode, n, keep as bw_fight) -> [the chance to take
/// it in millionths, the attacker's and the defender's mean loss in thousandths of an army]
#[no_mangle]
pub extern "C" fn bw_chance(from: i32, to: i32, mode: i32, n: i32, keep: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    let Some(s) = w.session.as_ref() else { return -1 };
    match s.chance(from as usize, to as usize, mode_of(mode, n), keep.max(0) as u32) {
        Ok(o) => { w.out.clear(); w.out.extend([(o.take * 1e6).round() as i32, (o.loss_a * 1e3).round() as i32, (o.loss_d * 1e3).round() as i32]); 3 }
        Err(e) => refuse(e),
    }
}

/// a command as the first four numbers of bw_suggest and bw_overdue
fn told(c: Cmd) -> (i32, [i32; 3]) {
    match c {
        Cmd::Trade(a, b, c) => (1, [a as i32, b as i32, c as i32]),
        Cmd::Place(t, n) => (2, [t as i32, n as i32, 0]),
        Cmd::Attack(f, t) => (3, [f as i32, t as i32, 0]),
        Cmd::MoveIn(n) => (4, [n as i32, 0, 0]),
        Cmd::Fortify(f, t, n) => (5, [f as i32, t as i32, n as i32]),
        Cmd::EndPhase => (6, [0, 0, 0]),
        _ => (7, [0, 0, 0]),
    }
}

/// the seat's time is up: the next command that brings its turn to the end (play.rs overdue) -> 4 numbers, as bw_suggest's first
#[no_mangle]
pub extern "C" fn bw_overdue() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    match s.overdue() {
        Ok(c) => { let (k, a) = told(c); w.out.clear(); w.out.extend([k, a[0], a[1], a[2]]); 4 }
        Err(e) => refuse(e),
    }
}

/// what the computer player would do now in the place of the seat to move, without changing anything. net: 0 the
/// built-in player, k the net in slot k - 1 -> 13 numbers: [the command (1 trade, 2 place, 3 attack, 4 move in,
/// 5 fortify, 6 end the phase, 7 end the turn), its three numbers, why (play.rs Why), the armies it is about, the
/// armies it faces, the armies it brings, the chance to take in millionths or -1, both mean losses in thousandths, 0, 0]
#[no_mangle]
pub extern "C" fn bw_suggest(net: i32) -> i32 {
    let w = world();
    let brain = match w.nets.get((net - 1).max(0) as usize).copied().flatten() { Some(Brain::Small(n)) if net > 0 => Some(n), _ => None };
    let Some(s) = w.session.as_ref() else { return -1 };
    match s.suggest(brain) {
        Ok(h) => {
            let (k, a) = told(h.cmd);
            let o = h.odds;
            w.out.clear();
            w.out.extend([k, a[0], a[1], a[2], h.why as i32, h.a as i32, h.d as i32, h.n as i32,
                o.map_or(-1, |o| (o.take * 1e6).round() as i32), o.map_or(0, |o| (o.loss_a * 1e3).round() as i32), o.map_or(0, |o| (o.loss_d * 1e3).round() as i32), 0, 0]);
            13
        }
        Err(e) => refuse(e),
    }
}

/// `n` armies in all move into the conquest -> 1 the defender is out, 0 not
#[no_mangle]
pub extern "C" fn bw_move_in(n: i32) -> i32 {
    let w = world();
    if n < 0 { return refuse(Reject::BadAmount); }
    done(session!(w).move_in(n as u32), |out| out as i32)
}

#[no_mangle]
pub extern "C" fn bw_fortify(from: i32, to: i32, n: i32) -> i32 {
    let w = world();
    if from < 0 || to < 0 { return refuse(Reject::BadTerritory); }
    if n < 0 { return refuse(Reject::BadAmount); }
    done(session!(w).fortify(from as usize, to as usize, n as u32), |v| v as i32)
}

#[no_mangle]
pub extern "C" fn bw_end_phase() -> i32 { let w = world(); done(session!(w).end_phase(), |_| 0) }

#[no_mangle]
pub extern "C" fn bw_end_turn() -> i32 { let w = world(); done(session!(w).end_turn(), |_| 0) }

// === rooms ===
/// the whole game as bytes at bw_text(): who plays the seats, then the core's saved state -> their number
#[no_mangle]
pub extern "C" fn bw_save() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    w.text.clear();
    w.text.extend(w.seats.iter().map(|&k| k as i8 as u8));
    w.text.extend(s.save());
    w.text.len() as i32
}

/// a saved game from `len` bytes of input, on the loaded map with the loaded nets -> its seats, or -1 (bw_text: why)
#[no_mangle]
pub extern "C" fn bw_load(len: i32) -> i32 {
    let w = world();
    let Some(map) = w.map else { say(w, "no map"); return -1 };
    let len = (len.max(0) as usize).min(w.input.len());
    if len < 8 { say(w, "the saved game is cut off"); return -1; }
    let mut seats = [0i32; 8];
    for i in 0..8 { seats[i] = w.input[i] as i8 as i32; }
    let (nets, council) = match brains(w, &seats) { Ok(x) => x, Err(_) => { say(w, "the saved game needs a net that is not loaded"); return -1; } };
    match Session::load(map, &w.input[8..len], nets) {
        Ok(mut s) => {
            let players = s.game.players;
            for (seat, c) in council.into_iter().enumerate().take(players) { s.game.council[seat] = c; }
            w.seats = seats;
            w.session = Some(s);
            players as i32
        }
        Err(e) => { say(w, &e); -1 }
    }
}

/// the hash of everything bw_save() writes (two clients in step have the same one): [the low 32 bits, the high 32 bits]
#[no_mangle]
pub extern "C" fn bw_state_hash() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    let mut bytes: Vec<u8> = w.seats.iter().map(|&k| k as i8 as u8).collect();
    bytes.extend(s.save());
    let mut h: u64 = 0xCBF2_9CE4_8422_2325;
    for &b in &bytes { h ^= b as u64; h = h.wrapping_mul(0x0000_0100_0000_01B3); }
    w.out.clear();
    w.out.extend([h as u32 as i32, (h >> 32) as u32 as i32]);
    2
}

// === queries ===
/// [phase (0 reinforce, 1 attack, 2 fortify, 3 over, 4 a computer player's turn), seat to move, winner or -1,
/// turns played, armies to place, sets traded, the next set's value, a territory fell this turn, a trade is forced,
/// a trade is open, the waiting conquest's from, to, least, most (or -1, -1, 0, 0), territories, seats, cards in
/// the deck, the rounds played, 0, 0], then per territory [owner, armies, armies that may still march], then
/// per seat [alive, cards in hand, who plays it (as bw_seat; -2 a neutral garrison), its reinforcements without cards]
#[no_mangle]
pub extern "C" fn bw_state() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    let g = &s.game;
    let m = s.pending;
    w.out.clear();
    w.out.extend([
        s.phase as i32, g.cur as i32, if g.winner == 255 { -1 } else { g.winner as i32 }, g.turns as i32, s.left as i32,
        g.trades as i32, g.next_set() as i32, s.conquered as i32, s.must_trade() as i32, s.may_trade() as i32,
        m.map_or(-1, |m| m.from as i32), m.map_or(-1, |m| m.to as i32), m.map_or(0, |m| m.min as i32), m.map_or(0, |m| m.max as i32),
        g.owner.len() as i32, g.players as i32, g.deck.len() as i32, g.played() as i32, 0, 0,
    ]);
    let fortify = s.phase == Phase::Fortify;
    for t in 0..g.owner.len() {
        w.out.extend([g.owner[t] as i32, g.armies[t] as i32, if fortify { s.movable[t] as i32 } else { 0 }]);
    }
    for p in 0..g.players {
        let kind = if s.neutral[p] { -2 } else { w.seats[p] };
        w.out.extend([g.alive[p] as i32, g.hands[p].len() as i32, kind, g.reinforcements(p as u8) as i32]);
    }
    w.out.len() as i32
}

/// a seat's hand: per card [the card, its kind (0 to 2, 3 a wild card)]
#[no_mangle]
pub extern "C" fn bw_hand(seat: i32) -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    let Some(h) = s.game.hands.get(seat.max(0) as usize) else { return -1 };
    w.out.clear();
    for &c in h { w.out.extend([c as i32, s.game.card_kind(c) as i32]); }
    w.out.len() as i32
}

/// the set the computer player would trade from the hand of the seat to move: three places in it, or nothing
#[no_mangle]
pub extern "C" fn bw_best_set() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    w.out.clear();
    if let Some((i, j, k)) = s.game.best_set(s.game.cur) { w.out.extend([i as i32, j as i32, k as i32]); }
    w.out.len() as i32
}

/// every territory card's kind
#[no_mangle]
pub extern "C" fn bw_kinds() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    w.out.clear();
    w.out.extend(s.game.kinds.iter().map(|&k| k as i32));
    w.out.len() as i32
}

/// what happened since the last call, 16 numbers per event, the kind first:
///   1 turn [p, turn]   2 phase [p, phase]   3 trade [p, card, card, card, value, +2, +2, +2]   4 place [p, territory, n]
///   5 attack [p, from, to, defender, attacker dice, a1, a2, a3, defender dice, d1, d2, attacker's loss, defender's
///   loss, conquered, moved in]   6 fortify [p, from, to, n]   7 card [p, card]   8 eliminated [p, by]   9 over [winner, turn]
/// A conquest that waits for bw_move_in is told once the armies are in.
#[no_mangle]
pub extern "C" fn bw_events() -> i32 {
    let w = world();
    let Some(s) = w.session.as_mut() else { return -1 };
    let hold = s.pending.is_some() as usize;
    let Some(log) = s.game.log.as_mut() else { return -1 };
    let n = log.len().saturating_sub(hold);
    w.out.clear();
    for e in log.drain(..n) {
        let mut v = [0i32; EV];
        match e {
            Event::Turn { p, turn } => { v[..3].copy_from_slice(&[1, p as i32, turn as i32]); }
            Event::Phase { p, phase } => { v[..3].copy_from_slice(&[2, p as i32, phase as i32]); }
            Event::Trade { p, cards, value, bonus } => {
                v[..9].copy_from_slice(&[3, p as i32, cards[0] as i32, cards[1] as i32, cards[2] as i32, value as i32, bonus[0] as i32, bonus[1] as i32, bonus[2] as i32]);
            }
            Event::Place { p, t, n } => { v[..4].copy_from_slice(&[4, p as i32, t as i32, n as i32]); }
            Event::Attack { p, from, to, foe, a, na, d, nd, loss_a, loss_d, conquered, moved, .. } => {
                v = [5, p as i32, from as i32, to as i32, foe as i32, na as i32, a[0] as i32, a[1] as i32, a[2] as i32, nd as i32, d[0] as i32, d[1] as i32,
                    loss_a as i32, loss_d as i32, conquered as i32, moved as i32];
            }
            Event::Fortify { p, from, to, n } => { v[..5].copy_from_slice(&[6, p as i32, from as i32, to as i32, n as i32]); }
            Event::Card { p, card } => { v[..3].copy_from_slice(&[7, p as i32, card as i32]); }
            Event::Eliminated { p, by } => { v[..3].copy_from_slice(&[8, p as i32, by as i32]); }
            Event::Over { winner, turn } => { v[..3].copy_from_slice(&[9, winner as i32, turn as i32]); }
        }
        w.out.extend(v);
    }
    w.out.len() as i32
}

/// the state's hash, as bollwerk-sim prints it: [the low 32 bits, the high 32 bits]
#[no_mangle]
pub extern "C" fn bw_hash() -> i32 {
    let w = world();
    let Some(s) = w.session.as_ref() else { return -1 };
    let h = s.game.hash();
    w.out.clear();
    w.out.extend([h as u32 as i32, (h >> 32) as u32 as i32]);
    2
}

/// why a command was refused (its code, positive)
#[no_mangle]
pub extern "C" fn bw_reason(code: i32) -> i32 {
    let w = world();
    match REJECTS.iter().find(|r| r.code() == code) { Some(r) => say(w, r.reason()), None => say(w, "") }
}

/// the rule set's version
#[no_mangle]
pub extern "C" fn bw_rules() -> i32 { say(world(), RULES) }
