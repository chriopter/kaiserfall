#!/usr/bin/env bash
# The fictional films' paintings (content/fiction/pictures.json): the game's board, photographed and painted over.
#   tools/story_pictures.sh [<id> | <id>/<name> …]      PY: where numpy, scipy and Pillow are (as tools/build_ground.py)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; IMAGE="${BROWSER_IMAGE:-bollwerk-ui-browser:1}"; docker image inspect "$IMAGE" >/dev/null 2>&1 || IMAGE=bollwerk-ui-debian:temporary
PY="${PY:-/home/bollwerk/tmp/grenzen-test/py}"; OUT="$(mktemp -d)"; chmod 777 "$OUT"; trap 'rm -rf "$OUT"' EXIT
LOCK="${BROWSER_LOCK:-/home/bollwerk/tmp/browser.lock}"; [ -d "$(dirname "$LOCK")" ] || LOCK="$OUT/lock"
flock "$LOCK" timeout 1500 docker run --rm --network none --cpus=2 --cpu-shares=64 --memory=1300m --pids-limit 200 --cap-drop ALL --security-opt no-new-privileges:true -e HOME=/tmp \
  -v "$ROOT/web/static":/site:ro -v "$ROOT/content/fiction":/fiction:ro -v "$ROOT/tools/story_pictures.cjs":/pictures.cjs:ro -v "$OUT":/out --entrypoint node "$IMAGE" /pictures.cjs "$@"
docker run --rm --network none --cpus=2 --memory=900m -v "$ROOT":/app -v "$OUT":/in:ro -v "$PY":/py:ro -e PYTHONPATH=/py -e PYTHONDONTWRITEBYTECODE=1 python:3.12-slim python /app/tools/story_paint.py /in
