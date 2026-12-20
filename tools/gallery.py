#!/usr/bin/env python3
"""gallery.py -- put a picture in front of the owner: System › Assets on the site shows data/gallery/

   add <file> --group <g> --title "…" --caption "…" [--by <agent>] [--compare <file>] [--choice <file> "label" …]
         copies the file to data/gallery/<group>/<date>-<name> and writes its sidecar (<file>.json: title, caption, by,
         t). --compare: a second picture for a before/after slider (<file> is "before"). --choice (repeatable): further
         candidates shown side by side ("which of these").
         Groups: spiel, seiten, logo, symbole, karten, vorher-nachher, … (lower case, a new name makes a new group).
         Kinds: png jpg jpeg webp svg mp4 webm, at most 20 MB. A picture wider or taller than 2400 px is scaled down
         when Pillow is installed; without it (this host) it is kept as it is and the tool says so.
   list [--group <g>]
   remove <group>/<file>
   The whole gallery stays under 500 MB: when an add goes over it, the oldest items are removed and named.
"""
import argparse
import json
import os
import re
import shutil
import struct
import sys
import time

ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
GALLERY = os.path.join(ROOT, 'data', 'gallery')
KINDS = ('png', 'jpg', 'jpeg', 'webp', 'svg', 'mp4', 'webm')
MAX_FILE, MAX_ALL, MAX_SIDE = 20 * 1024 * 1024, 500 * 1024 * 1024, 2400


def png_size(path):
    with open(path, 'rb') as f:
        head = f.read(24)
    return struct.unpack('>II', head[16:24]) if head[:8] == b'\x89PNG\r\n\x1a\n' else None


def take(src, group, stamp):
    """-> the stored file's name"""
    ext = src.rpartition('.')[2].lower()
    if ext not in KINDS:
        sys.exit('a gallery file is one of: ' + ' '.join(KINDS))
    if os.path.getsize(src) > MAX_FILE:
        sys.exit('over 20 MB: ' + src)
    base = re.sub(r'[^A-Za-z0-9._-]+', '-', os.path.basename(src))[-80:].lstrip('.-') or 'bild.' + ext
    name = '%s-%s' % (stamp, base)
    out = os.path.join(GALLERY, group, name)
    size = png_size(src) if ext == 'png' else None
    if size and max(size) > MAX_SIDE:
        try:
            from PIL import Image
            im = Image.open(src)
            im.thumbnail((MAX_SIDE, MAX_SIDE))
            im.save(out)
            print('scaled %dx%d down to %dx%d' % (size[0], size[1], im.size[0], im.size[1]))
        except ImportError:
            print('note: %dx%d is larger than %d px; kept as it is (no Pillow here to scale it)' % (size[0], size[1], MAX_SIDE))
            shutil.copyfile(src, out)
    else:
        shutil.copyfile(src, out)
    os.chmod(out, 0o644)
    return name


def items():
    out = []
    for g in sorted(os.listdir(GALLERY)) if os.path.isdir(GALLERY) else []:
        folder = os.path.join(GALLERY, g)
        if not os.path.isdir(folder):
            continue
        for fn in os.listdir(folder):
            if fn.rpartition('.')[2].lower() in KINDS:
                st = os.stat(os.path.join(folder, fn))
                out.append((st.st_mtime, g, fn, st.st_size))
    return sorted(out)


def own():
    st = os.stat(os.path.join(ROOT, 'data'))
    if os.getuid() == 0:
        for d, _, files in os.walk(GALLERY):
            os.chown(d, st.st_uid, st.st_gid)
            for fn in files:
                os.chown(os.path.join(d, fn), st.st_uid, st.st_gid)


def main():
    ap = argparse.ArgumentParser(description='the gallery for the owner (System › Assets)')
    sub = ap.add_subparsers(dest='cmd', required=True)
    p = sub.add_parser('add')
    p.add_argument('file')
    p.add_argument('--group', required=True)
    p.add_argument('--title', required=True)
    p.add_argument('--caption', required=True)
    p.add_argument('--by', default=os.environ.get('AGENT', 'Koordinator'))
    p.add_argument('--compare')
    p.add_argument('--choice', nargs=2, action='append', default=[], metavar=('FILE', 'LABEL'))
    sub.add_parser('list').add_argument('--group')
    sub.add_parser('remove').add_argument('item')
    a = ap.parse_args()
    if a.cmd == 'add':
        if not re.match(r'^[a-z0-9][a-z0-9-]{0,31}$', a.group):
            sys.exit('a group is lower case letters, digits and hyphens')
        os.makedirs(os.path.join(GALLERY, a.group), exist_ok=True)
        os.chmod(os.path.join(GALLERY, a.group), 0o755)
        stamp = time.strftime('%Y%m%d-%H%M%S')
        name = take(a.file, a.group, stamp)
        side = {'title': a.title[:120], 'caption': a.caption[:400], 'by': a.by[:40], 't': int(time.time())}
        hide = []
        if a.compare:
            side['compare'] = take(a.compare, a.group, stamp + '-nachher')
            hide.append(side['compare'])
        if a.choice:
            side['choices'] = [{'file': name, 'label': a.title[:80]}]
            for f, label in a.choice[:5]:
                n = take(f, a.group, stamp + '-wahl')
                side['choices'].append({'file': n, 'label': label[:80]})
                hide.append(n)
        for n in hide:                                     # shown with the first picture, not as items of their own
            with open(os.path.join(GALLERY, a.group, n + '.json'), 'w') as f:
                json.dump({'hidden': True, 't': side['t']}, f)
        with open(os.path.join(GALLERY, a.group, name + '.json'), 'w') as f:
            json.dump(side, f, ensure_ascii=False)
        print('added %s/%s' % (a.group, name))
        total = sum(x[3] for x in items())
        for mt, g, fn, size in items():
            if total <= MAX_ALL:
                break
            for path in (os.path.join(GALLERY, g, fn), os.path.join(GALLERY, g, fn + '.json')):
                if os.path.exists(path):
                    os.remove(path)
            total -= size
            print('WARNING: the gallery was over 500 MB: removed the oldest, %s/%s' % (g, fn))
        own()
    elif a.cmd == 'list':
        rows = [x for x in items() if not a.group or x[1] == a.group]
        for mt, g, fn, size in reversed(rows):
            print('%s  %-14s %7.1f KB  %s' % (time.strftime('%Y-%m-%d %H:%M', time.localtime(mt)), g, size / 1024, fn))
        print('%d file(s), %.1f MB of 500 MB' % (len(rows), sum(x[3] for x in items()) / 1048576))
    elif a.cmd == 'remove':
        g, _, fn = a.item.partition('/')
        path = os.path.realpath(os.path.join(GALLERY, g, fn))
        if os.path.dirname(os.path.dirname(path)) != os.path.realpath(GALLERY) or not os.path.isfile(path):
            sys.exit('no such item: ' + a.item)
        os.remove(path)
        if os.path.exists(path + '.json'):
            os.remove(path + '.json')
        print('removed ' + a.item)


if __name__ == '__main__':
    main()
