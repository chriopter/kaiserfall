#!/usr/bin/env python3
"""Checks every scenario: python3 scenarios/check.py

A scenario is whole when its powers, territories and borders agree, the computed board in build/ matches what is written
by hand, every text has its id in every language and none is left over, every recording and picture is there, and every
picture has its origin in SOURCES.md. Where every game has another map, its generator draws a few and judges them.
"""
import json, pathlib, subprocess, sys

HERE, bad = pathlib.Path(__file__).resolve().parent, []
read = lambda p: json.loads(p.read_text(encoding='utf-8'))

def check(d):
    say = lambda ok, what: ok or bad.append(f'{d.relative_to(HERE)}: {what}')
    s, source, built, film = read(d / 'scenario.json'), read(d / 'source/map.json'), read(d / 'build/map.json'), read(d / 'film/direction.json')
    say(s['id'] == d.name and s['kind'] == d.parent.name, 'its id is its folder')

    # the board
    lands, groups, powers = [t['id'] for t in s['territories']], {g['id'] for g in s['groups']}, {p['id'] for p in s['powers']}
    say(len(set(lands)) == len(lands) and all(t['group'] in groups for t in s['territories']), 'territories: each once, in a group that exists')
    say({t['group'] for t in s['territories']} == groups, 'no empty group')
    if s['start'] == 'historic': say(all(t.get('power') in powers and t.get('armies', 0) > 0 for t in s['territories']), 'every territory is held at the start')
    borders = {frozenset((b['a'], b['b'])) for b in source['borders']}
    say(all(x in lands for b in borders for x in b) and len(borders) == len(source['borders']), 'borders: between territories that exist, each once')
    seen, todo = {lands[0]}, [lands[0]]
    while todo:
        t = todo.pop()
        for b in borders:
            if t in b: new = b - seen; seen |= new; todo += new
    say(len(seen) == len(lands), 'every territory can be reached')
    say([t['id'] for t in built['territories']] == lands and {frozenset((lands[a], lands[b])) for a, b in built['adj']} == borders, 'build/ is the board that is written by hand')
    if 'regions' in source: say([r['id'] for r in source['regions']] == lands, 'source/ has the same territories')

    # the texts: what is needed, and nothing else
    need = {'title', 'line', 'cover.alt', 'film.title', 'film.subtitle', *(f'power.{p}.name' for p in powers), *(f'group.{g}' for g in groups), *(f'territory.{t}' for t in lands)}
    for n, z in enumerate(film['scenes'], 1): need |= {f'film.{n}.title', f'film.{n}.place', f'film.{n}.date', *(f'film.{n}.{k}' for k in range(1, z['sentences'] + 1))}
    need |= {f'film.name.{x[i]}' for z in film['scenes'] for kind, i in (('names', 1), ('places', 2)) for x in z.get(kind, [])} | {f'film.picture.{x[1]}' for z in film['scenes'] for x in z.get('pictures', [])}
    need |= {f"place.{c['id']}" for c in built['features'].get('cities', [])}
    free = ('war', 'dates', 'power.', 'briefing.', 'fact.', 'closing.', 'place.', 'film.picture.')
    for l in s['languages']:
        t = read(d / f'text/{l}.json')
        say(not need - set(t), f'text/{l}.json lacks {sorted(need - set(t))[:4]}')
        left = [k for k in t if k not in need and not k.startswith(free)]; say(not left, f'text/{l}.json: nobody says {left[:4]}')
        say(all(v.strip() for v in t.values()) and set(t) == set(read(d / 'text/de.json')), f'text/{l}.json: the same ids as German, none empty')
    if s['kind'] == 'fictional':
        for l, word in (('de', 'Fiktives Szenario'), ('en', 'Fictional scenario'), ('ja', '架空のシナリオ')): say(read(d / f'text/{l}.json')['film.1.1'].startswith(word), f'a fictional scenario says so first ({l})')

    # the film, the pictures, the pieces
    say(all(t in lands or 'lands' in film for z in film['scenes'] for a in z.get('areas', []) for t in a[2]), 'the film colours territories that exist')
    for l in s['narrated']:
        times = read(d / f'audio/voice/{l}/times.json')['scenes']
        say(len(times) == len(film['scenes']) == len(list((d / f'audio/voice/{l}').glob('*.mp3'))) and all(len(a['times']) == z['sentences'] for a, z in zip(times, film['scenes'])), f'a recording of every sentence ({l})')
    origin, shown = (d / 'SOURCES.md').read_text(encoding='utf-8'), {s['cover']['image'], *film['pictures'].values()}
    say({f.name for f in (d / 'images').iterdir()} == shown, 'images/: what is shown, and nothing else')
    for f in shown: say(f'images/{f}' in origin, f'{f}: its origin is in SOURCES.md')
    home = d if s['pieces'] == 'own' else HERE.parent / 'assets'
    for p in ('units/soldier', 'units/gun', 'units/heavy', 'buildings/fort'):
        f = home / f'models/{p}.glb'; say(f.exists() and f.read_bytes()[:4] == b'glTF', f'the piece {p}')

    # drawn by chance: what is in build/ is one example; the generator makes others, the same one from the same seed, and the film fits them all
    if 'random' in s:
        maker = d / s['random']['generator']; say(maker.exists(), 'its generator is there')
        draw = lambda seed: subprocess.run([sys.executable, '-B', str(maker), '--json', str(seed)], capture_output=True, text=True, timeout=60).stdout
        for seed in (1, 2, 3):
            world = draw(seed); m = json.loads(world or '{}'); say(m and 30 <= len(m['terr']) <= 48 and m['rules'] and m['relief'], f'the generator draws a world from seed {seed}')
            if seed == 1: say(world == draw(seed), 'the same seed, the same world')
        say(all(lands.index(t) < 30 for z in film['scenes'] for a in z.get('areas', []) for t in a[2]), 'the film colours only territories that every world has')

every = sorted(p.parent for p in HERE.glob('*/*/scenario.json'))
for d in every: check(d)
print(*bad, sep='\n') if bad else print(len(every), 'scenarios, all whole')
sys.exit(bool(bad))
