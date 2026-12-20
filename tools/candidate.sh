#!/usr/bin/env bash
# What a player has learnt in the cup (core/src/bin/cup.rs) becomes a net of the site: a new file in a new slot. The old nets stay,
# games begun with them go on. Nothing goes live here: the files are staged, the last line says how.
#   tools/candidate.sh                     who has a candidate, and how it was examined
#   tools/candidate.sh <player> <stage>    <stage>/nets/<player>-<n>.net, <stage>/site/bots.js (a second one into the same stage: both)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -eq 2 ] || { ls -l "$ROOT"/data/arena/learn/*.candidate.net 2>/dev/null || echo "no candidates"; docker logs bollwerk-cup 2>&1 | grep candidate | tail -6 || true; exit 0; }
python3 - "$ROOT" "$1" "$2" <<'P'
import os, re, shutil, sys
root, who, stage = sys.argv[1:]; site = root + '/web/static'
new = f"{os.environ.get('LEARNT') or root + '/data/arena/learn'}/{who}.candidate.net"
if not os.path.isfile(new): sys.exit(f'{who} has no candidate')
head = open(new).readline().split()
if head[:2] != ['bollwerk-net', '2'] or len(head) not in (10, 14): sys.exit('no net of format 2')
staged = stage + '/site/bots.js'
text = open(staged if os.path.isfile(staged) else site + '/site/bots.js', encoding='utf-8').read()
slots = re.search(r"export const SLOTS = \[([^\]]*)\];", text); names = re.findall(r"'([^']+)'", slots[1])
if len(names) >= 64: sys.exit('all 64 slots are taken')
name = f"{who}-{max([1] + [int(m[1]) for n in names if (m := re.fullmatch(who + r'-(\d+)', n))]) + 1}"
text, n = re.subn(r"(\{ id: '%s', net: ')[\w-]+'" % who, r"\g<1>%s'" % name, text)
if n != 1: sys.exit(f'bots.js: no player {who}')
text = text.replace(slots[0], slots[0].replace('];', f", '{name}'];"))
os.makedirs(stage + '/nets', exist_ok=True); os.makedirs(stage + '/site', exist_ok=True)
shutil.copyfile(new, f'{stage}/nets/{name}.net'); os.chmod(f'{stage}/nets/{name}.net', 0o644); open(staged, 'w', encoding='utf-8').write(text)
print(f'{name}: {" ".join(head[2:])} (attack net, place net, misses in 1000, bold, firm, quits, idle, first[, shy, wreck, wall, rush])')
print(f'live: tools/deploy_view.sh {stage} && python3 core/wasm/status.py && rm data/arena/learn/{who}.candidate.net')
P
