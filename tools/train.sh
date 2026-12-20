#!/usr/bin/env bash
# The training that runs all the time beside the game, within the owner's limit: 5 % of one CPU core, and only that core. What he asks for himself may use them all (AGENTS.md).
#
#   tools/train.sh <name> <program> [arguments]     runs in the background, in /game/core, as the container <name>
#   tools/train.sh nacht target/release/bollwerk-train data/worldmap.txt out/nacht 8
#   docker logs -f nacht        docker stop nacht
#   RESTART=1 tools/train.sh ...                  comes back after a reboot (the cup does)
#   CPUS=0.03 tools/train.sh ...                  less: the cup shares the 5 % with the arena (docker-compose.yml)
set -euo pipefail
[ $# -ge 2 ] || { sed -n '2,8s/^# \{0,1\}//p' "$0" >&2; exit 1; }
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
NAME="$1"; shift
exec docker run -d ${RESTART:+--restart unless-stopped} --name "$NAME" --cpus="${CPUS:-0.05}" --cpuset-cpus="$(($(nproc) - 1))" --cpu-shares=64 --memory=1g --network none \
  -v "$ROOT":/game -w /game/core bollwerk-wasm:1 "$@"
