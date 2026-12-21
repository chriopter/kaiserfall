#!/usr/bin/env bash
# The cup (core/src/bin/cup.rs) anew: every map the site offers (web/static/maps/list.js) and the players as they are now
# (content/bots/<id>/bot.js, in the order of web/static/site/bots.js). tools/deploy_view.sh calls it when one of them went live, so a new scenario is played at once.
#   tools/cup.sh            data/arena/maps/ written, the container bollwerk-cup begun again; its counts go on
#                           (other nets: the counts begin anew, the old ones are kept as data/arena/cup-<day>.json)
# They learn from the same games: data/arena/learn/<player>.net and .judge, and <player>.candidate.net when one has become
# clearly better (tools/candidate.sh makes a net of the site of it). Never in Git.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"
ARGS=$(python3 - "$ROOT" <<'P'
import hashlib, json, os, re, secrets, sys, time
root = sys.argv[1]; site = root + '/web/static'; arena = root + '/data/arena'; maps = arena + '/maps'
sys.path.insert(0, root + '/server'); import referee, wild
s = referee.Site(site); read = lambda f: open(site + '/' + f, encoding='utf-8').read()
edition = int(re.search(r'export const EDITION = (\d+)', read('maps/edition.js'))[1])
os.makedirs(maps, exist_ok=True); kept = set()
for i in re.findall(r'"id": "([a-z0-9-]+)"', read('maps/list.js')):
    if i == wild.now.SCENARIO:                                    # one line in the tables, played on worlds of its own: other ones at every start
        for n in range(24):
            kept.add(f'{i}~{n}.txt'); open(f'{maps}/{i}~{n}.txt', 'w', encoding='utf-8').write(wild.make(secrets.randbits(40))['rules'])
        continue
    kept |= {i + '.txt', i + '.garrison'}
    open(f'{maps}/{i}.txt', 'w', encoding='utf-8').write(s.rules(i, edition))
    open(f'{maps}/{i}.garrison', 'w').write(' '.join(str(n) for n, x in enumerate(s.map(i).get('sides') or []) if x.get('neutral')))
for f in set(os.listdir(maps)) - kept: os.remove(maps + '/' + f)
net = '../web/static/nets/%s.net'
# the six in the order site/bots.js gives them, each as his folder says (content/bots/<id>/bot.js); his net at its address (tools/content.py)
players = [re.search(r"id: '(\w+)', net: '([\w-]+)', plain: (\d+)", read(f'bots/{w}/bot.js')).groups() for w in re.findall(r"from '\.\./bots/(\w+)/bot\.js'", read('site/bots.js'))]; out = []
for i, n, plain in players:
    text = read(f'nets/{n}.net')
    if not text.startswith('bollwerk-net 2 '): sys.exit(f'{n} is no net of format 2')
    out.append(f'{i}={net % n}={plain}')
if len(players) != 6: sys.exit('content/bots: six players expected')
mark = hashlib.sha256(''.join(i + read(f'nets/{n}.net') for i, n, _ in players).encode()).hexdigest()[:12]
cup, told = arena + '/cup.json', arena + '/cup.nets'
if os.path.exists(cup) and (open(told).read() if os.path.exists(told) else '') != mark: os.replace(cup, f'{arena}/cup-{time.strftime("%Y%m%d-%H%M")}.json')
open(told, 'w').write(mark)
print('\n'.join(out))
P
)
docker rm -f bollwerk-cup >/dev/null 2>&1 || true
mapfile -t A <<< "$ARGS"
RESTART=1 CPUS=0.03 "$ROOT/tools/train.sh" bollwerk-cup target/release/bollwerk-cup ../data/arena/maps ../data/arena/cup.json ../data/arena/learn "${A[@]}" >/dev/null
echo "cup: $(ls "$ROOT"/data/arena/maps/*.txt | wc -l) maps, ${#A[@]} nets"
