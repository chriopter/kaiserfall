#!/usr/bin/env bash
# The films' narrator: records what is missing, and only that (tools/narrate.mjs).
#   tools/narrate.sh                 what web/static lacks, into web/static (story/<id>/ leads into content/scenarios/<id>/film/: tools/content.py)
#   tools/narrate.sh <stage-dir>     the same for files about to go live, into the stage (tools/deploy_view.sh does it)
#   tools/narrate.sh --check         only says what is missing
#   tools/narrate.sh --only=<id>,…   these films alone
#   tools/narrate.sh --soldiers      the soldiers' lines (web/static/gfx/words.js), never by themselves; with --check: the list
# The key: .secrets/elevenlabs-key (the right to use text to speech is enough).
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE="$ROOT/web/static"; OUT="$SITE"; CHECK=""; ONLY=""
for a in "$@"; do if [ "$a" = --check ]; then CHECK=--check; elif [[ "$a" == --only=* || "$a" == --soldiers ]]; then ONLY="$a"; else OUT="$(cd "$a" && pwd)"; fi; done
KEY="$ROOT/.secrets/elevenlabs-key"; [ -f "$KEY" ] || KEY=/home/bollwerk/game/.secrets/elevenlabs-key
if [ -z "$CHECK" ] && [ ! -f "$KEY" ]; then echo "narrator: no key ($KEY)" >&2; CHECK=--check; fi
if [ -n "$CHECK" ]; then exec docker run --rm --cpus=1 --memory=300m --network none -v "$ROOT/tools":/tools:ro -v "$SITE":/site:ro -v "$ROOT/content":/content:ro -v "$OUT":/out:ro node:22-alpine node --experimental-default-type=module /tools/narrate.mjs /site /out --check $ONLY; fi
exec docker run --rm --cpus=1 --memory=300m -v "$ROOT/tools":/tools:ro -v "$SITE":/site:ro -v "$ROOT/content":/content -v "$OUT":/out -v "$KEY":/key:ro node:22-alpine node --experimental-default-type=module /tools/narrate.mjs /site /out $ONLY
