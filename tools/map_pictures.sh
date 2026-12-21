#!/usr/bin/env bash
# The maps as they look in the game, for the table of a new game (web/static/lobby/tisch.js): photographs of the real
# board without its interface. Run it again whenever the board or a map has changed.
#   tools/map_pictures.sh                 every map of maps/list.js
#   tools/map_pictures.sh welt …          only these
# spiel.html in a browser of its own, no server and no network (tools/map_pictures.cjs) ─▶ content/scenarios/<id>/board.webp (2600 wide)
# and board-klein.webp (1200), served as maps/bild/<id>.webp and <id>-klein.webp (tools/content.py) ─▶ their version and where the lands lie in them go into maps/photo.js (BILD, LAND).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; SITE="$ROOT/web/static"
IMAGE="${BROWSER_IMAGE:-bollwerk-ui-browser:1}"
if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
  if docker image inspect bollwerk-ui-debian:temporary >/dev/null 2>&1; then IMAGE=bollwerk-ui-debian:temporary; else
    docker build -t "$IMAGE" - <<'D'
FROM python:3.12-slim
RUN apt-get update -qq && apt-get install -y --no-install-recommends chromium nodejs npm >/dev/null && rm -rf /var/lib/apt/lists/*
WORKDIR /tmp
RUN npm install --ignore-scripts --no-audit --no-fund playwright-core@1.55.1
USER 1000:1000
D
  fi
fi
OUT="$(mktemp -d)"; chmod 777 "$OUT"; trap 'rm -rf "$OUT"' EXIT
# one browser at a time on this host: wait for the others' (the same lock as every browser test)
LOCK="${BROWSER_LOCK:-/home/bollwerk/tmp/browser.lock}"; [ -d "$(dirname "$LOCK")" ] || LOCK="$OUT/lock"
flock "$LOCK" timeout 1500 docker run --rm --network none --cpus=2 --cpu-shares=64 --memory=1200m --pids-limit 200 --cap-drop ALL --security-opt no-new-privileges:true \
  -e HOME=/tmp -v "$SITE":/site:ro -v "$ROOT/content":/content:ro -v "$ROOT/tools/map_pictures.cjs":/map_pictures.cjs:ro -v "$OUT":/out --entrypoint node "$IMAGE" /map_pictures.cjs "$@"
for f in "$OUT"/*.webp; do b=$(basename "$f" .webp); id=${b%-klein}; install -m 644 "$f" "$ROOT/content/scenarios/$id/board${b#$id}.webp"; done
python3 "$ROOT/tools/content.py"
python3 -I - "$SITE" "$OUT" <<'P'
import glob, hashlib, json, os, re, sys
site = sys.argv[1]; h = hashlib.sha256()
for f in sorted(glob.glob(site + '/maps/bild/*.webp')): h.update(open(f, 'rb').read())
js = site + '/maps/photo.js'
was = open(js).read(); now, n = re.subn(r"(const BILD = ')[0-9a-f]*(')", r'\g<1>' + h.hexdigest()[:8] + r'\2', was)
land = json.loads(re.search(r'const LAND = (\{.*\});', now).group(1)); land.update({os.path.basename(f)[:-5]: json.load(open(f)) for f in glob.glob(sys.argv[2] + '/*.json')})
now = re.sub(r'const LAND = \{.*\};', lambda m: 'const LAND = ' + json.dumps(land) + ';', now)
if n != 1: sys.exit('map pictures: no BILD in maps/photo.js')
if now == was: sys.exit(print('map pictures: as before'))
open(js, 'w').write(now)
print('map pictures: version', h.hexdigest()[:8], '(raise the ?v= of maps/photo.js where it is asked for)')
P
