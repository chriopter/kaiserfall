#!/bin/sh
# run_site_tests.sh -- everything of the site: the server from outside, the replay logic, the showcase driver's log
#   through the game's own layer, two clients in a room
#   sh tests/run_site_tests.sh        (about five minutes; Python 3 on the host, Node in docker with the host's limits)
set -e
cd "$(dirname "$0")/.."
NODE="docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice -v $PWD:/app:ro -w /app"
# the host is tight on memory: the Python parts run under a hard cap (in a subshell: the docker client must not inherit it)
(ulimit -v 1500000; python3 tests/site_server_test.py)
python3 -B tests/met_test.py
python3 tests/clock_test.py
$NODE node:22-alpine node tests/replay_check.mjs
$NODE node:22-alpine node tests/showcase_check.mjs
$NODE node:22-alpine node tests/lang_check.mjs
$NODE node:22-alpine node tests/lang_game.mjs
$NODE node:22-alpine node --experimental-default-type=module tests/music_check.mjs
# the server that judges (about three minutes; the referee: core/wasm/referee.sh). With a browser's core: tests/referee_games.mjs, tests/clock_games.mjs, tests/led_games.mjs
docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none -v "$PWD":/app:ro bollwerk-web:1 python -B /app/tests/referee_test.py | grep -v "  refused"
docker run --rm --cpus=1 --cpu-shares=64 --memory=512m --cgroup-parent=socom-heavy.slice --network none -v "$PWD":/app:ro bollwerk-web:1 python -B /app/tests/led_test.py | grep -v "  refused"
TMP=$(mktemp -d /tmp/bollwerk-sim-XXXXXX)
BOLLWERK_DATA=$TMP BOLLWERK_PORT=18480 BOLLWERK_BIND=127.0.0.1 BOLLWERK_REFEREE=off BOLLWERK_TEST_HOOKS=1 BOLLWERK_PRESENT_S=3 BOLLWERK_SWEEP_S=0.5 BOLLWERK_PLUGINS=$TMP/none sh -c 'ulimit -v 1500000; exec python3 server/server.py' > "$TMP/server.log" 2>&1 &
PID=$!
trap 'kill $PID 2>/dev/null; rm -rf "$TMP"' EXIT
for i in 1 2 3 4 5 6 7 8 9 10; do python3 -c "import urllib.request; urllib.request.urlopen('http://127.0.0.1:18480/api/pulse', timeout=1)" 2>/dev/null && break; python3 -c "import time; time.sleep(0.3)"; done
$NODE --network host -e BASE=http://127.0.0.1:18480 node:22-alpine node tests/room_sim.mjs
if grep -q "Traceback\|^error" "$TMP/server.log"; then cat "$TMP/server.log"; echo "the server logged an error"; exit 1; fi
echo "site tests: all passed"
