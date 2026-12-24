//! bollwerk-referee: the site's server asks it whether a room's commands are allowed. One long-lived process, no memory
//! of its own: the server keeps every game's saved state (about a kilobyte, beside the room's log) and sends it along.
//!
//!   server/server.py ── a frame: the game, the commands, the map ──▶ stdin      a frame, both ways: `<bytes>\n<text>`
//!                    ◀── how far they went, the state after, what happened ── stdout
//!
//!   bollwerk-referee <net file>…     the nets in the order of their slots (web/static/site/bots.js SLOTS); it begins by
//!                                    sending `rules <the rule set's version>`
//!   the question                                                   the answer
//!     seats <kind> × 8     as core/wasm bw_seat                      ran <n>                  commands done
//!     new <seed> <scenario 0|1> <bonus, as bw_growth> <team> × 8     bad <code> <reason>      only when one was refused: play.rs
//!       or load <hex>      a state from an earlier answer                                     Reject; 0 the hash differs, -1 no such game
//!     cmd <kind> <seat> <hash | -> <number>…                         state <hash> <hex>       after the commands done
//!     map                  the map's rules text follows              e <command> <16 numbers> core/wasm bw_events; command -1: the start
//!                                                                    snap <command> <seat to move> <turn> <winner | -1>, then the lines
//!                                                                      o (owners) a (armies) l (who is in the game) c (cards): when a
//!                                                                      turn begins or the game ends; at last one with command -2: now
//!
//! Rooms the server leads itself (server.py "led rooms"): instead of `cmd` lines
//!     do <kind> <seat> <random> <number>…                            per line, beside its e and snap lines:
//!       begin · place t n (-1: all) · attack from to mode n keep       view <line> <hex>   the state as everybody may see it: no hand, no
//!       move (-1 all, -2 half, -3 the dice, else n) · trade c c c ·                        deck, no random state; it loads like any other
//!       adjust n from+1 to+1 was+1 · fortify from to n · phase p+1 · turn p+1 · bot ·            hand <line> <seat> <card>…
//!       deputy net (the whole turn of a human who is away) ·
//!       overdue (his time is up: Session::overdue to the end)            fight <line> <rolls> <loss> <loss> <why it ended>
//!   Every line brings its own 64 bits of fresh chance: what somebody has seen of the dice says nothing about the next ones. A line
//!   that is refused changes nothing, the ones before it stand.
//!
//! What is done here is what core/wasm and web/static/engine.js (exec) do with the same command, refusals included.
use bollwerk_core::council::Council;
use bollwerk_core::net::Net;
use bollwerk_core::play::{Cmd, Event, Mode, Phase, Reject, Session, RULES};
use bollwerk_core::{chosen, levy, Map, Rng};
use std::fmt::Write as _;
use std::io::{BufRead, Read, Write};

// === nets ===
enum Brain { Small(Net), Council(Vec<usize>, u64, usize) }

/// a net's file, or a council's (core/wasm parse_council): its nets are named by their slots, counted from 1
fn brain(path: &str) -> Result<Brain, String> {
    let text = std::fs::read_to_string(path).map_err(|e| e.to_string())?;
    if !text.starts_with("bollwerk-council ") { return Net::load(std::path::Path::new(path)).map(Brain::Small); }
    let v: Vec<usize> = text.split_whitespace().skip(1).map(|x| x.parse().map_err(|_| "bad council".to_string())).collect::<Result<_, _>>()?;
    if v.len() < 4 || v[0] != 1 || !(1..=64).contains(&v[1]) || v[2] > 42 || v[3..].contains(&0) { return Err("not a council of this core".into()); }
    Ok(Brain::Council(v[3..].iter().map(|s| s - 1).collect(), v[1] as u64, v[2]))
}

struct Nets<'a> { small: Vec<Option<&'a Net>>, council: Vec<Option<Council<'a>>> }

fn seat_nets<'a>(nets: &'a Nets<'a>, s: &mut Session<'a>, seats: &[i32; 8]) -> Result<(), String> {
    for p in 0..s.game.players.min(8) {
        if seats[p] <= 0 { continue; }
        let slot = seats[p] as usize - 1;
        s.game.nets[p] = nets.small.get(slot).copied().flatten();
        s.game.council[p] = nets.council.get(slot).and_then(|c| c.as_ref());
        if s.game.nets[p].is_none() && s.game.council[p].is_none() { return Err("no net in that slot".into()); }
    }
    Ok(())
}

// === a question ===
fn numbers<T: std::str::FromStr>(text: &str) -> Result<Vec<T>, String> {
    text.split_whitespace().map(|x| x.parse().map_err(|_| format!("bad number {}", x))).collect()
}

fn unhex(text: &str) -> Result<Vec<u8>, String> {
    let d = |c: u8| (c as char).to_digit(16).map(|x| x as u8).ok_or("bad state".to_string());
    text.as_bytes().chunks(2).map(|p| if p.len() == 2 { Ok(d(p[0])? << 4 | d(p[1])?) } else { Err("bad state".into()) }).collect()
}

/// the new game, as core/wasm bw_new makes it
fn begin<'a>(map: &'a Map, seats: &[i32; 8], line: &str) -> Result<Session<'a>, String> {
    let v: Vec<u64> = numbers(line)?;
    if v.len() < 4 { return Err("bad game".into()); }
    let (seed, scenario, bonus, team) = (v[0], v[1] != 0, v[2] as u32, &v[3..]);
    let count = if scenario { map.sides.len() } else { team.len() };
    if !(2..=if scenario { 8 } else { 6 }).contains(&count) || team.len() != count { return Err("2 to 6 seats (a start position: its sides)".into()); }
    let human = seats[..count].iter().map(|&k| k == -1).collect();
    let mut s = if scenario { Session::placed(map, seed, human, vec![None; count], seats[..count].iter().map(|&k| k == -2).collect(), bonus >> 28 & 1 == 1)? } else { Session::dealt(map, seed, human, vec![None; count], bonus >> 19 & 1 == 1, bonus >> 28 & 1 == 1) };
    (s.game.growth, s.game.series) = chosen(bonus); s.game.levy = levy(bonus); s.game.relief = bonus >> 16 & 1 == 1; s.game.rounds = bonus >> 17 & 1 == 1; s.game.spoils = bonus >> 18 & 1 == 1; s.game.bond = bonus >> 20 & 1 == 1;
    let players = s.game.players as u64;
    for (p, t) in s.game.team.iter_mut().enumerate() { if p < count && team[p] < players { *t = team[p] as u8; } }
    Ok(s)
}

/// a wire command, read as core/wasm reads it
fn command(kind: &str, a: &[i32]) -> Result<Cmd, Reject> {
    let at = |i: usize| a.get(i).copied().unwrap_or(0);
    let land = |i: usize| if at(i) < 0 { Err(Reject::BadTerritory) } else { Ok(at(i) as usize) };
    let amount = |i: usize| if at(i) < 0 { Err(Reject::BadAmount) } else { Ok(at(i) as u32) };
    let seat = |i: usize| if (0..8).contains(&at(i)) { Ok(at(i) as usize) } else { Err(Reject::NotThisSeat) };
    let card = |i: usize| u8::try_from(at(i)).map_err(|_| Reject::BadCards);
    Ok(match kind {
        "trade" => Cmd::Trade(card(0)?, card(1)?, card(2)?),
        "place" => Cmd::Place(land(0)?, amount(1)?),
        "fight" => {
            let mode = match at(2) { 1 => Mode::Commit(at(3).max(0) as u32), 2 => Mode::All, 3 => Mode::Weardown, _ => Mode::Once };
            Cmd::Fight(land(0)?, land(1)?, mode, at(4).max(0) as u32)
        }
        "move" => Cmd::MoveIn(amount(0)?),
        "adjust" => Cmd::Adjust(amount(0)?),
        "fortify" => Cmd::Fortify(land(0)?, land(1)?, amount(2)?),
        "phase" => Cmd::EndPhase,
        "turn" => Cmd::EndTurn,
        "bot" => Cmd::Bot(seat(0)?),
        "seat" => Cmd::Seat(seat(0)?),
        _ => return Err(Reject::WrongPhase),
    })
}

// === an answer ===
/// who plays the seats, then the core's saved state: what core/wasm bw_save writes and bw_state_hash hashes
fn save(s: &Session, seats: &[i32; 8]) -> (Vec<u8>, String) {
    let mut b: Vec<u8> = seats.iter().map(|&k| k as i8 as u8).collect();
    b.extend(s.save());
    let h = b.iter().fold(0xCBF2_9CE4_8422_2325u64, |h, &x| (h ^ x as u64).wrapping_mul(0x0000_0100_0000_01B3));
    (b, format!("{:016x}", h))
}

fn list<T: std::fmt::Display>(out: &mut String, name: &str, v: impl Iterator<Item = T>) {
    out.push_str(name);
    for x in v { write!(out, " {}", x).unwrap(); }
    out.push('\n');
}

/// so many rolls of one fight are told one by one
const TOLD: usize = 60;

/// Two armies of a hundred thousand roll a hundred thousand times; told one by one that is more than the server has memory for.
/// The rolls in the middle of such a fight become one, with the losses of all of them and the dice of its last; the first ones and the
/// very last (which may take the land) stay as they were. Nothing but what is told: the game has been played roll by roll
fn shortened(log: Vec<Event>) -> Vec<Event> {
    let of = |e: &Event| if let Event::Attack { from, to, .. } = e { Some((*from as usize, *to as usize)) } else { None };
    let mut out: Vec<Event> = Vec::with_capacity(log.len().min(4 * TOLD));
    let (mut run, mut log) = (0, log.into_iter().peekable());
    while let Some(mut e) = log.next() {
        let fight = of(&e);
        run = if fight.is_some() && out.last().and_then(|x| of(x)) == fight { run + 1 } else { 0 };
        let goes_on = fight.is_some() && log.peek().and_then(|x| of(x)) == fight;
        if run >= TOLD && goes_on {
            if let (Event::Attack { loss_a, loss_d, .. }, Some(Event::Attack { loss_a: a, loss_d: d, .. })) = (&mut e, out.last()) { *loss_a += *a; *loss_d += *d; }
            out.pop();
        }
        out.push(e);
    }
    out
}

/// what a command did, and the whole board when the turn passed or the game ended (the recording's `snap`)
fn tell(out: &mut String, s: &mut Session, at: i32) {
    let mut snap = false;
    for e in shortened(s.game.log.as_mut().map(std::mem::take).unwrap_or_default()) {
        let v: Vec<u32> = match e {
            Event::Turn { p, turn } => { snap = true; vec![1, p as u32, turn] }
            Event::Phase { p, phase } => vec![2, p as u32, phase as u32],
            Event::Trade { p, cards: [a, b, c], value, bonus: [x, y, z] } => vec![3, p as u32, a as u32, b as u32, c as u32, value, x as u32, y as u32, z as u32],
            Event::Place { p, t, n } => vec![4, p as u32, t as u32, n],
            Event::Attack { p, from, to, foe, a, na, d, nd, loss_a, loss_d, conquered, moved, .. } =>
                vec![5, p as u32, from as u32, to as u32, foe as u32, na as u32, a[0] as u32, a[1] as u32, a[2] as u32, nd as u32, d[0] as u32, d[1] as u32, loss_a, loss_d, conquered as u32, moved],
            Event::Fortify { p, from, to, n } => vec![6, p as u32, from as u32, to as u32, n],
            Event::Card { p, .. } => vec![7, p as u32],
            Event::Eliminated { p, by } => vec![8, p as u32, by as u32],
            Event::Over { winner, turn } => { snap = true; vec![9, winner as u32, turn] }
        };
        list(out, &format!("e {}", at), v.into_iter().chain(std::iter::repeat(0)).take(16));
    }
    if snap { board(out, s, at); }
}

fn board(out: &mut String, s: &Session, at: i32) {
    let g = &s.game;
    let over = g.winner != 255;
    writeln!(out, "snap {} {} {} {}", at, g.cur, if over { g.turns.max(1) } else { g.turns + 1 }, if over { g.winner as i32 } else { -1 }).unwrap();
    list(out, "o", g.owner.iter());
    list(out, "a", g.armies.iter());
    list(out, "l", (0..g.players).map(|p| if s.neutral[p] { g.count(p as u8) > 0 } else { g.alive[p] } as u8));
    list(out, "c", g.hands.iter().map(|h| h.len()));
}

// === led rooms ===
/// the state as everybody may see it: the hands and the deck keep their sizes, every card in them is the same blank one
fn view(s: &mut Session, seats: &[i32; 8]) -> Vec<u8> {
    let g = &mut s.game;
    let blank = |v: &Vec<u8>| vec![255u8; v.len()];
    let hands = g.hands.iter().map(blank).collect();
    let deck = blank(&g.deck);
    let held = (std::mem::replace(&mut g.hands, hands), std::mem::replace(&mut g.deck, deck), std::mem::replace(&mut g.rng, Rng(0)));
    let b = save(s, seats).0;
    (s.game.hands, s.game.deck, s.game.rng) = held;
    b
}

/// one wish -> what a fight came to: rolls, both losses, why it ended
fn wish<'a>(s: &mut Session<'a>, nets: &Nets<'a>, kind: &str, a: &[i32]) -> Result<Option<[u32; 4]>, Reject> {
    let at = |i: usize| a.get(i).copied().unwrap_or(0);
    match kind {
        // the deal is for all to see, the deck under it is not: it is shuffled once more with chance of its own
        "begin" => { let g = &mut s.game; for i in (1..g.deck.len()).rev() { let j = g.rng.below(i as u32 + 1) as usize; g.deck.swap(i, j); } }
        "place" => {
            let opening = s.phase == Phase::Reinforce;
            let n = if at(1) == -1 { s.left as i32 } else { at(1) };
            s.apply(command("place", &[at(0), n])?)?;
            if opening && s.left == 0 { let _ = s.end_phase(); }      // the last army placed at the turn's start opens the attack
        }
        "attack" => {
            let Cmd::Fight(from, to, mode, keep) = command("fight", &a[..a.len().min(5)])? else { return Err(Reject::WrongPhase) };
            let f = s.fight(from, to, mode, keep)?;
            if let Some(m) = s.pending {
                let n = match at(5) { -1 => m.max, -2 => (m.min + m.max + 1) / 2, -3 => m.min, n => n.max(0) as u32 };
                s.move_in(n.clamp(m.min, m.max))?;
            }
            return Ok(Some([f.rolls, f.loss_a, f.loss_d, f.stop as u32]));
        }
        "bot" => s.bot_turn()?,
        "deputy" => {
            let net = nets.small.get((at(0) - 1).max(0) as usize).copied().flatten();
            let (seat, turn) = (s.game.cur, s.game.turns);
            for _ in 0..2000 {
                if s.phase == Phase::Over || s.game.cur != seat || s.game.turns != turn { return Ok(None); }
                match s.advise(net)?.cmd {
                    Cmd::Attack(from, to) => { if s.fight(from, to, Mode::Once, 0)?.rolls == 0 { s.end_phase()?; } else if let Some(m) = s.pending { s.move_in(m.max)?; } }
                    c => { s.apply(c)?; }
                }
            }
            if s.phase != Phase::Over && s.game.cur == seat { s.end_turn()?; }
        }
        "overdue" => {
            let (seat, turn) = (s.game.cur, s.game.turns);
            for _ in 0..500 {
                if s.phase == Phase::Over || s.game.cur != seat || s.game.turns != turn { return Ok(None); }
                s.apply(s.overdue()?)?;
            }
        }
        // the same player may have the game open twice: a wish says which phase it is to end, which conquest it means (1 more than the number;
        // 0: not said). Two presses of "on" are one step on, not two
        "phase" | "turn" => { if at(0) != 0 && at(0) - 1 != s.phase as i32 { return Err(Reject::WrongPhase); } s.apply(command(kind, &[])?)?; }
        "adjust" => {
            if at(1) != 0 && !s.last.is_some_and(|(m, _)| (m.from as i32, m.to as i32) == (at(1) - 1, at(2) - 1)) { return Err(Reject::NoMovePending); }
            // how many had followed when he asked (1 more than the number): the other window may have sent some after them since, these come on top
            let n = match s.last {
                Some((m, now)) if at(3) != 0 => { let n = now as i64 + at(0) as i64 - (at(3) as i64 - 1); if now == m.max && n > now as i64 { return Err(Reject::BadAmount); } n.clamp(m.min as i64, m.max as i64) as i32 }
                _ => at(0),
            };
            s.apply(command(kind, &[n])?)?;
        }
        "trade" | "fortify" => { s.apply(command(kind, a)?)?; }
        _ => return Err(Reject::WrongPhase),
    }
    Ok(None)
}

fn lead<'a>(nets: &Nets<'a>, s: &mut Session<'a>, seats: &[i32; 8], lines: std::str::Lines, out: &mut String) -> Result<(), String> {
    let (mut ran, mut bad) = (0, None);
    for (i, l) in lines.enumerate() {
        let w: Vec<&str> = l.split(' ').collect();
        if w.len() < 4 || w[0] != "do" { return Err("bad line".into()); }
        let a: Vec<i32> = numbers(&w[4..].join(" "))?;
        s.game.rng = Rng(w[3].parse().map_err(|_| "bad chance".to_string())?);
        let before = save(s, seats);
        // the deal is nobody's wish: whoever is drawn has the first turn after it
        let done = if w[1] == "begin" || w[2].parse() == Ok(s.game.cur) { wish(s, nets, w[1], &a) } else { Err(Reject::NotThisSeat) };
        let fight = match done { Ok(f) => f, Err(r) => { bad = Some((r, before)); break; } };
        ran += 1;
        tell(out, s, i as i32);
        write!(out, "view {} ", i).unwrap();
        for b in view(s, seats) { write!(out, "{:02x}", b).unwrap(); }
        out.push('\n');
        for (p, h) in s.game.hands.iter().enumerate() { list(out, &format!("hand {} {}", i, p), h.iter()); }
        if let Some(f) = fight { list(out, &format!("fight {}", i), f.iter()); }
    }
    let (bad, (state, hash)) = match bad { Some((r, before)) => (Some(r), before), None => (None, save(s, seats)) };
    write!(out, "ran {}\nstate {} ", ran, hash).unwrap();
    for b in state { write!(out, "{:02x}", b).unwrap(); }
    out.push('\n');
    if let Some(r) = bad { writeln!(out, "bad {} {}", r.code(), r.reason()).unwrap(); }
    Ok(())
}

fn answer(nets: &Nets, text: &str) -> Result<String, String> {
    let (head, map) = text.split_once("\nmap\n").ok_or("no map")?;
    let map = Map::parse(map)?;
    let mut lines = head.lines();
    let mut line = |name: &str| lines.next().and_then(|l| l.split_once(' ')).filter(|l| name.split('|').any(|n| n == l.0)).ok_or(format!("{} expected", name));
    let mut seats: [i32; 8] = numbers(line("seats")?.1)?.try_into().map_err(|_| "eight seats".to_string())?;
    let (how, game) = line("new|load")?;
    let mut out = String::new();
    let mut s = if how == "new" { begin(&map, &seats, game)? } else {
        let b = unhex(game)?;
        if b.len() < 8 { return Err("bad state".into()); }
        for i in 0..8 { seats[i] = b[i] as i8 as i32; }
        Session::load(&map, &b[8..], vec![])?
    };
    seat_nets(nets, &mut s, &seats)?;
    if how == "new" { tell(&mut out, &mut s, -1); }
    if lines.clone().next().is_some_and(|l| l.starts_with("do ")) { lead(nets, &mut s, &seats, lines, &mut out)?; return Ok(out); }
    let (mut ran, mut bad) = (0, None);
    let mut good = None;                                   // the state before the command that was refused
    let count = lines.clone().count();
    for (i, l) in lines.enumerate() {
        let w: Vec<&str> = l.split(' ').collect();
        if w.len() < 4 || w[0] != "cmd" { return Err("bad command line".into()); }
        let a: Vec<i32> = numbers(&w[4..].join(" "))?;
        if w[2].parse() != Ok(s.game.cur) { bad = Some((Reject::NotThisSeat.code(), format!("seat {} sent it, seat {} is to move", w[2], s.game.cur))); break; }
        // a conquest left open by an earlier question is told already, with the dice rolled: what follows marches after it
        let open = s.pending.filter(|_| i == 0);
        let before = save(&s, &seats);
        let done = command(w[1], &a).and_then(|c| s.apply(c).map(|_| c));
        match done {
            Err(r) => { bad = Some((r.code(), r.reason().to_string())); break; }
            Ok(Cmd::Seat(p)) => {                           // the late start: the recording begins here
                seats[p] = -1;
                let e = Event::Turn { p: s.game.cur as u8, turn: s.game.turns + 1 };
                if let Some(log) = s.game.log.as_mut() { log.push(e); }
            }
            Ok(Cmd::MoveIn(n)) => if let Some(m) = open.filter(|m| n > m.min) {
                if let Some(log) = s.game.log.as_mut() { log.insert(0, Event::Fortify { p: s.game.cur as u8, from: m.from, to: m.to, n: n - m.min }); }
            },
            Ok(_) => {}
        }
        let h = save(&s, &seats).1;
        if w[3] != "-" && w[3] != h { good = Some(before); bad = Some((0, format!("the states differ: {} here", h))); break; }
        ran += 1;
        // a conquest that waits: its roll is told with the armies that move in, when that is the next command
        if s.pending.is_none() || i + 1 == count { tell(&mut out, &mut s, i as i32); }
    }
    let (state, hash) = good.unwrap_or_else(|| save(&s, &seats));
    write!(out, "ran {}\nstate {} ", ran, hash).unwrap();
    for b in state { write!(out, "{:02x}", b).unwrap(); }
    out.push('\n');
    board(&mut out, &s, -2);
    if let Some((code, why)) = bad { writeln!(out, "bad {} {}", code, why).unwrap(); }
    Ok(out)
}

// === main ===
fn main() {
    let brains: Vec<Option<Brain>> = std::env::args().skip(1).map(|p| brain(&p).map_err(|e| eprintln!("referee: {}: {}", p, e)).ok()).collect();
    let small: Vec<Option<&Net>> = brains.iter().map(|b| match b { Some(Brain::Small(n)) => Some(n), _ => None }).collect();
    let council = brains.iter().map(|b| match b {
        Some(Brain::Council(slots, games, places)) => slots.iter().map(|&s| small.get(s).copied().flatten()).collect::<Option<Vec<_>>>().map(|nets| Council { nets, games: *games, places: *places }),
        _ => None,
    }).collect();
    let nets = Nets { small: small.clone(), council };
    let (mut input, mut output) = (std::io::stdin().lock(), std::io::stdout().lock());
    let mut send = |text: &str| write!(output, "{}\n{}", text.len(), text).and_then(|_| output.flush()).is_ok();
    if !send(&format!("rules {}\n", RULES)) { return; }
    loop {
        let mut len = String::new();
        if input.read_line(&mut len).unwrap_or(0) == 0 { return; }          // the server is gone
        let Ok(n) = len.trim().parse::<usize>() else { return };
        let mut b = vec![0; n];
        if input.read_exact(&mut b).is_err() { return; }
        let text = String::from_utf8_lossy(&b);
        // a command that breaks the core is a refused command, not the end of everybody's referee
        let said = std::panic::catch_unwind(std::panic::AssertUnwindSafe(|| answer(&nets, &text))).unwrap_or_else(|_| Err("the core failed on it".into()));
        if !send(&said.unwrap_or_else(|e| format!("ran 0\nbad -1 {}\n", e.replace('\n', " ")))) { return; }
    }
}
