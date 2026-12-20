//! Does every seat win as often? The make-up for late seats (lib.rs seat_bonus, EVEN) measured with the six computer players.
//!
//!   bollwerk-even <folder of maps> <deals> <threads> <mixed|same> <players> <growth> <cards> <make-up>… -- <net file>…
//!     make-up: `old` (seat_bonus), `even` (EVEN) or the steps per seat, `0,1,3,5`
//!     mixed: per deal `players` different nets drawn from the files, and the deal played once per turn of them round the table,
//!            so every net sits in every seat on the same lands; same: the first net in every seat, a deal of its own per game
//!   -> per make-up: games, wins per seat in %, the 95 % margin, games without an end (400 rounds)
//!   SEED=<n>: other deals (77000000 and on by default)
//! The maps take turns by name (learn.rs Field::at): the worlds drawn by chance count as one.
use bollwerk_core::learn::{finish, mixed, Field};
use bollwerk_core::net::Net;
use bollwerk_core::{late_armies, Game, Rng};
use std::path::Path;

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let cut = a.iter().position(|x| x == "--").expect("-- before the nets");
    let (f, deals, threads) = (Field::load(&a[0]), a[1].parse::<u64>().unwrap(), a[2].parse::<usize>().unwrap());
    let same = a[3] == "same";
    let players: usize = a[4].parse().unwrap();
    let (growth, series): (u32, u32) = (a[5].parse().unwrap(), a[6].parse().unwrap());
    let first: u64 = std::env::var("SEED").ok().and_then(|x| x.parse().ok()).unwrap_or(77_000_000);
    let nets: Vec<Net> = a[cut + 1..].iter().map(|p| Net::load(Path::new(p)).expect(p)).collect();
    assert!(same || nets.len() >= players, "mixed tables need as many nets as seats");
    for spec in &a[7..cut] {
        let extra = |n: usize| -> Vec<u32> {
            match spec.as_str() {
                "old" => (0..players).map(|p| late_armies(p, players, n, false)).collect(),
                "even" => (0..players).map(|p| late_armies(p, players, n, true)).collect(),
                s => { let v: Vec<u32> = s.split(',').map(|x| x.parse().unwrap()).collect(); assert_eq!(v.len(), players); v.iter().map(|x| x * std::cmp::max(1, n as u32 / 30)).collect() }
            }
        };
        let per = if same { 1 } else { players as u64 };
        let parts: Vec<(Vec<u64>, u64, u64)> = std::thread::scope(|s| (0..threads as u64).map(|t| { let (f, nets, extra, first) = (&f, &nets, &extra, first); s.spawn(move || {
            let (mut wins, mut games, mut open) = (vec![0u64; players], 0u64, 0u64);
            for k in (t..deals).step_by(threads) {
                let mut rng = Rng(first + k);
                let mut pick: Vec<usize> = (0..nets.len()).collect(); mixed(&mut rng, &mut pick);
                let (map, seed) = (f.at(k as usize), rng.next());
                let m = &f.maps[map];
                for r in 0..per as usize {
                    let mut g = Game::deal(m, seed, players, &extra(m.names.len()));
                    g.log = None; g.growth = growth; g.series = series; g.rounds = true; g.relief = true; g.spoils = true;
                    for p in 0..players { g.nets[p] = Some(&nets[if same { 0 } else { pick[(p + r) % players] }]); }
                    games += 1;
                    match finish(&mut g, 400) { Some(w) => wins[w as usize] += 1, None => open += 1 }
                }
            }
            (wins, games, open)
        }) }).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
        let (mut wins, mut games, mut open) = (vec![0u64; players], 0, 0);
        for (w, g, o) in parts { for p in 0..players { wins[p] += w[p]; } games += g; open += o; }
        let q = 1.0 / players as f64;
        println!("{} {} players growth {} cards {} {:>12}: {:6} games ±{:.1} | {} | open {}", if same { "same " } else { "mixed" }, players, growth, series, spec, games,
            196.0 * (q * (1.0 - q) / games as f64).sqrt(), wins.iter().map(|&w| format!("{:5.1}", 100.0 * w as f64 / games as f64)).collect::<Vec<_>>().join(" "), open);
    }
}
