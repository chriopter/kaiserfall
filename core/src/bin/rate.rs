//! How strong are the computer players, under the rules a new table has, over every map?
//!
//!   bollwerk-rate <folder of maps> <games> <threads> <name=file|name=plain|name=council:<games>:<places>:<name>,<name>…>…
//!
//!   every pair at a table of two, then all of them mixed at tables of four. Two games in a row are the same deal with the seats
//!   exchanged; the seeds (SEED=…) are no trainer's. ± is twice the standard error. An adviser who is no player: _name=file
//!   PAIRS=first: only the first one's duels     GROWTH=20: another growth than 102     LONG=2000: games longer than this many rounds are told
use bollwerk_core::learn::{mixed, Field, Table};
use bollwerk_core::{council::Council, net::Net, Rng, NONE};
use std::sync::atomic::{AtomicU64, Ordering::Relaxed};

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let (f, games, threads) = (Field::load(&a[0]), a[1].parse::<u64>().unwrap(), a[2].parse::<usize>().unwrap());
    let var = |n: &str, or: u64| std::env::var(n).ok().and_then(|v| v.parse().ok()).unwrap_or(or);
    let (seed, growth, first) = (var("SEED", 500_000_000), var("GROWTH", 102) as u32, std::env::var("PAIRS").is_ok());
    let named: Vec<(&str, &str)> = a[3..].iter().map(|s| s.split_once('=').expect("name=…")).collect();
    let nets: Vec<Option<Net>> = named.iter().map(|x| if x.1 == "plain" || x.1.starts_with("council:") { None } else { Some(Net::load(std::path::Path::new(x.1)).expect(x.1)) }).collect();
    let councils: Vec<Option<Council>> = named.iter().map(|x| x.1.strip_prefix("council:").map(|c| {
        let v: Vec<&str> = c.split(':').collect();
        Council { games: v[0].parse().unwrap(), places: v[1].parse().unwrap(), nets: v[2].split(',').map(|n| nets[named.iter().position(|y| y.0 == n).expect(n)].as_ref().unwrap()).collect() }
    })).collect();
    let who: Vec<usize> = (0..named.len()).filter(|&i| !named[i].0.starts_with('_')).collect();
    let (open, rounds, longest) = (AtomicU64::new(0), AtomicU64::new(0), AtomicU64::new(0));
    let play = |map: usize, seed: u64, seats: &[usize]| -> Option<usize> {
        let mut g = Table { map: f.at(map), war: false, kind: "", team: (0..seats.len() as u8).collect(), plays: vec![true; seats.len()], growth, series: 1, levy: 0, seed }.open(&f);
        for (s, &w) in seats.iter().enumerate() { g.nets[s] = nets[w].as_ref(); g.council[s] = councils[w].as_ref(); }
        while g.winner == NONE { g.step(); }
        rounds.fetch_add(g.played() as u64, Relaxed); longest.fetch_max(g.played() as u64, Relaxed);
        if g.turns >= g.max_turns { open.fetch_add(1, Relaxed); None } else { Some(seats[g.winner as usize]) }
    };
    let each = |n: u64, one: &(dyn Fn(u64) + Sync)| std::thread::scope(|s| for t in 0..threads as u64 { s.spawn(move || for k in (t..n).step_by(threads) { one(k) }); });
    let n = who.len();
    println!("duels, the row's share of wins in % ({} games a pair, all {} maps)\n{:>10} {}", games, f.maps.len(), "", who.iter().map(|&i| format!("{:>6}", named[i].0.chars().take(6).collect::<String>())).collect::<String>());
    let mut share = vec![vec![f64::NAN; n]; n];
    for i in 0..n { for j in i + 1..n {
        if first && i > 0 { continue; }
        let wins = AtomicU64::new(0);
        each(games, &|k| if play((k / 2) as usize, seed + k / 2, &if k % 2 == 0 { [who[i], who[j]] } else { [who[j], who[i]] }) == Some(who[i]) { wins.fetch_add(1, Relaxed); });
        share[i][j] = 100.0 * wins.into_inner() as f64 / games as f64; share[j][i] = 100.0 - share[i][j];
    } }
    for i in 0..n { println!("{:>10} {}", named[who[i]].0, (0..n).map(|j| if share[i][j].is_nan() { "     -".into() } else { format!("{:6.1}", share[i][j]) }).collect::<String>()); }
    println!("± {:.1} at most; {:.0} rounds a game, the longest {}, {} without an end", 100.0 / (games as f64).sqrt(), rounds.load(Relaxed) as f64 / (games * if first { n - 1 } else { n * (n - 1) / 2 } as u64).max(1) as f64, longest.load(Relaxed), open.load(Relaxed));
    let (win, seat): (Vec<AtomicU64>, Vec<AtomicU64>) = (0..named.len()).map(|_| (AtomicU64::new(0), AtomicU64::new(0))).unzip();
    let (size, tables) = (n.min(4), games * var("FOURS", 3));
    rounds.store(0, Relaxed); longest.store(0, Relaxed); open.store(0, Relaxed);
    each(tables, &|k| {
        let mut seats = who.clone(); mixed(&mut Rng(seed ^ k.wrapping_mul(77)), &mut seats); seats.truncate(size);
        for &s in &seats { seat[s].fetch_add(1, Relaxed); }
        if let Some(w) = play(k as usize, seed + 10_000_000 + k, &seats) { win[w].fetch_add(1, Relaxed); }
    });
    println!("tables of {}, wins in % of the games played ({:.0} = average)", size, 100.0 / size as f64);
    for &i in &who { let (w, s) = (win[i].load(Relaxed) as f64, seat[i].load(Relaxed).max(1) as f64); println!("{:>10} {:5.1} ± {:.1}  ({} games)", named[i].0, 100.0 * w / s, 200.0 * (w / s * (1.0 - w / s) / s).sqrt(), s); }
    println!("{:.0} rounds a game, the longest {}, {} without an end", rounds.load(Relaxed) as f64 / tables.max(1) as f64, longest.load(Relaxed), open.load(Relaxed));
}
