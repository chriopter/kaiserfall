//! The cup: the six play each other without end, at every kind of table, and learn from the same games. The limit on its processor
//! time (tools/train.sh) decides how fast it goes.
//!
//!   bollwerk-cup <folder of maps> <out.json> <folder of what is learnt> <name=net file=wins of a plain player in %>…      (tools/cup.sh)
//!
//!   tables drawn by chance (src/learn.rs): duels, 3, 4, 6, sides, wars from their start; every map, every rule of bonuses
//!     ─▶ at most tables one of the six, in turn, has his pupil in a seat or two: his net as far as it has learnt, trying things out
//!     ─▶ the others play as they are on the site. Their results are counted, a pupil's are not:
//!        "rows"  [["duel", "pip", 1, games, wins], …]   kind of table, player, how many fight on his side, games, wins of his side
//!        "pairs" [["pip", "zero", games, wins of the first], …] duels       "maps" [["polo", "pip", games, wins], …] dealt games, each for himself
//!        "sides" [["mittelmeer", "s1", games, wins], …] wars from the start position, whoever led the side
//!        "play"  [["pip", turns, lands taken in them, turns without any attack], …] in all these games
//!     ─▶ when enough decisions are noted the pupil learns from them (policy gradient), then the next one's turn
//!     ─▶ now and then he is examined: duels and tables of four against his own net on the site, both at their best
//!        "learn" [["zero", games he has learnt from, lessons, wins in % of the last examination, …the ones before], …]
//!   Who beats it clearly in two examinations with deals of their own (three standard errors each) is a candidate: how often he must miss is
//!   set anew so that a plain player wins as much as before, and <folder>/<name>.candidate.net is written. Nothing goes live by
//!   itself: tools/candidate.sh. A restart goes on from <folder>/<name>.net and .judge and counts on.
use bollwerk_core::learn::{finish, gentle, play, Pace, lesson, mixed, Batch, Field, Pupil, Table};
use bollwerk_core::net::{Mlp, Net, Rule};
use bollwerk_core::Rng;
use std::collections::BTreeMap;
use std::path::{Path, PathBuf};

type Count = BTreeMap<(String, String, usize), (u64, u64)>;
/// decisions a lesson takes, lessons between two examinations, games of one, how many examinations are kept
const LESSON: usize = 12_000;
const EXAM: u64 = 40;
const GAMES: u64 = 800;
const KEPT: usize = 40;

struct Player { name: String, net: Net, best: Net, want: f64, pupil: Pupil, games: u64, lessons: u64, marks: Vec<f64>, pace: [u64; 3] }

fn strings(line: &str) -> Vec<String> { line.trim_matches(|c| "[], \n".contains(c)).split(',').map(|x| x.trim().trim_matches('"').to_string()).collect() }
fn write(path: &Path, text: String) { let tmp = path.with_extension("tmp"); if std::fs::write(&tmp, text).and_then(|_| std::fs::rename(&tmp, path)).is_err() { eprintln!("cannot write {}", path.display()); } }
/// the net without the rule that makes him miss
fn best(n: &Net) -> Net { let mut d = n.deep.clone().expect("a net of format 2"); d.rule = Rule::default(); Net::deep(d) }
fn judge(path: &Path) -> Option<Mlp> {
    let text = std::fs::read_to_string(path).ok()?;
    let (head, w) = text.split_once('\n')?;
    let m = Mlp { size: head.split('-').map(|x| x.parse().ok()).collect::<Option<_>>()?, w: w.lines().map(|x| x.parse().ok()).collect::<Option<_>>()? };
    if m.w.len() == Mlp::count(&m.size) { Some(m) } else { None }
}
fn file(folder: &Path, name: &str, end: &str) -> PathBuf { folder.join(format!("{}.{}", name, end)) }

/// `a` against `b`, half duels, half one against three at tables of four -> how far above an even result, in % and in standard errors
fn examine(f: &Field, a: &Net, b: &Net, games: u64, seed: u64) -> (f64, f64) {
    let (mut sum, mut spread) = (0.0, 0.0);
    for seats in [2usize, 4] {
        let n = games / 2;
        let wins = (0..n).filter(|&k| {
            let seed = seed + k / seats as u64;
            let mut g = Table { map: f.at(seed as usize), war: false, kind: "", team: (0..seats as u8).collect(), plays: vec![true; seats], growth: 102, series: 1, levy: 0, seed }.open(f);
            let me = k as usize % seats;
            for s in 0..seats { g.nets[s] = Some(if s == me { a } else { b }); }
            finish(&mut g, 400) == Some(me as u8)
        }).count() as f64 / n as f64;
        let even = 1.0 / seats as f64;
        // both kinds of table on one scale: 50 is even, 100 wins all
        let scale = 0.5 / (1.0 - even);
        sum += (wins - even) * scale / 2.0; spread += even * (1.0 - even) / n as f64 * scale * scale / 4.0;
    }
    (50.0 + 100.0 * sum, sum / spread.sqrt())
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    let (f, out, folder) = (Field::load(&a[0]), PathBuf::from(&a[1]), PathBuf::from(&a[2]));
    std::fs::create_dir_all(&folder).expect("the folder of what is learnt");
    let now = || std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap();
    let mut rng = Rng(now().as_nanos() as u64);
    let mut all: Vec<Player> = a[3..].iter().map(|s| {
        let v: Vec<&str> = s.split('=').collect();
        let net = Net::load(Path::new(v[1])).unwrap_or_else(|e| panic!("{}: {}", v[1], e));
        let size = |n: &Net| n.deep.as_ref().map(|d| (d.attack.size.clone(), d.place.size.clone()));
        // what he has learnt so far, if it still is a net of the same shape
        let start = Net::load(&file(&folder, v[0], "net")).ok().filter(|n| size(n) == size(&net)).unwrap_or_else(|| best(&net));
        let pupil = Pupil::new(start.deep.unwrap(), judge(&file(&folder, v[0], "judge")), &mut rng);
        Player { name: v[0].into(), best: best(&net), net, want: v[2].parse().expect("wins in %"), pupil, games: 0, lessons: 0, marks: vec![], pace: [0; 3] }
    }).collect();
    // === what was counted before ===
    let (mut rows, mut pairs, mut by_map, mut by_side, mut games) = (Count::new(), Count::new(), Count::new(), Count::new(), 0u64);
    let mut part = String::new();
    for line in std::fs::read_to_string(&out).unwrap_or_default().lines() {
        if line.starts_with('"') { part = line[1..].split('"').next().unwrap_or("").into(); }
        if let Some(n) = line.strip_prefix("\"games\":") { games = n.trim_end_matches(',').trim().parse().unwrap_or(0); }
        if !line.starts_with("[\"") { continue; }
        let v = strings(line);
        let num = |i: usize| v.get(i).and_then(|x| x.parse::<u64>().ok()).unwrap_or(0);
        match &part[..] {
            "rows" => { rows.insert((v[0].clone(), v[1].clone(), num(2) as usize), (num(3), num(4))); }
            "pairs" => { pairs.insert((v[0].clone(), v[1].clone(), 0), (num(2), num(3))); }
            "maps" => { by_map.insert((v[0].clone(), v[1].clone(), 0), (num(2), num(3))); }
            "sides" => { by_side.insert((v[0].clone(), v[1].clone(), 0), (num(2), num(3))); }
            "play" => if let Some(p) = all.iter_mut().find(|p| p.name == v[0]) { p.pace = [num(1), num(2), num(3)]; },
            "learn" => if let Some(p) = all.iter_mut().find(|p| p.name == v[0]) { p.games = num(1); p.lessons = num(2); p.marks = v[3..].iter().filter_map(|x| x.parse().ok()).collect(); },
            _ => {}
        }
    }
    let mut saved = now().as_secs();
    let mut turn = rng.below(all.len() as u32) as usize;
    let mut sheet = Batch::default();
    loop {
        // === a game ===
        let t = Table::any(&f, &mut rng);
        let mut seats: Vec<usize> = (0..t.plays.len()).filter(|&s| t.plays[s]).collect(); mixed(&mut rng, &mut seats);
        let mut who: Vec<usize> = (0..all.len()).collect(); mixed(&mut rng, &mut who);
        // the pupil: in a seat or two of a table of three and more; every third duel is his alone against one of the six
        let learns = if t.kind == "duel" { (rng.below(3) == 0) as usize } else { 1 + (seats.len() > 4) as usize };
        let mut player = vec![usize::MAX; t.plays.len()];
        let mut mask = 0u32;
        for (i, &s) in seats.iter().enumerate() { if i < learns { mask |= 1 << s; } else { player[s] = who[i % who.len()]; } }
        let mut pace = Pace::default();
        let won = {
            let now = Net::deep(all[turn].pupil.net.clone());
            let mut g = t.open(&f);
            for &s in &seats { if let Some(p) = all.get(player[s]) { g.nets[s] = Some(&p.net); } }
            let chance = rng.next();
            if mask == 0 { play(&mut g, 1000, &mut pace) } else { lesson(&mut g, &now, &all[turn].pupil.judge, mask, chance, &mut sheet, &mut pace) }
        };
        games += 1;
        // === counted ===
        let map = &f.names[t.map];
        let wins = |s: usize| won.is_some_and(|w| t.team.get(w as usize) == Some(&t.team[s]));
        let add = |c: &mut Count, x: &str, y: &str, n: usize, w: bool| { let c = c.entry((x.into(), y.into(), n)).or_insert((0, 0)); c.0 += 1; c.1 += w as u64; };
        for &s in &seats { if let Some(p) = all.get_mut(player[s]) { for i in 0..3 { p.pace[i] += pace[s][i]; } } }
        for &s in &seats {
            if t.war { add(&mut by_side, map, &format!("s{}", s), 0, wins(s)); continue; }
            let Some(p) = all.get(player[s]) else { continue };
            if t.kind == "duel" && mask > 0 { continue; }
            let side = t.team.iter().filter(|&&x| x == t.team[s]).count();
            add(&mut rows, t.kind, &p.name, side, wins(s));
            if t.team.len() > 2 && side == 1 && !t.kind.contains('v') { add(&mut by_map, map, &p.name, 0, wins(s)); }
        }
        if t.kind == "duel" && mask == 0 { let (x, y) = if player[0] < player[1] { (0, 1) } else { (1, 0) }; add(&mut pairs, &all[player[x]].name, &all[player[y]].name, 0, wins(x)); }
        // === learnt ===
        if sheet.len() >= LESSON {
            let b = std::mem::take(&mut sheet);
            let p = &mut all[turn];
            for _ in 0..2 { p.pupil.learn(&b, 1024, 0.0002, 0.004, false, 1, &mut rng); }
            p.games += b.games; p.lessons += 1;
            Net::deep(p.pupil.net.clone()).save(&file(&folder, &p.name, "net")).ok();
            write(&file(&folder, &p.name, "judge"), p.pupil.judge.size.iter().map(|x| x.to_string()).collect::<Vec<_>>().join("-") + "\n" + &p.pupil.judge.w.iter().map(|x| x.to_string()).collect::<Vec<_>>().join("\n"));
            if p.lessons % EXAM == 0 {
                let net = best(&Net::deep(p.pupil.net.clone()));
                let (mark, sure) = examine(&f, &net, &p.best, GAMES, 600_000_000 + (rng.next() >> 40));
                p.marks.push((mark * 10.0).round() / 10.0);
                if p.marks.len() > KEPT { p.marks.remove(0); }
                println!("{} after {} lessons: {:.1} % against himself on the site ({:+.1} standard errors)", p.name, p.lessons, mark, sure);
                if sure > 3.0 && examine(&f, &net, &p.best, GAMES * 2, 700_000_000 + (rng.next() >> 40)).1 > 3.0 {
                    // the same strength for who plays him: how often he misses is found anew
                    let (mut low, mut high) = (0u32, if p.net.deep.as_ref().unwrap().rule.miss == 0 { 0 } else { 1000u32 });
                    let mut c = net.deep.clone().unwrap();
                    c.rule = p.net.deep.as_ref().unwrap().rule;
                    while high - low > 8 {
                        c.rule.miss = (low + high) / 2;
                        if 100.0 * gentle(&f, &Net::deep(c.clone()), 1600, 800_000_000) < p.want { low = c.rule.miss; } else { high = c.rule.miss; }
                    }
                    c.rule.miss = (low + high) / 2;
                    println!("{} is a candidate: {:.1} %, he misses {} in 1000", p.name, mark, c.rule.miss);
                    Net::deep(c).save(&file(&folder, &p.name, "candidate.net")).ok();
                }
            }
            turn = (turn + 1) % all.len();
        }
        // === told ===
        if now().as_secs() - saved >= 20 || games == 1 {
            saved = now().as_secs();
            let five: Vec<String> = rows.iter().map(|(k, v)| format!("[\"{}\", \"{}\", {}, {}, {}]", k.0, k.1, k.2, v.0, v.1)).collect();
            let four = |c: &Count| c.iter().map(|(k, v)| format!("[\"{}\", \"{}\", {}, {}]", k.0, k.1, v.0, v.1)).collect::<Vec<String>>().join(",\n");
            let learn: Vec<String> = all.iter().map(|p| format!("[\"{}\", {}, {}{}]", p.name, p.games, p.lessons, p.marks.iter().map(|m| format!(", {}", m)).collect::<String>())).collect();
            let how: Vec<String> = all.iter().map(|p| format!("[\"{}\", {}, {}, {}]", p.name, p.pace[0], p.pace[1], p.pace[2])).collect();
            write(&out, format!("{{\n\"t\": {},\n\"games\": {},\n\"rows\": [\n{}\n],\n\"pairs\": [\n{}\n],\n\"maps\": [\n{}\n],\n\"sides\": [\n{}\n],\n\"play\": [\n{}\n],\n\"learn\": [\n{}\n]\n}}\n", saved, games, five.join(",\n"), four(&pairs), four(&by_map), four(&by_side), how.join(",\n"), learn.join(",\n")));
        }
    }
}
