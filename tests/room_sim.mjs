// room_sim.mjs -- two players and a spectator in one room, through web/static/site/room.js against a real server
//
//   A (seat 0, the host), B (seat 1), S (a spectator), later C (a spectator who joins late):
//     every client gets every entry once, in the same order; commands at the same moment: one wins, the other is told
//     (conflict) after it has been given what it missed; a snapshot serves the late joiner; A falls silent: B sees the
//     leave and becomes the host; A comes back; the summary "since your last move"; the banner's words
//   Run by tests/run_site_tests.sh (it starts the test server; BASE is its address).
import { RoomClient, summarize } from '../web/static/site/room.js?v=9';

const BASE = process.env.BASE || 'http://127.0.0.1:18480';
let checks = 0;
const ok = (c, what) => { checks++; if (!c) { console.error('FAILED: ' + what); process.exit(1); } };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const until = async (fn, ms, what) => { const t = Date.now(); while (!fn()) { if (Date.now() - t > ms) ok(false, 'in time: ' + what); await sleep(50); } ok(true, what); };
const client = () => new RoomClient({ base: BASE, wait: 5, beatMs: 700, pollMs: 300 });

const A = client(), B = client(), S = client();
const made = await A.create({ kind: 'live', map: 'welt', mode: 'random', rules: 'core-1', name: 'Ada', seats: [{ kind: 'human' }, { kind: 'human', name: 'Bea' }, { kind: 'builtin' }] });
const id = made.room.id, seen = { A: [], B: [], S: [] }, presence = { A: [], B: [] };
ok(/^[a-z]+-[a-z]+-\d{3}$/.test(id) && made.codes.length === 2 && made.you.url === '/' + id + '#p=' + made.you.code && made.url === '/' + id, 'createRoom: the room\'s name is its address; a code per human seat, in the fragment of its invitation');
A.onEntries(e => seen.A.push(...e)); B.onEntries(e => seen.B.push(...e)); S.onEntries(e => seen.S.push(...e));
A.onPresence(p => presence.A.push(p)); B.onPresence(p => presence.B.push(p));
const ja = await A.join(id, { code: made.codes[0].code });
ok(ja.role === 'player' && ja.seat === 0 && ja.host === 0 && ja.seed === made.room.seed && ja.snapshot === null && ja.entries.map(e => e.data.type).join() === 'join,host', 'joinRoom with a code: the seat, the seed, the log so far');
const js = await S.join(id, {});
ok(js.role === 'spectator' && js.seat === null && js.entries.length === 2, 'joinRoom without a code: a spectator');
let threw = null; try { await S.send([{ kind: 'cmd', data: 1 }]); } catch (e) { threw = e; }
ok(threw, 'a spectator cannot send');
const jb = await B.join(id, { code: made.codes[1].code });
ok(jb.seat === 1 && jb.host === 0, 'the second player; the host stays seat 0');
await until(() => seen.A.some(e => e.data.type === 'join' && e.data.seat === 1) && seen.S.some(e => e.data.type === 'join' && e.data.seat === 1), 3000, 'the others see her join through the long poll');

// the game: the host's first event, then commands in turn, the host also for the computer seat
const snap = { k: 'snap', o: Array.from({ length: 42 }, (_, i) => i % 3), a: new Array(42).fill(2), cur: 0, phase: 'attack', turn: 1, alive: [1, 1, 1] };
ok((await A.send([{ kind: 'event', data: snap }])).ok, 'the host records the first snapshot event');
let threwB = null; try { await B.send([{ kind: 'event', data: { k: 'turn', p: 1, turn: 2 } }]); } catch (e) { threwB = e; }
ok(threwB && threwB.status === 403, 'only the host records events');
for (let i = 0; i < 12; i++) {
  const who = i % 3 === 0 ? A : i % 3 === 1 ? B : A, seat = i % 3 === 2 ? 2 : undefined;
  let r = await who.send([{ kind: 'cmd', seat, data: { n: i } }]);
  if (!r.ok && r.conflict) r = await who.send([{ kind: 'cmd', seat, data: { n: i } }]);      // it had not yet read the other's move
  ok(r.ok, 'command ' + i + ' is in');
}
const cmds = x => x.filter(e => e.kind === 'cmd').map(e => e.seat + ':' + e.data.n).join(' ');
await until(() => [seen.A, seen.B, seen.S].every(x => x.filter(e => e.kind === 'cmd').length === 12), 4000, 'all twelve commands reach all three');
ok(cmds(seen.A) === '0:0 1:1 2:2 0:3 1:4 2:5 0:6 1:7 2:8 0:9 1:10 2:11' && cmds(seen.B) === cmds(seen.A) && cmds(seen.S) === cmds(seen.A), 'in the same order for everyone, each with its seat');
for (const [n, x] of Object.entries(seen)) ok(x.every((e, i) => i === 0 || e.seq === x[i - 1].seq + 1), n + ': every entry once, no gap');

// at the same moment
const both = await Promise.all([A.send([{ kind: 'cmd', data: { n: 'a' } }]), B.send([{ kind: 'cmd', data: { n: 'b' } }])]);
const won = both.filter(r => r.ok).length, lost = both.filter(r => r.conflict).length;
ok(won >= 1 && won + lost === 2, 'two commands at once: at least one is in, the other is in or told "conflict"');
if (lost) {
  const loser = both[0].conflict ? A : B, mine = both[0].conflict ? seen.A : seen.B;
  ok(mine.some(e => e.kind === 'cmd' && e.data.n === (both[0].conflict ? 'b' : 'a')), 'the one refused has been given the other\'s command first');
  ok((await loser.send([{ kind: 'cmd', data: { n: 'again' } }])).ok, 'and decides anew: accepted');
}
await until(() => seen.S.filter(e => e.kind === 'cmd').length === 13 + lost, 3000, 'the spectator has them all');

// a snapshot serves a late joiner
const at = A.end;
ok((await A.snapshot(at, 'hash-1', JSON.stringify({ state: 'at ' + at }))).stored && (await B.snapshot(at, 'hash-1')).match === true && (await B.snapshot(at, 'hash-X')).match === false, 'snapshot: stored, agreed, and a diverged client is told');
await A.send([{ kind: 'cmd', data: { n: 'late' } }]);
const C = client(), jc = await C.join(id, {});
ok(jc.snapshot.seq === at && jc.snapshot.hash === 'hash-1' && jc.entries.length === 1 && jc.entries[0].data.n === 'late' && C.end === A.end, 'a late joiner: the snapshot and only the log after it');
C.stop();

// the server is killed between two of its writes (the tests' switch does to its state what a kill does): the log on
// the server is shorter than what the clients hold; a player hands the lost entries back, nobody notices more
{
  const before = A.end, room0 = await (await fetch(BASE + '/api/rooms/' + id)).json();
  ok(room0.end === before, 'before: the server\'s log ends where the clients\' does (' + before + ')');
  let resets = 0; S.onReset(() => resets++); A.onReset(() => resets++); B.onReset(() => resets++);
  const crash = await (await fetch(BASE + '/api/test/crash', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{}' })).json();
  const lost = (await (await fetch(BASE + '/api/rooms/' + id)).json()).end;
  ok(crash.boot && lost < before, 'after the kill the server\'s log is shorter: ' + lost + ' of ' + before);
  let end = lost;
  for (let i = 0; i < 60 && end < before; i++) { await sleep(250); end = (await (await fetch(BASE + '/api/rooms/' + id)).json()).end; }
  ok(end >= before, 'a seated client handed the lost entries back: the log is whole again (' + end + ')');
  const again = (await (await fetch(BASE + '/api/rooms/' + id + '/log?after=-1')).json()).entries.filter(e => e.kind === 'cmd').map(e => e.seat + ':' + e.data.n).join(' ');
  ok(again === cmds(seen.S), 'the same commands in the same order as everyone saw them');
  ok((await A.send([{ kind: 'cmd', data: { n: 'after' } }])).ok && resets === 0, 'play goes on; nobody had to start over');
  await until(() => seen.B.some(e => e.data && e.data.n === 'after') && seen.S.some(e => e.data && e.data.n === 'after'), 4000, 'and everyone gets the next command');
}

// A falls silent (no heartbeat, no leave): B sees it and becomes the host
A.stop();
await until(() => presence.B.some(p => p.host === 1), 9000, 'B is told: the host is seat 1 now');
ok(seen.B.some(e => e.kind === 'system' && e.data.type === 'leave' && e.data.seat === 0 && e.data.reason === 'timeout') && B.host === 1, 'the leave (timeout) is in the log');
const st = B.status();
ok(st.host === 1 && B.room.seats[0].present === false, 'B\'s picture of the room: Ada is away');
ok((await B.send([{ kind: 'event', data: { k: 'turn', p: 0, turn: 2 } }, { kind: 'cmd', seat: 2, data: { n: 'ai' } }])).ok, 'B records and plays the computer seat now');
await until(() => B.status().waitingFor && B.status().waitingFor.seat === 0, 3000, 'it is the absent Ada\'s turn: the banner');
ok(/^Wartet auf Ada, zuletzt hier .*Ada kann mit seinem Link wieder einsteigen\.$/.test(B.status().text), 'the banner\'s words: ' + B.status().text);

// A comes back
const A2 = client(), back = [];
A2.onEntries(e => back.push(...e));
const ja2 = await A2.join(id, { code: made.codes[0].code });
ok(ja2.seat === 0 && ja2.host === 0 && ja2.snapshot === null && ja2.entries.some(e => e.data.n === 'ai') && ja2.entries.filter(e => e.kind === 'cmd').length >= 15,
  'Ada rejoins with her code: the host role back, and the whole log (the snapshot went with the kill: only the log is handed back, the next snapshot replaces it)');
await until(() => B.host === 0 && B.status().waitingFor === null, 4000, 'B sees her back');
const sum = summarize(ja2.entries, 0, id);
ok(sum.seats.length === 1 && sum.seats[0].seat === 0 === false || sum.replay.startsWith('/replay/?s=' + id + '&e='), 'summarize: what happened since her last move, with the replay link');
ok((await A2.send([{ kind: 'event', data: { k: 'over', winner: 0 } }])).ok, 'the game ends');
await until(() => B.room.state === 'finished', 4000, 'everyone sees the end');
const fin = await B.send([{ kind: 'cmd', data: 1 }]);
ok(!fin.ok && fin.finished, 'send after the end: {finished}');
await Promise.all([A2.leave(), B.leave(), S.leave()]);
console.log('room_sim: all', checks, 'checks passed (room ' + id + ', ' + seen.S.length + ' entries seen by the spectator)');
process.exit(0);
