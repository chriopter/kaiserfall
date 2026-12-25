//! How hard is a computer player for a beginner, and how does he feel? One plain player (the built-in rules: attack where you are more)
//! sits down with three of the same net, under the rules a new table has (web/static/site/bots.js BONUS), over every map.
//!
//!   bollwerk-gentle <folder of maps> <games> <threads> <net file>…     wins of the plain player in % (25 is an even table); the lands the
//!       net takes in a turn: the mean, the 95th of a hundred, the most; its turns without any; the same for the first turn of a
//!       game; then games with itself alone: the rounds, the longest, how many never ended, the wins of the first seat.
//!       GROWTH=20: another growth, to see whether games still end when armies grow to millions
//!       And the wins of somebody who plays for fun in the plain player's place (foresee.rs `FUN`: a person's restraint)
//!   bollwerk-gentle ends <folder of maps> <games> <threads> <net file>…     do games end? Tables of every kind, duels, sides and wars, every
//!       bonus rule, these players and the plain one mixed: by growth how long they are
//!   bollwerk-gentle fit <folder of maps> <games> <threads> <net file> <wins %> <bold> <firm> <quit> <idle> <first> <out.net> [<shy> <wreck> <wall> <rush> <reap>]
//!       how often must it miss (net.rs `Rule`) so that the plain player wins that much? Writes the net with that rule
use bollwerk_core::foresee::{Casual, FUN};
use bollwerk_core::learn::{Field, Table};
use bollwerk_core::{net::{Net, Rule}, Rng, NONE};
use std::path::Path;

#[derive(Default)]
struct Seen { mine: Vec<u32>, still: u64, games: u64, plain: u64, first: u64, open: u64, rounds: Vec<u32>, took: Vec<u32>, opening: Vec<u32> }

/// games at tables of four; `alone`: without the plain player
fn watch(f: &Field, net: &Net, games: u64, threads: usize, growth: u32, alone: bool, casual: Option<Casual>) -> Seen {
    let parts: Vec<Seen> = std::thread::scope(|s| (0..threads as u64).map(|t| s.spawn(move || {
        let mut v = Seen::default();
        for k in (t..games).step_by(threads) {
            let deal = k / if alone { 1 } else { 4 };
            let mut g = Table { map: f.at(deal as usize), war: false, kind: "4", team: vec![0, 1, 2, 3], plays: vec![true; 4], growth, series: 1, levy: 0, seed: 9_000_000 + deal }.open(f);
            let plain = if alone { 9 } else { (k % 4) as usize };
            for s in 0..4 { if s != plain { g.nets[s] = Some(net); } }
            if let Some(c) = casual { g.casual = Some(Casual { seats: 1 << plain, ..c }); }
            let mut begun = [false; 4];
            while g.winner == NONE {
                let (p, before, rolls) = (g.cur, g.owner.clone(), g.rolls);
                g.step();
                let n = before.iter().zip(&g.owner).filter(|(a, b)| a != b).count() as u32;
                if p == plain { v.mine.push(n); v.still += (g.rolls == rolls) as u64; continue; }
                v.took.push(n);
                if !begun[p] { begun[p] = true; v.opening.push(n); }
            }
            v.games += 1; v.plain += (g.winner as usize == plain) as u64; v.first += (g.winner == 0) as u64; v.open += (g.turns >= g.max_turns) as u64; v.rounds.push(g.played());
        }
        v
    })).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
    let mut all = Seen::default();
    for p in parts { all.games += p.games; all.plain += p.plain; all.first += p.first; all.open += p.open; all.rounds.extend(p.rounds); all.took.extend(p.took); all.opening.extend(p.opening); all.mine.extend(p.mine); all.still += p.still; }
    all.rounds.sort_unstable(); all.took.sort_unstable(); all.opening.sort_unstable();
    all
}
fn fun(s: &Seen) -> String {
    let n = s.mine.len().max(1) as f64;
    format!("who plays for fun wins {:.1} ± {:.1} %, takes {:.2} a turn, {:.0} % of his turns without an attack", 100.0 * s.plain as f64 / s.games as f64, 87.0 / (s.games as f64).sqrt(), s.mine.iter().sum::<u32>() as f64 / n, 100.0 * s.still as f64 / n)
}
fn told(v: &[u32]) -> String {
    let n = v.len().max(1);
    format!("{:.2} a turn, 95 of 100 at most {}, the most {}, {:.0} % quiet", v.iter().sum::<u32>() as f64 / n as f64, v[n * 95 / 100], v[n - 1], 100.0 * v.iter().filter(|&&x| x == 0).count() as f64 / n as f64)
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let grow: u32 = std::env::var("GROWTH").ok().and_then(|x| x.parse().ok()).unwrap_or(102);
    if a[0] == "fit" {
        let (f, games, threads) = (Field::load(&a[1]), a[2].parse::<u64>().unwrap(), a[3].parse::<usize>().unwrap());
        let mut net = Net::load(Path::new(&a[4])).expect(&a[4]);
        let n = |i: usize| a[i].parse::<u32>().expect("a number");
        let want: f64 = a[5].parse().unwrap();
        let (mut low, mut high) = (0u32, 1000u32);
        // his character (shy wreck wall rush reap) as the net has it, or as given after the file
        let had = net.deep.as_ref().expect("a net of format 2").rule;
        let manner = |i: usize, was: u32| a.get(i).map_or(was, |x| x.parse().expect("a number"));
        let mut rule = Rule { miss: 0, bold: n(6), firm: n(7), quit: n(8), idle: n(9), first: n(10), shy: manner(12, had.shy), wreck: manner(13, had.wreck), wall: manner(14, had.wall), rush: manner(15, had.rush), reap: manner(16, had.reap) };
        while high - low > 8 {
            rule.miss = (low + high) / 2;
            net.deep.as_mut().expect("a net of format 2").rule = rule;
            let s = watch(&f, &net, games, threads, grow, false, None);
            let wins = 100.0 * s.plain as f64 / s.games as f64;
            println!("misses {:3} in 1000: the plain player wins {:.1} %; takes {}; first turn {}; {:.0} % over 60 rounds", rule.miss, wins, told(&s.took), told(&s.opening), 100.0 * s.rounds.iter().filter(|&&r| r >= 60).count() as f64 / s.games as f64);
            if wins < want { low = rule.miss; } else { high = rule.miss; }
        }
        rule.miss = (low + high) / 2;
        net.deep.as_mut().unwrap().rule = rule;
        net.save(Path::new(&a[11])).unwrap();
        println!("{}", fun(&watch(&f, &net, games, threads, grow, false, Some(FUN))));
        return;
    }
    if a[0] == "ends" {
        let (f, games, threads) = (Field::load(&a[1]), a[2].parse::<u64>().unwrap(), a[3].parse::<usize>().unwrap());
        let nets: Vec<Net> = a[4..].iter().map(|p| Net::load(Path::new(p)).expect(p)).collect();
        let parts: Vec<Vec<(u32, u32, String)>> = std::thread::scope(|s| (0..threads as u64).map(|t| { let (f, nets) = (&f, &nets); s.spawn(move || (t..games).step_by(threads).map(|k| {
            let mut rng = Rng(40_000_000 + k);
            let t = Table::any(f, &mut rng);
            let mut g = t.open(f);
            for s in 0..t.plays.len() { let n = rng.below(nets.len() as u32 * 4 + 1) as usize; if t.plays[s] && n > 0 { g.nets[s] = Some(&nets[(n - 1) / 4]); } }
            while g.winner == NONE { g.step(); }
            (t.growth, g.played(), format!("{} {} growth {} cards {} seed {}", f.names[t.map], t.kind, t.growth, t.series, t.seed))
        }).collect()) }).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
        let mut all: Vec<_> = parts.into_iter().flatten().collect(); all.sort_by(|a, b| b.1.cmp(&a.1));
        for w in [0, 3, 5, 10, 20, 101, 102, 103] {
            let r: Vec<u32> = all.iter().filter(|x| x.0 == w).map(|x| x.1).collect();
            if !r.is_empty() { println!("growth {:3}: {:5} games, {} rounds median, {} the longest; over 60: {}, over 100: {}, over 300: {}", w, r.len(), r[r.len() / 2], r[0], r.iter().filter(|&&x| x > 60).count(), r.iter().filter(|&&x| x > 100).count(), r.iter().filter(|&&x| x > 300).count()); }
        }
        for x in all.iter().take(5) { println!("  {} rounds: {}", x.1, x.2); }
        return;
    }
    let (f, games, threads) = (Field::load(&a[0]), a[1].parse::<u64>().unwrap(), a[2].parse::<usize>().unwrap());
    for file in &a[3..] {
        let net = Net::load(Path::new(file)).expect(file);
        let (s, x) = (watch(&f, &net, games, threads, grow, false, None), watch(&f, &net, games / 4, threads, grow, true, None));
        println!("{:16} plain wins {:.1} ± {:.1} %\n   {}\n   takes {}\n   first turn {}\n   alone: {} rounds median, {} the longest, {} without an end, the first seat wins {:.0} %", file.rsplit('/').next().unwrap(), 100.0 * s.plain as f64 / s.games as f64, 87.0 / (s.games as f64).sqrt(), fun(&watch(&f, &net, games, threads, grow, false, Some(FUN))),
            told(&s.took), told(&s.opening), x.rounds[x.rounds.len() / 2], x.rounds[x.rounds.len() - 1], x.open, 100.0 * x.first as f64 / x.games as f64);
    }
}
