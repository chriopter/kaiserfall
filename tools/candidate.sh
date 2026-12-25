#!/usr/bin/env bash
# What a player has learnt in the cup (core/src/bin/cup.rs) becomes a net of the site: a new file in a new slot. The old nets stay,
# games begun with them go on: his older one goes to content/bots/archive/. Nothing goes live here: the files are staged, the last lines say how.
#   tools/candidate.sh                     who has a candidate, and how it was examined
#   tools/candidate.sh <player> <stage>    <stage>/content/bots/<player>/<player>-<n>.net and bot.js, <stage>/content/bots/archive/<the older>.net,
#                                          <stage>/site/bots.js (a second one into the same stage: both)
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
[ $# -eq 2 ] || { ls -l "$ROOT"/data/arena/learn/*.candidate.net 2>/dev/null || echo "no candidates"; docker logs bollwerk-cup 2>&1 | grep candidate | tail -6 || true; exit 0; }
python3 - "$ROOT" "$1" "$2" <<'P'
import os, re, shutil, sys
root, who, stage = sys.argv[1:]; site = root + '/web/static'
new = f"{os.environ.get('LEARNT') or root + '/data/arena/learn'}/{who}.candidate.net"
if not os.path.isfile(new): sys.exit(f'{who} has no candidate')
head = open(new).readline().split()
if head[:2] != ['bollwerk-net', '2'] or len(head) not in (10, 14, 15): sys.exit('no net of format 2')
staged = stage + '/site/bots.js'
text = open(staged if os.path.isfile(staged) else site + '/site/bots.js', encoding='utf-8').read()
slots = re.search(r"export const SLOTS = \[([^\]]*)\];", text); names = re.findall(r"'([^']+)'", slots[1])
if len(names) >= 64: sys.exit('all 64 slots are taken')
name = f"{who}-{max([1] + [int(m[1]) for n in names if (m := re.fullmatch(who + r'-(\d+)', n))]) + 1}"
# his folder holds his current net alone: the one before goes to the archive, where begun games find it (content/bots/README.md)
home, into, archive = f'{root}/content/bots/{who}', f'{stage}/content/bots/{who}', f'{stage}/content/bots/archive'
mine = into + '/bot.js'
player = open(mine if os.path.isfile(mine) else home + '/bot.js', encoding='utf-8').read()
old = re.search(r"\bnet: '([\w-]+)'", player)[1]
player, n = re.subn(r"(\bnet: ')[\w-]+'", r"\g<1>%s'" % name, player, count=1)
if n != 1: sys.exit(f'content/bots/{who}/bot.js: no net')
text = text.replace(slots[0], slots[0].replace('];', f", '{name}'];"))
for d in (into, archive, stage + '/site'): os.makedirs(d, exist_ok=True)
if os.path.isfile(f'{into}/{old}.net'): os.replace(f'{into}/{old}.net', f'{archive}/{old}.net')       # a second candidate in the same stage
elif os.path.isfile(f'{home}/{old}.net'): shutil.copyfile(f'{home}/{old}.net', f'{archive}/{old}.net')
shutil.copyfile(new, f'{into}/{name}.net'); os.chmod(f'{into}/{name}.net', 0o644)
open(mine, 'w', encoding='utf-8').write(player); open(staged, 'w', encoding='utf-8').write(text)
print(f'{name}: {" ".join(head[2:])} (attack net, place net, misses in 1000, bold, firm, quits, idle, first[, shy, wreck, wall, rush, reap])')
print(f'live: tools/deploy_view.sh {stage} && python3 core/wasm/status.py && rm data/arena/learn/{who}.candidate.net')
print(f'git:  the staged files, and git rm content/bots/{who}/{old}.net (it is in content/bots/archive/ now)')
P
