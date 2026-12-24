#!/usr/bin/env bash
# The gate every change of the game's view goes through. Nothing reaches the live site unless ALL checks pass.
#
#   tools/deploy_view.sh <stage-dir>      <stage-dir> holds the changed files at their paths below web/static
#                                         (view.js, style.css, spiel.html, gfx/*.js, ...), and those of a scenario or a
#                                         computer player at theirs below the checkout (content/scenarios/<id>/..., content/bots/<id>/...)
#
#   0. a staged file of content/ that the site reads is checked at its address (story/<id>/..., maps/<id>.js, nets/...:
#      tools/content.py --stage) and goes into its folder in content/, also when its link is not there yet
#   1. every staged file is copied to a temporary name beside its target (the live file is not touched)
#   2. in the limited Node container, on a copy of the site with the staged files laid over it:
#        node --check on every script of the view (view.js, gfx/*.js) and the smoke test tools/gfx_smoke.mjs
#        (it runs against its own small rules module, tools/gfx_smoke/)
#   3. only if every check exited 0: each temporary file is moved onto its target (mv: atomic per file)
#      any failure: the temporary files are removed, the live files are as they were, the failed step is named
set -euo pipefail
STAGE="$(cd "${1:?usage: tools/deploy_view.sh <stage-dir>}" && pwd)"
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
SITE="$ROOT/web/static"
TAG=".deploy.$$"
# content/ at the addresses the site reads it from; where each of those goes (tools/content.py)
declare -A INTO
while IFS=$'\t' read -r address rel; do [ -z "$address" ] || INTO[$address]="$ROOT/$rel"; done < <(python3 -I "$ROOT/tools/content.py" --stage "$STAGE")
# a film's words, a new map or language: its narrator is recorded first, only what is missing (tools/narrate.sh)
if (cd "$STAGE" && ls story/*/film.json lang/story-*.json maps/list.js story/words.js 2>/dev/null | grep -q .); then
  # (nothing recorded, the service's quota is used up: the film goes live all the same, with its subtitles and the device's voice; the next deploy or tools/narrate.sh records the rest)
  "$ROOT/tools/narrate.sh" "$STAGE" || echo "deploy: the narrator is not complete" >&2
fi
# the sound: the list of the music's files fits the notes, what is rendered is whole (a changed piece plays live until tools/music.sh has run)
if [ -d "$STAGE/sfx" ]; then "$ROOT/tools/music.sh" --check "$STAGE"; fi
mapfile -t FILES < <(cd "$STAGE" && find . -type f | sed 's|^\./||' | sort)
[ "${#FILES[@]}" -gt 0 ] || { echo "deploy: nothing staged in $STAGE" >&2; exit 1; }
# each file's target: in content/ (through its link, or as tools/content.py --stage said), else below web/static
mapfile -t REAL < <(python3 -I "$ROOT/tools/content.py" --dest "${FILES[@]}")
declare -A TARGET
for i in "${!FILES[@]}"; do f=${FILES[$i]}; case $f in content/*) TARGET[$f]="$ROOT/$f" ;; *) TARGET[$f]=${INTO[$f]:-${REAL[$i]}} ;; esac
  # the voice of a new scenario's film, recorded above: into its folder with the rest of the film
  if [[ -z "${INTO[$f]:-}" && $f =~ ^story/([a-z0-9]+)/(.+)$ && "${TARGET[$f]}" == "$SITE/"* ]] && printf '%s\n' "${!INTO[@]}" | grep -q "^story/${BASH_REMATCH[1]}/"; then
    TARGET[$f]="$ROOT/content/scenarios/${BASH_REMATCH[1]}/film/${BASH_REMATCH[2]}"; fi
done
cleanup() { for f in "${FILES[@]}"; do rm -f "${TARGET[$f]}$TAG"; done; }
trap cleanup EXIT
for f in "${FILES[@]}"; do
  mkdir -p "$(dirname "${TARGET[$f]}")"
  cp "$STAGE/$f" "${TARGET[$f]}$TAG"
done
echo "deploy: checking ${#FILES[@]} staged file(s): ${FILES[*]}"
if ! docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none \
     -v "$SITE":/site:ro -v "$ROOT/content":/content:ro -v "$STAGE":/stage:ro -v "$ROOT/tools":/tools:ro node:22-alpine sh -euc '
  mkdir /tmp/site
  cd /tmp/site
  cp -rL /site/gfx /site/vendor /site/lang /site/site /site/bots /site/view.js .     # -L: the links into /content as files
  mkdir maps && cp /site/maps/*.js maps/            # gfx/terrain.js reads maps/relief.js
  cp -r /stage/. . && rm -rf content
  cp /tools/gfx_smoke/game.js /tools/gfx_smoke/worldmap.js .
  cp /tools/gfx_smoke.mjs /tools/play_smoke.mjs .
  echo "{\"type\":\"module\"}" > package.json
  mkdir -p node_modules/three
  echo "{\"type\":\"module\",\"exports\":\"./index.js\"}" > node_modules/three/package.json
  echo "export * from \"../../vendor/three.module.min.js\";" > node_modules/three/index.js
  for f in view.js gfx/*.js; do
    cp "$f" /tmp/check.mjs
    node --check /tmp/check.mjs || { echo "deploy: SYNTAX ERROR in $f" >&2; exit 1; }
  done
  node gfx_smoke.mjs > /tmp/smoke.out 2>&1 || { echo "deploy: the smoke test failed:" >&2; tail -15 /tmp/smoke.out >&2; exit 1; }
  node play_smoke.mjs > /tmp/play.out 2>&1 || { echo "deploy: the smoke test of the hand near the ground failed:" >&2; tail -15 /tmp/play.out >&2; exit 1; }
  grep "^terrain ms\|^models" /tmp/smoke.out | cut -c1-300; tail -2 /tmp/smoke.out
'; then
  echo "deploy: FAILED, the live files are unchanged" >&2
  exit 1
fi
for f in "${FILES[@]}"; do mv "${TARGET[$f]}$TAG" "${TARGET[$f]}"; done
trap - EXIT
# a new scenario or player: his addresses (tools/content.py)
python3 -I "$ROOT/tools/content.py"
# a map: how usual it is (tests/map_rules.mjs), a hint only; it never stops anything
mapfile -t STAGED_MAPS < <(printf '%s\n' "${FILES[@]}" | sed -n 's|^maps/\([a-z0-9-]*\)\.js$|\1|p')
if [ "${#STAGED_MAPS[@]}" -gt 0 ]; then
  docker run --rm --cpus=1 --cpu-shares=64 --memory=350m --network none -v "$ROOT":/app:ro -w /app node:22-alpine \
    node tests/map_rules.mjs "${STAGED_MAPS[@]}" || true
fi
# a new map or another net: the cup plays with it from now on
if printf '%s\n' "${FILES[@]}" | grep -qE '^(maps/[a-z0-9-]+\.js|nets/|bots/[a-z0-9]+/bot\.js|site/bots\.js)'; then "$ROOT/tools/cup.sh" || echo "deploy: the cup did not begin again" >&2; fi
echo "deploy: ${#FILES[@]} file(s) live"
