#!/bin/bash
# Rust core against the Python reference: the same seeds in both, one after the other, each a single thread (one core), the result
# lines compared byte for byte.   core/compare.sh <games> [first seed]
# Build first: docker run --rm --cpus=1 --cpu-shares=128 --network none -v "$PWD/core":/core -w /core rust:1-bookworm cargo build --release -j1 --offline
set -e
cd "$(dirname "$0")"
GAMES="${1:-10000}"; FIRST="${2:-1}"
mkdir -p out
T0=$(date +%s)
./target/release/bollwerk-sim data/worldmap.txt "$FIRST" "$GAMES" > "out/rust-$GAMES.txt"
T1=$(date +%s)
python3 reference/engine.py data/worldmap.txt "$FIRST" "$GAMES" > "out/py-$GAMES.txt"
T2=$(date +%s)
echo "rust $((T1 - T0)) s, python $((T2 - T1)) s, total $((T2 - T0)) s"
if cmp -s "out/rust-$GAMES.txt" "out/py-$GAMES.txt"; then
  echo "IDENTICAL: $GAMES games, sha256 $(sha256sum "out/rust-$GAMES.txt" | cut -c1-16)"
else
  echo "DIFFERENT: first lines that differ:"; diff "out/rust-$GAMES.txt" "out/py-$GAMES.txt" | head -6; exit 1
fi
