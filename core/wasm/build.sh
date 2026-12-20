#!/bin/bash
# The browser's core: test the rules core, build it for wasm32, put it where the page loads it, test the page's layer.
#
#   core/wasm/build.sh           cargo test (the action interface, the replay and save/load checks)
#                                 -> cargo build --target wasm32-unknown-unknown -> web/static/core.wasm (live at once)
#                                 -> web/static/core/status.json -> node tests/game_check.mjs
#
# No Rust or Node on the host: everything runs in containers under the host's limits, one at a time. The image with
# the wasm target is built once (it needs the network):
#   cd core/wasm && DOCKER_BUILDKIT=0 docker build --cpu-period=100000 --cpu-quota=100000 --cpu-shares=128 --memory=2g \
#       --cgroup-parent=socom-heavy.slice -t bollwerk-wasm:1 .
# Build artefacts: core/target/play (native), core/target/wasm (git-ignored). After a rules change that alters the
# games (not this script's business): tests/fixtures/*.txt are written anew, see tests/game_check.mjs.
set -e
cd "$(dirname "$0")/../.."
LIMITS="--rm --cpus=1 --cpu-shares=128 --memory=2g --cgroup-parent=socom-heavy.slice --network none"
docker run $LIMITS -v "$PWD":/game -w /game/core bollwerk-wasm:1 sh -c '
  set -e
  CARGO_TARGET_DIR=/game/core/target/play cargo test --release -j1 --offline --lib -- --nocapture 2>&1 | grep -E "replayed|saved|test result|^warning|^error|panicked|-->|FAILED|failed"
  cd wasm && CARGO_TARGET_DIR=/game/core/target/wasm cargo build --release -j1 --offline --target wasm32-unknown-unknown 2>&1 | grep -E "^warning|^error|-->|Finished"'
cp core/target/wasm/wasm32-unknown-unknown/release/bollwerk_wasm.wasm web/static/core.wasm.new && mv web/static/core.wasm.new web/static/core.wasm
python3 core/wasm/status.py
docker run --rm --cpus=1 --cpu-shares=128 --memory=512m --cgroup-parent=socom-heavy.slice --network none -v "$PWD":/app:ro -w /app node:22-alpine node --max-old-space-size=384 tests/game_check.mjs 2>&1 | cut -c1-600 | tail -14
