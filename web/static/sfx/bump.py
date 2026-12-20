#!/usr/bin/env python3
# The sound bundle's one version number: every import between the sound's modules, the audition page and the two URLs
# in the game page's sound block carry the same ?v=N (browsers and the CDN cache .js for hours: a changed file under an
# old number gives a mix of old and new modules). Run this after EVERY change to any file here:
#
#   python3 web/static/sfx/bump.py          N -> N + 1 in sfx/*.js, sfx/*.mjs, sfx/*.html, lobby/audio.js and the sound block of spiel.html
#   python3 web/static/sfx/bump.py --check  only say what the number is and whether all agree (check.mjs tests it too)
#
# synth_v1.js (the first pass, kept for the audition page's comparison) never changes and keeps its own ?v=9.
import pathlib, re, sys
here = pathlib.Path(__file__).resolve().parent
page = here.parent / 'spiel.html'
files = sorted([*here.glob('*.js'), *here.glob('*.mjs'), *here.glob('*.html'), here.parent / 'lobby' / 'audio.js'])
pat = re.compile(r'(?<!synth_v1\.js)\?v=(\d+)')
def block(text):
    a, b = text.index('<!-- sound start -->'), text.index('<!-- sound end -->')
    return a, b
found = set()
for f in files: found |= set(pat.findall(f.read_text()))
text = page.read_text(); a, b = block(text)
found |= set(re.findall(r'sfx/[\w.]+\?v=(\d+)', text[a:b]))
if len(found) != 1 and '--check' in sys.argv: sys.exit(f'the sound bundle carries several versions: {sorted(found)}')
old = max(found, key=int)
if '--check' in sys.argv: print('sound bundle version', old); sys.exit(0)
new = str(int(old) + 1)
for f in files: f.write_text(pat.sub('?v=' + new, f.read_text()))
page.write_text(text[:a] + re.sub(r'(sfx/[\w.]+\?v=)\d+', r'\g<1>' + new, text[a:b]) + text[b:])
print('sound bundle version', old, '->', new)
