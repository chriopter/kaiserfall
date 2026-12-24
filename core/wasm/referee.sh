#!/bin/bash
# The server's referee (core/src/bin/referee.rs): the rules core as a program of its own, which the site's server runs
# beside itself and asks about every command of a room with people in it.
#
#   core/wasm/referee.sh           cargo test -> core/target/release/bollwerk-referee (statically linked: it runs in any image)
#   core/wasm/referee.sh tanh      the nets' tanh, native against wasm32, over all 2^32 inputs (net.rs; under a minute):
#                                  after a new Rust version in bollwerk-wasm:1
#
# The binary is not in Git; it lies next to the arena's simulator, and docker-compose.yml mounts that folder into the web
# container. The server takes a new one at the next command. It must play exactly like web/static/core.wasm: after a change
# of core/src build both (core/wasm/build.sh). Image and limits: as there.
set -e
cd "$(dirname "$0")/../.."
RUN="docker run --rm --cpus=1 --cpu-shares=128 --memory=2g --cgroup-parent=socom-heavy.slice --network none -v $PWD:/game -w /game/core bollwerk-wasm:1"
if [ "$1" = tanh ]; then
  $RUN sh -ec '
    mkdir -p /tmp/t && cd /tmp/t
    body="let mut h = 0xCBF2_9CE4_8422_2325u64; for i in from..=to { let y = tanh(f32::from_bits(i)); h = (h ^ if y.is_nan() { 1 } else { y.to_bits() as u64 }).wrapping_mul(0x100_0000_01B3); } h"
    echo "#[path = \"/game/core/src/net.rs\"] mod net; pub struct Rng(pub u64); impl Rng { pub fn next(&mut self) -> u64 { self.0 } } use net::tanh; #[no_mangle] pub extern \"C\" fn run(from: u32, to: u32) -> u64 { $body }" > w.rs
    sed "s/#\[no_mangle\] pub extern \"C\" //" w.rs > n.rs
    echo "fn main() { for k in 0..16u32 { println!(\"{:016x}\", run(k << 28, (k << 28) + 0x0fff_ffff)); } }" >> n.rs
    rustc -A warnings --edition 2021 -O -C panic=abort --crate-type cdylib --target wasm32-unknown-unknown w.rs -o /game/core/target/tanh.wasm
    rustc -A warnings --edition 2021 -O n.rs -o n && ./n > /game/core/target/tanh.native'
  docker run --rm --cpus=1 --cpu-shares=128 --memory=256m --cgroup-parent=socom-heavy.slice --network none -v "$PWD/core/target":/t:ro node:22-alpine node -e '
    const fs = require("fs"), X = new WebAssembly.Instance(new WebAssembly.Module(fs.readFileSync("/t/tanh.wasm"))).exports, want = fs.readFileSync("/t/tanh.native", "utf8").trim().split("\n");
    let bad = 0;
    for (let k = 0; k < 16; k++) { const h = BigInt.asUintN(64, X.run((k << 28) | 0, ((k << 28) + 0x0fffffff) | 0)).toString(16).padStart(16, "0"); if (h !== want[k]) { bad++; console.log("differs in block", k, h, want[k]); } }
    console.log(bad ? "tanh: NOT the same" : "tanh: the same bits for all 2^32 inputs"); process.exit(bad ? 1 : 0);'
  exit
fi
$RUN sh -c '
  set -e
  CARGO_TARGET_DIR=/game/core/target/play cargo test --release -j1 --offline --lib -- --nocapture 2>&1 | grep -E "replayed|saved|test result|^warning|^error|panicked|-->|FAILED|failed"
  CARGO_TARGET_DIR=/game/core/target/referee RUSTFLAGS="-C target-feature=+crt-static" cargo build --release -j1 --offline --target x86_64-unknown-linux-gnu --bin bollwerk-referee --bin bollwerk-cup 2>&1 | grep -E "^warning|^error|-->|Finished"'
mkdir -p core/target/release
for b in bollwerk-referee bollwerk-cup; do          # the cup (tools/cup.sh) reads the same maps: an old one stops at a line it does not know
  cp core/target/referee/x86_64-unknown-linux-gnu/release/$b core/target/release/$b.new; mv core/target/release/$b.new core/target/release/$b
done
ls -l core/target/release/bollwerk-referee core/target/release/bollwerk-cup
