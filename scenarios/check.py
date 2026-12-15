#!/usr/bin/env python3
"""Checks every scenario: python3 scenarios/check.py

A scenario is whole when its powers, territories and starting positions agree, every word has all languages, every
recording and picture it names is there, and every picture has its origin in SOURCES.md.
"""
import json, pathlib, re, sys

HERE, bad = pathlib.Path(__file__).resolve().parent, []
read = lambda p: json.loads(p.read_text(encoding='utf-8'))

def check(d):
    say = lambda ok, what: ok or bad.append(f'{d.relative_to(HERE)}: {what}')
    s, m, script, direction = read(d / 'scenario.json'), read(d / 'map/map.json'), read(d / 'film/script.json'), read(d / 'film/direction.json')
    words = {l: read(d / f'text/{l}.json') for l in s['languages']}
    say(s['id'] == d.name and s['kind'] == d.parent.name, 'its id is its folder')
    say(len({tuple(sorted(w)) for w in words.values()}) == 1 and all(v.strip() for w in words.values() for v in w.values()), 'the same texts in every language, none empty')
    key, powers = [t['key'] for t in m['terr']], {p['id'] for p in s['powers']}
    say(sorted(t for g in s['groups'] for t in g['territories']) == sorted(key), 'every territory in exactly one group')
    say(all(0 <= a < len(key) and 0 <= b < len(key) and a != b for a, b in m['adj']), 'borders between territories that exist')
    seen, todo = {0}, [0]
    while todo:
        t = todo.pop()
        for a, b in m['adj']:
            for x, y in ((a, b), (b, a)):
                if x == t and y not in seen: seen.add(y); todo.append(y)
    say(len(seen) == len(key), 'every territory can be reached')
    if s['start'] != 'dealt':
        say(sorted(x['territory'] for x in s['start']) == sorted(key), 'every territory is held at the start')
        say(all(x['power'] in powers and x['armies'] > 0 for x in s['start']), 'by a power that exists, with armies')
    say(len(script['scenes']) == len(direction['scenes']), 'a direction for every scene of the film')
    used = [x for z in script['scenes'] for x in [z['title'], z['place'], z['date'], *z['sentences']]] + [script['title'], script['subtitle'], *script['names'].values(), *script['pictures'].values()]
    say(all(re.sub(r'\s+', ' ', x) in words['de'] for x in used), 'every text of the film is in text/')
    if s['kind'] == 'fictional': say(script['scenes'][0]['sentences'][0].startswith('Fiktives Szenario'), 'a fictional scenario says so first')
    for l in s['narrated']:
        times = read(d / f'audio/voice/{l}/times.json')
        say(len(times['scenes']) == len(script['scenes']) == len(list((d / f'audio/voice/{l}').glob('*.mp3'))), f'a recording of every scene ({l})')
    sources = (d / 'SOURCES.md').read_text(encoding='utf-8')
    for f in (d / 'images').iterdir(): say(f'images/{f.name}' in sources, f'{f.name}: its origin is in SOURCES.md')
    say((d / s['cover']['file']).exists(), 'the cover is there')
    home = d if s['pieces'] == 'models/' else HERE.parent / 'assets'
    for p in ('units/soldier', 'units/gun', 'units/heavy', 'buildings/fort'):
        f = home / f'models/{p}.glb'; say(f.exists() and f.read_bytes()[:4] == b'glTF', f'the piece {p}')

all_ = sorted(p.parent for p in HERE.glob('*/*/scenario.json'))
for d in all_: check(d)
print(*bad, sep='\n') if bad else print(len(all_), 'scenarios, all whole')
sys.exit(bool(bad))
