//! bollwerk-sim: whole games of computer players, one line per game, on one thread.
//!
//!   bollwerk-sim <map> <first seed> <games> [players]     players 0 or absent: 3 to 6, by the seed
//!   -> stdout: `<seed> <players> <winner> <turns> <trades> <hash>` per game; stderr: the time and the totals
use bollwerk_core::{players_for, Game, Map};
use std::io::Write;

fn main() {
    let args: Vec<String> = std::env::args().collect();
    if args.len() < 4 {
        eprintln!("usage: bollwerk-sim <map> <first seed> <games> [players]");
        std::process::exit(2);
    }
    let text = std::fs::read_to_string(&args[1]).unwrap_or_else(|e| { eprintln!("{}: {}", args[1], e); std::process::exit(1) });
    let map = Map::parse(&text).unwrap_or_else(|e| { eprintln!("{}: {}", args[1], e); std::process::exit(1) });
    let first: u64 = args[2].parse().expect("first seed");
    let games: u64 = args[3].parse().expect("games");
    let fixed: usize = args.get(4).map(|s| s.parse().expect("players")).unwrap_or(0);

    let start = std::time::Instant::now();
    let out = std::io::stdout();
    let mut out = std::io::BufWriter::new(out.lock());
    let (mut turns, mut capped) = (0u64, 0u64);
    for seed in first..first + games {
        let players = if fixed == 0 { players_for(seed) } else { fixed };
        let mut g = Game::new(&map, seed, players);
        let winner = g.play();
        turns += g.turns as u64;
        if g.turns >= bollwerk_core::MAX_TURNS { capped += 1; }
        writeln!(out, "{} {} {} {} {} {:016x}", seed, players, winner, g.turns, g.trades, g.hash()).unwrap();
    }
    out.flush().unwrap();
    let s = start.elapsed().as_secs_f64();
    eprintln!("{} games, {} turns, {} hit the turn limit, {:.2} s, {:.0} games/s", games, turns, capped, s, games as f64 / s);
}
