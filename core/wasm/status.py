#!/usr/bin/env python3
"""Stamps the browser's core bundle: one build id for all of its files, in web/static/core/status.json.

  web/static/{game-core.js, engine.js, core-worker.js, core.wasm, nets/*.net}  --sha256-->  build (12 hex digits)
  (nets/*.net: links into content/bots/<id>/ and content/bots/archive/, tools/content.py)
  core/src/play.rs (RULES)                                                      -->  rules

game.js (the loader) reads the file fresh on every page load and hands the build down in every address of the
bundle, so no browser mixes files of two builds; a room is tied to the build that began it. Run after EVERY change
to one of these files (core/wasm/build.sh does; tests/game_check.mjs fails when the stamp is stale):

  python3 core/wasm/status.py
"""
import hashlib, json, pathlib, re, time

ROOT = pathlib.Path(__file__).resolve().parents[2]
STATIC = ROOT / "web/static"
FILES = ["game-core.js", "led.js", "engine.js", "core-worker.js", "core.wasm"] + sorted("nets/" + p.name for p in (STATIC / "nets").glob("*.net"))
h = hashlib.sha256()
for name in FILES:
    h.update(name.encode() + b"\0" + (STATIC / name).read_bytes() + b"\0")
build = h.hexdigest()[:12]
wasm = (STATIC / "core.wasm").read_bytes()
rules = re.search(r'pub const RULES: &str = "([^"]+)"', (ROOT / "core/src/play.rs").read_text()).group(1)
out = STATIC / "core/status.json"
out.parent.mkdir(exist_ok=True)
old = json.loads(out.read_text()) if out.exists() else {}
if old.get("build") != build:                     # the same bundle keeps its stamp
    tmp = out.with_suffix(".tmp")
    tmp.write_text(json.dumps({"rules": rules, "build": build, "wasm": len(wasm), "sha256": hashlib.sha256(wasm).hexdigest(),
                               "built": time.strftime("%Y-%m-%d %H:%M UTC", time.gmtime()), "files": FILES}, indent=1) + "\n")
    tmp.replace(out)
print(out.read_text().strip())
