#!/usr/bin/env bash
# The music and the ambience, rendered in advance: makes what is missing or has changed, and only that (tools/music.mjs).
#   tools/music.sh [<store>]                 renders into the store (/home/bollwerk/musik) and lays every whole piece into web/static/sfx/music
#   tools/music.sh [<store>] --only=welt,…   these pieces alone
#   tools/music.sh --check [<stage-dir>]     only looks, renders nothing (tools/deploy_view.sh: the stage laid over the site)
# The music is not in git: on a new machine one call makes all of it (no browser; about two hours on one core). It can be stopped and
# goes on where it was; a piece that is not there yet plays live. HANDS=2 CPUS=2: faster.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"; SITE="$ROOT/web/static"; CHECK=""; ONLY=""; DIR=""
for a in "$@"; do case "$a" in --check) CHECK=1;; --only=*) ONLY="$a";; *) DIR="$a";; esac; done
SRC="$(mktemp -d)"; trap 'rm -rf "$SRC"' EXIT; mkdir "$SRC/music"; echo '{"type":"module"}' > "$SRC/package.json"
lay() { cp "$1"/sfx/*.js "$1"/sfx/offline.mjs "$SRC/" 2>/dev/null || true; cp "$1"/sfx/music/list.js "$SRC/music/" 2>/dev/null || true; }
lay "$SITE"
RUN=(docker run --rm --network none --cpus="${CPUS:-1}" --cpu-shares=64 --memory=900m -v "$ROOT/tools/music.mjs":/music.mjs:ro -v "$SRC":/src:ro)
if [ -n "$CHECK" ]; then
  [ -z "$DIR" ] || lay "$DIR"
  "${RUN[@]}" -v "$SITE":/site:ro -v "${DIR:-$SITE}":/stage:ro node:22-alpine node /music.mjs /src /site /stage --check; exit
fi
STORE="${DIR:-/home/bollwerk/musik}"; mkdir -p "$STORE" "$SITE/sfx/music"
docker image inspect bollwerk-music:1 >/dev/null 2>&1 || docker build -q -t bollwerk-music:1 - < "$ROOT/tools/music.Dockerfile"
"${RUN[@]}" -v "$SITE/sfx/music":/site/sfx/music -v "$STORE":/store bollwerk-music:1 node /music.mjs /src /site /store --hands="${HANDS:-1}" $ONLY
