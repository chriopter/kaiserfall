//! bollwerk-train: a net of format 2 from nothing, once and fast (afterwards the cup teaches on for ever: src/bin/cup.rs).
//!
//!   bollwerk-train clone <maps> <out.net> <minutes> <threads> <attack layers 64-32> <place layers 32-16> <teacher>
//!       the teacher's games are watched and his choices learnt. teacher: a net file, or council:<games>:<places>:<net>,<net>…
//!   bollwerk-train play  <maps> <out.net> <minutes> <threads> <net to go on from> [rival net …]
//!       plays itself, its own past and the rivals, at tables of every kind (src/learn.rs)
//!   bollwerk-train watch <maps> <file> <minutes> <threads> council:<games>:<places>:<net>,<net>…
//!       where he who thinks ahead puts his armies, at tables of four and six: appended to <file>, for `places`
//!   bollwerk-train places <maps> <out.net> <passes> <threads> <net to go on from> <file>
//!       its place net learns those choices; a tenth of them is kept aside to see how often it agrees
//!   bollwerk-train foresee <maps> <file> <minutes> <threads> <strong net, .judge beside it> [player net …]
//!       the teacher that thinks ahead (core/src/foresee.rs): positions from games of all of them at every kind of table, and what each of
//!       the best options is worth, appended to <file>. TRIES=16 ROUNDS=2 MOST=5
//!   bollwerk-train prove <maps> - <minutes> <threads> <strong net>
//!       does he know better? He plays it himself, every choice thought through, against the same net without: duels, or SEATS=4
//!   bollwerk-train heed <maps> <out.net> <passes> <threads> <net to go on from> <file>
//!       learns the whole valuation; a tenth is kept aside. HEAT=0.03. And `play` with LESSONS=<file> mixes it in: LESSON=0.2 of its steps
//!   WIDE=1 (heed, play): the net begins to hear what is new to see
//!   <out.net> every five minutes, with <out>.judge beside it. RATE=0.0005 SPREAD=0.01
use bollwerk_core::council::Council;
use bollwerk_core::learn::{finish, lesson, mixed, Batch, Field, Pupil, Table};
use bollwerk_core::foresee::{self, Lesson, Teacher};
use bollwerk_core::mind::{Notes, PLACE, SEE_PLACE};
use bollwerk_core::net::{Mlp, Net};
use bollwerk_core::Rng;
use std::path::Path;
use std::sync::atomic::Ordering::Relaxed;
use std::time::Instant;

fn var(name: &str, or: f32) -> f32 { std::env::var(name).ok().and_then(|v| v.parse().ok()).unwrap_or(or) }
fn judge_of(path: &Path) -> Option<Mlp> {
    let text = std::fs::read_to_string(path.with_extension("judge")).ok()?;
    let (head, w) = text.split_once('\n')?;
    Some(Mlp { size: head.split('-').map(|x| x.parse().unwrap()).collect(), w: w.lines().map(|x| x.parse().unwrap()).collect() })
}
fn save(path: &Path, p: &Pupil) {
    Net::deep(p.net.clone()).save(path).expect("the net is written");
    let head = p.judge.size.iter().map(|x| x.to_string()).collect::<Vec<_>>().join("-");
    std::fs::write(path.with_extension("judge"), head + "\n" + &p.judge.w.iter().map(|x| x.to_string()).collect::<Vec<_>>().join("\n")).expect("the judge is written");
}

/// the pupil at its best against one rival: duels and tables of four with three of them, over every map -> wins in %
fn test(f: &Field, net: &Net, rival: Option<&Net>, games: u64, seats: usize, threads: usize) -> f64 {
    let wins: u64 = std::thread::scope(|s| (0..threads as u64).map(|t| s.spawn(move || (t..games).step_by(threads).filter(|&k| {
        let mut g = Table { map: f.at((k / seats as u64) as usize), war: false, kind: "", team: (0..seats as u8).collect(), plays: vec![true; seats], growth: 102, series: 1, levy: 0, seed: 70_000_000 + k / seats as u64 }.open(f);
        let me = k as usize % seats;
        for s in 0..seats { g.nets[s] = if s == me { Some(net) } else { rival }; }
        finish(&mut g, 400) == Some(me as u8)
    }).count() as u64)).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).sum());
    100.0 * wins as f64 / games as f64
}

/// what was found: how much chance is in it, and how much better the best option is than the strong net's own. One half of the tries
/// chooses, the other says what that is worth, so luck does not count
fn gist(all: &[Lesson]) -> String {
    let of = |kind: u8| {
        let v: Vec<&Lesson> = all.iter().filter(|l| l.kind == kind).collect();
        let n = v.len().max(1) as f32;
        let gain: f32 = v.iter().map(|l| (0..2).map(|h| l.worth[l.best(h)][1 - h] - l.worth[l.own()][1 - h]).sum::<f32>() / 2.0).sum::<f32>() / n;
        let other = v.iter().filter(|l| l.best(0) == l.best(1) && l.best(0) != l.own()).count() as f32 / n;
        format!("{} ({:+.4} for the better choice, both halves want another one in {:.0} %)", v.len(), gain, 100.0 * other)
    };
    format!("{} decisions; places {}; attacks {}; chance {:.4}", all.len(), of(PLACE), of(bollwerk_core::mind::ATTACK), foresee::noise(all).sqrt())
}
/// a collection as today's eyes see it; TEACHER: the strong net that played it
fn again(f: &Field, file: &str) -> Vec<Lesson> {
    let net = Net::load(Path::new(&std::env::var("TEACHER").expect("TEACHER=<the strong net>"))).expect("the teacher's net");
    let mut all = Lesson::load(file);
    let n = all.len();
    all.retain_mut(|l| { let ok = l.see(&f.maps, &net); l.game = vec![]; ok });
    println!("{} of {} decisions seen again", all.len(), n);
    all
}
/// what a net's choices are worth on average, against the strong net's own, where both were tried
fn worth(p: &Pupil, all: &[Lesson]) -> f32 {
    let (mut sum, mut n) = (0.0, 0.0);
    for l in all {
        let net = if l.kind == PLACE { &p.net.place } else { &p.net.attack };
        let mut y: Vec<f32> = l.x.chunks_exact(l.sees).map(|x| net.run(&x[..net.size[0]])).collect();
        if l.kind != PLACE { y.push(0.0); }
        let pick = (0..y.len()).fold(0, |b, i| if y[i] > y[b] { i } else { b });
        let v = |o: usize| (l.worth[o][0] + l.worth[o][1]) / 2.0;
        if !v(pick).is_nan() { sum += v(pick) - v(l.own()); n += 1.0; }
    }
    sum / f32::max(n, 1.0)
}

fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    if a.len() < 6 { eprintln!("see the head of src/bin/train.rs"); std::process::exit(2); }
    let (field, out, minutes, threads) = (Field::load(&a[1]), Path::new(&a[2]), a[3].parse::<f64>().unwrap(), a[4].parse::<usize>().unwrap());
    let begin = Instant::now();
    let spent = || begin.elapsed().as_secs_f64() / 60.0;
    let mut rng = Rng(std::time::SystemTime::now().duration_since(std::time::UNIX_EPOCH).unwrap().as_nanos() as u64);
    // the tables come from the walk through everything there is to choose (learn.rs), each run from another place on
    let next = &std::sync::atomic::AtomicU64::new((rng.next() >> 33) * 2);
    let first = next.load(Relaxed);
    let duels = (var("DUELS", 0.0) * 1000.0) as u32;
    let mut saved = Instant::now();
    if a[0] == "watch" {
        let v: Vec<&str> = a[5].strip_prefix("council:").expect("council:…").split(':').collect();
        let nets: Vec<Net> = v[2].split(',').map(|p| Net::load(Path::new(p)).expect(p)).collect();
        let council = Council { nets: nets.iter().collect(), games: v[0].parse().unwrap(), places: v[1].parse().unwrap() };
        let file = std::sync::Mutex::new(std::fs::OpenOptions::new().create(true).append(true).open(out).expect("the file"));
        let judge = Mlp::random(&[bollwerk_core::mind::SEE_STATE, 1], &mut rng);
        let seeds: Vec<u64> = (0..threads).map(|_| rng.next()).collect();
        let seen = std::sync::atomic::AtomicUsize::new(0);
        std::thread::scope(|s| for seed in seeds { let (field, council, file, judge, seen, spent) = (&field, &council, &file, &judge, &seen, &spent); s.spawn(move || {
            let mut rng = Rng(seed);
            while spent() < minutes {
                let kind = 2 + rng.below(2) as usize;
                let t = Table::deal(field, kind, &mut rng);
                let mut g = t.open(field);
                for s in 0..t.team.len() { g.council[s] = Some(council); }
                g.notes = Some(Box::new(Notes { seats: !0, judge: true, ..Notes::default() }));
                finish(&mut g, 60);
                let mut b = Batch::default(); b.add(*g.notes.take().unwrap(), judge, |_| false);
                let mut bytes = vec![]; let mut k = 0;
                for d in b.notes.list.iter().filter(|d| d.kind == PLACE && d.n > 1) {
                    bytes.extend((d.n as u32).to_le_bytes()); bytes.extend((d.pick as u32).to_le_bytes()); k += 1;
                    for x in &b.notes.x[d.at..d.at + d.n * d.sees] { bytes.extend(x.to_le_bytes()); }
                }
                use std::io::Write; file.lock().unwrap().write_all(&bytes).expect("written");
                let n = seen.fetch_add(k, Relaxed) + k;
                if n / 500 != (n - k) / 500 { println!("{:.1} min  {} choices", spent(), n); }
            }
        }); });
        return;
    }
    if a[0] == "foresee" {
        let nets: Vec<Net> = a[5..].iter().map(|p| Net::load(Path::new(p)).expect(p)).collect();
        let judge = judge_of(Path::new(&a[5])).expect("the judge");
        let teacher = Teacher { net: &nets[0], judge: &judge, tries: var("TRIES", 16.0) as u64, rounds: var("ROUNDS", 2.0) as u32, most: var("MOST", 5.0) as usize };
        let file = std::sync::Mutex::new((std::fs::OpenOptions::new().create(true).append(true).open(out).expect("the file"), Vec::<Lesson>::new(), Instant::now()));
        let seeds: Vec<u64> = (0..threads).map(|_| rng.next()).collect();
        std::thread::scope(|s| for seed in seeds { let (field, nets, teacher, file, spent) = (&field, &nets, &teacher, &file, &spent); s.spawn(move || {
            let mut rng = Rng(seed);
            while spent() < minutes {
                let t = Table::walk(field, next.fetch_add(1, Relaxed), &mut rng);
                let mut g = t.open(field);
                // half of the tables the strong one among itself, else anybody
                let alone = rng.below(2) == 0;
                for s in 0..t.plays.len() { if t.plays[s] { g.nets[s] = Some(&nets[if alone { 0 } else { rng.below(nets.len() as u32) as usize }]); } }
                // every eighth turn is thought through: neighbours would tell the same
                while g.winner == bollwerk_core::NONE && g.played() < 60 && spent() < minutes {
                    if rng.below(8) == 0 {
                        let (mut l, mut bytes) = (vec![], vec![]);
                        teacher.look(&g, &mut rng, &mut l);
                        for l in &mut l { l.write(&mut bytes); l.x = vec![]; l.game = vec![]; }        // the figures alone are kept in memory
                        use std::io::Write;
                        let mut f = file.lock().unwrap();
                        f.0.write_all(&bytes).expect("written"); f.1.extend(l);
                        if f.2.elapsed().as_secs() >= 300 { f.2 = Instant::now(); println!("{:.1} min  {}", spent(), gist(&f.1)); }
                    }
                    g.step();
                }
            }
        }); });
        let f = file.into_inner().unwrap();
        println!("{:.1} min  {}", spent(), gist(&f.1));
        return;
    }
    if a[0] == "prove" {
        let net = Net::load(Path::new(&a[5])).expect(&a[5]);
        let judge = judge_of(Path::new(&a[5])).expect("the judge");
        let teacher = Teacher { net: &net, judge: &judge, tries: var("TRIES", 16.0) as u64, rounds: var("ROUNDS", 3.0) as u32, most: var("MOST", 5.0) as usize };
        let seats = var("SEATS", 2.0) as usize;
        let (mut won, mut n) = (0u64, 0u64);
        while spent() < minutes {
            let mut g = Table { map: field.at((n / seats as u64) as usize), war: false, kind: "", team: (0..seats as u8).collect(), plays: vec![true; seats], growth: 102, series: 1, levy: 0, seed: 80_000_000 + n / seats as u64 }.open(&field);
            let me = n as usize % seats;
            for s in 0..seats { g.nets[s] = Some(&net); }
            while g.winner == bollwerk_core::NONE && g.played() < 100 { if g.cur == me { teacher.play(&mut g, &mut rng); } else { g.step(); } }
            n += 1; won += (g.winner as usize == me) as u64;
            if n % 20 == 0 { println!("{:.1} min  {} of {} at tables of {}: {:.1} ± {:.1} %", spent(), won, n, seats, 100.0 * won as f64 / n as f64, 100.0 / (n as f64).sqrt()); }
        }
        return;
    }
    if a[0] == "heed" {
        let all = again(&field, &a[6]);
        println!("{}", gist(&all));
        let (heat, noise) = (var("HEAT", 0.03), foresee::noise(&all));
        let (test, train): (Vec<(usize, Lesson)>, Vec<_>) = all.into_iter().enumerate().partition(|(i, _)| i / 50 % 10 == 9);        // neighbours together
        let bare = |v: Vec<(usize, Lesson)>| v.into_iter().map(|x| x.1).collect::<Vec<_>>();
        let (test, train) = (bare(test), bare(train));
        let (b, aside) = (foresee::batch(train, heat, noise), foresee::batch(test.clone(), heat, noise));
        let mut pupil = Pupil::new(Net::load(Path::new(&a[5])).expect(&a[5]).deep.unwrap(), judge_of(Path::new(&a[5])), &mut rng);
        if let Ok(v) = std::env::var("FRESH") {                     // from nothing: FRESH=128-64/96-48
            let l: Vec<Vec<usize>> = v.split('/').map(|t| t.split('-').map(|x| x.parse().unwrap()).collect()).collect();
            let judge = pupil.judge.clone(); pupil = Pupil::fresh(&l[0], &l[1], &mut rng); pupil.judge = judge;
        }
        if std::env::var_os("WIDE").is_some() { pupil.widen(); }
        let off = |p: &Pupil, b: &Batch| p.clone().learn(b, 1 << 20, 0.0, 0.0, true, 1, &mut Rng(1)).judge;
        println!("off by {:.4}, {:.4} aside; worth against the strong net's own: {:+.4}", off(&pupil, &b), off(&pupil, &aside), worth(&pupil, &test));
        let passes = minutes as u32; let mut best = (off(&pupil, &aside), pupil.clone());
        for i in 1..=passes {
            pupil.learn(&b, 256, var("RATE", 0.0003) * (1.0 - 0.8 * i as f32 / passes as f32), 0.0, true, threads, &mut rng);
            let now = off(&pupil, &aside);
            if now < best.0 { best = (now, pupil.clone()); }
            if i % 5 == 0 || i == 1 { println!("pass {}: off by {:.4}, {:.4} aside; worth {:+.4}", i, off(&pupil, &b), now, worth(&pupil, &test)); }
        }
        save(out, &best.1); println!("the best: off by {:.4} aside, worth {:+.4}", best.0, worth(&best.1, &test));
        return;
    }
    if a[0] == "places" {
        let bytes = std::fs::read(&a[6]).expect(&a[6]);
        let (mut train, mut test, mut at, mut k) = (Batch::default(), Batch::default(), 0, 0);
        let word = |at: usize| u32::from_le_bytes(bytes[at..at + 4].try_into().unwrap());
        while at + 8 <= bytes.len() {
            let (n, pick) = (word(at) as usize, word(at + 4) as i32); at += 8;
            if at + 4 * n * SEE_PLACE > bytes.len() { break; }
            let b = if k % 10 == 9 { &mut test } else { &mut train }; k += 1;
            b.notes.list.push(bollwerk_core::mind::Thought { seat: 0, kind: PLACE, sees: SEE_PLACE, at: b.notes.x.len(), first: 0, n, pick, best: pick, logp: 0.0, turn: 0, mark: 0 });
            for i in 0..n * SEE_PLACE { b.notes.x.push(f32::from_bits(word(at + 4 * i))); } at += 4 * n * SEE_PLACE;
            b.notes.state.extend([0.0; bollwerk_core::mind::SEE_STATE]); b.gain.push(0.0); b.end.push(0.5);
        }
        let mut pupil = Pupil::new(Net::load(Path::new(&a[5])).expect(&a[5]).deep.unwrap(), judge_of(Path::new(&a[5])), &mut rng);
        let judge = pupil.judge.clone();
        let agree = |p: &Pupil, b: &Batch| b.notes.list.iter().filter(|d| { let y: Vec<f32> = (0..d.n).map(|o| p.net.place.run(&b.notes.x[d.at + o * SEE_PLACE..][..p.net.place.size[0]])).collect(); (0..d.n).all(|o| y[o] <= y[d.pick as usize]) }).count() as f32 / b.len().max(1) as f32;
        println!("{} choices, {} kept aside; agrees before: {:.3}, {:.3}", train.len(), test.len(), agree(&pupil, &train), agree(&pupil, &test));
        let passes = minutes as u32; let mut best = (agree(&pupil, &test), pupil.clone());
        for i in 1..=passes {
            let told = pupil.learn(&train, 256, var("RATE", 0.0006) * (1.0 - 0.8 * i as f32 / passes as f32), 0.0, true, threads, &mut rng);
            let now = agree(&pupil, &test);
            if now > best.0 { best = (now, pupil.clone()); }
            if i % 5 == 0 { println!("pass {}: {:.3} of the ones learnt, {:.3} of the others, entropy {:.2}", i, told.same, now, told.entropy); }
        }
        let mut p = best.1; p.judge = judge;                       // the judge has seen nothing here
        save(out, &p); println!("the best: {:.3}", best.0);
        return;
    }
    if a[0] == "clone" {
        let layers = |t: &str| t.split('-').map(|x| x.parse().unwrap()).collect::<Vec<usize>>();
        let mut pupil = match Net::load(out) { Ok(n) => Pupil::new(n.deep.unwrap(), judge_of(out), &mut rng), Err(_) => Pupil::fresh(&layers(&a[5]), &layers(&a[6]), &mut rng) };
        let nets: Vec<Net> = a[7].rsplit(':').next().unwrap().split(',').map(|p| Net::load(Path::new(p)).expect(p)).collect();
        let council = a[7].strip_prefix("council:").map(|c| { let v: Vec<u64> = c.split(':').take(2).map(|x| x.parse().unwrap()).collect(); Council { nets: nets.iter().collect(), games: v[0], places: v[1] as usize } });
        let (mut pool, mut round) = (Batch::default(), 0);
        while spent() < minutes {
            let seeds: Vec<u64> = (0..threads).map(|_| rng.next()).collect();
            let judge = &pupil.judge;
            let parts: Vec<Batch> = std::thread::scope(|s| seeds.iter().map(|&seed| { let (field, nets, council) = (&field, &nets, &council); s.spawn(move || {
                let (mut rng, mut b, at) = (Rng(seed), Batch::default(), Instant::now());
                while at.elapsed().as_secs() < 20 && b.len() < 60_000 / threads {
                    let t = Table::any(field, &mut rng);
                    let mut g = t.open(field);
                    // the teacher in one or two seats, his own advisers around him
                    let mut seats: Vec<usize> = (0..t.plays.len()).filter(|&s| t.plays[s]).collect(); mixed(&mut rng, &mut seats);
                    let mut watched = 0;
                    for (i, &s) in seats.iter().enumerate() {
                        let teacher = council.is_none() || i < 2;
                        if teacher { watched |= 1 << s; }
                        match council { Some(c) if teacher => g.council[s] = Some(c), _ => g.nets[s] = Some(&nets[rng.below(nets.len() as u32) as usize]) }
                    }
                    g.notes = Some(Box::new(Notes { seats: watched, judge: true, ..Notes::default() }));
                    let won = finish(&mut g, 80);
                    let (notes, team) = (*g.notes.take().unwrap(), g.team.clone());
                    b.add(notes, judge, |s| won.is_some_and(|w| team.get(s as usize) == Some(&team[w as usize])));
                }
                b
            }) }).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
            for p in parts { pool.join(p); }
            let mut told = Default::default();
            for _ in 0..4 { told = pupil.learn(&pool, 512, var("RATE", 0.001), 0.0, true, threads, &mut rng); }
            round += 1;
            println!("{:.1} min  {} decisions of {} games  {:?}", spent(), pool.len(), pool.games, told);
            if pool.len() > 60_000 { pool = Batch::default(); }
            save(out, &pupil);
            if round % 12 == 0 { let n = Net::deep(pupil.net.clone()); println!("   against the first adviser: duels {:.1} %, one against three {:.1} %", test(&field, &n, Some(&nets[0]), 560, 2, threads), test(&field, &n, Some(&nets[0]), 560, 4, threads)); }
        }
        return;
    }
    let start = Net::load(Path::new(&a[5])).expect(&a[5]);
    let mut pupil = Pupil::new(start.deep.expect("a net of format 2"), judge_of(Path::new(&a[5])), &mut rng);
    if std::env::var_os("WIDE").is_some() { pupil.widen(); }
    // a council among the rivals (council:<games>:<places>:<net>,…) sits at one table in COUNCIL: it thinks a hundred times as long
    let thinks = a[6..].iter().find_map(|x| x.strip_prefix("council:")).map(|c| { let v: Vec<&str> = c.split(':').collect(); (v[0].parse::<u64>().unwrap(), v[1].parse::<usize>().unwrap(), v[2].split(',').map(|p| Net::load(Path::new(p)).expect(p)).collect::<Vec<Net>>()) });
    let council = thinks.as_ref().map(|t| Council { games: t.0, places: t.1, nets: t.2.iter().collect() });
    let every = var("COUNCIL", 40.0) as u32;
    let rivals: Vec<Net> = a[6..].iter().filter(|x| !x.starts_with("council:")).map(|p| Net::load(Path::new(p)).expect(p)).collect();
    let mut past: Vec<Net> = vec![Net::deep(pupil.net.clone())];
    let (mut games, mut seen, mut round) = (0u64, 0u64, 0u64);
    let want = var("BATCH", 60_000.0) as usize;
    let lessons = std::env::var("LESSONS").ok().map(|p| { let l = again(&field, &p); let n = foresee::noise(&l); println!("{}", gist(&l)); foresee::batch(l, var("HEAT", 0.03), n) });
    while spent() < minutes && !out.with_extension("stop").exists() {
        let now = Net::deep(pupil.net.clone());
        let seeds: Vec<u64> = (0..threads).map(|_| rng.next()).collect();
        let judge = &pupil.judge;
        let mut b = Batch::default();
        let all = std::sync::atomic::AtomicUsize::new(0);                       // nobody waits for the one whose table thinks long
        let parts: Vec<Batch> = std::thread::scope(|s| seeds.iter().map(|&seed| { let (field, now, past, rivals, council, all) = (&field, &now, &past, &rivals, council.as_ref(), &all); s.spawn(move || {
            let (mut rng, mut b) = (Rng(seed), Batch::default());
            while all.load(Relaxed) < want {
                let had = b.len();
                // DUELS: so many of the tables are duels on top of the walk's
                let t = if rng.below(1000) < duels { Table::deal(field, 0, &mut rng) } else { Table::walk(field, next.fetch_add(1, Relaxed), &mut rng) };
                let mut g = t.open(field);
                let mut seats: Vec<usize> = (0..t.plays.len()).filter(|&s| t.plays[s]).collect(); mixed(&mut rng, &mut seats);
                if council.is_some() && rng.below(every) == 0 { let s = seats.pop().unwrap(); g.council[s] = council; }
                // two games in five among itself, else some seats are others'
                let mine = if seats.len() < 2 || rng.below(5) < 2 { seats.len() } else { 1 + rng.below(seats.len() as u32 - 1) as usize };
                let mut learns = 0;
                for (i, &s) in seats.iter().enumerate() {
                    if i < mine { learns |= 1 << s; continue; }
                    let k = rng.below(rivals.len() as u32 + 4) as usize;
                    g.nets[s] = if k < rivals.len() { Some(&rivals[k]) } else if k == rivals.len() { None } else { Some(&past[rng.below(past.len() as u32) as usize]) };
                }
                lesson(&mut g, now, judge, learns, rng.next(), &mut b, &mut Default::default());
                all.fetch_add(b.len() - had, Relaxed);
            }
            b
        }) }).collect::<Vec<_>>().into_iter().map(|h| h.join().unwrap()).collect());
        for p in parts { b.join(p); }
        games += b.games; seen += b.len() as u64;
        // smaller steps towards the end
        let rate = var("RATE", 0.0006) * (1.0 - 0.8 * (spent() / minutes) as f32).max(0.1);
        let mut told = Default::default();
        for _ in 0..3 { told = pupil.learn(&b, 2048, rate, var("SPREAD", 0.01) * (1.0 - 0.7 * (spent() / minutes) as f32), false, threads, &mut rng); }
        // a small part from the teacher, with the same small steps
        if let Some(l) = &lessons { pupil.part(l, 512, (var("LESSON", 0.2) * (3 * b.len() / 2048) as f32).ceil() as usize, rate, threads, &mut rng); }
        round += 1;
        if round % 25 == 0 { past.push(Net::deep(pupil.net.clone())); if past.len() > 12 { past.remove(1); } }
        if saved.elapsed().as_secs() >= 300 || spent() >= minutes {
            saved = Instant::now();
            save(out, &pupil);
            let n = Net::deep(pupil.net.clone());
            let four: Vec<String> = rivals.iter().take(2).chain([&past[0]]).map(|r| format!("{:.1}/{:.1}", test(&field, &n, Some(r), 560, 2, threads), test(&field, &n, Some(r), 1120, 4, threads))).collect();
            let (done, all) = (next.load(Relaxed) - first, Table::combinations(&field));
            println!("every table with teams {:.2} times, everybody for himself {:.2} times", done as f64 / 2.0 / all[0] as f64, done as f64 / 2.0 / all[1] as f64);
            println!("{:.1} min  round {}  {} games  {:.1}M decisions  judge {:.3} entropy {:.3}  duel / one against three: first rivals {}, {}, the start {}", spent(), round, games, seen as f64 / 1e6, told.judge, told.entropy, four[0], four[1], four[2]);
        }
    }
}
