#!/usr/bin/env bash
# How hard each computer player is for who plays him: numbers only, here. His net always is as good as it can be (the cup teaches on);
# the rule that chooses (core/src/net.rs Rule) makes him easier, so that the aim below is met, whatever the net has learnt.
#
#   tools/fit.sh <stage> [player …]      his net with the rule fitted to the table -> <stage>/content/bots/<player>/<player>-<n>.net and bot.js (tools/candidate.sh)
#   NETS=<folder> tools/fit.sh …         <folder>/<player>.net instead (what has been taught elsewhere)
#
#   plain   a plain player against three of him wins so many per cent, over every map (core/src/bin/gentle.rs): found by `miss`
#   bold    when he misses: so often in 100 he attacks all the same, else he waits            firm   … goes on with a lost fight, else gives up
#   quit    in 1000: content after a conquest     idle   in 1000: turns without an attack     first  conquests in the first round at most, 0: no limit
#   shy wreck wall rush reap   his character (core/src/net.rs Rule), kept as given
set -euo pipefail
# The aims, after the first evenings with people (2026-12-16, night): the plain player is stronger than somebody who plays for fun, who takes 1.1
# lands a turn; so the first three are gentler than any table of bots asks for.
# Told beside it, no aim: who plays for fun (foresee.rs FUN: 1.1 lands a turn, a third of the turns quiet) wins 16 % against three of pip-5, 4.5 % juno-5,
# 0.5 % rook-6. People who played them since say: better. They stay as they are
# The nets that hear what zero-5 hears (pip-6, rook-7, nova-5, atlas-4; content/bots/README.md) are better at their best, and a miss that is a blind attack
# costs them more against other players than against the plain one: so pip misses boldly (60), as befits him, rook and atlas rather wait (40, 30),
# and each is at least as strong as his older net at the same aim. Who plays for fun wins 20 % against three of pip-6, 0.2 % rook-7
#            conquests a turn   in the first turn (most)   turns without any attack        none of them: games that never end
#   pip    about 0.8   0.5 (1)   50 %          nova    3.3 to 4.3   1.5 to 2.0 (6)   under 4 %
#   juno   about 1.3   0.7 (2)   40 %          atlas   3.8 to 4.1   1.2 to 1.5 (5)   under 2 %, atlas-4: 7 %
#   rook   about 2.9   1.0 (3)   15 %          zero    3.8 to 4.1   1.1 to 1.5 (6)   under 1 %, always the best choice
# Their character (net.rs Rule, since 2026-12-20; content/bots/README.md): juno begins no attack under 1.5 to 1 (shy 15), nova likes to break a whole
# continent (wreck 1500: +1.5 to such an attack's score), rook the continent he is taking and the ones he holds (wall 1000), pip marches all in
# after a conquest (rush 1). All of it wears off as the rest of the rule. pip-7 keeps pip-6's misses (527): so he is as easy as before
# Since 2026-12-23 whoever misses, stops or rests takes the last land of a continent all the same, if 1.3 to 1 and one more stand beside it (reap 13):
# in 25 of 100 turns rook and juno left one lying, now in 7. Not pip, he is to overlook it; zero never misses, it gives him nothing
# Since 2026-12-25 the aims are what the players before (juno-6, rook-8, nova-6, atlas-4) measured over today's maps, the fourteen new ones too: the old
# aims (86 58 20 10) were met on the maps of 2026-12-20 and would have made everybody harder
#            plain bold firm quit idle first  shy wreck wall rush reap
TABLE='pip   95    60   25   650  250  1      0   0     0    1    0
juno         89    15   25   500  330  2      15  0     0    0    13
rook         71    40   70   250  80   3      0   0     1000 0    13
nova         26    100  100  90   0    6      0   1500  0    0    13
atlas        19    30   70   70   0    5      0   0     0    0    13'
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -ge 1 ] || { sed -n '2,11s/^# \{0,1\}//p' "$0" >&2; exit 1; }
mkdir -p "$1"; STAGE="$(cd "$1" && pwd)"; shift
GAMES="${GAMES:-1200}" THREADS="${THREADS:-1}"
WORK="$(mktemp -d)"; trap 'rm -rf "$WORK"' EXIT
while read -r who plain bold firm quit idle first shy wreck wall rush reap; do
  [ $# -eq 0 ] || [[ " $* " == *" $who "* ]] || continue
  net="${NETS:+$NETS/$who.net}"; net="${net:-$ROOT/content/bots/$who/$(grep -oP "id: '$who', net: '\K[\w-]+" "$ROOT/content/bots/$who/bot.js").net}"
  cp "$net" "$WORK/in.net"
  docker run --rm --cpus="${CPUS:-0.05}" --cpu-shares=64 --memory=300m --network none -v "$ROOT":/game:ro -v "${MAPS:-$ROOT/data/arena/maps}":/maps:ro -v "$WORK":/work -w /game/core bollwerk-wasm:1 \
    "${BIN:-target/release}/bollwerk-gentle" fit /maps "$GAMES" "$THREADS" /work/in.net "$plain" "$bold" "$firm" "$quit" "$idle" "$first" "/work/$who.candidate.net" "$shy" "$wreck" "$wall" "$rush" "$reap" < /dev/null | tail -2
  LEARNT="$WORK" "$ROOT/tools/candidate.sh" "$who" "$STAGE"
done <<< "$TABLE"
