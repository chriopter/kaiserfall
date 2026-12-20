// room.js -- the game's transport to its room: the server keeps the room's one ordered log and relays it; the rules
// run in every client. The game never talks HTTP itself. The contract in full: README.md beside this file.
//
//   createRoom(config) ─▶ POST /api/rooms            the room, the human seats' codes and URLs (kept in this browser)
//   joinRoom(id, code) ─▶ POST /api/rooms/<id>/join  {role, seat, config, seed, snapshot, entries, host}
//        │   then, until leave():
//        ├─ the reader     GET …/log?after=<end-1>&wait=20   (long poll; told to poll: every 2 s; errors: backoff)
//        │                 ─▶ onEntries(entries) in seq order, each exactly once, the own ones too
//        ├─ the heartbeat  POST …/presence every 10 s (a player)  ─▶ onPresence({state, host, present, turn, room})
//        └─ send(entries)  POST …/log {code, base, batch, entries, tell}  one at a time, resent safely (batch numbers);
//                          tell: the answer brings the room's entries from base on, so nothing is asked for after it
//                          a stale base: the missing entries are delivered first, then {ok: false, conflict: true}
//        └─ the server restarted and lost its last seconds: a player hands them back (check(), restore); onReset
//   snapshot(seq, hash, blob), leave()
//
//   One room per page through the functions below; RoomClient is the same thing as an object (the recorder's own
//   room, the tests' two clients in one process).
import { $t, $name, ago } from '../lang/t.js';
const KEY = 'bollwerk.seats';
const sleep = ms => new Promise(r => setTimeout(r, ms));

// === the rooms this browser sits in ===
// Only which rooms and which seat (for "Meine Spiele"): what opens the seat is the browser's cookie for the room.
function readStore() { try { return JSON.parse(localStorage.getItem(KEY) || '{}') || {}; } catch { return {}; } }
/** [{id, seat, name, t}] newest first */
export function myRooms() { return Object.entries(readStore()).map(([id, v]) => ({ id, ...v })).sort((a, b) => b.t - a.t); }
export function remember(id, seat, name) {
  try {
    const all = readStore();
    all[id] = { seat, name, t: Date.now() };
    localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(Object.entries(all).sort((a, b) => b[1].t - a[1].t).slice(0, 30))));
  } catch { /* no storage: the cookie still seats this browser, the room is just not listed */ }
}
export function forget(id) { try { const all = readStore(); delete all[id]; localStorage.setItem(KEY, JSON.stringify(all)); } catch { /* nothing kept */ } }
/** a room's name as the server spells it (goldene-gans-913), '' when the text is none */
export function roomId(text) { const t = String(text || '').toLowerCase(); return /^[a-z]{2,24}-[a-z]{2,24}-\d{3}$/.test(t) ? t : ''; }
/** the address of a room: /goldene-gans-913 (an invitation carries the seat's code once, in the fragment) */
export function roomUrl(id, code) { return '/' + id + (code ? '#p=' + encodeURIComponent(code) : ''); }
/** the room of this page's address (/<name>) and, when it is an invitation, the code from the fragment (#p=…), which is
 *  taken out of the address bar at once. After the first join the browser's seat cookie is enough: code is null then
 *  and joinRoom(id) still seats. */
export function fromUrl() {
  const id = roomId(decodeURIComponent(location.pathname.slice(1)));
  if (!id) return null;
  const m = /(?:^#|&)p=([A-Za-z0-9_-]{8,100})/.exec(location.hash);
  if (m) { try { history.replaceState(null, '', location.pathname + location.search); } catch { /* stays */ } }
  return { id, code: m ? m[1] : null };
}

// === the client ===
export class RoomClient {
  constructor(opt = {}) {
    this.base = opt.base || ''; this.fetch = opt.fetch || ((...a) => fetch(...a));
    this.pollMs = opt.pollMs || 2000; this.beatMs = opt.beatMs || 10000; this.wait = opt.wait === undefined ? 20 : opt.wait;
    this.led = true;                                             // this transport knows rooms the server leads
    this.id = null; this.code = null; this.seat = null; this.role = null; this.room = null; this.end = 0; this.host = null;
    this.active = false; this.cbEntries = []; this.cbPresence = []; this.chain = Promise.resolve(); this.batch = Date.now() * 1000;
    this.boot = null; this.persisted = 0; this.tail = []; this.cbReset = []; this.recovering = null;   // see check()
    this.presenceKey = ''; this.beat = null; this.catching = null; this.viewer = Math.random().toString(36).slice(2, 12).padEnd(8, '0');
  }
  async call(path, body, last = false) {                        // last: goes out even when the page closes
    // X-Bollwerk: the site's mark on its own requests (the server asks for it when a cookie is what authenticates)
    const opt = body === undefined ? { headers: this.code ? { 'X-Bollwerk': '1', 'X-Seat-Code': this.code } : { 'X-Bollwerk': '1' } } : { method: 'POST', headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify(body), keepalive: last };
    const r = await this.fetch(this.base + path, opt);
    let d = null;
    try { d = await r.json(); } catch { /* not JSON */ }
    return { status: r.status, d: d || {} };
  }
  fail(what, r) { const e = new Error(what + ': ' + (r.d.error || r.status)); e.status = r.status; return e; }

  /** config: {kind: 'live' | 'turn', map, mode: 'random' | 'scenario', rules, seed?, name, seats: [{kind, name?, color?, open?}]}
   *  -> {room, codes: [{seat, name, code, url}], you: {seat, code, url}, watch, replay} */
  async create(config) {
    const r = await this.call('/api/rooms', config);
    if (r.status !== 200) throw this.fail('createRoom', r);
    remember(r.d.room.id, r.d.you.seat, r.d.room.seats[r.d.you.seat].name);
    return r.d;
  }
  /** -> {role: 'player' | 'spectator', seat, config (the room's public facts), seed, snapshot, entries, host}; what = {code} | {seat, name} | {} */
  async join(id, what = {}) {
    const r = await this.call('/api/rooms/' + id + '/join', what);
    if (r.status !== 200) throw this.fail('joinRoom', r);
    const d = r.d;
    // the code is kept in memory only; on later visits the seat cookie is what opens the seat
    this.id = d.room.id; this.code = what.code || d.code || null; this.seat = d.seat; this.role = d.role; this.room = d.room; this.host = d.host;
    let entries = d.entries, end = entries.length ? entries[entries.length - 1].seq + 1 : (d.snapshot ? d.snapshot.seq : 0);
    while (end < d.end) {                                        // a long log: the rest, page by page
      const more = await this.call('/api/rooms/' + this.id + '/log?after=' + (end - 1));
      if (more.status !== 200 || !more.d.entries.length) break;
      entries = entries.concat(more.d.entries); end = more.d.entries[more.d.entries.length - 1].seq + 1;
    }
    this.end = end; this.boot = d.boot; this.persisted = d.persisted ?? end;
    this.tail = entries.filter(e => e.seq >= this.persisted);
    if (d.role === 'player') remember(this.id, d.seat, d.room.seats[d.seat].name);
    this.active = true;
    this.presenceKey = this.keyOf(d.room.state, d.host, d.room.seats.filter(s => s.present).map(s => s.seat), d.room.turn);
    this.read();
    if (this.role === 'player' && d.room.state !== 'finished') this.beat = setInterval(() => this.heartbeat(), this.beatMs);
    return { role: d.role, seat: d.seat, config: d.room, seed: d.seed, snapshot: d.snapshot, entries, host: d.host, code: d.code || null, url: d.url || null };
  }
  onEntries(cb) { this.cbEntries.push(cb); }
  onPresence(cb) { this.cbPresence.push(cb); }
  /** cb({end}): the server lost entries this client had and nobody could hand them back: build the state anew (join again) */
  onReset(cb) { this.cbReset.push(cb); }

  /** The server writes a room's log to disk only every 30 s; killed in between, it comes back without the last entries.
   *  So every client keeps what the server has not yet called persisted (`tail`), and when the server's run changes
   *  (`boot`) and its log ends before ours, a player hands the lost tail back (restore: true), in the original order.
   *  -> true when the caller should ask again */
  async check(d) {
    if (d.persisted !== undefined && d.boot === this.boot) {
      this.persisted = d.persisted;
      if (this.tail.length && this.tail[0].seq < d.persisted) this.tail = this.tail.filter(e => e.seq >= d.persisted);
      return false;
    }
    if (d.boot === undefined || d.boot === this.boot) return false;
    if (!this.recovering) this.recovering = this.recover(d).finally(() => { this.recovering = null; });
    await this.recovering;
    return true;
  }
  async recover(d) {
    this.boot = d.boot;
    if (d.end >= this.end) { this.persisted = d.persisted ?? d.end; return; }           // nothing of ours is missing
    const lost = this.tail.filter(e => e.seq >= d.end), whole = lost.length === this.end - d.end;
    if (this.role === 'player' && whole) {
      for (let i = 0; i < lost.length; i += 300) {
        try { await this.call('/api/rooms/' + this.id + '/log', { code: this.code, restore: true, base: d.end, entries: lost.slice(i, i + 300) }); } catch { break; }
      }
    }
    for (let i = 0; i < 16; i++) {                               // ours, or another client's: is the log whole again?
      try { const r = await this.call('/api/rooms/' + this.id); if (r.status === 200 && r.d.end >= this.end) return; } catch { /* again */ }
      await sleep(500);
    }
    let end = d.end;
    try { const r = await this.call('/api/rooms/' + this.id); if (r.status === 200) end = r.d.end; } catch { /* the reader finds out */ }
    this.end = Math.min(this.end, end); this.tail = this.tail.filter(e => e.seq < this.end);
    for (const cb of this.cbReset) { try { cb({ end: this.end }); } catch (e) { console.error(e); } }
  }

  keyOf(state, host, present, turn) { return JSON.stringify([state, host, present, turn ? turn.seat : null]); }
  deliver(entries) {
    const fresh = entries.filter(e => e.seq >= this.end);
    if (!fresh.length || fresh[0].seq !== this.end) return;      // nothing new, or a gap: the reader asks again from `end`
    this.end = fresh[fresh.length - 1].seq + 1;
    this.tail.push(...fresh);
    if (this.tail.length > 8000) this.tail.splice(0, this.tail.length - 8000);
    for (const cb of this.cbEntries) { try { cb(fresh); } catch (e) { console.error(e); } }
  }
  presence(d) {
    const key = this.keyOf(d.state, d.host, d.present, d.turn);
    this.host = d.host;
    if (this.room) { this.room.state = d.state; this.room.host = d.host; this.room.turn = d.turn; this.room.seats.forEach(s => { s.present = d.present.includes(s.seat); }); }
    if (key === this.presenceKey) return;
    this.presenceKey = key;
    const tell = () => { for (const cb of this.cbPresence) { try { cb({ state: d.state, host: d.host, present: d.present, turn: d.turn, room: this.room }); } catch (e) { console.error(e); } } };
    // the names and "last here" times come with the room's facts
    this.call('/api/rooms/' + this.id).then(r => { if (r.status === 200) this.room = r.d; }).catch(() => {}).then(tell);
  }
  /** everything the server has, now (also after a send) */
  catchUp() {
    if (!this.catching) this.catching = (async () => {
      for (let i = 0; i < 50; i++) {
        const r = await this.call('/api/rooms/' + this.id + '/log?after=' + (this.end - 1));
        if (r.status !== 200) break;
        if (await this.check(r.d)) continue;
        this.deliver(r.d.entries); this.presence(r.d); this.ticks(r.d);
        if (this.end >= r.d.end) break;
      }
    })().finally(() => { this.catching = null; });
    return this.catching;
  }
  async read() {
    let wait = this.wait, back = 500;
    while (this.active) {
      try {
        const r = await this.call('/api/rooms/' + this.id + '/log?after=' + (this.end - 1) + (wait ? '&wait=' + wait : '') + (this.role === 'spectator' ? '&v=' + this.viewer : ''));
        if (!this.active) return;
        if (r.status === 404) { this.active = false; return; }
        if (r.status !== 200) throw new Error('status ' + r.status);
        back = 500;
        if (await this.check(r.d)) continue;
        this.deliver(r.d.entries); this.presence(r.d); this.ticks(r.d); this.signals(r.d);
        if (r.d.state === 'finished' && this.end >= r.d.end) { this.stop(); return; }
        if (r.d.poll || !wait) await sleep(r.d.poll || this.pollMs);        // no place among the waiting readers: plain polling
      } catch { await sleep(back); back = Math.min(10000, back * 2); }
    }
  }
  async heartbeat() {
    if (!this.active || this.role !== 'player') return;
    try {
      const r = await this.call('/api/rooms/' + this.id + '/presence', { code: this.code, state: 'here' });
      if (r.status === 200) { this.room = r.d.room; const m = r.d.room; this.presence({ state: m.state, host: m.host, present: m.seats.filter(s => s.present).map(s => s.seat), turn: m.turn }); }
    } catch { /* the next beat */ }
  }
  /** entries: [{kind: 'cmd', seat?, data} | {kind: 'event', data}] -> {ok: true, end} | {ok: false, conflict: true, end} | {ok: false, finished: true}
   *  | {ok: false, refused: true, code, reason}: against the rules, says the server; nothing of it is in the room */
  send(entries) {
    const run = () => this.sendNow(entries);
    this.chain = this.chain.then(run, run);
    return this.chain;
  }
  async sendNow(entries) {
    if (this.role !== 'player') throw new Error('send: not seated in a room');
    let batch = ++this.batch;
    for (let attempt = 0, back = 400; ; attempt++, back = Math.min(8000, back * 2)) {
      let r;
      try { r = await this.call('/api/rooms/' + this.id + '/log', { code: this.code, base: this.end, batch, entries, tell: true }); }
      catch (e) { if (attempt >= 6) throw e; await sleep(back); continue; }
      if (r.status === 200) {
        // never asked before, and yet "done already": this seat has spoken from another page whose clock is ahead. On from its number
        if (r.d.dup && !attempt && r.d.last >= batch && entries.every(e => e.kind === 'chat')) { batch = this.batch = r.d.last + 1; continue; }
        // the answer brings what the room has since `base` (tell); an older server does not, or there is more: asked for
        if (r.d.entries && !await this.check(r.d)) this.deliver(r.d.entries);
        if (!r.d.entries || this.end < r.d.end) await this.catchUp();
        return { ok: true, end: this.end };
      }
      if (r.status === 409) {
        await this.catchUp();
        if (r.d.error === 'refused') return { ok: false, refused: true, code: r.d.code, reason: r.d.reason, end: this.end };
        return r.d.error === 'stale base' ? { ok: false, conflict: true, end: this.end } : { ok: false, finished: true, end: this.end };
      }
      if ((r.status === 429 || r.status >= 500) && attempt < 6) { await sleep(back); continue; }
      throw this.fail('send', r);
    }
  }
  /** a led room (README.md): the player's wishes to the server, once. {batch, n, list} -> the server's answer {status, d}; what
   *  happened is delivered (onEntries) before this resolves. Throws when the server cannot be reached: ask again with the same batch */
  async act(wishes) {
    const r = await this.call('/api/rooms/' + this.id + '/act', { code: this.code || undefined, base: this.end, ...wishes }, true);
    if (r.d.entries) { await this.check(r.d); this.deliver(r.d.entries); }
    return r;
  }
  newBatch() { return ++this.batch; }
  // --- a voice call among the room's players: peer to peer (WebRTC); the server only relays the signalling, in memory
  /** the STUN servers to hand to RTCPeerConnection: {iceServers, turn: false} (no relay: strict NATs may not connect) */
  async iceConfig() { const r = await this.call('/api/ice'); return r.d; }
  async callAction(body) {
    const r = await this.call('/api/rooms/' + this.id + '/call', { code: this.code || undefined, ...body });
    if (r.status !== 200) throw this.fail('call', r);
    this.callPresence(r.d.call);
    return r.d.call;
  }
  /** join the room's call. Ask the player first: a peer-to-peer call shows his IP address to the others in it. */
  callJoin() { this.inCall = true; return this.callAction({ action: 'join' }); }
  callLeave() { this.inCall = false; return this.callAction({ action: 'leave' }); }
  callMute(muted) { return this.callAction({ action: 'mute', muted: !!muted }); }
  /** data: {type: 'offer' | 'answer' | 'candidate' | 'hangup', …} to another seat that is in the call */
  callSignal(toSeat, data) { return this.callAction({ action: 'signal', to: toSeat, data }); }
  /** cb(fromSeat, data) for every signal addressed to this seat (delivered once, through the reader) */
  onCallSignal(cb) { (this.cbSignal = this.cbSignal || []).push(cb); }
  /** cb({in: [seats], muted: [seats]} | null) whenever who is in the call changes */
  onCallPresence(cb) { (this.cbCall = this.cbCall || []).push(cb); }
  callPresence(c) {
    const key = JSON.stringify(c || null);
    if (key === this.callKey) return;
    this.callKey = key;
    for (const cb of this.cbCall || []) { try { cb(c || null); } catch (e) { console.error(e); } }
  }
  signals(d) {
    if (d.call !== undefined) this.callPresence(d.call);
    for (const s of d.signals || []) for (const cb of this.cbSignal || []) { try { cb(s.from, s.data); } catch (e) { console.error(e); } }
  }
  // --- the clock of a live game (server/clock.py)
  /** cb({seat, turn, of, left: ms, runs, idle: [seats]} | null) with every answer that tells of it */
  onClock(cb) { (this.cbClock = this.cbClock || []).push(cb); }
  ticks(d) { if (d.entries && (d.clock || this.ticking)) { this.ticking = !!d.clock; for (const cb of this.cbClock || []) { try { cb(d.clock || null); } catch (e) { console.error(e); } } } }
  /** {ready: the turn this page shows its player now} | {awake: true}: he is there again */
  async here(what) { const r = await this.call('/api/rooms/' + this.id + '/presence', { code: this.code || undefined, state: 'here', ...what }); if (r.status !== 200) throw this.fail('presence', r); }
  /** a break for all: 'ask' | 'yes' | 'no' | 'go' -> {rest} */
  async rest(what) { const r = await this.call('/api/rooms/' + this.id + '/rest', { code: this.code || undefined, do: what }); if (r.status !== 200) throw this.fail('rest', r); return r.d; }
  /** a chat message of this seat (the server cleans it: plain text, at most 300 characters; five at once, then one every two seconds) */
  sendChat(text) { return this.send([{ kind: 'chat', data: { text: String(text) } }]); }
  /** the room's chat so far: [{seq, seat, name, text, t, hidden}] (a hidden one has no text) */
  async chatHistory() {
    const out = [];
    for (let after = -1; ;) {
      const r = await this.call('/api/rooms/' + this.id + '/log?kinds=chat&after=' + after);
      if (r.status !== 200) break;
      for (const e of r.d.entries) out.push({ seq: e.seq, seat: e.seat, name: e.data.name, text: e.data.text, t: e.t, hidden: !!e.data.hidden });
      if (r.d.entries.length < 5000) break;
      after = r.d.entries[r.d.entries.length - 1].seq;
    }
    return out;
  }
  /** the room's creator (or the admin) takes a message away: everyone gets a system entry {type: 'hide', seq} */
  async hideChat(seq) {
    const r = await this.call('/api/rooms/' + this.id + '/chat/hide', { code: this.code || undefined, seq });
    if (r.status !== 200) throw this.fail('hideChat', r);
    return r.d;
  }
  /** the core's state after the entries below seq; blob left out: only compare -> {match: true | false | null, stored} */
  async snapshot(seq, hash, blob) {
    const r = await this.call('/api/rooms/' + this.id + '/snapshot', { code: this.code, seq, hash, blob });
    if (r.status !== 200) throw this.fail('snapshot', r);
    return r.d;
  }
  /** the page goes: what is still to send, and "left", without waiting for an answer */
  beacon(entries, wishes = []) {
    if (this.role !== 'player' || typeof fetch === 'undefined') return;
    // fetch with keepalive (not sendBeacon): it can carry the header the server wants beside the seat cookie
    const post = (path, body) => { try { fetch(this.base + path, { method: 'POST', keepalive: true, headers: { 'Content-Type': 'application/json', 'X-Bollwerk': '1' }, body: JSON.stringify(body) }).catch(() => {}); } catch { /* gone */ } };
    if (entries && entries.length) post('/api/rooms/' + this.id + '/log', { code: this.code, base: this.end, batch: ++this.batch, entries });
    for (const w of wishes) post('/api/rooms/' + this.id + '/act', { code: this.code || undefined, base: this.end, ...w });
    post('/api/rooms/' + this.id + '/presence', { code: this.code, state: 'left' });
  }
  stop() { this.active = false; if (this.beat) clearInterval(this.beat); this.beat = null; }
  async leave() {
    const was = this.active && this.role === 'player';
    this.stop();
    if (was) { try { await this.call('/api/rooms/' + this.id + '/presence', { code: this.code, state: 'left' }); } catch { /* the server notices by itself */ } }
  }
  /** what a banner needs: whose turn, who is awaited, in words */
  status() {
    const m = this.room;
    if (!m) return null;
    const t = m.turn, who = t ? m.seats[t.seat] : null, me = this.seat;
    const away = who && who.kind === 'human' && !who.present && who.seat !== me ? who : null;
    let text = '';
    if (m.state !== 'finished' && away) {
      const name = $name(away.name);
      text = (away.last_seen ? $t`Wartet auf ${name}, zuletzt hier ${ago(away.last_seen)}.` : $t`Wartet auf ${name}, noch nicht hier gewesen.`) + ' '
        + (m.kind === 'turn' ? $t`Das ist eine Partie per Feldpost: ${name} kann jederzeit zurückkommen, du musst nicht warten.` : $t`${name} kann mit dem eigenen Link wieder einsteigen.`);
    }
    return { kind: m.kind, state: m.state, turn: t, turnName: who ? who.name : null, myTurn: !!(t && t.seat === me && this.role === 'player'), waitingFor: away, host: m.host, text };
  }
}
export { ago };

/** what the other seats did in `entries` after seat's last own command: for "seit deinem letzten Zug: …"
 *  -> {from: seq, turns, seats: [{seat, attacks, conquests, placed, moved, out}], replay: '/replay/?s=…&e=…'} */
export function summarize(entries, seat, roomId) {
  let from = entries.length ? entries[0].seq : 0;
  for (const e of entries) if (e.kind === 'cmd' && e.seat === seat) from = e.seq + 1;
  const by = new Map(); let turns = 0;
  const of = p => { if (!by.has(p)) by.set(p, { seat: p, attacks: 0, conquests: 0, placed: 0, moved: 0, out: false }); return by.get(p); };
  for (const e of entries) {
    if (e.seq < from || e.kind !== 'event') continue;
    const d = e.data, k = d.k || d.t;                      // as stored (k, conq) or as the core tells it (t, conquered)
    if (k === 'turn') turns++;
    else if (k === 'attack') { of(d.p).attacks++; if (d.conq || d.conquered) of(d.p).conquests++; }
    else if (k === 'place') of(d.p).placed += d.n;
    else if (k === 'fortify') of(d.p).moved += d.n;
    else if (k === 'elim' || k === 'eliminated') of(d.p).out = true;
  }
  return { from, turns, seats: [...by.values()].filter(s => s.seat !== seat), replay: '/replay/?s=' + roomId + '&e=' + from };
}

// === one room per page ===
const main = new RoomClient();
export const createRoom = config => main.create(config);
/** joinRoom(id, code?): with the code of a human seat a player, without one a spectator */
export async function joinRoom(id, code) {
  // no code: a logged-in account's own seat is entered by its session (the accounts plug-in), else a spectator
  const out = await main.join(id, code ? { code } : { account: true });
  if (typeof window !== 'undefined') window.bollwerkRoom = main;
  return out;
}
/** an open human seat is taken: its code is made now, kept in this browser, and is in the returned url */
export async function claimSeat(id, seat, name) {
  const out = await main.join(id, { seat, name });
  if (typeof window !== 'undefined') window.bollwerkRoom = main;
  return out;
}
export const send = entries => main.send(entries);
export const snapshot = (seq, hash, blob) => main.snapshot(seq, hash, blob);
export const onEntries = cb => main.onEntries(cb);
export const onPresence = cb => main.onPresence(cb);
export const onReset = cb => main.onReset(cb);
export const sendChat = text => main.sendChat(text);
export const chatHistory = () => main.chatHistory();
export const hideChat = seq => main.hideChat(seq);
export const iceConfig = () => main.iceConfig();
export const callJoin = () => main.callJoin();
export const callLeave = () => main.callLeave();
export const callMute = muted => main.callMute(muted);
export const callSignal = (toSeat, data) => main.callSignal(toSeat, data);
export const onCallSignal = cb => main.onCallSignal(cb);
export const onCallPresence = cb => main.onCallPresence(cb);
export const leave = () => main.leave();
export const status = () => main.status();
export const current = () => main;
