//! Does a computer player play as his character says, and is he as strong as before? (net.rs `Rule`: the character)
//!
//!   bollwerk-manner same <folder of maps> <games> <net file>…     the games of these nets mixed at every kind of table, one
//!       fingerprint over every board after every turn: the same before and after a change of the core, the same games
//!   bollwerk-manner grid <folder of maps> <games> <threads> <new net> <old net>     the new one alone among the old one at every
//!       step of the bonuses, two to six players, two sides and wars: wins in %, and against an even share
//!   bollwerk-manner mark <folder of maps> <games> <threads> <net file> -- <net file>…     the first alone among the others, drawn by
//!       chance, at every kind of table: what he does. Attacks begun, how many of them under 2, 1.5 and 1 to 1, how many break
//!       somebody's continent (and how often he could have), how often he fights on; where his armies go; conquests a turn, quiet
//!       turns, continents held at the end of his turns, how often all march in after a conquest though the land is still a front
//!   SEED=<n>: other deals
use bollwerk_core::learn::{finish, Field, Table};
use bollwerk_core::mind::{Notes, ATTACK, MORE, MOVE, PLACE};
use bollwerk_core::{net::Net, Rng, NONE};
use std::path::Path;
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let var = |n: &str, or: u64| std::env::var(n).ok().and_then(|v| v.parse().ok()).unwrap_or(or);
    match a[0].as_str() {
        "same" => same(&Field::load(&a[1]), a[2].parse().unwrap(), &a[3..], var("SEED", 81_000_000)),
        "grid" => grid(&Field::load(&a[1]), a[2].parse().unwrap(), a[3].parse().unwrap(), &a[4], &a[5], var("SEED", 61_000_000)),
        "mark" => mark(&Field::load(&a[1]), a[2].parse().unwrap(), a[3].parse().unwrap(), &a[4..], var("SEED", 83_000_000)),
        _ => panic!("same, grid or mark"),
    }
}

fn same(f: &Field, games: u64, files: &[String], seed: u64) {
    let nets: Vec<Net> = files.iter().map(|p| Net::load(Path::new(p)).expect(p)).collect();
    let mut all = 0xCBF2_9CE4_8422_2325u64;
    let mut turns = 0u64;
    let eat = |h: &mut u64, v: u64| { *h = (*h ^ v).wrapping_mul(0x100_0000_01B3); };
    for k in 0..games {
        let mut rng = Rng(seed + k);
        let t = Table::any(f, &mut rng);
        let mut g = t.open(f);
        for s in 0..t.plays.len() { if t.plays[s] { g.nets[s] = Some(&nets[rng.below(nets.len() as u32) as usize]); } }
        let mut h = 0xCBF2_9CE4_8422_2325u64;
        while g.winner == NONE && g.turns < 400 * g.players as u32 {
            g.step();
            eat(&mut h, g.rng.0); eat(&mut h, g.cur as u64);
            for (o, n) in g.owner.iter().zip(&g.armies) { eat(&mut h, *o as u64); eat(&mut h, *n as u64); }
            for hand in &g.hands { for c in hand { eat(&mut h, *c as u64); } }
        }
        turns += g.turns as u64;
        eat(&mut all, h); eat(&mut all, g.winner as u64);
    }
    println!("{} games, {} turns: {:016x}", games, turns, all);
}

fn grid(f: &Field, games: u64, threads: usize, new: &str, old: &str, seed: u64) {
    let nets = [Net::load(Path::new(new)).expect(new), Net::load(Path::new(old)).expect(old)];
    let each = |n: u64, one: &(dyn Fn(u64) + Sync)| std::thread::scope(|s| for t in 0..threads as u64 { s.spawn(move || for k in (t..n).step_by(threads) { one(k) }); });
    let sizes = [2usize, 3, 4, 5, 6];
    const EVEN: [f64; 8] = [0.5, 1.0 / 3.0, 0.25, 0.2, 1.0 / 6.0, 0.5, 0.5, 0.5];
    println!("{} alone among {}: wins in %, even would be 50, 33, 25, 20, 17; then two by two, three by three, the wars in two sides: 50 ({} games each)", new, old, games);
    println!("{:>14} {}", "", sizes.iter().map(|s| format!("{:>8} ", s)).collect::<String>() + "     2v2      3v3      war");
    let (mut sum, mut var, mut cells) = (0f64, 0f64, 0f64);
    let mut cols = [0f64; 8];
    for (g, c) in [(0, 2), (101, 3), (102, 1), (103, 4), (3, 103), (10, 110), (20, 120)] {
        let mut out = format!("{:>6}/{:<7}", g, c);
        for what in 0..8usize {
            let wins = AtomicU64::new(0);
            each(games, &|k| {
                let deal = seed + k / 12;
                let mut rng = Rng(deal);
                let mut t = if what == 7 { Table::war(f, &mut rng) } else { let s = if what < 5 { sizes[what] } else { what * 2 - 6 }; Table { map: f.at((k / 12) as usize), war: false, kind: "", team: (0..s as u8).collect(), plays: vec![true; s], growth: g, series: c, levy: 0, seed: deal } };
                (t.growth, t.series) = (g, c);
                let seats: Vec<usize> = (0..t.plays.len()).filter(|&s| t.plays[s]).collect();
                let mine = |s: usize| { let i = seats.iter().position(|&x| x == s).unwrap(); if what < 5 { i == k as usize % seats.len() } else { (i + k as usize) % 2 == 0 } };
                if what >= 5 { for &s in &seats { t.team[s] = *seats.iter().find(|&&x| mine(x) == mine(s)).unwrap() as u8; } }
                let mut game = t.open(f);
                for &s in &seats { game.nets[s] = Some(&nets[!mine(s) as usize]); }
                if let Some(w) = finish(&mut game, 400) { wins.fetch_add(mine(w as usize) as u64, Relaxed); }
            });
            let p = wins.into_inner() as f64 / games as f64;
            out += &format!(" {:4.1}±{:.1}", 100.0 * p, 200.0 * (p * (1.0 - p) / games as f64).sqrt());
            sum += p / EVEN[what]; var += p * (1.0 - p) / games as f64 / EVEN[what] / EVEN[what]; cells += 1.0; cols[what] += p / EVEN[what] / 7.0;
        }
        println!("{}", out);
    }
    println!("against an even share: {:.3} ± {:.3}   by column {}", sum / cells, 2.0 * var.sqrt() / cells, cols.iter().map(|x| format!("{:.2}", x)).collect::<Vec<_>>().join(" "));
}

/// what one seat did
#[derive(Default, Clone, Copy)]
struct Seen { turns: u64, taken: u64, quiet: u64, held: u64, begun: u64, close: u64, close2: u64, weak: u64, wreck: u64, could: u64, could_took: u64, more: u64, on: u64, placed: u64, walled: u64, moves: u64, all_in: u64, wins: u64, games: u64, top: u64, gap: u64, asked: u64, short: u64, left: u64 }
impl Seen {
    fn add(&mut self, o: &Seen) {
        let (a, b) = (self as *mut Seen as *mut u64, o as *const Seen as *const u64);
        for i in 0..std::mem::size_of::<Seen>() / 8 { unsafe { *a.add(i) += *b.add(i); } }
    }
}

fn mark(f: &Field, games: u64, threads: usize, files: &[String], seed: u64) {
    let cut = files.iter().position(|x| x == "--").expect("-- before the others");
    let me = Net::load(Path::new(&files[0])).expect(&files[0]);
    let others: Vec<Net> = files[cut + 1..].iter().map(|p| Net::load(Path::new(p)).expect(p)).collect();
    let parts: Vec<Seen> = std::thread::scope(|s| (0..threads as u64).map(|t| { let (me, others) = (&me, &others); s.spawn(move || {
        let mut v = Seen::default();
        for k in (t..games).step_by(threads) {
            let mut rng = Rng(seed + k);
            let t = Table::any(f, &mut rng);
            let seats: Vec<usize> = (0..t.plays.len()).filter(|&s| t.plays[s]).collect();
            let at = seats[rng.below(seats.len() as u32) as usize];
            let mut g = t.open(f);
            for &s in &seats { g.nets[s] = Some(if s == at { me } else { &others[rng.below(others.len() as u32) as usize] }); }
            g.notes = Some(Box::new(Notes { seats: 1 << at, ..Notes::default() }));
            while g.winner == NONE && g.turns < 400 * g.players as u32 {
                let (p, before, rolls) = (g.cur, g.owner.clone(), g.rolls);
                g.step();
                let n = g.notes.as_mut().unwrap();
                if p == at {
                    v.turns += 1;
                    v.taken += before.iter().zip(&g.owner).filter(|(&a, &b)| a != b && b as usize == p).count() as u64;
                    v.quiet += (g.rolls == rolls) as u64;
                    v.held += g.map.cont_terr.iter().filter(|c| c.iter().all(|&x| g.owner[x as usize] as usize == p)).count() as u64;
                    for c in &g.map.cont_terr {
                        let mut gone = c.iter().filter(|&&x| g.owner[x as usize] as usize != p);
                        let (Some(&d), None) = (gone.next(), gone.next()) else { continue };
                        v.short += 1;
                        let d = d as usize;
                        v.left += (g.owner.iter().enumerate().any(|(a, &o)| o as usize == p && g.map.adj[a].contains(&(d as u8)) && (g.armies[a].max(1) - 1) * 10 >= 13 * g.armies[d] + 10)) as u64;
                    }
                    for d in &n.list {
                        let x = |i: usize, k: usize| n.x[d.at + i * d.sees + k];
                        match d.kind {
                            ATTACK => {
                                let breaks = (0..d.n).any(|i| x(i, 7) == 1.0);
                                if breaks { v.could += 1; }
                                v.asked += 1;
                                let mut ys: Vec<f32> = (0..d.n).map(|i| n.y[d.first + i]).collect(); ys.sort_by(|a, b| b.total_cmp(a));
                                v.top += (ys[0].abs() * 1000.0) as u64; if ys.len() > 1 { v.gap += ((ys[0] - ys[1]) * 1000.0) as u64; }
                                if d.pick < 0 { continue; }
                                let (i, share) = (d.pick as usize, x(d.pick as usize, 3));
                                v.begun += 1; v.close += (share < 0.6) as u64; v.close2 += (share < 2.0 / 3.0) as u64; v.weak += (share < 0.5) as u64;
                                if x(i, 7) == 1.0 { v.wreck += 1; if breaks { v.could_took += 1; } }
                            }
                            MORE => { v.more += 1; v.on += (d.pick == 0) as u64; }
                            PLACE => { v.placed += 1; v.walled += (x(d.pick.max(0) as usize, 10) == 1.0) as u64; }
                            MOVE => { v.moves += 1; v.all_in += (d.pick == 0) as u64; }
                            _ => {}
                        }
                    }
                }
                n.list.clear(); n.x.clear(); n.y.clear(); n.lands.clear(); n.state.clear();
            }
            v.games += 1;
            if g.winner != NONE && g.turns < g.max_turns && g.team[g.winner as usize] == g.team[at] { v.wins += 1; }
        }
        v
    }) }).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
    let mut v = Seen::default();
    for p in &parts { v.add(p); }
    let pc = |a: u64, b: u64| 100.0 * a as f64 / b.max(1) as f64;
    println!("{}: {} games, won {:.1} %; {} turns: {:.2} lands a turn, {:.0} % quiet, {:.2} continents held at the end of a turn", files[0].rsplit('/').next().unwrap(), v.games, pc(v.wins, v.games), v.turns,
        v.taken as f64 / v.turns.max(1) as f64, pc(v.quiet, v.turns), v.held as f64 / v.turns.max(1) as f64);
    println!("   attacks begun {} ({:.2} a turn): under 2:1 {:.1} %, under 1.5:1 {:.1} %, under 1:1 {:.1} %, breaking a continent {:.1} %; where he could break one he did {:.1} % of the time; fights on {:.1} %",
        v.begun, v.begun as f64 / v.turns.max(1) as f64, pc(v.close2, v.begun), pc(v.close, v.begun), pc(v.weak, v.begun), pc(v.wreck, v.begun), pc(v.could_took, v.could), pc(v.on, v.more));
    println!("   turns that end with one land missing to a continent {} ({:.1} % of all), though enough stand beside it {} ({:.1} %)", v.short, pc(v.short, v.turns), v.left, pc(v.left, v.turns));
    println!("   the best attack's score {:.3} on the average (its size), ahead of the next by {:.3}", v.top as f64 / 1000.0 / v.asked.max(1) as f64, v.gap as f64 / 1000.0 / v.asked.max(1) as f64);
    println!("   armies placed in a continent of his own {:.1} %; after a conquest all march in though it is a front {:.1} % of {}", pc(v.walled, v.placed), pc(v.all_in, v.moves), v.moves);
}
