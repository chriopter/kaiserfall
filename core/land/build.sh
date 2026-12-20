#!/bin/bash
# The land's reckoning (core/land) for the page: cargo build --target wasm32-unknown-unknown -> web/static/gfx/land.wasm (live at once)
# -> tests/land_check.mjs. Image and limits as core/wasm/build.sh. Afterwards raise LAND in web/static/gfx/land.js.
set -e
cd "$(dirname "$0")/../.."
LIMITS="--rm --cpus=1 --cpu-shares=128 --memory=2g --cgroup-parent=socom-heavy.slice --network none"
docker run $LIMITS -v "$PWD":/game -w /game/core/land bollwerk-wasm:1 sh -c 'CARGO_TARGET_DIR=/game/core/target/land cargo build --release -j1 --offline --target wasm32-unknown-unknown 2>&1 | grep -E "^warning|^error|-->|Finished"'
cp core/target/land/wasm32-unknown-unknown/release/bollwerk_land.wasm web/static/gfx/land.wasm.new && mv web/static/gfx/land.wasm.new web/static/gfx/land.wasm
[ ! -f tests/land_check.mjs ] || docker run --rm --cpus=1 --cpu-shares=128 --memory=700m --network none -v "$PWD":/app:ro -w /app node:22-alpine node --experimental-default-type=module tests/land_check.mjs
