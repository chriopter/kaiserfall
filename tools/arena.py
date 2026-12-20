#!/usr/bin/env python3
"""The arena: computer players play without pause at a fixed rate, mixed over 2, 4 and 6 players.

  every second:  bollwerk-sim <map> <seed> <n> <players>   for players in MIX, n = RATE / len(MIX), seeds in order
        │            └─ one line per game (seed players winner turns trades hash) -> totals in memory
        ▼
  every RECENT_S:  <out>/recent.json   (the games of the tick just played, one row each [seed, players, winner seat,
                                        turns, trades, hash]: what the site shows of the mass games, GET /api/arena/recent)
  every STATUS_S:  <out>/status.json   (rate, CPU share, totals, per player count: games, turns, wins by seat)
  every FLUSH_S:   <out>/state.json    (the next seed, the totals and the distributions: a restart continues from here)
                   <out>/log.csv       (one line: the seed range played since the last flush, per build)
                   POST <server>/api/arena/unusual   (when ARENA_SERVER and ARENA_KEY are set: the running totals of
                                        ALL games, wins per seat, and the window's most unusual hundredth of games)

A game of computer players is a pure function of (build, map, seed, players): no game is stored, every one can be
played again from its seed. So the disk sees one small write per STATUS_S and three per FLUSH_S, nothing per game;
recent.json (about 40 KB, replaced in place every RECENT_S) is the one picture of the games themselves.

Unusual games. Every game is scored against the running distribution of its player count (histograms of all games
so far, kept in state.json; quantiles, no mean that outliers drag):
    kurz     the share of games that ended in at most as many turns          lang    … in at least as many turns
    viele    the share of games of about its length (turns // 8) with at least as many card trades     wenige   … at most
  score = -log10 of the smallest of these four shares (2 = one game in a hundred is as extreme, 4 = one in ten thousand),
  plus a little when the winner sits on the seat that wins least for that player count (-log10 of its share times the
  players; the seats are nearly even, so this alone never makes a game unusual: the flag 8 only marks it).
  why = 1 kurz, 2 lang, 3 viele, 4 wenige (the smallest share), +8 the least-winning seat won, +16 among the window's
  top TOP (30). Of every FLUSH_S window the SHARE (1 %) of games with the highest scores are posted and stored; the
  rest live on only in the totals.

  python3 tools/arena.py     (environment: ARENA_SERVER, ARENA_KEY, ARENA_UNUSUAL_SHARE, ARENA_UNUSUAL_TOP, ARENA_SIM, ARENA_MAP, ARENA_OUT, ARENA_RATE, ARENA_MIX, ARENA_STATUS_S, ARENA_FLUSH_S, ARENA_RECENT_S)
"""
import hashlib, heapq, json, math, os, resource, signal, subprocess, sys, time, urllib.error, urllib.request
from itertools import accumulate

SIM = os.environ.get("ARENA_SIM", "core/target/release/bollwerk-sim")
MAP = os.environ.get("ARENA_MAP", "core/data/worldmap.txt")
OUT = os.environ.get("ARENA_OUT", "data/arena")
RATE = int(os.environ.get("ARENA_RATE", "1000"))                 # games per second
MIX = [int(p) for p in os.environ.get("ARENA_MIX", "2,4,6").split(",")]
STATUS_S = float(os.environ.get("ARENA_STATUS_S", "30"))
FLUSH_S = float(os.environ.get("ARENA_FLUSH_S", "300"))
RECENT_S = float(os.environ.get("ARENA_RECENT_S", "2"))          # 0: no recent.json
SERVER = os.environ.get("ARENA_SERVER", "").rstrip("/")           # the site's internal port (http://web:8789); empty: nothing is posted
KEY = os.environ.get("ARENA_KEY", "").strip()
SHARE = float(os.environ.get("ARENA_UNUSUAL_SHARE", "0.01"))      # of a window's games, the most unusual
TOP = int(os.environ.get("ARENA_UNUSUAL_TOP", "30"))              # of those, the ones kept longest
T_MAX, B_MAX, C_MAX, B_STEP = 1024, 40, 128, 8                    # histogram ends: turns, length buckets, trades; turns per bucket
FIRST_SEED = 1_000_000_000                                        # apart from the tests' and the trainer's seeds
DAYS_KEPT = 30


def write_json(path, obj):
    tmp = path + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f: json.dump(obj, f, separators=(",", ":"))
    os.replace(tmp, path)


def build_id():
    """the simulator's identity: games are only reproducible with the same build"""
    h = hashlib.sha256()
    with open(SIM, "rb") as f:
        for chunk in iter(lambda: f.read(1 << 16), b""): h.update(chunk)
    return h.hexdigest()[:12]


class Dist:
    """the running distribution of one player count: turns, and card trades per length bucket"""
    def __init__(self, saved=None):
        self.turns, self.trades = [0] * (T_MAX + 1), [[0] * (C_MAX + 1) for _ in range(B_MAX + 1)]
        for k, n in (saved or {}).get("turns", {}).items(): self.turns[min(T_MAX, int(k))] += int(n)
        for b, row in (saved or {}).get("trades", {}).items():
            for k, n in row.items(): self.trades[min(B_MAX, int(b))][min(C_MAX, int(k))] += int(n)
        self.table()

    def add(self, turns, trades):
        self.turns[min(T_MAX, turns)] += 1
        self.trades[min(B_MAX, turns // B_STEP)][min(C_MAX, trades)] += 1

    def table(self):
        """the cumulative counts the scores are read from (rebuilt every few seconds, not per game)"""
        self.le, self.tle = list(accumulate(self.turns)), [list(accumulate(row)) for row in self.trades]

    def score(self, turns, trades):
        """-> (score, why): the smallest tail share of this game among the four criteria"""
        k, le = min(T_MAX, turns), self.le
        n = le[-1] or 1
        tl = self.tle[min(B_MAX, turns // B_STEP)]
        j, nb = min(C_MAX, trades), tl[-1] or 1
        share, why = min((max(1, le[k]) / n, 1), (max(1, n - (le[k - 1] if k else 0)) / n, 2),
                         (max(1, nb - (tl[j - 1] if j else 0)) / nb, 3), (max(1, tl[j]) / nb, 4))
        return -math.log10(max(1e-9, min(1.0, share))), why

    def saved(self):
        return {"turns": {str(k): n for k, n in enumerate(self.turns) if n},
                "trades": {str(b): {str(k): n for k, n in enumerate(row) if n} for b, row in enumerate(self.trades) if any(row)}}


def post(path, body, timeout=5):
    """-> the server's answer, or None (away, refused: the caller keeps what it wanted to tell)"""
    try:
        req = urllib.request.Request(SERVER + path, data=json.dumps(body, separators=(",", ":")).encode(), headers={"Content-Type": "application/json", "X-Arena-Key": KEY}, method="POST")
        with urllib.request.urlopen(req, timeout=timeout) as r: return json.load(r)
    except (OSError, ValueError, urllib.error.URLError): return None


def empty(players): return {"games": 0, "turns": 0, "trades": 0, "longest": 0, "wins": [0] * players}


def main():
    os.makedirs(OUT, exist_ok=True)
    state_path, status_path, log_path = (os.path.join(OUT, n) for n in ("state.json", "status.json", "log.csv"))
    recent_path, map_id = os.path.join(OUT, "recent.json"), {"worldmap": "welt"}.get(os.path.splitext(os.path.basename(MAP))[0], os.path.splitext(os.path.basename(MAP))[0])
    try: state = json.load(open(state_path, encoding="utf-8"))
    except (OSError, ValueError): state = {}
    seed = int(state.get("next_seed", FIRST_SEED))
    total = int(state.get("games", 0))
    by = {str(p): state.get("by_players", {}).get(str(p)) or empty(p) for p in MIX}
    days = state.get("days", {})
    dist = {p: Dist(state.get("dist", {}).get(str(p))) for p in MIX}
    heap, window_games, outbox, posted = [], 0, [], {"ok": 0, "failed": 0, "rows": 0, "last": None}
    build, started = build_id(), time.time()
    if not os.path.exists(log_path):
        with open(log_path, "w") as f: f.write("unix,build,first_seed,last_seed,games\n")
    stop = []
    for sig in (signal.SIGTERM, signal.SIGINT): signal.signal(sig, lambda *_: stop.append(1))

    def flush(first):
        state.update({"next_seed": seed, "games": total, "by_players": by, "days": days, "build": build, "updated": int(time.time()),
                      "dist": {str(p): d.saved() for p, d in dist.items()}})
        write_json(state_path, state)
        if seed > first:
            with open(log_path, "a") as f: f.write(f"{int(time.time())},{build},{first},{seed - 1},{seed - first}\n")

    def tell(final=False):
        """the window's most unusual games and the running totals to the server; what it does not take waits (bounded)"""
        nonlocal heap, window_games
        if heap:
            best = sorted(heap, reverse=True)[:max(1, math.ceil(SHARE * window_games))]
            for i, (_, _, row) in enumerate(best):
                if i < TOP: row[7] |= 16
            outbox.append((int(time.time()), [row for _, _, row in best]))
            while sum(len(b[1]) for b in outbox) > 20000: outbox.pop(0)       # the server was away for long: the oldest windows are given up
        heap, window_games = [], 0
        if not (SERVER and KEY): outbox.clear(); return
        totals = {p: {"games": b["games"], "turns": b["turns"], "trades": b["trades"], "wins": b["wins"]} for p, b in by.items()}
        sent = post("/api/arena/unusual", {"build": build, "map": map_id, "totals": totals, "games": []}, 3 if final else 5)
        while sent is not None and outbox:
            t, rows = outbox[0]
            sent = post("/api/arena/unusual", {"build": build, "map": map_id, "t": t, "games": rows[:1500]}, 3 if final else 5)
            if sent is None: break
            posted["rows"] += len(rows[:1500])
            del rows[:1500]
            if not rows: outbox.pop(0)
        posted["ok" if sent is not None else "failed"] += 1
        posted["last"] = int(time.time()) if sent is not None else posted["last"]

    last_status = last_flush = time.time()
    ticks = 0
    last_recent = 0.0
    cap = max(TOP, math.ceil(SHARE * RATE * FLUSH_S * 1.2))          # the heap: a window's share and a little more
    flush_first, window, behind, cpu0, wall0, state_txt = seed, [], 0, None, time.time(), "running"
    while not stop:
        tick = time.time()
        ticks += 1
        if ticks % 10 == 1:
            for d in dist.values(): d.table()
        rows = []                                                 # this tick's games, as recent.json tells them
        for i, players in enumerate(MIX):
            n = RATE // len(MIX) + (1 if i < RATE % len(MIX) else 0)
            try:
                out = subprocess.run([SIM, MAP, str(seed), str(n), str(players)], capture_output=True, text=True, timeout=30).stdout
            except (OSError, subprocess.TimeoutExpired) as e:
                state_txt = f"error: {type(e).__name__}"
                time.sleep(5)
                break
            b, played = by[str(players)], 0
            for line in out.splitlines():
                f = line.split()
                if len(f) != 6: continue
                turns = int(f[3])
                b["games"] += 1; b["turns"] += turns; b["trades"] += int(f[4]); b["wins"][int(f[2])] += 1
                if turns > b["longest"]: b["longest"] = turns
                rows.append([int(f[0]), players, int(f[2]), turns, int(f[4]), f[5]])
                played += 1
                # how unusual: against the distribution so far; a seat that wins least adds a little
                d = dist[players]
                score, why = d.score(turns, int(f[4]))
                wins, w = b["wins"], int(f[2])
                if b["games"] > 1000 and wins[w] == min(wins):
                    score, why = score + max(0.0, -math.log10(max(1, wins[w]) * players / b["games"])), why | 8
                d.add(turns, int(f[4]))
                if len(heap) < cap: heapq.heappush(heap, (score, int(f[0]), [int(f[0]), players, w, turns, int(f[4]), f[5], round(score, 2), why]))
                elif score > heap[0][0]: heapq.heapreplace(heap, (score, int(f[0]), [int(f[0]), players, w, turns, int(f[4]), f[5], round(score, 2), why]))
            window_games += played
            seed += n
            total += played
            day = time.strftime("%Y-%m-%d", time.gmtime())
            days[day] = days.get(day, 0) + played
            window.append((tick, played))
        else:
            state_txt = "running"
        now = time.time()
        if RECENT_S > 0 and rows and now - last_recent >= RECENT_S - 0.5:
            near = [w for w in window if w[0] >= now - 10]
            try:
                write_json(recent_path, {"t": int(now), "build": build, "map": map_id, "rate": round(sum(w[1] for w in near) / max(1.0, now - near[0][0]), 1) if near else 0,
                                         "games_total": total, "games": rows[:1000]})
            except OSError: pass                                  # the picture is missing once; the games go on
            last_recent = now
        if now - last_status >= STATUS_S:
            ru = resource.getrusage(resource.RUSAGE_CHILDREN), resource.getrusage(resource.RUSAGE_SELF)
            cpu = sum(r.ru_utime + r.ru_stime for r in ru)
            share = (cpu - cpu0[0]) / (now - cpu0[1]) if cpu0 else cpu / (now - wall0)
            cpu0 = (cpu, now)
            window = [w for w in window if w[0] >= now - 60]
            span = max(1.0, now - min(w[0] for w in window)) if window else 1.0
            for d in sorted(days)[:-DAYS_KEPT]: del days[d]
            write_json(status_path, {
                "state": state_txt, "updated": int(now), "started": int(started), "build": build, "target_rate": RATE, "mix": MIX,
                "rate": round(sum(w[1] for w in window) / span, 1), "cpu_share": round(share, 3), "behind_ticks": behind,
                "games": total, "next_seed": seed, "today": days.get(time.strftime("%Y-%m-%d", time.gmtime()), 0),
                "by_players": {p: dict(b, avg_turns=round(b["turns"] / b["games"], 1) if b["games"] else 0) for p, b in by.items()},
                "posted": posted,
                "note": "Computer players only. Of every window the most unusual hundredth of games is stored: each can be replayed from its seed with this build.",
            })
            last_status = now
        if now - last_flush >= FLUSH_S:
            flush(flush_first); flush_first, last_flush = seed, now
            tell()
        spent = time.time() - tick
        if spent < 1.0: time.sleep(1.0 - spent)
        else: behind += 1                                         # too slow for the rate: no debt is carried over
    flush(flush_first)
    tell(final=True)
    try:
        status = json.load(open(status_path, encoding="utf-8")); status.update({"state": "stopped", "updated": int(time.time())})
        write_json(status_path, status)
    except (OSError, ValueError): pass


if __name__ == "__main__":
    sys.exit(main())
