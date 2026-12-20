// A room without a server, for the tests: the transport's contract (web/static/site/room.js RoomClient) kept in memory. One Hub is the "server": rooms with their ordered logs; a MemClient is one page's
// connection to it.
//
//   hub.client() ─▶ create(config) ─▶ join(id, {code}) ─▶ send(entries) ─▶ every client of the room: onEntries
//                                                           (a stale base: {ok: false, conflict: true} after the
//                                                           missing entries were delivered)
//   snapshot(seq, hash, blob), onPresence({state, host, present, turn, room}), leave()
//
// hub.down = true: the server is away (create / join / send throw). hub.delay: ms before a delivery.
const LETTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const tick = (ms) => new Promise(r => setTimeout(r, ms));

export class Hub {
  constructor() { this.rooms = new Map(); this.down = false; this.delay = 0; this.n = 0; }
  client() { return new MemClient(this); }
  id() { let s = ''; let x = ++this.n * 7919 + 12345; for (let i = 0; i < 6; i++) { s += LETTERS[x % LETTERS.length]; x = Math.floor(x / LETTERS.length) + 31 * (i + 1); } return s; }
  facts(room) {
    return { id: room.id, kind: room.config.kind, map: room.config.map, mode: room.config.mode, rules: room.config.rules, build: room.config.build, seed: room.config.seed, name: room.config.name, state: room.state, started: room.config.started,
      host: this.host(room), turn: room.turn, seats: room.config.seats.map((x, i) => ({ ...x, seat: i, present: room.clients.some(c => c.seat === i && c.role === 'player') })) };
  }
  /** the present player with the lowest seat runs the computer players */
  host(room) { const seats = room.clients.filter(c => c.role === 'player').map(c => c.seat).sort((a, b) => a - b); return seats.length ? seats[0] : null; }
  tell(room) {
    const f = this.facts(room), p = { state: room.state, host: f.host, present: f.seats.filter(x => x.present).map(x => x.seat), turn: room.turn, room: f };
    for (const c of room.clients) setTimeout(() => c.cbPresence.forEach(cb => cb(p)), this.delay);
  }
  deliver(room) { for (const c of room.clients) c.pull(); }
}

export class MemClient {
  constructor(hub) { this.hub = hub; this.room = null; this.seat = null; this.role = null; this.end = 0; this.code = null; this.cbEntries = []; this.cbPresence = []; this.pulling = false; }
  check() { if (this.hub.down) throw new Error('the server is away'); }
  async create(config) {
    await tick(this.hub.delay); this.check();
    const id = this.hub.id();
    const room = { id, config: JSON.parse(JSON.stringify(config)), log: [], snaps: [], clients: [], state: 'open', turn: null,
      codes: config.seats.map((x, i) => (x.kind === 'human' ? 'c' + i + id.toLowerCase() : null)) };
    this.hub.rooms.set(id, room);
    const seat = config.seats.findIndex(x => x.kind === 'human' && !x.open);
    const codes = room.codes.map((code, i) => (code ? { seat: i, name: config.seats[i].name, code, url: `/?room=${id}&p=${code}` } : null)).filter(Boolean);
    return { room: this.hub.facts(room), codes, you: codes.find(c => c.seat === seat), watch: `/?room=${id}` };
  }
  async join(id, what = {}) {
    await tick(this.hub.delay); this.check();
    const room = this.hub.rooms.get(id);
    if (!room) throw new Error('joinRoom: no such room');
    let seat = what.code ? room.codes.indexOf(what.code) : -1;
    if (what.seat !== undefined && room.config.seats[what.seat]?.open) { seat = what.seat; room.config.seats[seat].open = false; if (what.name) room.config.seats[seat].person = what.name; }
    this.room = room; this.seat = seat >= 0 ? seat : null; this.role = seat >= 0 ? 'player' : 'spectator'; this.code = seat >= 0 ? room.codes[seat] : null;
    const snap = room.snaps.length ? room.snaps[room.snaps.length - 1] : null;
    const entries = room.log.filter(e => e.seq >= (snap ? snap.seq : 0)).map(e => JSON.parse(JSON.stringify(e)));
    this.end = room.log.length;
    room.clients.push(this);
    const out = { role: this.role, seat: this.seat, config: this.hub.facts(room), seed: room.config.seed, snapshot: snap, entries, host: this.hub.host(room), code: this.code, url: this.code ? `/?room=${id}&p=${this.code}` : null };
    this.hub.tell(room);
    return out;
  }
  onEntries(cb) { this.cbEntries.push(cb); }
  onPresence(cb) { this.cbPresence.push(cb); }
  /** what the log has beyond this client's end, in order, each once */
  pull() {
    if (this.pulling || !this.room) return;
    this.pulling = true;
    setTimeout(() => {
      this.pulling = false;
      if (!this.room || !this.room.clients.includes(this)) return;
      const fresh = this.room.log.slice(this.end).map(e => JSON.parse(JSON.stringify(e)));
      if (!fresh.length) return;
      this.end = this.room.log.length;
      this.cbEntries.forEach(cb => cb(fresh));
    }, this.hub.delay);
  }
  now() {
    const fresh = this.room.log.slice(this.end).map(e => JSON.parse(JSON.stringify(e)));
    this.end = this.room.log.length;
    if (fresh.length) this.cbEntries.forEach(cb => cb(fresh));
  }
  async send(entries) {
    await tick(this.hub.delay); this.check();
    if (this.role !== 'player') throw new Error('send: not seated in a room');
    const room = this.room;
    if (room.state === 'finished') return { ok: false, finished: true, end: this.end };
    if (this.end !== room.log.length) { this.now(); return { ok: false, conflict: true, end: this.end }; }
    for (const e of entries) {
      room.log.push({ seq: room.log.length, seat: e.seat ?? this.seat, kind: e.kind, data: JSON.parse(JSON.stringify(e.data)) });
      if (e.kind === 'event' && e.data.t === 'turn') room.turn = { seat: e.data.p, turnNo: e.data.turnNo };
      if (e.kind === 'event' && e.data.t === 'over') room.state = 'finished';
    }
    this.now();
    this.hub.deliver(room);
    return { ok: true, end: this.end };
  }
  /** a chat line: an entry of the log like any other, but no command */
  async sendChat(text) {
    await tick(this.hub.delay); this.check();
    const room = this.room;
    room.log.push({ seq: room.log.length, kind: 'chat', seat: this.seat, name: this.seat === null ? 'Zuschauer' : room.config.seats[this.seat].person || room.config.seats[this.seat].name, text: String(text), t: Math.floor(Date.now() / 1000) });
    this.hub.deliver(room);
    return { ok: true };
  }
  async snapshot(seq, hash, blob) {
    await tick(this.hub.delay); this.check();
    const room = this.room, same = room.snaps.find(x => x.seq === seq);
    if (same) return { match: same.hash === hash, stored: false };
    if (blob === undefined) { (room.hashes ||= new Map()); const h = room.hashes.get(seq); if (h === undefined) { room.hashes.set(seq, hash); return { match: null, stored: false }; } return { match: h === hash, stored: false }; }
    const told = room.hashes?.get(seq);
    room.snaps.push({ seq, hash, blob });
    return { match: told === undefined ? null : told === hash, stored: true };
  }
  async leave() {
    const room = this.room;
    if (!room) return;
    room.clients = room.clients.filter(c => c !== this);
    this.room = null;
    this.hub.tell(room);
  }
}
