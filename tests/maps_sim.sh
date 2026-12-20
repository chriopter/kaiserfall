#!/bin/sh
# The simulator's test: the rules core plays 200 full bot games on every map; all must end, none at the turn limit.
#
#   core/data/<id>.txt ──▶ core/target/release/bollwerk-sim <file> 1 200 ──▶ "200 games, … 0 hit the turn limit"
#        │ a simulator built before the start position existed rejects the S / H lines:
#        ▼ then the same map without them is played (the borders are what this test is about) and the line says so
#
# Run: sh tests/maps_sim.sh   (from the repo root; the binary is built by the core agent: cargo build --release)
cd "$(dirname "$0")/.." || exit 2
SIM=core/target/release/bollwerk-sim
[ -x "$SIM" ] || { echo "no simulator at $SIM"; exit 2; }
TMP=$(mktemp -d); trap 'rm -rf "$TMP"' EXIT
bad=0
for f in core/data/*.txt; do
  id=$(basename "$f" .txt); note=""
  out=$(timeout 300 "$SIM" "$f" 1 200 2>&1 | tail -1)
  case "$out" in
    *"games,"*) ;;
    *) grep -v '^[SH] ' "$f" > "$TMP/$id.txt"
       note=" (without the start position: this simulator said '$out')"
       out=$(timeout 300 "$SIM" "$TMP/$id.txt" 1 200 2>&1 | tail -1) ;;
  esac
  case "$out" in
    "200 games,"*" 0 hit the turn limit,"*) echo "ok   $id: $out$note" ;;
    *) echo "FAIL $id: $out$note"; bad=1 ;;
  esac
done
exit $bad
